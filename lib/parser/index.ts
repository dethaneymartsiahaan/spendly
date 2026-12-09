import { db } from '../../db/database';
import { deteksiSeaBank, parseStrukSeaBank } from './seabank';
import { deteksiBRI, parseStrukBRI } from './bri';
import {
  HasilParseStruk,
  ekstrakNominalUmum,
  ekstrakWaktuUmum,
} from './umum';

export interface HasilAutoCatat extends HasilParseStruk {
  dompetId: number;
  kategoriId: number;
  isDuplikat: boolean;
  transaksiDuplikatInfo?: {
    nominal: number;
    merchant: string;
    waktu: string;
  };
}

// Kata kunci bawaan sebelum user melatih aturan sendiri
const ATURAN_BAWAAN: { kata: string[]; kategoriNama: string }[] = [
  { kata: ['warung', 'geprek', 'bakso', 'mie', 'nasi', 'pecel', 'sate', 'padang', 'warteg', 'kantin', 'ayam', 'bebek'], kategoriNama: 'Makan' },
  { kata: ['kopi', 'cafe', 'kafe', 'boba', 'teh', 'mixue', 'chatime', 'janji', 'kenangan', 'roti', 'martabak', 'seblak'], kategoriNama: 'Jajan' },
  { kata: ['grab', 'gojek', 'maxim', 'pertamina', 'spbu', 'shell', 'parkir', 'transmusi'], kategoriNama: 'Transport' },
  { kata: ['telkomsel', 'indosat', 'xl', 'axis', 'tri', 'by.u', 'pulsa', 'kuota'], kategoriNama: 'Kuota & Pulsa' },
  { kata: ['laundry', 'londri', 'cuci'], kategoriNama: 'Laundry' },
  { kata: ['indomaret', 'alfamart', 'alfamidi', 'token', 'pln', 'galon', 'sabun'], kategoriNama: 'Kebutuhan Kos' },
  { kata: ['apotek', 'kimia farma', 'k24', 'klinik', 'dokter'], kategoriNama: 'Kesehatan' },
  { kata: ['fotokopi', 'print', 'gramedia', 'atk', 'buku'], kategoriNama: 'Pendidikan' },
];

/**
 * Mencari ID dompet di SQLite berdasarkan nama bank terdeteksi
 */
function cariDompetId(bank: HasilParseStruk['bank']): number {
  if (bank === 'SeaBank' || bank === 'BRI') {
    const row = db.getFirstSync<{ id: number }>(
      'SELECT id FROM dompet WHERE LOWER(nama) LIKE ? AND diarsipkan = 0 LIMIT 1',
      [`%${bank.toLowerCase()}%`]
    );
    if (row) return row.id;
  }

  const defaultDompet = db.getFirstSync<{ id: number }>(
    'SELECT id FROM dompet WHERE diarsipkan = 0 ORDER BY id ASC LIMIT 1'
  );
  return defaultDompet ? defaultDompet.id : 1;
}

/**
 * Menebak kategori_id dari nama merchant menggunakan tabel aturan_merchant lalu fallback kata kunci bawaan
 */
export function tebakKategoriDariMerchant(merchant: string): number {
  const merchantLower = merchant.toLowerCase().trim();

  if (merchantLower) {
    // 1. Cek aturan_merchant yang sudah dipelajari/disimpan user di SQLite
    const aturanDb = db.getAllSync<{ kata_kunci: string; kategori_id: number }>(
      'SELECT kata_kunci, kategori_id FROM aturan_merchant ORDER BY prioritas DESC, id DESC'
    );
    for (const aturan of aturanDb) {
      if (merchantLower.includes(aturan.kata_kunci.toLowerCase())) {
        return aturan.kategori_id;
      }
    }

    // 2. Cek kamus kata kunci bawaan
    for (const item of ATURAN_BAWAAN) {
      if (item.kata.some((k) => merchantLower.includes(k))) {
        const kat = db.getFirstSync<{ id: number }>(
          "SELECT id FROM kategori WHERE nama = ? AND jenis = 'keluar' AND diarsipkan = 0 LIMIT 1",
          [item.kategoriNama]
        );
        if (kat) return kat.id;
      }
    }
  }

  // Default ke kategori Makan atau kategori keluar pertama
  const fallbackKat = db.getFirstSync<{ id: number }>(
    "SELECT id FROM kategori WHERE jenis = 'keluar' AND diarsipkan = 0 ORDER BY id ASC LIMIT 1"
  );
  return fallbackKat ? fallbackKat.id : 1;
}

