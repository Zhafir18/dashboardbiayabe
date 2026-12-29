import { BadRequestException, Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export const NAMA_COOKIE = 'biaya_sesi';
export const UMUR_SESI_DETIK = 8 * 60 * 60;

export const opsiCookie = () => ({
  httpOnly: true,
  // hanya dimatikan untuk pengembangan lokal lewat http
  secure: process.env.COOKIE_SECURE !== 'false',
  sameSite: 'strict' as const,
  path: '/api',
});

export function bacaCookie(req: { headers: { cookie?: string } }, nama: string): string | undefined {
  for (const bagian of (req.headers.cookie ?? '').split(';')) {
    const i = bagian.indexOf('=');
    if (i > 0 && bagian.slice(0, i).trim() === nama) return bagian.slice(i + 1).trim();
  }
  return undefined;
}

/**
 * Header keamanan API + pencegahan CSRF. Permintaan yang mengubah data wajib membawa
 * header khusus, yang tidak bisa dikirim situs lain tanpa preflight CORS.
 */
export function pagarApi(req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers['x-requested-with'] !== 'biaya') {
    res.status(403).json({ statusCode: 403, message: 'Permintaan ditolak' });
    return;
  }
  next();
}

/** bcrypt hanya membaca 72 byte pertama; kata sandi yang memuat username juga ditolak */
export function cekPassword(password: string, username: string) {
  if (Buffer.byteLength(password) > 72) throw new BadRequestException('Password terlalu panjang (maksimal 72 byte)');
  if (password.toLowerCase().includes(username.toLowerCase())) throw new BadRequestException('Password tidak boleh memuat username');
}

const log = new Logger('Audit');
/** Jejak kejadian penting (OWASP A09). Jangan pernah memasukkan password atau token. */
export const audit = (kejadian: string, data: Record<string, unknown>) => log.log(`${kejadian} ${JSON.stringify(data)}`);
