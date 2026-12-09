import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';

export type NamaIkon = ComponentProps<typeof Ionicons>['name'];

/**
 * Pemetaan nama ikon kategori/dompet (yang dipakai di seed DB, gaya lucide)
 * ke glyph Ionicons yang tersedia di Expo Go.
 */
const PETA_IKON: Record<string, NamaIkon> = {
  // Kategori pengeluaran
  utensils: 'restaurant',
  bike: 'bicycle',
  wifi: 'wifi',
  shirt: 'shirt',
  home: 'home',
  coffee: 'cafe',
  'gamepad-2': 'game-controller',
  'heart-pulse': 'heart',
  'book-open': 'book',
  ellipsis: 'ellipsis-horizontal',
  // Kategori pemasukan
  banknote: 'cash',
  'graduation-cap': 'school',
  briefcase: 'briefcase',
  gift: 'gift',
  'plus-circle': 'add-circle',
  // Dompet
  wallet: 'wallet',
  landmark: 'business',
  'credit-card': 'card',
};

/** Kembalikan nama ikon Ionicons; fallback ke tag generik. */
export function namaIkon(ikon: string | null | undefined): NamaIkon {
  if (!ikon) return 'pricetag';
  return PETA_IKON[ikon] ?? 'pricetag';
}
