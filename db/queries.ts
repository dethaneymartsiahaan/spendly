import { db } from './database';
import {
  NAMA_HARI,
  addDays,
  bulanStr,
  formatBulanTahun,
  getRentangPeriode,
  hitungSisaHari,
  parseDateStr,
  rentangBulan,
  toDateStr,
  toDateTimeStr,
  todayStr,
} from '../lib/hitung/tanggal';
import {
  cekModeAkhirBulan,
  hitungJatah,
  hitungStreakHemat,
  hitungStreakTerbaik,
  type JatahHasil,
} from '../lib/hitung/jatah';

/* ============================================================================
 * PENGATURAN
 * ==========================================================================*/

/** Ambil satu nilai pengaturan berdasarkan kunci, atau null jika tidak ada. */
export function getPengaturan(kunci: string): string | null {
  const baris = db.getFirstSync<{ nilai: string }>(
    'SELECT nilai FROM pengaturan WHERE kunci = ?',
    [kunci]
  );
  return baris?.nilai ?? null;
}

/** Simpan/ubah satu nilai pengaturan. */
export function setPengaturan(kunci: string, nilai: string): void {
  db.runSync(
    'INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ' +
      'ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai',
    [kunci, nilai]
  );
}

/** Ambil seluruh pengaturan sebagai objek kunci→nilai. */
export function getSemuaPengaturan(): Record<string, string> {
  const rows = db.getAllSync<{ kunci: string; nilai: string }>(
    'SELECT kunci, nilai FROM pengaturan'
  );
  const hasil: Record<string, string> = {};
  for (const row of rows) hasil[row.kunci] = row.nilai;
  return hasil;
}

/** Ambil nilai pengaturan numerik dengan fallback. */
export function getPengaturanAngka(kunci: string, fallback: number): number {
  const nilai = getPengaturan(kunci);
  if (nilai === null) return fallback;
  const angka = Number(nilai);
  return Number.isFinite(angka) ? angka : fallback;
}

/* ============================================================================
 * PERIODE BUDGET
 * ==========================================================================*/

export interface PeriodeBudget {
  id: number;
  tanggal_mulai: string;
  tanggal_selesai: string;
  total_budget: number;
}

/**
 * Ambil periode budget yang mencakup tanggal acuan (default hari ini).
 * Jika belum ada, buat otomatis memakai tanggal mulai & budget default.
 */
export function getPeriodeAktif(acuan: Date = new Date()): PeriodeBudget {
  const tanggalMulaiHari = getPengaturanAngka('tanggal_mulai_periode', 1);
  const { mulai, selesai } = getRentangPeriode(tanggalMulaiHari, acuan);
  const mulaiStr = toDateStr(mulai);
  const selesaiStr = toDateStr(selesai);

  const existing = db.getFirstSync<PeriodeBudget>(
    'SELECT * FROM periode_budget WHERE tanggal_mulai = ? ORDER BY id DESC LIMIT 1',
    [mulaiStr]
  );
  if (existing) return existing;

  const totalBudget = getPengaturanAngka('budget_bulanan_default', 2_500_000);
  const hasil = db.runSync(
    'INSERT INTO periode_budget (tanggal_mulai, tanggal_selesai, total_budget) VALUES (?, ?, ?)',
    [mulaiStr, selesaiStr, Math.round(totalBudget)]
  );
  return {
    id: Number(hasil.lastInsertRowId),
    tanggal_mulai: mulaiStr,
    tanggal_selesai: selesaiStr,
    total_budget: Math.round(totalBudget),
  };
}

/**
 * Simpan budget bulanan + tanggal mulai periode dari onboarding/pengaturan,
 * lalu sinkronkan total_budget periode yang sedang aktif.
 */
export function simpanBudgetBulanan(totalBudget: number, tanggalMulaiHari: number): PeriodeBudget {
  setPengaturan('budget_bulanan_default', String(Math.round(totalBudget)));
  setPengaturan('tanggal_mulai_periode', String(Math.min(Math.max(Math.floor(tanggalMulaiHari), 1), 31)));

  const periode = getPeriodeAktif();
  db.runSync('UPDATE periode_budget SET total_budget = ? WHERE id = ?', [
    Math.round(totalBudget),
    periode.id,
  ]);
  return { ...periode, total_budget: Math.round(totalBudget) };
}

/**
 * Atur ulang total budget periode aktif.
 * Dipakai Auto-Split Kiriman Datang: "sisanya menjadi budget bulan ini".
 * Mengembalikan total_budget terbaru.
 */
export function setTotalBudgetPeriode(periodeId: number, total: number): number {
  const nilai = Math.max(0, Math.round(total));
  db.runSync('UPDATE periode_budget SET total_budget = ? WHERE id = ?', [nilai, periodeId]);
  return nilai;
}

/** Total pengeluaran (jenis keluar) selama periode tertentu. */
export function getPengeluaranPeriode(periode: PeriodeBudget): number {
  const row = db.getFirstSync<{ total: number | null }>(
    "SELECT SUM(nominal) AS total FROM transaksi WHERE jenis = 'keluar' AND date(waktu) BETWEEN ? AND ?",
    [periode.tanggal_mulai, periode.tanggal_selesai]
  );
  return row?.total ?? 0;
}

/* ============================================================================
 * RINGKASAN HARI INI
 * ==========================================================================*/

export interface RingkasanHariIni {
  tanggal: string;
  totalKeluar: number;
  totalMasuk: number;
  jumlahTransaksi: number;
}

/** Pengeluaran hari ini (jenis keluar). */
export function getPengeluaranHariIni(tanggal: string = todayStr()): number {
  const row = db.getFirstSync<{ total: number | null }>(
    "SELECT SUM(nominal) AS total FROM transaksi WHERE jenis = 'keluar' AND date(waktu) = ?",
    [tanggal]
  );
  return row?.total ?? 0;
}

/** Pemasukan hari ini (jenis masuk). */
export function getPemasukanHariIni(tanggal: string = todayStr()): number {
  const row = db.getFirstSync<{ total: number | null }>(
    "SELECT SUM(nominal) AS total FROM transaksi WHERE jenis = 'masuk' AND date(waktu) = ?",
    [tanggal]
  );
  return row?.total ?? 0;
}

