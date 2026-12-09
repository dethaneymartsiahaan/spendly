import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  Radius,
  Spacing,
  Typography,
  kontrasTeks,
  tintDompet,
} from '../constants/theme';
import { namaIkon, type NamaIkon } from '../lib/ikon';
import { formatRupiah } from '../lib/format';
import { getDaftarDompet, type DompetSaldo } from '../db/queries';

function labelJenis(jenis: string): string {
  switch (jenis) {
    case 'bank':
      return 'Rekening bank';
    case 'ewallet':
      return 'E-wallet';
    default:
      return 'Tunai';
  }
}

function ikonJenis(jenis: string): NamaIkon {
  switch (jenis) {
    case 'bank':
      return 'business-outline';
    case 'ewallet':
      return 'phone-portrait-outline';
    default:
      return 'cash-outline';
  }
}

export default function DompetScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [dompet, setDompet] = useState<DompetSaldo[] | null>(null);

  const muatData = useCallback(() => {
    setDompet(getDaftarDompet());
  }, []);

  useFocusEffect(
    useCallback(() => {
      muatData();
    }, [muatData])
  );

  if (!dompet) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={Colors.darkLime} />
      </View>
    );
  }

  const totalSaldo = dompet.reduce((total, d) => total + d.saldo, 0);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <TouchableOpacity
          style={styles.tombolIkon}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityLabel="Kembali"
        >
          <Ionicons name="arrow-back" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerJudul}>Dompet</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>Total saldo</Text>
          <Text style={styles.totalNilai}>{formatRupiah(totalSaldo)}</Text>
          <Text style={styles.totalSub}>{dompet.length} dompet aktif</Text>
        </View>

        <View style={styles.seksi}>
          <Text style={styles.judulSeksi}>Semua dompet</Text>

          <View style={styles.listCard}>
            {dompet.length > 0 ? (
              dompet.map((d, index) => {
                const tint = tintDompet(d.jenis);
                const bg = d.warna ?? tint.bg;
                const fg = d.warna ? kontrasTeks(d.warna) : tint.fg;
                const ikon: NamaIkon = d.ikon ? namaIkon(d.ikon) : ikonJenis(d.jenis);
                return (
                  <View key={d.id}>
                    {index > 0 && <View style={styles.divider} />}
                    <View style={styles.dompetRow}>
                      <View style={styles.dompetKiri}>
                        <View style={[styles.iconBox, { backgroundColor: bg }]}>
                          <Ionicons name={ikon} size={22} color={fg} />
                        </View>
                        <View style={styles.dompetTeks}>
                          <Text style={styles.dompetNama}>{d.nama}</Text>
                          <Text style={styles.dompetSub}>{labelJenis(d.jenis)}</Text>
                        </View>
                      </View>
                      <Text style={styles.dompetSaldo}>{formatRupiah(d.saldo)}</Text>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.kosong}>
                <Ionicons name="wallet-outline" size={28} color={Colors.grayInactive} />
                <Text style={styles.kosongTeks}>Belum ada dompet. Tambahkan yang pertama, ya!</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.xl) }]}>
        <TouchableOpacity
          style={styles.tombolUtama}
          onPress={() => router.push('/konfirmasi?jenis=transfer')}
          activeOpacity={0.85}
        >
          <Ionicons name="swap-horizontal" size={18} color={Colors.onLime} />
          <Text style={styles.tombolUtamaTeks}>Transfer antar dompet</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tombolSekunder}
          onPress={() => router.push('/tambah-dompet')}
          activeOpacity={0.85}
        >
          <Text style={styles.tombolSekunderTeks}>+ Tambah dompet</Text>
        </TouchableOpacity>
      </View>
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    gap: Spacing.lg,
  },
  totalCard: {
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.xs,
  },
  totalLabel: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  totalNilai: {
    ...Typography.displayMoneyMobile,
    color: Colors.lime,
    fontVariant: ['tabular-nums'],
  },
  totalSub: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  seksi: { gap: Spacing.md },
  judulSeksi: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  listCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  dompetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    padding: Spacing.rowPad,
  },
  dompetKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
    minWidth: 0,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dompetTeks: { flex: 1, minWidth: 0 },
  dompetNama: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  dompetSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  dompetSaldo: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginLeft: Spacing.rowPad + 44 + Spacing.md,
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
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  tombolUtama: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolUtamaTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
  tombolSekunder: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.charcoal,
  },
  tombolSekunderTeks: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
});
