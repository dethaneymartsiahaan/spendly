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
import {
  getKondisiJatah,
  getPengaturanAngka,
  tambahTargetTabungan,
} from '../db/queries';

interface Verdict {
  teks: string;
  bg: string;
  fg: string;
  ikon: keyof typeof Ionicons.glyphMap;
}

export default function SimulasiBeliScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [hargaTeks, setHargaTeks] = useState('');

  const kondisi = useMemo(() => getKondisiJatah(), []);
  const batasMinimal = useMemo(
    () => getPengaturanAngka('batas_minimal_harian', 20_000),
    []
  );

  const jatahSekarang = Math.round(kondisi.jatah.jatahHarian);
  const sisaHari = Math.max(1, kondisi.jatah.sisaHari);
  const sisaBudget = kondisi.jatah.sisaBudget;
  const harga = keRupiah(hargaTeks);
  const jatahBaru =
    harga > 0
      ? Math.max(0, Math.round((sisaBudget - harga + kondisi.pengeluaranHariIni) / sisaHari))
      : jatahSekarang;
  const selisih = Math.max(0, jatahSekarang - jatahBaru);

  let verdict: Verdict | null = null;
  if (harga > 0) {
    if (harga > sisaBudget) {
      verdict = {
        teks: 'Belum bisa, melebihi sisa budget',
        bg: Colors.danger,
        fg: Colors.onDanger,
        ikon: 'close-circle',
      };
    } else if (jatahBaru < batasMinimal) {
      verdict = {
        teks: 'Belum aman, jatah harianmu jadi terlalu kecil',
        bg: Colors.danger,
        fg: Colors.onDanger,
        ikon: 'warning',
      };
    } else if (selisih > 10_000) {
      verdict = {
        teks: `Bisa, tapi harus hemat ${sisaHari} hari`,
        bg: Colors.warning,
        fg: Colors.onWarning,
        ikon: 'time',
      };
    } else {
      verdict = {
        teks: 'Aman, jatahmu tetap sehat',
        bg: Colors.lime,
        fg: Colors.onLime,
        ikon: 'checkmark-circle',
      };
    }
  }

  function jadikanTarget() {
    if (harga <= 0) {
      Alert.alert('Isi harga dulu', 'Masukkan perkiraan harga barang yang ingin dibeli.');
      return;
    }
    const judul = nama.trim() || 'Barang impian';
    tambahTargetTabungan({ nama: judul, nominalTarget: harga });
    Alert.alert('Target dibuat', `"${judul}" sudah masuk ke Target tabungan.`, [
      {
        text: 'Oke',
        onPress: () => {
          if (router.canGoBack()) router.back();
          else router.replace('/rencana');
        },
      },
    ]);
  }

  function batal() {
    if (router.canGoBack()) router.back();
    else router.replace('/rencana');
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <TouchableOpacity
          style={styles.tombolIkon}
          onPress={batal}
          accessibilityLabel="Kembali"
        >
          <Ionicons name="arrow-back" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerJudul}>Kalau aku beli ini…</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inputCard}>
          <Text style={styles.fieldLabel}>Mau beli apa?</Text>
          <View style={styles.namaBox}>
            <Ionicons name="bag-handle-outline" size={20} color={Colors.graySecondary} />
            <TextInput
              style={styles.namaInput}
              value={nama}
              onChangeText={setNama}
              placeholder="Contoh: Sepatu"
              placeholderTextColor={Colors.grayInactive}
            />
          </View>

          <View style={styles.hargaWrap}>
            <Text style={styles.fieldLabel}>Perkiraan harga</Text>
            <TextInput
              style={styles.hargaInput}
              value={harga > 0 ? formatRupiah(harga) : ''}
              onChangeText={(t) => setHargaTeks(hanyaDigit(t))}
              keyboardType="number-pad"
              placeholder="Rp0"
              placeholderTextColor={Colors.grayInactive}
            />
          </View>
        </View>

        {verdict ? (
          <View style={styles.resultCard}>
            <View style={[styles.verdictChip, { backgroundColor: verdict.bg }]}>
              <Ionicons name={verdict.ikon} size={16} color={verdict.fg} />
              <Text style={[styles.verdictTeks, { color: verdict.fg }]}>
                {verdict.teks}
              </Text>
            </View>

            <View style={styles.compareRow}>
              <View style={styles.compareKolom}>
                <Text style={styles.compareLabel}>Sekarang</Text>
                <Text style={styles.compareNilai}>{formatRupiah(jatahSekarang)}/hari</Text>
              </View>
              <View style={styles.compareDivider} />
              <View style={styles.compareKolom}>
                <Text style={styles.compareLabel}>Kalau beli</Text>
                <Text
                  style={[
                    styles.compareNilai,
                    { color: selisih > 0 ? Colors.warningText : Colors.darkLime },
                  ]}
                >
                  {formatRupiah(jatahBaru)}/hari
                </Text>
              </View>
            </View>

            <View style={styles.resultFooter}>
              <Text style={styles.resultFooterTeks}>
                {selisih > 0
                  ? `Jatah harianmu turun ${formatRupiah(selisih)} selama ${sisaHari} hari`
                  : 'Jatah harianmu tidak berubah'}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.hintCard}>
            <Ionicons name="bulb-outline" size={22} color={Colors.grayInactive} />
            <Text style={styles.hintTeks}>
              Masukkan harga barang untuk melihat dampaknya ke jatah harianmu.
            </Text>
          </View>
        )}

        <View style={styles.sisaCard}>
          <Text style={styles.sisaLabel}>Sisa budget periode ini</Text>
          <Text style={styles.sisaNilai}>{formatRupiah(sisaBudget)}</Text>
          <Text style={styles.sisaSub}>
            {sisaHari} hari lagi · jatah aman {formatRupiah(batasMinimal)}/hari
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.xl) }]}>
        <TouchableOpacity
          style={[styles.tombolUtama, harga <= 0 && styles.tombolUtamaNonaktif]}
          onPress={jadikanTarget}
          disabled={harga <= 0}
          activeOpacity={0.85}
        >
          <Text style={styles.tombolUtamaTeks}>Jadikan target tabungan</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tombolSekunder} onPress={batal} activeOpacity={0.85}>
          <Text style={styles.tombolSekunderTeks}>Batal</Text>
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.lg,
    gap: Spacing.lg,
  },
  inputCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  fieldLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  namaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  namaInput: {
    flex: 1,
    ...Typography.labelLg,
    color: Colors.onSurface,
    paddingVertical: 0,
  },
  hargaWrap: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingTop: Spacing.xs,
  },
  hargaInput: {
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
  resultCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    alignItems: 'center',
    gap: Spacing.md,
  },
  verdictChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  verdictTeks: {
    ...Typography.caption,
  },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    alignSelf: 'stretch',
  },
  compareKolom: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  compareDivider: {
    width: 1,
    backgroundColor: Colors.divider,
  },
  compareLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  compareNilai: {
    ...Typography.titleSection,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
  resultFooter: {
    alignSelf: 'stretch',
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingTop: Spacing.sm,
  },
  resultFooterTeks: {
    ...Typography.caption,
    color: Colors.graySecondary,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  hintCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
  },
  hintTeks: {
    ...Typography.bodyMd,
    color: Colors.graySecondary,
    flex: 1,
  },
  sisaCard: {
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: 2,
  },
  sisaLabel: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  sisaNilai: {
    ...Typography.titleScreen,
    color: Colors.lime,
    fontVariant: ['tabular-nums'],
  },
  sisaSub: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  tombolUtama: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolUtamaNonaktif: { opacity: 0.45 },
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
