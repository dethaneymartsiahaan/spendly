import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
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
  getTheme,
  tintDompet,
  tintKategori,
  warnaProgres,
} from '../../constants/theme';
import { namaIkon, type NamaIkon } from '../../lib/ikon';
import {
  clampPersen,
  formatRupiah,
  formatRupiahKeluar,
  formatRupiahMasuk,
} from '../../lib/format';
import {
  formatTanggalPanjang,
  formatWaktuRelatif,
  todayStr,
} from '../../lib/hitung/tanggal';
import { hitungStreakHemat, type JatahHasil } from '../../lib/hitung/jatah';
import {
  getBudgetKategori,
  getDaftarDompet,
  getKondisiJatah,
  getLogHarian,
  getTransaksiTerakhir,
  type BudgetKategori,
  type DompetSaldo,
  type PeriodeBudget,
  type TransaksiRingkas,
} from '../../db/queries';

const TIPS_HEMAT = [
  'Masak mi di kos lebih hemat Rp12.000 dibanding beli geprek.',
  'Bawa tumbler dari kos, hemat Rp5.000 tiap beli minum.',
  'Catat jajan kecil hari ini biar besok nggak kaget.',
  'Manfaatkan promo makan siang kampus buat tekan pengeluaran.',
  'Sisihkan receh ke celengan tiap hari, lama-lama jadi bukit.',
];

function rute(path: string): Href {
  return path as unknown as Href;
}

function pilihTips(hariIni: string): string {
  const tanggal = Number(hariIni.slice(8, 10)) || 1;
  return TIPS_HEMAT[tanggal % TIPS_HEMAT.length];
}

interface BerandaData {
  periode: PeriodeBudget;
  dompet: DompetSaldo[];
  totalSaldo: number;
  jatah: JatahHasil;
  modeAkhirBulan: boolean;
  pengeluaranHariIni: number;
  pengeluaranPeriode: number;
  streak: number;
  transaksi: TransaksiRingkas[];
  budgetKategori: BudgetKategori[];
  tips: string;
}

