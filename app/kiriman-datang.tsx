import { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../constants/theme';
import { formatRupiah, keRupiah } from '../lib/format';
import { terbilang, ucapkan } from '../lib/suara';
import { hitungJatah } from '../lib/hitung/jatah';
import { todayStr } from '../lib/hitung/tanggal';
import {
  getDompetById,
  getKondisiJatah,
  setTotalBudgetPeriode,
  type KondisiJatah,
} from '../db/queries';

export default function KirimanDatangScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ nominal?: string; dompetId?: string }>();

  const nominal = Math.max(0, Number(params.nominal) || 0);
  const dompetId = Number(params.dompetId) || 0;

  const [kos, setKos] = useState(() => Math.round(nominal * 0.44));
  const [tabungan, setTabungan] = useState(() => Math.round(nominal * 0.1));
  const [kondisi] = useState<KondisiJatah | null>(() => getKondisiJatah(todayStr()));

  const dompetNama = useMemo(
    () => (dompetId ? (getDompetById(dompetId)?.nama ?? null) : null),
    [dompetId]
  );

  const budgetBagian = Math.max(0, nominal - kos - tabungan);

  const jatahBaru = useMemo(() => {
    if (!kondisi) return null;
    return hitungJatah({
      budgetBulanan: budgetBagian,
      totalPengeluaranPeriode: kondisi.pengeluaranPeriode,
      pengeluaranHariIni: kondisi.pengeluaranHariIni,
      sisaHari: kondisi.jatah.sisaHari,
      cadangan: 0,
    });
  }, [kondisi, budgetBagian]);

  function ubahKos(teks: string) {
    const nilai = keRupiah(teks);
    setKos(Math.min(Math.max(nilai, 0), Math.max(0, nominal - tabungan)));
  }

  function ubahTabungan(teks: string) {
    const nilai = keRupiah(teks);
    setTabungan(Math.min(Math.max(nilai, 0), Math.max(0, nominal - kos)));
  }

  function bagiSekarang() {
    if (!kondisi) return;
    try {
      setTotalBudgetPeriode(kondisi.periode.id, budgetBagian);
    } catch (error) {
      console.error('Gagal membagi kiriman:', error);
      Alert.alert('Gagal membagi', 'Pembagian belum tersimpan. Coba lagi, ya.');
      return;
    }

    const jatahHarian = Math.max(0, Math.round(jatahBaru?.jatahHarian ?? 0));
    ucapkan(
      `Budget bulan ini jadi ${terbilang(budgetBagian)} rupiah. Jatah harian jadi ${terbilang(
        jatahHarian
      )} rupiah sehari.`
    );
    router.replace('/');
  }

  function nantiSaja() {
    router.replace('/');
  }

  const persen = (nilai: number) => (nominal > 0 ? Math.max(0, (nilai / nominal) * 100) : 0);
  const jatahHarianBaru = Math.max(0, Math.round(jatahBaru?.jatahHarian ?? 0));

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
      <View style={styles.handle} />

      <View style={styles.header}>
        <View style={styles.ikonCelebrasi}>
          <Ionicons name="sparkles" size={28} color={Colors.onLime} />
        </View>
        <Text style={styles.judul}>Kiriman datang!</Text>
        <Text style={styles.nominal}>{formatRupiah(nominal)}</Text>
        <Text style={styles.subjudul}>
          Mau dibagi otomatis?
          {dompetNama ? ` Masuk ke ${dompetNama}.` : ''}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.bar}>
            <View style={[styles.barSegmen, { width: `${persen(kos)}%`, backgroundColor: Colors.charcoal }]} />
            <View style={[styles.barSegmen, { width: `${persen(tabungan)}%`, backgroundColor: Colors.darkLime }]} />
            <View style={[styles.barSegmen, { width: `${persen(budgetBagian)}%`, backgroundColor: Colors.lime }]} />
          </View>

          <View style={styles.allocList}>
            <View style={styles.allocRow}>
              <View style={styles.allocKiri}>
                <View style={[styles.dot, { backgroundColor: Colors.charcoal }]} />
                <Text style={styles.allocLabel}>Kos & tagihan</Text>
              </View>
              <TextInput
                style={styles.allocInput}
                value={formatRupiah(kos)}
                onChangeText={ubahKos}
                keyboardType="number-pad"
                accessibilityLabel="Alokasi Kos dan tagihan"
              />
            </View>

            <View style={styles.allocDivider} />

            <View style={styles.allocRow}>
              <View style={styles.allocKiri}>
                <View style={[styles.dot, { backgroundColor: Colors.darkLime }]} />
                <Text style={styles.allocLabel}>Tabungan</Text>
              </View>
              <TextInput
                style={styles.allocInput}
                value={formatRupiah(tabungan)}
                onChangeText={ubahTabungan}
                keyboardType="number-pad"
                accessibilityLabel="Alokasi Tabungan"
              />
            </View>

            <View style={styles.allocDivider} />

            <View style={styles.allocRow}>
              <View style={styles.allocKiri}>
                <View style={[styles.dot, { backgroundColor: Colors.lime, borderWidth: 1, borderColor: 'rgba(31,41,55,0.2)' }]} />
                <Text style={styles.allocLabel}>Budget bulan ini</Text>
              </View>
              <Text style={[styles.allocInput, styles.allocOtomatis]}>
                {formatRupiah(budgetBagian)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.resultCard}>
          <Text style={styles.resultLabel}>Jatah harianmu jadi</Text>
          <Text style={styles.resultNilai}>{formatRupiah(jatahHarianBaru)}/hari</Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.xl) }]}>
        <TouchableOpacity style={styles.tombolUtama} onPress={bagiSekarang} activeOpacity={0.85}>
          <Text style={styles.tombolUtamaTeks}>Bagi sekarang</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tombolSekunder} onPress={nantiSaja} activeOpacity={0.85}>
          <Text style={styles.tombolSekunderTeks}>Nanti saja</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.divider,
    alignSelf: 'center',
    marginTop: Spacing.sm,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.xs,
  },
  ikonCelebrasi: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  judul: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
  },
  nominal: {
    ...Typography.displayMoney,
    color: Colors.darkLime,
    fontVariant: ['tabular-nums'],
  },
  subjudul: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  bar: {
    flexDirection: 'row',
    width: '100%',
    height: 14,
    borderRadius: Radius.full,
    overflow: 'hidden',
    gap: 2,
  },
  barSegmen: { height: '100%' },
  allocList: { gap: 0 },
  allocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  allocKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: Radius.full,
  },
  allocLabel: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  allocInput: {
    width: 132,
    textAlign: 'right',
    ...Typography.labelLg,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
    fontVariant: ['tabular-nums'],
  },
  allocOtomatis: {
    color: Colors.graySecondary,
  },
  allocDivider: {
    height: 1,
    backgroundColor: Colors.divider,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.cardPad,
    paddingVertical: Spacing.md,
  },
  resultLabel: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  resultNilai: {
    ...Typography.titleSection,
    color: Colors.lime,
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  tombolUtama: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolUtamaTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
  tombolSekunder: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: Radius.full,
  },
  tombolSekunderTeks: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
});
