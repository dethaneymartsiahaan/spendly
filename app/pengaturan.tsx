import { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Colors, Radius, Spacing, Typography } from '../constants/theme';
import { formatRupiah, keRupiah } from '../lib/format';
import { todayStr } from '../lib/hitung/tanggal';
import {
  getDaftarDompet,
  getKategoriByJenis,
  getRiwayat,
  getSemuaPengaturan,
  setPengaturan,
} from '../db/queries';

type NamaIkon = keyof typeof Ionicons.glyphMap;
type Warna = { bg: string; fg: string };

function rute(path: string): Href {
  return path as unknown as Href;
}

const IKON_KEUANGAN: Record<string, NamaIkon> = {
  budget: 'calendar',
  batas: 'shield-checkmark',
  kategori: 'pricetags',
  dompet: 'wallet',
};

function Toggle({
  aktif,
  onPress,
  label,
}: {
  aktif: boolean;
  onPress: () => void;
  label: string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: aktif }}
      style={[styles.track, aktif && styles.trackAktif]}
    >
      <View style={[styles.knob, aktif && styles.knobAktif]} />
    </TouchableOpacity>
  );
}

function Baris({
  ikon,
  tint,
  judul,
  sub,
  onPress,
  panah = true,
  garis = true,
  warnaSub,
  kananIkon,
}: {
  ikon?: NamaIkon;
  tint?: Warna;
  judul: string;
  sub?: string;
  onPress?: () => void;
  panah?: boolean;
  garis?: boolean;
  warnaSub?: string;
  kananIkon?: NamaIkon;
}) {
  const isi = (
    <>
      {ikon && tint ? (
        <View style={[styles.rowIkon, { backgroundColor: tint.bg }]}>
          <Ionicons name={ikon} size={18} color={tint.fg} />
        </View>
      ) : null}
      <View style={styles.rowTeks}>
        <Text style={styles.rowJudul}>{judul}</Text>
        {sub ? (
          <Text style={[styles.rowSub, warnaSub ? { color: warnaSub } : null]} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {kananIkon ? (
        <Ionicons name={kananIkon} size={20} color={Colors.graySecondary} />
      ) : panah ? (
        <Ionicons name="chevron-forward" size={20} color={Colors.graySecondary} />
      ) : null}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, garis && styles.rowGaris]}>{isi}</View>;
  }

  return (
    <TouchableOpacity
      style={[styles.row, garis && styles.rowGaris]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {isi}
    </TouchableOpacity>
  );
}

export default function PengaturanScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [versi, setVersi] = useState(0);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [modalBatas, setModalBatas] = useState(false);
  const [batasDraft, setBatasDraft] = useState('');

  useFocusEffect(
    useCallback(() => {
      setVersi((v) => v + 1);
    }, [])
  );

  const pengaturan = getSemuaPengaturan();
  void versi;

  const tanggalMulai = pengaturan.tanggal_mulai_periode ?? '1';
  const batasMinimal = Number(pengaturan.batas_minimal_harian ?? '20000') || 0;
  const modeTampilan = pengaturan.mode_tampilan ?? 'sistem';

  const host = Constants.expoConfig?.hostUri ?? 'tidak tersedia';

  function aktif(kunci: string): boolean {
    return pengaturan[kunci] !== '0';
  }

  function ubahToggle(kunci: string) {
    const baru = aktif(kunci) ? '0' : '1';
    setPengaturan(kunci, baru);
    setVersi((v) => v + 1);
  }

  function bukaBatas() {
    setBatasDraft(String(batasMinimal));
    setModalBatas(true);
  }

  function simpanBatas() {
    const nilai = keRupiah(batasDraft);
    if (nilai <= 0) {
      Alert.alert('Batas belum valid', 'Masukkan batas minimal harian lebih dari Rp0.');
      return;
    }
    setPengaturan('batas_minimal_harian', String(nilai));
    setModalBatas(false);
    setVersi((v) => v + 1);
  }

  function infoKategori() {
    Alert.alert(
      'Kategori',
      'Atur budget tiap kategori di layar Rencana.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Buka Rencana', onPress: () => router.push(rute('/rencana')) },
      ]
    );
  }

  function infoMerchant() {
    Alert.alert(
      'Aturan merchant',
      'Kategori otomatis dari nama merchant akan tersedia di pembaruan berikutnya. Sementara itu, kamu bisa mengubah kategori transaksi dari layar Konfirmasi.'
    );
  }

  function infoModeGelap() {
    Alert.alert('Mode gelap', 'Mode gelap segera hadir. Spendly masih memakai tema terang.');
  }

  function infoPulihkan() {
    Alert.alert(
      'Pulihkan dari backup',
      'Fitur pulihkan belum tersedia di versi ini. Data kamu aman tersimpan di HP ini.'
    );
  }

  function namaFile(ekstensi: string): string {
    const dir = FileSystem.cacheDirectory;
    if (!dir) throw new Error('Folder cache tidak tersedia.');
    return `${dir}spendly-${todayStr()}.${ekstensi}`;
  }

  async function bagikan(path: string, mimeType: string, judul: string) {
    const bisa = await Sharing.isAvailableAsync();
    if (bisa) {
      await Sharing.shareAsync(path, { mimeType, dialogTitle: judul });
    } else {
      Alert.alert('File siap', `File tersimpan di:\n${path}`);
    }
  }

  async function eksporCsv() {
    if (sibuk) return;
    setSibuk('csv');
    try {
      const data = getRiwayat({ limit: 100000 });
      const kolom = [
        'id',
        'jenis',
        'nominal',
        'kategori',
        'dompet',
        'dompet_tujuan',
        'merchant',
        'catatan',
        'waktu',
        'sumber',
        'perasaan',
      ];
      const sel = (nilai: string | number | null) =>
        `"${String(nilai ?? '').replace(/"/g, '""')}"`;
      const baris = data.map((t) =>
        [
          t.id,
          t.jenis,
          t.nominal,
          t.kategori_nama,
          t.dompet_nama,
          t.dompet_tujuan_nama,
          t.merchant,
          t.catatan,
          t.waktu,
          t.sumber,
          t.perasaan,
        ]
          .map(sel)
          .join(',')
      );
      const csv = [`\uFEFF${kolom.join(',')}`, ...baris].join('\n');
      const path = namaFile('csv');
      await FileSystem.writeAsStringAsync(path, csv, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      await bagikan(path, 'text/csv', 'Ekspor riwayat Spendly');
    } catch (error) {
      console.warn('Gagal ekspor CSV:', error);
      Alert.alert('Gagal ekspor', 'Terjadi kesalahan saat membuat file CSV.');
    } finally {
      setSibuk(null);
    }
  }

  async function backupJson() {
    if (sibuk) return;
    setSibuk('json');
    try {
      const cadangan = {
        versi: 1,
        dibuat: new Date().toISOString(),
        pengaturan: getSemuaPengaturan(),
        dompet: getDaftarDompet(),
        kategori: {
          masuk: getKategoriByJenis('masuk'),
          keluar: getKategoriByJenis('keluar'),
        },
        transaksi: getRiwayat({ limit: 100000 }),
      };
      const path = namaFile('json');
      await FileSystem.writeAsStringAsync(path, JSON.stringify(cadangan, null, 2), {
        encoding: FileSystem.EncodingType.UTF8,
      });
      await bagikan(path, 'application/json', 'Backup data Spendly');
    } catch (error) {
      console.warn('Gagal backup JSON:', error);
      Alert.alert('Gagal backup', 'Terjadi kesalahan saat membuat file backup.');
    } finally {
      setSibuk(null);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <TouchableOpacity
          style={styles.tombolIkon}
          onPress={() => router.back()}
          accessibilityLabel="Kembali"
        >
          <Ionicons name="arrow-back" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerJudul}>Pengaturan</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + Spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.seksi}>
          <Text style={styles.seksiJudul}>Keuangan</Text>
          <View style={styles.kartu}>
            <Baris
              ikon={IKON_KEUANGAN.budget}
              tint={{ bg: Colors.limeTint, fg: Colors.darkLime }}
              judul="Budget & periode"
              sub={`Tanggal mulai ${tanggalMulai}`}
              onPress={() => router.push(rute('/rencana'))}
            />
            <Baris
              ikon={IKON_KEUANGAN.batas}
              tint={{ bg: Colors.warningTint, fg: Colors.warningText }}
              judul="Batas minimal harian"
              sub={formatRupiah(batasMinimal)}
              onPress={bukaBatas}
            />
            <Baris
              ikon={IKON_KEUANGAN.kategori}
              tint={{ bg: Colors.neutralTint, fg: Colors.charcoal }}
              judul="Kategori"
              onPress={infoKategori}
            />
            <Baris
              ikon={IKON_KEUANGAN.dompet}
              tint={{ bg: Colors.limeTint, fg: Colors.darkLime }}
              judul="Dompet"
              onPress={() => router.push(rute('/dompet'))}
              garis={false}
            />
          </View>
        </View>

        <View style={styles.seksi}>
          <Text style={styles.seksiJudul}>Otomatisasi</Text>
          <View style={styles.kartu}>
            <Baris
              ikon="sparkles"
              tint={{ bg: Colors.limeTint, fg: Colors.darkLime }}
              judul="Aturan merchant"
              sub="warung → Makan · grab → Transport"
              onPress={infoMerchant}
            />
            <Baris
              ikon="hand-left"
              tint={{ bg: Colors.neutralTint, fg: Colors.charcoal }}
              judul="Panduan ketuk punggung HP"
              sub="Back Tap (iPhone)"
              onPress={() => router.push(rute('/panduan-backtap'))}
            />
            <Baris
              ikon="server"
              tint={{ bg: Colors.surface, fg: Colors.graySecondary }}
              judul="Alamat IP server (dev)"
              sub={host}
              panah={false}
              garis={false}
            />
          </View>
        </View>

        <View style={styles.seksi}>
          <Text style={styles.seksiJudul}>Notifikasi & suara</Text>
          <View style={styles.kartu}>
            {[
              ['suara_konfirmasi', 'Suara konfirmasi'],
              ['peringatan_budget', 'Peringatan budget'],
              ['pengingat_tagihan', 'Pengingat tagihan'],
              ['ringkasan_mingguan', 'Ringkasan mingguan'],
            ].map(([kunci, label], index, arr) => (
              <View
                key={kunci}
                style={[styles.row, index < arr.length - 1 && styles.rowGaris]}
              >
                <Text style={styles.rowJudul}>{label}</Text>
                <Toggle
                  aktif={aktif(kunci)}
                  onPress={() => ubahToggle(kunci)}
                  label={label}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.seksi}>
          <Text style={styles.seksiJudul}>Data</Text>
          <View style={styles.kartu}>
            <Baris
              judul={sibuk === 'csv' ? 'Menyiapkan CSV…' : 'Ekspor ke CSV'}
              onPress={eksporCsv}
              kananIkon="download-outline"
            />
            <Baris
              judul={sibuk === 'json' ? 'Menyiapkan backup…' : 'Backup data (JSON)'}
              onPress={backupJson}
              kananIkon="cloud-download-outline"
            />
            <Baris
              judul="Pulihkan dari backup"
              onPress={infoPulihkan}
              kananIkon="return-up-back-outline"
              garis={false}
            />
          </View>
          <Text style={styles.catatan}>Data tersimpan di HP ini saja</Text>
        </View>

        <View style={styles.seksi}>
          <Text style={styles.seksiJudul}>Tampilan</Text>
          <View style={styles.kartu}>
            <View style={styles.modeWrap}>
              <Text style={styles.rowJudul}>Mode gelap</Text>
              <View style={styles.modeSegmen}>
                {[
                  ['sistem', 'Ikuti sistem'],
                  ['terang', 'Terang'],
                  ['gelap', 'Gelap'],
                ].map(([kunci, label]) => {
                  const dipilih = kunci === modeTampilan;
                  return (
                    <TouchableOpacity
                      key={kunci}
                      style={[styles.modeOpsi, dipilih && styles.modeOpsiAktif]}
                      activeOpacity={0.8}
                      onPress={dipilih ? undefined : infoModeGelap}
                    >
                      <Text
                        style={[
                          styles.modeTeks,
                          dipilih && styles.modeTeksAktif,
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.catatan}>Mode gelap segera hadir</Text>
            </View>
          </View>
        </View>

        <Text style={styles.versi}>Spendly v1.0</Text>
      </ScrollView>

      <Modal
        transparent
        visible={modalBatas}
        animationType="fade"
        onRequestClose={() => setModalBatas(false)}
      >
        <View style={styles.modalLatar}>
          <View style={styles.modalKartu}>
            <Text style={styles.modalJudul}>Batas minimal harian</Text>
            <Text style={styles.modalCaption}>
              Jatah harian tidak akan disarankan di bawah angka ini.
            </Text>
            <TextInput
              style={styles.input}
              value={batasDraft}
              onChangeText={(t) => setBatasDraft(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="20000"
              placeholderTextColor={Colors.grayInactive}
              autoFocus
            />
            <Text style={styles.inputPreview}>{formatRupiah(keRupiah(batasDraft))}</Text>
            <View style={styles.modalAksi}>
              <TouchableOpacity
                style={styles.tombolBatal}
                onPress={() => setModalBatas(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.tombolBatalTeks}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.tombolSimpan}
                onPress={simpanBatas}
                activeOpacity={0.85}
              >
                <Text style={styles.tombolSimpanTeks}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenX,
    paddingBottom: Spacing.md,
  },
  tombolIkon: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerJudul: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
  },
  headerSpacer: { width: 40 },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.xs,
    gap: Spacing.lg,
  },
  seksi: { gap: Spacing.sm },
  seksiJudul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  kartu: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.rowPad,
    paddingHorizontal: Spacing.rowPad,
    minHeight: 58,
  },
  rowGaris: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.divider,
  },
  rowIkon: {
    width: 36,
    height: 36,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTeks: { flex: 1, gap: 1 },
  rowJudul: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  rowSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  track: {
    width: 44,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.divider,
    paddingHorizontal: 2,
    justifyContent: 'center',
  },
  trackAktif: {
    backgroundColor: Colors.lime,
    alignItems: 'flex-end',
  },
  knob: {
    width: 20,
    height: 20,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    shadowColor: Colors.charcoal,
    shadowOpacity: 0.12,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  knobAktif: {
    backgroundColor: Colors.charcoal,
  },
  catatan: {
    ...Typography.caption,
    color: Colors.graySecondary,
    paddingHorizontal: Spacing.xs,
  },
  modeWrap: {
    padding: Spacing.rowPad,
    gap: Spacing.sm,
  },
  modeSegmen: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    padding: 3,
    gap: 3,
  },
  modeOpsi: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  modeOpsiAktif: {
    backgroundColor: Colors.charcoal,
  },
  modeTeks: {
    ...Typography.caption,
    color: Colors.onSurface,
  },
  modeTeksAktif: {
    color: Colors.onCharcoal,
  },
  versi: {
    ...Typography.caption,
    color: Colors.graySecondary,
    textAlign: 'center',
  },
  modalLatar: {
    flex: 1,
    backgroundColor: 'rgba(31, 41, 55, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.screenX,
  },
  modalKartu: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.sm,
  },
  modalJudul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  modalCaption: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  input: {
    ...Typography.titleSection,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    marginTop: Spacing.xs,
  },
  inputPreview: {
    ...Typography.caption,
    color: Colors.darkLime,
  },
  modalAksi: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  tombolBatal: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
  },
  tombolBatalTeks: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  tombolSimpan: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolSimpanTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
});
