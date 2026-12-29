import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { AuthGuard, HanyaAdmin, User } from '../auth/auth.js';
import { audit, cekPassword } from '../common/keamanan.js';
import { Pengguna, type Peran } from '../database/entities.js';

class BuatPenggunaDto {
  @Matches(/^[a-z0-9._-]{3,50}$/, { message: 'username: 3-50 huruf kecil, angka, titik, garis' }) username: string;
  @IsString() @MinLength(1) @MaxLength(100) nama: string;
  @IsString() @MinLength(12) @MaxLength(72) password: string;
  @IsIn(['admin', 'operator']) peran: Peran;
}
class UbahPenggunaDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) nama?: string;
  @IsOptional() @IsIn(['admin', 'operator']) peran?: Peran;
  @IsOptional() @IsBoolean() aktif?: boolean;
  @IsOptional() @IsString() @MinLength(12) @MaxLength(72) password?: string;
}

@Controller('pengguna') @UseGuards(AuthGuard) @HanyaAdmin()
export class UsersController {
  constructor(private db: DataSource) {}
  private get repo() { return this.db.getRepository(Pengguna); }

  @Get() daftar() { return this.repo.find({ order: { nama: 'ASC' } }); }

  @Post()
  async buat(@Body() { password, ...dto }: BuatPenggunaDto, @User() saya: Pengguna) {
    cekPassword(password, dto.username);
    if (await this.repo.existsBy({ username: dto.username })) throw new ConflictException('Username sudah dipakai');
    const u = await this.repo.save({ ...dto, passwordHash: await bcrypt.hash(password, 12) });
    audit('pengguna-dibuat', { id: u.id, peran: dto.peran, oleh: saya.id });
    return { id: u.id };
  }

  @Patch(':id')
  async ubah(@Param('id', ParseIntPipe) id: number, @Body() { password, ...dto }: UbahPenggunaDto, @User() saya: Pengguna) {
    const u = await this.repo.findOneBy({ id });
    if (!u) throw new NotFoundException('Pengguna tidak ditemukan');
    if (id === saya.id && (dto.aktif === false || dto.peran === 'operator')) throw new BadRequestException('Tidak bisa menonaktifkan atau menurunkan akun sendiri');
    if (password !== undefined) cekPassword(password, u.username);
    const cabut = password !== undefined || dto.peran !== undefined || dto.aktif !== undefined;
    await this.repo.update(id, { ...dto, ...(password && { passwordHash: await bcrypt.hash(password, 12) }), ...(cabut && { versiToken: u.versiToken + 1 }) });
    audit('pengguna-diubah', { id, ...dto, passwordDiganti: password !== undefined, oleh: saya.id });
    return { id };
  }
}
