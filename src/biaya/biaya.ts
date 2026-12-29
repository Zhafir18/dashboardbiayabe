import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsISO8601, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { AuthGuard, HanyaAdmin, User } from '../auth/auth.js';
import { audit } from '../common/keamanan.js';
import { Akun, Pengguna, Pos, Transaksi } from '../database/entities.js';

const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

class TransaksiDto {
  @IsInt() akunId: number;
  @Matches(TANGGAL, { message: 'tanggal harus YYYY-MM-DD' }) @IsISO8601({ strict: true }) tanggal: string;
  @IsInt() @Min(1) @Max(1_000_000_000_000) nominal: number;
  @IsOptional() @IsString() @MaxLength(500) keterangan?: string;
}
class CariDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(2000) @Max(2100) tahun?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(12) bulan?: number;
  @IsOptional() @Type(() => Number) @IsInt() posId?: number;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000) halaman?: number;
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
    audit('pos-dibuat', { nama: dto.nama, oleh: u.id });
    return repo.save({ nama: dto.nama, urutan: (await repo.count()) + 1 });
  }

  @Post('akun') @HanyaAdmin()
  async buatAkun(@Body() dto: AkunDto, @User() u: Pengguna) {
    if (!(await this.db.getRepository(Pos).existsBy({ id: dto.posId }))) throw new BadRequestException('Pos tidak ditemukan');
    const repo = this.db.getRepository(Akun);
    if (await repo.existsBy({ posId: dto.posId, nama: dto.nama })) throw new ConflictException('Anak pos sudah ada');
    audit('akun-dibuat', { ...dto, oleh: u.id });
    return repo.save({ posId: dto.posId, nama: dto.nama });
  }

  @Patch('akun/:id') @HanyaAdmin()
  async ubahAkun(@Param('id', ParseIntPipe) id: number, @Body() dto: UbahAkunDto, @User() u: Pengguna) {
    const repo = this.db.getRepository(Akun);
    const a = await repo.findOneBy({ id });
    if (!a) throw new NotFoundException('Anak pos tidak ditemukan');
    if (dto.nama && dto.nama !== a.nama && (await repo.existsBy({ posId: a.posId, nama: dto.nama }))) throw new ConflictException('Anak pos sudah ada');
    await repo.save({ ...a, ...dto });
    audit('akun-diubah', { id, ...dto, oleh: u.id });
    return { id };
  }

  @Get('transaksi')
  async daftar(@Query() c: CariDto, @User() u: Pengguna) {
    const perHalaman = 25;
    const halaman = c.halaman ?? 1;
    const qb = this.trx.createQueryBuilder('t').innerJoinAndSelect('t.akun', 'a').innerJoinAndSelect('a.pos', 'p');
    if (c.tahun) qb.andWhere('EXTRACT(YEAR FROM t.tanggal) = :tahun', { tahun: c.tahun });
    if (c.bulan) qb.andWhere('EXTRACT(MONTH FROM t.tanggal) = :bulan', { bulan: c.bulan });
    if (c.posId) qb.andWhere('a.posId = :posId', { posId: c.posId });
    if (c.q) qb.andWhere('(t.keterangan ILIKE :q OR a.nama ILIKE :q OR p.nama ILIKE :q)', { q: `%${c.q.replace(/[\\%_]/g, '\\$&')}%` });
    const jumlah = await qb.clone().select('COALESCE(SUM(t.nominal), 0)', 'total').getRawOne<{ total: string }>();
    const [data, total] = await qb.orderBy('t.tanggal', 'DESC').addOrderBy('t.id', 'DESC')
      .skip((halaman - 1) * perHalaman).take(perHalaman).getManyAndCount();
    return {
      data: data.map((t) => ({ id: t.id, tanggal: t.tanggal, nominal: t.nominal, keterangan: t.keterangan,
        akunId: t.akunId, akun: t.akun.nama, posId: t.akun.posId, pos: t.akun.pos.nama, bolehUbah: u.peran === 'admin' || t.dibuatOleh === u.id })),
      total, halaman, perHalaman, totalNominal: Number(jumlah!.total),
    };
  }

  private async cekAkun(id: number) {
    if (!(await this.db.getRepository(Akun).existsBy({ id, aktif: true }))) throw new BadRequestException('Anak pos tidak ditemukan atau nonaktif');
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
    const t = await this.trx.save({ ...dto, dibuatOleh: u.id });
    audit('transaksi-dibuat', { id: t.id, nominal: dto.nominal, oleh: u.id });
    return { id: t.id };
  }

  @Patch('transaksi/:id')
  async ubah(@Param('id', ParseIntPipe) id: number, @Body() dto: TransaksiDto, @User() u: Pengguna) {
    const t = await this.milik(id, u);
    if (dto.akunId !== t.akunId) await this.cekAkun(dto.akunId);
    const sebelum = { nominal: t.nominal, akunId: t.akunId, tanggal: t.tanggal };
    await this.trx.save({ ...t, ...dto, diubahOleh: u.id });
    audit('transaksi-diubah', { id, sebelum, sesudah: dto, oleh: u.id });
    return { id };
  }

  @Delete('transaksi/:id') @HttpCode(204)
  async hapus(@Param('id', ParseIntPipe) id: number, @User() u: Pengguna) {
    await this.milik(id, u);
    await this.trx.update(id, { diubahOleh: u.id });
    await this.trx.softDelete(id);
    audit('transaksi-dihapus', { id, oleh: u.id });
  }
}
