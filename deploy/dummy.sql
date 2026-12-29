-- Data dummy 2025-2026. Aman diulang. Semua barisnya berketerangan 'Data dummy'.
-- Hapus: DELETE FROM transaksi WHERE keterangan = 'Data dummy';
BEGIN;
DELETE FROM transaksi WHERE keterangan = 'Data dummy';
INSERT INTO transaksi ("akunId", tanggal, nominal, keterangan, "dibuatOleh")
SELECT a.id, (date_trunc('month', bln) + (floor(random() * 28))::int * interval '1 day')::date,
       (round(d.dasar * (0.75 + random() * 0.5)
          * CASE extract(month FROM bln) WHEN 12 THEN 1.25 WHEN 1 THEN 0.8 ELSE 1 END
          * CASE extract(year FROM bln) WHEN 2025 THEN 0.92 ELSE 1 END))::bigint * 1000000,
       'Data dummy', (SELECT id FROM pengguna WHERE peran = 'admin' ORDER BY id LIMIT 1)
FROM (VALUES
('Perjalanan Dinas','Direksi',420),
('Perjalanan Dinas','Human Capital',92),
('Perjalanan Dinas','Asuransi',129),
('Perjalanan Dinas','Pelayanan',76),
('Perjalanan Dinas','Umum',113),
('Perjalanan Dinas','Keuangan',60),
('Perjalanan Dinas','Akuntansi',97),
('Perjalanan Dinas','Investasi',134),
('Perjalanan Dinas','Satuan Pengawasan Intern',81),
('Perjalanan Dinas','MR',118),
('Perjalanan Dinas','Teknologi Informasi dan Komunikasi',65),
('Perjalanan Dinas','Sekretariat Perusahaan',102),
('Perjalanan Dinas','Kepatuhan dan Hukum',139),
('Perjalanan Dinas','STK',86),
('Perjalanan Dinas','Biro Aktuaria',123),
('Perjalanan Dinas','Hubungan Antar Lembaga',70),
('Transportasi dan Kendaraan','Tenaga Penunjang',210),
('Transportasi dan Kendaraan','Bahan Bakar',165),
('Transportasi dan Kendaraan','Parkir & Tol',48),
('Transportasi dan Kendaraan','Service & Suku Cadang',92),
('Transportasi dan Kendaraan','Pajak Kendaraan Bermotor',30),
('Transportasi dan Kendaraan','Transportasi Lainnya (bantrans)',75),
('Bunga Atas Sewa Guna','Bunga Atas Sewa Guna',130),
('Pindah / Detasering','Pindah / Detasering',85),
('Perlengkapan Inventaris Kecil','Perlengkapan Inventaris Kecil',60),
('Keamanan (Hansip & Satpam)','Tenaga Penunjang',340),
('Keamanan (Hansip & Satpam)','Operasional',55),
('Pos & Telekomunikasi','Pos',22),
('Pos & Telekomunikasi','Telekomunikasi',195),
('Listrik, Air & Gas','Listrik, Air & Gas',380),
('Sewa Kantor dan Perumahan','Sewa Kantor dan Perumahan',720),
('Umum Lainnya','Administrasi/Provisi Bank',25),
('Umum Lainnya','Perayaan / Acara',140),
('Umum Lainnya','Penyusutan Arsip',18),
('Umum Lainnya','Custody',64),
('Beban Pajak Investasi','Pengeluaran Lainnya',290)
) AS d(pos, akun, dasar)
JOIN pos p ON p.nama = d.pos
JOIN akun a ON a."posId" = p.id AND a.nama = d.akun
CROSS JOIN generate_series('2025-01-01'::timestamp, '2026-12-01', interval '1 month') AS bln;
COMMIT;