/** Ringkasan transaksi hari ini. */
export function getRingkasanHariIni(tanggal: string = todayStr()): RingkasanHariIni {
  const row = db.getFirstSync<{
    total_keluar: number | null;
    total_masuk: number | null;
    jumlah: number;
  }>(
    `SELECT
       SUM(CASE WHEN jenis = 'keluar' THEN nominal ELSE 0 END) AS total_keluar,
       SUM(CASE WHEN jenis = 'masuk' THEN nominal ELSE 0 END) AS total_masuk,
       COUNT(*) AS jumlah
     FROM transaksi
     WHERE date(waktu) = ?`,
    [tanggal]
  );
  return {
    tanggal,
    totalKeluar: row?.total_keluar ?? 0,
    totalMasuk: row?.total_masuk ?? 0,
    jumlahTransaksi: row?.jumlah ?? 0,
  };
}

export interface KondisiJatah {
  periode: PeriodeBudget;
  jatah: JatahHasil;
  modeAkhirBulan: boolean;
  pengeluaranHariIni: number;
  pengeluaranPeriode: number;
  hemat: boolean;
}

/**
 * Hitung kondisi jatah untuk sebuah tanggal acuan dan simpan log hariannya.
 * Dipakai Beranda dan layar konfirmasi agar angka selalu konsisten.
 */
export function getKondisiJatah(acuan: string = todayStr()): KondisiJatah {
  const periode = getPeriodeAktif(parseDateStr(acuan));
  const pengeluaranHariIni = getPengeluaranHariIni(acuan);
  const pengeluaranPeriode = getPengeluaranPeriode(periode);
  const sisaHari = hitungSisaHari(periode.tanggal_selesai, acuan);
  const batasMinimal = getPengaturanAngka('batas_minimal_harian', 20_000);

  const jatah = hitungJatah({
    budgetBulanan: periode.total_budget,
    totalPengeluaranPeriode: pengeluaranPeriode,
    pengeluaranHariIni,
    sisaHari,
    cadangan: 0,
  });

  const modeAkhirBulan = cekModeAkhirBulan({
    sisaBudget: jatah.sisaBudget,
    budgetBulanan: periode.total_budget,
    sisaHari,
    jatahHarian: jatah.jatahHarian,
    batasMinimalHarian: batasMinimal,
  });

  const hemat = pengeluaranHariIni <= jatah.jatahHarian;
  simpanLogHarian(acuan, jatah.jatahHarian, pengeluaranHariIni, hemat);

  return { periode, jatah, modeAkhirBulan, pengeluaranHariIni, pengeluaranPeriode, hemat };
}

/* ============================================================================
 * KATEGORI
 * ==========================================================================*/

export interface KategoriOpsi {
  id: number;
  nama: string;
  jenis: 'masuk' | 'keluar';
  ikon: string | null;
  warna: string | null;
  budget_bulanan: number;
}

/** Daftar kategori aktif untuk satu jenis transaksi. */
export function getKategoriByJenis(jenis: 'masuk' | 'keluar'): KategoriOpsi[] {
  return db.getAllSync<KategoriOpsi>(
    `SELECT id, nama, jenis, ikon, warna, budget_bulanan
     FROM kategori
     WHERE jenis = ? AND diarsipkan = 0
     ORDER BY id ASC`,
    [jenis]
  );
}

/* ============================================================================
 * DOMPET
 * ==========================================================================*/

export interface DompetSaldo {
  id: number;
  nama: string;
  jenis: string;
  ikon: string | null;
  warna: string | null;
  saldo_awal: number;
  saldo: number;
}

/**
 * Daftar dompet aktif beserta saldo terhitung:
 * saldo_awal + masuk − keluar − transfer keluar + transfer masuk.
 */
export function getDaftarDompet(): DompetSaldo[] {
  return db.getAllSync<DompetSaldo>(
    `SELECT
       d.id,
       d.nama,
       d.jenis,
       d.ikon,
       d.warna,
       d.saldo_awal,
       d.saldo_awal
         + COALESCE((SELECT SUM(t.nominal) FROM transaksi t WHERE t.jenis = 'masuk' AND t.dompet_id = d.id), 0)
         - COALESCE((SELECT SUM(t.nominal) FROM transaksi t WHERE t.jenis = 'keluar' AND t.dompet_id = d.id), 0)
         - COALESCE((SELECT SUM(t.nominal) FROM transaksi t WHERE t.jenis = 'transfer' AND t.dompet_id = d.id), 0)
         + COALESCE((SELECT SUM(t.nominal) FROM transaksi t WHERE t.jenis = 'transfer' AND t.dompet_tujuan_id = d.id), 0)
         AS saldo
     FROM dompet d
     WHERE d.diarsipkan = 0
     ORDER BY d.id ASC`
  );
}

/** Ambil satu dompet berdasarkan id. */
export function getDompetById(id: number): DompetSaldo | null {
  return getDaftarDompet().find((d) => d.id === id) ?? null;
}

/** Total saldo seluruh dompet aktif. */
export function getTotalSaldo(): number {
  return getDaftarDompet().reduce((total, dompet) => total + dompet.saldo, 0);
}

/** Atur saldo awal dompet (dipakai onboarding). */
export function setSaldoAwalDompet(id: number, saldoAwal: number): void {
  db.runSync('UPDATE dompet SET saldo_awal = ? WHERE id = ?', [
    Math.round(saldoAwal),
    id,
  ]);
}

export interface DompetBaru {
  nama: string;
  jenis: string;
  ikon: string | null;
  warna: string | null;
  saldoAwal?: number;
}

/** Tambah dompet baru, mengembalikan id dompet. */
export function tambahDompet(input: DompetBaru): number {
  const hasil = db.runSync(
    'INSERT INTO dompet (nama, jenis, saldo_awal, ikon, warna) VALUES (?, ?, ?, ?, ?)',
    [
      input.nama.trim(),
      input.jenis,
      Math.round(input.saldoAwal ?? 0),
      input.ikon,
      input.warna,
    ]
  );
  return Number(hasil.lastInsertRowId);
}