/**
 * Menyimpan aturan kata kunci merchant baru agar aplikasi belajar otomatis (F-10)
 */
export function simpanAturanMerchant(merchant: string, kategoriId: number): void {
  const bersih = merchant
    .toLowerCase()
    .replace(/merchant\s*qris\s*(seabank|brimo)?/gi, '')
    .trim();

  if (bersih.length < 3) return;

  // Ambil 1-2 kata pertama yang bermakna sebagai kata kunci
  const kataKunci = bersih.split(/\s+/).slice(0, 2).join(' ');
  if (kataKunci.length < 3) return;

  const sudahAda = db.getFirstSync<{ id: number }>(
    'SELECT id FROM aturan_merchant WHERE LOWER(kata_kunci) = ?',
    [kataKunci]
  );

  if (sudahAda) {
    db.runSync(
      'UPDATE aturan_merchant SET kategori_id = ?, prioritas = prioritas + 1 WHERE id = ?',
      [kategoriId, sudahAda.id]
    );
  } else {
    db.runSync(
      'INSERT INTO aturan_merchant (kata_kunci, kategori_id, prioritas) VALUES (?, ?, 1)',
      [kataKunci, kategoriId]
    );
  }
}

/**
 * Mengecek apakah transaksi dengan nominal sama sudah tercatat dalam 2 menit terakhir (Bagian 7.4 PRD)
 */
export function cekTransaksiDuplikat(nominal: number | null, merchant: string) {
  if (!nominal || nominal <= 0) return null;

  const duplikat = db.getFirstSync<{
    id: number;
    nominal: number;
    merchant: string;
    waktu: string;
  }>(
    `SELECT id, nominal, COALESCE(merchant, '') as merchant, waktu
     FROM transaksi
     WHERE jenis = 'keluar'
       AND nominal = ?
       AND datetime(dibuat_pada) >= datetime('now', 'localtime', '-2 minutes')
     ORDER BY id DESC
     LIMIT 1`,
    [nominal]
  );

  if (!duplikat) return null;

  // Jika merchant mirip atau salah satunya kosong, anggap potensi duplikat
  const m1 = duplikat.merchant.toLowerCase();
  const m2 = merchant.toLowerCase();
  if (!m1 || !m2 || m1.includes(m2) || m2.includes(m1)) {
    return duplikat;
  }

  return null;
}

/**
 * Fungsi utama yang dipanggil saat layar konfirmasi menerima teks mentah dari Back Tap
 */
export function parseStrukOCR(rawText: string): HasilAutoCatat {
  const teks = decodeURIComponentSafe(rawText).trim();

  let hasilDasar: HasilParseStruk;
  if (deteksiSeaBank(teks)) {
    hasilDasar = parseStrukSeaBank(teks);
  } else if (deteksiBRI(teks)) {
    hasilDasar = parseStrukBRI(teks);
  } else {
    const nominal = ekstrakNominalUmum(teks);
    hasilDasar = {
      bank: 'Tidak Dikenali',
      nominal,
      merchant: '',
      waktu: ekstrakWaktuUmum(teks),
      berhasil: nominal !== null && nominal > 0,
      teksMentah: teks,
    };
  }

  const dompetId = cariDompetId(hasilDasar.bank);
  const kategoriId = tebakKategoriDariMerchant(hasilDasar.merchant);
  const duplikat = cekTransaksiDuplikat(hasilDasar.nominal, hasilDasar.merchant);

  return {
    ...hasilDasar,
    dompetId,
    kategoriId,
    isDuplikat: duplikat !== null,
    transaksiDuplikatInfo: duplikat || undefined,
  };
}

function decodeURIComponentSafe(str: string): string {
  try {
    return decodeURIComponent(str.replace(/\+/g, ' '));
  } catch {
    return str;
  }
}