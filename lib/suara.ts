import * as Speech from 'expo-speech';
import { getPengaturan } from '../db/queries';

/**
 * Suara konfirmasi (F-11) memakai expo-speech bahasa Indonesia.
 * Bisa dimatikan lewat pengaturan `suara_konfirmasi = '0'`.
 */

const SATUAN = [
  '',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
];

/** Ubah bilangan bulat menjadi kata bahasa Indonesia (mis. 15000 → "lima belas ribu"). */
export function terbilang(nilai: number): string {
  const n = Math.abs(Math.round(nilai));
  if (n === 0) return 'nol';
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${terbilang(n - 10)} belas`;
  if (n < 100) {
    const sisa = n % 10;
    return `${terbilang(Math.floor(n / 10))} puluh${sisa ? ` ${terbilang(sisa)}` : ''}`;
  }
  if (n < 200) {
    const sisa = n % 100;
    return `seratus${sisa ? ` ${terbilang(sisa)}` : ''}`;
  }
  if (n < 1000) {
    const sisa = n % 100;
    return `${terbilang(Math.floor(n / 100))} ratus${sisa ? ` ${terbilang(sisa)}` : ''}`;
  }
  if (n < 2000) {
    const sisa = n % 1000;
    return `seribu${sisa ? ` ${terbilang(sisa)}` : ''}`;
  }
  if (n < 1_000_000) {
    const sisa = n % 1000;
    return `${terbilang(Math.floor(n / 1000))} ribu${sisa ? ` ${terbilang(sisa)}` : ''}`;
  }
  if (n < 1_000_000_000) {
    const sisa = n % 1_000_000;
    return `${terbilang(Math.floor(n / 1_000_000))} juta${sisa ? ` ${terbilang(sisa)}` : ''}`;
  }
  if (n < 1_000_000_000_000) {
    const sisa = n % 1_000_000_000;
    return `${terbilang(Math.floor(n / 1_000_000_000))} miliar${sisa ? ` ${terbilang(sisa)}` : ''}`;
  }
  const sisa = n % 1_000_000_000_000;
  return `${terbilang(Math.floor(n / 1_000_000_000_000))} triliun${sisa ? ` ${terbilang(sisa)}` : ''}`;
}

/** Apakah suara konfirmasi aktif (default aktif). */
export function suaraAktif(): boolean {
  return getPengaturan('suara_konfirmasi') !== '0';
}

/** Bacakan teks bahasa Indonesia. Aman dipanggil walau suara dimatikan. */
export function ucapkan(teks: string): void {
  if (!teks.trim() || !suaraAktif()) return;
  try {
    Speech.stop();
    Speech.speak(teks, { language: 'id-ID', rate: 0.95, pitch: 1 });
  } catch (error) {
    console.warn('Gagal membacakan suara konfirmasi:', error);
  }
}

export interface KonfirmasiSuara {
  nominal: number;
  jenis: 'masuk' | 'keluar' | 'transfer';
  /** Merchant/kategori/sumber untuk memperjelas ucapan. */
  label?: string | null;
  /** Sisa jatah hari ini setelah transaksi (khusus pengeluaran). */
  sisaJatah?: number;
  /** Kalimat tambahan, mis. peringatan budget. */
  tambahan?: string | null;
}

/** Ringkas transaksi yang baru tersimpan lalu bacakan. */
export function ucapkanKonfirmasi(input: KonfirmasiSuara): void {
  const jumlah = terbilang(input.nominal);
  let teks: string;

  if (input.jenis === 'keluar') {
    teks = `Tercatat ${jumlah} rupiah${input.label ? ` di ${input.label}` : ''}.`;
    if (typeof input.sisaJatah === 'number') {
      teks += ` Sisa jatah hari ini ${terbilang(Math.max(0, input.sisaJatah))} rupiah.`;
    }
  } else if (input.jenis === 'masuk') {
    teks = `Pemasukan ${jumlah} rupiah tercatat${input.label ? ` dari ${input.label}` : ''}.`;
  } else {
    teks = `Transfer ${jumlah} rupiah tercatat.`;
  }

  if (input.tambahan?.trim()) teks += ` ${input.tambahan.trim()}`;
  ucapkan(teks);
}
