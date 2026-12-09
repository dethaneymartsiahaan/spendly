import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Spacing, Typography } from '../constants/theme';
import { formatRupiah, keRupiah, hanyaDigit } from '../lib/format';
import { getPatungan, tambahPatungan } from '../db/queries';

type Mode = 'rata' | 'manual';

export default function PatunganBaruScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [totalTeks, setTotalTeks] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [mode, setMode] = useState<Mode>('rata');
  const [teman, setTeman] = useState<string[]>(() => {
    const nama = new Set<string>();
    for (const item of [...getPatungan(false), ...getPatungan(true)]) {
      if (item.nama_orang.trim()) nama.add(item.nama_orang.trim());
    }
    return Array.from(nama);
  });
  const [dipilih, setDipilih] = useState<string[]>([]);
  const [namaBaru, setNamaBaru] = useState('');
  const [manual, setManual] = useState<Record<string, string>>({});

  const total = keRupiah(totalTeks);
  const jumlahOrang = dipilih.length + 1;
  const shareRata = useMemo(
    () => (dipilih.length > 0 && total > 0 ? Math.floor(total / jumlahOrang) : 0),
    [dipilih.length, total, jumlahOrang]
  );

  const totalTemanManual = useMemo(
    () =>
      dipilih.reduce((acc, nama) => {
        const nilai = manual[nama] !== undefined ? keRupiah(manual[nama]) : shareRata;
        return acc + nilai;
      }, 0),
    [dipilih, manual, shareRata]
  );
  const bagianmu = Math.max(0, total - totalTemanManual);

  function toggle(nama: string) {
    setDipilih((prev) =>
      prev.includes(nama) ? prev.filter((n) => n !== nama) : [...prev, nama]
    );
  }

  function tambahTeman() {
    const bersih = namaBaru.trim();
    if (!bersih) return;
    if (!teman.includes(bersih)) {
      setTeman((prev) => [...prev, bersih]);
    }
    if (!dipilih.includes(bersih)) {
      setDipilih((prev) => [...prev, bersih]);
    }
    setNamaBaru('');
  }

  function tutup() {
    if (router.canGoBack()) router.back();
    else router.replace('/patungan');
  }

  function simpan() {
    if (total <= 0) {
      Alert.alert('Total belum valid', 'Masukkan total tagihan lebih dari Rp0.');
      return;
    }
    if (dipilih.length === 0) {
      Alert.alert('Belum ada teman', 'Pilih minimal satu orang yang ikut patungan.');
      return;
    }

    const bagian: { nama: string; nominal: number }[] = [];
    if (mode === 'rata') {
      if (shareRata <= 0) {
        Alert.alert('Nominal terlalu kecil', 'Total tagihan tidak cukup untuk dibagi.');
        return;
      }
      for (const nama of dipilih) bagian.push({ nama, nominal: shareRata });
    } else {
      for (const nama of dipilih) {
        const nominal =
          manual[nama] !== undefined ? keRupiah(manual[nama]) : shareRata;
        if (nominal <= 0) {
          Alert.alert('Nominal belum valid', `Isi bagian untuk ${nama} lebih dari Rp0.`);
          return;
        }
        bagian.push({ nama, nominal });
      }
      if (totalTemanManual > total) {
        Alert.alert(
          'Melebihi total',
          'Jumlah bagian teman melebihi total tagihan. Periksa lagi pembagiannya.'
        );
        return;
      }
    }

    const catatan = deskripsi.trim() || null;
    for (const b of bagian) {
      tambahPatungan({
        namaOrang: b.nama,
        nominal: b.nominal,
        arah: 'dia_utang',
        catatan,
      });
    }

    Alert.alert('Patungan tersimpan', 'Catatan utang sudah dibuat untuk tiap teman.', [
      {
        text: 'Oke',
        onPress: () => {
          if (router.canGoBack()) router.back();
          else router.replace('/patungan');
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <TouchableOpacity style={styles.tombolIkon} onPress={tutup} accessibilityLabel="Tutup">
          <Ionicons name="close" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerJudul}>Patungan baru</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <View style={styles.totalWrap}>
            <Text style={styles.fieldLabel}>Total tagihan</Text>
            <TextInput
              style={styles.totalInput}
              value={total > 0 ? formatRupiah(total) : ''}
              onChangeText={(t) => setTotalTeks(hanyaDigit(t))}
              keyboardType="number-pad"
              placeholder="Rp0"
              placeholderTextColor={Colors.grayInactive}
            />
          </View>
          <View style={styles.descWrap}>
            <Text style={styles.fieldLabel}>Buat apa?</Text>
            <TextInput
              style={styles.descInput}
              value={deskripsi}
              onChangeText={setDeskripsi}
              placeholder="Contoh: Makan bareng ayam geprek"
              placeholderTextColor={Colors.grayInactive}
            />
          </View>
        </View>

        <View style={styles.seksi}>
          <Text style={styles.seksiJudul}>Ajak siapa?</Text>
          <View style={styles.chipWrap}>
            {teman.map((nama) => {
              const aktif = dipilih.includes(nama);
              return (
                <TouchableOpacity
                  key={nama}
                  style={[styles.chip, aktif && styles.chipAktif]}
                  onPress={() => toggle(nama)}
                  activeOpacity={0.85}
                >
                  {aktif && <Ionicons name="checkmark" size={15} color={Colors.onLime} />}
                  <Text style={[styles.chipTeks, aktif && styles.chipTeksAktif]}>
                    {nama}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {teman.length === 0 && (
              <Text style={styles.chipKosong}>Belum ada teman tersimpan.</Text>
            )}
          </View>

          <View style={styles.tambahRow}>
            <TextInput
              style={styles.tambahInput}
              value={namaBaru}
              onChangeText={setNamaBaru}
              placeholder="Tambah nama teman"
              placeholderTextColor={Colors.grayInactive}
              onSubmitEditing={tambahTeman}
              returnKeyType="done"
            />
            <TouchableOpacity
              style={[styles.tambahTombol, namaBaru.trim() === '' && styles.tambahTombolNonaktif]}
              onPress={tambahTeman}
              disabled={namaBaru.trim() === ''}
              activeOpacity={0.85}
            >
              <Ionicons name="person-add" size={16} color={Colors.onSurface} />
              <Text style={styles.tambahTombolTeks}>Tambah</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.segmen}>
          <TouchableOpacity
            style={[styles.segmenItem, mode === 'rata' && styles.segmenItemAktif]}
            onPress={() => setMode('rata')}
            activeOpacity={0.85}
          >
            <Text style={[styles.segmenTeks, mode === 'rata' && styles.segmenTeksAktif]}>
              Bagi rata
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmenItem, mode === 'manual' && styles.segmenItemAktif]}
            onPress={() => setMode('manual')}
            activeOpacity={0.85}
          >
            <Text style={[styles.segmenTeks, mode === 'manual' && styles.segmenTeksAktif]}>
              Atur manual
            </Text>
          </TouchableOpacity>
        </View>

        {mode === 'manual' && dipilih.length > 0 && (
          <View style={styles.card}>
            {dipilih.map((nama) => (
              <View key={nama} style={styles.manualRow}>
                <Text style={styles.manualNama} numberOfLines={1}>
                  {nama}
                </Text>
                <TextInput
                  style={styles.manualInput}
                  value={manual[nama] ?? String(shareRata)}
                  onChangeText={(t) =>
                    setManual((prev) => ({ ...prev, [nama]: hanyaDigit(t) }))
                  }
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={Colors.grayInactive}
                />
              </View>
            ))}
          </View>
        )}

        <View style={styles.hasilCard}>
          <Text style={styles.hasilLabel}>{jumlahOrang} orang (termasuk kamu)</Text>
          {mode === 'rata' ? (
            <Text style={styles.hasilNilai}>
              {shareRata > 0
                ? `Masing-masing ${formatRupiah(shareRata)}`
                : 'Isi total tagihan dulu'}
            </Text>
          ) : (
            <>
              <Text style={styles.hasilNilai}>Bagianmu {formatRupiah(bagianmu)}</Text>
              <Text style={styles.hasilSub}>
                Total bagian teman {formatRupiah(totalTemanManual)}
              </Text>
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.xl) }]}>
        <TouchableOpacity
          style={styles.tombolSimpan}
          onPress={simpan}
          activeOpacity={0.85}
        >
          <Text style={styles.tombolSimpanTeks}>Simpan patungan</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  headerSpacer: { width: 40 },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.lg,
    gap: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  totalWrap: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  fieldLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
    alignSelf: 'flex-start',
  },
  totalInput: {
    width: '100%',
    textAlign: 'center',
    ...Typography.displayMoneyMobile,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingVertical: 12,
    paddingHorizontal: Spacing.lg,
    fontVariant: ['tabular-nums'],
  },
  descWrap: { gap: Spacing.xs },
  descInput: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  seksi: { gap: Spacing.sm },
  seksiJudul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
  },
  chipAktif: {
    backgroundColor: Colors.lime,
  },
  chipTeks: {
    ...Typography.caption,
    color: Colors.onSurface,
  },
  chipTeksAktif: {
    color: Colors.onLime,
  },
  chipKosong: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  tambahRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  tambahInput: {
    flex: 1,
    ...Typography.bodyMd,
    color: Colors.onSurface,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 8,
  },
  tambahTombol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  tambahTombolNonaktif: { opacity: 0.5 },
  tambahTombolTeks: {
    ...Typography.caption,
    color: Colors.onSurface,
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
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  manualNama: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    flex: 1,
  },
  manualInput: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    width: 130,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  hasilCard: {
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.xs,
  },
  hasilLabel: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  hasilNilai: {
    ...Typography.titleSection,
    color: Colors.lime,
    fontVariant: ['tabular-nums'],
  },
  hasilSub: {
    ...Typography.caption,
    color: Colors.grayInactive,
    fontVariant: ['tabular-nums'],
  },
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.sm,
  },
  tombolSimpan: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolSimpanTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
});
