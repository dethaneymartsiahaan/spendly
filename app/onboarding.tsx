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
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Svg, Circle, Rect, Text as SvgText } from 'react-native-svg';
import {
  Colors,
  Radius,
  Spacing,
  Typography,
  tintDompet,
} from '../constants/theme';
import { namaIkon } from '../lib/ikon';
import { formatRupiah, hanyaDigit, keRupiah } from '../lib/format';
import {
  getDaftarDompet,
  getPengaturan,
  simpanBudgetBulanan,
  setSaldoAwalDompet,
  tandaiOnboardingSelesai,
  type DompetSaldo,
} from '../db/queries';
import { useOnboarding } from '../lib/onboarding-context';

const TOTAL_LANGKAH = 3;

/* ============================================================================
 * Ilustrasi
 * ==========================================================================*/

function IlustrasiJatah() {
  return (
    <Svg width={208} height={128} viewBox="0 0 220 130">
      <Circle cx={110} cy={66} r={52} fill={Colors.surface} />
      <Rect x={46} y={42} width={112} height={68} rx={16} fill={Colors.charcoal} />
      <Rect x={64} y={24} width={78} height={36} rx={10} fill={Colors.lime} />
      <Rect x={74} y={34} width={26} height={6} rx={3} fill={Colors.charcoal} />
      <Rect x={116} y={64} width={48} height={24} rx={12} fill={Colors.lime} />
      <Circle cx={130} cy={76} r={5} fill={Colors.charcoal} />
      <Circle cx={174} cy={40} r={14} fill={Colors.lime} />
      <SvgText x={174} y={45} textAnchor="middle" fill={Colors.charcoal} fontSize={13} fontWeight="800">
        Rp
      </SvgText>
      <Circle cx={34} cy={88} r={9} fill={Colors.charcoal} />
      <Circle cx={182} cy={96} r={6} fill={Colors.charcoal} />
    </Svg>
  );
}

function IlustrasiBackTap() {
  return (
    <Svg width={192} height={112} viewBox="0 0 200 120">
      <Circle cx={100} cy={60} r={48} fill={Colors.surface} />
      <Rect x={68} y={14} width={64} height={92} rx={14} fill={Colors.charcoal} />
      <Rect x={75} y={21} width={22} height={22} rx={6} fill="#374151" />
      <Circle cx={81} cy={27} r={3} fill={Colors.charcoal} />
      <Circle cx={91} cy={33} r={3} fill={Colors.charcoal} />
      <Circle cx={81} cy={37} r={3} fill={Colors.charcoal} />
      <Circle cx={100} cy={68} r={18} stroke={Colors.lime} strokeWidth={2.5} strokeDasharray={[4, 3]} fill="none" />
      <Circle cx={100} cy={68} r={10} fill={Colors.lime} />
      <SvgText x={100} y={72} textAnchor="middle" fill={Colors.charcoal} fontSize={10} fontWeight="800">
        2x
      </SvgText>
    </Svg>
  );
}

/* ============================================================================
 * Sub-komponen
 * ==========================================================================*/

function IndikatorLangkah({ aktif }: { aktif: number }) {
  return (
    <View style={styles.stepRow} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: TOTAL_LANGKAH, now: aktif }}>
      {Array.from({ length: TOTAL_LANGKAH }, (_, i) => i + 1).map((n) => (
        <View key={n} style={[styles.stepDot, n === aktif && styles.stepDotAktif]} />
      ))}
    </View>
  );
}

