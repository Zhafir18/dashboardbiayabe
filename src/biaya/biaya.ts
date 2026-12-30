import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { DataSource, In, type EntityManager } from 'typeorm';
import { AuthGuard, HanyaAdmin, User } from '../auth/auth.js';
import { catat } from '../common/catat.js';
import { Akun, Pengguna, Pos, Transaksi } from '../database/entities.js';

const URUT = { tanggal: 't.tanggal', pos: 'p.nama', akun: 'a.nama', keterangan: 't.keterangan', nominal: 't.nominal' } as const;
const MAKS_EKSPOR = 20_000;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

class TransaksiDto {
  @IsInt() akunId: number;
  @Matches(TANGGAL, { message: 'tanggal harus YYYY-MM-DD' }) @IsISO8601({ strict: true }) tanggal: string;
  @IsInt() @Min(1) @Max(1_000_000_000_000) nominal: number;
  @IsOptional() @IsString() @MaxLength(500) keterangan?: string;
}
class ImporDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(2000) @ValidateNested({ each: true }) @Type(() => TransaksiDto) baris: TransaksiDto[];
  /** true = hanya memeriksa, tidak menyimpan apa pun */
  @IsOptional() @IsBoolean() periksa?: boolean;
}
class CariDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(2000) @Max(2100) tahun?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(12) bulan?: number;
  @IsOptional() @Type(() => Number) @IsInt() posId?: number;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000) halaman?: number;
  @IsOptional() @IsIn(Object.keys(URUT)) urut?: keyof typeof URUT;
  @IsOptional() @IsIn(['asc', 'desc']) arah?: 'asc' | 'desc';
}
class PosDto { @IsString() @MinLength(1) @MaxLength(100) nama: string; }
class AkunDto {
  @IsInt() posId: number;
  @IsString() @MinLength(1) @MaxLength(100) nama: string;
}
class UbahAkunDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) nama?: string;
  @IsOptional() @IsBoolean() aktif?: boolean;
}

@Controller() @UseGuards(AuthGuard)
export class BiayaController {
  constructor(private db: DataSource) {}
  private get trx() { return this.db.getRepository(Transaksi); }

  /** Bentuknya sama dengan data dummy di frontend: { tahun, bulan (0-11), kategori, akun, nilai } */
  @Get('ringkasan')
  async ringkasan() {
    const rows = await this.db.query(`
      SELECT EXTRACT(YEAR FROM t."tanggal")::int AS tahun, EXTRACT(MONTH FROM t."tanggal")::int - 1 AS bulan,
             p."nama" AS kategori, a."nama" AS akun, SUM(t."nominal")::bigint AS nilai
      FROM "transaksi" t JOIN "akun" a ON a."id" = t."akunId" JOIN "pos" p ON p."id" = a."posId"
      WHERE t."dihapusPada" IS NULL
      GROUP BY 1, 2, p."id", a."id" ORDER BY 1, 2, p."urutan", a."id"`);
    return rows.map((r: any) => ({ ...r, nilai: Number(r.nilai) }));
  }

  @Get('pos')
  async daftarPos() {
    const [pos, akun] = await Promise.all([
      this.db.getRepository(Pos).find({ order: { urutan: 'ASC', id: 'ASC' } }),
      this.db.getRepository(Akun).find({ order: { id: 'ASC' } }),
    ]);
    return pos.map((p) => ({ ...p, akun: akun.filter((a) => a.posId === p.id) }));
  }

  @Post('pos') @HanyaAdmin()
  async buatPos(@Body() dto: PosDto, @User() u: Pengguna) {
    const repo = this.db.getRepository(Pos);
    if (await repo.existsBy({ nama: dto.nama })) throw new ConflictException('Nama pos sudah ada');
    const urutan = (await repo.count()) + 1;
    return this.db.transaction(async (m) => {
      const pos = await m.save(Pos, { nama: dto.nama, urutan });
      await catat(m, u, 'pos', 'pos-dibuat', { nama: dto.nama });
      return pos;
    });
  }

  @Post('akun') @HanyaAdmin()
  async buatAkun(@Body() dto: AkunDto, @User() u: Pengguna) {
    const pos = await this.db.getRepository(Pos).findOneBy({ id: dto.posId });
    if (!pos) throw new BadRequestException('Pos tidak ditemukan');
    const repo = this.db.getRepository(Akun);
    if (await repo.existsBy({ posId: dto.posId, nama: dto.nama })) throw new ConflictException('Anak pos sudah ada');
    return this.db.transaction(async (m) => {
      const akun = await m.save(Akun, { posId: dto.posId, nama: dto.nama });
      await catat(m, u, 'pos', 'anak-dibuat', { pos: pos.nama, nama: dto.nama });
      return akun;
    });
  }

