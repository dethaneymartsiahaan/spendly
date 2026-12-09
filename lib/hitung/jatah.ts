import { parseDateStr, todayStr, toDateStr, addDays } from './tanggal';

/**
 * Rumus & logika inti sesuai Bagian 8 PRD.
 *
 *   sisa_budget   = budget_bulan_ini − total_pengeluaran_periode_ini
 *   cadangan      = tagihan_belum_dibayar_periode_ini + setoran_tabungan_terjadwal
 *   sisa_hari     = jumlah hari dari hari ini sampai akhir periode (termasuk hari ini)
 *   jatah_harian  = (sisa_budget − cadangan + pengeluaran_hari_ini) ÷ sisa_hari
 *   sisa_jatah    = jatah_harian − pengeluaran_hari_ini
 *
 * Pengeluaran hari ini ditambahkan kembali supaya jatah harian tidak berubah
 * sepanjang hari; yang berkurang hanya sisa jatah.
 */
export interface JatahInput {
  /** Total budget bulanan untuk periode aktif. */
  budgetBulanan: number;
  /** Total pengeluaran (jenis keluar) selama periode aktif. */
  totalPengeluaranPeriode: number;
  /** Total pengeluaran hari ini. */
  pengeluaranHariIni: number;
  /** Sisa hari termasuk hari ini (minimal 1). */
  sisaHari: number;
  /** Tagihan belum dibayar + setoran tabungan terjadwal. Default 0. */
  cadangan?: number;
}

export interface JatahHasil {
  sisaBudget: number;
  cadangan: number;
  sisaHari: number;
  jatahHarian: number;
  sisaJatah: number;
  pengeluaranHariIni: number;
  /** Pengeluaran hari ini melebihi jatah harian. */
  melewatiJatah: boolean;
}

/** Jatah aman yang boleh dibelanjakan per hari. */
export function hitungJatahHarian(input: JatahInput): number {
  const cadangan = input.cadangan ?? 0;
  const sisaBudget = input.budgetBulanan - input.totalPengeluaranPeriode;
  const sisaHari = Math.max(1, Math.round(input.sisaHari));
  const pembilang = sisaBudget - cadangan + input.pengeluaranHariIni;
  return pembilang / sisaHari;
}

/** Sisa jatah untuk hari ini. Boleh negatif jika pengeluaran melebihi jatah. */
export function hitungSisaJatah(input: JatahInput): number {
  return hitungJatahHarian(input) - input.pengeluaranHariIni;
}

/** Hitung seluruh nilai turunan jatah sekaligus. */
export function hitungJatah(input: JatahInput): JatahHasil {
  const cadangan = input.cadangan ?? 0;
  const sisaBudget = input.budgetBulanan - input.totalPengeluaranPeriode;
  const sisaHari = Math.max(1, Math.round(input.sisaHari));
  const jatahHarian = hitungJatahHarian({ ...input, cadangan });
  const sisaJatah = jatahHarian - input.pengeluaranHariIni;
  return {
    sisaBudget,
    cadangan,
    sisaHari,
    jatahHarian,
    sisaJatah,
    pengeluaranHariIni: input.pengeluaranHariIni,
    melewatiJatah: input.pengeluaranHariIni > jatahHarian,
  };
}

export interface ModeAkhirBulanInput {
  /** sisa_budget = budget − total pengeluaran periode. */
  sisaBudget: number;
  budgetBulanan: number;
  sisaHari: number;
  jatahHarian: number;
  /** Batas minimal harian yang diatur pengguna, default Rp20.000. */
  batasMinimalHarian: number;
}

/**
 * Mode Akhir Bulan aktif jika:
 * - sisa_budget < 20% × budget_bulanan, ATAU
 * - sisa_hari ≤ 5 DAN jatah_harian < batas_minimal_harian.
 */
export function cekModeAkhirBulan(input: ModeAkhirBulanInput): boolean {
  if (input.budgetBulanan <= 0) return false;
  const ambang = 0.2 * input.budgetBulanan;
  if (input.sisaBudget < ambang) return true;
  if (input.sisaHari <= 5 && input.jatahHarian < input.batasMinimalHarian) return true;
  return false;
}

export interface LogHarian {
  tanggal: string;
  jatah_harian: number;
  total_pengeluaran: number;
  hemat: number;
}

/** Hari dihitung hemat jika pengeluaran ≤ jatah harian. */
export function apakahHemat(pengeluaranHariItu: number, jatahHarianHariItu: number): boolean {
  return pengeluaranHariItu <= jatahHarianHariItu;
}

/** Streak hemat terpanjang sepanjang riwayat log (untuk lencana laporan). */
export function hitungStreakTerbaik(logs: LogHarian[]): number {
  const urut = [...logs].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  let terbaik = 0;
  let jalan = 0;
  let sebelumnya: string | null = null;
  for (const log of urut) {
    const hemat = log.hemat === 1;
    if (!hemat) {
      jalan = 0;
      sebelumnya = log.tanggal;
      continue;
    }
    const berurutan =
      sebelumnya !== null && toDateStr(addDays(parseDateStr(sebelumnya), 1)) === log.tanggal;
    jalan = berurutan ? jalan + 1 : 1;
    if (jalan > terbaik) terbaik = jalan;
    sebelumnya = log.tanggal;
  }
  return terbaik;
}

/**
 * Hitung Streak Hemat: hari berturut-turut dengan pengeluaran ≤ jatah harian,
 * dihitung mundur dari hari ini. Hari tanpa transaksi (tidak ada log) di dalam
 * rentang yang tercatat tetap dianggap hemat. Streak berhenti pada hari pertama
 * yang tidak hemat atau sebelum log paling awal.
 */
export function hitungStreakHemat(logs: LogHarian[], acuan: string = todayStr()): number {
  if (logs.length === 0) return 0;

  const peta = new Map<string, LogHarian>();
  let tanggalTerawal = acuan;
  for (const log of logs) {
    peta.set(log.tanggal, log);
    if (log.tanggal < tanggalTerawal) tanggalTerawal = log.tanggal;
  }

  const batasAwal = parseDateStr(tanggalTerawal);
  let kursor = parseDateStr(acuan);
  let streak = 0;

  while (kursor.getTime() >= batasAwal.getTime()) {
    const kunci = toDateStr(kursor);
    const log = peta.get(kunci);
    // Tanpa log di tengah rentang = tidak ada transaksi = hemat.
    const hemat = log ? log.hemat === 1 : true;
    if (!hemat) break;
    streak += 1;
    kursor = addDays(kursor, -1);
  }

  return streak;
}