/* ============================================================================
 * TRANSAKSI
 * ==========================================================================*/

export interface TransaksiRingkas {
  id: number;
  jenis: 'masuk' | 'keluar' | 'transfer';
  nominal: number;
  merchant: string | null;
  catatan: string | null;
  waktu: string;
  sumber: string | null;
  perasaan: string | null;
  kategori_id: number | null;
  kategori_nama: string | null;
  kategori_ikon: string | null;
  kategori_warna: string | null;
  dompet_nama: string | null;
  dompet_tujuan_nama: string | null;
  dompet_id: number;
  dompet_tujuan_id: number | null;
  teks_mentah: string | null;
}

/** N transaksi terakhir (default 5) untuk beranda. */
export function getTransaksiTerakhir(limit = 5): TransaksiRingkas[] {
  return db.getAllSync<TransaksiRingkas>(
    `SELECT
       t.id,
       t.jenis,
       t.nominal,
       t.merchant,
       t.catatan,
       t.waktu,
       t.sumber,
       t.perasaan,
       t.kategori_id,
       k.nama AS kategori_nama,
       k.ikon AS kategori_ikon,
       k.warna AS kategori_warna,
       d.nama AS dompet_nama,
       dt.nama AS dompet_tujuan_nama,
       t.dompet_id,
       t.dompet_tujuan_id,
       t.teks_mentah
     FROM transaksi t
     LEFT JOIN kategori k ON k.id = t.kategori_id
     LEFT JOIN dompet d ON d.id = t.dompet_id
     LEFT JOIN dompet dt ON dt.id = t.dompet_tujuan_id
     ORDER BY datetime(t.waktu) DESC, t.id DESC
     LIMIT ?`,
    [limit]
  );
}

export interface TransaksiBaru {
  jenis: 'masuk' | 'keluar' | 'transfer';
  nominal: number;
  kategoriId?: number | null;
  dompetId: number;
  dompetTujuanId?: number | null;
  merchant?: string | null;
  catatan?: string | null;
  waktu: string;
  sumber?: 'manual' | 'backtap' | 'tagihan';
  teksMentah?: string | null;
  perasaan?: 'worth' | 'sesal' | null;
}

