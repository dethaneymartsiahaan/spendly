# Spendly - Aplikasi Pencatat Keuangan Mahasiswa & Auto-Catat Back Tap

![React Native](https://img.shields.io/badge/React_Native-0.79-61DAFB?style=flat-square&logo=react&logoColor=black)
![Expo](https://img.shields.io/badge/Expo_SDK-53-000020?style=flat-square&logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Local_First-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-iOS_%7C_Android-10B981?style=flat-square)

**Spendly** adalah aplikasi manajemen keuangan pribadi (*offline-first*) yang dirancang khusus untuk ritme pengeluaran harian mahasiswa. Aplikasi ini menggabungkan pencatatan manual super cepat, manajemen anggaran harian otomatis, serta integrasi **iOS Back Tap & Apple Shortcuts OCR** untuk membaca struk transfer maupun QRIS (**SeaBank** dan **BRImo**) hanya dengan mengetuk bagian belakang iPhone dua kali.

<p align="center">
  <img src="assets/screenshots/beranda.png" alt="Beranda Spendly" width="185" />
  &nbsp;
  <img src="assets/screenshots/riwayat.png" alt="Riwayat Transaksi" width="185" />
  &nbsp;
  <img src="assets/screenshots/laporan.png" alt="Laporan Keuangan" width="185" />
  &nbsp;
  <img src="assets/screenshots/rencana.png" alt="Rencana & Tagihan" width="185" />
</p>
---

## Fitur Utama

### 1. Auto-Catat Struk via Back Tap (iOS Shortcuts + OCR)
* **Ketuk Punggung iPhone 2x:** Mengambil tangkapan layar struk pembayaran, mengekstrak teks menggunakan Apple Vision OCR secara lokal, lalu membuka layar konfirmasi Spendly melalui *deep link* (`exp://.../konfirmasi?src=backtap&raw=...`).
* **Parser Khusus SeaBank & BRImo:** Mengenali otomatis bank sumber, nominal Rupiah, waktu transaksi, serta nama *merchant* tujuan.
* **Pembelajaran Aturan Merchant Otomatis:** Setiap kali pengguna mengoreksi atau menyimpan kategori untuk *merchant* baru, Spendly menyimpan kata kuncinya ke tabel `aturan_merchant` sehingga transaksi berikutnya langsung dikategorikan secara otomatis.
* **Deteksi Transaksi Duplikat:** Memperingatkan pengguna apabila nominal dan *merchant* yang sama sudah tercatat dalam rentang waktu kurang dari 2 menit.

### 2. Kontrol Anggaran & Jatah Harian Mahasiswa
* **Kalkulasi Jatah Harian Dinamis:** Menghitung batas aman pengeluaran harian berdasarkan sisa anggaran bulanan dan sisa hari menuju tanggal kiriman berikutnya.
* **Mode Kiriman Datang:** Layar khusus yang muncul otomatis saat pemasukan besar atau kiriman bulanan dicatat, membantu mengalokasikan dana ke pos tabungan, tagihan, dan jatah harian.
* **Simulasi Sebelum Beli:** Menghitung dampak pembelian barang keinginan terhadap jatah harian dan tanggal aman saldo sebelum transaksi dilakukan.
* **Refleksi Pengeluaran (*Worth It* vs *Nyesel*):** Penandaan evaluasi emosional pada setiap pengeluaran untuk memantau kebiasaan belanja impulsif.

### 3. Multi-Dompet, Tagihan Rutin & Patungan
* **Manajemen Multi-Dompet:** Memisahkan saldo antara rekening bank (SeaBank, BRI), dompet digital, dan uang tunai, lengkap dengan fitur transfer antar-dompet.
* **Pengingat Tagihan & Ringkasan Mingguan:** Notifikasi lokal terjadwal menggunakan `expo-notifications` untuk pengingat tagihan rutin (H-3 dan H-1) serta evaluasi mingguan setiap hari Minggu pukul 20.00.
* **Catatan Patungan:** Menghitung dan membagi tagihan nongkrong atau makan bersama teman secara proporsional.
* **Konfirmasi Suara Bahasa Indonesia:** Umpan balik suara (*Text-to-Speech* via `expo-speech`) setiap kali transaksi berhasil disimpan.

---

## Arsitektur & Teknologi

| Lapisan | Teknologi | Kegunaan |
| :--- | :--- | :--- |
| **Framework & Routing** | React Native, Expo SDK, Expo Router | Navigasi berbasis file dengan proteksi rute *onboarding* (`Stack.Protected`) |
| **Bahasa** | TypeScript | *Strict type-checking* untuk skema database, parser struk, dan kalkulasi keuangan |
| **Penyimpanan Lokal** | `expo-sqlite` | Penyimpanan seluruh data transaksi, dompet, aturan *merchant*, dan log harian tanpa internet |
| **Otomasi & OCR** | Apple Shortcuts, `expo-linking` | Ekstraksi teks struk di perangkat iOS dan penerusan parameter URL ke layar konfirmasi |
| **Notifikasi & Audio** | `expo-notifications`, `expo-speech` | Penjadwalan pengingat tagihan lokal dan pembacaan nominal konfirmasi berbahasa Indonesia |

---

## Struktur Direktori Proyek

```text
spendly/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx            # Konfigurasi navigasi bottom tab utama
│   │   ├── index.tsx              # Beranda: ringkasan saldo, jatah harian, & transaksi terbaru
│   │   ├── riwayat.tsx            # Daftar & filter riwayat seluruh transaksi
│   │   ├── laporan.tsx            # Grafik & analisis pengeluaran per kategori
│   │   ├── rencana.tsx            # Pengelolaan tagihan rutin & target tabungan
│   │   └── tambah-placeholder.tsx # Pemicu tombol tengah untuk membuka modal transaksi
│   ├── _layout.tsx                # Root navigator, guard onboarding, & inisialisasi notifikasi
│   ├── onboarding.tsx             # Pengaturan awal dompet, tanggal gajian/kiriman, & budget
│   ├── konfirmasi.tsx             # Modal catat transaksi manual & penerima deep link Back Tap
│   ├── kiriman-datang.tsx         # Modal alokasi dana saat kiriman bulanan masuk
│   ├── simulasi-beli.tsx          # Kalkulator simulasi dampak pembelian
│   ├── dompet.tsx                 # Daftar saldo seluruh dompet aktif
│   ├── tambah-dompet.tsx          # Modal penambahan dompet baru
│   ├── patungan.tsx               # Daftar & status patungan teman
│   ├── patungan-baru.tsx          # Modal pembuatan catatan patungan baru
│   ├── ringkasan-mingguan.tsx     # Laporan evaluasi pengeluaran & streak hemat mingguan
│   ├── badge-unlock.tsx           # Modal pencapaian streak hemat
│   ├── panduan-backtap.tsx        # Panduan langkah demi langkah konfigurasi iOS Back Tap
│   └── pengaturan.tsx             # Pengaturan suara konfirmasi, budget default, & reset data
├── constants/
│   └── theme.ts                   # Palet warna, tipografi, dan token desain aplikasi
├── db/
│   ├── database.ts                # Inisialisasi skema tabel SQLite & data awal (seeding)
│   └── queries.ts                 # Kumpulan query terstruktur untuk transaksi, dompet, & laporan
├── lib/
│   ├── hitung/
│   │   ├── jatah.ts               # Logika perhitungan jatah harian & sisa anggaran
│   │   └── tanggal.ts             # Utilitas siklus tanggal bulanan & rentang minggu
│   ├── parser/
│   │   ├── index.ts               # Koordinator parser, pencocokan aturan merchant, & cek duplikat
│   │   ├── seabank.ts             # Regex parser khusus struk transfer & QRIS SeaBank
│   │   ├── bri.ts                 # Regex parser khusus struk transfer & QRIS BRImo
│   │   ├── umum.ts                # Pembersih nominal Rupiah & ekstraksi tanggal umum
│   │   └── data-uji.ts            # Sampel teks mentah struk untuk pengujian parser
│   ├── format.ts                  # Pemformatan mata uang Rupiah & tanggal lokal
│   ├── ikon.ts                    # Pemetaan ikon kategori dan dompet
│   ├── notifikasi.ts              # Penjadwalan pengingat mingguan & tagihan H-3 / H-1
│   ├── onboarding-context.tsx     # State global status onboarding pengguna
│   └── suara.ts                   # Helper Text-to-Speech Bahasa Indonesia
└── package.json
```

---

## Skema Database Lokal (SQLite)

Seluruh data tersimpan secara lokal di perangkat melalui `db/database.ts` dengan tabel utama berikut:
* **`dompet`**: Menyimpan daftar rekening/dompet (`id`, `nama`, `saldo_awal`, `warna`, `ikon`, `diarsipkan`).
* **`kategori`**: Kategori pemasukan dan pengeluaran (`id`, `nama`, `jenis`, `warna`, `ikon`, `diarsipkan`).
* **`transaksi`**: Catatan lengkap transaksi (`id`, `jenis`, `nominal`, `kategori_id`, `dompet_id`, `dompet_tujuan_id`, `merchant`, `catatan`, `waktu`, `sumber`, `teks_mentah`, `perasaan`).
* **`aturan_merchant`**: Kamus pembelajaran otomatis kata kunci *merchant* ke `kategori_id`.
* **`tagihan`**: Daftar tagihan rutin bulanan beserta tanggal jatuh tempo untuk pengingat otomatis.
* **`jatah_harian_log`**: Rekam jejak harian (`tanggal`, `jatah_harian`, `total_pengeluaran`, `hemat`) untuk menghitung *streak* hemat.
* **`pengaturan`**: Penyimpanan preferensi aplikasi (`budget_bulanan_default`, `suara_konfirmasi`, `onboarding_selesai`).

---

## Instalasi & Menjalankan Secara Lokal

### Prasyarat
* Node.js (versi 18 atau lebih baru)
* Aplikasi **Expo Go** di perangkat iOS/Android, atau **Android Studio Emulator**

### Langkah Instalasi

1. **Clone repository dan masuk ke direktori proyek:**
   ```bash
   git clone https://github.com/dethaneymartsiahaan/spendly.git
   cd spendly
   ```

2. **Pasang seluruh dependensi:**
   ```bash
   npm install
   ```

3. **Jalankan server pengembangan Expo:**
   ```bash
   npx expo start
   ```
   * Pindai QR code menggunakan kamera iPhone untuk membuka di **Expo Go**, atau tekan **`a`** untuk menjalankan di **Android Emulator**.

---

## Konfigurasi Fitur Back Tap di iPhone

1. Buka aplikasi **Pintasan (*Shortcuts*)** di iPhone → ketuk **`+`** → beri nama **`Catat Spendly`**.
2. Susun **5 aksi** berikut secara berurutan:
   1. **Ambil Jepretan Layar** (*Take Screenshot*)
   2. **Ekstrak Teks dari Gambar** (*Extract Text from Image*) — input: *Jepretan Layar*
   3. **Pengodean URL** (*URL Encode*) — input: *Teks dari Gambar*
   4. **Teks** (*Text*) — isi dengan alamat berikut (ganti `<IP-LAPTOP>` sesuai alamat IP lokal di terminal Expo):
      ```text
      exp://<IP-LAPTOP>:8081/--/konfirmasi?src=backtap&raw=[Teks dengan Pengodean URL]
      ```
   5. **Buka URL** (*Open URLs*) — input: *Teks*
3. Buka **Pengaturan (*Settings*) → Aksesibilitas (*Accessibility*) → Sentuh (*Touch*) → Ketuk Bagian Belakang (*Back Tap*) → Ketuk Dua Kali (*Double Tap*)** → pilih **`Catat Spendly`**.

---

## Pengembang

**Dethan Eymart Siahaan**  
Mahasiswa Sistem Informasi — Fakultas Ilmu Komputer, Universitas Sriwijaya  
GitHub: [@dethaneymartsiahaan](https://github.com/dethaneymartsiahaan)
