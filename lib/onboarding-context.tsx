import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { initDatabase } from '../db/database';
import { getPengaturan, setPengaturan } from '../db/queries';

interface OnboardingContextValue {
  /** true selama database & status onboarding belum siap dibaca. */
  loading: boolean;
  /** true jika `sudah_onboarding === '1'`. */
  selesai: boolean;
  /** Tandai onboarding selesai dan picu navigasi ke beranda. */
  tandaiSelesai: () => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function siapkanAwal(): boolean {
  try {
    initDatabase();
    return getPengaturan('sudah_onboarding') === '1';
  } catch (error) {
    console.error('Gagal inisialisasi database:', error);
    return false;
  }
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [selesai, setSelesai] = useState(siapkanAwal);
  const loading = false;

  const tandaiSelesai = useCallback(() => {
    setPengaturan('sudah_onboarding', '1');
    setSelesai(true);
  }, []);

  const value = useMemo(
    () => ({ loading, selesai, tandaiSelesai }),
    [loading, selesai, tandaiSelesai]
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding harus dipakai di dalam OnboardingProvider');
  }
  return ctx;
}