/** Simpan transaksi baru, mengembalikan id transaksi. */
export function simpanTransaksi(input: TransaksiBaru): number {
  const hasil = db.runSync(
    `INSERT INTO transaksi
       (jenis, nominal, kategori_id, dompet_id, dompet_tujuan_id, merchant, catatan, waktu, sumber, teks_mentah, perasaan)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.jenis,
      Math.round(input.nominal),
      input.kategoriId ?? null,
      input.dompetId,
      input.dompetTujuanId ?? null,
      input.merchant?.trim() || null,
      input.catatan?.trim() || null,
      input.waktu,
      input.sumber ?? 'manual',
      input.teksMentah ?? null,
      input.perasaan ?? null,
    ]
  );
  return Number(hasil.lastInsertRowId);
}

/* ============================================================================
 * BUDGET KATEGORI
 * ==========================================================================*/

export interface BudgetKategori {
  id: number;
  nama: string;
  ikon: string | null;
  warna: string | null;
  budget: number;
  terpakai: number;
}

/** Kategori pengeluaran yang punya budget beserta realisasi periode aktif. */
export function getBudgetKategori(periode: PeriodeBudget): BudgetKategori[] {
  return db.getAllSync<BudgetKategori>(
    `SELECT
       k.id,
       k.nama,
       k.ikon,
       k.warna,
       k.budget_bulanan AS budget,
       COALESCE((
         SELECT SUM(t.nominal)
         FROM transaksi t
         WHERE t.kategori_id = k.id
           AND t.jenis = 'keluar'
           AND date(t.waktu) BETWEEN ? AND ?
       ), 0) AS terpakai
     FROM kategori k
     WHERE k.jenis = 'keluar' AND k.diarsipkan = 0 AND k.budget_bulanan > 0
     ORDER BY k.budget_bulanan DESC`,
    [periode.tanggal_mulai, periode.tanggal_selesai]
  );
}

/** Atur budget bulanan satu kategori. */
export function setBudgetKategori(kategoriId: number, budget: number): void {
  db.runSync('UPDATE kategori SET budget_bulanan = ? WHERE id = ?', [
    Math.max(0, Math.round(budget)),
    kategoriId,
  ]);
}

/* ============================================================================
 * JATAH HARIAN LOG (untuk Streak Hemat)
 * ==========================================================================*/

export interface JatahHarianLog {
  tanggal: string;
  jatah_harian: number;
  total_pengeluaran: number;
  hemat: number;
}

/** N log jatah harian terakhir, terbaru lebih dulu. */
export function getLogHarian(limit = 90): JatahHarianLog[] {
  return db.getAllSync<JatahHarianLog>(
    'SELECT tanggal, jatah_harian, total_pengeluaran, hemat FROM jatah_harian_log ORDER BY tanggal DESC LIMIT ?',
    [limit]
  );
}

/** Simpan/perbarui log jatah harian untuk sebuah tanggal. */
export function simpanLogHarian(
  tanggal: string,
  jatahHarian: number,
  totalPengeluaran: number,
  hemat: boolean
): void {
  db.runSync(
    `INSERT INTO jatah_harian_log (tanggal, jatah_harian, total_pengeluaran, hemat)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(tanggal) DO UPDATE SET
       jatah_harian = excluded.jatah_harian,
       total_pengeluaran = excluded.total_pengeluaran,
       hemat = excluded.hemat`,
    [tanggal, Math.round(jatahHarian), Math.round(totalPengeluaran), hemat ? 1 : 0]
  );
}

/* ============================================================================
 * ONBOARDING
 * ==========================================================================*/

/** Tandai onboarding telah selesai. */
export function tandaiOnboardingSelesai(): void {
  setPengaturan('sudah_onboarding', '1');
}

/** Apakah onboarding sudah pernah diselesaikan. */
export function sudahOnboarding(): boolean {
  return getPengaturan('sudah_onboarding') === '1';
}

/* ============================================================================
 * RIWAYAT (pencarian & filter)
 * ==========================================================================*/

const SELECT_TRANSAKSI = `
  SELECT
    t.id,
    t.jenis,
    t.nominal,
    t.merchant,
    t.catatan,
    t.waktu,
    t.sumber,
    t.perasaan,
    t.kategori_id,
    k.nama AS kategori_nama,
    k.ikon AS kategori_ikon,
    k.warna AS kategori_warna,
    d.nama AS dompet_nama,
    dt.nama AS dompet_tujuan_nama,
    t.dompet_id,
    t.dompet_tujuan_id,
    t.teks_mentah
  FROM transaksi t
  LEFT JOIN kategori k ON k.id = t.kategori_id
  LEFT JOIN dompet d ON d.id = t.dompet_id
  LEFT JOIN dompet dt ON dt.id = t.dompet_tujuan_id`;

export interface FilterRiwayat {
  cari?: string;
  /** Format `YYYY-MM`. */
  bulan?: string;
  kategoriId?: number | null;
  dompetId?: number | null;
  jenis?: 'masuk' | 'keluar' | 'transfer' | null;
  limit?: number;
}

/** Daftar transaksi dengan pencarian dan filter opsional. */
export function getRiwayat(filter: FilterRiwayat = {}): TransaksiRingkas[] {
  const syarat: string[] = [];
  const params: (string | number)[] = [];

  if (filter.bulan) {
    syarat.push("strftime('%Y-%m', t.waktu) = ?");
    params.push(filter.bulan);
  }
  if (filter.jenis) {
    syarat.push('t.jenis = ?');
    params.push(filter.jenis);
  }
  if (filter.kategoriId) {
    syarat.push('t.kategori_id = ?');
    params.push(filter.kategoriId);
  }
  if (filter.dompetId) {
    syarat.push('(t.dompet_id = ? OR t.dompet_tujuan_id = ?)');
    params.push(filter.dompetId, filter.dompetId);
  }
  const cari = filter.cari?.trim();
  if (cari) {
    const term = `%${cari}%`;
    syarat.push('(t.merchant LIKE ? OR t.catatan LIKE ? OR k.nama LIKE ? OR d.nama LIKE ?)');
    params.push(term, term, term, term);
  }

  const where = syarat.length > 0 ? `WHERE ${syarat.join(' AND ')}` : '';
  const limit =
    filter.limit && filter.limit > 0 ? `LIMIT ${Math.floor(filter.limit)}` : '';

  return db.getAllSync<TransaksiRingkas>(
    `${SELECT_TRANSAKSI} ${where} ORDER BY datetime(t.waktu) DESC, t.id DESC ${limit}`,
    params
  );
}

/** Ambil satu transaksi lengkap untuk layar edit. */
export function getTransaksiById(id: number): TransaksiRingkas | null {
  return (
    db.getFirstSync<TransaksiRingkas>(`${SELECT_TRANSAKSI} WHERE t.id = ?`, [id]) ?? null
  );
}

/** Total pemasukan & pengeluaran pada satu bulan (`YYYY-MM`). */
export function getRingkasanBulan(bulan: string): { masuk: number; keluar: number } {
  const { mulai, selesai } = rentangBulan(bulan);
  const row = db.getFirstSync<{ masuk: number | null; keluar: number | null }>(
    `SELECT
       SUM(CASE WHEN jenis = 'masuk' THEN nominal ELSE 0 END) AS masuk,
       SUM(CASE WHEN jenis = 'keluar' THEN nominal ELSE 0 END) AS keluar
     FROM transaksi
     WHERE date(waktu) BETWEEN ? AND ?`,
    [toDateStr(mulai), toDateStr(selesai)]
  );
  return { masuk: row?.masuk ?? 0, keluar: row?.keluar ?? 0 };
}

/** Ubah transaksi yang sudah ada lalu sinkronkan log jatah harian. */
export function updateTransaksi(id: number, input: TransaksiBaru): void {
  const lama = db.getFirstSync<{ waktu: string }>(
    'SELECT waktu FROM transaksi WHERE id = ?',
    [id]
  );
  db.runSync(
    `UPDATE transaksi SET
       jenis = ?, nominal = ?, kategori_id = ?, dompet_id = ?, dompet_tujuan_id = ?,
       merchant = ?, catatan = ?, waktu = ?, sumber = ?, teks_mentah = ?, perasaan = ?
     WHERE id = ?`,
    [
      input.jenis,
      Math.round(input.nominal),
      input.kategoriId ?? null,
      input.dompetId,
      input.dompetTujuanId ?? null,
      input.merchant?.trim() || null,
      input.catatan?.trim() || null,
      input.waktu,
      input.sumber ?? 'manual',
      input.teksMentah ?? null,
      input.perasaan ?? null,
      id,
    ]
  );
  if (lama) getKondisiJatah(lama.waktu.slice(0, 10));
  if (lama?.waktu.slice(0, 10) !== input.waktu.slice(0, 10)) {
    getKondisiJatah(input.waktu.slice(0, 10));
  }
}

/** Hapus transaksi lalu sinkronkan log jatah harian tanggal terkait. */
export function hapusTransaksi(id: number): void {
  const lama = db.getFirstSync<{ waktu: string }>(
    'SELECT waktu FROM transaksi WHERE id = ?',
    [id]
  );
  db.runSync('DELETE FROM transaksi WHERE id = ?', [id]);
  if (lama) getKondisiJatah(lama.waktu.slice(0, 10));
}

/* ============================================================================
 * TAGIHAN RUTIN (F-14)
 * ==========================================================================*/

export interface TagihanStatus {
  id: number;
  nama: string;
  nominal: number;
  kategori_id: number | null;
  kategori_nama: string | null;
  kategori_ikon: string | null;
  dompet_id: number | null;
  tanggal_jatuh_tempo: number;
  berulang: string;
  jatuh_tempo: string;
  hari_lagi: number;
  lunas: boolean;
}

/** Daftar tagihan aktif dengan status lunas & hitung mundur untuk periode ini. */
export function getTagihanStatus(
  periode: PeriodeBudget,
  acuan: string = todayStr()
): TagihanStatus[] {
  const rows = db.getAllSync<{
    id: number;
    nama: string;
    nominal: number;
    kategori_id: number | null;
    kategori_nama: string | null;
    kategori_ikon: string | null;
    dompet_id: number | null;
    tanggal_jatuh_tempo: number;
    berulang: string;
    lunas: number;
  }>(
    `SELECT
       tg.id, tg.nama, tg.nominal, tg.kategori_id, tg.dompet_id,
       tg.tanggal_jatuh_tempo, tg.berulang,
       k.nama AS kategori_nama, k.ikon AS kategori_ikon,
       CASE WHEN pb.id IS NULL THEN 0 ELSE 1 END AS lunas
     FROM tagihan tg
     LEFT JOIN kategori k ON k.id = tg.kategori_id
     LEFT JOIN pembayaran_tagihan pb
       ON pb.tagihan_id = tg.id AND pb.periode = ?
     WHERE tg.aktif = 1
     ORDER BY tg.id ASC`,
    [periode.tanggal_mulai]
  );

  const acuanDate = parseDateStr(acuan);
  const hasil = rows.map<TagihanStatus>((r) => {
    const maxHari = new Date(acuanDate.getFullYear(), acuanDate.getMonth() + 1, 0).getDate();
    const hari = Math.min(Math.max(r.tanggal_jatuh_tempo, 1), maxHari);
    const jatuh = new Date(acuanDate.getFullYear(), acuanDate.getMonth(), hari);
    const selisih = Math.round((jatuh.getTime() - acuanDate.getTime()) / 86_400_000);
    return {
      id: r.id,
      nama: r.nama,
      nominal: r.nominal,
      kategori_id: r.kategori_id,
      kategori_nama: r.kategori_nama,
      kategori_ikon: r.kategori_ikon,
      dompet_id: r.dompet_id,
      tanggal_jatuh_tempo: r.tanggal_jatuh_tempo,
      berulang: r.berulang,
      jatuh_tempo: toDateStr(jatuh),
      hari_lagi: selisih,
      lunas: r.lunas === 1,
    };
  });

  return hasil.sort((a, b) => {
    if (a.lunas !== b.lunas) return a.lunas ? 1 : -1;
    return a.hari_lagi - b.hari_lagi;
  });
}

export interface TagihanBaruInput {
  nama: string;
  nominal: number;
  kategoriId?: number | null;
  dompetId?: number | null;
  tanggalJatuhTempo: number;
  berulang?: 'bulanan' | 'mingguan';
}

/** Tambah tagihan rutin baru, mengembalikan id. */
export function tambahTagihan(input: TagihanBaruInput): number {
  const hasil = db.runSync(
    `INSERT INTO tagihan
       (nama, nominal, kategori_id, dompet_id, tanggal_jatuh_tempo, berulang, aktif)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [
      input.nama.trim(),
      Math.round(input.nominal),
      input.kategoriId ?? null,
      input.dompetId ?? null,
      Math.min(Math.max(Math.round(input.tanggalJatuhTempo), 1), 31),
      input.berulang ?? 'bulanan',
    ]
  );
  return Number(hasil.lastInsertRowId);
}

