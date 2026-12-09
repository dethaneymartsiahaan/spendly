import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  SafeAreaView,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { db } from '../db/database';
import {
  parseStrukOCR,
  simpanAturanMerchant,
  HasilAutoCatat,
} from '../lib/parser';
import { waktuSekarangLokal } from '../lib/parser/umum';

type JenisTransaksi = 'keluar' | 'masuk' | 'transfer';

interface DompetItem {
  id: number;
  nama: string;
  warna: string;
}

interface KategoriItem {
  id: number;
  nama: string;
  jenis: string;
  warna: string;
}

export default function KonfirmasiTransaksiScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ src?: string; raw?: string }>();

  const isBackTap = params.src === 'backtap';

  // State Form
  const [jenis, setJenis] = useState<JenisTransaksi>('keluar');
  const [nominalStr, setNominalStr] = useState<string>('0');
  const [dompetId, setDompetId] = useState<number>(1);
  const [dompetTujuanId, setDompetTujuanId] = useState<number>(2);
  const [kategoriId, setKategoriId] = useState<number>(1);
  const [kategoriTebakanAwal, setKategoriTebakanAwal] = useState<number | null>(null);
  const [merchant, setMerchant] = useState<string>('');
  const [catatan, setCatatan] = useState<string>('');
  const [waktu, setWaktu] = useState<string>(waktuSekarangLokal());
  const [perasaan, setPerasaan] = useState<'worth' | 'sesal' | null>(null);

  // State Data Master & Auto-Catat
  const [daftarDompet, setDaftarDompet] = useState<DompetItem[]>([]);
  const [daftarKategori, setDaftarKategori] = useState<KategoriItem[]>([]);
  const [hasilAuto, setHasilAuto] = useState<HasilAutoCatat | null>(null);
  const [lihatTeksMentah, setLihatTeksMentah] = useState<boolean>(false);

  // Muat master dompet & kategori
  useEffect(() => {
    const dompetRows = db.getAllSync<DompetItem>(
      'SELECT id, nama, COALESCE(warna, "#10B981") as warna FROM dompet WHERE diarsipkan = 0 ORDER BY id ASC'
    );
    setDaftarDompet(dompetRows);
    if (dompetRows.length > 0) setDompetId(dompetRows[0].id);
    if (dompetRows.length > 1) setDompetTujuanId(dompetRows[1].id);

    muatKategori('keluar');
  }, []);

  // Proses deep link Back Tap jika parameter raw tersedia
  useEffect(() => {
    if (isBackTap && typeof params.raw === 'string') {
      const parsed = parseStrukOCR(params.raw);
      setHasilAuto(parsed);
      setJenis('keluar');

      if (parsed.nominal && parsed.nominal > 0) {
        setNominalStr(String(parsed.nominal));
      } else {
        setNominalStr('0');
        setLihatTeksMentah(true);
      }

      if (parsed.dompetId) setDompetId(parsed.dompetId);
      if (parsed.kategoriId) {
        setKategoriId(parsed.kategoriId);
        setKategoriTebakanAwal(parsed.kategoriId);
      }
      if (parsed.merchant) setMerchant(parsed.merchant);
      if (parsed.waktu) setWaktu(parsed.waktu);
    }
  }, [isBackTap, params.raw]);

  function muatKategori(targetJenis: 'keluar' | 'masuk') {
    const katRows = db.getAllSync<KategoriItem>(
      'SELECT id, nama, jenis, COALESCE(warna, "#64748B") as warna FROM kategori WHERE jenis = ? AND diarsipkan = 0 ORDER BY id ASC',
      [targetJenis]
    );
    setDaftarKategori(katRows);
    if (katRows.length > 0 && !isBackTap) {
      setKategoriId(katRows[0].id);
    }
  }

  function gantiJenis(baru: JenisTransaksi) {
    setJenis(baru);
    if (baru === 'keluar' || baru === 'masuk') {
      muatKategori(baru);
    }
  }

  function tekanAngka(digit: string) {
    setNominalStr((prev) => {
      if (digit === 'DEL') {
        return prev.length <= 1 ? '0' : prev.slice(0, -1);
      }
      if (digit === '000') {
        return prev === '0' ? '0' : (prev + '000').slice(0, 10);
      }
      if (prev === '0') return digit;
      return (prev + digit).slice(0, 10);
    });
  }

  function formatRupiahDisplay(valStr: string): string {
    const num = parseInt(valStr || '0', 10);
    return 'Rp' + num.toLocaleString('id-ID');
  }

  function jalankanSimpan(lewatiCekDuplikat = false) {
    const nominal = parseInt(nominalStr || '0', 10);
    if (!nominal || nominal <= 0) {
      Alert.alert('Nominal kosong', 'Masukkan nominal transaksi terlebih dahulu.');
      return;
    }

    if (jenis === 'transfer' && dompetId === dompetTujuanId) {
      Alert.alert('Dompet sama', 'Pilih dompet tujuan yang berbeda untuk transfer.');
      return;
    }

    // Jika dari Back Tap, terdeteksi duplikat, dan user belum menekan "Tetap Simpan"
    if (isBackTap && hasilAuto?.isDuplikat && !lewatiCekDuplikat) {
      Alert.alert(
        'Sepertinya Sudah Tercatat',
        `Transaksi Rp${nominal.toLocaleString('id-ID')} baru saja dicatat kurang dari 2 menit lalu. Tetap simpan?`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Tetap Simpan', onPress: () => jalankanSimpan(true) },
        ]
      );
      return;
    }

    const sumber = isBackTap ? 'backtap' : 'manual';
    const teksMentah = hasilAuto?.teksMentah || null;

    // 1. Simpan ke tabel transaksi
    db.runSync(
      `INSERT INTO transaksi (
        jenis, nominal, kategori_id, dompet_id, dompet_tujuan_id,
        merchant, catatan, waktu, sumber, teks_mentah, perasaan
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        jenis,
        nominal,
        jenis === 'transfer' ? null : kategoriId,
        dompetId,
        jenis === 'transfer' ? dompetTujuanId : null,
        merchant.trim() || null,
        catatan.trim() || null,
        waktu,
        sumber,
        teksMentah,
        jenis === 'keluar' ? perasaan : null,
      ]
    );

    // 2. Pembelajaran Aturan Merchant otomatis (F-10)
    if (
      jenis === 'keluar' &&
      merchant.trim().length >= 3 &&
      (isBackTap || kategoriTebakanAwal !== kategoriId)
    ) {
      simpanAturanMerchant(merchant.trim(), kategoriId);
    }

    // 3. Perbarui jatah_harian_log hari ini jika pengeluaran (K-03)
    const tanggalHariIni = waktu.slice(0, 10);
    if (jenis === 'keluar') {
      const totalHariIniRow = db.getFirstSync<{ total: number }>(
        "SELECT COALESCE(SUM(nominal), 0) as total FROM transaksi WHERE jenis = 'keluar' AND substr(waktu, 1, 10) = ?",
        [tanggalHariIni]
      );
      const totalHariIni = totalHariIniRow?.total ?? nominal;

      const settingBudget = db.getFirstSync<{ nilai: string }>(
        "SELECT nilai FROM pengaturan WHERE kunci = 'budget_bulanan_default'"
      );
      const budgetBulanan = parseInt(settingBudget?.nilai || '2500000', 10);
      const estimasiJatah = Math.round(budgetBulanan / 30);

      db.runSync(
        `INSERT INTO jatah_harian_log (tanggal, jatah_harian, total_pengeluaran, hemat)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(tanggal) DO UPDATE SET
           total_pengeluaran = excluded.total_pengeluaran,
           hemat = CASE WHEN excluded.total_pengeluaran <= jatah_harian_log.jatah_harian THEN 1 ELSE 0 END`,
        [tanggalHariIni, estimasiJatah, totalHariIni, totalHariIni <= estimasiJatah ? 1 : 0]
      );
    }

    // 4. Suara konfirmasi (F-11)
    const suaraSetting = db.getFirstSync<{ nilai: string }>(
      "SELECT nilai FROM pengaturan WHERE kunci = 'suara_konfirmasi'"
    );
    if (suaraSetting?.nilai === '1') {
      const namaTempat = merchant.trim() ? ` di ${merchant.trim()}` : '';
      const kalimat =
        jenis === 'keluar'
          ? `Tercatat ${nominal.toLocaleString('id-ID')} rupiah${namaTempat}.`
          : jenis === 'masuk'
          ? `Pemasukan ${nominal.toLocaleString('id-ID')} rupiah berhasil dicatat.`
          : `Transfer ${nominal.toLocaleString('id-ID')} rupiah selesai.`;
      Speech.speak(kalimat, { language: 'id-ID', rate: 1.0 });
    }

    // 5. Cek pemicu Mode Kiriman Datang (K-02)
    if (jenis === 'masuk') {
      const katDipilih = daftarKategori.find((k) => k.id === kategoriId);
      const settingBudget = db.getFirstSync<{ nilai: string }>(
        "SELECT nilai FROM pengaturan WHERE kunci = 'budget_bulanan_default'"
      );
      const budgetAktif = parseInt(settingBudget?.nilai || '2500000', 10);

      if (
        katDipilih?.nama === 'Kiriman Bulanan' ||
        nominal >= budgetAktif * 0.5
      ) {
        router.replace({
          pathname: '/kiriman-datang',
          params: { nominal: String(nominal) },
        });
        return;
      }
    }

    router.back();
  }

  const nominalAngka = parseInt(nominalStr || '0', 10);
  const gagalBacaOcr = isBackTap && hasilAuto && !hasilAuto.berhasil;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={24} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isBackTap ? 'Konfirmasi Struk' : 'Catat Transaksi'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Banner Status Back Tap */}
        {isBackTap && hasilAuto && (
          <View
            style={[
              styles.banner,
              hasilAuto.isDuplikat
                ? styles.bannerDanger
                : gagalBacaOcr
                ? styles.bannerWarning
                : styles.bannerSuccess,
            ]}
          >
            <Ionicons
              name={
                hasilAuto.isDuplikat
                  ? 'warning-outline'
                  : gagalBacaOcr
                  ? 'alert-circle-outline'
                  : 'sparkles-outline'
              }
              size={20}
              color={
                hasilAuto.isDuplikat
                  ? '#B91C1C'
                  : gagalBacaOcr
                  ? '#B45309'
                  : '#047857'
              }
            />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.bannerTitle}>
                {hasilAuto.isDuplikat
                  ? 'Sepertinya Sudah Tercatat!'
                  : gagalBacaOcr
                  ? 'Nominal Struk Tidak Terbaca'
                  : `Terdeteksi Struk ${hasilAuto.bank}`}
              </Text>
              <Text style={styles.bannerSub}>
                {hasilAuto.isDuplikat
                  ? 'Nominal sama baru saja disimpan < 2 menit lalu. Cek dulu sebelum menyimpan.'
                  : gagalBacaOcr
                  ? 'Silakan ketik nominal manual. Teks mentah OCR tersedia di bawah.'
                  : 'Periksa nominal dan kategori di bawah lalu ketuk Simpan.'}
              </Text>
            </View>
          </View>
        )}

        {/* Tab Jenis Transaksi (sembunyikan saat Back Tap agar fokus) */}
        {!isBackTap && (
          <View style={styles.segmentContainer}>
            {(['keluar', 'masuk', 'transfer'] as JenisTransaksi[]).map((item) => (
              <TouchableOpacity
                key={item}
                style={[styles.segmentBtn, jenis === item && styles.segmentActive]}
                onPress={() => gantiJenis(item)}
              >
                <Text
                  style={[
                    styles.segmentText,
                    jenis === item && styles.segmentTextActive,
                  ]}
                >
                  {item === 'keluar' ? 'Pengeluaran' : item === 'masuk' ? 'Pemasukan' : 'Transfer'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Tampilan Nominal Besar */}
        <View style={styles.nominalBox}>
          <Text style={styles.nominalLabel}>Nominal</Text>
          <Text
            style={[
              styles.nominalValue,
              jenis === 'masuk' && { color: '#059669' },
              jenis === 'transfer' && { color: '#2563EB' },
            ]}
          >
            {formatRupiahDisplay(nominalStr)}
          </Text>
        </View>

        {/* Pilihan Dompet */}
        <Text style={styles.sectionLabel}>
          {jenis === 'transfer' ? 'Dari Dompet' : 'Dompet'}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
          {daftarDompet.map((d) => (
            <TouchableOpacity
              key={d.id}
              style={[styles.chip, dompetId === d.id && styles.chipActive]}
              onPress={() => setDompetId(d.id)}
            >
              <Text style={[styles.chipText, dompetId === d.id && styles.chipTextActive]}>
                {d.nama}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Pilihan Dompet Tujuan (Khusus Transfer) */}
        {jenis === 'transfer' && (
          <>
            <Text style={styles.sectionLabel}>Ke Dompet</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {daftarDompet.map((d) => (
                <TouchableOpacity
                  key={d.id}
                  style={[styles.chip, dompetTujuanId === d.id && styles.chipActive]}
                  onPress={() => setDompetTujuanId(d.id)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      dompetTujuanId === d.id && styles.chipTextActive,
                    ]}
                  >
                    {d.nama}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        )}

        {/* Pilihan Kategori (Keluar / Masuk) */}
        {jenis !== 'transfer' && (
          <>
            <Text style={styles.sectionLabel}>Kategori</Text>
            <View style={styles.gridKategori}>
              {daftarKategori.map((k) => (
                <TouchableOpacity
                  key={k.id}
                  style={[
                    styles.katChip,
                    kategoriId === k.id && styles.katChipActive,
                  ]}
                  onPress={() => setKategoriId(k.id)}
                >
                  <Text
                    style={[
                      styles.katChipText,
                      kategoriId === k.id && styles.katChipTextActive,
                    ]}
                  >
                    {k.nama}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Input Merchant & Catatan */}
        <View style={styles.inputGroup}>
          {jenis !== 'transfer' && (
            <TextInput
              style={styles.input}
              placeholder={jenis === 'keluar' ? 'Nama tempat / merchant (opsional)' : 'Sumber pemasukan'}
              placeholderTextColor="#94A3B8"
              value={merchant}
              onChangeText={setMerchant}
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="Catatan tambahan (opsional)"
            placeholderTextColor="#94A3B8"
            value={catatan}
            onChangeText={setCatatan}
          />
        </View>

        {/* Mood Worth It / Menyesal (K-04, khusus Pengeluaran) */}
        {jenis === 'keluar' && (
          <View style={styles.moodRow}>
            <Text style={styles.moodLabel}>Perasaan belanja ini:</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.moodBtn, perasaan === 'worth' && styles.moodWorthActive]}
                onPress={() => setPerasaan(perasaan === 'worth' ? null : 'worth')}
              >
                <Text style={styles.moodBtnText}>😊 Worth It</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.moodBtn, perasaan === 'sesal' && styles.moodSesalActive]}
                onPress={() => setPerasaan(perasaan === 'sesal' ? null : 'sesal')}
              >
                <Text style={styles.moodBtnText}>😩 Nyesel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Teks Mentah OCR (Bantuan Fallback Back Tap) */}
        {isBackTap && hasilAuto?.teksMentah && (
          <View style={styles.rawBox}>
            <TouchableOpacity
              style={styles.rawHeader}
              onPress={() => setLihatTeksMentah(!lihatTeksMentah)}
            >
              <Text style={styles.rawTitle}>Teks Mentah Hasil Scan Struk</Text>
              <Ionicons
                name={lihatTeksMentah ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#64748B"
              />
            </TouchableOpacity>
            {lihatTeksMentah && (
              <Text style={styles.rawContent}>{hasilAuto.teksMentah}</Text>
            )}
          </View>
        )}

        {/* Keypad Nominal Kustom */}
        <View style={styles.keypad}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'DEL'].map(
            (key) => (
              <TouchableOpacity
                key={key}
                style={styles.keyBtn}
                onPress={() => tekanAngka(key)}
                activeOpacity={0.7}
              >
                {key === 'DEL' ? (
                  <Ionicons name="backspace-outline" size={22} color="#0F172A" />
                ) : (
                  <Text style={styles.keyText}>{key}</Text>
                )}
              </TouchableOpacity>
            )
          )}
        </View>

        {/* Tombol Simpan */}
        <TouchableOpacity
          style={[styles.saveBtn, nominalAngka <= 0 && styles.saveBtnDisabled]}
          onPress={() => jalankanSimpan(false)}
          disabled={nominalAngka <= 0}
        >
          <Text style={styles.saveBtnText}>Simpan Transaksi</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  closeBtn: { padding: 6 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  scrollContent: { padding: 16, paddingBottom: 36 },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 14,
    marginBottom: 14,
  },
  bannerSuccess: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0' },
  bannerWarning: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A' },
  bannerDanger: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  bannerTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  bannerSub: { fontSize: 12, color: '#475569', marginTop: 2 },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 9 },
  segmentActive: { backgroundColor: '#FFFFFF' },
  segmentText: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  segmentTextActive: { color: '#0F172A' },
  nominalBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  nominalLabel: { fontSize: 12, color: '#64748B', marginBottom: 4 },
  nominalValue: { fontSize: 32, fontWeight: '800', color: '#0F172A' },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 8 },
  chipRow: { flexDirection: 'row', marginBottom: 14 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  chipActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },
  gridKategori: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  katChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  katChipActive: { backgroundColor: '#D9F99D', borderColor: '#84CC16' },
  katChipText: { fontSize: 13, fontWeight: '500', color: '#334155' },
  katChipTextActive: { fontWeight: '700', color: '#1A2E05' },
  inputGroup: { gap: 8, marginBottom: 14 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  moodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  moodLabel: { fontSize: 13, color: '#475569', fontWeight: '500' },
  moodBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  moodWorthActive: { backgroundColor: '#DCFCE7', borderColor: '#22C55E' },
  moodSesalActive: { backgroundColor: '#FEE2E2', borderColor: '#EF4444' },
  moodBtnText: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  rawBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  rawHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rawTitle: { fontSize: 12, fontWeight: '600', color: '#475569' },
  rawContent: { fontSize: 11, color: '#334155', marginTop: 8, fontFamily: 'monospace' },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 16,
  },
  keyBtn: {
    width: '31.5%',
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  keyText: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  saveBtn: {
    backgroundColor: '#84CC16',
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnDisabled: { backgroundColor: '#CBD5E1' },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: '#1A2E05' },
});