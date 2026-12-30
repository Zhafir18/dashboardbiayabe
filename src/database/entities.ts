import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn, Unique, UpdateDateColumn, type Relation } from 'typeorm';

export type Peran = 'admin' | 'operator';
export const KELOMPOK = ['transaksi', 'pos', 'anggaran', 'pengguna', 'akses'] as const;
export type Kelompok = (typeof KELOMPOK)[number];
/** bigint dibaca sebagai teks oleh driver; rupiah masih aman sebagai number */
const angka = { to: (v: number) => v, from: (v: string) => Number(v) };

@Entity('pengguna')
export class Pengguna {
  @PrimaryGeneratedColumn() id: number;
  @Column({ unique: true }) username: string;
  @Column() nama: string;
  @Column({ select: false }) passwordHash: string;
  @Column({ type: 'varchar', default: 'operator' }) peran: Peran;
  @Column({ default: true }) aktif: boolean;
  /** dinaikkan saat password/peran berubah, supaya token lama tidak berlaku lagi */
  @Column({ default: 0 }) versiToken: number;
  @CreateDateColumn({ type: 'timestamptz' }) dibuatPada: Date;
}

@Entity('pos')
export class Pos {
  @PrimaryGeneratedColumn() id: number;
  @Column({ unique: true }) nama: string;
  @Column({ default: 0 }) urutan: number;
}

@Entity('akun')
@Unique(['posId', 'nama'])
export class Akun {
  @PrimaryGeneratedColumn() id: number;
  @Column() posId: number;
  @ManyToOne(() => Pos, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'posId' }) pos: Relation<Pos>;
  @Column() nama: string;
  @Column({ default: true }) aktif: boolean;
}

@Entity('transaksi')
export class Transaksi {
  @PrimaryGeneratedColumn() id: number;
  @Column() akunId: number;
  @ManyToOne(() => Akun, { onDelete: 'RESTRICT' }) @JoinColumn({ name: 'akunId' }) akun: Relation<Akun>;
  @Column({ type: 'date' }) tanggal: string;
  /** rupiah utuh */
  @Column({ type: 'bigint', transformer: angka }) nominal: number;
  @Column({ default: '' }) keterangan: string;
  @Column() dibuatOleh: number;
  @Column({ type: 'int', nullable: true }) diubahOleh: number | null;
  @CreateDateColumn({ type: 'timestamptz' }) dibuatPada: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) diubahPada: Date;
  /** hapus lunak: data keuangan tidak benar-benar dibuang */
  @DeleteDateColumn({ type: 'timestamptz' }) dihapusPada: Date | null;
}

/** anggaran satu pos untuk satu tahun, rupiah utuh */
@Entity('anggaran')
export class Anggaran {
  @PrimaryColumn() tahun: number;
  @PrimaryColumn() posId: number;
  @Column({ type: 'bigint', transformer: angka }) nominal: number;
}

/** jejak siapa mengubah apa; hanya ditambah, tidak pernah diubah */
@Entity('riwayat')
export class Riwayat {
  @PrimaryGeneratedColumn() id: number;
  @CreateDateColumn({ type: 'timestamptz' }) waktu: Date;
  @Column() penggunaId: number;
  @ManyToOne(() => Pengguna) @JoinColumn({ name: 'penggunaId' }) pengguna: Relation<Pengguna>;
  @Column({ type: 'varchar' }) kelompok: Kelompok;
  @Column() aksi: string;
  @Column({ type: 'jsonb', default: {} }) data: object;
}
