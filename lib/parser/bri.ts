import {
  HasilParseStruk,
  bersihkanNominal,
  ekstrakNominalUmum,
  ekstrakWaktuUmum,
} from './umum';

export function deteksiBRI(teks: string): boolean {
  return /\b(brimo|bri|bank\s*rakyat\s*indonesia)\b/i.test(teks);
}

export function parseStrukBRI(teks: string): HasilParseStruk {
  const barisList = teks
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  // 1. Cari Nominal (BRImo biasanya memakai label "Nominal", "Total Bayar", atau "Total")
  let nominal: number | null = null;
  for (let i = 0; i < barisList.length; i++) {
    const baris = barisList[i];
    if (/^(nominal|total\s*bayar|total\s*transaksi|total)\b/i.test(baris)) {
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

  // 2. Cari Merchant / Tujuan (BRImo QRIS memakai label "Merchant" atau "Nama Merchant" atau "Tujuan")
  let merchant = '';
  const labelMerchant = /^(nama\s*merchant|merchant|tujuan|penerima)\s*:?\s*(.*)$/i;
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

  const waktu = ekstrakWaktuUmum(teks);

  return {
    bank: 'BRI',
    nominal,
    merchant: merchant || 'Merchant QRIS BRImo',
    waktu,
    berhasil: nominal !== null && nominal > 0,
    teksMentah: teks,
  };
}