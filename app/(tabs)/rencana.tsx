import { useCallback, useMemo, useState, type ReactNode } from 'react';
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
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Radius,
  Spacing,
  Typography,
  tintKategori,
  warnaProgres,
} from '../../constants/theme';
import {
  NAMA_BULAN,
  bulanStr,
  formatBulanTahun,
  geserBulan,
  parseDateStr,
} from '../../lib/hitung/tanggal';
import { formatRupiah, keRupiah, hanyaDigit } from '../../lib/format';
import { namaIkon } from '../../lib/ikon';
import {
  bayarTagihan,
  getBudgetKategori,
  getKategoriByJenis,
  getPengaturanAngka,
  getPengeluaranPeriode,
  getPeriodeAktif,
  getRingkasanPatungan,
  getTagihanStatus,
  getTargetTabungan,
  hapusTagihan,
  hapusTargetTabungan,
  setBudgetKategori,
  setorTabungan,
  simpanBudgetBulanan,
  tambahTagihan,
  tambahTargetTabungan,
  type KategoriOpsi,
  type TagihanStatus,
  type TargetTabungan,
} from '../../db/queries';

type Bagian = 'budget' | 'tagihan' | 'tabungan';

function rute(path: string): Href {
  return path as unknown as Href;
}

function tanggalPendek(tanggal: string): string {
  const d = parseDateStr(tanggal);
  return `${d.getDate()} ${NAMA_BULAN[d.getMonth()].slice(0, 3)}`;
}

function statusBudget(terpakai: number, budget: number) {
  if (budget <= 0) {
    return { label: '', warna: Colors.lime, bg: Colors.limeTint, fg: Colors.darkLime };
  }
  const persen = (terpakai / budget) * 100;
  if (persen > 100) {
    return {
      label: `Lewat ${formatRupiah(terpakai - budget)}`,
      warna: Colors.danger,
      bg: Colors.dangerTint,
      fg: Colors.danger,
    };
  }
  if (persen >= 80) {
    return {
      label: 'Hampir habis',
      warna: Colors.warning,
      bg: Colors.warningTint,
      fg: Colors.warningText,
    };
  }
  return { label: '', warna: Colors.lime, bg: Colors.limeTint, fg: Colors.darkLime };
}

function badgeTagihan(tagihan: TagihanStatus) {
  if (tagihan.lunas) {
    return { label: 'Lunas', bg: Colors.limeTint, fg: Colors.darkLime };
  }
  if (tagihan.hari_lagi < 0) {
    return { label: 'Terlambat', bg: Colors.dangerTint, fg: Colors.danger };
  }
  if (tagihan.hari_lagi <= 3) {
    return {
      label: tagihan.hari_lagi === 0 ? 'Hari ini' : `H-${tagihan.hari_lagi}`,
      bg: Colors.warning,
      fg: Colors.onWarning,
    };
  }
  return null;
}

