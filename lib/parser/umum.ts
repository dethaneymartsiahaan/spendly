export interface HasilParseStruk {
  bank: 'SeaBank' | 'BRI' | 'Tidak Dikenali';
  nominal: number | null;
  merchant: string;
  waktu: string; // Format YYYY-MM-DD HH:mm:ss
  berhasil: boolean;
  teksMentah: string;
}

/**
 * Membersihkan string nominal seperti "Rp 15.000,00" atau "Rp15.000" menjadi integer 15000
 */
export function bersihkanNominal(teksAngka: string): number | null {
  if (!teksAngka) return null;
  // Buang bagian sen/desimal di belakang koma atau titik akhir (,00 atau .00)
  const tanpaDesimal = teksAngka.replace(/[.,]\d{2}\s*$/, '');
  // Ambil hanya digit angka
  const hanyaDigit = tanpaDesimal.replace(/[^\d]/g, '');
  if (!hanyaDigit) return null;

  const nilai = parseInt(hanyaDigit, 10);
  if (isNaN(nilai) || nilai <= 0 || nilai > 100_000_000) return null;
  return nilai;
}

/**
 * Ekstraksi nominal umum dari teks OCR dengan prioritas label "Total" atau "Nominal"
 */
export function ekstrakNominalUmum(teks: string): number | null {
  const barisList = teks.split(/\r?\n/).map((b) => b.trim()).filter(Boolean);

  // Prioritas 1: Baris yang mengandung kata kunci Total / Nominal / Jumlah Bayar
  const kataKunciPrioritas = /(total\s*(bayar|pembayaran|transaksi)?|nominal|jumlah\s*(bayar|transfer)?)/i;
  for (let i = 0; i < barisList.length; i++) {
    const baris = barisList[i];
    if (kataKunciPrioritas.test(baris)) {
      const matchSebaris = baris.match(/Rp\.?\s*([\d.,]+)/i);
      if (matchSebaris) {
        const nilai = bersihkanNominal(matchSebaris[1]);
        if (nilai) return nilai;
      }
      // Cek baris tepat di bawah label jika nominal turun baris di OCR
      if (i + 1 < barisList.length) {
        const matchBawah = barisList[i + 1].match(/Rp\.?\s*([\d.,]+)/i);
        if (matchBawah) {
          const nilai = bersihkanNominal(matchBawah[1]);
          if (nilai) return nilai;
        }
      }
    }
  }

  // Prioritas 2: Cari semua kemunculan Rp xxx dan ambil nilai terbesar yang masuk akal (bukan biaya admin 0/2500)
  const semuaRp = [...teks.matchAll(/Rp\.?\s*([\d.,]+)/gi)];
  const kandidat: number[] = [];
  for (const m of semuaRp) {
    const nilai = bersihkanNominal(m[1]);
    if (nilai && nilai >= 500) {
      kandidat.push(nilai);
    }
  }

  if (kandidat.length > 0) {
    return Math.max(...kandidat);
  }

  return null;
}

/**
 * Mengembalikan waktu lokal sekarang dalam format YYYY-MM-DD HH:mm:ss
 */
export function waktuSekarangLokal(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

/**
 * Mencoba mengekstrak tanggal & jam dari struk Indonesia, fallback ke waktu sekarang
 */
export function ekstrakWaktuUmum(teks: string): string {
  const bulanMap: Record<string, string> = {
    jan: '01', januari: '01',
    feb: '02', februari: '02',
    mar: '03', maret: '03',
    apr: '04', april: '04',
    mei: '05',
    jun: '06', juni: '06',
    jul: '07', juli: '07',
    agu: '08', agt: '08', agustus: '08',
    sep: '09', september: '09',
    okt: '10', oktober: '10',
    nov: '11', november: '11',
    des: '12', desember: '12',
  };

  // Pola: "08 Des 2026, 14:30" atau "8 Desember 2026 14:30:12"
  const matchTeksBulan = teks.match(
    /(\d{1,2})\s+(Jan(?:uari)?|Feb(?:ruari)?|Mar(?:et)?|Apr(?:il)?|Mei|Jun(?:i)?|Jul(?:i)?|Agu(?:stus)?|Agt|Sep(?:tember)?|Okt(?:ober)?|Nov(?:ember)?|Des(?:ember)?)\s+(\d{4})(?:[,\s]+(\d{2})[:.](\d{2})(?:[:.](\d{2}))?)?/i
  );

  if (matchTeksBulan) {
    const tgl = matchTeksBulan[1].padStart(2, '0');
    const bln = bulanMap[matchTeksBulan[2].toLowerCase()] || '01';
    const thn = matchTeksBulan[3];
    const jam = matchTeksBulan[4] || '12';
    const mnt = matchTeksBulan[5] || '00';
    const dtk = matchTeksBulan[6] || '00';
    return `${thn}-${bln}-${tgl} ${jam}:${mnt}:${dtk}`;
  }

  // Pola: "08/12/2026 14:30" atau "08-12-2026 14:30"
  const matchAngka = teks.match(
    /(\d{2})[\/\-](\d{2})[\/\-](\d{4})(?:[,\s]+(\d{2})[:.](\d{2})(?:[:.](\d{2}))?)?/
  );
  if (matchAngka) {
    const [, tgl, bln, thn, jam = '12', mnt = '00', dtk = '00'] = matchAngka;
    return `${thn}-${bln}-${tgl} ${jam}:${mnt}:${dtk}`;
  }

  return waktuSekarangLokal();
}