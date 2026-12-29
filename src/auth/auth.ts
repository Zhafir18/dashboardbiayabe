import { applyDecorators, Body, CanActivate, Controller, createParamDecorator, ExecutionContext, ForbiddenException, Get, HttpCode, HttpException, Injectable, Post, Req, SetMetadata, UnauthorizedException, UseGuards, BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IsString, MaxLength, MinLength } from 'class-validator';
import bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { Pengguna, type Peran } from '../database/entities.js';

export const HanyaAdmin = () => applyDecorators(SetMetadata('peran', 'admin' satisfies Peran));
export const User = createParamDecorator((_: unknown, ctx: ExecutionContext): Pengguna => ctx.switchToHttp().getRequest().user);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private db: DataSource, private reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const [jenis, token] = String(req.headers.authorization ?? '').split(' ');
    if (jenis !== 'Bearer' || !token) throw new UnauthorizedException('Silakan masuk dulu');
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
  @IsString() @MinLength(10) @MaxLength(72) passwordBaru: string;
}

const publik = ({ id, username, nama, peran }: Pengguna) => ({ id, username, nama, peran });
// pembatas percobaan login: 5 kali gagal per username+IP, tunggu 15 menit
const gagal = new Map<string, { n: number; sampai: number }>();
const HASH_PALSU = bcrypt.hashSync('tidak-ada', 12);

@Controller('auth')
export class AuthController {
  constructor(private jwt: JwtService, private db: DataSource) {}

  private token(u: Pengguna) { return this.jwt.signAsync({ sub: u.id, v: u.versiToken }); }

  @Post('login') @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: { headers: Record<string, string | undefined>; ip?: string }) {
    const kunci = `${dto.username.toLowerCase()}|${req.headers['x-real-ip'] ?? req.ip}`;
    const c = gagal.get(kunci);
    if (c && c.sampai > Date.now() && c.n >= 5) throw new HttpException('Terlalu banyak percobaan. Coba lagi 15 menit.', 429);
    const user = await this.db.getRepository(Pengguna).createQueryBuilder('u')
      .addSelect('u.passwordHash').where('u.username = :u', { u: dto.username }).getOne();
    const cocok = await bcrypt.compare(dto.password, user?.passwordHash ?? HASH_PALSU);
    if (!user?.aktif || !cocok) {
      if (gagal.size > 1000) gagal.clear();
      gagal.set(kunci, { n: c && c.sampai > Date.now() ? c.n + 1 : 1, sampai: Date.now() + 15 * 60_000 });
      throw new UnauthorizedException('Username atau password salah');
    }
    gagal.delete(kunci);
    return { token: await this.token(user), pengguna: publik(user) };
  }

  @Get('saya') @UseGuards(AuthGuard)
  saya(@User() u: Pengguna) { return publik(u); }

  @Post('ganti-password') @HttpCode(200) @UseGuards(AuthGuard)
  async gantiPassword(@User() u: Pengguna, @Body() dto: GantiPasswordDto) {
    const repo = this.db.getRepository(Pengguna);
    const lengkap = await repo.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id: u.id }).getOneOrFail();
    if (!(await bcrypt.compare(dto.passwordLama, lengkap.passwordHash))) throw new BadRequestException('Password lama salah');
    u.versiToken += 1;
    await repo.update(u.id, { passwordHash: await bcrypt.hash(dto.passwordBaru, 12), versiToken: u.versiToken });
    return { token: await this.token(u) };
  }
}
