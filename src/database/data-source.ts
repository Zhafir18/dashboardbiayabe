import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { Akun, Pengguna, Pos, Transaksi } from './entities.js';
import { Awal1798534800000 } from './migrations/1798534800000-awal.js';

export const opsiDb = {
  type: 'postgres' as const,
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: [Pengguna, Pos, Akun, Transaksi],
  migrations: [Awal1798534800000],
  // database dipakai bersama aplikasi lain, jadi koneksinya dibatasi
  extra: { max: 5 },
};

export default new DataSource(opsiDb);