/** Hapus tagihan beserta riwayat pembayarannya. */
export function hapusTagihan(id: number): void {
  db.runSync('DELETE FROM pembayaran_tagihan WHERE tagihan_id = ?', [id]);
  db.runSync('DELETE FROM tagihan WHERE id = ?', [id]);
}

/**
 * Tandai tagihan sudah dibayar: buat transaksi pengeluaran (sumber `tagihan`)
 * lalu catat pembayaran untuk periode ini. Mengembalikan id transaksi.
 */
export function bayarTagihan(
  tagihan: TagihanStatus,
  periode: PeriodeBudget,
  waktu: string = toDateTimeStr(new Date())
): number {
  const dompetId = tagihan.dompet_id ?? getDaftarDompet()[0]?.id ?? 0;
  if (!dompetId) throw new Error('Belum ada dompet untuk membayar tagihan.');
  const trxId = simpanTransaksi({
    jenis: 'keluar',
    nominal: tagihan.nominal,
    kategoriId: tagihan.kategori_id,
    dompetId,
    merchant: tagihan.nama,
    catatan: 'Pembayaran tagihan',
    waktu,
    sumber: 'tagihan',
  });
  db.runSync(
    'INSERT INTO pembayaran_tagihan (tagihan_id, transaksi_id, periode) VALUES (?, ?, ?)',
    [tagihan.id, trxId, periode.tanggal_mulai]
  );
  getKondisiJatah(waktu.slice(0, 10));
  return trxId;
}

/* ============================================================================
 * TARGET TABUNGAN (F-15)
 * ==========================================================================*/

export interface TargetTabungan {
  id: number;
  nama: string;
  nominal_target: number;
  tenggat: string | null;
  ikon: string | null;
  selesai: boolean;
  terkumpul: number;
  persen: number;
  /** `YYYY-MM-DD` perkiraan tercapai, atau "Tercapai", atau null. */
  estimasi: string | null;
}

