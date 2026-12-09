import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Token desain Spendly — diturunkan dari
 * `_referensi/stitch/spendly_design_system.md`.
 *
 * Palet kontras tinggi mode terang. Lime (#A3E635) HANYA dipakai untuk isian
 * (tombol, chip, badge, progress bar) dengan teks Charcoal di atasnya, atau
 * untuk teks/angka di atas permukaan Charcoal. Jangan pernah memakai lime
 * sebagai teks di atas putih/abu terang, dan jangan menaruh teks putih di atas lime.
 */
export const Colors = {
  surface: '#F3F4F6',
  onSurface: '#1F2937',
  surfaceCard: '#FFFFFF',
  onSurfaceCard: '#1F2937',
  charcoal: '#1F2937',
  onCharcoal: '#FFFFFF',
  graySecondary: '#6B7280',
  grayInactive: '#9CA3AF',
  divider: '#E5E7EB',
  lime: '#A3E635',
  onLime: '#1F2937',
  darkLime: '#3F6212',
  onDarkLime: '#FFFFFF',
  warning: '#F59E0B',
  onWarning: '#1F2937',
  warningText: '#B45309',
  danger: '#DC2626',
  onDanger: '#FFFFFF',
  limeTint: '#ECF4D9',
  warningTint: '#FFEEDE',
  dangerTint: '#FFEDEA',
  neutralTint: '#EAF1FF',
} as const;

export type ColorToken = keyof typeof Colors;

/**
 * Tema semantik untuk kartu hero jatah harian.
 * Mode normal memakai Lime, Mode Akhir Bulan menggeser aksen ke Warning Orange.
 */
export interface ThemePalette {
  mode: 'normal' | 'akhirBulan';
  heroCard: string;
  onHeroCard: string;
  heroMuted: string;
  heroAccent: string;
  statusFill: string;
  statusText: string;
  progressFill: string;
  progressTrack: string;
  bannerFill: string;
  bannerText: string;
}

export const ThemeNormal: ThemePalette = {
  mode: 'normal',
  heroCard: Colors.charcoal,
  onHeroCard: Colors.onCharcoal,
  heroMuted: Colors.grayInactive,
  heroAccent: Colors.lime,
  statusFill: Colors.lime,
  statusText: Colors.onLime,
  progressFill: Colors.lime,
  progressTrack: 'rgba(107, 114, 128, 0.3)',
  bannerFill: Colors.warning,
  bannerText: Colors.onWarning,
};

export const ThemeAkhirBulan: ThemePalette = {
  mode: 'akhirBulan',
  heroCard: Colors.charcoal,
  onHeroCard: Colors.onCharcoal,
  heroMuted: Colors.grayInactive,
  heroAccent: Colors.warning,
  statusFill: Colors.warning,
  statusText: Colors.onWarning,
  progressFill: Colors.warning,
  progressTrack: 'rgba(107, 114, 128, 0.3)',
  bannerFill: Colors.warning,
  bannerText: Colors.onWarning,
};

export function getTheme(modeAkhirBulan: boolean): ThemePalette {
  return modeAkhirBulan ? ThemeAkhirBulan : ThemeNormal;
}

/** Jarak mengikuti skala spacing pada design system. */
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  rowPad: 14,
  cardPad: 20,
  screenX: 20,
  screenY: 16,
  navClear: 104,
} as const;

/** Radius sudut yang ramah dan membulat. */
export const Radius = {
  iconBox: 12,
  row: 14,
  card: 20,
  full: 9999,
} as const;

type FontWeight = TextStyle['fontWeight'];

interface TypeToken {
  fontSize: number;
  lineHeight: number;
  fontWeight: FontWeight;
  letterSpacing: number;
}

/**
 * Token tipografi. Design system memakai "Plus Jakarta Sans"; agar tetap
 * kompatibel dengan Expo Go tanpa menambah aset font, kita memakai font sistem
 * dengan bobot & jarak huruf yang sama.
 */
export const Typography: Record<
  | 'displayMoney'
  | 'displayMoneyMobile'
  | 'titleScreen'
  | 'titleSection'
  | 'labelLg'
  | 'bodyMd'
  | 'caption'
  | 'labelXs',
  TypeToken
> = {
  displayMoney: { fontSize: 40, lineHeight: 46, fontWeight: '800', letterSpacing: -1 },
  displayMoneyMobile: { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.75 },
  titleScreen: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.4 },
  titleSection: { fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: -0.1 },
  labelLg: { fontSize: 14, lineHeight: 20, fontWeight: '600', letterSpacing: 0 },
  bodyMd: { fontSize: 14, lineHeight: 20, fontWeight: '400', letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0 },
  labelXs: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0 },
};

export const FontFamily = {
  display: undefined,
  title: undefined,
  label: undefined,
  body: undefined,
  caption: undefined,
} as const;

/** Bayangan halus hanya untuk chrome mengambang (tab bar & FAB). */
export const Shadows: Record<'tabBar' | 'fab', ViewStyle> = {
  tabBar: {
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  fab: {
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
};

/** Warna progres budget kategori: aman, hampir habis, lewat. */
export function warnaProgres(persen: number): string {
  if (persen > 100) return Colors.danger;
  if (persen >= 80) return Colors.warning;
  return Colors.lime;
}

/** Tint ikon per jenis dompet. */
export function tintDompet(jenis: string): { bg: string; fg: string } {
  switch (jenis) {
    case 'bank':
      return { bg: Colors.neutralTint, fg: Colors.charcoal };
    case 'ewallet':
      return { bg: Colors.warningTint, fg: Colors.warningText };
    default:
      return { bg: Colors.limeTint, fg: Colors.darkLime };
  }
}

/** Palet tint bergilir untuk ikon kategori pada daftar transaksi. */
export const TintKategori: { bg: string; fg: string }[] = [
  { bg: Colors.limeTint, fg: Colors.darkLime },
  { bg: Colors.warningTint, fg: Colors.warningText },
  { bg: Colors.neutralTint, fg: Colors.charcoal },
  { bg: Colors.dangerTint, fg: Colors.danger },
];

export function tintKategori(seed: number | null | undefined): { bg: string; fg: string } {
  const i = Math.abs(seed ?? 0) % TintKategori.length;
  return TintKategori[i];
}

/** Pilih warna teks/ikon yang kontras di atas sebuah warna heksadesimal. */
export function kontrasTeks(hex: string | null | undefined): string {
  if (!hex) return Colors.onSurface;
  const bersih = hex.replace('#', '');
  if (bersih.length !== 6) return Colors.onSurface;
  const r = Number.parseInt(bersih.slice(0, 2), 16) || 0;
  const g = Number.parseInt(bersih.slice(2, 4), 16) || 0;
  const b = Number.parseInt(bersih.slice(4, 6), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? Colors.charcoal : Colors.onCharcoal;
}
