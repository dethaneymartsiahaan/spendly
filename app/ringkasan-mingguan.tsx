import { useCallback, useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { Colors, Radius, Spacing, Typography } from '../constants/theme';
import { formatTanggalPendek, parseDateStr } from '../lib/hitung/tanggal';
import { formatRupiah } from '../lib/format';
import { terbilang } from '../lib/suara';
import { getRingkasanMingguan } from '../db/queries';

export default function RingkasanMingguanScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const ringkasan = useMemo(() => getRingkasanMingguan(), []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        Speech.stop();
      };
    }, [])
  );

  const rentang = `${formatTanggalPendek(parseDateStr(ringkasan.mulai))} – ${formatTanggalPendek(
    parseDateStr(ringkasan.selesai)
  )}`;

  const maxBar = Math.max(
    ...ringkasan.hari.map((h) => h.total),
    ringkasan.jatahHarian,
    1
  );

  const kategoriTeratas = ringkasan.kategoriTerbesar?.nama ?? null;

  function dengarkan() {
    const bagian: string[] = [];
    bagian.push(
      `Ringkasan minggu ini. Kamu mengeluarkan ${terbilang(
        ringkasan.totalKeluar
      )} rupiah.`
    );
    if (ringkasan.kategoriTerbesar) {
      bagian.push(
        `Pengeluaran terbesar di ${ringkasan.kategoriTerbesar.nama}, ${terbilang(
          ringkasan.kategoriTerbesar.total
        )} rupiah.`
      );
    }
    bagian.push(`Streak hematmu ${terbilang(ringkasan.streak)} hari.`);
    bagian.push(
      `Jatah harianmu ${terbilang(ringkasan.jatahHarian)} rupiah per hari.`
    );
    if (kategoriTeratas) {
      bagian.push(`Minggu depan, yuk lebih hemat di ${kategoriTeratas}.`);
    } else {
      bagian.push('Terus pertahankan kebiasaan hematmu.');
    }
    try {
      Speech.stop();
      Speech.speak(bagian.join(' '), { language: 'id-ID', rate: 0.95, pitch: 1 });
    } catch (error) {
      console.warn('Gagal membacakan ringkasan:', error);
    }
  }

  function tutup() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <View style={styles.headerKiri}>
          <Text style={styles.headerRentang}>{rentang}</Text>
          <Text style={styles.headerJudul}>Ringkasan minggu ini</Text>
        </View>
        <TouchableOpacity style={styles.tombolIkon} onPress={tutup} accessibilityLabel="Tutup">
          <Ionicons name="close" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <TouchableOpacity
            style={styles.playTombol}
            onPress={dengarkan}
            activeOpacity={0.85}
            accessibilityLabel="Dengarkan ringkasan"
          >
            <Ionicons name="volume-high" size={36} color={Colors.onLime} />
          </TouchableOpacity>
          <View style={styles.heroTeks}>
            <Text style={styles.heroJudul}>Dengarkan ringkasan</Text>
            <Text style={styles.heroSub}>Ringkasan suara 15 detik · Minggu ini</Text>
          </View>
        </View>

        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total keluar</Text>
            <Text style={styles.statNilai}>{formatRupiah(ringkasan.totalKeluar)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Terbesar</Text>
            <Text style={styles.statNilai} numberOfLines={1}>
              {kategoriTeratas ?? '—'}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Streak</Text>
            <Text style={[styles.statNilai, { color: Colors.darkLime }]}>
              {ringkasan.streak} hari
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardJudul}>7 hari terakhir</Text>
            <Text style={styles.cardSub}>
              Jatah {formatRupiah(ringkasan.jatahHarian)}/hari
            </Text>
          </View>
          <View style={styles.chart}>
            {ringkasan.hari.map((h) => {
              const tinggi =
                h.total > 0 ? Math.max(6, (h.total / maxBar) * 80) : 5;
              const lewat = ringkasan.jatahHarian > 0 && h.total > ringkasan.jatahHarian;
              return (
                <View key={h.tanggal} style={styles.kolom}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: tinggi,
                        backgroundColor:
                          h.total === 0
                            ? Colors.surface
                            : lewat
                              ? Colors.warning
                              : Colors.lime,
                      },
                    ]}
                  />
                  <Text style={styles.hariLabel}>{h.label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.tipCard}>
          <View style={styles.tipIkon}>
            <Ionicons name="bulb" size={20} color={Colors.onLime} />
          </View>
          <Text style={styles.tipTeks}>
            {kategoriTeratas
              ? `Minggu depan, yuk lebih hemat di ${kategoriTeratas}!`
              : 'Terus pertahankan kebiasaan hematmu minggu depan!'}
          </Text>
        </View>

        <TouchableOpacity style={styles.tombolTutup} onPress={tutup} activeOpacity={0.85}>
          <Text style={styles.tombolTutupTeks}>Oke, siap!</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.screenX,
    paddingBottom: Spacing.md,
  },
  headerKiri: { flex: 1, gap: 2 },
  headerRentang: {
    ...Typography.caption,
    color: Colors.graySecondary,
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
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xl,
    gap: Spacing.lg,
  },
  hero: {
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    alignItems: 'center',
    gap: Spacing.md,
  },
  playTombol: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTeks: { alignItems: 'center', gap: 2 },
  heroJudul: {
    ...Typography.titleSection,
    color: Colors.lime,
  },
  heroSub: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  statRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.row,
    padding: Spacing.md,
    gap: Spacing.xs,
    justifyContent: 'space-between',
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  statNilai: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardJudul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  cardSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    height: 104,
  },
  kolom: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.xs,
  },
  bar: {
    width: 22,
    borderTopLeftRadius: Radius.row,
    borderTopRightRadius: Radius.row,
  },
  hariLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.limeTint,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
  },
  tipIkon: {
    width: 40,
    height: 40,
    borderRadius: Radius.iconBox,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTeks: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    flex: 1,
  },
  tombolTutup: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolTutupTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
});