/** Daftar target tabungan beserta progress dan estimasi tercapai. */
export function getTargetTabungan(): TargetTabungan[] {
  const rows = db.getAllSync<{
    id: number;
    nama: string;
    nominal_target: number;
    tenggat: string | null;
    ikon: string | null;
    selesai: number;
    terkumpul: number;
    setoran_awal: string | null;
  }>(
    `SELECT
       tg.id, tg.nama, tg.nominal_target, tg.tenggat, tg.ikon, tg.selesai,
       COALESCE((SELECT SUM(s.nominal) FROM setoran_tabungan s WHERE s.target_id = tg.id), 0) AS terkumpul,
       (SELECT MIN(s.waktu) FROM setoran_tabungan s WHERE s.target_id = tg.id) AS setoran_awal
     FROM target_tabungan tg
     ORDER BY tg.selesai ASC, tg.id ASC`
  );

  const hariIniMs = parseDateStr(todayStr()).getTime();
  return rows.map<TargetTabungan>((r) => {
    const persen =
      r.nominal_target > 0
        ? Math.min(100, Math.round((r.terkumpul / r.nominal_target) * 100))
        : 0;

    let estimasi: string | null = null;
    if (r.nominal_target > 0 && r.terkumpul >= r.nominal_target) {
      estimasi = 'Tercapai';
    } else if (r.setoran_awal && r.terkumpul > 0) {
      const mulaiMs = parseDateStr(r.setoran_awal).getTime();
      const jumlahHari = Math.max(1, Math.round((hariIniMs - mulaiMs) / 86_400_000) + 1);
      const perHari = r.terkumpul / jumlahHari;
      const sisa = r.nominal_target - r.terkumpul;
      if (perHari > 0) {
        estimasi = toDateStr(addDays(new Date(), Math.ceil(sisa / perHari)));
      }
    }

    return {
      id: r.id,
      nama: r.nama,
      nominal_target: r.nominal_target,
      tenggat: r.tenggat,
      ikon: r.ikon,
      selesai: r.selesai === 1,
      terkumpul: r.terkumpul,
      persen,
      estimasi,
    };
  });
}

export interface TargetBaruInput {
  nama: string;
  nominalTarget: number;
  tenggat?: string | null;
  ikon?: string | null;
}

/** Buat target tabungan baru, mengembalikan id. */
export function tambahTargetTabungan(input: TargetBaruInput): number {
  const hasil = db.runSync(
    'INSERT INTO target_tabungan (nama, nominal_target, tenggat, ikon, selesai) VALUES (?, ?, ?, ?, 0)',
    [
      input.nama.trim(),
      Math.max(0, Math.round(input.nominalTarget)),
      input.tenggat ?? null,
      input.ikon ?? 'wallet',
    ]
  );
  return Number(hasil.lastInsertRowId);
}

/** Hapus target tabungan beserta setorannya. */
export function hapusTargetTabungan(id: number): void {
  db.runSync('DELETE FROM setoran_tabungan WHERE target_id = ?', [id]);
  db.runSync('DELETE FROM target_tabungan WHERE id = ?', [id]);
}

/** Catat setoran ke target; tandai selesai bila target tercapai. */
export function setorTabungan(
  targetId: number,
  nominal: number,
  waktu: string = toDateTimeStr(new Date())
): void {
  const nilai = Math.max(0, Math.round(nominal));
  if (nilai <= 0) return;
  db.runSync(
    'INSERT INTO setoran_tabungan (target_id, nominal, waktu) VALUES (?, ?, ?)',
    [targetId, nilai, waktu]
  );
  const row = db.getFirstSync<{ total: number | null; target: number | null }>(
    `SELECT
       (SELECT COALESCE(SUM(nominal), 0) FROM setoran_tabungan WHERE target_id = ?) AS total,
       (SELECT nominal_target FROM target_tabungan WHERE id = ?) AS target`,
    [targetId, targetId]
  );
  if (row && row.target && row.target > 0 && (row.total ?? 0) >= row.target) {
    db.runSync('UPDATE target_tabungan SET selesai = 1 WHERE id = ?', [targetId]);
  }
}

/* ============================================================================
 * PATUNGAN & UTANG (F-16)
 * ==========================================================================*/

export type ArahPatungan = 'dia_utang' | 'aku_utang';

export interface PatunganItem {
  id: number;
  nama_orang: string;
  nominal: number;
  arah: ArahPatungan;
  catatan: string | null;
  lunas: boolean;
  waktu: string;
}

/** Daftar patungan berdasarkan status lunas (default: belum lunas). */
export function getPatungan(lunas = false): PatunganItem[] {
  const rows = db.getAllSync<{
    id: number;
    nama_orang: string;
    nominal: number;
    arah: ArahPatungan;
    catatan: string | null;
    lunas: number;
    waktu: string;
  }>(
    'SELECT id, nama_orang, nominal, arah, catatan, lunas, waktu FROM patungan WHERE lunas = ? ORDER BY datetime(waktu) DESC, id DESC',
    [lunas ? 1 : 0]
  );
  return rows.map((r) => ({ ...r, lunas: r.lunas === 1 }));
}

export interface RingkasanPatungan {
  /** Total orang berutang ke kamu (belum lunas). */
  diaUtang: number;
  /** Total kamu berutang ke orang lain (belum lunas). */
  akuUtang: number;
}

/** Ringkasan utang-piutang yang belum lunas. */
export function getRingkasanPatungan(): RingkasanPatungan {
  const row = db.getFirstSync<{ dia: number | null; aku: number | null }>(
    `SELECT
       SUM(CASE WHEN arah = 'dia_utang' THEN nominal ELSE 0 END) AS dia,
       SUM(CASE WHEN arah = 'aku_utang' THEN nominal ELSE 0 END) AS aku
     FROM patungan
     WHERE lunas = 0`
  );
  return { diaUtang: row?.dia ?? 0, akuUtang: row?.aku ?? 0 };
}

export interface PatunganBaruInput {
  namaOrang: string;
  nominal: number;
  arah: ArahPatungan;
  catatan?: string | null;
  waktu?: string;
}

/** Tambah catatan patungan/utang, mengembalikan id. */
export function tambahPatungan(input: PatunganBaruInput): number {
  const hasil = db.runSync(
    'INSERT INTO patungan (nama_orang, nominal, arah, catatan, lunas, waktu) VALUES (?, ?, ?, ?, 0, ?)',
    [
      input.namaOrang.trim(),
      Math.round(input.nominal),
      input.arah,
      input.catatan?.trim() || null,
      input.waktu ?? toDateTimeStr(new Date()),
    ]
  );
  return Number(hasil.lastInsertRowId);
}

/** Tandai satu patungan lunas. */
export function tandaiLunasPatungan(id: number): void {
  db.runSync('UPDATE patungan SET lunas = 1 WHERE id = ?', [id]);
}

/** Hapus catatan patungan. */
export function hapusPatungan(id: number): void {
  db.runSync('DELETE FROM patungan WHERE id = ?', [id]);
}

