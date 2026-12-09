/**
 * Utilitas tanggal lokal (tanpa dependensi) yang dipakai bersama oleh
 * perhitungan jatah dan query SQLite. Semua tanggal tersimpan sebagai string
 * `YYYY-MM-DD` (atau `YYYY-MM-DD HH:mm:ss` untuk waktu transaksi) dalam zona
 * waktu perangkat.
 */

export const NAMA_HARI = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

/** Ubah Date menjadi `YYYY-MM-DD` berdasarkan waktu lokal. */
export function toDateStr(date: Date): string {
  const tahun = date.getFullYear();
  const bulan = String(date.getMonth() + 1).padStart(2, '0');
  const hari = String(date.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

/** Tanggal hari ini sebagai `YYYY-MM-DD`. */
export function todayStr(): string {
  return toDateStr(new Date());
}

/** Ubah Date menjadi `YYYY-MM-DD HH:mm:ss` berdasarkan waktu lokal. */
export function toDateTimeStr(date: Date): string {
  const tanggal = toDateStr(date);
  const jam = String(date.getHours()).padStart(2, '0');
  const menit = String(date.getMinutes()).padStart(2, '0');
  const detik = String(date.getSeconds()).padStart(2, '0');
  return `${tanggal} ${jam}:${menit}:${detik}`;
}

/** Parse `YYYY-MM-DD` (atau string yang diawali itu) menjadi Date lokal. */
export function parseDateStr(value: string): Date {
  const bagian = value.slice(0, 10).split('-');
  const tahun = Number(bagian[0]) || 1970;
  const bulan = (Number(bagian[1]) || 1) - 1;
  const hari = Number(bagian[2]) || 1;
  return new Date(tahun, bulan, hari);
}

/** Tambah/kurangi hari dari Date (mengembalikan Date baru). */
export function addDays(date: Date, days: number): Date {
  const hasil = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  hasil.setDate(hasil.getDate() + days);
  return hasil;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

/**
 * Bangun Date untuk sebuah hari pada bulan tertentu, di-clamp ke jumlah hari
 * bulan tersebut (mis. tanggal mulai 31 di bulan Februari menjadi 28/29).
 */
export function buatTanggal(year: number, month: number, day: number): Date {
  const normalBulan = ((month % 12) + 12) % 12;
  const tahunGeser = year + Math.floor(month / 12);
  const maxHari = daysInMonth(tahunGeser, normalBulan);
  const hari = Math.min(Math.max(day, 1), maxHari);
  return new Date(tahunGeser, normalBulan, hari);
}

/** Selisih hari inklusif dari `mulai` sampai `selesai` (minimal 1). */
export function selisihHariInklusif(mulai: Date, selesai: Date): number {
  const a = new Date(mulai.getFullYear(), mulai.getMonth(), mulai.getDate()).getTime();
  const b = new Date(selesai.getFullYear(), selesai.getMonth(), selesai.getDate()).getTime();
  return Math.max(1, Math.round((b - a) / 86_400_000) + 1);
}

export interface RentangPeriode {
  mulai: Date;
  selesai: Date;
}

/**
 * Hitung rentang periode budget aktif berdasarkan tanggal mulai (1–31) dan
 * tanggal acuan. Contoh: tanggal mulai 1, acuan 8 Des 2026 → 1–31 Des 2026.
 */
export function getRentangPeriode(tanggalMulaiHari: number, acuan: Date = new Date()): RentangPeriode {
  const hari = Math.min(Math.max(Math.floor(tanggalMulaiHari) || 1, 1), 31);
  const ref = new Date(acuan.getFullYear(), acuan.getMonth(), acuan.getDate());

  let mulai = buatTanggal(ref.getFullYear(), ref.getMonth(), hari);
  if (mulai.getTime() > ref.getTime()) {
    mulai = buatTanggal(ref.getFullYear(), ref.getMonth() - 1, hari);
  }

  const mulaiBerikut = buatTanggal(mulai.getFullYear(), mulai.getMonth() + 1, hari);
  const selesai = addDays(mulaiBerikut, -1);

  return { mulai, selesai };
}

/** Jumlah hari dari hari ini sampai akhir periode (termasuk hari ini). */
export function hitungSisaHari(tanggalSelesai: string, acuan: string = todayStr()): number {
  const selesai = parseDateStr(tanggalSelesai);
  const hariIni = parseDateStr(acuan);
  if (hariIni.getTime() > selesai.getTime()) return 1;
  return selisihHariInklusif(hariIni, selesai);
}

/** Format tampilan: "Selasa, 8 Desember". */
export function formatTanggalPanjang(date: Date): string {
  return `${NAMA_HARI[date.getDay()]}, ${date.getDate()} ${NAMA_BULAN[date.getMonth()]}`;
}

/** Format jam transaksi menjadi "12.30". */
export function formatJam(waktu: string): string {
  const bagian = waktu.split(' ');
  const jamBagian = (bagian[1] ?? '').split(':');
  if (jamBagian.length >= 2) return `${jamBagian[0]}.${jamBagian[1]}`;
  return '';
}

/**
 * Label waktu ringkas untuk daftar transaksi:
 * hari ini → "12.30", kemarin → "Kemarin", selain itu → "8/12".
 */
export function formatWaktuRelatif(waktu: string, acuan: string = todayStr()): string {
  const tanggalTransaksi = waktu.slice(0, 10);
  if (tanggalTransaksi === acuan) return formatJam(waktu);
  const kemarin = toDateStr(addDays(parseDateStr(acuan), -1));
  if (tanggalTransaksi === kemarin) return 'Kemarin';
  const d = parseDateStr(tanggalTransaksi);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** Tanggal ringkas: "8 Des". */
export function formatTanggalPendek(date: Date): string {
  return `${date.getDate()} ${NAMA_BULAN[date.getMonth()].slice(0, 3)}`;
}

/** Bulan sebagai `YYYY-MM` berdasarkan waktu lokal. */
export function bulanStr(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export interface RentangBulan {
  tahun: number;
  bulanIndex: number;
  mulai: Date;
  selesai: Date;
  jumlahHari: number;
}

/** Pecah string `YYYY-MM` menjadi rentang tanggal penuh bulan tersebut. */
export function rentangBulan(bulan: string): RentangBulan {
  const [tahunRaw, bulanRaw] = bulan.split('-');
  const tahun = Number(tahunRaw) || new Date().getFullYear();
  const bulanIndex = Math.min(11, Math.max(0, (Number(bulanRaw) || 1) - 1));
  const jumlahHari = daysInMonth(tahun, bulanIndex);
  return {
    tahun,
    bulanIndex,
    mulai: new Date(tahun, bulanIndex, 1),
    selesai: new Date(tahun, bulanIndex, jumlahHari),
    jumlahHari,
  };
}

/** "Desember 2026" dari `YYYY-MM`. */
export function formatBulanTahun(bulan: string): string {
  const { tahun, bulanIndex } = rentangBulan(bulan);
  return `${NAMA_BULAN[bulanIndex]} ${tahun}`;
}

/** Geser bulan `YYYY-MM` sejumlah delta (boleh negatif). */
export function geserBulan(bulan: string, delta: number): string {
  const { tahun, bulanIndex } = rentangBulan(bulan);
  const d = new Date(tahun, bulanIndex + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