export default function RencanaScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [versi, setVersi] = useState(0);
  const [bagian, setBagian] = useState<Bagian>('budget');

  const [modalTotal, setModalTotal] = useState(false);
  const [totalDraft, setTotalDraft] = useState('');

  const [modalKatBudget, setModalKatBudget] = useState(false);
  const [katDraft, setKatDraft] = useState<Record<number, string>>({});

  const [modalTagihan, setModalTagihan] = useState(false);
  const [tagihanNama, setTagihanNama] = useState('');
  const [tagihanNominal, setTagihanNominal] = useState('');
  const [tagihanTanggal, setTagihanTanggal] = useState(() =>
    Math.min(new Date().getDate(), 31)
  );

  const [modalTarget, setModalTarget] = useState(false);
  const [targetNama, setTargetNama] = useState('');
  const [targetNominal, setTargetNominal] = useState('');
  const [targetTenggat, setTargetTenggat] = useState<string | null>(null);

  const [targetSetor, setTargetSetor] = useState<TargetTabungan | null>(null);
  const [setorNominal, setSetorNominal] = useState('');

  const muatUlang = useCallback(() => setVersi((v) => v + 1), []);

  useFocusEffect(
    useCallback(() => {
      muatUlang();
    }, [muatUlang])
  );

  const periode = useMemo(() => getPeriodeAktif(), [versi]);
  const pengeluaran = useMemo(() => getPengeluaranPeriode(periode), [periode, versi]);
  const budgetKategori = useMemo(() => getBudgetKategori(periode), [periode, versi]);
  const tagihan = useMemo(() => getTagihanStatus(periode), [periode, versi]);
  const target = useMemo(() => getTargetTabungan(), [versi]);
  const kategoriKeluar = useMemo<KategoriOpsi[]>(() => getKategoriByJenis('keluar'), [versi]);
  const patungan = useMemo(() => getRingkasanPatungan(), [versi]);

  const persenBudget =
    periode.total_budget > 0 ? (pengeluaran / periode.total_budget) * 100 : 0;

  function bukaModalTotal() {
    setTotalDraft(String(periode.total_budget));
    setModalTotal(true);
  }

  function simpanTotal() {
    const total = keRupiah(totalDraft);
    if (total <= 0) {
      Alert.alert('Budget belum valid', 'Masukkan total budget lebih dari Rp0.');
      return;
    }
    const tanggalMulai = getPengaturanAngka('tanggal_mulai_periode', 1);
    simpanBudgetBulanan(total, tanggalMulai);
    setModalTotal(false);
    muatUlang();
  }

  function bukaModalKatBudget() {
    const draft: Record<number, string> = {};
    for (const k of kategoriKeluar) draft[k.id] = String(k.budget_bulanan || '');
    setKatDraft(draft);
    setModalKatBudget(true);
  }

  function simpanKatBudget() {
    for (const k of kategoriKeluar) {
      setBudgetKategori(k.id, keRupiah(katDraft[k.id] ?? ''));
    }
    setModalKatBudget(false);
    muatUlang();
  }

  function bukaModalTagihan() {
    setTagihanNama('');
    setTagihanNominal('');
    setTagihanTanggal(Math.min(new Date().getDate(), 31));
    setModalTagihan(true);
  }

  function simpanTagihanBaru() {
    if (!tagihanNama.trim()) {
      Alert.alert('Nama belum diisi', 'Beri nama tagihan, misalnya "Bayar kos".');
      return;
    }
    const nominal = keRupiah(tagihanNominal);
    if (nominal <= 0) {
      Alert.alert('Nominal belum valid', 'Masukkan nominal lebih dari Rp0.');
      return;
    }
    tambahTagihan({
      nama: tagihanNama,
      nominal,
      tanggalJatuhTempo: tagihanTanggal,
    });
    setModalTagihan(false);
    muatUlang();
  }

  function bayar(tagihanItem: TagihanStatus) {
    try {
      bayarTagihan(tagihanItem, periode);
      muatUlang();
    } catch (error) {
      Alert.alert('Gagal membayar', error instanceof Error ? error.message : 'Coba lagi.');
    }
  }

  function konfirmasiHapusTagihan(tagihanItem: TagihanStatus) {
    Alert.alert('Hapus tagihan?', `"${tagihanItem.nama}" akan dihapus dari daftar.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          hapusTagihan(tagihanItem.id);
          muatUlang();
        },
      },
    ]);
  }

  function bukaModalTarget() {
    setTargetNama('');
    setTargetNominal('');
    setTargetTenggat(null);
    setModalTarget(true);
  }

  function simpanTargetBaru() {
    if (!targetNama.trim()) {
      Alert.alert('Nama belum diisi', 'Beri nama target, misalnya "Laptop baru".');
      return;
    }
    const nominal = keRupiah(targetNominal);
    if (nominal <= 0) {
      Alert.alert('Target belum valid', 'Masukkan nominal target lebih dari Rp0.');
      return;
    }
    tambahTargetTabungan({
      nama: targetNama,
      nominalTarget: nominal,
      tenggat: targetTenggat,
    });
    setModalTarget(false);
    muatUlang();
  }

  function geserTenggat(delta: number) {
    if (targetTenggat === null) {
      setTargetTenggat(`${bulanStr()}-01`);
      return;
    }
    const bulan = targetTenggat.slice(0, 7);
    const baru = geserBulan(bulan, delta);
    setTargetTenggat(`${baru}-01`);
  }

  function bukaSetor(item: TargetTabungan) {
    setTargetSetor(item);
    setSetorNominal('');
  }

  function simpanSetor() {
    if (!targetSetor) return;
    const nominal = keRupiah(setorNominal);
    if (nominal <= 0) {
      Alert.alert('Nominal belum valid', 'Masukkan nominal setoran lebih dari Rp0.');
      return;
    }
    setorTabungan(targetSetor.id, nominal);
    setTargetSetor(null);
    muatUlang();
  }

  function konfirmasiHapusTarget(item: TargetTabungan) {
    Alert.alert('Hapus target?', `Target "${item.nama}" dan setorannya akan dihapus.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          hapusTargetTabungan(item.id);
          muatUlang();
        },
      },
    ]);
  }

  const labelPeriode =
    periode.tanggal_mulai === periode.tanggal_selesai
      ? tanggalPendek(periode.tanggal_mulai)
      : `${tanggalPendek(periode.tanggal_mulai)} – ${tanggalPendek(periode.tanggal_selesai)}`;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <Text style={styles.headerJudul}>Rencana</Text>
        <TouchableOpacity
          style={styles.tombolIkon}
          onPress={() => router.push(rute('/pengaturan'))}
          accessibilityLabel="Pengaturan"
        >
          <Ionicons name="settings-outline" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
      </View>

      <View style={styles.segmenWrap}>
        <View style={styles.segmen}>
          {(
            [
              ['budget', 'Budget'],
              ['tagihan', 'Tagihan'],
              ['tabungan', 'Tabungan'],
            ] as [Bagian, string][]
          ).map(([nilai, label]) => (
            <TouchableOpacity
              key={nilai}
              style={[styles.segmenItem, bagian === nilai && styles.segmenItemAktif]}
              onPress={() => setBagian(nilai)}
              activeOpacity={0.85}
            >
              <Text
                style={[styles.segmenTeks, bagian === nilai && styles.segmenTeksAktif]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Spacing.navClear }]}
        showsVerticalScrollIndicator={false}
      >
        {bagian === 'budget' && (
          <>
            <View style={styles.budgetCard}>
              <View style={styles.budgetCardKiri}>
                <Text style={styles.budgetLabel}>Budget bulan ini · {labelPeriode}</Text>
                <Text style={styles.budgetNilai}>{formatRupiah(periode.total_budget)}</Text>
                <Text style={styles.budgetSub}>
                  Terpakai {formatRupiah(pengeluaran)} · sisa{' '}
                  {formatRupiah(Math.max(0, periode.total_budget - pengeluaran))}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.budgetEdit}
                onPress={bukaModalTotal}
                accessibilityLabel="Ubah budget bulanan"
              >
                <Ionicons name="create-outline" size={18} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.min(100, Math.max(0, persenBudget))}%`,
                    backgroundColor: warnaProgres(persenBudget),
                  },
                ]}
              />
            </View>

            <View style={styles.listCard}>
              {budgetKategori.length === 0 ? (
                <View style={styles.kosong}>
                  <Ionicons name="pricetags-outline" size={26} color={Colors.grayInactive} />
                  <Text style={styles.kosongTeks}>
                    Belum ada budget kategori. Atur batas belanja per kategori agar lebih
                    terkendali.
                  </Text>
                </View>
              ) : (
                budgetKategori.map((k, index) => {
                  const status = statusBudget(k.terpakai, k.budget);
                  const persen = k.budget > 0 ? (k.terpakai / k.budget) * 100 : 0;
                  return (
                    <View key={k.id}>
                      {index > 0 && <View style={styles.divider} />}
                      <View style={styles.katRow}>
                        <View style={styles.katHeader}>
                          <View style={styles.katKiri}>
                            <View style={[styles.katIkon, { backgroundColor: status.bg }]}>
                              <Ionicons name={namaIkon(k.ikon)} size={18} color={status.fg} />
                            </View>
                            <Text style={styles.katNama}>{k.nama}</Text>
                            {status.label !== '' && (
                              <Text style={[styles.katStatus, { color: status.fg }]}>
                                {status.label}
                              </Text>
                            )}
                          </View>
                          <Text style={styles.katAngka}>
                            {formatRupiah(k.terpakai)} / {formatRupiah(k.budget)}
                          </Text>
                        </View>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                width: `${Math.min(100, Math.max(0, persen))}%`,
                                backgroundColor: status.warna,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            <TouchableOpacity
              style={styles.tombolGaris}
              onPress={bukaModalKatBudget}
              activeOpacity={0.85}
            >
              <Text style={styles.tombolGarisTeks}>+ Atur budget kategori</Text>
            </TouchableOpacity>
          </>
        )}

        {bagian === 'tagihan' && (
          <>
            <View style={styles.listCard}>
              {tagihan.length === 0 ? (
                <View style={styles.kosong}>
                  <Ionicons name="calendar-outline" size={26} color={Colors.grayInactive} />
                  <Text style={styles.kosongTeks}>
                    Belum ada tagihan rutin. Tambahkan kos, listrik, atau langganan supaya
                    tidak terlewat.
                  </Text>
                </View>
              ) : (
                tagihan.map((t, index) => {
                  const badge = badgeTagihan(t);
                  return (
                    <View key={t.id}>
                      {index > 0 && <View style={styles.divider} />}
                      <TouchableOpacity
                        activeOpacity={0.8}
                        onLongPress={() => konfirmasiHapusTagihan(t)}
                        delayLongPress={350}
                        style={styles.tagihanRow}
                      >
                        <View style={styles.tagihanTeks}>
                          <View style={styles.tagihanJudulRow}>
                            <Text style={styles.tagihanNama} numberOfLines={1}>
                              {t.nama}
                            </Text>
                            {badge && (
                              <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                                <Text style={[styles.badgeTeks, { color: badge.fg }]}>
                                  {badge.label}
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.tagihanSub}>
                            {formatRupiah(t.nominal)} ·{' '}
                            {t.lunas ? (
                              <Text style={styles.tagihanLunasText}>
                                jatuh tempo {tanggalPendek(t.jatuh_tempo)}
                              </Text>
                            ) : (
                              `jatuh tempo ${tanggalPendek(t.jatuh_tempo)}`
                            )}
                          </Text>
                        </View>
                        {t.lunas ? (
                          <View style={styles.lunasPill}>
                            <Ionicons
                              name="checkmark-circle"
                              size={16}
                              color={Colors.darkLime}
                            />
                            <Text style={styles.lunasTeks}>Lunas</Text>
                          </View>
                        ) : (
                          <TouchableOpacity
                            style={styles.bayarTombol}
                            onPress={() => bayar(t)}
                            activeOpacity={0.85}
                          >
                            <Text style={styles.bayarTeks}>Sudah bayar</Text>
                          </TouchableOpacity>
                        )}
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </View>

            <TouchableOpacity
              style={styles.tombolGaris}
              onPress={bukaModalTagihan}
              activeOpacity={0.85}
            >
              <Text style={styles.tombolGarisTeks}>+ Tambah tagihan</Text>
            </TouchableOpacity>

            <Text style={styles.hint}>
              Tekan lama sebuah tagihan untuk menghapusnya.
            </Text>
          </>
        )}

        {bagian === 'tabungan' && (
          <>
            {target.length === 0 ? (
              <View style={[styles.listCard, styles.kosong]}>
                <Ionicons name="flag-outline" size={26} color={Colors.grayInactive} />
                <Text style={styles.kosongTeks}>
                  Belum ada target tabungan. Mulai dari hal kecil seperti dana darurat.
                </Text>
              </View>
            ) : (
              target.map((item) => {
                const tint = tintKategori(item.id);
                const bagianSub: string[] = [];
                if (item.tenggat) {
                  bagianSub.push(`Target ${formatBulanTahun(item.tenggat.slice(0, 7))}`);
                }
                if (item.selesai) {
                  bagianSub.push('Tercapai');
                } else if (item.estimasi && item.estimasi !== 'Tercapai') {
                  bagianSub.push(
                    `Tercapai ±${formatBulanTahun(item.estimasi.slice(0, 7))}`
                  );
                }
                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.9}
                    onLongPress={() => konfirmasiHapusTarget(item)}
                    delayLongPress={350}
                    style={styles.targetCard}
                  >
                    <View style={styles.targetHeader}>
                      <View style={styles.targetKiri}>
                        <View style={[styles.targetIkon, { backgroundColor: tint.bg }]}>
                          <Ionicons
                            name={namaIkon(item.ikon)}
                            size={20}
                            color={tint.fg}
                          />
                        </View>
                        <View style={styles.targetTeks}>
                          <Text style={styles.targetNama}>{item.nama}</Text>
                          <Text style={styles.targetSub}>
                            {bagianSub.length > 0 ? bagianSub.join(' · ') : 'Tanpa tenggat'}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={styles.setorTombol}
                        onPress={() => bukaSetor(item)}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.setorTeks}>Setor</Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.targetProgressWrap}>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${Math.min(100, Math.max(0, item.persen))}%`,
                              backgroundColor: item.selesai ? Colors.darkLime : Colors.lime,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.targetAngka}>
                        {formatRupiah(item.terkumpul)} / {formatRupiah(item.nominal_target)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}

            <TouchableOpacity
              style={styles.tombolGaris}
              onPress={bukaModalTarget}
              activeOpacity={0.85}
            >
              <Text style={styles.tombolGarisTeks}>+ Target baru</Text>
            </TouchableOpacity>

            <Text style={styles.hint}>
              Tekan lama sebuah target untuk menghapusnya.
            </Text>
          </>
        )}

        <TouchableOpacity
          style={styles.simulasiCard}
          activeOpacity={0.9}
          onPress={() => router.push(rute('/simulasi-beli'))}
        >
          <View style={styles.simulasiKiri}>
            <View style={styles.simulasiIkon}>
              <Ionicons name="bag-handle" size={22} color={Colors.onLime} />
            </View>
            <View style={styles.simulasiTeks}>
              <Text style={styles.simulasiJudul}>Kalau aku beli ini…</Text>
              <Text style={styles.simulasiSub}>Cek efeknya ke jatah harianmu</Text>
            </View>
          </View>
          <View style={styles.simulasiTombol}>
            <Text style={styles.simulasiTombolTeks}>Coba</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.patunganCard}
          activeOpacity={0.9}
          onPress={() => router.push(rute('/patungan'))}
        >
          <View style={styles.patunganKiri}>
            <View style={styles.patunganIkon}>
              <Ionicons name="people" size={20} color={Colors.charcoal} />
            </View>
            <View style={styles.patunganTeks}>
              <Text style={styles.patunganJudul}>Patungan & utang</Text>
              <Text style={styles.patunganSub}>
                Ditagih {formatRupiah(patungan.diaUtang)} · Kamu utang{' '}
                {formatRupiah(patungan.akuUtang)}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.grayInactive} />
        </TouchableOpacity>
      </ScrollView>

      <Sheet visible={modalTotal} onClose={() => setModalTotal(false)} judul="Atur budget bulanan">
        <Text style={styles.fieldLabel}>Total budget</Text>
        <TextInput
          style={styles.fieldInput}
          value={totalDraft}
          onChangeText={(t) => setTotalDraft(hanyaDigit(t))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={Colors.grayInactive}
        />
        <Text style={styles.fieldHint}>
          Budget ini dipakai untuk menghitung jatah harianmu.
        </Text>
        <TouchableOpacity style={styles.tombolUtama} onPress={simpanTotal} activeOpacity={0.85}>
          <Text style={styles.tombolUtamaTeks}>Simpan budget</Text>
        </TouchableOpacity>
      </Sheet>

      <Sheet
        visible={modalKatBudget}
        onClose={() => setModalKatBudget(false)}
        judul="Budget per kategori"
      >
        <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
          {kategoriKeluar.map((k) => (
            <View key={k.id} style={styles.katFormRow}>
              <Text style={styles.katFormNama}>{k.nama}</Text>
              <TextInput
                style={styles.katFormInput}
                value={katDraft[k.id] ?? ''}
                onChangeText={(t) =>
                  setKatDraft((prev) => ({ ...prev, [k.id]: hanyaDigit(t) }))
                }
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={Colors.grayInactive}
              />
            </View>
          ))}
        </ScrollView>
        <TouchableOpacity
          style={styles.tombolUtama}
          onPress={simpanKatBudget}
          activeOpacity={0.85}
        >
          <Text style={styles.tombolUtamaTeks}>Simpan budget kategori</Text>
        </TouchableOpacity>
      </Sheet>

      <Sheet visible={modalTagihan} onClose={() => setModalTagihan(false)} judul="Tambah tagihan">
        <Text style={styles.fieldLabel}>Nama tagihan</Text>
        <TextInput
          style={styles.fieldInput}
          value={tagihanNama}
          onChangeText={setTagihanNama}
          placeholder="Contoh: Bayar kos"
          placeholderTextColor={Colors.grayInactive}
        />
        <Text style={styles.fieldLabel}>Nominal</Text>
        <TextInput
          style={styles.fieldInput}
          value={tagihanNominal}
          onChangeText={(t) => setTagihanNominal(hanyaDigit(t))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={Colors.grayInactive}
        />
        <Text style={styles.fieldLabel}>Tanggal jatuh tempo</Text>
        <View style={styles.stepper}>
          <TouchableOpacity
            style={styles.stepperTombol}
            onPress={() => setTagihanTanggal((d) => Math.max(1, d - 1))}
          >
            <Ionicons name="remove" size={18} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.stepperTeks}>Tanggal {tagihanTanggal}</Text>
          <TouchableOpacity
            style={styles.stepperTombol}
            onPress={() => setTagihanTanggal((d) => Math.min(31, d + 1))}
          >
            <Ionicons name="add" size={18} color={Colors.onSurface} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          style={styles.tombolUtama}
          onPress={simpanTagihanBaru}
          activeOpacity={0.85}
        >
          <Text style={styles.tombolUtamaTeks}>Simpan tagihan</Text>
        </TouchableOpacity>
      </Sheet>

      <Sheet visible={modalTarget} onClose={() => setModalTarget(false)} judul="Target baru">
        <Text style={styles.fieldLabel}>Nama target</Text>
        <TextInput
          style={styles.fieldInput}
          value={targetNama}
          onChangeText={setTargetNama}
          placeholder="Contoh: Laptop baru"
          placeholderTextColor={Colors.grayInactive}
        />
        <Text style={styles.fieldLabel}>Nominal target</Text>
        <TextInput
          style={styles.fieldInput}
          value={targetNominal}
          onChangeText={(t) => setTargetNominal(hanyaDigit(t))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={Colors.grayInactive}
        />
        <Text style={styles.fieldLabel}>Tenggat (opsional)</Text>
        <View style={styles.stepper}>
          <TouchableOpacity style={styles.stepperTombol} onPress={() => geserTenggat(-1)}>
            <Ionicons name="chevron-back" size={18} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.stepperTeks}>
            {targetTenggat ? formatBulanTahun(targetTenggat.slice(0, 7)) : 'Tanpa tenggat'}
          </Text>
          <TouchableOpacity style={styles.stepperTombol} onPress={() => geserTenggat(1)}>
            <Ionicons name="chevron-forward" size={18} color={Colors.onSurface} />
          </TouchableOpacity>
        </View>
        {targetTenggat && (
          <TouchableOpacity onPress={() => setTargetTenggat(null)}>
            <Text style={styles.hapusTenggat}>Hapus tenggat</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.tombolUtama}
          onPress={simpanTargetBaru}
          activeOpacity={0.85}
        >
          <Text style={styles.tombolUtamaTeks}>Simpan target</Text>
        </TouchableOpacity>
      </Sheet>

      <Sheet
        visible={targetSetor !== null}
        onClose={() => setTargetSetor(null)}
        judul={targetSetor ? `Setor ke ${targetSetor.nama}` : 'Setor'}
      >
        <Text style={styles.fieldLabel}>Nominal setoran</Text>
        <TextInput
          style={styles.fieldInput}
          value={setorNominal}
          onChangeText={(t) => setSetorNominal(hanyaDigit(t))}
          keyboardType="number-pad"
          placeholder="0"
          placeholderTextColor={Colors.grayInactive}
          autoFocus
        />
        <Text style={styles.fieldHint}>
          Setoran tabungan tidak mengurangi budget belanja harianmu.
        </Text>
        <TouchableOpacity
          style={styles.tombolUtama}
          onPress={simpanSetor}
          activeOpacity={0.85}
        >
          <Text style={styles.tombolUtamaTeks}>Simpan setoran</Text>
        </TouchableOpacity>
      </Sheet>
    </View>
  );
}