/* ============================================================================
 * LAPORAN (F-13, K-05)
 * ==========================================================================*/

export interface KategoriLaporan {
  id: number;
  nama: string;
  ikon: string | null;
  warna: string | null;
  total: number;
  persen: number;
}

export type StatusHari = 'hemat' | 'hampir' | 'lewat' | 'kosong';

export interface HariLaporan {
  tanggal: string;
  hari: number;
  total: number;
  jatah: number;
  status: StatusHari;
}

export interface MingguLaporan {
  label: string;
  mulai: string;
  selesai: string;
  total: number;
  aktif: boolean;
}

export interface SesalLaporan {
  label: string;
  total: number;
}

export interface LaporanBulan {
  bulan: string;
  namaBulan: string;
  totalKeluar: number;
  totalMasuk: number;
  rataHari: number;
  totalBulanLalu: number;
  /** Perubahan persen vs bulan lalu; null jika tidak ada pembanding. */
  perubahan: number | null;
  kategori: KategoriLaporan[];
  mingguan: MingguLaporan[];
  batasMingguan: number;
  heatmap: HariLaporan[];
  offsetAwal: number;
  jumlahHari: number;
  sesalTotal: number;
  sesalCount: number;
  sesalList: SesalLaporan[];
  streakTerbaik: number;
}

/** Data lengkap layar Laporan untuk satu bulan. */
export function getLaporanBulan(bulan: string = bulanStr()): LaporanBulan {
  const { tahun, bulanIndex, mulai, selesai, jumlahHari } = rentangBulan(bulan);
  const mulaiStr = toDateStr(mulai);
  const selesaiStr = toDateStr(selesai);
  const hariIni = todayStr();
  const bulanIni = bulanStr();

  const ringkasan = getRingkasanBulan(bulan);
  const totalKeluar = ringkasan.keluar;
  const totalMasuk = ringkasan.masuk;

  let hariTerlewati = jumlahHari;
  if (bulan === bulanIni) hariTerlewati = parseDateStr(hariIni).getDate();
  else if (bulan > bulanIni) hariTerlewati = 0;
  const rataHari = hariTerlewati > 0 ? totalKeluar / hariTerlewati : 0;

  const bulanLaluFinal =
    bulanIndex === 0 ? `${tahun - 1}-12` : `${tahun}-${String(bulanIndex).padStart(2, '0')}`;
  const totalBulanLalu = getRingkasanBulan(bulanLaluFinal).keluar;
  let perubahan: number | null = 0;
  if (totalBulanLalu === 0) perubahan = totalKeluar > 0 ? null : 0;
  else perubahan = ((totalKeluar - totalBulanLalu) / totalBulanLalu) * 100;

  const kategoriRows = db.getAllSync<{
    id: number | null;
    nama: string | null;
    ikon: string | null;
    warna: string | null;
    total: number;
  }>(
    `SELECT
       t.kategori_id AS id,
       k.nama AS nama,
       k.ikon AS ikon,
       k.warna AS warna,
       SUM(t.nominal) AS total
     FROM transaksi t
     LEFT JOIN kategori k ON k.id = t.kategori_id
     WHERE t.jenis = 'keluar' AND date(t.waktu) BETWEEN ? AND ?
     GROUP BY t.kategori_id
     ORDER BY total DESC`,
    [mulaiStr, selesaiStr]
  );

  const kategoriMentah: KategoriLaporan[] = kategoriRows.map((r) => ({
    id: r.id ?? -1,
    nama: r.nama ?? 'Tanpa kategori',
    ikon: r.ikon,
    warna: r.warna,
    total: r.total,
    persen: totalKeluar > 0 ? (r.total / totalKeluar) * 100 : 0,
  }));

  let kategori = kategoriMentah;
  if (kategoriMentah.length > 4) {
    const top = kategoriMentah.slice(0, 3);
    const sisa = kategoriMentah.slice(3);
    const totalSisa = sisa.reduce((acc, k) => acc + k.total, 0);
    kategori = [
      ...top,
      {
        id: -9,
        nama: 'Lainnya',
        ikon: 'ellipsis',
        warna: null,
        total: totalSisa,
        persen: totalKeluar > 0 ? (totalSisa / totalKeluar) * 100 : 0,
      },
    ];
  }

  const perMingguRows = db.getAllSync<{ tanggal: string; total: number }>(
    `SELECT date(waktu) AS tanggal, SUM(nominal) AS total
     FROM transaksi
     WHERE jenis = 'keluar' AND date(waktu) BETWEEN ? AND ?
     GROUP BY date(waktu)`,
    [mulaiStr, selesaiStr]
  );
  const perHari = new Map<string, number>();
  for (const r of perMingguRows) perHari.set(r.tanggal, r.total);

  const mingguan: MingguLaporan[] = [];
  for (let i = 0; i * 7 + 1 <= jumlahHari; i += 1) {
    const awalHari = i * 7 + 1;
    const akhirHari = Math.min(jumlahHari, awalHari + 6);
    const awalDate = new Date(tahun, bulanIndex, awalHari);
    const akhirDate = new Date(tahun, bulanIndex, akhirHari);
    let total = 0;
    for (let d = awalHari; d <= akhirHari; d += 1) {
      total += perHari.get(toDateStr(new Date(tahun, bulanIndex, d))) ?? 0;
    }
    const aktif =
      bulan === bulanIni &&
      parseDateStr(hariIni).getDate() >= awalHari &&
      parseDateStr(hariIni).getDate() <= akhirHari;
    mingguan.push({
      label: `Mgg ${i + 1}`,
      mulai: toDateStr(awalDate),
      selesai: toDateStr(akhirDate),
      total,
      aktif,
    });
  }

  const kondisi = getKondisiJatah(hariIni);
  const batasMingguan = Math.max(0, Math.round(kondisi.jatah.jatahHarian * 7));

  const logRows = db.getAllSync<{ tanggal: string; jatah_harian: number }>(
    'SELECT tanggal, jatah_harian FROM jatah_harian_log WHERE tanggal BETWEEN ? AND ?',
    [mulaiStr, selesaiStr]
  );
  const jatahPerHari = new Map<string, number>();
  for (const r of logRows) jatahPerHari.set(r.tanggal, r.jatah_harian);

  const jatahSekarang = Math.max(0, Math.round(kondisi.jatah.jatahHarian));
  const heatmap: HariLaporan[] = [];
  for (let d = 1; d <= jumlahHari; d += 1) {
    const tanggal = toDateStr(new Date(tahun, bulanIndex, d));
    const total = perHari.get(tanggal) ?? 0;
    const jatah = jatahPerHari.get(tanggal) ?? jatahSekarang;
    let status: StatusHari;
    if (tanggal > hariIni) status = 'kosong';
    else if (jatah > 0 && total > jatah) status = 'lewat';
    else if (jatah > 0 && total >= jatah * 0.8) status = 'hampir';
    else status = 'hemat';
    heatmap.push({ tanggal, hari: d, total, jatah, status });
  }

  const sesalRows = db.getAllSync<{ label: string; total: number }>(
    `SELECT
       COALESCE(NULLIF(TRIM(t.merchant), ''), NULLIF(TRIM(t.catatan), ''), k.nama, 'Pengeluaran') AS label,
       SUM(t.nominal) AS total
     FROM transaksi t
     LEFT JOIN kategori k ON k.id = t.kategori_id
     WHERE t.jenis = 'keluar' AND t.perasaan = 'sesal' AND date(t.waktu) BETWEEN ? AND ?
     GROUP BY label
     ORDER BY total DESC`,
    [mulaiStr, selesaiStr]
  );
  const sesalTotal = sesalRows.reduce((acc, r) => acc + r.total, 0);
  const sesalCountRow = db.getFirstSync<{ jumlah: number }>(
    `SELECT COUNT(*) AS jumlah FROM transaksi
     WHERE jenis = 'keluar' AND perasaan = 'sesal' AND date(waktu) BETWEEN ? AND ?`,
    [mulaiStr, selesaiStr]
  );

  const streakTerbaik = hitungStreakTerbaik(getLogHarian(3650));

  return {
    bulan,
    namaBulan: formatBulanTahun(bulan),
    totalKeluar,
    totalMasuk,
    rataHari,
    totalBulanLalu,
    perubahan,
    kategori,
    mingguan,
    batasMingguan,
    heatmap,
    offsetAwal: mulai.getDay(),
    jumlahHari,
    sesalTotal,
    sesalCount: sesalCountRow?.jumlah ?? 0,
    sesalList: sesalRows.slice(0, 5),
    streakTerbaik,
  };
}

