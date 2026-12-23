---
name: Bakalytics
description: Sistem desain aplikasi analisis transaksi dan rekomendasi produk bakery dengan empat algoritma.
version: "1.0.0"
status: approved
locale: id-ID
source: Adaptasi DESIGN.md Bakery Sales Insight (palet dan karakter visual dipertahankan).
theme: light
colors:
  espresso-ink: "#2b211d"
  muted-cocoa: "#74645d"
  prose-roast: "#65534b"
  nav-roast: "#5f4c44"
  chip-roast: "#5d463c"
  crust-brown: "#5b3828"
  cinnamon-bar: "#8a5a44"
  berry-primary: "#e85d8a"
  berry-deep: "#c93f6f"
  coral-glow: "#f2765c"
  peach-spark: "#ff9d76"
  apricot-end: "#f59a76"
  berry-wine: "#8f2f58"
  plum-feature: "#6d3157"
  rose-feature: "#c94f7c"
  mauve-chart: "#d96c92"
  blush-chart: "#e8b4c4"
  lavender-accent: "#7c6bd9"
  lavender-feature: "#8a72d6"
  indigo-deep: "#3d348b"
  banner-cobalt: "#4f6ee8"
  banner-violet: "#7c4dff"
  sky-aqua: "#55b8c7"
  teal-accent: "#159a8c"
  teal-deep: "#07685e"
  teal-banner: "#087f73"
  teal-feature: "#075e56"
  teal-mint: "#58b7a5"
  teal-text: "#08776b"
  mint-surface: "#dcf7f1"
  amber-accent: "#e79a2e"
  amber-deep: "#9a5a12"
  terracotta-end: "#e86f51"
  sunset-em: "#ef8b5b"
  error-ink: "#8f2447"
  error-bg: "#ffe2eb"
  error-border: "#f5b5c8"
  pure-white: "#ffffff"
  vanilla-top: "#fffaf2"
  peach-cream: "#fff4e8"
  lilac-mist: "#fdf7ff"
  warm-well: "#fff7ef"
  peach-tint: "#fff0e6"
  blush-tint: "#fff0f5"
  blush-chip: "#ffe5ee"
  ring-rose: "#f3a8c2"
  track-cream: "#f0e3da"
  track-blush: "#f7e8ee"
  chart-border: "#ead9df"
  hairline-cocoa: "rgba(92, 64, 51, 0.14)"
  glass-header: "rgba(255, 255, 255, 0.8)"
  glass-card: "rgba(255, 255, 255, 0.84)"
  glass-explanation: "rgba(255, 255, 255, 0.88)"
  glass-selector: "rgba(255, 255, 255, 0.9)"
  glass-subtle: "rgba(255, 255, 255, 0.72)"
  glass-table: "rgba(255, 255, 255, 0.78)"
semantic:
  primary: "{colors.berry-primary}"
  primary-dark: "{colors.berry-deep}"
  secondary: "{colors.coral-glow}"
  heading: "{colors.espresso-ink}"
  text: "{colors.prose-roast}"
  text-muted: "{colors.muted-cocoa}"
  surface: "{colors.glass-card}"
  surface-inset: "{colors.warm-well}"
  success: "{colors.teal-deep}"
  warning: "{colors.amber-deep}"
  error: "{colors.error-ink}"
  info: "{colors.indigo-deep}"
  focus: "{colors.berry-deep}"
algorithm-colors:
  kmeans: "{colors.berry-primary}"
  agglomerative: "{colors.lavender-accent}"
  eclat: "{colors.teal-accent}"
  fpgrowth: "{colors.amber-accent}"
typography:
  heading-family: "Georgia, Cambria, Times New Roman, serif"
  body-family: "Inter, system-ui, sans-serif"
  hero: { size: "clamp(2rem, 4.5vw, 3.5rem)", weight: 700, line-height: 1.12 }
  h1: { size: "clamp(1.75rem, 3vw, 2.5rem)", weight: 700, line-height: 1.2 }
  h2: { size: "clamp(1.5rem, 2vw, 1.875rem)", weight: 700, line-height: 1.25 }
  h3: { size: "1.375rem", weight: 700, line-height: 1.35 }
  h4: { size: "1.125rem", weight: 600, line-height: 1.4 }
  body: { size: "1rem", weight: 400, line-height: 1.6 }
  button: { size: "0.9375rem", weight: 600, line-height: 1.4 }
  label: { size: "0.875rem", weight: 500, line-height: 1.5 }
  caption: { size: "0.8125rem", weight: 400, line-height: 1.5 }
  stat: { size: "clamp(1.75rem, 3vw, 2.25rem)", weight: 700, line-height: 1.15 }
rounded:
  code: "4px"
  badge-small: "12px"
  control: "16px"
  card-small: "20px"
  card: "28px"
  hero: "34px"
  pill: "999px"
  circle: "50%"
spacing: [4, 8, 12, 16, 20, 24, 32, 40, 48, 64]
breakpoints:
  mobile: "below 640px"
  tablet-small: "640px – 979px"
  tablet-large: "980px – 1199px"
  desktop: "1200px and above"
motion:
  hover-ms: 200
  card-hover-ms: 250
  page-enter-ms: 400
  stagger-ms: 60
  chart-ms: 1000
  line-chart-ms: 1200
  count-up-ms: 800
  result-ms: 350
  modal-ms: 250
---

# Bakalytics — Design System

Versi 1.0 • Rancangan yang disetujui untuk pengembangan awal

## Daftar isi

