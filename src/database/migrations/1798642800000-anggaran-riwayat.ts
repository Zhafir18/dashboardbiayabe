import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AnggaranRiwayat1798642800000 implements MigrationInterface {
  name = 'AnggaranRiwayat1798642800000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "anggaran" (
      "tahun" integer NOT NULL, "posId" integer NOT NULL REFERENCES "pos"("id") ON DELETE RESTRICT,
      "nominal" bigint NOT NULL CHECK ("nominal" > 0), PRIMARY KEY ("tahun", "posId"))`);
    await q.query(`CREATE TABLE "riwayat" (
      "id" SERIAL PRIMARY KEY, "waktu" timestamptz NOT NULL DEFAULT now(),
      "penggunaId" integer NOT NULL REFERENCES "pengguna"("id"),
      "kelompok" varchar NOT NULL, "aksi" varchar NOT NULL, "data" jsonb NOT NULL DEFAULT '{}')`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const t of ['riwayat', 'anggaran']) await q.query(`DROP TABLE "${t}"`);
  }
}