  @Patch('akun/:id') @HanyaAdmin()
  async ubahAkun(@Param('id', ParseIntPipe) id: number, @Body() dto: UbahAkunDto, @User() u: Pengguna) {
    const repo = this.db.getRepository(Akun);
    const a = await repo.findOneBy({ id });
    if (!a) throw new NotFoundException('Anak pos tidak ditemukan');
    if (dto.nama && dto.nama !== a.nama && (await repo.existsBy({ posId: a.posId, nama: dto.nama }))) throw new ConflictException('Anak pos sudah ada');
    const sebelum = { nama: a.nama, aktif: a.aktif };
    await this.db.transaction(async (m) => {
      await m.save(Akun, { ...a, ...dto });
      await catat(m, u, 'pos', 'anak-diubah', { sebelum, sesudah: { ...sebelum, ...dto } });
    });
    return { id };
  }

  private saring(c: CariDto) {
    const qb = this.trx.createQueryBuilder('t').innerJoinAndSelect('t.akun', 'a').innerJoinAndSelect('a.pos', 'p');
    if (c.tahun) qb.andWhere('EXTRACT(YEAR FROM t.tanggal) = :tahun', { tahun: c.tahun });
    if (c.bulan) qb.andWhere('EXTRACT(MONTH FROM t.tanggal) = :bulan', { bulan: c.bulan });
    if (c.posId) qb.andWhere('a.posId = :posId', { posId: c.posId });
    if (c.q) qb.andWhere('(t.keterangan ILIKE :q OR a.nama ILIKE :q OR p.nama ILIKE :q)', { q: `%${c.q.replace(/[\\%_]/g, '\\$&')}%` });
    const arah = c.arah === 'asc' ? 'ASC' : 'DESC';
    return { qb, urutkan: () => qb.orderBy(URUT[c.urut ?? 'tanggal'], arah).addOrderBy('t.id', arah) };
  }

  @Get('transaksi')
  async daftar(@Query() c: CariDto, @User() u: Pengguna) {
    const perHalaman = 25;
    const halaman = c.halaman ?? 1;
    const { qb, urutkan } = this.saring(c);
    const jumlah = await qb.clone().select('COALESCE(SUM(t.nominal), 0)', 'total').getRawOne<{ total: string }>();
    const [data, total] = await urutkan()
      .skip((halaman - 1) * perHalaman).take(perHalaman).getManyAndCount();
    return {
      data: data.map((t) => ({ id: t.id, tanggal: t.tanggal, nominal: t.nominal, keterangan: t.keterangan,
        akunId: t.akunId, akun: t.akun.nama, posId: t.akun.posId, pos: t.akun.pos.nama, bolehUbah: u.peran === 'admin' || t.dibuatOleh === u.id })),
      total, halaman, perHalaman, totalNominal: Number(jumlah!.total),
    };
  }

  /** semua baris sesuai filter; berkas Excel-nya dibuat di browser supaya server tetap ringan */
  @Get('transaksi/ekspor')
  async ekspor(@Query() { halaman: _, ...c }: CariDto, @User() u: Pengguna) {
    const { qb, urutkan } = this.saring(c);
    const total = await qb.getCount();
    if (total > MAKS_EKSPOR) throw new BadRequestException(`Data ${total.toLocaleString('id-ID')} baris, maksimal ${MAKS_EKSPOR.toLocaleString('id-ID')} sekali ekspor. Persempit filternya.`);
    const data = await urutkan().innerJoin(Pengguna, 'u', 'u.id = t."dibuatOleh"')
      .select([`to_char(t.tanggal, 'YYYY-MM-DD') AS tanggal`, 'p.nama AS pos', 'a.nama AS akun', 't.keterangan AS keterangan', 't.nominal AS nominal', 'u.nama AS oleh'])
      .getRawMany();
    await catat(this.db.manager, u, 'transaksi', 'diekspor', { jumlah: total, filter: c });
    return data.map((r) => ({ ...r, nominal: Number(r.nominal) }));
  }

  private async cekAkun(id: number) {
    if (!(await this.db.getRepository(Akun).existsBy({ id, aktif: true }))) throw new BadRequestException('Anak pos tidak ditemukan atau nonaktif');
  }

