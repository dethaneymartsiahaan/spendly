import {
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Colors, Radius, Spacing, Typography } from '../constants/theme';

type NamaIkon = keyof typeof Ionicons.glyphMap;

const LANGKAH: { ikon: NamaIkon; judul: string; teks: string }[] = [
  {
    ikon: 'scan-outline',
    judul: 'Ambil & baca teks layar',
    teks: 'Buat Shortcut baru "Catat Spendly": Take Screenshot → Extract Text from Image.',
  },
  {
    ikon: 'link-outline',
    judul: 'Encode teks ke URL',
    teks: 'Tambahkan aksi URL Encode lalu Text berisi URL Spendly + hasil teks struk.',
  },
  {
    ikon: 'open-outline',
    judul: 'Buka Spendly otomatis',
    teks: 'Tambahkan aksi Open URLs di bagian akhir agar layar Konfirmasi langsung terbuka.',
  },
  {
    ikon: 'settings-outline',
    judul: 'Buka menu Back Tap',
    teks: 'Buka Settings → Accessibility → Touch → Back Tap di iPhone kamu.',
  },
  {
    ikon: 'hand-left-outline',
    judul: 'Pilih Double Tap',
    teks: 'Pilih Double Tap lalu pilih shortcut "Catat Spendly" yang baru dibuat.',
  },
];

export default function PanduanBackTapScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const host = Constants.expoConfig?.hostUri;
  const url = host
    ? `exp://${host}/--/konfirmasi?src=backtap&raw=`
    : 'spendly://konfirmasi?src=backtap&raw=';

  async function bagikanUrl() {
    try {
      await Share.share({
        message: url,
        title: 'URL Shortcut Catat Spendly',
      });
    } catch (error) {
      console.warn('Gagal membagikan URL:', error);
    }
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <TouchableOpacity
          style={styles.tombolIkon}
          onPress={() => router.back()}
          accessibilityLabel="Kembali"
        >
          <Ionicons name="arrow-back" size={20} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerJudul}>Panduan Back Tap</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroIkon}>
            <Ionicons name="flash" size={26} color={Colors.onLime} />
          </View>
          <View style={styles.heroTeks}>
            <Text style={styles.heroJudul}>Shortcut “Catat Spendly”</Text>
            <Text style={styles.heroSub}>
              Ketuk punggung iPhone 2x untuk baca struk otomatis
            </Text>
          </View>
        </View>

        {LANGKAH.map((l, index) => (
          <View key={l.judul} style={styles.langkah}>
            <View style={styles.nomor}>
              <Text style={styles.nomorTeks}>{index + 1}</Text>
            </View>
            <View style={styles.langkahTeks}>
              <View style={styles.langkahJudulRow}>
                <Ionicons name={l.ikon} size={18} color={Colors.darkLime} />
                <Text style={styles.langkahJudul}>{l.judul}</Text>
              </View>
              <Text style={styles.langkahSub}>{l.teks}</Text>
            </View>
          </View>
        ))}

        <View style={styles.urlKartu}>
          <Text style={styles.urlLabel}>URL untuk aksi Text</Text>
          <Text style={styles.urlTeks} selectable>
            {url}
          </Text>
          <Text style={styles.urlHint}>
            Sisipkan hasil URL Encode teks struk setelah tanda sama dengan.
          </Text>
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg) },
        ]}
      >
        <TouchableOpacity style={styles.tombol} onPress={bagikanUrl} activeOpacity={0.85}>
          <Ionicons name="share-outline" size={18} color={Colors.onLime} />
          <Text style={styles.tombolTeks}>Bagikan URL shortcut</Text>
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
    gap: Spacing.sm,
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
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: { width: 40 },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.lg,
    gap: Spacing.md,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
  },
  heroIkon: {
    width: 48,
    height: 48,
    borderRadius: Radius.iconBox,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTeks: { flex: 1, gap: 2 },
  heroJudul: {
    ...Typography.titleSection,
    color: Colors.onCharcoal,
  },
  heroSub: {
    ...Typography.caption,
    color: Colors.grayInactive,
  },
  langkah: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.rowPad,
  },
  nomor: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nomorTeks: {
    ...Typography.caption,
    color: Colors.onLime,
  },
  langkahTeks: { flex: 1, gap: 4 },
  langkahJudulRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langkahJudul: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  langkahSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  urlKartu: {
    backgroundColor: Colors.limeTint,
    borderRadius: Radius.card,
    padding: Spacing.rowPad,
    gap: 4,
  },
  urlLabel: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  urlTeks: {
    ...Typography.caption,
    color: Colors.darkLime,
  },
  urlHint: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.sm,
  },
  tombol: {
    flexDirection: 'row',
    gap: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
});
