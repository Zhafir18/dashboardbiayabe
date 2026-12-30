import type { EntityManager } from 'typeorm';
import { Riwayat, type Kelompok, type Pengguna } from '../database/entities.js';
import { audit } from './keamanan.js';

/**
 * Simpan jejak ke database (halaman Riwayat) sekaligus ke log container.
 * Pakai manager dari transaksi database yang sama, supaya perubahan dan jejaknya tersimpan bersama.
 * Jangan pernah memasukkan password atau token.
 */
export async function catat(m: EntityManager, u: Pick<Pengguna, 'id'>, kelompok: Kelompok, aksi: string, data: Record<string, unknown> = {}) {
  await m.insert(Riwayat, { penggunaId: u.id, kelompok, aksi, data: data as object });
  audit(`${kelompok}-${aksi}`, { ...data, oleh: u.id });
}