function Sheet({
  visible,
  onClose,
  judul,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  judul: string;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetJudul}>{judul}</Text>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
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
  segmenWrap: {
    paddingHorizontal: Spacing.screenX,
    paddingBottom: Spacing.md,
  },
  segmen: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.full,
    padding: 4,
    gap: 4,
  },
  segmenItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  segmenItemAktif: {
    backgroundColor: Colors.charcoal,
  },
  segmenTeks: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  segmenTeksAktif: {
    color: Colors.onCharcoal,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.xs,
    gap: Spacing.md,
  },
  budgetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
  },
  budgetCardKiri: { flex: 1, gap: 2 },
  budgetLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  budgetNilai: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
  budgetSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  budgetEdit: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  listCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  katRow: {
    padding: Spacing.rowPad,
    gap: Spacing.sm,
  },
  katHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  katKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  katIkon: {
    width: 32,
    height: 32,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  katNama: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  katStatus: {
    ...Typography.caption,
    flexShrink: 0,
  },
  katAngka: {
    ...Typography.caption,
    color: Colors.graySecondary,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  barTrack: {
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginHorizontal: Spacing.rowPad,
  },
  tombolGaris: {
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  tombolGarisTeks: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  hint: {
    ...Typography.caption,
    color: Colors.grayInactive,
    textAlign: 'center',
    marginTop: -Spacing.xs,
  },
  kosong: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.cardPad,
  },
  kosongTeks: {
    ...Typography.bodyMd,
    color: Colors.graySecondary,
    textAlign: 'center',
  },
  tagihanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.rowPad,
  },
  tagihanTeks: { flex: 1, minWidth: 0 },
  tagihanJudulRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagihanNama: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  badgeTeks: {
    ...Typography.labelXs,
  },
  tagihanSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  tagihanLunasText: {
    textDecorationLine: 'line-through',
    color: Colors.grayInactive,
  },
  bayarTombol: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  bayarTeks: {
    ...Typography.caption,
    color: Colors.onLime,
  },
  lunasPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  lunasTeks: {
    ...Typography.caption,
    color: Colors.darkLime,
  },
  targetCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  targetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  targetKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
    minWidth: 0,
  },
  targetIkon: {
    width: 40,
    height: 40,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetTeks: { flex: 1, minWidth: 0 },
  targetNama: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  targetSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  setorTombol: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  setorTeks: {
    ...Typography.caption,
    color: Colors.onLime,
  },
  targetProgressWrap: { gap: Spacing.xs },
  targetAngka: {
    ...Typography.caption,
    color: Colors.graySecondary,
    fontVariant: ['tabular-nums'],
  },
  simulasiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
  },
  simulasiKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
    minWidth: 0,
  },
  simulasiIkon: {
    width: 44,
    height: 44,
    borderRadius: Radius.iconBox,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simulasiTeks: { flex: 1, minWidth: 0 },
  simulasiJudul: {
    ...Typography.titleSection,
    color: Colors.onCharcoal,
  },
  simulasiSub: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  simulasiTombol: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  simulasiTombolTeks: {
    ...Typography.caption,
    color: Colors.onLime,
  },
  patunganCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
  },
  patunganKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
    minWidth: 0,
  },
  patunganIkon: {
    width: 40,
    height: 40,
    borderRadius: Radius.iconBox,
    backgroundColor: Colors.limeTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patunganTeks: { flex: 1, minWidth: 0 },
  patunganJudul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  patunganSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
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
    maxHeight: '85%',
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
  },
  sheetList: { maxHeight: 360 },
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
  fieldHint: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  katFormRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingVertical: 6,
  },
  katFormNama: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
  },
  katFormInput: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    width: 130,
    textAlign: 'right',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    padding: 6,
  },
  stepperTombol: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperTeks: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  hapusTenggat: {
    ...Typography.caption,
    color: Colors.danger,
    textAlign: 'center',
  },
  tombolUtama: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
    marginTop: Spacing.sm,
  },
  tombolUtamaTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
});