export default function BerandaScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [data, setData] = useState<BerandaData | null>(null);

  const muatData = useCallback(() => {
    const hariIni = todayStr();
    const kondisi = getKondisiJatah(hariIni);
    const dompet = getDaftarDompet();
    const totalSaldo = dompet.reduce((total, d) => total + d.saldo, 0);
    const streak = hitungStreakHemat(getLogHarian(90), hariIni);

    setData({
      periode: kondisi.periode,
      dompet,
      totalSaldo,
      jatah: kondisi.jatah,
      modeAkhirBulan: kondisi.modeAkhirBulan,
      pengeluaranHariIni: kondisi.pengeluaranHariIni,
      pengeluaranPeriode: kondisi.pengeluaranPeriode,
      streak,
      transaksi: getTransaksiTerakhir(5),
      budgetKategori: getBudgetKategori(kondisi.periode).slice(0, 3),
      tips: pilihTips(hariIni),
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      muatData();
    }, [muatData])
  );

  if (!data) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={Colors.darkLime} />
      </View>
    );
  }

  const tema = getTheme(data.modeAkhirBulan);
  const jatahHarian = Math.max(0, Math.round(data.jatah.jatahHarian));
  const sisaJatah = Math.max(0, Math.round(data.jatah.sisaJatah));
  const terpakai = data.pengeluaranHariIni;
  const persenSisa =
    jatahHarian > 0
      ? clampPersen((sisaJatah / jatahHarian) * 100)
      : terpakai === 0
        ? 100
        : 0;
  const persenSisaBudget =
    data.periode.total_budget > 0
      ? Math.round((Math.max(0, data.jatah.sisaBudget) / data.periode.total_budget) * 100)
      : 0;

  const statusBadge = data.jatah.melewatiJatah
    ? { bg: Colors.danger, fg: Colors.onDanger, teks: 'Jatah habis, rem dulu' }
    : data.modeAkhirBulan
      ? { bg: Colors.warning, fg: Colors.onWarning, teks: 'Mode hemat' }
      : { bg: Colors.lime, fg: Colors.onLime, teks: 'Aman, masih bisa jajan!' };

  const aksenHero = data.jatah.melewatiJatah ? Colors.danger : tema.heroAccent;

  return (
    <View style={styles.container}>
      {data.modeAkhirBulan && (
        <View style={[styles.banner, { paddingTop: insets.top + Spacing.sm }]}>
          <Ionicons name="warning" size={18} color={tema.bannerText} />
          <Text style={[styles.bannerTeks, { color: tema.bannerText }]}>
            Mode Akhir Bulan aktif — sisa budget tinggal {persenSisaBudget}%. Rem dulu, ya!
          </Text>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: (data.modeAkhirBulan ? Spacing.md : insets.top) + Spacing.sm,
            paddingBottom: Spacing.navClear,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerKiri}>
            <Text style={styles.sapaan}>
              Halo!{' '}
              <Ionicons name="hand-left" size={22} color={Colors.warningText} />
            </Text>
            <Text style={styles.tanggal}>{formatTanggalPanjang(new Date())}</Text>
          </View>
          <TouchableOpacity
            style={styles.streakChip}
            onPress={() => router.push(rute('/ringkasan-mingguan'))}
            activeOpacity={0.8}
            accessibilityLabel="Lihat ringkasan mingguan"
          >
            <Ionicons name="flame" size={16} color={Colors.onLime} />
            <Text style={styles.streakTeks}>{data.streak} hari hemat</Text>
          </TouchableOpacity>
        </View>

        {/* Hero jatah hari ini */}
        <View style={[styles.hero, { backgroundColor: tema.heroCard }]}>
          <View style={styles.heroHeader}>
            <Text style={[styles.heroLabel, { color: tema.heroMuted }]}>Sisa jatah hari ini</Text>
            <View style={[styles.statusBadge, { backgroundColor: statusBadge.bg }]}>
              <Text style={[styles.statusTeks, { color: statusBadge.fg }]}>{statusBadge.teks}</Text>
            </View>
          </View>

          <Text style={[styles.heroAngka, { color: aksenHero }]}>{formatRupiah(sisaJatah)}</Text>

          <View style={styles.heroProgressWrap}>
            <View style={[styles.heroTrack, { backgroundColor: tema.progressTrack }]}>
              <View
                style={[
                  styles.heroFill,
                  { width: `${persenSisa}%`, backgroundColor: aksenHero },
                ]}
              />
            </View>
            <Text style={[styles.heroSub, { color: tema.heroMuted }]}>
              Terpakai {formatRupiah(terpakai)} dari {formatRupiah(jatahHarian)}
            </Text>
          </View>

          <View style={styles.heroDivider} />
          <Text style={styles.heroFooter}>
            Sisa budget bulan ini {formatRupiah(Math.round(Math.max(0, data.jatah.sisaBudget)))} ·{' '}
            {data.jatah.sisaHari} hari lagi
          </Text>
        </View>

        {/* Tips hemat (mode akhir bulan) */}
        {data.modeAkhirBulan && (
          <View style={styles.tipsCard}>
            <View style={styles.tipsHeader}>
              <View style={styles.tipsHeaderKiri}>
                <View style={[styles.iconBox, { backgroundColor: Colors.warningTint }]}>
                  <Ionicons name="bulb" size={18} color={Colors.warningText} />
                </View>
                <Text style={styles.judulSeksi}>Tips hemat hari ini</Text>
              </View>
            </View>
            <Text style={styles.tipsTeks}>{data.tips}</Text>
          </View>
        )}

        {/* Dompetku */}
        <View style={styles.seksi}>
          <View style={styles.seksiHeader}>
            <Text style={styles.judulSeksi}>Dompetku</Text>
            <Text style={styles.seksiCaption}>Total saldo {formatRupiah(data.totalSaldo)}</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dompetRow}
          >
            {data.dompet.map((d) => {
              const tint = tintDompet(d.jenis);
              return (
                <TouchableOpacity
                  key={d.id}
                  style={styles.kartuDompet}
                  activeOpacity={0.85}
                  onPress={() => router.push('/dompet')}
                >
                  <View style={[styles.iconBox, { backgroundColor: tint.bg }]}>
                    <Ionicons name={namaIkon(d.ikon)} size={18} color={tint.fg} />
                  </View>
                  <View style={styles.kartuDompetBawah}>
                    <Text style={styles.kartuDompetNama}>{d.nama}</Text>
                    <Text style={styles.kartuDompetSaldo}>{formatRupiah(d.saldo)}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Budget kategori */}
        <View style={styles.seksi}>
          <Text style={styles.judulSeksi}>Budget kategori</Text>
          {data.budgetKategori.length > 0 ? (
            <View style={styles.budgetCard}>
              {data.budgetKategori.map((k) => {
                const persen = k.budget > 0 ? (k.terpakai / k.budget) * 100 : 0;
                const warna = warnaProgres(persen);
                const tint = tintKategori(k.id);
                const lewat = k.terpakai > k.budget;
                const hampir = !lewat && persen >= 80;
                return (
                  <View key={k.id} style={styles.budgetItem}>
                    <View style={styles.budgetBaris}>
                      <View style={styles.budgetKiri}>
                        <View style={[styles.iconBoxKecil, { backgroundColor: tint.bg }]}>
                          <Ionicons name={namaIkon(k.ikon)} size={18} color={tint.fg} />
                        </View>
                        <Text style={styles.budgetNama}>{k.nama}</Text>
                        {hampir && <Text style={styles.budgetHampir}>Hampir habis</Text>}
                        {lewat && (
                          <Text style={styles.budgetLewat}>
                            Lewat {formatRupiah(k.terpakai - k.budget)}
                          </Text>
                        )}
                      </View>
                      <Text style={styles.budgetAngka}>
                        {formatRupiah(k.terpakai)} / {formatRupiah(k.budget)}
                      </Text>
                    </View>
                    <View style={styles.budgetTrack}>
                      <View
                        style={[
                          styles.budgetFill,
                          { width: `${clampPersen(persen)}%`, backgroundColor: warna },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            <TouchableOpacity
              style={styles.budgetKosong}
              activeOpacity={0.85}
              onPress={() => router.push('/rencana')}
            >
              <View style={[styles.iconBox, { backgroundColor: Colors.limeTint }]}>
                <Ionicons name="pricetags-outline" size={18} color={Colors.darkLime} />
              </View>
              <View style={styles.budgetKosongTeksWrap}>
                <Text style={styles.budgetKosongJudul}>Belum ada budget kategori</Text>
                <Text style={styles.budgetKosongSub}>Atur di Rencana biar makin terkendali.</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.grayInactive} />
            </TouchableOpacity>
          )}
        </View>

        {/* Transaksi terakhir */}
        <View style={styles.seksi}>
          <View style={styles.seksiHeader}>
            <Text style={styles.judulSeksi}>Transaksi terakhir</Text>
            <TouchableOpacity onPress={() => router.push('/riwayat')} activeOpacity={0.7}>
              <Text style={styles.lihatSemua}>Lihat semua</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.transaksiCard}>
            {data.transaksi.length > 0 ? (
              data.transaksi.map((item, index) => (
                <View key={item.id}>
                  {index > 0 && <View style={styles.divider} />}
                  <BarisTransaksi item={item} />
                </View>
              ))
            ) : (
              <View style={styles.transaksiKosong}>
                <Ionicons name="receipt-outline" size={28} color={Colors.grayInactive} />
                <Text style={styles.transaksiKosongTeks}>
                  Belum ada transaksi hari ini. Yuk catat jajan pertamamu!
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function BarisTransaksi({ item }: { item: TransaksiRingkas }) {
  const tint =
    item.jenis === 'transfer'
      ? { bg: Colors.neutralTint, fg: Colors.charcoal }
      : tintKategori(item.kategori_id);

  const ikon: NamaIkon =
    item.jenis === 'transfer' ? 'swap-horizontal' : namaIkon(item.kategori_ikon);

  const judul =
    item.merchant ||
    item.catatan ||
    item.kategori_nama ||
    (item.jenis === 'masuk' ? 'Pemasukan' : item.jenis === 'transfer' ? 'Transfer' : 'Pengeluaran');

  const kategoriLabel =
    item.jenis === 'transfer'
      ? 'Transfer'
      : (item.kategori_nama ?? (item.jenis === 'masuk' ? 'Pemasukan' : 'Lainnya'));

  const dompetLabel =
    item.jenis === 'transfer' && item.dompet_tujuan_nama
      ? `${item.dompet_nama ?? '—'} → ${item.dompet_tujuan_nama}`
      : (item.dompet_nama ?? '');

  const sub = [kategoriLabel, dompetLabel, formatWaktuRelatif(item.waktu)]
    .filter(Boolean)
    .join(' · ');

  const nominalStyle =
    item.jenis === 'masuk'
      ? styles.nominalMasuk
      : item.jenis === 'transfer'
        ? styles.nominalNetral
        : styles.nominalKeluar;

  const nominalTeks =
    item.jenis === 'masuk'
      ? formatRupiahMasuk(item.nominal)
      : item.jenis === 'transfer'
        ? formatRupiah(item.nominal)
        : formatRupiahKeluar(item.nominal);

  return (
    <View style={styles.transaksiRow}>
      <View style={styles.transaksiKiri}>
        <View style={[styles.iconBoxTransaksi, { backgroundColor: tint.bg }]}>
          <Ionicons name={ikon} size={20} color={tint.fg} />
        </View>
        <View style={styles.transaksiTeksWrap}>
          <Text style={styles.transaksiJudul} numberOfLines={1}>
            {judul}
          </Text>
          <Text style={styles.transaksiSub} numberOfLines={1}>
            {sub}
          </Text>
        </View>
      </View>
      <Text style={[styles.transaksiNominal, nominalStyle]}>{nominalTeks}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    gap: Spacing.lg,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.screenX,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.warning,
  },
  bannerTeks: {
    ...Typography.caption,
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerKiri: { flexDirection: 'column' },
  sapaan: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
  },
  tanggal: {
    ...Typography.caption,
    color: Colors.graySecondary,
    marginTop: 2,
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  streakTeks: {
    ...Typography.caption,
    color: Colors.onLime,
  },
  hero: {
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  heroLabel: {
    ...Typography.caption,
  },
  statusBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  statusTeks: {
    ...Typography.labelXs,
  },
  heroAngka: {
    ...Typography.displayMoneyMobile,
    fontVariant: ['tabular-nums'],
  },
  heroProgressWrap: { gap: Spacing.xs },
  heroTrack: {
    width: '100%',
    height: 10,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  heroFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  heroSub: {
    ...Typography.caption,
    fontVariant: ['tabular-nums'],
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(107, 114, 128, 0.3)',
    marginTop: Spacing.xs,
  },
  heroFooter: {
    ...Typography.caption,
    color: 'rgba(255, 255, 255, 0.9)',
    fontVariant: ['tabular-nums'],
  },
  tipsCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.sm,
  },
  tipsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tipsHeaderKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  tipsTeks: {
    ...Typography.bodyMd,
    color: Colors.onSurfaceCard,
  },
  seksi: { gap: Spacing.md },
  seksiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  judulSeksi: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  seksiCaption: {
    ...Typography.caption,
    color: Colors.graySecondary,
    fontVariant: ['tabular-nums'],
  },
  dompetRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.xs,
  },
  kartuDompet: {
    minWidth: 132,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.row,
    padding: Spacing.rowPad,
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  kartuDompetBawah: { gap: Spacing.xs },
  kartuDompetNama: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  kartuDompetSaldo: {
    ...Typography.labelLg,
    color: Colors.onSurfaceCard,
    fontVariant: ['tabular-nums'],
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxKecil: {
    width: 32,
    height: 32,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  budgetItem: { gap: Spacing.sm },
  budgetBaris: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  budgetKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
  },
  budgetNama: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  budgetHampir: {
    ...Typography.caption,
    color: Colors.warningText,
  },
  budgetLewat: {
    ...Typography.caption,
    color: Colors.danger,
  },
  budgetAngka: {
    ...Typography.caption,
    color: Colors.graySecondary,
    fontVariant: ['tabular-nums'],
  },
  budgetTrack: {
    width: '100%',
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  budgetFill: {
    height: '100%',
    borderRadius: Radius.full,
  },
  budgetKosong: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.rowPad,
  },
  budgetKosongTeksWrap: { flex: 1, gap: 2 },
  budgetKosongJudul: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  budgetKosongSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  lihatSemua: {
    ...Typography.caption,
    color: Colors.darkLime,
  },
  transaksiCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  transaksiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    padding: Spacing.rowPad,
  },
  transaksiKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flexShrink: 1,
  },
  iconBoxTransaksi: {
    width: 40,
    height: 40,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transaksiTeksWrap: { flexShrink: 1 },
  transaksiJudul: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  transaksiSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  transaksiNominal: {
    ...Typography.labelLg,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  nominalMasuk: { color: Colors.darkLime },
  nominalKeluar: { color: Colors.onSurface },
  nominalNetral: { color: Colors.graySecondary },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginLeft: Spacing.rowPad,
  },
  transaksiKosong: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.cardPad,
  },
  transaksiKosongTeks: {
    ...Typography.bodyMd,
    color: Colors.graySecondary,
    textAlign: 'center',
  },
});
