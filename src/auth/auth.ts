import { applyDecorators, Body, CanActivate, Controller, createParamDecorator, ExecutionContext, ForbiddenException, Get, HttpCode, HttpException, Injectable, Post, Req, Res, SetMetadata, UnauthorizedException, UseGuards, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IsString, MaxLength, MinLength } from 'class-validator';
import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { catat } from '../common/catat.js';
import { audit, bacaCookie, cekPassword, NAMA_COOKIE, opsiCookie, UMUR_SESI_DETIK } from '../common/keamanan.js';
import { Pengguna, type Peran } from '../database/entities.js';

export const HanyaAdmin = () => applyDecorators(SetMetadata('peran', 'admin' satisfies Peran));
export const User = createParamDecorator((_: unknown, ctx: ExecutionContext): Pengguna => ctx.switchToHttp().getRequest().user);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private db: DataSource, private reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const token = bacaCookie(req, NAMA_COOKIE);
    if (!token) throw new UnauthorizedException('Silakan masuk dulu');
    let isi: { sub: number; v: number };
    try { isi = await this.jwt.verifyAsync(token); }
    catch { throw new UnauthorizedException('Sesi berakhir, silakan masuk lagi'); }
    const user = await this.db.getRepository(Pengguna).findOneBy({ id: isi.sub });
    if (!user?.aktif || user.versiToken !== isi.v) throw new UnauthorizedException('Sesi berakhir, silakan masuk lagi');
    const butuh = this.reflector.getAllAndOverride<Peran>('peran', [ctx.getHandler(), ctx.getClass()]);
    if (butuh && user.peran !== butuh) throw new ForbiddenException('Hanya untuk admin');
    req.user = user;
    return true;
  }
}

class LoginDto {
  @IsString() @MaxLength(100) username: string;
  @IsString() @MaxLength(200) password: string;
}
class GantiPasswordDto {
  @IsString() @MaxLength(200) passwordLama: string;
  @IsString() @MinLength(12) @MaxLength(72) passwordBaru: string;
}

const publik = ({ id, username, nama, peran }: Pengguna) => ({ id, username, nama, peran });
// pembatas percobaan login: 5 kali gagal per username+IP, tunggu 15 menit
const gagal = new Map<string, { n: number; sampai: number }>();
const HASH_PALSU = bcrypt.hashSync('tidak-ada', 12);
const hitung = (k: string) => { const c = gagal.get(k); return c && c.sampai > Date.now() ? c.n : 0; };
function catatGagal(k: string) {
  if (gagal.size > 5000) gagal.delete(gagal.keys().next().value!);
  gagal.set(k, { n: hitung(k) + 1, sampai: Date.now() + 15 * 60_000 });
}

@Controller('auth')
export class AuthController {
  constructor(private jwt: JwtService, private db: DataSource) {}

  private async mulaiSesi(u: Pengguna, res: Response) {
    const token = await this.jwt.signAsync({ sub: u.id, v: u.versiToken });
    res.cookie(NAMA_COOKIE, token, { ...opsiCookie(), maxAge: UMUR_SESI_DETIK * 1000 });
  }

  @Post('login') @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: { headers: Record<string, string | undefined>; ip?: string }, @Res({ passthrough: true }) res: Response) {
    const ip = req.headers['x-real-ip'] ?? req.ip ?? '';
    const kunci = `${dto.username.toLowerCase()}|${ip}`;
    // dua batas: per akun dari satu alamat (5), dan per alamat untuk semua akun (20)
    if (hitung(kunci) >= 5 || hitung(ip) >= 20) {
      audit('login-diblokir', { username: dto.username, ip });
      throw new HttpException('Terlalu banyak percobaan. Coba lagi 15 menit.', 429);
    }
    const user = await this.db.getRepository(Pengguna).createQueryBuilder('u')
      .addSelect('u.passwordHash').where('u.username = :u', { u: dto.username }).getOne();
    const cocok = await bcrypt.compare(dto.password, user?.passwordHash ?? HASH_PALSU);
    if (!user?.aktif || !cocok) {
      catatGagal(kunci);
      catatGagal(ip);
      audit('login-gagal', { username: dto.username, ip });
      throw new UnauthorizedException('Username atau password salah');
    }
    gagal.delete(kunci);
    await this.mulaiSesi(user, res);
    await catat(this.db.manager, user, 'akses', 'masuk', { ip });
    return publik(user);
  }

  /** mencabut sesi di server, bukan hanya menghapus cookie */
  @Post('logout') @HttpCode(204) @UseGuards(AuthGuard)
  async logout(@User() u: Pengguna, @Res({ passthrough: true }) res: Response) {
    await this.db.getRepository(Pengguna).update(u.id, { versiToken: u.versiToken + 1 });
    res.clearCookie(NAMA_COOKIE, opsiCookie());
    await catat(this.db.manager, u, 'akses', 'keluar');
  }

  @Get('saya') @UseGuards(AuthGuard)
  saya(@User() u: Pengguna) { return publik(u); }

  @Post('ganti-password') @HttpCode(200) @UseGuards(AuthGuard)
  async gantiPassword(@User() u: Pengguna, @Body() dto: GantiPasswordDto, @Res({ passthrough: true }) res: Response) {
    cekPassword(dto.passwordBaru, u.username);
    const repo = this.db.getRepository(Pengguna);
    const lengkap = await repo.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id: u.id }).getOneOrFail();
    if (!(await bcrypt.compare(dto.passwordLama, lengkap.passwordHash))) throw new BadRequestException('Password lama salah');
    u.versiToken += 1;
    await repo.update(u.id, { passwordHash: await bcrypt.hash(dto.passwordBaru, 12), versiToken: u.versiToken });
    await this.mulaiSesi(u, res);
    await catat(this.db.manager, u, 'akses', 'ganti-password');
    return publik(u);
  }
}