1. [Identitas dan prinsip desain](#1-identitas-dan-prinsip-desain)
2. [Teknologi](#2-teknologi)
3. [Sistem warna](#3-sistem-warna)
4. [Tipografi](#4-tipografi)
5. [Radius, spacing, dan elevasi](#5-radius-spacing-dan-elevasi)
6. [Layout dan navigasi](#6-layout-dan-navigasi)
7. [Komponen antarmuka](#7-komponen-antarmuka)
8. [Animasi dan interaksi](#8-animasi-dan-interaksi)
9. [Visualisasi data](#9-visualisasi-data)
10. [Standar setiap halaman](#10-standar-setiap-halaman)
11. [Status aplikasi dan umpan balik](#11-status-aplikasi-dan-umpan-balik)
12. [Responsivitas dan aksesibilitas](#12-responsivitas-dan-aksesibilitas)
13. [Standar konten dan format data](#13-standar-konten-dan-format-data)
14. [Panduan implementasi dan pemeriksaan](#14-panduan-implementasi-dan-pemeriksaan)

## 1. Identitas dan prinsip desain

| Aspek | Ketentuan |
| --- | --- |
| Nama aplikasi | Bakalytics (Bakery + Analytics) |
| Tagline | Better Insights, Better Baskets. |
| Deskripsi | Analisis pola transaksi belanja dan rekomendasi produk untuk toko bakery. |
| Studi kasus | The Bread Basket |
| Pengguna utama | Pemilik toko, pegawai/kasir, serta mahasiswa dan dosen yang mengevaluasi algoritma. |
| Karakter visual | Hangat, editorial, ramah, profesional, informatif. |
| Tema | Terang dengan permukaan putih kaca, aksen pastel, dan warna algoritma. |
| Bahasa | Bahasa Indonesia; nama algoritma dan metrik teknis tetap dipakai jika relevan. |
| Akses versi awal | Halaman awal publik dan seluruh fitur analisis tanpa login. |

Pertahankan arah desain awal *The Patisserie Field Notebook* dari Bakery Sales Insight. Warna hangat cokelat, krim, pink, coral, dan pastel lila memberi identitas bakery; data tetap menjadi fokus utama.

- Gunakan komponen yang dapat dipakai ulang dengan hierarki judul, jarak, radius, dan animasi yang seragam.
- Pertahankan gradien merek, hover terangkat, navbar mengambang, bayangan cokelat lembut, dan lingkaran dekoratif pada kartu hasil.
- Gunakan foto makanan yang relevan untuk landing page, produk, dan bundling. Hindari gambar dekoratif yang mengurangi ruang tabel atau chart.
- Brand wordmark memakai Inter 700 dalam warna Espresso Ink dengan aksen Berry Deep. Ikon awal dapat memadukan simbol bakery atau keranjang dan analitik; bentuk logo final dan favicon akan ditetapkan saat aset visual dibuat.
- Gunakan satu identitas Bakalytics pada seluruh halaman, metadata browser, navigasi, dan file unduhan.

Dokumen ini menetapkan penampilan dan perilaku antarmuka. Rincian fitur model, format data, dan kriteria fungsional akan dirinci dalam PRD.md berdasarkan hasil notebook serta artefak dari empat anggota. Angka di mockup adalah ilustrasi; hasil aplikasi harus berasal dari data dan model sebenarnya.

## 2. Teknologi

| Lapisan | Pilihan | Peran |
| --- | --- | --- |
| Frontend | Next.js (App Router), React, TypeScript | Halaman, routing, state, dan komponen antarmuka |
| Styling | Global CSS Variables + CSS Modules | Token desain global serta gaya lokal tiap komponen |
| Motion | Motion for React (`motion/react`) | Transisi konten, panel, dan hasil analisis |
| Chart | Recharts | Bar, line, pie/donut, scatter bila sesuai data |
| Ikon | Lucide React | Ikon antarmuka berbasis stroke yang konsisten |
| Font | Georgia + Inter | Georgia dari sistem; Inter dimuat melalui next/font atau font lokal |
| Backend | Python Flask REST API | Validasi, preprocessing, analisis, dan respons data |
| Data | Pandas, NumPy, OpenPyXL | Pengolahan transaksi serta CSV/Excel |
| Clustering | Scikit-learn, Joblib | Inferensi menggunakan hasil training |
| Asosiasi | Frequent itemsets dan association rules yang diekspor | Pencocokan aturan dan rekomendasi |

Alur aplikasi:

```text
Pengguna → Next.js → Flask REST API → artefak model dan dataset
                     ← hasil analisis ←
Antarmuka menampilkan ringkasan, chart, tabel, dan penjelasan.
```

- Jalankan Next.js dan Flask sebagai dua proses saat development. Gunakan alamat backend dari konfigurasi lingkungan. Proxy API pada Next.js atau pengaturan CORS yang sesuai dapat digunakan saat menghubungkan keduanya.
- Gunakan Client Components pada chart, animasi, formulir, keranjang, filter, dan kontrol interaktif. Gunakan Server Components untuk halaman atau bagian statis bila sesuai.
- Backend membaca artefak hasil training dan menjalankan transformasi yang sama seperti notebook; pengguna tidak perlu melatih model ulang saat melakukan analisis.
- File artefak tetap di backend. Jangan menempatkan Joblib atau data upload pengguna pada direktori publik frontend. Hanya muat Joblib dari artefak kelompok yang dipercaya.
- Versi dependency Python mengikuti lingkungan pelatihan model. Catat versi dependency frontend dan Node.js yang dipakai saat implementasi melalui package.json serta lockfile.
- Pendekatan Flask dan deployment mengikuti prinsip hands-on. Ketentuan pengajar tentang stack tetap perlu diperhatikan.

## 3. Sistem warna

Semua nilai warna asli dari DESIGN.md teman dipertahankan pada frontmatter YAML sebagai referensi palet. Token semantik menunjukkan fungsi yang direkomendasikan; nilai warna global pada CSS dihasilkan dari token tersebut agar tidak ada perbedaan antarkomponen.

### 3.1 Merek, latar, dan teks

| Token | Nilai | Penggunaan |
| --- | --- | --- |
| Berry Primary | #E85D8A | Warna merek, aksen utama, identitas K-Means, highlight |
| Berry Deep | #C93F6F | Tautan, focus ring, teks aksen, tombol berteks putih |
| Coral Glow | #F2765C | Warna sekunder dan ujung gradien merek |
| Berry Wine | #8F2F58 | Varian gelap untuk teks atau gradien berteks putih |
| Peach Spark | #FF9D76 | Aksen ilustrasi dan brand mark |
| Espresso Ink | #2B211D | Judul, angka utama, teks pada permukaan cerah |
| Prose Roast | #65534B | Paragraf dan isi informasi |
| Muted Cocoa | #74645D | Caption, label sekunder, placeholder |
| Nav Roast | #5F4C44 | Navigasi nonaktif |
| Crust Brown | #5B3828 | CTA sekunder, unduh hasil, dasar warna shadow |
| Vanilla Top | #FFFAF2 | Awal gradien halaman |
| Peach Cream | #FFF4E8 | Tengah gradien halaman |
| Lilac Mist | #FDF7FF | Akhir gradien halaman |
| Warm Well | #FFF7EF | Input, kotak informasi, baris zebra |
| Pure White | #FFFFFF | Tabel, chart, permukaan dan teks pada warna gelap |
| Glass Card | rgba(255,255,255,0.84) | Permukaan kartu utama |
| Glass Header | rgba(255,255,255,0.80) | Floating navbar |

**Latar halaman:** gunakan gradien vertikal Vanilla Top → Peach Cream → Lilac Mist. Pertahankan dua radial glow asli dengan pink rgba(255,194,214,0.55) di sudut atas kiri dan biru langit rgba(168,216,255,0.45) di sudut atas kanan. Gunakan permukaan lebih tenang untuk area yang padat data.

**Gradien primary:** linear-gradient(135deg, #E85D8A, #F2765C). Gunakan teks Espresso Ink pada gradien terang. Alternatif untuk tombol dengan teks putih menggunakan gradien Berry Wine → Berry Deep. Kedua pilihan memakai palet asli; pilih satu varian utama secara konsisten untuk tombol sejenis.

### 3.2 Identitas empat algoritma

| Algoritma | Aksen | Varian pekat | Pemakaian |
| --- | --- | --- | --- |
| K-Means | #E85D8A | #8F2F58 | Badge, pilihan model, kartu hasil, perbandingan model |
| Agglomerative Hierarchical (AH/HAC) | #7C6BD9 | #3D348B | Badge, pilihan model, kartu hasil, perbandingan model |
| ECLAT | #159A8C | #07685E | Badge, pilihan model, kartu hasil, perbandingan model |
| FP-Growth | #E79A2E | #9A5A12 | Badge, pilihan model, kartu hasil, perbandingan model |

Warna aksen tetap menjadi identitas model. Gunakan varian pekat, warna latar netral, atau panel teks Espresso Ink agar label serta nilai tetap terbaca. Gradien penuh pada kartu hasil dapat disusun dengan ujung warna pekat untuk area teks, sedangkan warna terang ditempatkan pada ilustrasi atau area dekoratif. Selalu sertakan nama model sehingga makna dapat dipahami tanpa bergantung pada warna.

### 3.3 Warna status

| Status | Teks/ikon | Permukaan | Pemakaian |
| --- | --- | --- | --- |
| Berhasil | #07685E | #DCF7F1 | Data valid, analisis berhasil |
| Informasi | #3D348B | #FDF7FF | Panduan dan konteks |
| Peringatan | #9A5A12 | #FFF0E6 | Data perlu diperiksa |
| Kesalahan | #8F2447 | #FFE2EB | File tidak valid, API gagal |
| Dipilih | #08776B | #DCF7F1 | Produk terpilih |
| Nonaktif | #74645D | #F0E3DA | Kontrol belum tersedia |

Kesalahan memakai border #F5B5C8 bila diperlukan. Warna status berbeda fungsi dari warna model. Status selalu disertai ikon dan/atau teks.

### 3.4 Kontras

- Teks normal ditargetkan minimal 4,5:1 terhadap latar; teks besar dan indikator visual penting minimal 3:1 sesuai WCAG AA.
- Teks putih di atas Berry Primary dan Coral Glow asli kurang kontras untuk teks normal. Pertahankan warna tersebut sebagai gradien primer dengan teks Espresso Ink, atau gunakan varian lebih pekat untuk teks putih.
- Evaluasi kontras pada seluruh posisi gradien dan permukaan transparan. Tambahkan permukaan solid atau pelindung warna gelap jika diperlukan.
- Gunakan Espresso Ink secara konsisten untuk menggantikan hitam murni. Ikon, pilihan aktif, focus ring, sumbu chart, dan legenda juga harus terlihat jelas.

## 4. Tipografi

Pertahankan dua keluarga font pada desain awal.

- **Georgia** untuk hero, H1, H2, dan angka statistik utama.
- **Inter** untuk H3/H4, navigasi, tombol, form, label, tabel, chart, tooltip, dan isi paragraf.
- Teks kode memakai monospace sistem.

| Elemen | Font | Desktop | Weight | Line height |
| --- | --- | --- | --- | --- |
| Hero | Georgia | 56 px | 700 | 1.12 |
| H1 – Judul halaman | Georgia | 40 px | 700 | 1.2 |
| H2 – Judul bagian | Georgia | 30 px | 700 | 1.25 |
| H3 – Judul card | Inter | 22 px | 700 | 1.35 |
| H4 – Subjudul | Inter | 18 px | 600 | 1.4 |
| Body | Inter | 16 px | 400 | 1.6 |
| Button | Inter | 15 px | 600 | 1.4 |
| Label dan tabel | Inter | 14 px | 500 (label), 400–500 (sel) | 1.5 |
| Caption | Inter | 13 px | 400 | 1.5 |
| Statistik KPI | Georgia | 36 px | 700 | 1.15 |

Gunakan ukuran responsif yang tercantum pada frontmatter untuk hero, H1, H2, dan angka KPI. Pada mobile, judul hero sekitar 32 px dan H1 sekitar 28 px. Jangan mengecilkan tabel atau teks bantu hanya untuk memuat elemen banyak; gunakan layout responsif. Judul memakai Espresso Ink, paragraf Prose Roast, dan caption Muted Cocoa. Gunakan hierarki heading semantik, satu H1 tiap halaman, dan urutan H2/H3 yang sesuai. Angka tabel dan KPI memakai tabular-nums bila font mendukungnya.

## 5. Radius, spacing, dan elevasi

### 5.1 Radius

| Token | Nilai | Elemen |
| --- | --- | --- |
| Code | 4 px | Kode inline |
| Badge small | 12 px | Marker/label kotak kecil |
| Control | 16 px | Input, select, upload area, alert |
| Small card | 20 px | Stat card, chart card, item rekomendasi, subpanel |
| Main card | 28 px | Panel utama, panel formulir, kartu hasil, tabel |
| Hero | 34 px | Banner dan hero card |
| Pill | 999 px | Tombol, tab, badge, chip, floating navbar |
| Circle | 50% | Ikon bulat dan ornamen lingkaran |

Untuk lingkaran dekoratif pada kartu hasil, pertahankan ornamen putih transparan sekitar 230–260 px di sudut kanan atas. Gunakan overflow: hidden dan pointer-events: none agar dekorasi tidak mengganggu interaksi atau menutupi teks.

### 5.2 Spacing

Gunakan skala 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px.

| Penggunaan | Nilai |
| --- | --- |
| Ikon dan teks | 8–12 px |
| Jarak label dan kontrol | 8 px |
| Jarak antar-field | 16 px |
| Isi kartu kecil | 20 px |
| Isi kartu utama | 24–32 px |
| Gap antar-card | 24 px |
| Jarak antar-section | 40–48 px |
| Hero desktop | 64 px |
| Ruang bawah halaman | 64 px |

### 5.3 Elevasi dan permukaan

Pertahankan gaya kaca lembut dan bayangan hangat.

| Token | CSS |
| --- | --- |
| Shadow header | 0 12px 34px rgba(91, 56, 40, 0.10) |
| Shadow card | 0 18px 44px rgba(91, 56, 40, 0.11) |
| Shadow hover | 0 18px 40px rgba(91, 56, 40, 0.16) |
| Shadow hero | 0 22px 52px rgba(91, 56, 40, 0.13) |
| Glow CTA | 0 16px 34px rgba(232, 93, 138, 0.28) |
| Glow active pill | 0 10px 24px rgba(232, 93, 138, 0.28) |
| Focus halo | 0 0 0 4px rgba(232, 93, 138, 0.14) |

Navbar menggunakan backdrop-filter blur(18px) dengan fallback latar putih bila blur tidak tersedia. Kartu menggunakan putih kaca dengan bayangan ringan. Tabel dan chart dapat memakai putih solid untuk keterbacaan. Border halus #EAD9DF atau Hairline Cocoa digunakan ketika perlu membedakan area, input, dan focus state.

## 6. Layout dan navigasi

### 6.1 Grid dan container

Gunakan satu container yang sama untuk navbar dan isi utama, dengan lebar maksimum 1280 px. Gutter desktop 32 px, tablet 24 px, mobile 16 px. Margin kiri dan kanan otomatis.

| Area | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
| Landing hero | 2 kolom (1fr : 1fr) | 1–2 kolom sesuai ruang | 1 kolom |
| KPI | 4 kolom | 2 kolom | 1–2 kolom |
| Chart dashboard | 2 kolom | 1–2 kolom | 1 kolom |
| Workspace input dan output | 0.9fr : 1.1fr | 1 kolom jika sempit | Input lalu hasil |
| Kartu profil/model | 3–4 kolom | 2 kolom | 1 kolom |
| Form | 2 kolom | 1–2 kolom | 1 kolom |
| Tabel | Lebar container | Scroll internal bila perlu | Scroll internal; ringkasan tetap terlihat |

Gunakan grid fleksibel dengan min-width: 0 pada item chart dan tabel. Penjajaran tepi kartu, judul, dan label harus konsisten. Hindari tinggi kartu yang dikunci ketika isi dapat bertambah. Untuk halaman padat data, gunakan H1 ukuran 40 px atau ukuran responsif, tanpa banner hero terlalu tinggi.

### 6.2 Floating navbar

Pertahankan navbar mengambang asli dengan sticky top: 16px, border-radius: 999px, Glass Header, blur(18px), serta Shadow Header. Jaga jarak dari konten dan area klik yang nyaman.

- Logo/wordmark berada di kiri dan mengarah ke landing page.
- Navigasi analisis: Dashboard, Eksplorasi Dataset, Pola Belanja, Rekomendasi Produk, Model Analytics.
- Link default memakai Nav Roast. Hover memakai Peach Tint (#FFF0E6) dengan teks Crust Brown.
- Halaman aktif memakai gradien Berry Primary → Coral Glow dengan teks Espresso Ink dan Glow Active Pill. Gunakan indikator aktif yang jelas serta aria-current="page".
- Pada mobile, tampilkan merek dan tombol menu berlabel yang membuka panel navigasi. Tutup panel setelah pilihan dibuat, lalu fokus kembali secara wajar. Kartu/panel menu tetap memakai sudut 28 px.
- Pertahankan navbar ketika berpindah halaman agar animasi hanya memengaruhi konten. Jangan menutupi judul atau target anchor ketika sticky.
- Versi awal tidak menampilkan menu user, Login, Register, Logout, atau chip akun. Landing page memiliki CTA "Buka dashboard" dan tautan singkat tentang aplikasi/cara penggunaan.

### 6.3 Struktur halaman

Urutan umum halaman analisis:

1. Navbar global.
2. Judul halaman dan satu deskripsi singkat yang menjelaskan tujuan.
3. Tab/submenu atau filter jika diperlukan.
4. Area utama berupa form, chart, kartu hasil, atau tabel.
5. Ringkasan interpretasi dan aksi terkait, seperti unduh hasil.
6. Informasi sumber data dan konteks analisis jika relevan.

## 7. Komponen antarmuka

Gunakan satu komponen bersama untuk setiap pola interaksi. Seluruh halaman memakai token yang sama.

### 7.1 Tombol dan ikon

| Varian | Tampilan | Fungsi |
| --- | --- | --- |
| Primary | Gradien pink-coral, teks Espresso Ink, glow pink | Aksi utama, "Analisis transaksi", "Cari rekomendasi" |
| Primary dark | Berry Wine → Berry Deep, teks putih | Alternatif untuk area yang membutuhkan kontras lebih tinggi |
| Secondary | Putih, teks Crust Brown, border Hairline Cocoa | Bandingkan model, reset filter, tindakan tambahan |
| Download | Crust Brown, teks putih, ikon download | Unduh templat, hasil, atau data |
| Ghost/text | Teks Berry Deep, hover Peach Tint | Detail, kembali, lihat alasan |
| Icon button | Ikon yang jelas, latar putih/Warm Well | Buka menu, tambah/kurangi jumlah, hapus produk |

Gunakan radius pill, tinggi 50 px untuk tombol utama dan sekunder, padding horizontal 24 px, serta teks Inter 15 px weight 600. Ikon navigasi dan tombol umumnya 20 px; ikon kecil 16 px; ikon ilustratif 24–32 px. Gunakan Lucide dengan stroke 2 px secara konsisten. Tombol ikon memiliki accessible name dan target interaksi setidaknya 44 × 44 px. Saat proses berjalan, tombol menampilkan spinner dan label proses serta mencegah pengiriman ganda.

### 7.2 Kartu

- **Stat card:** Card kecil 20 px, ikon kategori, label, nilai KPI, satu keterangan. Letakkan nilai dan unit berdekatan. Sertakan perubahan periode hanya jika dihitung dari data.
- **Main card:** Card 28 px, Glass Card, Shadow Card, padding 24–32 px. Digunakan untuk workspace dan profil data.
- **Chart card:** Card kecil 20 px, putih solid, border Chart Border bila diperlukan, padding 20 px. Berisi judul, chart, legenda, unit, dan interpretasi terkait.
- **Algorithm card:** Aksen identitas model, deskripsi singkat, dan label model. Gunakan teks gelap pada bidang terang; pada kartu pekat gunakan teks putih dengan kontras yang memadai.
- **Result card:** Radius 28 px, area warna model dengan dekorasi lingkaran asli, judul hasil, label metode, metrik, ringkasan alasan, dan tindakan berikutnya. Informasi padat seperti tabel atau daftar rekomendasi tetap berada pada permukaan terang.
- **Hero card:** Radius 34 px, ruang 32–64 px, headline editorial Georgia dan ilustrasi bakery yang relevan. CTA dipisahkan dari paragraf.

Hover terangkat hanya untuk kartu yang dapat diklik. Kartu statistik, chart, atau informasi biasa tetap stabil agar nyaman dibaca.

### 7.3 Form, select, dan validasi

Gunakan input Warm Well (#FFF7EF), tinggi 56 px, radius 16 px, padding 16 px, teks Espresso Ink. Tampilkan label di atas input; placeholder memberi contoh format. Gunakan helper text untuk unit atau batas input bila diperlukan. Form memiliki pesan validasi inline di bawah field serta error summary jika banyak kesalahan. 

Focus state menggunakan outline 2 px Berry Deep, offset 2 px, dan Focus Halo. Kartu opsi terpilih memakai Blush Tint (#FFF0F5) dan inset ring Ring Rose (#F3A8C2); tambahkan indikator pilihan yang terlihat kontras. Model tunggal menggunakan radio; pilihan beberapa model menggunakan checkbox atau kontrol seleksi yang sesuai tujuan.

Field angka menampilkan satuan yang jelas dan batas wajar sesuai schema backend. Jangan tentukan fitur model sebelum notebook dikonfirmasi. Kontrol pencarian produk menampilkan daftar produk dari sumber data yang benar. Jangan membatasi daftar pada produk yang kebetulan ada di mockup.

### 7.4 Tab dan chip

Gunakan tab pill dengan teks Inter 14–15 px. Tab aktif harus jelas secara visual. Hover tab nonaktif menggunakan Peach Tint. Gunakan tab untuk variasi tugas dalam halaman yang sama.

- Chip default: Peach Tint (#FFF0E6) dan teks Chip Roast (#5D463C).
- Chip hover: Blush Tint (#FFF0F5).
- Chip terpilih: Mint Surface (#DCF7F1) dan Teal Text (#08776B), disertai check.
- Chip keranjang yang dapat dihapus: Berry Deep (#C93F6F) dan teks putih, disertai ikon X yang dapat diakses keyboard.
- Pemilih jumlah produk pada simulasi memakai kontrol tambah/kurang, nilai jumlah di tengah, dan label nama produk. Cegah nilai negatif. Tampilkan ringkasan keranjang yang diperbarui secara langsung.

### 7.5 Upload, pratinjau, dan tabel hasil

Area upload memakai Warm Well, radius 16 px, dengan pilihan file atau drag-and-drop sebagai kemudahan tambahan. Informasi format CSV/Excel, templat, nama file, dan status validasi ditampilkan pada area yang sama. Format sesungguhnya mengikuti PRD/model masing-masing.

Urutan visual upload:

1. Tombol unduh templat dan area pilih file.
2. Nama file, ukuran, status, serta aksi ganti/hapus.
3. Tabel pratinjau dan jumlah transaksi yang valid/bermasalah.
4. Pemilihan metode dan tombol analisis.
5. Ringkasan hasil, tabel per transaksi, pesan interpretasi, dan unduhan.

Tabel menggunakan radius 28 px pada pembungkus, header dengan label jelas, latar putih, baris zebra Warm Well, dan hover Peach Tint. Padding sel 12–16 px. Sediakan pencarian, pengurutan, pagination, dan unduhan pada tabel yang relevan. Teks dan produk rata kiri, angka rata kanan, status memiliki label. ID transaksi dipertahankan sebagai identifier. Kolom hasil diberi judul sesuai metode atau jenis rekomendasi. Jangan menampilkan informasi hanya melalui warna. Tabel besar dapat digulir secara horizontal di dalam card; hindari overflow halaman.

### 7.6 Modal, tooltip, badge, dan notifikasi

- Modal dipakai untuk detail penting atau konfirmasi yang memang diperlukan. Overlay lembut, card radius 28 px, judul, aksi utama, dan tombol tutup. Fokus masuk ke modal dan kembali ke pemicu setelah ditutup.
- Tooltip menampilkan nilai chart, unit, serta keterangan singkat ketika hover/focus. Informasi utama juga tersedia pada label atau tabel sehingga tidak bergantung pada hover.
- Badge menampilkan nama model atau status singkat. Gunakan radius pill; hindari penggunaan badge dekoratif yang tidak membantu pengguna.
- Toast menampilkan konfirmasi ringkas, misalnya hasil siap diunduh. Kesalahan yang perlu tindakan tetap terlihat pada form atau panel terkait.
- Filter berisi nilai aktif, kontrol reset, dan tombol "Terapkan filter" ketika permintaan ke backend perlu dijalankan setelah pilihan lengkap.

## 8. Animasi dan interaksi

Motion for React mengatur transisi konten; CSS dipakai untuk hover ringan; Recharts mengatur animasi chart. Animasi berfungsi memberikan umpan balik dan mengarahkan perhatian pengguna.

### 8.1 Motion tokens

Gunakan ease-out untuk elemen masuk; ease-in-out untuk perubahan posisi/ukuran. Hindari bounce kuat dan animasi berulang tanpa fungsi.

| Interaksi | Pergerakan | Durasi |
| --- | --- | --- |
| Page entrance | Opacity 0→1, translateY 16→0 px | 400 ms |
| Card entrance | Fade in dan slide up ringan; stagger antar-card | 400 ms, delay 60 ms |
| Hover button | TranslateY -2 px, glow menguat | 200 ms |
| Hover card interaktif | TranslateY -4 px, shadow menguat | 250 ms |
| Hover nav dan tabel | Transisi warna latar dan teks | 200 ms |
| Focus input | Ring dan halo muncul | 200 ms |
| Pilih produk | Warna serta check berubah; jumlah segera diperbarui | 200 ms |
| Hasil analisis | Fade in dan slide up 12 px | 350 ms |
| Modal | Opacity 0→1, scale 0.98→1 | 250 ms |
| Skeleton/spinner | Shimmer atau rotasi halus selama proses | Sekitar 1.200 ms per siklus |
| Count-up KPI | Dari nilai awal ke nilai akhir yang diterima | 800 ms |
| Bar/pie/donut chart | Sesuai arah visual pada bagian 9 | 1.000 ms |
| Line chart | Garis tergambar sepanjang sumbu X | 1.200 ms |

### 8.2 Pemicu dan batasan

- Halaman atau tab baru menampilkan konten yang masuk secara halus; navbar tetap stabil. Terapkan transisi pada wrapper konten, misalnya dengan key route/tab yang berubah.
- Animasi chart dimulai saat data pertama tampil dan ketika filter/hasil analisis benar-benar berubah. Jangan memulai ulang chart karena hover, pengetikan biasa, atau render ulang yang tidak mengubah data.
- Jika pengguna berganti menu atau mengirim permintaan baru, hentikan transisi lama secara wajar dan cegah hasil lama menimpa hasil baru.
- Animasi tidak menghalangi input, scroll, pemilihan tab, atau pembacaan output. Tampilkan hasil dan nilai aktual tanpa menunggu animasi selesai.
- Hormati prefers-reduced-motion. Terapkan MotionConfig reducedMotion="user", gunakan useReducedMotion untuk menonaktifkan animasi chart/count-up dan gerakan yang tidak diperlukan, serta fallback CSS tanpa transform/shimmer. Pertahankan status loading yang bisa dibaca.
- Optimalkan transform dan opacity. Jangan memicu animasi tata letak berat pada ribuan baris tabel.

## 9. Visualisasi data

### 9.1 Pemilihan chart

| Chart | Kebutuhan | Animasi |
| --- | --- | --- |
| Vertical bar | Perbandingan frekuensi produk, jumlah transaksi per kategori | Batang tumbuh dari baseline nol ke atas |
| Horizontal bar | Ranking produk, perbandingan aturan atau metrik sejenis | Batang tumbuh dari kiri ke kanan |
| Line | Tren transaksi menurut tanggal/waktu | Garis terbentuk dari kiri ke kanan |
| Pie/donut | Distribusi transaksi per cluster atau komposisi kategori | Irisan terbentuk bertahap |
| Grouped bar | Perbandingan model pada metrik yang sama | Batang muncul bersama menurut kelompok |
| Scatter | Penyebaran cluster menggunakan koordinat/fitur yang benar-benar tersedia | Titik fade in ringan |
| Progress/metric bar | Proporsi atau nilai dalam rentang terdefinisi | Fill bertambah ke nilai aktual |

Gunakan Recharts ResponsiveContainer atau mekanisme responsif Recharts yang sesuai; parent chart harus memiliki tinggi terdefinisi/minimum. Rekomendasi tinggi chart desktop 300–360 px, mobile 240–300 px. Untuk ranking horizontal, tinggi chart mengikuti jumlah item agar label tidak bertumpuk.

Untuk bar/pie/donut, tetapkan animationDuration sekitar 1000 ms dan easing ease-out. Line sekitar 1200 ms. Jika preferensi pengurangan gerak aktif, nonaktifkan animasi chart. Terapkan animasi native Recharts pada komponen yang mendukungnya.

### 9.2 Palet chart

Gunakan warna model khusus ketika membandingkan algoritma. Untuk kategori cluster dalam satu model, gunakan palet asli berikut secara konsisten pada tabel, scatter, pie/donut, dan legenda.

| Kategori | Warna |
| --- | --- |
| Cluster seri pertama | #D96C92 (Mauve Chart) |
| Cluster seri kedua | #8A5A44 (Cinnamon Bar) |
| Cluster seri ketiga | #E8B4C4 (Blush Chart) |
| Seri tambahan bila diperlukan | #159A8C, #7C6BD9, #E79A2E, #55B8C7 |

Jumlah cluster, nama, dan identitasnya mengikuti output masing-masing model. Jangan menyiratkan cluster bernomor sama dari K-Means dan AH pasti bermakna sama. Jika jumlah kategori terlalu banyak, gunakan filter, tabel pendamping, dan legenda yang jelas. Gunakan label/marker selain warna, terutama untuk scatter.

Untuk grafik aturan asosiasi pada metrik sejenis, Confidence dapat menggunakan Mauve Chart dan Lift Cinnamon Bar sebagaimana desain awal. Gunakan grafik terpisah atau skala yang jelas untuk ukuran berbeda. Jangan menyamakan Confidence dalam persen dengan Lift sebagai rasio.

### 9.3 Standar visual chart

- Bar memiliki sudut luar membulat 6–8 px dan baseline nol untuk perbandingan jumlah. Track bar dekoratif memakai Track Cream/Blush jika relevan.
- Donut menyisakan ruang tengah untuk total atau label ringkasan; tampilkan legenda berisi kategori, nilai dan persentase.
- Tooltip dan legenda menggunakan Inter. Label sumbu sekitar 13–14 px dengan warna Muted Cocoa. Axis tidak berhimpitan dengan caption atau card.
- Gunakan gridline tipis hangat secukupnya. Hindari chart 3D, perspektif, glow berlebih, dan gradien yang mengaburkan nilai.
- Sediakan judul yang menjelaskan pertanyaan bisnis, rentang tanggal/filter aktif, unit, dan denominasi persentase. Bila diperlukan, tampilkan tabel data pendamping.
- Gunakan data backend aktual. Untuk aturan asosiasi, jumlah transaksi/hitungan harus berasal dari denominator dataset yang sama. Jangan menyulap persentase confidence menjadi peluang penjualan yang dijamin.
- Grafik evaluasi hanya membandingkan metrik yang sebanding. Silhouette yang lebih tinggi dan Davies–Bouldin yang lebih rendah dapat mendukung interpretasi pengelompokan pada data serta preprocessing yang setara. Asosiasi menggunakan support, confidence, lift dan metrik lain yang tersedia dalam artefak.
- Jika data kosong, tampilkan empty state; jika semua nilai nol, jelaskan bahwa nilai nol memang hasil data.
- Setiap chart memiliki ringkasan teks singkat yang menyampaikan inti hasil. Pastikan informasi juga dapat dibaca tanpa tooltip.

## 10. Standar setiap halaman

Rincian semua layar dan kontrak input/output akan dikunci di PRD. Bagian ini menjaga konsistensi komposisi halaman.

| Halaman | Komposisi visual dan tujuan |
| --- | --- |
| Landing page | Hero dengan foto bakery yang relevan, headline Georgia, CTA "Buka dashboard", ringkasan fungsi, cara penggunaan. Akses publik. |
| Dashboard | Header, filter periode bila data mendukung, KPI cards, chart transaksi dan produk, ringkasan insight, tautan ke analisis. |
| Eksplorasi Dataset | Informasi sumber dataset, ringkasan kolom, pencarian/filter, tabel data dan ringkasan per transaksi. |
| Pola Belanja | Tab Profil kelompok, Input manual, Simulasi keranjang, Unggah file; pemilih metode K-Means/AH; form dan hasil bersebelahan di desktop. |
| Rekomendasi Produk | Tab Pola pembelian, Satu keranjang, Banyak keranjang, Paket produk; pilihan ECLAT/FP-Growth saat relevan; daftar produk dan penjelasan hasil. |
| Model Analytics | Tab Clustering dan Asosiasi, penjelasan algoritma, informasi fitur/konfigurasi, tabel metrik, grafik pembanding yang relevan, dan interpretasi. |

Pada detail cluster, tampilkan nama dan karakteristik cluster serta asal model. Pada hasil asosiasi, gunakan kartu penjelasan, produk rekomendasi, dan alasan sederhana. Hasil batch memiliki format tabel yang dapat dibaca dan ringkasan. Ketika perbandingan dua metode diperlukan, gunakan panel dengan ukuran setara atau satu tabel perbandingan; gunakan warna algoritma yang telah ditetapkan.

Landing page tidak memerlukan login. Pengguna dapat langsung masuk dashboard, menelusuri dataset, dan membuka fitur analisis sesuai navigasi.

## 11. Status aplikasi dan umpan balik

Setiap area data dan interaksi utama menyediakan keadaan berikut.

| State | Tampilan | Contoh pesan atau aksi |
| --- | --- | --- |
| Idle | Form/panel awal dengan panduan singkat | "Isi karakteristik transaksi untuk memulai." |
| Loading | Skeleton kartu, tabel/chart; spinner hanya pada aksi yang sedang berjalan | "Memproses transaksi..." |
| Success | Hasil aktual, ikon check, aksen mint | "Analisis selesai. 3 transaksi berhasil diproses." |
| Empty | Ikon sederhana, konteks, dan tindakan yang relevan | "Belum ada aturan yang sesuai dengan keranjang ini." |
| Validation error | Pesan inline yang menunjuk input/baris bermasalah | "Jumlah item pada baris 3 harus lebih dari 0." |
| API/network error | Alert terlihat dengan aksi coba lagi | "Analisis belum berhasil. Coba lagi." |
| Disabled | Kontrol redup dan alasan jika perlu | "Pilih produk terlebih dahulu." |

Pesan contoh di atas menggambarkan gaya UI. Jumlah, baris, dan batas validasi yang sebenarnya berasal dari hasil backend dan schema input.

- Pada loading, pertahankan dimensi panel untuk menghindari layout shift. Jangan mengosongkan seluruh halaman jika hanya satu panel diperbarui.
- Ringkasan hasil, perubahan status, dan pesan kesalahan dapat diumumkan melalui aria-live atau role alert yang sesuai, tanpa mengganggu fokus.
- Jika tidak ada rekomendasi, jelaskan alasannya sesuai kondisi data/model. Jangan mengarang rekomendasi atau memaksa hasil.
- Jika file perlu diperbaiki, tandai baris dan kolom dengan pesan spesifik. Jaga input atau pilihan lain agar tidak hilang saat terjadi kesalahan.
- Berikan umpan balik unduhan. Tampilkan status selesai hanya setelah hasil tersedia.

## 12. Responsivitas dan aksesibilitas

### Breakpoint

| Lebar viewport | Aturan |
| --- | --- |
| ≥ 1200 px | Layout desktop, container maksimum 1280 px, workspace dua kolom |
| 980–1199 px | Grid lebih fleksibel, KPI 2–4 kolom sesuai ruang |
| 640–979 px | Workspace utama satu kolom, grid kartu dua kolom bila cukup |
| < 640 px | Menu mobile, form/tabel ringkasan satu kolom, gutter 16 px, tombol utama mudah dijangkau |

Pada layar sempit, letakkan hasil tepat di bawah input, gunakan chart responsif, tabel scroll internal, dan tab yang dapat dibungkus atau digulir. Uji pada lebar 360, 768, 1024, dan 1440 px serta zoom browser 200%. Pastikan popover, dropdown, tooltip, dan dialog tetap dapat digunakan.

### Standar aksesibilitas

- Navigasi keyboard lengkap melalui Tab/Shift+Tab, Enter/Space sesuai kontrol dan Escape untuk menutup modal/menu.
- Focus ring terlihat dan kontras. Jangan menghapus outline tanpa pengganti.
- Label terhubung dengan input; field yang salah menggunakan aria-invalid dan deskripsi yang sesuai.
- Target tindakan sentuh diutamakan berukuran minimum 44 × 44 px.
- Gunakan kontras dan tanda nonwarna untuk status, cluster, serta algoritma.
- Foto produk memiliki alt yang menggambarkan produk; ornamen dekoratif menggunakan alt kosong/aria-hidden.
- Tampilkan label yang mudah dimengerti untuk ikon aksi.
- Hormati reduced motion pada CSS, Motion, dan Recharts; tampilkan nilai akhir langsung jika animasi dinonaktifkan.
- Hindari perpindahan fokus mendadak ketika data masuk. Pastikan pembaca layar dapat mengenali hasil dan status penting.

## 13. Standar konten dan format data

Gunakan Bahasa Indonesia yang singkat, ramah, dan informatif. Pertahankan nama produk sebagaimana katalog/dataset; terapkan normalisasi yang sesuai backend. Nama algoritma ditulis konsisten: K-Means, Agglomerative Hierarchical (AH), ECLAT, FP-Growth.

| Istilah teknis | Bahasa UI yang lebih mudah |
| --- | --- |
| Transaction Clustering | Pola Belanja |
| Cluster | Kelompok transaksi |
| Association Rules | Pola Pembelian |
| Product Recommendation | Rekomendasi Produk |
| Bundle Recommendation | Paket Produk |
| Support | Persentase dari seluruh transaksi yang memuat kombinasi |
| Confidence | Persentase transaksi dengan produk awal yang juga memuat produk pasangan |
| Lift | Kelipatan kemunculan bersama dibanding frekuensi produk pasangan secara umum |

Nama teknis support, confidence, dan lift tetap tersedia pada Model Analytics, tooltip, atau detail aturan. Pada halaman pengguna awam, utamakan penjelasan sederhana dan denominator yang jelas, misalnya "12 dari 20 transaksi yang membeli Pastry juga membeli Coffee". Contoh tersebut bersifat ilustratif.

Format angka dengan locale id-ID: titik sebagai pemisah ribuan, koma sebagai desimal, dan persen jika satuannya proporsi. Gunakan Intl.NumberFormat dengan opsi presisi yang sesuai. Lift ditampilkan sebagai rasio, misalnya 1,20×, bukan persen. Tanggal dan jam menggunakan format konsisten (dd/MM/yyyy HH.mm) di UI; validasi dan format pertukaran data mengikuti schema backend. Nilai yang tidak tersedia diberi tanda "—" disertai keterangan bila diperlukan.

Teks tombol memakai kata kerja, misalnya "Analisis transaksi", "Cari rekomendasi", "Unduh hasil". Nama menu memakai frasa yang jelas. Hindari klaim seperti "akurasi 100%" pada clustering atau "pasti meningkatkan penjualan" pada rekomendasi. Jangan tampilkan angka ilustrasi sebagai hasil nyata.

## 14. Panduan implementasi dan pemeriksaan

### 14.1 Struktur referensi proyek

Struktur ini menjadi usulan lokasi implementasi sesuai folder tubes_ildat yang direncanakan. Sesuaikan dengan proyek yang telah ada ketika development dimulai.

```text
tubes_ildat/
├── docs/
│   ├── DESIGN.md
│   └── PRD.md                         # disusun pada tahap berikutnya
├── dataset/
├── notebooks/
├── models/
│   ├── kmeans/
│   ├── agglomerative/
│   ├── eclat/
│   └── fpgrowth/
├── frontend/
│   ├── public/
│   │   └── images/
│   └── src/
│       ├── app/
│       │   ├── layout.tsx
│       │   ├── page.tsx
│       │   ├── dashboard/
│       │   ├── dataset/
│       │   ├── clustering/
│       │   ├── association/
│       │   └── model-analytics/
│       ├── components/
│       │   ├── ui/                    # tombol, input, alert, badge
│       │   ├── layout/                # navbar, shell, page header
│       │   ├── charts/
│       │   └── features/
│       ├── styles/
│       │   ├── globals.css
│       │   └── tokens.css
│       └── lib/                       # API client, formatter
└── backend/
    ├── app.py
    ├── routes/
    ├── services/
    └── utils/
```

### 14.2 Contoh token CSS

Gunakan nilai persis yang didefinisikan pada palet awal; contoh di bawah menunjukkan cara menghubungkan token semantik dengan komponen. Saat implementasi, lengkapi token warna, font, radius, dan spacing berdasarkan seluruh frontmatter.

```css
:root {
  --color-primary: #e85d8a;
  --color-primary-dark: #c93f6f;
  --color-primary-wine: #8f2f58;
  --color-secondary: #f2765c;
  --color-heading: #2b211d;
  --color-text: #65534b;
  --color-text-muted: #74645d;
  --color-vanilla: #fffaf2;
  --color-peach: #fff4e8;
  --color-lilac: #fdf7ff;
  --color-well: #fff7ef;
  --color-card: rgba(255, 255, 255, 0.84);
  --gradient-primary: linear-gradient(
    135deg, var(--color-primary), var(--color-secondary)
  );
  --gradient-primary-dark: linear-gradient(
    135deg, var(--color-primary-wine), var(--color-primary-dark)
  );

  --font-heading: Georgia, Cambria, "Times New Roman", serif;
  --font-ui: var(--font-inter, Inter), system-ui, sans-serif;
  --radius-control: 16px;
  --radius-card-small: 20px;
  --radius-card: 28px;
  --radius-hero: 34px;
  --radius-pill: 999px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --shadow-card: 0 18px 44px rgba(91, 56, 40, 0.11);
  --shadow-cta: 0 16px 34px rgba(232, 93, 138, 0.28);
  --transition-hover: 200ms ease-out;
}

.buttonPrimary {
  min-height: 50px;
  padding: 0 24px;
  background: var(--gradient-primary);
  color: var(--color-heading);
  font: 600 0.9375rem/1.4 var(--font-ui);
  border: 0;
  border-radius: var(--radius-pill);
  box-shadow: var(--shadow-cta);
  transition: transform var(--transition-hover),
              box-shadow var(--transition-hover);
}

@media (hover: hover) {
  .buttonPrimary:not(:disabled):hover {
    transform: translateY(-2px);
    box-shadow: 0 16px 34px rgba(232, 93, 138, 0.40);
  }
}

.buttonPrimary:focus-visible {
  outline: 2px solid var(--color-primary-dark);
  outline-offset: 2px;
}

.buttonPrimary:disabled {
  background: #f0e3da;
  color: #74645d;
  box-shadow: none;
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .buttonPrimary {
    transition: none;
  }
  .buttonPrimary:not(:disabled):hover {
    transform: none;
  }
}
```

Untuk animasi React, gunakan MotionConfig reducedMotion="user" di pembungkus interaktif. Page transition menargetkan wrapper konten; komponen chart secara terpisah menggunakan prop animationDuration, animationEasing, dan kontrol isAnimationActive sesuai API Recharts serta versi yang terpasang. Inter dimuat melalui next/font atau file font lokal yang dibundel dengan aplikasi dan dihubungkan ke --font-inter.

### 14.3 Checklist review sebelum pengembangan dinyatakan selesai

- [ ] Nama Bakalytics dan identitas merek konsisten pada halaman dan navigasi.
- [ ] Semua komponen memakai token palet asli, warna perannya jelas, dan kontras memadai.
- [ ] H1/H2 Georgia, kontrol Inter, ukuran typography dan radius sesuai sistem.
- [ ] Floating navbar, hover tombol serta hover kartu interaktif seragam.
- [ ] Setiap menu baru menampilkan animasi masuk halus tanpa mengganggu penggunaan.
- [ ] Bar/pie/donut dan chart lain beranimasi sesuai aturan, dengan label dan nilai yang dapat dibaca.
- [ ] Grafik, tabel, form, dan kartu tidak terpotong pada desktop, tablet, atau mobile.
- [ ] Loading, empty, success, validation error, API error, dan disabled state tersedia pada alur relevan.
- [ ] Navigasi keyboard, preferensi pengurangan gerak, focus ring dan label aksesibel diperiksa.
- [ ] Data yang ditampilkan berasal dari dataset dan artefak model aktual.
- [ ] Simulasi keranjang, input manual, dan upload mengikuti fitur model yang terkonfirmasi.
- [ ] Hasil clustering serta rekomendasi dapat dipahami pengguna melalui bahasa sederhana.
- [ ] Halaman awal dan fitur analisis dapat diakses tanpa halaman login pada versi awal.

### 14.4 Keputusan desain dan hal yang masih akan ditetapkan

| Telah disetujui | Menunggu implementasi / PRD |
| --- | --- |
| Next.js, TypeScript, Flask, Motion dan Recharts | Versi dependency yang kompatibel dengan artefak model |
| Palet asli, hover, floating navbar | Logo/foto/icon aset final sesuai merek |
| Georgia dan Inter, token radius dan spacing | Detail fitur training dan cara preprocessing tiap model |
| Responsif, status aplikasi, akses tanpa login | Schema upload, hasil inferensi AH, profil cluster, aturan asosiasi, dan kontrak API |
| Animasi chart dan konten, preferensi reduced motion | Nilai evaluasi dan hasil berdasarkan notebook asli |

Dokumen ini merupakan acuan visual dan interaksi Bakalytics untuk versi awal. PRD akan memperjelas alur bisnis, fungsi per menu, struktur input, penanganan data, output, dan kriteria penerimaan. Perbarui versi dokumen jika ada keputusan desain baru selama pengembangan.
