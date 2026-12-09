import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Circle, Rect, Svg } from 'react-native-svg';
import { Colors, Radius, Spacing, Typography } from '../constants/theme';

const MILESTONE = [3, 7, 14, 30] as const;
const IKON: Record<number, keyof typeof Ionicons.glyphMap> = {
  3: 'flame',
  7: 'ribbon',
  14: 'medal',
  30: 'trophy',
};

export default function BadgeUnlockScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ hari?: string }>();
  const angka = Number(params.hari);
  const hari = (MILESTONE as readonly number[]).includes(angka) ? angka : 7;
  const ikon = IKON[hari] ?? 'flame';

  function tutup() {
    if (router.canGoBack()) router.back();
    else router.replace('/laporan');
  }

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, Spacing.lg),
          paddingBottom: Math.max(insets.bottom, Spacing.lg),
        },
      ]}
    >
      <View style={styles.card}>
        <View style={styles.gambarWrap}>
          <Svg width="100%" height={140} viewBox="0 0 260 140" style={styles.confetti}>
            <Circle cx={42} cy={34} r={6} fill={Colors.lime} />
            <Circle cx={218} cy={38} r={5} fill={Colors.charcoal} />
            <Rect
              x={64}
              y={18}
              width={14}
              height={6}
              rx={3}
              fill={Colors.charcoal}
              transform="rotate(-25 64 18)"
            />
            <Rect
              x={184}
              y={20}
              width={14}
              height={6}
              rx={3}
              fill={Colors.lime}
              transform="rotate(20 184 20)"
            />
            <Circle cx={32} cy={96} r={5} fill={Colors.charcoal} />
            <Circle cx={226} cy={94} r={7} fill={Colors.lime} />
            <Rect
              x={52}
              y={112}
              width={12}
              height={5}
              rx={2.5}
              fill={Colors.lime}
              transform="rotate(30 52 112)"
            />
            <Rect
              x={192}
              y={110}
              width={12}
              height={5}
              rx={2.5}
              fill={Colors.charcoal}
              transform="rotate(-20 192 110)"
            />
          </Svg>
          <View style={styles.badgeRing}>
            <View style={styles.badgeIkon}>
              <Ionicons name={ikon} size={44} color={Colors.onLime} />
            </View>
          </View>
        </View>

        <View style={styles.teksWrap}>
          <Text style={styles.judul}>{hari} hari hemat!</Text>
          <Text style={styles.deskripsi}>
            Pengeluaranmu di bawah jatah {hari} hari berturut-turut
          </Text>
        </View>

        <TouchableOpacity style={styles.tombol} onPress={tutup} activeOpacity={0.85}>
          <Text style={styles.tombolTeks}>Mantap!</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.charcoal,
    paddingHorizontal: Spacing.screenX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: Colors.surfaceCard,
    borderRadius: Radius.card,
    padding: Spacing.cardPad,
    alignItems: 'center',
    gap: Spacing.lg,
  },
  gambarWrap: {
    width: '100%',
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confetti: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  badgeRing: {
    width: 96,
    height: 96,
    borderRadius: Radius.full,
    backgroundColor: Colors.limeTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeIkon: {
    width: 76,
    height: 76,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teksWrap: { alignItems: 'center', gap: Spacing.sm },
  judul: {
    ...Typography.titleScreen,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  deskripsi: {
    ...Typography.bodyMd,
    color: Colors.graySecondary,
    textAlign: 'center',
  },
  tombol: {
    alignSelf: 'stretch',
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
