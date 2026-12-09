import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Colors, Radius, Shadows, Typography } from '../../constants/theme';
import type { NamaIkon } from '../../lib/ikon';

function IkonTab({ aktif, terisi, garis }: { aktif: boolean; terisi: NamaIkon; garis: NamaIkon }) {
  return (
    <View style={[styles.iconPill, aktif && styles.iconPillAktif]}>
      <Ionicons
        name={aktif ? terisi : garis}
        size={20}
        color={aktif ? Colors.charcoal : Colors.grayInactive}
      />
    </View>
  );
}

export default function TabLayout() {
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.charcoal,
        tabBarInactiveTintColor: Colors.graySecondary,
        tabBarLabelStyle: styles.label,
        tabBarStyle: styles.tabBar,
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Beranda',
          tabBarIcon: ({ focused }) => (
            <IkonTab aktif={focused} terisi="home" garis="home-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="riwayat"
        options={{
          title: 'Riwayat',
          tabBarIcon: ({ focused }) => (
            <IkonTab aktif={focused} terisi="receipt" garis="receipt-outline" />
          ),
        }}
      />

      <Tabs.Screen
        name="tambah-placeholder"
        options={{
          title: '',
          tabBarButton: () => (
            <View style={styles.fabSlot}>
              <TouchableOpacity
                style={styles.fab}
                onPress={() => router.push('/konfirmasi')}
                activeOpacity={0.85}
                accessibilityLabel="Catat transaksi"
              >
                <Ionicons name="add" size={30} color={Colors.onLime} />
              </TouchableOpacity>
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="laporan"
        options={{
          title: 'Laporan',
          tabBarIcon: ({ focused }) => (
            <IkonTab aktif={focused} terisi="pie-chart" garis="pie-chart-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="rencana"
        options={{
          title: 'Rencana',
          tabBarIcon: ({ focused }) => (
            <IkonTab aktif={focused} terisi="wallet" garis="wallet-outline" />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    height: 72,
    paddingTop: 8,
    paddingBottom: 8,
    backgroundColor: Colors.surfaceCard,
    borderTopColor: Colors.divider,
    borderTopWidth: 1,
    ...Shadows.tabBar,
  },
  tabItem: {
    paddingTop: 2,
  },
  label: {
    fontSize: Typography.labelXs.fontSize,
    lineHeight: Typography.labelXs.lineHeight,
    fontWeight: Typography.labelXs.fontWeight,
    letterSpacing: 0,
    marginTop: 2,
  },
  iconPill: {
    minWidth: 40,
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillAktif: {
    backgroundColor: Colors.lime,
  },
  fabSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
    borderWidth: 4,
    borderColor: Colors.surface,
    ...Shadows.fab,
  },
});
