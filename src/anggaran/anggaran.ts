import { BadRequestException, Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsInt, Max, Min, ValidateNested } from 'class-validator';
import { DataSource, In } from 'typeorm';
import { AuthGuard, HanyaAdmin, User } from '../auth/auth.js';
import { catat } from '../common/catat.js';
import { Anggaran, Pengguna, Pos } from '../database/entities.js';

class TahunDto { @Type(() => Number) @IsInt() @Min(2000) @Max(2100) tahun: number; }
class IsiDto {
  @IsInt() posId: number;
  /** 0 = anggaran dikosongkan */
  @IsInt() @Min(0) @Max(100_000_000_000_000) nominal: number;
}
class SimpanAnggaranDto {
  @IsInt() @Min(2000) @Max(2100) tahun: number;
  @IsArray() @ArrayMaxSize(500) @ArrayUnique((i: IsiDto) => i?.posId) @ValidateNested({ each: true }) @Type(() => IsiDto) isi: IsiDto[];
}

@Controller('anggaran') @UseGuards(AuthGuard) @HanyaAdmin()
export class AnggaranController {
  constructor(private db: DataSource) {}

  @Get()
  async daftar(@Query() { tahun }: TahunDto) {
    const rows = await this.db.query(`
      SELECT p."id" AS "posId", p."nama" AS pos, COALESCE(g."nominal", 0) AS anggaran, COALESCE(r.nilai, 0) AS realisasi
      FROM "pos" p
      LEFT JOIN "anggaran" g ON g."posId" = p."id" AND g."tahun" = $1
      LEFT JOIN (
        SELECT a."posId", SUM(t."nominal") AS nilai FROM "transaksi" t JOIN "akun" a ON a."id" = t."akunId"
        WHERE t."dihapusPada" IS NULL AND t."tanggal" >= make_date($1, 1, 1) AND t."tanggal" < make_date($1 + 1, 1, 1)
        GROUP BY a."posId") r ON r."posId" = p."id"
      ORDER BY p."urutan", p."id"`, [tahun]);
    return rows.map((r: any) => ({ ...r, anggaran: Number(r.anggaran), realisasi: Number(r.realisasi) }));
  }

  @Put()
  async simpan(@Body() { tahun, isi }: SimpanAnggaranDto, @User() u: Pengguna) {
    const nama = new Map((await this.db.getRepository(Pos).findBy({ id: In(isi.map((i) => i.posId)) })).map((p) => [p.id, p.nama]));
    if (isi.some((i) => !nama.has(i.posId))) throw new BadRequestException('Pos tidak ditemukan');
    await this.db.transaction(async (m) => {
      const lama = new Map((await m.findBy(Anggaran, { tahun })).map((a) => [a.posId, a.nominal]));
      const berubah = isi.filter((i) => i.nominal !== (lama.get(i.posId) ?? 0));
      if (!berubah.length) return;
      const kosong = berubah.filter((i) => !i.nominal).map((i) => i.posId);
      if (kosong.length) await m.delete(Anggaran, { tahun, posId: In(kosong) });
      const terisi = berubah.filter((i) => i.nominal).map((i) => ({ tahun, posId: i.posId, nominal: i.nominal }));
      if (terisi.length) await m.upsert(Anggaran, terisi, ['tahun', 'posId']);
      await catat(m, u, 'anggaran', 'diubah', { tahun, perubahan: berubah.map((i) => ({ pos: nama.get(i.posId), sebelum: lama.get(i.posId) ?? 0, sesudah: i.nominal })) });
    });
    return { tahun };
  }
}
