import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { DataSource } from 'typeorm';
import { AuthGuard, HanyaAdmin } from '../auth/auth.js';
import { KELOMPOK, Riwayat, type Kelompok } from '../database/entities.js';

class CariRiwayatDto {
  @IsOptional() @IsIn(KELOMPOK) kelompok?: Kelompok;
  @IsOptional() @Type(() => Number) @IsInt() penggunaId?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000) halaman?: number;
}

@Controller('riwayat') @UseGuards(AuthGuard) @HanyaAdmin()
export class RiwayatController {
  constructor(private db: DataSource) {}

  @Get()
  async daftar(@Query() c: CariRiwayatDto) {
    const perHalaman = 25;
    const halaman = c.halaman ?? 1;
    const [data, total] = await this.db.getRepository(Riwayat).findAndCount({
      where: { ...(c.kelompok && { kelompok: c.kelompok }), ...(c.penggunaId && { penggunaId: c.penggunaId }) },
      relations: { pengguna: true }, order: { id: 'DESC' }, skip: (halaman - 1) * perHalaman, take: perHalaman,
    });
    return {
      data: data.map((r) => ({ id: r.id, waktu: r.waktu, pengguna: r.pengguna.nama, penggunaId: r.penggunaId, kelompok: r.kelompok, aksi: r.aksi, data: r.data })),
      total, halaman, perHalaman,
    };
  }
}
