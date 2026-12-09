import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../constants/theme';
import { formatRupiahKeluar, formatRupiahMasuk } from '../lib/format';
import {
  getPatungan,
  getRingkasanPatungan,
  hapusPatungan,
  tandaiLunasPatungan,
  type PatunganItem,
} from '../db/queries';

function rute(path: string): Href {
  return path as unknown as Href;
}

const TONE = [
  { bg: Colors.limeTint, fg: Colors.darkLime },
  { bg: Colors.neutralTint, fg: Colors.onSurface },
  { bg: Colors.warningTint, fg: Colors.warningText },
];

export default function PatunganScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [versi, setVersi] = useState(0);
  const [tab, setTab] = useState<'belum' | 'lunas'>('belum');

  const muatUlang = useCallback(() => setVersi((v) => v + 1), []);

  useFocusEffect(
    useCallback(() => {
      muatUlang();
    }, [muatUlang])
  );

  const ringkasan = useMemo(() => getRingkasanPatungan(), [versi]);
  const daftar = useMemo(() => getPatungan(tab === 'lunas'), [tab, versi]);

  function lunaskan(item: PatunganItem) {
    tandaiLunasPatungan(item.id);
    muatUlang();
  }

  function konfirmasiHapus(item: PatunganItem) {
    Alert.alert('Hapus catatan?', `Catatan "${item.nama_orang}" akan dihapus permanen.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          hapusPatungan(item.id);
          muatUlang();
        },
      },
    ]);
  }

  function kembali() {
    if (router.canGoBack()) router.back();
    else router.replace('/rencana');
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <TouchableOpacity
          style={styles.tombolIkon}
          onPress={kembali}
          accessibilityLabel="Kembali"
        >
          <Ionicons name="arrow-back" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerJudul}>Patungan</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.ringkasanCard}>
          <View style={styles.ringkasanKolom}>
            <Text style={styles.ringkasanLabel}>Orang utang ke kamu</Text>
            <Text style={[styles.ringkasanNilai, { color: Colors.darkLime }]}>
              {formatRupiahMasuk(ringkasan.diaUtang)}
            </Text>
          </View>
          <View style={styles.ringkasanDivider} />
          <View style={styles.ringkasanKolom}>
            <Text style={styles.ringkasanLabel}>Kamu utang</Text>
            <Text style={styles.ringkasanNilai}>
              {ringkasan.akuUtang > 0
                ? formatRupiahKeluar(ringkasan.akuUtang)
                : formatRupiahMasuk(0).replace('+', '')}
            </Text>
          </View>
        </View>

        <View style={styles.segmen}>
          <TouchableOpacity
            style={[styles.segmenItem, tab === 'belum' && styles.segmenItemAktif]}
            onPress={() => setTab('belum')}
            activeOpacity={0.85}
          >
            <Text style={[styles.segmenTeks, tab === 'belum' && styles.segmenTeksAktif]}>
              Belum lunas
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmenItem, tab === 'lunas' && styles.segmenItemAktif]}
            onPress={() => setTab('lunas')}
            activeOpacity={0.85}
          >
            <Text style={[styles.segmenTeks, tab === 'lunas' && styles.segmenTeksAktif]}>
              Lunas
            </Text>
          </TouchableOpacity>
        </View>

        {daftar.length === 0 ? (
          <View style={styles.kosong}>
            <Ionicons
              name={tab === 'lunas' ? 'checkmark-done-outline' : 'people-outline'}
              size={30}
              color={Colors.grayInactive}
            />
            <Text style={styles.kosongJudul}>
              {tab === 'lunas' ? 'Belum ada yang lunas' : 'Tidak ada utang-piutang'}
            </Text>
            <Text style={styles.kosongTeks}>
              {tab === 'lunas'
                ? 'Catatan yang sudah lunas akan muncul di sini.'
                : 'Catat patungan biar tidak ada yang lupa.'}
            </Text>
          </View>
        ) : (
          <View style={styles.listCard}>
            {daftar.map((item, index) => {
              const tone = TONE[item.id % TONE.length];
              const masuk = item.arah === 'dia_utang';
              const inisial = item.nama_orang.trim().charAt(0).toUpperCase() || '?';
              return (
                <View key={item.id}>
                  {index > 0 && <View style={styles.divider} />}
                  <TouchableOpacity
                    style={styles.baris}
                    activeOpacity={0.85}
                    onLongPress={() => konfirmasiHapus(item)}
                    delayLongPress={350}
                  >
                    <View style={[styles.avatar, { backgroundColor: tone.bg }]}>
                      <Text style={[styles.avatarTeks, { color: tone.fg }]}>{inisial}</Text>
                    </View>
                    <View style={styles.barisTeks}>
                      <Text style={styles.barisNama} numberOfLines={1}>
                        {item.nama_orang}
                      </Text>
                      <Text style={styles.barisSub} numberOfLines={1}>
                        {item.catatan?.trim() ? `${item.catatan.trim()} · ` : ''}
                        <Text
                          style={[
                            styles.barisNominal,
                            { color: masuk ? Colors.darkLime : Colors.onSurface },
                          ]}
                        >
                          {masuk
                            ? formatRupiahMasuk(item.nominal)
                            : formatRupiahKeluar(item.nominal)}
                        </Text>
                      </Text>
                    </View>
                    {item.lunas ? (
                      <View style={styles.lunasPill}>
                        <Ionicons name="checkmark-circle" size={16} color={Colors.darkLime} />
                        <Text style={styles.lunasTeks}>Lunas</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.lunasTombol}
                        onPress={() => lunaskan(item)}
                        activeOpacity={0.85}
                      >
                        <Text style={styles.lunasTombolTeks}>Tandai lunas</Text>
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        <Text style={styles.hint}>Tekan lama sebuah catatan untuk menghapusnya.</Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.xl) }]}>
        <TouchableOpacity
          style={styles.tombolBaru}
          onPress={() => router.push(rute('/patungan-baru'))}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={20} color={Colors.onLime} />
          <Text style={styles.tombolBaruTeks}>Patungan baru</Text>
        </TouchableOpacity>
      </View>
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
    paddingBottom: Spacing.xl,
    gap: Spacing.lg,
  },
  ringkasanCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    paddingVertical: Spacing.cardPad,
  },
  ringkasanKolom: {
    flex: 1,
    paddingHorizontal: Spacing.cardPad,
    gap: Spacing.xs,
  },
  ringkasanDivider: {
    width: 1,
    backgroundColor: Colors.divider,
  },
  ringkasanLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  ringkasanNilai: {
    ...Typography.titleSection,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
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
  avatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTeks: {
    ...Typography.labelLg,
  },
  barisTeks: { flex: 1, minWidth: 0 },
  barisNama: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  barisSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
    marginTop: 1,
  },
  barisNominal: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginHorizontal: Spacing.rowPad,
  },
  lunasTombol: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  lunasTombolTeks: {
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
  hint: {
    ...Typography.caption,
    color: Colors.grayInactive,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.sm,
    alignItems: 'flex-end',
  },
  tombolBaru: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolBaruTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
});
