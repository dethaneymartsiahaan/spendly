import {
  HasilParseStruk,
  bersihkanNominal,
  ekstrakNominalUmum,
  ekstrakWaktuUmum,
} from './umum';

export function deteksiSeaBank(teks: string): boolean {
  return /seabank/i.test(teks);
}

export function parseStrukSeaBank(teks: string): HasilParseStruk {
  const barisList = teks
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  // 1. Cari Nominal (SeaBank sering menampilkan "-Rp15.000" atau "Total Pembayaran Rp15.000")
  let nominal: number | null = null;
  for (let i = 0; i < barisList.length; i++) {
    const baris = barisList[i];
    if (/^-?\s*Rp\.?\s*[\d.,]+$/i.test(baris)) {
      nominal = bersihkanNominal(baris);
      if (nominal) break;
    }
    if (/total\s*(pembayaran|transaksi)|nominal/i.test(baris)) {
      const m = baris.match(/Rp\.?\s*([\d.,]+)/i);
      if (m) {
        nominal = bersihkanNominal(m[1]);
        if (nominal) break;
      }
      if (i + 1 < barisList.length) {
        const mBawah = barisList[i + 1].match(/Rp\.?\s*([\d.,]+)/i);
        if (mBawah) {
          nominal = bersihkanNominal(mBawah[1]);
          if (nominal) break;
        }
      }
    }
  }

  if (!nominal) {
    nominal = ekstrakNominalUmum(teks);
  }

  // 2. Cari Merchant / Penerima
  let merchant = '';
  const labelMerchant = /^(nama\s*merchant|merchant|penerima|tujuan|bayar\s*ke)\s*:?\s*(.*)$/i;
  for (let i = 0; i < barisList.length; i++) {
    const match = barisList[i].match(labelMerchant);
    if (match) {
      if (match[2] && match[2].trim().length > 1) {
        merchant = match[2].trim();
        break;
      } else if (i + 1 < barisList.length) {
        merchant = barisList[i + 1].trim();
        break;
      }
    }
  }

  // Fallback merchant SeaBank: baris tepat setelah "Pembayaran QRIS" atau "Transfer ke"
  if (!merchant) {
    for (let i = 0; i < barisList.length - 1; i++) {
      if (/pembayaran\s*qris|transfer\s*ke/i.test(barisList[i])) {
        const kandidat = barisList[i + 1];
        if (!/^Rp/i.test(kandidat) && kandidat.length > 2) {
          merchant = kandidat;
          break;
        }
      }
    }
  }

  const waktu = ekstrakWaktuUmum(teks);

  return {
    bank: 'SeaBank',
    nominal,
    merchant: merchant || 'Merchant QRIS SeaBank',
    waktu,
    berhasil: nominal !== null && nominal > 0,
    teksMentah: teks,
  };
}