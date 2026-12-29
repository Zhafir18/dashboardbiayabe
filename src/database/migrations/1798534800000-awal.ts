import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Awal1798534800000 implements MigrationInterface {
  name = 'Awal1798534800000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "pengguna" (
      "id" SERIAL PRIMARY KEY, "username" varchar NOT NULL UNIQUE, "nama" varchar NOT NULL,
      "passwordHash" varchar NOT NULL, "peran" varchar NOT NULL DEFAULT 'operator' CHECK ("peran" IN ('admin','operator')),
      "aktif" boolean NOT NULL DEFAULT true, "versiToken" integer NOT NULL DEFAULT 0,
      "dibuatPada" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "pos" (
      "id" SERIAL PRIMARY KEY, "nama" varchar NOT NULL UNIQUE, "urutan" integer NOT NULL DEFAULT 0)`);
    await q.query(`CREATE TABLE "akun" (
      "id" SERIAL PRIMARY KEY, "posId" integer NOT NULL REFERENCES "pos"("id") ON DELETE RESTRICT,
      "nama" varchar NOT NULL, "aktif" boolean NOT NULL DEFAULT true, UNIQUE ("posId", "nama"))`);
    await q.query(`CREATE TABLE "transaksi" (
      "id" SERIAL PRIMARY KEY, "akunId" integer NOT NULL REFERENCES "akun"("id") ON DELETE RESTRICT,
      "tanggal" date NOT NULL, "nominal" bigint NOT NULL CHECK ("nominal" > 0),
      "keterangan" varchar NOT NULL DEFAULT '', "dibuatOleh" integer NOT NULL REFERENCES "pengguna"("id"),
      "diubahOleh" integer REFERENCES "pengguna"("id"), "dibuatPada" timestamptz NOT NULL DEFAULT now(),
      "diubahPada" timestamptz NOT NULL DEFAULT now(), "dihapusPada" timestamptz)`);
    await q.query(`CREATE INDEX "idx_transaksi_tanggal" ON "transaksi" ("tanggal") WHERE "dihapusPada" IS NULL`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const t of ['transaksi', 'akun', 'pos', 'pengguna']) await q.query(`DROP TABLE "${t}"`);
  }
}
