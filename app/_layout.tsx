import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Colors } from '../constants/theme';
import { OnboardingProvider, useOnboarding } from '../lib/onboarding-context';
import { inisialisasiNotifikasi } from '../lib/notifikasi';

function MemuatLayar() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={Colors.darkLime} />
    </View>
  );
}

function RootNavigator() {
  const { loading, selesai } = useOnboarding();

  useEffect(() => {
    if (!loading) {
      inisialisasiNotifikasi();
    }
  }, [loading]);

  if (loading) return <MemuatLayar />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!selesai} redirectTo="/">
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
      </Stack.Protected>

      <Stack.Protected guard={selesai} redirectTo="/onboarding">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="konfirmasi" options={{ presentation: 'modal' }} />
        <Stack.Screen name="kiriman-datang" options={{ presentation: 'modal' }} />
        <Stack.Screen name="dompet" />
        <Stack.Screen name="tambah-dompet" options={{ presentation: 'modal' }} />
        <Stack.Screen name="simulasi-beli" options={{ presentation: 'modal' }} />
        <Stack.Screen name="patungan" />
        <Stack.Screen name="patungan-baru" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ringkasan-mingguan" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="badge-unlock"
          options={{ presentation: 'transparentModal', animation: 'fade' }}
        />
        <Stack.Screen name="pengaturan" />
        <Stack.Screen name="panduan-backtap" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <OnboardingProvider>
        <RootNavigator />
      </OnboardingProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
});