import { Controller, Get, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { AnggaranController } from './anggaran/anggaran.js';
import { AuthController, AuthGuard } from './auth/auth.js';
import { UMUR_SESI_DETIK } from './common/keamanan.js';
import { BiayaController } from './biaya/biaya.js';
import { opsiDb } from './database/data-source.js';
import { RiwayatController } from './riwayat/riwayat.js';
import { UsersController } from './users/users.js';

@Controller('health')
class HealthController {
  constructor(private db: DataSource) {}
  @Get() async cek() { await this.db.query('SELECT 1'); return { ok: true }; }
}

@Module({
  imports: [JwtModule.registerAsync({
    useFactory: () => {
      const secret = process.env.JWT_SECRET ?? '';
      if (secret.length < 32) throw new Error('JWT_SECRET wajib diisi, minimal 32 karakter');
      return { secret, verifyOptions: { algorithms: ['HS256' as const] }, signOptions: { expiresIn: UMUR_SESI_DETIK, algorithm: 'HS256' as const } };
    },
  })],
  controllers: [HealthController, AuthController, BiayaController, AnggaranController, RiwayatController, UsersController],
  providers: [AuthGuard, { provide: DataSource, useFactory: () => new DataSource(opsiDb).initialize() }],
})
export class AppModule {}