function TombolUtama({
  label,
  onPress,
  nonaktif,
}: {
  label: string;
  onPress: () => void;
  nonaktif?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.tombolUtama, nonaktif && styles.tombolNonaktif]}
      onPress={onPress}
      activeOpacity={0.85}
      disabled={nonaktif}
    >
      <Text style={styles.tombolUtamaTeks}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ============================================================================
 * Layar
 * ==========================================================================*/

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { tandaiSelesai } = useOnboarding();

  const [langkah, setLangkah] = useState(1);
  const [budgetDigit, setBudgetDigit] = useState(() => {
    const budget = getPengaturan('budget_bulanan_default') ?? '2500000';
    return hanyaDigit(budget) || '2500000';
  });
  const [tanggalMulai, setTanggalMulai] = useState(() => {
    const tanggal = Number(getPengaturan('tanggal_mulai_periode') ?? '1');
    return Number.isFinite(tanggal) && tanggal >= 1 && tanggal <= 31 ? tanggal : 1;
  });
  const [dompetList] = useState<DompetSaldo[]>(() => getDaftarDompet());
  const [saldoMap, setSaldoMap] = useState<Record<number, string>>(() => {
    const awal: Record<number, string> = {};
    for (const d of getDaftarDompet()) {
      awal[d.id] = d.saldo_awal > 0 ? String(d.saldo_awal) : '';
    }
    return awal;
  });

  const totalSaldo = useMemo(
    () => dompetList.reduce((total, d) => total + keRupiah(saldoMap[d.id] ?? ''), 0),
    [dompetList, saldoMap]
  );

  const budgetTampil = budgetDigit === '' ? '' : formatRupiah(Number(budgetDigit));

  function ubahTanggal(delta: number) {
    setTanggalMulai((prev) => Math.min(31, Math.max(1, prev + delta)));
  }

  function selesaikan() {
    try {
      simpanBudgetBulanan(keRupiah(budgetDigit), tanggalMulai);
      for (const d of dompetList) {
        setSaldoAwalDompet(d.id, keRupiah(saldoMap[d.id] ?? ''));
      }
      tandaiOnboardingSelesai();
      tandaiSelesai();
      router.replace('/');
    } catch (error) {
      console.error('Gagal menyelesaikan onboarding:', error);
      Alert.alert('Ada yang salah', 'Pengaturan belum tersimpan. Coba lagi, ya.');
    }
  }

  function lanjut() {
    if (langkah < TOTAL_LANGKAH) {
      setLangkah((prev) => prev + 1);
    } else {
      selesaikan();
    }
  }

  function lihatPanduan() {
    Alert.alert(
      'Panduan Back Tap',
      'Buka Pengaturan iPhone → Aksesibilitas → Sentuh → Ketuk Bagian Belakang, lalu pilih Ketuk 2x dan hubungkan ke pintasan "Catat Spendly".',
      [{ text: 'Mengerti' }]
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IndikatorLangkah aktif={langkah} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {langkah === 1 && (
          <View style={styles.mainTengah}>
            <View style={styles.ilustrasiCard}>
              <IlustrasiJatah />
            </View>

            <View style={styles.headingWrap}>
              <Text style={styles.judul}>Atur jatah bulananmu</Text>
              <Text style={styles.subjudul}>
                Biar Spendly bisa hitung jatah jajan harianmu otomatis setiap pagi.
              </Text>
            </View>

            <View style={styles.inputCard}>
              <Text style={styles.labelCaption}>Total budget per bulan</Text>
              <TextInput
                style={styles.inputBudget}
                value={budgetTampil}
                onChangeText={(t) => setBudgetDigit(hanyaDigit(t))}
                keyboardType="number-pad"
                placeholder="Rp0"
                placeholderTextColor={Colors.grayInactive}
                accessibilityLabel="Total budget per bulan"
              />

              <View style={styles.chipTanggal}>
                <Ionicons name="calendar-outline" size={16} color={Colors.darkLime} />
                <Text style={styles.chipTeks}>Kiriman datang tanggal: {tanggalMulai}</Text>
                <View style={styles.stepper}>
                  <TouchableOpacity
                    style={styles.stepperTombol}
                    onPress={() => ubahTanggal(-1)}
                    accessibilityLabel="Kurangi tanggal"
                  >
                    <Ionicons name="remove" size={16} color={Colors.onSurface} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.stepperTombol}
                    onPress={() => ubahTanggal(1)}
                    accessibilityLabel="Tambah tanggal"
                  >
                    <Ionicons name="add" size={16} color={Colors.onSurface} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        )}

        {langkah === 2 && (
          <View style={styles.mainAtas}>
            <View style={styles.headingWrapKiri}>
              <Text style={styles.judul}>Isi saldo dompetmu</Text>
              <Text style={styles.subjudul}>
                Masukkan saldo yang ada sekarang di cash maupun rekening biar langsung sinkron.
              </Text>
            </View>

            <View style={styles.walletCard}>
              {dompetList.map((d, index) => {
                const tint = tintDompet(d.jenis);
                return (
                  <View key={d.id}>
                    {index > 0 && <View style={styles.divider} />}
                    <View style={styles.walletRow}>
                      <View style={styles.walletInfo}>
                        <View style={[styles.iconBox, { backgroundColor: tint.bg }]}>
                          <Ionicons name={namaIkon(d.ikon)} size={20} color={tint.fg} />
                        </View>
                        <Text style={styles.walletNama}>{d.nama}</Text>
                      </View>
                      <TextInput
                        style={styles.inputSaldo}
                        value={
                          (saldoMap[d.id] ?? '') === ''
                            ? ''
                            : formatRupiah(Number(saldoMap[d.id]))
                        }
                        onChangeText={(t) =>
                          setSaldoMap((prev) => ({ ...prev, [d.id]: hanyaDigit(t) }))
                        }
                        keyboardType="number-pad"
                        placeholder="Rp0"
                        placeholderTextColor={Colors.grayInactive}
                        accessibilityLabel={`Saldo ${d.nama}`}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {langkah === 3 && (
          <View style={styles.mainAtas}>
            <View style={styles.ilustrasiCard}>
              <IlustrasiBackTap />
            </View>

            <View style={styles.headingWrapTengah}>
              <Text style={styles.judulTengah}>Catat lebih cepat dengan ketuk punggung HP</Text>
              <Text style={styles.captionTengah}>Opsional · Khusus pengguna iPhone (Back Tap)</Text>
            </View>

            <View style={styles.langkahCard}>
              {[
                'Buka Pengaturan iPhone, lalu pilih Aksesibilitas > Sentuh.',
                'Gulir ke bawah dan ketuk Ketuk Bagian Belakang (Ketuk 2x).',
                'Pilih pintasan Catat Spendly biar langsung kebuka tiap diketuk.',
              ].map((teks, i) => (
                <View key={i} style={styles.langkahItem}>
                  <View style={styles.langkahNomor}>
                    <Text style={styles.langkahNomorTeks}>{i + 1}</Text>
                  </View>
                  <Text style={styles.langkahTeks}>{teks}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
        {langkah === 2 && (
          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total saldo awal</Text>
            <Text style={styles.totalNilai}>{formatRupiah(totalSaldo)}</Text>
          </View>
        )}

        {langkah === 3 && (
          <TouchableOpacity style={styles.tombolSekunder} onPress={lihatPanduan} activeOpacity={0.85}>
            <Text style={styles.tombolSekunderTeks}>Lihat panduan</Text>
          </TouchableOpacity>
        )}

        <TombolUtama
          label={langkah === TOTAL_LANGKAH ? 'Mulai pakai Spendly' : 'Lanjut'}
          onPress={lanjut}
        />

        {langkah === 3 && (
          <TouchableOpacity onPress={selesaikan} style={styles.lewati} activeOpacity={0.7}>
            <Text style={styles.lewatiTeks}>Lewati dulu</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  header: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
    alignItems: 'center',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.divider,
  },
  stepDotAktif: {
    width: 28,
    backgroundColor: Colors.lime,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingVertical: Spacing.md,
    flexGrow: 1,
  },
  mainTengah: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.xl,
  },
  mainAtas: {
    gap: Spacing.lg,
  },
  ilustrasiCard: {
    width: '100%',
    minHeight: 176,
    borderRadius: Radius.card,
    backgroundColor: Colors.surfaceCard,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.cardPad,
  },
  headingWrap: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headingWrapKiri: {
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  headingWrapTengah: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  judul: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  judulTengah: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  subjudul: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  captionTengah: {
    ...Typography.caption,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  inputCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    alignItems: 'center',
    gap: Spacing.md,
  },
  labelCaption: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  inputBudget: {
    width: '100%',
    textAlign: 'center',
    ...Typography.displayMoneyMobile,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  chipTanggal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
  },
  chipTeks: {
    ...Typography.caption,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  stepper: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  stepperTombol: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.divider,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  walletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.rowPad,
    gap: Spacing.md,
  },
  walletInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flexShrink: 1,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletNama: {
    ...Typography.labelLg,
    color: Colors.onSurface,
  },
  inputSaldo: {
    width: 144,
    textAlign: 'right',
    ...Typography.labelLg,
    color: Colors.onSurface,
    backgroundColor: Colors.surface,
    borderRadius: Radius.row,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginLeft: Spacing.rowPad,
  },
  langkahCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  langkahItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  langkahNomor: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langkahNomorTeks: {
    ...Typography.caption,
    color: Colors.onLime,
  },
  langkahTeks: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    flex: 1,
  },
  footer: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  totalCard: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.row,
    paddingHorizontal: Spacing.rowPad,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  totalNilai: {
    ...Typography.titleSection,
    color: Colors.onSurface,
  },
  tombolUtama: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
  },
  tombolNonaktif: {
    opacity: 0.5,
  },
  tombolUtamaTeks: {
    ...Typography.labelLg,
    color: Colors.onLime,
  },
  tombolSekunder: {
    width: '100%',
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
  lewati: {
    alignSelf: 'center',
    paddingVertical: Spacing.xs,
  },
  lewatiTeks: {
    ...Typography.caption,
    color: Colors.onSurface,
    textDecorationLine: 'underline',
  },
});
