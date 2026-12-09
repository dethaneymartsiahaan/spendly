import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { db } from '../db/database';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Meminta izin notifikasi dan menjadwalkan pengingat mingguan serta tagihan rutin
 */
export async function inisialisasiNotifikasi(): Promise<void> {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('spendly-default', {
        name: 'Pengingat Spendly',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    await jadwalkanRingkasanMingguan();
    await jadwalkanPengingatTagihan();
  } catch (error) {
    console.warn('Inisialisasi notifikasi dilewati:', error);
  }
}

/**
 * K-07: Pengingat Ringkasan Mingguan setiap hari Minggu pukul 20.00
 */
async function jadwalkanRingkasanMingguan(): Promise<void> {
  const terjadwal = await Notifications.getAllScheduledNotificationsAsync();
  const sudahAda = terjadwal.some((n) => n.identifier === 'ringkasan-mingguan');
  if (sudahAda) return;

  await Notifications.scheduleNotificationAsync({
    identifier: 'ringkasan-mingguan',
    content: {
      title: 'Ringkasan Minggu Ini Sudah Siap 📊',
      body: 'Cek total jajan minggu ini dan dengar laporan streak hematmu di Spendly!',
      data: { route: '/ringkasan-mingguan' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: 1, // 1 = Minggu
      hour: 20,
      minute: 0,
    },
  });
}

/**
 * F-14: Pengingat H-3 dan H-1 untuk setiap tagihan rutin aktif
 */
export async function jadwalkanPengingatTagihan(): Promise<void> {
  try {
    const terjadwal = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of terjadwal) {
      if (item.identifier.startsWith('tagihan-')) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }

    const daftarTagihan = db.getAllSync<{
      id: number;
      nama: string;
      nominal: number;
      tanggal_jatuh_tempo: number;
    }>('SELECT id, nama, nominal, tanggal_jatuh_tempo FROM tagihan WHERE aktif = 1');

    const now = new Date();
    for (const t of daftarTagihan) {
      for (const selisihHari of [3, 1]) {
        let targetBulan = now.getMonth();
        let targetTahun = now.getFullYear();
        let targetTanggal = t.tanggal_jatuh_tempo - selisihHari;

        if (targetTanggal < 1) {
          targetTanggal = 1;
        }

        const waktuKirim = new Date(targetTahun, targetBulan, targetTanggal, 9, 0, 0);
        if (waktuKirim <= now) {
          waktuKirim.setMonth(waktuKirim.getMonth() + 1);
        }

        await Notifications.scheduleNotificationAsync({
          identifier: `tagihan-${t.id}-h${selisihHari}`,
          content: {
            title: `Pengingat Tagihan (H-${selisihHari}) ⏰`,
            body: `${t.nama} sebesar Rp${t.nominal.toLocaleString('id-ID')} jatuh tempo tanggal ${t.tanggal_jatuh_tempo}.`,
            data: { route: '/(tabs)/rencana' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: waktuKirim,
          },
        });
      }
    }
  } catch (error) {
    console.warn('Gagal menjadwalkan notifikasi tagihan:', error);
  }
}