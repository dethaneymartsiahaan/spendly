import { useState } from 'react';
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
import {
  Colors,
  Radius,
  Spacing,
  Typography,
  kontrasTeks,
} from '../constants/theme';
import { namaIkon } from '../lib/ikon';
import { formatRupiah, keRupiah, hanyaDigit } from '../lib/format';
import { tambahDompet } from '../db/queries';

const PILIHAN_JENIS = [
  { key: 'tunai', label: 'Tunai' },
  { key: 'bank', label: 'Bank' },
  { key: 'ewallet', label: 'E-wallet' },
];

const PILIHAN_IKON = [
  { kunci: 'wallet', label: 'Dompet' },
  { kunci: 'banknote', label: 'Tunai' },
  { kunci: 'landmark', label: 'Bank' },
  { kunci: 'credit-card', label: 'Kartu' },
];

const PILIHAN_WARNA = [Colors.lime, Colors.charcoal, Colors.darkLime, Colors.warning, Colors.neutralTint];

export default function TambahDompetScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [nama, setNama] = useState('');
  const [jenis, setJenis] = useState('tunai');
  const [saldoDigit, setSaldoDigit] = useState('');
  const [ikon, setIkon] = useState('wallet');
  const [warna, setWarna] = useState<string>(Colors.lime);

  function simpan() {
    const namaBersih = nama.trim();
    if (!namaBersih) {
      Alert.alert('Nama dompet kosong', 'Isi nama dompet dulu, ya.');
      return;
    }

    try {
      tambahDompet({
        nama: namaBersih,
        jenis,
        ikon,
        warna,
        saldoAwal: keRupiah(saldoDigit),
      });
      router.back();
    } catch (error) {
      console.error('Gagal menambah dompet:', error);
      Alert.alert('Gagal menyimpan', 'Dompet belum tersimpan. Coba lagi, ya.');
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <View style={styles.handle} />
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.tutup}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityLabel="Tutup"
          >
            <Ionicons name="close" size={20} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.judul}>Tambah dompet</Text>
          <View style={styles.tutupSpacer} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>Nama dompet</Text>
            <TextInput
              style={styles.input}
              value={nama}
              onChangeText={setNama}
              placeholder="Mis. GoPay"
              placeholderTextColor={Colors.grayInactive}
              accessibilityLabel="Nama dompet"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Jenis dompet</Text>
            <View style={styles.chipRow}>
              {PILIHAN_JENIS.map((item) => {
                const aktif = item.key === jenis;
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.chip, aktif && styles.chipAktif]}
                    onPress={() => setJenis(item.key)}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.chipTeks, aktif && styles.chipTeksAktif]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Saldo awal</Text>
            <TextInput
              style={styles.inputSaldo}
              value={saldoDigit === '' ? '' : formatRupiah(Number(saldoDigit))}
              onChangeText={(t) => setSaldoDigit(hanyaDigit(t))}
              keyboardType="number-pad"
              placeholder="Rp0"
              placeholderTextColor={Colors.grayInactive}
              accessibilityLabel="Saldo awal"
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>Pilih ikon</Text>
            <View style={styles.ikonRow}>
              {PILIHAN_IKON.map((item) => {
                const aktif = item.kunci === ikon;
                return (
                  <TouchableOpacity
                    key={item.kunci}
                    style={[styles.ikonBtn, aktif && styles.ikonBtnAktif]}
                    onPress={() => setIkon(item.kunci)}
                    accessibilityLabel={`Ikon ${item.label}`}
                    accessibilityState={{ selected: aktif }}
                    activeOpacity={0.85}
                  >
                    <Ionicons
                      name={namaIkon(item.kunci)}
                      size={22}
                      color={aktif ? Colors.onLime : Colors.onSurface}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Pilih warna</Text>
            <View style={styles.warnaRow}>
              {PILIHAN_WARNA.map((hex) => {
                const aktif = hex === warna;
                return (
                  <TouchableOpacity
                    key={hex}
                    style={[
                      styles.warnaBtn,
                      { backgroundColor: hex, borderColor: aktif ? Colors.charcoal : 'transparent' },
                    ]}
                    onPress={() => setWarna(hex)}
                    accessibilityLabel={`Warna ${hex}`}
                    accessibilityState={{ selected: aktif }}
                    activeOpacity={0.85}
                  >
                    {aktif && (
                      <Ionicons name="checkmark" size={16} color={kontrasTeks(hex)} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.xl) }]}>
        <TouchableOpacity style={styles.tombolUtama} onPress={simpan} activeOpacity={0.85}>
          <Text style={styles.tombolUtamaTeks}>Simpan dompet</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface },
  header: {
    paddingHorizontal: Spacing.screenX,
    paddingBottom: Spacing.sm,
    gap: Spacing.md,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.divider,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tutup: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tutupSpacer: { width: 36 },
  judul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    gap: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  field: { gap: Spacing.xs },
  label: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  inputSaldo: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    ...Typography.titleSection,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
  },
  chipAktif: { backgroundColor: Colors.lime },
  chipTeks: {
    ...Typography.caption,
    color: Colors.onSurface,
  },
  chipTeksAktif: { color: Colors.onLime },
  ikonRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  ikonBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.iconBox,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ikonBtnAktif: {
    backgroundColor: Colors.lime,
    borderWidth: 2,
    borderColor: Colors.charcoal,
  },
  warnaRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  warnaBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.md,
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
});
