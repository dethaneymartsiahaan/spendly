/**
 * Format angka rupiah mengikuti design system:
 * `Rp15.000` — titik sebagai pemisah ribuan, tanpa spasi setelah Rp,
 * tanpa desimal. Pengeluaran memakai tanda minus sebenarnya (−Rp),
 * pemasukan memakai tanda plus (+Rp).
 */

function grupRibuan(digit: string): string {
  return digit.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** "Rp15.000" (nilai absolut). */
export function formatRupiah(nilai: number): string {
  const bulat = Math.round(Math.abs(nilai));
  return `Rp${grupRibuan(String(bulat))}`;
}

/** Rupiah bertanda minus sebenarnya: "−Rp15.000". */
export function formatRupiahKeluar(nilai: number): string {
  return `−${formatRupiah(nilai)}`;
}

/** Rupiah bertanda plus: "+Rp2.500.000". */
export function formatRupiahMasuk(nilai: number): string {
  return `+${formatRupiah(nilai)}`;
}

/** Hanya digit dari sebuah string (untuk input nominal). */
export function hanyaDigit(teks: string): string {
  return teks.replace(/[^0-9]/g, '');
}

/** Ubah input teks menjadi integer rupiah (0 jika kosong). */
export function keRupiah(teks: string): number {
  const digit = hanyaDigit(teks);
  if (digit === '') return 0;
  return Number.parseInt(digit, 10);
}

/** Batasi persentase ke rentang 0–100. */
export function clampPersen(nilai: number): number {
  if (!Number.isFinite(nilai)) return 0;
  return Math.max(0, Math.min(100, nilai));
}