  /** isi transaksi dengan nama pos saat itu, untuk riwayat */
  private async rincian(m: EntityManager, t: { akunId: number; tanggal: string; nominal: number; keterangan?: string }) {
    const a = await m.findOneOrFail(Akun, { where: { id: t.akunId }, relations: { pos: true } });
    return { tanggal: t.tanggal, pos: a.pos.nama, akun: a.nama, nominal: t.nominal, keterangan: t.keterangan ?? '' };
  }

  /** operator hanya boleh mengubah/menghapus transaksi yang dia buat sendiri */
  private async milik(id: number, u: Pengguna) {
    const t = await this.trx.findOneBy({ id });
    if (!t) throw new NotFoundException('Transaksi tidak ditemukan');
    if (u.peran !== 'admin' && t.dibuatOleh !== u.id) throw new ForbiddenException('Hanya boleh mengubah transaksi buatan sendiri');
    return t;
  }

  @Post('transaksi')
  async buat(@Body() dto: TransaksiDto, @User() u: Pengguna) {
    await this.cekAkun(dto.akunId);
    return this.db.transaction(async (m) => {
      const t = await m.save(Transaksi, { ...dto, dibuatOleh: u.id });
      await catat(m, u, 'transaksi', 'dibuat', { id: t.id, ...(await this.rincian(m, t)) });
      return { id: t.id };
    });
  }

  /** semua baris tersimpan, atau tidak sama sekali. `ganda` = nomor baris (dari 0) yang persis sama dengan data yang sudah ada */
  @Post('transaksi/impor') @HttpCode(200)
  async impor(@Body() { baris, periksa }: ImporDto, @User() u: Pengguna) {
    const idAkun = [...new Set(baris.map((b) => b.akunId))];
    if ((await this.db.getRepository(Akun).countBy({ id: In(idAkun), aktif: true })) !== idAkun.length) throw new BadRequestException('Ada anak pos yang tidak ditemukan atau nonaktif');
    const kolom = [baris.map((b) => b.akunId), baris.map((b) => b.tanggal), baris.map((b) => b.nominal), baris.map((b) => b.keterangan ?? '')];
    if (periksa) {
      const ganda = await this.db.query(`
        SELECT i.n::int - 1 AS n FROM unnest($1::int[], $2::date[], $3::bigint[], $4::text[]) WITH ORDINALITY AS i(akun, tanggal, nominal, ket, n)
        WHERE EXISTS (SELECT 1 FROM "transaksi" t WHERE t."dihapusPada" IS NULL AND t."akunId" = i.akun
          AND t."tanggal" = i.tanggal AND t."nominal" = i.nominal AND t."keterangan" = i.ket) ORDER BY 1`, kolom);
      return { ganda: ganda.map((g: { n: number }) => g.n) };
    }
    await this.db.transaction(async (m) => {
      await m.query(`INSERT INTO "transaksi" ("akunId", "tanggal", "nominal", "keterangan", "dibuatOleh")
        SELECT *, $5::int FROM unnest($1::int[], $2::date[], $3::bigint[], $4::text[])`, [...kolom, u.id]);
      await catat(m, u, 'transaksi', 'diimpor', { jumlah: baris.length, nominal: baris.reduce((a, b) => a + b.nominal, 0) });
    });
    return { jumlah: baris.length };
  }

  @Patch('transaksi/:id')
  async ubah(@Param('id', ParseIntPipe) id: number, @Body() dto: TransaksiDto, @User() u: Pengguna) {
    const t = await this.milik(id, u);
    if (dto.akunId !== t.akunId) await this.cekAkun(dto.akunId);
    await this.db.transaction(async (m) => {
      const sebelum = await this.rincian(m, t);
      const baru = await m.save(Transaksi, { ...t, ...dto, diubahOleh: u.id });
      await catat(m, u, 'transaksi', 'diubah', { id, sebelum, sesudah: await this.rincian(m, baru) });
    });
    return { id };
  }

  @Delete('transaksi/:id') @HttpCode(204)
  async hapus(@Param('id', ParseIntPipe) id: number, @User() u: Pengguna) {
    const t = await this.milik(id, u);
    await this.db.transaction(async (m) => {
      await m.update(Transaksi, id, { diubahOleh: u.id });
      await m.softDelete(Transaksi, id);
      await catat(m, u, 'transaksi', 'dihapus', { id, ...(await this.rincian(m, t)) });
    });
  }
}
