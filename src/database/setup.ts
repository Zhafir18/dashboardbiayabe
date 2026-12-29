// Jalankan migration + isi data awal. Aman diulang: hanya menambah yang belum ada.
import bcrypt from 'bcryptjs';
import db from './data-source.js';
import { Akun, Pengguna, Pos } from './entities.js';
import { POS_AWAL } from './pos-awal.js';

await db.initialize();
try {
  await db.runMigrations();
  const posRepo = db.getRepository(Pos);
  const akunRepo = db.getRepository(Akun);
  // master hanya diisi saat masih kosong, supaya perubahan admin tidak tertimpa
  if ((await posRepo.count()) === 0) {
    for (const [i, [nama, anak]] of POS_AWAL.entries()) {
      const pos = await posRepo.save({ nama, urutan: i + 1 });
      await akunRepo.save(anak.map((a) => ({ posId: pos.id, nama: a })));
    }
    console.log(`[setup] ${POS_AWAL.length} pos diisi`);
  }
  const penggunaRepo = db.getRepository(Pengguna);
  if ((await penggunaRepo.count()) === 0) {
    const username = process.env.ADMIN_USERNAME ?? 'admin';
    const password = process.env.ADMIN_PASSWORD ?? '';
    if (password.length < 12 || Buffer.byteLength(password) > 72) throw new Error('ADMIN_PASSWORD wajib diisi, 12-72 karakter');
    await penggunaRepo.save({ username, nama: 'Administrator', peran: 'admin', passwordHash: await bcrypt.hash(password, 12) });
    console.log(`[setup] akun admin "${username}" dibuat`);
  }
} finally {
  await db.destroy();
}
