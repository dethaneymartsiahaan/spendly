import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Radius,
  Spacing,
  Typography,
  tintDompet,
  tintKategori,
} from '../../constants/theme';
import {
  NAMA_BULAN,
  addDays,
  bulanStr,
  formatBulanTahun,
  formatWaktuRelatif,
  geserBulan,
  parseDateStr,
  toDateStr,
  todayStr,
} from '../../lib/hitung/tanggal';
import {
  formatRupiah,
  formatRupiahKeluar,
  formatRupiahMasuk,
  keRupiah,
  hanyaDigit,
} from '../../lib/format';
import { namaIkon, type NamaIkon } from '../../lib/ikon';
import {
  getDaftarDompet,
  getKategoriByJenis,
  getRingkasanBulan,
  getRiwayat,
  hapusTransaksi,
  updateTransaksi,
  type DompetSaldo,
  type KategoriOpsi,
  type TransaksiRingkas,
} from '../../db/queries';

type Mood = 'worth' | 'sesal' | null;

function labelTanggal(tanggal: string): string {
  const hariIni = todayStr();
  if (tanggal === hariIni) return 'Hari ini';
  if (tanggal === toDateStr(addDays(parseDateStr(hariIni), -1))) return 'Kemarin';
  const d = parseDateStr(tanggal);
  return `${d.getDate()} ${NAMA_BULAN[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

function judulTransaksi(trx: TransaksiRingkas): string {
  if (trx.merchant?.trim()) return trx.merchant.trim();
  if (trx.catatan?.trim()) return trx.catatan.trim();
  if (trx.kategori_nama) return trx.kategori_nama;
  return trx.jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran';
}

function subTransaksi(trx: TransaksiRingkas): string {
  const bagian: string[] = [];
  if (trx.jenis === 'transfer') {
    bagian.push(`${trx.dompet_nama ?? 'Dompet'} â†’ ${trx.dompet_tujuan_nama ?? 'Dompet'}`);
  } else {
    if (trx.kategori_nama) bagian.push(trx.kategori_nama);
    if (trx.dompet_nama) bagian.push(trx.dompet_nama);
  }
  bagian.push(formatWaktuRelatif(trx.waktu));
  return bagian.join(' Â· ');
}

export default function RiwayatScreen() {
  const insets = useSafeAreaInsets();
  const [versi, setVersi] = useState(0);
  const [cari, setCari] = useState('');
  const [bulan, setBulan] = useState(() => bulanStr());
  const [kategoriId, setKategoriId] = useState<number | null>(null);
  const [dompetId, setDompetId] = useState<number | null>(null);

  const [modalBulan, setModalBulan] = useState(false);
  const [modalKategori, setModalKategori] = useState(false);
  const [modalDompet, setModalDompet] = useState(false);

  const [edit, setEdit] = useState<TransaksiRingkas | null>(null);
  const [editNominal, setEditNominal] = useState('');
  const [editMerchant, setEditMerchant] = useState('');
  const [editCatatan, setEditCatatan] = useState('');
  const [editMood, setEditMood] = useState<Mood>(null);

  const muatUlang = useCallback(() => setVersi((v) => v + 1), []);

  useFocusEffect(
    useCallback(() => {
      muatUlang();
    }, [muatUlang])
  );

  const kategoriSemua = useMemo<KategoriOpsi[]>(() => {
    const keluar = getKategoriByJenis('keluar');
    const masuk = getKategoriByJenis('masuk');
    return [...keluar, ...masuk];
  }, [versi]);

  const dompet = useMemo<DompetSaldo[]>(() => getDaftarDompet(), [versi]);

  const daftar = useMemo<TransaksiRingkas[]>(
    () =>
      getRiwayat({
        cari,
        bulan,
        kategoriId,
        dompetId,
      }),
    [cari, bulan, kategoriId, dompetId, versi]
  );

  const ringkasan = useMemo(() => getRingkasanBulan(bulan), [bulan, versi]);

  const grup = useMemo(() => {
    const hasil: { tanggal: string; items: TransaksiRingkas[] }[] = [];
    for (const trx of daftar) {
      const tanggal = trx.waktu.slice(0, 10);
      const terakhir = hasil[hasil.length - 1];
      if (terakhir && terakhir.tanggal === tanggal) terakhir.items.push(trx);
      else hasil.push({ tanggal, items: [trx] });
    }
    return hasil;
  }, [daftar]);

  const daftarBulan = useMemo(() => {
    const sekarang = bulanStr();
    return Array.from({ length: 12 }, (_, i) => geserBulan(sekarang, -i));
  }, []);

  const kategoriAktif = kategoriSemua.find((k) => k.id === kategoriId) ?? null;
  const dompetAktif = dompet.find((d) => d.id === dompetId) ?? null;
  const adaFilter = kategoriId !== null || dompetId !== null || cari.trim() !== '';

  function resetFilter() {
    setCari('');
    setKategoriId(null);
    setDompetId(null);
    setBulan(bulanStr());
  }

  function bukaEdit(trx: TransaksiRingkas) {
    setEdit(trx);
    setEditNominal(String(trx.nominal));
    setEditMerchant(trx.merchant ?? '');
    setEditCatatan(trx.catatan ?? '');
    setEditMood((trx.perasaan as Mood) ?? null);
  }

  function tutupEdit() {
    setEdit(null);
  }

  function simpanEdit() {
    if (!edit) return;
    const nominal = keRupiah(editNominal);
    if (nominal <= 0) {
      Alert.alert('Nominal belum valid', 'Masukkan nominal lebih dari Rp0.');
      return;
    }
    updateTransaksi(edit.id, {
      jenis: edit.jenis,
      nominal,
      kategoriId: edit.kategori_id,
      dompetId: edit.dompet_id,
      dompetTujuanId: edit.dompet_tujuan_id,
      merchant: editMerchant,
      catatan: editCatatan,
      waktu: edit.waktu,
      sumber: (edit.sumber as 'manual' | 'backtap' | 'tagihan' | null) ?? 'manual',
      teksMentah: edit.teks_mentah,
      perasaan: editMood,
    });
    tutupEdit();
    muatUlang();
  }

  function konfirmasiHapus(trx: TransaksiRingkas) {
    Alert.alert(
      'Hapus transaksi?',
      `"${judulTransaksi(trx)}" sebesar ${formatRupiah(trx.nominal)} akan dihapus permanen.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            hapusTransaksi(trx.id);
            tutupEdit();
            muatUlang();
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <Text style={styles.headerJudul}>Riwayat</Text>
        <TouchableOpacity
          style={styles.tombolIkon}
          onPress={resetFilter}
          accessibilityLabel="Reset filter"
        >
          <Ionicons name="options-outline" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Spacing.navClear }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={Colors.graySecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari transaksi, kategori, atau dompet"
            placeholderTextColor={Colors.grayInactive}
            value={cari}
            onChangeText={setCari}
            returnKeyType="search"
          />
          {cari.length > 0 && (
            <TouchableOpacity onPress={() => setCari('')} accessibilityLabel="Hapus pencarian">
              <Ionicons name="close-circle" size={18} color={Colors.grayInactive} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.chipRow}>
          <Chip
            label="Semua"
            aktif={!adaFilter && !kategoriId && !dompetId && cari.trim() === ''}
            onPress={resetFilter}
          />
          <Chip label={formatBulanTahun(bulan)} aktif onPress={() => setModalBulan(true)} ikon="calendar-outline" />
          <Chip
            label={kategoriAktif ? kategoriAktif.nama : 'Kategori'}
            aktif={kategoriAktif !== null}
            onPress={() => setModalKategori(true)}
            ikon="pricetag-outline"
          />
          <Chip
            label={dompetAktif ? dompetAktif.nama : 'Dompet'}
            aktif={dompetAktif !== null}
            onPress={() => setModalDompet(true)}
            ikon="wallet-outline"
          />
        </View>

        <View style={styles.ringkasanCard}>
          <View style={styles.ringkasanKolom}>
            <Text style={styles.ringkasanLabel}>Pemasukan</Text>
            <Text style={[styles.ringkasanNilai, { color: Colors.darkLime }]}>
              {formatRupiahMasuk(ringkasan.masuk)}
            </Text>
          </View>
          <View style={styles.ringkasanDivider} />
          <View style={styles.ringkasanKolom}>
            <Text style={styles.ringkasanLabel}>Pengeluaran</Text>
            <Text style={styles.ringkasanNilai}>{formatRupiahKeluar(ringkasan.keluar)}</Text>
          </View>
        </View>

        {grup.length === 0 ? (
          <View style={styles.kosong}>
            <Ionicons name="receipt-outline" size={30} color={Colors.grayInactive} />
            <Text style={styles.kosongJudul}>Belum ada transaksi</Text>
            <Text style={styles.kosongTeks}>
              {adaFilter
                ? 'Coba ubah kata kunci atau filter yang dipilih.'
                : 'Transaksi yang kamu catat akan muncul di sini.'}
            </Text>
          </View>
        ) : (
          grup.map((g) => {
            const keluarHari = g.items
              .filter((t) => t.jenis === 'keluar')
              .reduce((acc, t) => acc + t.nominal, 0);
            const masukHari = g.items
              .filter((t) => t.jenis === 'masuk')
              .reduce((acc, t) => acc + t.nominal, 0);
            return (
              <View key={g.tanggal} style={styles.grup}>
                <View style={styles.grupHeader}>
                  <Text style={styles.grupTanggal}>{labelTanggal(g.tanggal)}</Text>
                  <Text style={styles.grupTotal}>
                    {keluarHari > 0
                      ? formatRupiahKeluar(keluarHari)
                      : masukHari > 0
                        ? formatRupiahMasuk(masukHari)
                        : ''}
                  </Text>
                </View>

                <View style={styles.listCard}>
                  {g.items.map((trx, index) => {
                    const tint =
                      trx.jenis === 'transfer'
                        ? { bg: Colors.neutralTint, fg: Colors.charcoal }
                        : tintKategori(trx.kategori_id);
                    const ikon =
                      trx.jenis === 'transfer'
                        ? 'swap-horizontal'
                        : namaIkon(trx.kategori_ikon);
                    const masuk = trx.jenis === 'masuk';
                    return (
                      <View key={trx.id}>
                        {index > 0 && <View style={styles.divider} />}
                        <TouchableOpacity
                          style={styles.baris}
                          onPress={() => bukaEdit(trx)}
                          activeOpacity={0.7}
                        >
                          <View style={[styles.iconBox, { backgroundColor: tint.bg }]}>
                            <Ionicons name={ikon} size={20} color={tint.fg} />
                          </View>
                          <View style={styles.barisTeks}>
                            <View style={styles.barisJudulRow}>
                              {trx.sumber === 'backtap' && (
                                <Ionicons name="flash" size={12} color={Colors.darkLime} />
                              )}
                              <Text style={styles.barisJudul} numberOfLines={1}>
                                {judulTransaksi(trx)}
                              </Text>
                            </View>
                            <Text style={styles.barisSub} numberOfLines={1}>
                              {subTransaksi(trx)}
                            </Text>
                          </View>
                          <View style={styles.barisKanan}>
                            <Text
                              style={[
                                styles.barisNominal,
                                masuk && { color: Colors.darkLime },
                              ]}
                            >
                              {trx.jenis === 'transfer'
                                ? formatRupiah(trx.nominal)
                                : masuk
                                  ? formatRupiahMasuk(trx.nominal)
                                  : formatRupiahKeluar(trx.nominal)}
                            </Text>
                            <View style={styles.moodRow}>
                              {trx.perasaan === 'worth' && (
                                <Ionicons name="happy-outline" size={13} color={Colors.darkLime} />
                              )}
                              {trx.perasaan === 'sesal' && (
                                <Ionicons name="sad-outline" size={13} color={Colors.warningText} />
                              )}
                            </View>
                          </View>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={modalBulan}
        transparent
        animationType="fade"
        onRequestClose={() => setModalBulan(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setModalBulan(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetJudul}>Pilih bulan</Text>
            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              {daftarBulan.map((b) => (
                <TouchableOpacity
                  key={b}
                  style={styles.sheetItem}
                  onPress={() => {
                    setBulan(b);
                    setModalBulan(false);
                  }}
                >
                  <Text
                    style={[
                      styles.sheetItemTeks,
                      b === bulan && { color: Colors.darkLime, fontWeight: '700' },
                    ]}
                  >
                    {formatBulanTahun(b)}
                  </Text>
                  {b === bulan && (
                    <Ionicons name="checkmark" size={18} color={Colors.darkLime} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={modalKategori}
        transparent
        animationType="fade"
        onRequestClose={() => setModalKategori(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setModalKategori(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetJudul}>Filter kategori</Text>
            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                style={styles.sheetItem}
                onPress={() => {
                  setKategoriId(null);
                  setModalKategori(false);
                }}
              >
                <Text
                  style={[
                    styles.sheetItemTeks,
                    kategoriId === null && { color: Colors.darkLime, fontWeight: '700' },
                  ]}
                >
                  Semua kategori
                </Text>
                {kategoriId === null && (
                  <Ionicons name="checkmark" size={18} color={Colors.darkLime} />
                )}
              </TouchableOpacity>
              {kategoriSemua.map((k) => {
                const tint = tintKategori(k.id);
                return (
                  <TouchableOpacity
                    key={k.id}
                    style={styles.sheetItem}
                    onPress={() => {
                      setKategoriId(k.id);
                      setModalKategori(false);
                    }}
                  >
                    <View style={styles.sheetItemKiri}>
                      <View style={[styles.sheetIkon, { backgroundColor: tint.bg }]}>
                        <Ionicons name={namaIkon(k.ikon)} size={16} color={tint.fg} />
                      </View>
                      <Text
                        style={[
                          styles.sheetItemTeks,
                          kategoriId === k.id && { color: Colors.darkLime, fontWeight: '700' },
                        ]}
                      >
                        {k.nama}
                      </Text>
                    </View>
                    {kategoriId === k.id && (
                      <Ionicons name="checkmark" size={18} color={Colors.darkLime} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={modalDompet}
        transparent
        animationType="fade"
        onRequestClose={() => setModalDompet(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setModalDompet(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetJudul}>Filter dompet</Text>
            <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                style={styles.sheetItem}
                onPress={() => {
                  setDompetId(null);
                  setModalDompet(false);
                }}
              >
                <Text
                  style={[
                    styles.sheetItemTeks,
                    dompetId === null && { color: Colors.darkLime, fontWeight: '700' },
                  ]}
                >
                  Semua dompet
                </Text>
                {dompetId === null && (
                  <Ionicons name="checkmark" size={18} color={Colors.darkLime} />
                )}
              </TouchableOpacity>
              {dompet.map((d) => {
                const tint = tintDompet(d.jenis);
                return (
                  <TouchableOpacity
                    key={d.id}
                    style={styles.sheetItem}
                    onPress={() => {
                      setDompetId(d.id);
                      setModalDompet(false);
                    }}
                  >
                    <View style={styles.sheetItemKiri}>
                      <View style={[styles.sheetIkon, { backgroundColor: d.warna ?? tint.bg }]}>
                        <Ionicons
                          name={namaIkon(d.ikon)}
                          size={16}
                          color={d.warna ? Colors.charcoal : tint.fg}
                        />
                      </View>
                      <Text
                        style={[
                          styles.sheetItemTeks,
                          dompetId === d.id && { color: Colors.darkLime, fontWeight: '700' },
                        ]}
                      >
                        {d.nama}
                      </Text>
                    </View>
                    {dompetId === d.id && (
                      <Ionicons name="checkmark" size={18} color={Colors.darkLime} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={edit !== null}
        transparent
        animationType="slide"
        onRequestClose={tutupEdit}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetJudul}>Edit transaksi</Text>
            {edit && (
              <View style={styles.editInfo}>
                <Text style={styles.editInfoTeks}>
                  {edit.jenis === 'masuk'
                    ? 'Pemasukan'
                    : edit.jenis === 'transfer'
                      ? 'Transfer'
                      : 'Pengeluaran'}
                  {' Â· '}
                  {formatWaktuRelatif(edit.waktu)}
                </Text>
              </View>
            )}
            <Text style={styles.fieldLabel}>Nominal</Text>
            <TextInput
              style={styles.fieldInput}
              value={editNominal}
              onChangeText={(t) => setEditNominal(hanyaDigit(t))}
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor={Colors.grayInactive}
            />
            <Text style={styles.fieldLabel}>Nama / merchant</Text>
            <TextInput
              style={styles.fieldInput}
              value={editMerchant}
              onChangeText={setEditMerchant}
              placeholder="Contoh: Kopi Kenangan"
              placeholderTextColor={Colors.grayInactive}
            />
            <Text style={styles.fieldLabel}>Catatan</Text>
            <TextInput
              style={styles.fieldInput}
              value={editCatatan}
              onChangeText={setEditCatatan}
              placeholder="Opsional"
              placeholderTextColor={Colors.grayInactive}
            />
            {edit?.jenis === 'keluar' && (
              <>
                <Text style={styles.fieldLabel}>Perasaan</Text>
                <View style={styles.moodPicker}>
                  <MoodChip
                    label="Worth it"
                    ikon="happy-outline"
                    aktif={editMood === 'worth'}
                    onPress={() => setEditMood(editMood === 'worth' ? null : 'worth')}
                  />
                  <MoodChip
                    label="Nyesel"
                    ikon="sad-outline"
                    aktif={editMood === 'sesal'}
                    onPress={() => setEditMood(editMood === 'sesal' ? null : 'sesal')}
                  />
                </View>
              </>
            )}
            <View style={styles.editAksi}>
              <TouchableOpacity
                style={styles.tombolHapus}
                onPress={() => edit && konfirmasiHapus(edit)}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={16} color={Colors.danger} />
                <Text style={styles.tombolHapusTeks}>Hapus</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.tombolSimpan}
                onPress={simpanEdit}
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

function Chip({
  label,
  aktif,
  onPress,
  ikon,
}: {
  label: string;
  aktif?: boolean;
  onPress: () => void;
  ikon?: NamaIkon;
}) {
  return (
    <TouchableOpacity
      style={[styles.chip, aktif && styles.chipAktif]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      {ikon && (
        <Ionicons
          name={ikon}
          size={13}
          color={aktif ? Colors.onLime : Colors.graySecondary}
        />
      )}
      <Text style={[styles.chipTeks, aktif && styles.chipTeksAktif]}>{label}</Text>
    </TouchableOpacity>
  );
}

function MoodChip({
  label,
  ikon,
  aktif,
  onPress,
}: {
  label: string;
  ikon: NamaIkon;
  aktif: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.moodChip, aktif && styles.moodChipAktif]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Ionicons name={ikon} size={15} color={aktif ? Colors.onLime : Colors.graySecondary} />
      <Text style={[styles.moodChipTeks, aktif && styles.moodChipTeksAktif]}>{label}</Text>
    </TouchableOpacity>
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
  headerJudul: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
  },
  tombolIkon: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    ...Typography.bodyMd,
    color: Colors.onSurface,
    paddingVertical: 0,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  chipAktif: {
    backgroundColor: Colors.charcoal,
    borderColor: Colors.charcoal,
  },
  chipTeks: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  chipTeksAktif: {
    color: Colors.onCharcoal,
  },
  ringkasanCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.card,
    paddingVertical: Spacing.md,
  },
  ringkasanKolom: {
    flex: 1,
    paddingHorizontal: Spacing.cardPad,
    gap: 2,
  },
  ringkasanDivider: {
    width: 1,
    backgroundColor: 'rgba(156, 163, 175, 0.3)',
  },
  ringkasanLabel: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  ringkasanNilai: {
    ...Typography.titleSection,
    color: Colors.onCharcoal,
    fontVariant: ['tabular-nums'],
  },
  grup: { gap: Spacing.sm },
  grupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xs,
  },
  grupTanggal: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  grupTotal: {
    ...Typography.caption,
    color: Colors.graySecondary,
    fontVariant: ['tabular-nums'],
  },
  listCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  baris: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.rowPad,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barisTeks: { flex: 1, minWidth: 0 },
  barisJudulRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  barisJudul: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  barisSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
    marginTop: 1,
  },
  barisKanan: { alignItems: 'flex-end', gap: 2 },
  barisNominal: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
  moodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 14,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginLeft: Spacing.rowPad + 40 + Spacing.md,
  },
  kosong: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.cardPad,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
  },
  kosongJudul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  kosongTeks: {
    ...Typography.bodyMd,
    color: Colors.graySecondary,
    textAlign: 'center',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surfaceCard,
    borderTopLeftRadius: Radius.card,
    borderTopRightRadius: Radius.card,
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    gap: Spacing.sm,
    maxHeight: '82%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 44,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.divider,
    marginBottom: Spacing.sm,
  },
  sheetJudul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
    marginBottom: Spacing.xs,
  },
  sheetList: { maxHeight: 420 },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  sheetItemKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sheetIkon: {
    width: 30,
    height: 30,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetItemTeks: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
  },
  editInfo: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  editInfoTeks: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  fieldLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
    marginTop: Spacing.xs,
  },
  fieldInput: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  moodPicker: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  moodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  moodChipAktif: {
    backgroundColor: Colors.charcoal,
    borderColor: Colors.charcoal,
  },
  moodChipTeks: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  moodChipTeksAktif: {
    color: Colors.onCharcoal,
  },
  editAksi: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  tombolHapus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.full,
    backgroundColor: Colors.dangerTint,
  },
  tombolHapusTeks: {
    ...Typography.labelLg,
    color: Colors.danger,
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
