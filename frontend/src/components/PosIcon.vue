<script setup>
defineProps({ name: String })
const paths = {
  'Perjalanan Dinas': 'M21 3 3 10.5l7 3.5 3.5 7z M10 14l11-11',
  'Sewa Kantor dan Perumahan': 'M4 21V4h10v17 M14 9h6v12 M2 21h20 M7 8h4 M7 12h4 M7 16h4',
  'Transportasi dan Kendaraan': 'M3 17v-5l2.5-6h13l2.5 6v5z M3 12h18 M6 17v3 M18 17v3 M7 14.5h.01 M17 14.5h.01',
  'Keamanan (Hansip & Satpam)': 'M12 3l8 3v5c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10V6z M9 12l2 2 4-4',
  'Listrik, Air & Gas': 'M13 2 4 14h7l-1 8 9-12h-7z',
  'Beban Pajak Investasi': 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 14l6-6 M9.500 8.500h.01 M14.500 13.500h.01',
  'Umum Lainnya': 'M5 12h.01 M12 12h.01 M19 12h.01',
  'Pos & Telekomunikasi': 'M3 6h18v12H3z M3 7l9 7 9-7',
  'Bunga Atas Sewa Guna': 'M19 5 5 19 M5 7.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0 M14 16.500a2.500 2.500 0 1 0 5 0a2.500 2.500 0 1 0-5 0',
  'Pindah / Detasering': 'M4 8h14l-4-4 M20 16H6l4 4',
  'Perlengkapan Inventaris Kecil': 'M3 8l9-5 9 5v8l-9 5-9-5z M3 8l9 5 9-5 M12 13v8',
  total: 'M3 6h15v3 M3 6v13h18V9H3 M17 14h.01',
  rata: 'M4 20v-8 M10 20V4 M16 20v-6 M2 20h20',
  akun: 'M12 3l2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9z'
}
</script>

<template>
  <svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path :d="paths[name] || paths.akun" /></svg>
</template>