/* ============================================================================
 * RINGKASAN MINGGUAN (K-07)
 * ==========================================================================*/

export interface HariMingguan {
  tanggal: string;
  label: string;
  total: number;
}

export interface KategoriMingguan {
  nama: string;
  total: number;
}

export interface RingkasanMingguan {
  mulai: string;
  selesai: string;
  totalKeluar: number;
  totalMasuk: number;
  kategoriTerbesar: KategoriMingguan | null;
  streak: number;
  jatahHarian: number;
  hari: HariMingguan[];
  sesalTotal: number;
}

/** Ringkasan 7 hari terakhir untuk layar Ringkasan Mingguan bersuara. */
export function getRingkasanMingguan(acuan: string = todayStr()): RingkasanMingguan {
  const akhir = parseDateStr(acuan);
  const mulai = addDays(akhir, -6);
  const mulaiStr = toDateStr(mulai);
  const selesaiStr = toDateStr(akhir);

  const perHariRows = db.getAllSync<{ tanggal: string; total: number }>(
    `SELECT date(waktu) AS tanggal, SUM(nominal) AS total
     FROM transaksi
     WHERE jenis = 'keluar' AND date(waktu) BETWEEN ? AND ?
     GROUP BY date(waktu)`,
    [mulaiStr, selesaiStr]
  );
  const perHari = new Map<string, number>();
  for (const r of perHariRows) perHari.set(r.tanggal, r.total);

  const hari: HariMingguan[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(mulai, i);
    const tanggal = toDateStr(d);
    hari.push({
      tanggal,
      label: NAMA_HARI[d.getDay()].charAt(0),
      total: perHari.get(tanggal) ?? 0,
    });
  }

  const totalKeluar = hari.reduce((acc, h) => acc + h.total, 0);
  const totalMasukRow = db.getFirstSync<{ total: number | null }>(
    `SELECT SUM(nominal) AS total FROM transaksi
     WHERE jenis = 'masuk' AND date(waktu) BETWEEN ? AND ?`,
    [mulaiStr, selesaiStr]
  );

  const kategoriRow = db.getFirstSync<{ nama: string | null; total: number | null }>(
    `SELECT k.nama AS nama, SUM(t.nominal) AS total
     FROM transaksi t
     LEFT JOIN kategori k ON k.id = t.kategori_id
     WHERE t.jenis = 'keluar' AND date(t.waktu) BETWEEN ? AND ?
     GROUP BY t.kategori_id
     ORDER BY total DESC
     LIMIT 1`,
    [mulaiStr, selesaiStr]
  );

  const sesalRow = db.getFirstSync<{ total: number | null }>(
    `SELECT SUM(nominal) AS total FROM transaksi
     WHERE jenis = 'keluar' AND perasaan = 'sesal' AND date(waktu) BETWEEN ? AND ?`,
    [mulaiStr, selesaiStr]
  );

  const kondisi = getKondisiJatah(acuan);

  return {
    mulai: mulaiStr,
    selesai: selesaiStr,
    totalKeluar,
    totalMasuk: totalMasukRow?.total ?? 0,
    kategoriTerbesar:
      kategoriRow?.nama && (kategoriRow.total ?? 0) > 0
        ? { nama: kategoriRow.nama, total: kategoriRow.total ?? 0 }
        : null,
    streak: hitungStreakHemat(getLogHarian(90), acuan),
    jatahHarian: Math.max(0, Math.round(kondisi.jatah.jatahHarian)),
    hari,
    sesalTotal: sesalRow?.total ?? 0,
  };
}
