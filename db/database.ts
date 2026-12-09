import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('spendly.db');

export function initDatabase() {
  db.execSync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS dompet (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      jenis TEXT NOT NULL,
      saldo_awal INTEGER DEFAULT 0,
      ikon TEXT,
      warna TEXT,
      diarsipkan INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS kategori (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      jenis TEXT NOT NULL,
      ikon TEXT,
      warna TEXT,
      budget_bulanan INTEGER DEFAULT 0,
      diarsipkan INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS transaksi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis TEXT NOT NULL,
      nominal INTEGER NOT NULL,
      kategori_id INTEGER,
      dompet_id INTEGER NOT NULL,
      dompet_tujuan_id INTEGER,
      merchant TEXT,
      catatan TEXT,
      waktu TEXT NOT NULL,
      sumber TEXT DEFAULT 'manual',
      teks_mentah TEXT,
      perasaan TEXT,
      dibuat_pada TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS periode_budget (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tanggal_mulai TEXT NOT NULL,
      tanggal_selesai TEXT NOT NULL,
      total_budget INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jatah_harian_log (
      tanggal TEXT PRIMARY KEY,
      jatah_harian INTEGER NOT NULL,
      total_pengeluaran INTEGER DEFAULT 0,
      hemat INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS tagihan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      nominal INTEGER NOT NULL,
      kategori_id INTEGER,
      dompet_id INTEGER,
      tanggal_jatuh_tempo INTEGER NOT NULL,
      berulang TEXT DEFAULT 'bulanan',
      aktif INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS pembayaran_tagihan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tagihan_id INTEGER NOT NULL,
      transaksi_id INTEGER NOT NULL,
      periode TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS target_tabungan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      nominal_target INTEGER NOT NULL,
      tenggat TEXT,
      ikon TEXT,
      selesai INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS setoran_tabungan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_id INTEGER NOT NULL,
      nominal INTEGER NOT NULL,
      waktu TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patungan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_orang TEXT NOT NULL,
      nominal INTEGER NOT NULL,
      arah TEXT NOT NULL,
      catatan TEXT,
      lunas INTEGER DEFAULT 0,
      waktu TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS aturan_merchant (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kata_kunci TEXT NOT NULL,
      kategori_id INTEGER NOT NULL,
      prioritas INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS pengaturan (
      kunci TEXT PRIMARY KEY,
      nilai TEXT NOT NULL
    );
  `);

  seedInitialData();
}

function seedInitialData() {
  // 1. Seed Dompet Bawaan
  const cekDompet = db.getFirstSync<{ count: number }>('SELECT COUNT(*) as count FROM dompet');
  if (cekDompet && cekDompet.count === 0) {
    const dompetAwal = [
      ['Tunai', 'tunai', 0, 'wallet', '#10B981'],
      ['SeaBank', 'bank', 0, 'landmark', '#F97316'],
      ['BRI', 'bank', 0, 'credit-card', '#2563EB'],
    ];
    for (const [nama, jenis, saldo, ikon, warna] of dompetAwal) {
      db.runSync(
        'INSERT INTO dompet (nama, jenis, saldo_awal, ikon, warna) VALUES (?, ?, ?, ?, ?)',
        [nama, jenis, saldo, ikon, warna]
      );
    }
  }

  // 2. Seed Kategori Pengeluaran & Pemasukan Bawaan
  const cekKategori = db.getFirstSync<{ count: number }>('SELECT COUNT(*) as count FROM kategori');
  if (cekKategori && cekKategori.count === 0) {
    const kategoriAwal = [
      // Pengeluaran
      ['Makan', 'keluar', 'utensils', '#EF4444'],
      ['Transport', 'keluar', 'bike', '#3B82F6'],
      ['Kuota & Pulsa', 'keluar', 'wifi', '#8B5CF6'],
      ['Laundry', 'keluar', 'shirt', '#06B6D4'],
      ['Kebutuhan Kos', 'keluar', 'home', '#F59E0B'],
      ['Jajan', 'keluar', 'coffee', '#EC4899'],
      ['Hiburan', 'keluar', 'gamepad-2', '#6366F1'],
      ['Kesehatan', 'keluar', 'heart-pulse', '#14B8A6'],
      ['Pendidikan', 'keluar', 'book-open', '#0EA5E9'],
      ['Lainnya', 'keluar', 'ellipsis', '#64748B'],
      // Pemasukan
      ['Kiriman Bulanan', 'masuk', 'banknote', '#10B981'],
      ['Beasiswa', 'masuk', 'graduation-cap', '#059669'],
      ['Part-time/Freelance', 'masuk', 'briefcase', '#0D9488'],
      ['Hadiah/THR', 'masuk', 'gift', '#84CC16'],
      ['Lainnya', 'masuk', 'plus-circle', '#64748B'],
    ];
    for (const [nama, jenis, ikon, warna] of kategoriAwal) {
      db.runSync(
        'INSERT INTO kategori (nama, jenis, ikon, warna) VALUES (?, ?, ?, ?)',
        [nama, jenis, ikon, warna]
      );
    }
  }

  // 3. Seed Pengaturan Default
  const pengaturanDefault: Record<string, string> = {
    budget_bulanan_default: '2500000',
    tanggal_mulai_periode: '1',
    batas_minimal_harian: '20000',
    suara_konfirmasi: '1',
    peringatan_budget: '1',
    pengingat_tagihan: '1',
    ringkasan_mingguan: '1',
    mode_tampilan: 'sistem',
    sudah_onboarding: '0',
  };

  for (const [kunci, nilai] of Object.entries(pengaturanDefault)) {
    db.runSync(
      'INSERT OR IGNORE INTO pengaturan (kunci, nilai) VALUES (?, ?)',
      [kunci, nilai]
    );
  }
}