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
import { Circle, G, Svg } from 'react-native-svg';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import {
  NAMA_BULAN,
  bulanStr,
  formatBulanTahun,
  geserBulan,
  parseDateStr,
  rentangBulan,
  toDateStr,
  todayStr,
} from '../../lib/hitung/tanggal';
import { formatRupiah, formatRupiahKeluar } from '../../lib/format';
import { getLaporanBulan, type StatusHari } from '../../db/queries';

const PALET = [Colors.lime, Colors.darkLime, Colors.charcoal, Colors.grayInactive];
const HARI_INISIAL = ['M', 'S', 'S', 'R', 'K', 'J', 'S'];
const MILESTONE = [3, 7, 14, 30] as const;
const IKON_MILESTONE: Record<number, keyof typeof Ionicons.glyphMap> = {
  3: 'flame',
  7: 'ribbon',
  14: 'medal',
  30: 'trophy',
};

function rute(path: string): Href {
  return path as unknown as Href;
}

function pilihanDefault(bulan: string): string {
  if (bulan === bulanStr()) return todayStr();
  return toDateStr(rentangBulan(bulan).selesai);
}

export default function LaporanScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [versi, setVersi] = useState(0);
  const [bulan, setBulan] = useState(() => bulanStr());
  const [terpilih, setTerpilih] = useState(() => pilihanDefault(bulanStr()));

  useFocusEffect(
    useCallback(() => {
      setVersi((v) => v + 1);
    }, [])
  );

  const laporan = useMemo(() => getLaporanBulan(bulan), [bulan, versi]);

  const top = laporan.kategori[0] ?? null;
  const persenTop = top ? Math.round(top.persen) : 0;

  const maxMinggu = Math.max(
    laporan.batasMingguan,
    ...laporan.mingguan.map((m) => m.total),
    1
  );
  const tinggiChart = 92;
  const posisiBatas = Math.min(
    tinggiChart,
    (laporan.batasMingguan / maxMinggu) * tinggiChart
  );

  const hariTerpilih =
    laporan.heatmap.find((h) => h.tanggal === terpilih) ?? laporan.heatmap[0] ?? null;

  function gantiBulan(delta: number) {
    const berikut = geserBulan(bulan, delta);
    if (berikut > bulanStr()) return;
    setBulan(berikut);
    setTerpilih(pilihanDefault(berikut));
  }

  function bukaBadge(milestone: number) {
    if (laporan.streakTerbaik >= milestone) {
      router.push(rute(`/badge-unlock?hari=${milestone}`));
    } else {
      const kurang = milestone - laporan.streakTerbaik;
      Alert.alert(
        'Lencana terkunci',
        `Konsisten hemat ${milestone} hari berturut-turut untuk membuka lencana ini. Kurang ${kurang} hari lagi!`
      );
    }
  }

  const circumference = 2 * Math.PI * 38;
  const segmenDonut = laporan.kategori.map((k, index) => {
    const panjang = (k.persen / 100) * circumference;
    const sebelum = laporan.kategori
      .slice(0, index)
      .reduce((total, item) => total + (item.persen / 100) * circumference, 0);
    return { kategori: k, index, panjang, offset: -sebelum };
  });

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.md) }]}>
        <Text style={styles.headerJudul}>Laporan</Text>
        <View style={styles.bulanNav}>
          <TouchableOpacity
            style={styles.bulanTombol}
            onPress={() => gantiBulan(-1)}
            accessibilityLabel="Bulan sebelumnya"
          >
            <Ionicons name="chevron-back" size={18} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.bulanTeks}>{formatBulanTahun(bulan)}</Text>
          <TouchableOpacity
            style={[styles.bulanTombol, bulan >= bulanStr() && styles.bulanTombolNonaktif]}
            onPress={() => gantiBulan(1)}
            disabled={bulan >= bulanStr()}
            accessibilityLabel="Bulan berikutnya"
          >
            <Ionicons name="chevron-forward" size={18} color={Colors.onSurface} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Spacing.navClear }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total keluar</Text>
            <Text style={styles.statNilai}>{formatRupiah(laporan.totalKeluar)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Rata-rata/hari</Text>
            <Text style={styles.statNilai}>{formatRupiah(laporan.rataHari)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>vs bulan lalu</Text>
            {laporan.perubahan === null ? (
              <Text style={styles.statNilaiNetral}>—</Text>
            ) : (
              <View style={styles.perubahanRow}>
                <Ionicons
                  name={laporan.perubahan > 0 ? 'arrow-up' : 'arrow-down'}
                  size={15}
                  color={laporan.perubahan > 0 ? Colors.danger : Colors.darkLime}
                />
                <Text
                  style={[
                    styles.statNilai,
                    { color: laporan.perubahan > 0 ? Colors.danger : Colors.darkLime },
                  ]}
                >
                  {Math.abs(Math.round(laporan.perubahan))}%
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardJudul}>Pengeluaran per kategori</Text>
          <View style={styles.kategoriWrap}>
            <View style={styles.donutWrap}>
              <Svg width={128} height={128} viewBox="0 0 100 100">
                <Circle
                  cx={50}
                  cy={50}
                  r={38}
                  fill="none"
                  stroke={Colors.divider}
                  strokeWidth={14}
                />
                <G rotation={-90} origin="50, 50">
                  {segmenDonut.map(({ kategori, index, panjang, offset }) => {
                    if (panjang <= 0) return null;
                    return (
                      <Circle
                        key={`${kategori.id}-${index}`}
                        cx={50}
                        cy={50}
                        r={38}
                        fill="none"
                        stroke={PALET[index % PALET.length]}
                        strokeWidth={14}
                        strokeDasharray={[panjang, circumference]}
                        strokeDashoffset={offset}
                      />
                    );
                  })}
                </G>
              </Svg>
              <View style={styles.donutTengah}>
                <Text style={styles.donutLabel}>Terbesar</Text>
                <Text style={styles.donutPersen}>
                  {laporan.totalKeluar > 0 ? `${persenTop}%` : '—'}
                </Text>
              </View>
            </View>

            <View style={styles.legend}>
              {laporan.kategori.length === 0 ? (
                <Text style={styles.legendKosong}>
                  Belum ada pengeluaran bulan ini.
                </Text>
              ) : (
                laporan.kategori.map((k, index) => (
                  <View key={`${k.id}-${index}`} style={styles.legendRow}>
                    <View style={styles.legendKiri}>
                      <View
                        style={[
                          styles.legendDot,
                          { backgroundColor: PALET[index % PALET.length] },
                        ]}
                      />
                      <Text style={styles.legendNama} numberOfLines={1}>
                        {k.nama}
                      </Text>
                    </View>
                    <Text style={styles.legendNilai}>
                      {formatRupiah(k.total)} · {Math.round(k.persen)}%
                    </Text>
                  </View>
                ))
              )}
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardJudulRow}>
            <Text style={styles.cardJudul}>Tren mingguan</Text>
            <Text style={styles.cardSub}>
              Batas jatah {formatRupiah(laporan.batasMingguan)}/mgg
            </Text>
          </View>

          <View style={styles.chart}>
            {laporan.batasMingguan > 0 && (
              <View style={[styles.batasLine, { bottom: posisiBatas }]}>
                <View style={styles.batasLabel}>
                  <Text style={styles.batasLabelTeks}>Batas jatah</Text>
                </View>
              </View>
            )}
            {laporan.mingguan.map((m) => {
              const tinggi =
                m.total > 0 ? Math.max(8, (m.total / maxMinggu) * tinggiChart) : 6;
              return (
                <View key={m.label} style={styles.kolomMinggu}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: tinggi,
                        backgroundColor: m.aktif
                          ? Colors.lime
                          : m.total > 0
                            ? Colors.divider
                            : Colors.surface,
                      },
                    ]}
                  />
                </View>
              );
            })}
          </View>
          <View style={styles.mingguLabelRow}>
            {laporan.mingguan.map((m) => (
              <Text
                key={m.label}
                style={[styles.mingguLabel, m.aktif && styles.mingguLabelAktif]}
              >
                {m.label}
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardJudulRow}>
            <Text style={styles.cardJudul}>Kalender pengeluaran</Text>
            <View style={styles.skalaRow}>
              <Text style={styles.skalaTeks}>Hemat</Text>
              <View style={[styles.skalaKotak, { backgroundColor: Colors.surface }]} />
              <View style={[styles.skalaKotak, { backgroundColor: Colors.lime }]} />
              <View style={[styles.skalaKotak, { backgroundColor: Colors.warning }]} />
              <View style={[styles.skalaKotak, { backgroundColor: Colors.danger }]} />
              <Text style={styles.skalaTeks}>Boros</Text>
            </View>
          </View>

          {hariTerpilih && (
            <View style={styles.tooltipWrap}>
              <View style={styles.tooltip}>
                <Text style={styles.tooltipTeks}>
                  {parseDateStr(hariTerpilih.tanggal).getDate()}{' '}
                  {NAMA_BULAN[parseDateStr(hariTerpilih.tanggal).getMonth()].slice(0, 3)} ·{' '}
                  {formatRupiah(hariTerpilih.total)}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.grid}>
            {HARI_INISIAL.map((h, i) => (
              <View key={`head-${i}`} style={styles.gridHeadCell}>
                <Text style={styles.gridHeadTeks}>{h}</Text>
              </View>
            ))}
            {Array.from({ length: laporan.offsetAwal }).map((_, i) => (
              <View key={`offset-${i}`} style={styles.gridCell} />
            ))}
            {laporan.heatmap.map((hari) => (
              <View key={hari.tanggal} style={styles.gridCell}>
                <TouchableOpacity
                  style={[
                    styles.hariKotak,
                    { backgroundColor: warnaHari(hari.status, hari.tanggal) },
                    hari.tanggal === terpilih && styles.hariTerpilih,
                  ]}
                  onPress={() => setTerpilih(hari.tanggal)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.hariTeks, { color: teksHari(hari.status, hari.tanggal) }]}>
                    {hari.hari}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.sesalHeader}>
            <View style={styles.sesalJudulRow}>
              <View style={styles.sesalIkon}>
                <Ionicons name="sad-outline" size={18} color={Colors.warningText} />
              </View>
              <Text style={styles.cardJudul}>Pengeluaran yang kamu sesali</Text>
            </View>
            <Text style={styles.sesalTotal}>{formatRupiah(laporan.sesalTotal)}</Text>
          </View>

          {laporan.sesalList.length === 0 ? (
            <Text style={styles.sesalKosong}>
              Belum ada pengeluaran yang kamu tandai sesal. Pertahankan!
            </Text>
          ) : (
            laporan.sesalList.map((s, index) => (
              <View
                key={`${s.label}-${index}`}
                style={[styles.sesalRow, index > 0 && styles.sesalRowBatas]}
              >
                <Text style={styles.sesalLabel} numberOfLines={1}>
                  {s.label}
                </Text>
                <Text style={styles.sesalNilai}>{formatRupiahKeluar(s.total)}</Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardJudulRow}>
            <Text style={styles.cardJudul}>Streak terbaik</Text>
            <Text style={styles.streakNilai}>{laporan.streakTerbaik} hari</Text>
          </View>
          <View style={styles.badgeGrid}>
            {MILESTONE.map((m) => {
              const terbuka = laporan.streakTerbaik >= m;
              return (
                <TouchableOpacity
                  key={m}
                  style={[styles.badge, terbuka && styles.badgeTerbuka]}
                  onPress={() => bukaBadge(m)}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name={IKON_MILESTONE[m]}
                    size={22}
                    color={terbuka ? Colors.onLime : Colors.grayInactive}
                  />
                  <Text style={[styles.badgeTeks, terbuka && styles.badgeTeksTerbuka]}>
                    {m} hari
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function warnaHari(status: StatusHari, tanggal: string): string {
  if (tanggal > todayStr()) return Colors.surface;
  switch (status) {
    case 'lewat':
      return Colors.danger;
    case 'hampir':
      return Colors.warning;
    case 'hemat':
      return Colors.lime;
    default:
      return Colors.surface;
  }
}

function teksHari(status: StatusHari, tanggal: string): string {
  if (tanggal > todayStr()) return Colors.grayInactive;
  switch (status) {
    case 'lewat':
      return Colors.onDanger;
    case 'hampir':
      return Colors.onWarning;
    case 'hemat':
      return Colors.onLime;
    default:
      return Colors.graySecondary;
  }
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
  headerJudul: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
  },
  bulanNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.full,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  bulanTombol: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulanTombolNonaktif: { opacity: 0.3 },
  bulanTeks: {
    ...Typography.caption,
    color: Colors.onSurface,
    paddingHorizontal: 4,
  },
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.screenX,
    paddingTop: Spacing.xs,
    gap: Spacing.lg,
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
  statNilaiNetral: {
    ...Typography.labelLg,
    color: Colors.grayInactive,
  },
  perubahanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  card: {
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    gap: Spacing.md,
  },
  cardJudul: {
    ...Typography.titleSection,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  cardJudulRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardSub: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  kategoriWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  donutWrap: {
    width: 128,
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutTengah: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutLabel: {
    ...Typography.labelXs,
    color: Colors.graySecondary,
  },
  donutPersen: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
  legend: {
    flex: 1,
    gap: Spacing.sm,
    minWidth: 0,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  legendKiri: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
    minWidth: 0,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: Radius.full,
  },
  legendNama: {
    ...Typography.caption,
    color: Colors.onSurface,
    flexShrink: 1,
  },
  legendNilai: {
    ...Typography.caption,
    color: Colors.graySecondary,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  legendKosong: {
    ...Typography.bodyMd,
    color: Colors.graySecondary,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.md,
    height: 92,
    position: 'relative',
  },
  batasLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 0,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.grayInactive,
  },
  batasLabel: {
    position: 'absolute',
    right: 0,
    top: -18,
    backgroundColor: Colors.surfaceCard,
    paddingHorizontal: 4,
  },
  batasLabelTeks: {
    ...Typography.labelXs,
    color: Colors.graySecondary,
  },
  kolomMinggu: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: 34,
    borderTopLeftRadius: Radius.row,
    borderTopRightRadius: Radius.row,
  },
  mingguLabelRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  mingguLabel: {
    flex: 1,
    ...Typography.caption,
    color: Colors.graySecondary,
    textAlign: 'center',
  },
  mingguLabelAktif: {
    color: Colors.onSurface,
    fontWeight: '600',
  },
  skalaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  skalaTeks: {
    ...Typography.labelXs,
    color: Colors.graySecondary,
  },
  skalaKotak: {
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  tooltipWrap: {
    alignItems: 'flex-end',
  },
  tooltip: {
    backgroundColor: Colors.charcoal,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  tooltipTeks: {
    ...Typography.caption,
    color: Colors.onCharcoal,
    fontVariant: ['tabular-nums'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridHeadCell: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 4,
  },
  gridHeadTeks: {
    ...Typography.labelXs,
    color: Colors.graySecondary,
  },
  gridCell: {
    width: '14.2857%',
    aspectRatio: 1,
    padding: 2,
  },
  hariKotak: {
    flex: 1,
    borderRadius: Radius.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hariTerpilih: {
    borderWidth: 2,
    borderColor: Colors.charcoal,
  },
  hariTeks: {
    ...Typography.caption,
    fontVariant: ['tabular-nums'],
  },
  sesalHeader: { gap: Spacing.xs },
  sesalJudulRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sesalIkon: {
    width: 32,
    height: 32,
    borderRadius: Radius.iconBox,
    backgroundColor: Colors.warningTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sesalTotal: {
    ...Typography.titleScreen,
    color: Colors.warningText,
    fontVariant: ['tabular-nums'],
  },
  sesalKosong: {
    ...Typography.bodyMd,
    color: Colors.graySecondary,
  },
  sesalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingVertical: 10,
  },
  sesalRowBatas: {
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  sesalLabel: {
    ...Typography.bodyMd,
    color: Colors.onSurface,
    flex: 1,
  },
  sesalNilai: {
    ...Typography.labelLg,
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
  streakNilai: {
    ...Typography.titleScreen,
    color: Colors.darkLime,
    fontVariant: ['tabular-nums'],
  },
  badgeGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  badge: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: Radius.row,
    backgroundColor: Colors.surfaceCard,
    borderWidth: 1,
    borderColor: Colors.divider,
  },
  badgeTerbuka: {
    backgroundColor: Colors.lime,
    borderColor: Colors.lime,
  },
  badgeTeks: {
    ...Typography.caption,
    color: Colors.graySecondary,
  },
  badgeTeksTerbuka: {
    color: Colors.onLime,
  },
});
