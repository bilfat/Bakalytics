---
title: Bakalytics — Deskripsi Aplikasi dan Alur Pengguna
version: "1.0"
status: Rancangan konseptual sebelum PRD
locale: id-ID
---

# Bakalytics

**Deskripsi Aplikasi, Fitur, dan Alur Pengguna**

*Better Insights, Better Baskets.*

Tugas Besar Ilmu Data Lanjut — Studi kasus The Bread Basket

> Dokumen ini menjelaskan kebutuhan pengguna, ruang lingkup, fungsi setiap menu dan hubungan antarfitur dari awal penggunaan sampai hasil analisis. Rancangan visual mengacu pada DESIGN.md versi 1.0 yang telah disetujui. Dokumen ini menjadi dasar pembahasan sebelum penyusunan PRD.md.

**Status rancangan**

Struktur website dan arah desain sudah disepakati. Keempat ZIP model dikumpulkan oleh kelompok, tetapi isi artefak, notebook, serta dataset aktual belum diperiksa dalam penyusunan dokumen ini. Angka, format kolom, dan nama kelompok yang diberi tanda ilustrasi perlu disesuaikan dengan hasil pengolahan sebenarnya sebelum implementasi final.

## Daftar isi

1. [Pengertian aplikasi](#1-pengertian-aplikasi)
2. [Latar belakang dan tujuan](#2-latar-belakang-dan-tujuan)
3. [Target pengguna dan ruang lingkup](#3-target-pengguna-dan-ruang-lingkup)
4. [Sumber data dan algoritma](#4-sumber-data-dan-algoritma)
5. [Struktur menu website](#5-struktur-menu-website)
6. [Alur umum penggunaan](#6-alur-umum-penggunaan)
7. [Halaman Awal](#7-halaman-awal)
8. [Dashboard](#8-dashboard)
9. [Eksplorasi Dataset](#9-eksplorasi-dataset)
10. [Pola Belanja — Clustering](#10-pola-belanja--clustering)
11. [Rekomendasi Produk — Association Analysis](#11-rekomendasi-produk--association-analysis)
12. [Model Analytics](#12-model-analytics)
13. [Alur unggah file, validasi, dan unduhan](#13-alur-unggah-file-validasi-dan-unduhan)
14. [Hubungan antarfitur dan skenario pengguna](#14-hubungan-antarfitur-dan-skenario-pengguna)
15. [Arsitektur aplikasi dan penggunaan model](#15-arsitektur-aplikasi-dan-penggunaan-model)
16. [Hal yang perlu dipastikan sebelum PRD](#16-hal-yang-perlu-dipastikan-sebelum-prd)
17. [Ringkasan dan referensi](#17-ringkasan-dan-referensi)

---

## 1. Pengertian aplikasi

Bakalytics adalah aplikasi website analisis transaksi pembelian dan rekomendasi produk yang mengolah pola transaksi historis The Bread Basket. Nama Bakalytics berasal dari perpaduan kata *bakery* dan *analytics*.

Aplikasi memanfaatkan empat algoritma data mining yang telah dikerjakan secara terpisah oleh anggota kelompok melalui Google Colab. K-Means dan Agglomerative Hierarchical digunakan untuk mengelompokkan karakteristik transaksi pembelian. ECLAT dan FP-Growth digunakan untuk menemukan kombinasi produk yang sering muncul bersama serta menyusun aturan asosiasi untuk rekomendasi produk dan usulan paket.

Bakalytics menghadirkan hasil pengolahan tersebut ke dalam antarmuka website yang mudah digunakan. Pemilik toko dapat melihat informasi historis, menguji karakteristik transaksi baru, mensimulasikan keranjang, mengunggah banyak transaksi, dan memperoleh gagasan produk tambahan atau paket promosi. Mahasiswa dan dosen dapat menelusuri metode, konfigurasi, hasil, dan evaluasi model pada menu yang tersedia.

Website dirancang dengan bahasa sehari-hari, grafik yang informatif, dan penjelasan hasil. Detail teknis tetap dapat diakses pengguna yang ingin memahami bagaimana algoritma bekerja.

## 2. Latar belakang dan tujuan

### 2.1 Latar belakang

Setiap transaksi pembelian menyimpan informasi tentang barang yang dipilih pelanggan, kombinasi produk dalam keranjang, dan karakteristik waktu pembelian. Jika transaksi hanya dibaca sebagai catatan penjualan, informasi mengenai kebiasaan pembelian dan hubungan antarproduk sulit diketahui secara sistematis.

Clustering membantu menemukan kelompok transaksi dengan karakteristik yang serupa. Association rule mining membantu menemukan pola produk yang dibeli bersama. Kedua pendekatan tersebut dapat memberi masukan untuk keputusan operasional toko, seperti penawaran produk pelengkap, perencanaan promosi, serta pemahaman karakteristik belanja.

Bakalytics menyatukan hasil kedua studi kasus dalam satu website yang dapat digunakan tanpa mengharuskan pengguna memahami kode Python atau menjalankan Google Colab sendiri.

### 2.2 Studi kasus

| Studi kasus | Algoritma | Pertanyaan yang ingin dijawab |
| --- | --- | --- |
| Pengelompokan karakteristik transaksi pembelian pada The Bread Basket | K-Means dan Agglomerative Hierarchical | Transaksi ini memiliki karakteristik yang mirip dengan kelompok transaksi mana? |
| Analisis pola transaksi pembelian dan rekomendasi bundling produk pada The Bread Basket | ECLAT dan FP-Growth | Produk apa yang sering dibeli bersama dan layak dipertimbangkan sebagai produk tambahan atau paket? |

### 2.3 Tujuan aplikasi

1. Memvisualisasikan informasi transaksi historis melalui dashboard.
2. Membantu pengguna memahami struktur dataset yang digunakan untuk pengolahan data.
3. Menjelaskan karakteristik setiap kelompok transaksi.
4. Mengelompokkan transaksi baru melalui input manual, simulasi keranjang, dan unggah file.
5. Menelusuri pola pembelian dan memberikan rekomendasi produk yang relevan.
6. Memberikan usulan paket produk berdasarkan kombinasi yang ditemukan pada data historis.
7. Menampilkan informasi dan evaluasi keempat algoritma secara terpusat.
8. Memperlihatkan penerapan hasil training Colab pada website melalui backend Python tanpa menjalankan training ulang setiap kali pengguna melakukan analisis.

### 2.4 Manfaat

- Pemilik toko memperoleh gambaran pola transaksi serta alternatif kombinasi produk untuk dipertimbangkan.
- Kasir dapat mencari saran produk tambahan berdasarkan isi keranjang pelanggan.
- Mahasiswa dapat menguji hasil deployment dari keempat algoritma.
- Dosen dapat menilai konsistensi antara pengolahan di Colab dengan hasil analisis melalui website.

Rekomendasi bersifat pendukung keputusan. Pemilik usaha tetap mempertimbangkan ketersediaan stok, harga, biaya, dan konteks penjualan. Hubungan historis antarproduk tidak menjamin peningkatan penjualan di masa depan.

## 3. Target pengguna dan ruang lingkup

| Pengguna | Kebutuhan utama | Menu yang relevan |
| --- | --- | --- |
| Pemilik atau pengelola toko bakery | Memahami transaksi, kebiasaan pembelian, dan ide paket | Dashboard, Pola Belanja, Rekomendasi Produk |
| Kasir atau pegawai toko | Menganalisis isi keranjang dan memberikan saran pelengkap | Simulasi keranjang, Satu keranjang |
| Mahasiswa | Menguji model dan membandingkan hasil deployment | Pola Belanja, Rekomendasi Produk, Model Analytics |
| Dosen | Memahami data, fitur, algoritma, dan hasil evaluasi | Eksplorasi Dataset, Model Analytics, fitur pengujian |

### 3.1 Akses aplikasi

Versi awal diakses secara langsung tanpa login atau register. Pengguna membuka halaman publik, memilih Buka dashboard, kemudian dapat berpindah ke menu analisis sesuai kebutuhan.

Tidak ada akun pengguna, histori pribadi yang disimpan permanen, sistem kasir, pembayaran, pengelolaan stok, dan pengaturan harga otomatis dalam ruang lingkup versi awal.

### 3.2 Batas penggunaan

Bakalytics dilatih dan dibangun berdasarkan data historis The Bread Basket. Model dapat digunakan untuk menguji transaksi baru sepanjang inputnya kompatibel dengan fitur, preprocessing, katalog produk, dan domain data yang digunakan.

Walaupun konsep aplikasi berpotensi diadaptasi ke berbagai jenis toko, penggunaan pada bisnis dengan katalog yang benar-benar berbeda membutuhkan evaluasi, penyesuaian data, atau training/mining ulang pada tahap pengembangan tersendiri. Sebuah file transaksi baru yang diunggah untuk pengujian tidak otomatis mengganti dataset referensi, melatih ulang model, atau menghasilkan aturan asosiasi baru.

## 4. Sumber data dan algoritma

### 4.1 Dataset utama

Dataset acuan berasal dari [Bakery Sales Dataset — Akashdeep Kuila, Kaggle](https://www.kaggle.com/datasets/akashdeepkuila/bakery).

Data historis menjadi sumber untuk kegiatan berikut.

- ringkasan transaksi dan grafik dashboard
- tampilan eksplorasi data
- pembentukan fitur clustering
- pembentukan transaksi atau keranjang untuk asosiasi
- profil cluster, aturan asosiasi, dan evaluasi model.

Format data aktual, nama kolom asli, periode, jumlah baris, jumlah transaksi unik, jumlah produk, dan hasil preprocessing akan dicocokkan dengan file dataset serta notebook kelompok. Aplikasi akan menghitung atau mengambil angka tersebut dari sumber data yang terverifikasi.

### 4.2 Perbedaan baris produk, transaksi, dan fitur

Satu transaksi dapat memuat beberapa baris produk. Baris yang memiliki ID transaksi sama merupakan satu keranjang.

**Contoh ilustrasi data transaksi**
| ID transaksi | Produk | Waktu transaksi |
| --- | --- | --- |
| T001 | Coffee | 01/03/2017 09.15 |
| T001 | Bread | 01/03/2017 09.15 |
| T002 | Tea | 01/03/2017 13.20 |
| T002 | Cake | 01/03/2017 13.20 |

Contoh tersebut memiliki empat baris produk, dua transaksi unik, dan empat nama produk unik.

Setiap algoritma dapat memperoleh representasi yang berbeda dari dataset yang sama.

- Clustering mengubah satu transaksi menjadi sekumpulan fitur numerik atau kategori yang telah diproses. Contohnya jumlah item, jumlah jenis produk unik, jam transaksi, atau jenis hari jika benar-benar digunakan pada training.
- Asosiasi mengubah data menjadi kumpulan produk per transaksi. ECLAT dan FP-Growth menemukan produk yang sering muncul bersama dan aturan hubungan antarproduk.

Jadi, tidak semua kolom dataset perlu menjadi kolom input pengguna. Input harus mengikuti informasi yang diperlukan untuk membentuk fitur yang digunakan model.

### 4.3 Empat algoritma dan anggota kelompok

| Anggota kelompok | Kategori | Algoritma | Peran dalam Bakalytics |
| --- | --- | --- | --- |
| Fatiya Nuruzzakiyah | Clustering | K-Means | Mengelompokkan transaksi berdasarkan kedekatan dengan pusat cluster yang sudah terbentuk. |
| Ranesi Paulina Simbolon | Clustering | Agglomerative Hierarchical (AH/HAC) | Membentuk kelompok secara hierarkis berdasarkan kemiripan transaksi. |
| Muhammad Nabil Al Fatih | Asosiasi | ECLAT | Menemukan frequent itemsets menggunakan representasi ID transaksi dan irisan himpunan ID. |
| Kharomah Lusiana | Asosiasi | FP-Growth | Menemukan frequent itemsets menggunakan struktur FP-tree. |

K-Means dapat menerima fitur baru melalui fungsi prediksi model yang telah dilatih. Agglomerative standar Scikit-learn tidak memiliki fungsi predict untuk transaksi baru. Apabila artefak AH mendukungnya, Bakalytics akan mengikuti pendekatan nearest neighbor seperti pada hands-on dosen, yaitu menetapkan label cluster referensi terdekat setelah preprocessing yang sama. Ini merupakan strategi inferensi tambahan. Cara pemilihan tetangga dan data referensinya harus dicocokkan dengan notebook.

ECLAT dan FP-Growth menghasilkan frequent itemsets dan aturan asosiasi. Untuk versi awal, sistem mencocokkan isi keranjang atau pilihan produk dengan aturan yang telah dihasilkan saat pengolahan data. Mining ulang saat pengguna mencari rekomendasi berada di luar rancangan utama.

---

## 5. Struktur menu website

Website terdiri dari satu halaman publik dan lima menu aplikasi. Menu utama berada pada floating navbar, sedangkan subfitur berada pada tab di halaman terkait.

```text
Bakalytics
│
├── Halaman Awal (Landing Page)
│   ├── Tentang aplikasi
│   ├── Cara penggunaan
│   └── Buka dashboard
│
├── Dashboard
│   ├── Ringkasan transaksi historis
│   ├── Filter periode dan jenis hari
│   ├── Grafik dan insight
│   └── Akses cepat menuju analisis
│
├── Eksplorasi Dataset
│   ├── Informasi dataset
│   ├── Baris produk
│   └── Ringkasan transaksi
│
├── Pola Belanja (Transaction Clustering)
│   ├── Profil kelompok
│   ├── Input manual
│   ├── Simulasi keranjang
│   └── Unggah file
│
├── Rekomendasi Produk (Association Analysis)
│   ├── Pola pembelian
│   ├── Satu keranjang
│   ├── Banyak keranjang
│   └── Paket produk
│
└── Model Analytics
    ├── Clustering (K-Means dan AH)
    └── Asosiasi (ECLAT dan FP-Growth)
```

### 5.1 Fungsi setiap menu

| Menu | Tujuan utama | Hasil yang dilihat pengguna |
| --- | --- | --- |
| Halaman Awal | Mengenalkan aplikasi dan cara memulai | Informasi singkat, tombol Buka dashboard |
| Dashboard | Memahami kondisi data historis secara umum | KPI, grafik, ringkasan pola |
| Eksplorasi Dataset | Menelusuri dataset acuan | Informasi dataset, tabel baris produk dan keranjang |
| Pola Belanja | Memahami kelompok transaksi dan menguji transaksi baru | Profil cluster, label dan interpretasi kelompok, tabel batch |
| Rekomendasi Produk | Memahami hubungan produk serta mendapatkan saran | Aturan pembelian, produk tambahan, pilihan paket dan alasan |
| Model Analytics | Menjelaskan konfigurasi, hasil, dan evaluasi model | Informasi fitur, parameter, metrik, grafik, perbandingan algoritma |

Unduh hasil, pesan validasi, dan perbandingan model ditempatkan pada fitur yang membutuhkannya. Semua itu merupakan bagian alur pada halaman terkait, sehingga pengguna tidak perlu berpindah ke menu khusus hanya untuk melihat hasil.

## 6. Alur umum penggunaan

```text
Buka Bakalytics
      ↓
Halaman Awal (tanpa login)
      ↓
Buka dashboard
      ↓
Pilih tujuan pengguna
      ├── Memahami data historis
      │   └── Dashboard / Eksplorasi Dataset
      ├── Menguji karakteristik transaksi
      │   └── Pola Belanja
      ├── Menemukan pasangan produk atau paket
      │   └── Rekomendasi Produk
      └── Mendalami metode dan evaluasi
          └── Model Analytics
      ↓
Masukkan pilihan/input bila diperlukan
      ↓
Validasi dan proses melalui backend
      ↓
Hasil berupa ringkasan, kartu, tabel, grafik, dan alasan
      ↓
Tinjau hasil / ubah input / unduh hasil / buka menu lain
```

Pengguna tidak perlu mengikuti semua menu secara berurutan. Dashboard menjadi titik awal yang membantu menemukan fitur sesuai kebutuhan. Eksplorasi Dataset dan Model Analytics dapat dibuka kapan saja untuk memahami konteks data dan metode.

### 6.1 Data yang digunakan pada setiap alur

| Jenis data | Sumber | Pemanfaatan |
| --- | --- | --- |
| Data historis | Dataset acuan dan hasil preprocessing | Dashboard, Eksplorasi Dataset, profil cluster, evaluasi |
| Data model | Artefak training dan mining | Inferensi clustering, rekomendasi, aturan dan informasi model |
| Data pengujian | Input manual, simulasi, CSV atau Excel pengguna | Analisis transaksi/keranjang baru dalam sesi pengguna |

Filter dashboard hanya mengubah tampilan statistik yang sedang ditinjau. Filter rekomendasi menyaring aturan tersimpan. Keduanya tidak mengubah parameter model hasil training secara otomatis.

---

## 7. Halaman Awal

### 7.1 Tujuan

Halaman Awal merupakan halaman publik untuk mengenalkan Bakalytics dan mengarahkan pengguna memasuki aplikasi dengan mudah.

### 7.2 Isi halaman

- **Navbar publik** — logo Bakalytics, Tentang aplikasi, Cara penggunaan, tombol Buka dashboard.
- **Hero** — judul yang menjelaskan manfaat aplikasi, ilustrasi atau foto bakery, tagline, dan tombol utama.
- **Tentang aplikasi** — penjelasan singkat analisis pola belanja dan rekomendasi produk.
- **Fitur utama** — Dashboard, Pola Belanja, Rekomendasi Produk, dan informasi model.
- **Cara penggunaan** — tiga langkah sederhana, yaitu pilih fitur, masukkan transaksi atau pilihan produk, kemudian baca hasil.
- **Footer** — identitas Bakalytics, studi kasus The Bread Basket, dan konteks Tugas Besar Ilmu Data Lanjut.

### 7.3 Alur pengguna

1. Pengguna membuka website Bakalytics.
2. Pengguna membaca tujuan dan manfaat aplikasi.
3. Pengguna menekan Buka dashboard.
4. Sistem mengarahkan pengguna menuju Dashboard tanpa meminta akun.
5. Pengguna memilih menu sesuai kebutuhan.

**Output**

Akses ke halaman Dashboard dan pemahaman awal mengenai fungsi aplikasi.

**Tombol utama**

Buka dashboard.

---

## 8. Dashboard

### 8.1 Tujuan

Dashboard menampilkan gambaran umum dataset historis The Bread Basket. Pengguna dapat memahami ukuran data, kebiasaan waktu pembelian, produk populer, dan konteks awal sebelum menjalankan analisis.

### 8.2 Isi halaman

| Bagian | Informasi yang ditampilkan |
| --- | --- |
| Header | Ringkasan transaksi dan periode data |
| Filter | Rentang tanggal, jenis hari (semua, hari kerja, akhir pekan) jika tersedia |
| KPI 1 | Jumlah transaksi unik |
| KPI 2 | Jumlah jenis produk unik |
| KPI 3 | Rata-rata item per transaksi |
| KPI 4 | Periode data yang sedang ditampilkan |
| Grafik 1 | Jumlah transaksi menurut hari/tanggal, jika data waktu tersedia |
| Grafik 2 | Jumlah transaksi menurut kategori waktu, misalnya pagi, siang, sore, malam |
| Grafik 3 | Produk paling sering muncul dalam transaksi |
| Ringkasan insight | Penjelasan singkat dari angka dan grafik |
| Akses cepat | Jelajahi dataset, analisis keranjang, cari rekomendasi |

KPI menghitung data yang konsisten dengan filter yang aktif. Jumlah transaksi menggunakan ID transaksi unik. Produk populer sebaiknya menggunakan jumlah transaksi yang memuat produk tersebut, dengan satuan metrik yang dituliskan. Jika menggunakan jumlah unit atau baris produk, label grafik harus menjelaskan perbedaannya.

### 8.3 Alur pengguna

1. Pengguna membuka Dashboard dari halaman awal atau navbar.
2. Sistem menampilkan ringkasan dataset pada periode tersedia.
3. Pengguna dapat memilih periode dan jenis hari.
4. Pengguna menekan Terapkan filter.
5. Backend menyaring data, lalu menghitung ulang KPI dan grafik untuk subset transaksi yang dipilih.
6. Frontend menampilkan ringkasan baru, tooltip, dan insight.
7. Pengguna dapat mereset filter atau membuka menu lain.

**Input**

Periode dan jenis hari (opsional).

**Output**

KPI hasil filter, chart terbarui, informasi jumlah transaksi, dan ringkasan temuan.

### 8.4 Contoh penjelasan

> Dari 100 transaksi pada periode contoh, 48 transaksi berlangsung pada pagi hari dan 50 transaksi memuat Coffee.

Angka itu adalah ilustrasi alur. Satu transaksi dapat memuat beberapa produk, sehingga jumlah kemunculan produk pada seluruh kategori dapat melebihi jumlah transaksi.

Jika periode tidak berisi data, tampilkan pesan bahwa tidak ada transaksi pada rentang tersebut dan sediakan Reset filter. Jangan menampilkan angka dari periode sebelumnya sebagai hasil filter baru.

---

## 9. Eksplorasi Dataset

### 9.1 Tujuan dan perbedaan dari Dashboard

Eksplorasi Dataset memungkinkan pengguna melihat data referensi secara lebih terperinci. Dashboard menyajikan ringkasan dan visualisasi, sedangkan Eksplorasi Dataset membantu memeriksa data, kolom, dan susunan transaksi yang mendasari analisis.

Menu ini tidak digunakan untuk mengunggah transaksi pengujian model. Pengujian file ditempatkan pada Pola Belanja atau Rekomendasi Produk menurut tujuan analisis.

### 9.2 Informasi dataset

Bagian atas memuat informasi berikut.

- nama dan sumber dataset, termasuk tautan Kaggle
- periode data
- jumlah baris produk dan transaksi unik
- jumlah jenis produk
- daftar kolom asli beserta arti, tipe, dan contoh nilai yang benar
- ringkasan preprocessing, misalnya penanganan nilai kosong atau duplikasi jika dilakukan, dan perbedaan data raw dengan data processed.

Informasi diambil dari dataset dan catatan preprocessing sebenarnya. Rincian fitur yang dipakai setiap model dijelaskan di Model Analytics.

### 9.3 Tab Baris produk

**Isi**

Tabel data per baris produk, pencarian nama produk atau ID transaksi, filter waktu/periode jika tersedia, pagination dan pengurutan kolom. Kolom sesungguhnya mengikuti dataset yang disepakati.

**Alur**
1. Pengguna membuka Eksplorasi Dataset.
2. Sistem menampilkan informasi dataset dan tabel baris produk.
3. Pengguna mengetik kata kunci produk atau ID transaksi, atau menggunakan filter.
4. Backend mengembalikan data yang cocok beserta jumlah data.
5. Pengguna menelusuri baris, halaman berikutnya, atau membuka detail transaksi.

**Output**

Daftar baris data historis hasil pencarian/filter.

### 9.4 Tab Ringkasan transaksi

**Isi**

Satu baris per ID transaksi, daftar produk dalam keranjang, jumlah item atau jenis produk bila dapat dihitung, dan waktu transaksi.

**Alur**
1. Pengguna memilih Ringkasan transaksi atau Lihat per transaksi.
2. Sistem mengelompokkan baris berdasarkan ID transaksi menggunakan definisi transaksi yang konsisten dengan preprocessing.
3. Pengguna mencari ID atau produk.
4. Sistem menampilkan keranjang yang memenuhi pencarian berikut seluruh isi keranjangnya. Pencarian produk pada mode ini tidak menghapus produk lain dalam transaksi yang sama.
5. Pengguna memilih salah satu transaksi untuk melihat ringkasan.

**Contoh output ilustrasi**
| ID transaksi | Isi keranjang | Jenis produk unik | Waktu |
| --- | --- | ---: | --- |
| T001 | Coffee, Bread | 2 | 01/03/2017 09.15 |
| T002 | Tea, Cake | 2 | 01/03/2017 13.20 |

**Hasil akhir menu**

Pengguna memahami perbedaan baris produk dan transaksi, melihat data referensi, serta mengetahui sumber dan struktur data.

---

## 10. Pola Belanja — Clustering

### 10.1 Tujuan

Pola Belanja membantu pengguna mengetahui kelompok karakteristik transaksi dan menguji satu atau beberapa transaksi baru menggunakan K-Means dan Agglomerative Hierarchical.

Satuan analisisnya adalah **transaksi**, bukan pelanggan individu, kecuali dataset dan metode di kemudian hari memang memiliki identitas pelanggan serta menghasilkan segmentasi pelanggan. Keluaran cluster menunjukkan kemiripan karakteristik sebuah keranjang dengan profil transaksi pada model.

### 10.2 Pemilihan metode

Pengguna dapat memilih K-Means, Agglomerative Hierarchical, atau kedua algoritma untuk dibandingkan dalam fitur pengujian.

- Jika memilih satu metode, hasil menampilkan cluster dari metode tersebut.
- Jika memilih keduanya, sistem menampilkan hasil masing-masing model secara berdampingan untuk transaksi yang sama.
- Nomor cluster dari satu algoritma tidak otomatis memiliki makna yang identik dengan nomor cluster dari algoritma lain. Perbandingan menggunakan karakteristik dan profil hasil.

### 10.3 Tab Profil kelompok

Profil kelompok menampilkan interpretasi cluster yang terbentuk saat training. Pengguna dapat memahami ciri kelompok sebelum mencoba transaksi baru.

**Isi halaman**
- pilihan algoritma
- jumlah transaksi referensi dan jumlah cluster
- grafik distribusi jumlah/persentase transaksi per cluster
- kartu profil setiap cluster, meliputi label, nama interpretatif, ciri fitur utama dan contoh transaksi
- grafik karakteristik cluster berdasarkan fitur yang tersedia
- tombol Analisis transaksi untuk membuka pengujian.

**Alur pengguna**
1. Buka tab Profil kelompok.
2. Pilih K-Means atau AH.
3. Sistem memuat ringkasan hasil clustering dari artefak yang sesuai.
4. Pengguna melihat distribusi dan memilih cluster untuk membaca cirinya.
5. Pengguna dapat memilih Analisis transaksi untuk beralih ke Input manual atau Simulasi keranjang.

**Contoh profil ilustrasi**
| Nama kelompok contoh | Jumlah | Karakteristik contoh |
| --- | ---: | --- |
| Belanja ringkas | 50 | Keranjang dengan sedikit jenis produk |
| Belanja kombinasi | 35 | Keranjang dengan dua atau tiga jenis produk |
| Belanja beragam | 15 | Keranjang dengan variasi produk yang lebih banyak |

Total 100 transaksi pada contoh. Jumlah cluster, nama, profil, dan definisi kelompok sebenarnya harus diturunkan dari hasil model, bukan ditetapkan dari contoh di atas.

**Output**

Distribusi visual, profil kelompok, dan interpretasi karakteristik.

### 10.4 Tab Input manual — Single Prediction

#### A. Tujuan

Menguji satu transaksi dengan mengisi informasi yang dibutuhkan oleh model secara langsung. Fitur ini mengikuti konsep single prediction pada hands-on.

#### B. Input

| Kolom ilustratif | Contoh | Keterangan |
| --- | --- | --- |
| Jumlah item | 3 | Total item sesuai definisi fitur training |
| Jumlah jenis produk unik | 2 | Banyaknya jenis produk berbeda |
| Jam transaksi | 09.15 | Informasi jam jika digunakan model |
| Jenis hari | Hari kerja | Informasi hari jika digunakan model |
| Algoritma | K-Means, AH, atau Kedua metode | Memilih model pengujian |

**Perhatian**

Empat contoh fitur di atas bersumber dari rancangan awal. Form final harus mengikuti fitur, urutan, tipe, encoding, scaling, dan preprocessing setiap notebook. Jika kedua model memakai fitur berbeda, tampilan membentuk fitur yang diperlukan masing-masing dari input yang tersedia atau menampilkan field tambahan yang relevan.

#### C. Alur pengguna

1. Pengguna memilih Input manual.
2. Pengguna mengisi nilai karakteristik transaksi.
3. Pengguna memilih algoritma.
4. Pengguna menekan Analisis transaksi.
5. Sistem memvalidasi data, misalnya jumlah item positif dan jumlah jenis unik tidak melebihi jumlah item apabila dua fitur tersebut memang digunakan.
6. Backend membentuk fitur sesuai pipeline training dan menerapkan scaler/encoder yang telah disimpan jika ada.
7. Backend menentukan cluster dengan strategi inferensi yang sesuai untuk tiap algoritma.
8. Sistem menampilkan hasil beserta karakteristik dan interpretasi cluster.
9. Pengguna dapat mengubah input, melakukan analisis ulang, atau membandingkan metode.

#### D. Output

- nama model yang digunakan
- nomor cluster dan nama yang mudah dipahami jika profil interpretatif tersedia
- ringkasan fitur transaksi yang dianalisis
- deskripsi ciri cluster
- pencocokan karakteristik transaksi dengan profil kelompok yang tersedia
- hasil kedua algoritma bila dipilih
- visualisasi posisi transaksi terhadap kelompok jika representasi koordinat yang valid tersedia.

**Contoh hasil ilustrasi**

K-Means memberi label cluster 1, dengan profil contoh Belanja kombinasi. Keranjang memiliki 3 item dan 2 jenis produk. Deskripsi hasil mengaitkan ciri transaksi dengan profil model. Penentuan cluster tetap berdasarkan inferensi dan seluruh fitur training.

### 10.5 Tab Simulasi keranjang

#### A. Tujuan

Memudahkan pengguna menguji transaksi dengan memilih produk seperti menyusun keranjang belanja. Sistem otomatis menghitung fitur yang diperlukan dari isi keranjang dan informasi tambahan. Fitur ini menggunakan model clustering yang sama dengan Input manual.

#### B. Isi halaman dan input

- daftar produk yang berasal dari katalog/dataset acuan dengan pencarian nama produk
- kartu/daftar produk yang dapat ditambah atau dikurangi jumlahnya
- ringkasan produk yang dipilih, jumlah unit, dan jumlah jenis unik jika sesuai model
- tanggal, jam atau input tambahan apabila dibutuhkan untuk membentuk fitur
- pilihan metode dan tombol Analisis keranjang
- kartu hasil kelompok transaksi.

Coffee, Bread, dan Cake pada mockup hanyalah contoh. Pengguna dapat memilih produk lain dari katalog yang tersedia. Jika model menggunakan identitas produk tertentu atau encoding produk, hanya produk yang dapat ditransformasikan dengan benar yang dipakai. Apabila model hanya menggunakan agregat jumlah/waktu, nama produk baru mungkin secara teknis tidak diperlukan oleh model. Untuk versi awal, simulasi menggunakan katalog historis untuk menjaga konsistensi. Dukungan produk bebas perlu ditetapkan setelah notebook diperiksa.

#### C. Alur pengguna

1. Pengguna membuka Simulasi keranjang.
2. Pengguna mencari produk dan menambahkannya dengan tombol (+).
3. Pengguna menyesuaikan jumlah menggunakan (+) atau (−).
4. Sistem memperbarui ringkasan keranjang secara otomatis.
5. Pengguna mengisi informasi transaksi tambahan yang diperlukan dan memilih metode.
6. Pengguna menekan Analisis keranjang.
7. Backend membentuk fitur sesuai notebook, memvalidasi, lalu menjalankan pipeline yang sama dengan Input manual.
8. Pengguna melihat cluster, profil kelompok, dan alasan interpretatif.
9. Pengguna dapat mengubah keranjang dan membandingkan perubahan hasil.

#### D. Contoh simulasi ilustrasi

| Produk | Jumlah |
| --- | ---: |
| Coffee | 2 |
| Bread | 1 |

Apabila definisi training menghitung unit pembelian, keranjang ini menghasilkan jumlah item 3 dan jumlah jenis produk unik 2. Jika data training menghapus duplikat produk atau menggunakan representasi biner, perhitungan jumlah item harus mengikuti definisi tersebut. Sistem tidak boleh menambahkan fitur yang tidak sesuai dengan model.

**Output**

Ringkasan fitur yang benar, label cluster, informasi profil, dan perbandingan model yang dipilih.

**Prinsip konsistensi**

Jika input manual dan simulasi menghasilkan vektor fitur identik pada model dan preprocessing yang sama, keduanya harus memberikan hasil cluster yang sama.

### 10.6 Tab Unggah file — Batch Prediction

#### A. Tujuan

Menguji banyak transaksi baru sekaligus menggunakan file CSV atau Excel. Pengguna memperoleh hasil pengelompokan untuk setiap ID transaksi dan dapat mengunduh hasilnya.

#### B. Isi halaman dan input

- tombol Unduh templat
- informasi format dan kolom yang dibutuhkan
- area pilih/unggah file, nama file dan aksi ganti file
- pratinjau baris data dan ringkasan transaksi hasil pengelompokan ID
- informasi data valid serta baris bermasalah
- pilihan algoritma
- tombol Analisis transaksi
- area hasil, grafik distribusi batch dan tombol Unduh hasil.

Templat disusun berdasarkan input yang dapat diproses model. Rekomendasi utama berupa format transaksi mentah satu baris per produk, dengan kolom pendukung yang diperlukan untuk menghitung fitur.

#### C. Alur pengguna

1. Pengguna mengunduh templat dan menyiapkan data transaksi.
2. Pengguna mengunggah CSV atau Excel.
3. Sistem membaca file, memeriksa kolom dan tipe nilai, serta menampilkan pratinjau.
4. Sistem mengelompokkan baris dengan ID yang sama dan memberi informasi jumlah transaksi.
5. Jika terdapat kesalahan, pengguna melihat baris, kolom, dan pesan yang dapat ditindaklanjuti. Pengguna memperbaiki file lalu mengunggah ulang.
6. Setelah file memenuhi validasi, pengguna memilih satu atau kedua metode.
7. Pengguna menekan Analisis transaksi.
8. Backend membentuk fitur per transaksi dan menjalankan inferensi masing-masing model tanpa training ulang.
9. Sistem menampilkan ringkasan jumlah transaksi yang berhasil atau gagal diproses, tabel hasil per ID dan grafik distribusi kelompok.
10. Pengguna membaca ringkasan interpretasi dan mengunduh file hasil dalam CSV atau Excel.

#### D. Contoh file dan hasil

**Input ilustratif (nama kolom resmi menunggu notebook)**

| ID transaksi | Produk | Jumlah | Tanggal dan jam |
| --- | --- | ---: | --- |
| T001 | Coffee | 2 | 01/03/2017 09.15 |
| T001 | Bread | 1 | 01/03/2017 09.15 |
| T002 | Tea | 1 | 01/03/2017 13.20 |
| T003 | Cake | 1 | 01/03/2017 15.10 |

Empat baris produk mewakili tiga transaksi.

**Output ilustratif untuk dua metode**
| ID transaksi | Isi keranjang | Hasil K-Means | Hasil AH | Status |
| --- | --- | --- | --- | --- |
| T001 | Coffee, Bread | 1 — Kombinasi | 2 — Kombinasi | Berhasil |
| T002 | Tea | 0 — Ringkas | 0 — Ringkas | Berhasil |
| T003 | Cake | 0 — Ringkas | 0 — Ringkas | Berhasil |

Di halaman hasil, pengguna dapat membaca grafik distribusi label per metode dan pesan, misalnya "Dua dari tiga transaksi pada contoh masuk kelompok ringkas". Angka serta label dihasilkan dari model asli saat aplikasi berjalan.

File unduhan menggunakan satu baris per ID transaksi dan kolom hasil untuk setiap model yang dipilih, ditambah informasi status. Pada hasil yang gagal dianalisis, tuliskan alasannya agar transaksi tersebut tetap dapat ditelusuri.

### 10.7 Ringkasan cara pengujian Pola Belanja

| Cara | Input pengguna | Output |
| --- | --- | --- |
| Input manual | Karakteristik satu transaksi | Label dan profil cluster |
| Simulasi keranjang | Daftar produk, jumlah, serta informasi tambahan sesuai fitur | Fitur otomatis, label dan profil cluster |
| Unggah file | Banyak transaksi dari CSV/Excel | Tabel hasil per transaksi, distribusi cluster, unduhan |

Profil kelompok adalah fitur informasi hasil training. Ketiga fitur pengujian memakai artefak model yang sama melalui pipeline yang konsisten.

---

## 11. Rekomendasi Produk — Association Analysis

### 11.1 Tujuan

Menu Rekomendasi Produk membantu pengguna menemukan hubungan antarproduk dalam transaksi historis dan mempertimbangkan saran produk pelengkap maupun paket produk.

ECLAT dan FP-Growth digunakan sebagai metode pembentuk frequent itemsets serta aturan asosiasi. Website memanfaatkan hasil mining yang telah disimpan oleh kelompok. Pada saat pengguna melakukan pengujian, sistem mencari aturan yang relevan dengan pilihan produk atau isi keranjang.

Ada empat subfitur dengan tujuan berbeda.

| Subfitur | Pertanyaan pengguna |
| --- | --- |
| Pola pembelian | Produk apa yang biasanya dibeli bersama produk tertentu? |
| Satu keranjang | Produk tambahan apa yang dapat ditawarkan pada keranjang pelanggan saat ini? |
| Banyak keranjang | Bagaimana rekomendasi untuk sekumpulan keranjang dari sebuah file? |
| Paket produk | Kombinasi produk apa yang layak dipertimbangkan sebagai paket promosi? |

Pengguna dapat memilih ECLAT, FP-Growth, atau keduanya pada subfitur yang menggunakan hasil kedua algoritma. Jika memilih keduanya, tampilkan asal aturan serta perbandingan yang bermakna. Aturan yang sama dapat disajikan satu kali dengan label kedua metode. Perbedaan hasil tetap dapat ditelusuri.

### 11.2 Istilah asosiasi dalam bahasa pengguna

Support, Confidence, dan Lift dipakai dalam perhitungan serta evaluasi. Untuk pengguna awam, ketiga metrik ditampilkan dengan penjelasan yang berkaitan langsung dengan kegiatan belanja.

| Istilah teknis | Label antarmuka yang direkomendasikan | Arti |
| --- | --- | --- |
| Support | Porsi seluruh transaksi | Persentase seluruh transaksi yang memuat seluruh produk pada kombinasi aturan. |
| Confidence | Porsi transaksi produk awal yang juga memuat pasangan | Persentase transaksi yang memuat antecedent/produk pemicu dan juga memuat consequent/produk pasangan. |
| Lift | Kekuatan hubungan | Perbandingan confidence dengan frekuensi umum consequent. Nilai di atas 1 menunjukkan hubungan positif dalam data. |

Gunakan label yang lebih pendek jika ruang terbatas, dengan tooltip atau kalimat penjelasan yang menyertakan denominator. Pertahankan istilah teknis pada detail aturan dan Model Analytics agar dosen dan mahasiswa dapat menghubungkannya dengan materi perkuliahan.

#### Contoh interpretasi yang dipakai dalam dokumen

Misalnya terdapat data ilustratif 100 transaksi, dengan 20 transaksi memuat Pastry, 50 transaksi memuat Coffee, dan 12 transaksi memuat Pastry sekaligus Coffee.

| Ukuran | Perhitungan | Nilai contoh |
| --- | --- | ---: |
| Support Pastry → Coffee | 12 / 100 | 12% |
| Confidence Pastry → Coffee | 12 / 20 | 60% |
| Lift Pastry → Coffee | 0,60 / 0,50 | 1,20× |

Contoh penjelasan kepada pengguna ditunjukkan di bawah.

> Dari 20 transaksi yang memuat Pastry, 12 juga memuat Coffee. Coffee muncul pada 50% seluruh transaksi. Pada data contoh ini, proporsi pembelian Coffee dalam keranjang Pastry lebih tinggi, yaitu 60%.

Angka ini bersifat ilustratif dan bukan hasil mining kelompok. Lift menunjukkan hubungan statistik dari data. Confidence bukan kepastian bahwa pelanggan berikutnya akan membeli produk yang sama.

### 11.3 Tab Pola pembelian

#### A. Tujuan

Membantu pengguna mengetahui produk yang sering muncul bersama produk tertentu. Subfitur ini merupakan versi yang lebih mudah dipahami dari Association Rule Explorer.

#### B. Isi halaman dan input

- pemilih produk awal atau kombinasi produk dari katalog
- pemilih algoritma ECLAT, FP-Growth, atau keduanya
- pilihan pengurutan, misalnya tingkat pembelian bersama, porsi seluruh transaksi atau kekuatan hubungan
- filter lanjutan dengan istilah sederhana dan nilai support, confidence, lift pada detail
- tombol Tampilkan pola
- tabel atau kartu aturan, grafik singkat bila relevan, dan penjelasan hasil.

Filter lanjutan menyaring aturan yang tersimpan. Pengguna tidak dapat menemukan kembali aturan yang telah dibuang oleh batas minimum saat mining awal. Aplikasi menampilkan ambang minimum dari metadata jika tersedia.

Untuk satu produk awal, tampilkan aturan satu produk pemicu yang cocok dengan pilihan. Untuk pemicu multi-produk, tampilkan aturan yang relevan dengan kombinasi yang dipilih dan cantumkan seluruh antecedent. Jangan menyembunyikan syarat produk tambahan dari sebuah aturan.

#### C. Alur pengguna

1. Pengguna membuka Rekomendasi Produk lalu memilih tab Pola pembelian.
2. Pengguna memilih produk awal, misalnya Pastry.
3. Pengguna memilih algoritma dan urutan hasil.
4. Jika diperlukan, pengguna membuka Filter lanjutan dan menentukan batas penyaringan yang didukung aturan tersimpan.
5. Pengguna menekan Tampilkan pola.
6. Sistem mencari aturan yang sesuai dengan produk awal, metode, dan filter.
7. Sistem menampilkan hasil urut serta penjelasan sederhana.
8. Pengguna membuka detail aturan untuk melihat nilai teknis atau berpindah ke Satu keranjang/Paket produk untuk menerapkan ide.

#### D. Output

**Contoh tabel ilustrasi**
| Produk awal | Produk pendamping | Porsi seluruh transaksi | Porsi transaksi Pastry | Kekuatan hubungan |
| --- | --- | ---: | ---: | ---: |
| Pastry | Coffee | 12% | 60% | 1,20× |
| Pastry | Bread | 6% | 30% | — |

Nilai dengan tanda — perlu tersedia atau dihitung dari sumber yang tepat sebelum ditampilkan. Detail menampilkan algoritma asal, antecedent, consequent, support, confidence, lift, dan interpretasi. Hasil yang tidak memenuhi filter diberi pesan kosong yang menjelaskan bahwa aturan sesuai tidak ditemukan.

**Hasil akhir**

Pengguna memahami hubungan produk dari data historis dan memperoleh dasar untuk meninjau satu keranjang atau usulan paket.

### 11.4 Tab Satu keranjang — Product Recommendation

#### A. Tujuan

Memberikan rekomendasi produk tambahan untuk satu keranjang pelanggan. Fitur ini cocok digunakan kasir yang ingin mempertimbangkan tawaran produk pelengkap.

#### B. Isi halaman dan input

- pencarian dan daftar produk yang tersedia pada katalog
- kumpulan chip produk yang sudah ada dalam keranjang, dengan aksi hapus
- pilihan ECLAT, FP-Growth, atau kedua metode
- tombol Cari rekomendasi
- kartu produk tambahan, ranking, alasan dan status rekomendasi.

Bentuk input asosiasi adalah pilihan produk dalam keranjang. Jumlah unit dan waktu transaksi tidak wajib jika aturan awal dibangun berdasarkan keberadaan produk secara biner. Jika notebook memakai pendekatan lain, form disesuaikan.

Sistem menggunakan katalog dan normalisasi nama produk yang sama dengan data mining. Produk yang tidak dikenal atau tidak memiliki aturan relevan mendapatkan informasi status yang jelas.

#### C. Alur pengguna

1. Pengguna membuka tab Satu keranjang.
2. Pengguna memilih satu atau beberapa produk yang telah dibeli pelanggan.
3. Pengguna memilih algoritma yang ingin digunakan.
4. Pengguna menekan Cari rekomendasi.
5. Backend mencari aturan yang seluruh produk pemicunya tersedia dalam keranjang.
6. Backend menyeleksi produk pasangan yang belum ada dalam keranjang, menghapus duplikasi kandidat yang sama, dan menyimpan alasan/aturan sumber untuk setiap kandidat.
7. Backend mengurutkan hasil. Rekomendasi awal dapat diurutkan berdasarkan confidence, dengan lift serta support sebagai pertimbangan lanjutan. Kebijakan ranking final disepakati pada PRD dengan mengacu pada tujuan dan hasil mining.
8. Sistem menampilkan saran produk tambahan dan alasan dalam bahasa sederhana.
9. Pengguna dapat memilih Lihat alasan untuk memeriksa aturan sumber, menambah produk hasil rekomendasi ke keranjang, atau mengubah isi keranjang lalu mencari ulang.

#### D. Contoh pengujian ilustrasi

Produk yang sudah ada dalam keranjang adalah **Pastry**.

Metode yang dipilih adalah FP-Growth.

Sistem menemukan aturan Pastry → Coffee. Jika aturan tersebut benar-benar tersedia dalam artefak dan lolos filter, output dapat berupa kartu produk Coffee dengan penjelasan berikut.

> 12 dari 20 transaksi yang memuat Pastry juga memuat Coffee. Coffee dapat dipertimbangkan sebagai produk pelengkap.

Jika Coffee sudah ada di keranjang, sistem tidak menawarkannya kembali. Jika suatu aturan memiliki beberapa produk consequent dan sebagian sudah ada, sistem hanya menawarkan bagian yang belum ada serta tetap menjelaskan ukuran dari aturan utuh. Jangan mengartikan confidence aturan utuh sebagai confidence terpisah untuk masing-masing produk.

#### E. Output

- satu atau beberapa produk tambahan apabila ditemukan
- urutan rekomendasi
- asal metode dan aturan
- alasan sederhana berdasarkan pola transaksi historis
- ukuran teknis pada detail
- pesan yang sesuai apabila tidak ada rekomendasi.

Aturan dari dua metode yang menyarankan produk sama dapat digabung pada satu kartu dengan identitas sumber. Jika ukuran evaluasinya berbeda, detail per aturan/metode ditampilkan. Angka tidak dirata-ratakan tanpa dasar.

### 11.5 Tab Banyak keranjang — Batch Recommendation

#### A. Tujuan

Menjalankan pencarian rekomendasi produk untuk banyak keranjang baru secara sekaligus melalui file CSV atau Excel.

#### B. Isi halaman dan input

- Unduh templat file keranjang
- area unggah file dan informasi kolom yang diperlukan
- pratinjau serta jumlah keranjang valid
- pilihan algoritma
- tombol Cari rekomendasi
- kartu ringkasan jumlah keranjang dan cakupan rekomendasi
- tabel rekomendasi per ID dan tombol Unduh rekomendasi.

Usulan format input adalah satu baris per produk, dengan ID keranjang dan nama produk. Penulisan nama produk dan pengelompokan ID menyesuaikan preprocessing yang digunakan association rules.

#### C. Alur pengguna

1. Pengguna mengunduh templat dan menyiapkan data keranjang.
2. Pengguna mengunggah file CSV/Excel.
3. Sistem memeriksa struktur, nilai, nama produk, dan ID keranjang, lalu menampilkan pratinjau.
4. Sistem menggabungkan baris yang memiliki ID keranjang sama dan memperlihatkan jumlah keranjang.
5. Pengguna memperbaiki file jika terdapat kesalahan yang menghalangi proses.
6. Pengguna memilih algoritma dan menekan Cari rekomendasi.
7. Backend memproses isi masing-masing keranjang dengan logika yang sama seperti Satu keranjang.
8. Sistem menampilkan tabel hasil dengan kolom rekomendasi dan keterangan per ID.
9. Pengguna meninjau statistik singkat, melihat alasan, kemudian mengunduh hasil.

#### D. Contoh file input ilustratif

| ID keranjang | Produk |
| --- | --- |
| K01 | Pastry |
| K02 | Cake |
| K03 | Coffee |
| K03 | Bread |

#### E. Contoh output ilustratif

| ID keranjang | Isi keranjang | Produk tambahan | Keterangan |
| --- | --- | --- | --- |
| K01 | Pastry | Coffee | 12 dari 20 transaksi Pastry juga memuat Coffee. |
| K02 | Cake | Tea | 5 dari 10 transaksi Cake juga memuat Tea. |
| K03 | Coffee, Bread | Tidak ada | Tidak ada aturan yang sesuai. |

Pada contoh tersebut, 3 keranjang diproses dan 2 mendapatkan rekomendasi. Kondisi tanpa rekomendasi tetap tercantum dalam hasil. Keranjang tersebut tidak digolongkan sebagai kesalahan validasi semata-mata karena tidak memiliki aturan yang cocok.

Jika kedua metode dipilih, gunakan kolom hasil terpisah untuk ECLAT dan FP-Growth, atau rincian per metode dalam format unduhan yang jelas. Setiap ID valid tetap muncul pada output.

**Hasil akhir**

Pengguna menerima daftar saran produk per keranjang dan dapat mengunduh hasil tanpa mengulang pencarian satu per satu.

### 11.6 Tab Paket produk — Bundle Recommendation

#### A. Tujuan

Membantu pemilik toko menemukan kombinasi produk yang dapat dipertimbangkan sebagai paket promosi berdasarkan pola pembelian bersama. Subfitur ini berhubungan dengan Pola pembelian, tetapi hasilnya berbentuk paket yang dapat ditawarkan sebagai sebuah kombinasi.

#### B. Isi halaman dan input

- pilihan produk awal, bila pengguna ingin mencari paket yang memuat produk tertentu
- ukuran paket berdasarkan jumlah jenis produk
- pilihan metode atau sumber hasil
- filter kualitas yang relevan dan tersedia
- tombol Cari paket
- daftar kartu kombinasi paket dengan nama produk, data pembelian bersama, alasan, dan asal metode
- tombol Unduh daftar paket.

Ukuran paket yang dapat ditampilkan mengikuti frequent itemsets atau aturan yang benar-benar dihasilkan. Sebagai contoh, jika hasil mining hanya memuat kombinasi dua produk, sistem tidak membuat paket tiga produk yang tidak didukung data.

#### C. Alur pengguna

1. Pengguna membuka tab Paket produk.
2. Pengguna memilih produk utama, misalnya Pastry, atau melihat paket yang tersedia dari hasil mining jika opsi tersebut disediakan.
3. Pengguna memilih jumlah jenis dalam paket dan metode.
4. Pengguna menekan Cari paket.
5. Backend memilih frequent itemsets yang kompatibel atau membentuk kandidat kombinasi dari gabungan antecedent dan consequent aturan yang tersedia.
6. Sistem menggabungkan kandidat kombinasi identik, misalnya Coffee + Pastry dan Pastry + Coffee sebagai satu paket yang tidak bergantung arah. Support paket berasal dari frequent itemset atau support aturan gabungannya dengan denominator yang sesuai.
7. Sistem menampilkan paket yang memenuhi filter dengan data pemunculan bersama, alasan, dan metode sumber.
8. Pemilik toko dapat membaca alasan, membandingkan paket, dan mengunduh daftar kombinasi.

#### D. Contoh output ilustrasi

| Usulan paket | Produk | Porsi seluruh transaksi | Alasan |
| --- | --- | ---: | --- |
| Paket Pastry & Coffee | Pastry + Coffee | 12% | Kedua produk muncul bersama pada 12 dari 100 transaksi contoh. |

Sistem boleh menampilkan aturan berarah seperti Pastry → Coffee sebagai alasan tambahan, dengan arah serta confidence yang benar. Paket sebagai kombinasi tidak mempunyai arah pemicu.

Website tidak menghitung harga promo, margin keuntungan, atau perubahan penjualan yang diprediksi tanpa sumber data biaya, harga, dan metode yang memadai. Pemilik toko menggunakan usulan tersebut sebagai dasar untuk merancang atau menguji promosi.

### 11.7 Perbedaan hasil setiap subfitur

| Fitur | Input utama | Hasil | Penggunaan |
| --- | --- | --- | --- |
| Pola pembelian | Produk awal + filter aturan | Daftar hubungan antarproduk | Memahami kebiasaan pembelian |
| Satu keranjang | Isi satu keranjang | Produk tambahan | Menawarkan pelengkap untuk transaksi tertentu |
| Banyak keranjang | CSV/Excel berisi beberapa keranjang | Rekomendasi per ID | Menganalisis banyak transaksi |
| Paket produk | Produk dan/atau jumlah jenis dalam paket | Kombinasi paket | Merancang usulan promosi |

Keempat subfitur berbagi sumber frequent itemsets dan association rules. Bentuk output dan cara pengguna berinteraksi berbeda sesuai tujuan. Versi awal tidak mengharuskan menjalankan mining ulang untuk setiap pencarian.

---

## 12. Model Analytics

### 12.1 Tujuan

Model Analytics merupakan satu menu yang menggabungkan Model Information dan Model Evaluation. Pengguna dapat mengetahui cara kerja algoritma, fitur atau konfigurasi yang digunakan, hasil training/mining, dan evaluasi model dalam satu tempat.

Menu ini berfungsi sebagai dokumentasi hasil aktual kelompok dalam aplikasi. Eksplorasi Dataset menjelaskan data awal yang digunakan, sedangkan Model Analytics menjelaskan pengolahan dan kualitas hasil algoritma.

Tampilan menggunakan tab Clustering dan Asosiasi. Informasi teknis ditampilkan secara lebih detail dibanding halaman yang ditujukan kepada pemilik toko.

### 12.2 Tab Clustering — K-Means dan Agglomerative Hierarchical

#### A. Isi halaman

| Bagian | Informasi |
| --- | --- |
| Pengenalan model | Ringkasan cara kerja, tujuan, dan algoritma setiap model |
| Data dan fitur | Dataset yang digunakan, satuan analisis, daftar fitur, definisi dan urutan fitur |
| Preprocessing | Transformasi fitur, encoding, scaling, dan strategi menangani data sesuai notebook |
| Konfigurasi model | Jumlah cluster, parameter relevan, metode/linkage atau metrik jarak jika tersedia |
| Hasil training | Distribusi label, profil cluster, dan visualisasi yang tersedia |
| Evaluasi | Metrik yang benar-benar dihitung, konteks data yang dievaluasi |
| Perbandingan | Tabel atau chart perbandingan metrik sejenis dan interpretasi |
| Inferensi transaksi baru | K-Means predict dan pendekatan AH sesuai artefak/referensi |
| Informasi artefak | Versi library dan ketersediaan metadata/artefak yang relevan |

Silhouette Score dapat membantu memahami pemisahan cluster dengan nilai lebih tinggi, sedangkan Davies–Bouldin Index cenderung lebih baik ketika nilainya lebih rendah. Apabila notebook juga menghitung Calinski–Harabasz Index, metrik tersebut dapat ditampilkan dengan interpretasinya. Nilai aktual diambil dari hasil evaluasi yang benar. Akurasi klasifikasi atau confusion matrix tidak otomatis berlaku untuk clustering tanpa label acuan dan metode evaluasi yang sesuai.

#### B. Visualisasi yang direkomendasikan

- Bar atau donut chart distribusi cluster untuk setiap algoritma.
- Bar chart perbandingan satu metrik yang sama antara K-Means dan AH.
- Grafik profil fitur per cluster sesuai karakteristik yang tersedia.
- Scatter plot cluster jika notebook menyediakan koordinat yang dapat digunakan, misalnya proyeksi 2D yang terdefinisi. Aktivitas ini harus menggunakan proyeksi serta data yang benar. Label sumbu menjelaskan arti koordinat.
- Dendrogram untuk AH apabila hasil hierarki dan ruang visual yang memadai tersedia.

Perbandingan skor hanya diberi kesimpulan langsung jika data evaluasi, definisi fitur, dan preprocessing sebanding. Jika berbeda, tampilkan kondisi perbedaan tersebut dan interpretasikan skor per model.

#### C. Alur pengguna

1. Buka Model Analytics dan pilih Clustering.
2. Sistem menampilkan kartu K-Means dan AH beserta identitas warna model.
3. Pengguna membuka informasi fitur, konfigurasi, dan hasil training.
4. Pengguna memilih Bandingkan model atau metrik evaluasi yang ingin ditinjau.
5. Sistem menampilkan tabel/chart yang sesuai dari hasil evaluasi tersimpan.
6. Pengguna membaca interpretasi metrik dan karakteristik masing-masing model.
7. Pengguna dapat kembali ke Pola Belanja untuk menguji transaksi baru.

**Contoh tabel struktur (tanpa nilai hasil rekaan)**
| Aspek | K-Means | AH |
| --- | --- | --- |
| Fitur training | Diambil dari metadata/notebook | Diambil dari metadata/notebook |
| Jumlah cluster | Hasil training | Hasil training |
| Silhouette Score | Jika tersedia | Jika tersedia |
| Davies–Bouldin Index | Jika tersedia | Jika tersedia |
| Inferensi transaksi baru | Predict model | Strategi referensi/nearest neighbor yang diverifikasi |

**Output**

Informasi model, hasil evaluasi, perbandingan yang dapat dipertanggungjawabkan, serta penjelasan batas interpretasi.

### 12.3 Tab Asosiasi — ECLAT dan FP-Growth

#### A. Isi halaman

| Bagian | Informasi |
| --- | --- |
| Pengenalan algoritma | ECLAT menggunakan himpunan ID transaksi, FP-Growth menggunakan struktur FP-tree |
| Data yang digunakan | Jumlah transaksi yang dimining, daftar produk, representasi transaksi |
| Parameter mining | Minimum support, confidence, lift atau filter lain bila dipakai |
| Frequent itemsets | Jumlah kombinasi, ukuran kombinasi, daftar dan support bila tersedia |
| Association rules | Jumlah aturan, arah pemicu → pasangan, support, confidence, lift |
| Evaluasi hasil | Distribusi metrik, kualitas dan cakupan pola sesuai hasil mining |
| Perbandingan metode | Kondisi data/threshold, aturan sama atau berbeda, waktu proses jika dicatat secara sebanding |
| Informasi artefak | Sumber hasil aturan, metadata serta tanggal/versi pengolahan jika tersedia |

Kedua algoritma dapat menghasilkan frequent itemsets dan aturan yang sama apabila memakai data, threshold, dan langkah pembentukan aturan yang ekuivalen. Perbedaan jumlah aturan tidak otomatis menunjukkan metode yang lebih baik. Waktu proses dapat dibandingkan jika diukur menggunakan kondisi perangkat, data, dan pengukuran yang sebanding.

#### B. Visualisasi yang direkomendasikan

- Bar chart jumlah frequent itemsets dan/atau aturan, dengan masing-masing ukuran yang jelas.
- Distribusi support, confidence, dan lift dalam grafik terpisah atau tabel detail.
- Grafik jumlah aturan berdasarkan ukuran kombinasi jika hasil mendukung.
- Tabel perbandingan aturan yang sama dan yang hanya muncul pada salah satu metode.
- Detail aturan dengan antecedent, consequent, ketiga metrik serta interpretasi sederhana.

#### C. Alur pengguna

1. Buka tab Asosiasi.
2. Baca ringkasan metode, data, dan parameter mining.
3. Tinjau jumlah frequent itemsets/aturan serta grafik dari hasil pengolahan.
4. Pilih Lihat aturan untuk menampilkan aturan, detail metrics, dan filter teknis.
5. Jika tersedia data pembanding yang sebanding, periksa persamaan/perbedaan hasil ECLAT dan FP-Growth.
6. Baca interpretasi dan gunakan tautan ke Rekomendasi Produk untuk melihat contoh penerapan aturan pada keranjang.

**Output**

Informasi mining, kualitas aturan, penjelasan support/confidence/lift, dan perbandingan metode berdasarkan hasil kelompok.

### 12.4 Perbedaan Eksplorasi Dataset dan Model Analytics

| Aspek | Eksplorasi Dataset | Model Analytics |
| --- | --- | --- |
| Fokus | Data referensi yang diolah | Algoritma dan hasil pengolahannya |
| Informasi | Baris, transaksi, kolom, tipe, sumber, preprocessing umum | Fitur per model, parameter, evaluasi, karakteristik cluster, aturan |
| Interaksi utama | Pencarian, filter, tabel | Pilih algoritma, metrik, lihat detail/perbandingan |
| Pertanyaan | "Data apa yang digunakan?" | "Bagaimana model bekerja dan bagaimana hasilnya?" |

---

## 13. Alur unggah file, validasi, dan unduhan

### 13.1 Penempatan fitur upload

Ada dua konteks unggah file yang terpisah.

| Lokasi | Tujuan | Informasi input yang dibutuhkan |
| --- | --- | --- |
| Pola Belanja → Unggah file | Batch clustering | ID transaksi dan data untuk membentuk fitur clustering |
| Rekomendasi Produk → Banyak keranjang | Batch rekomendasi | ID keranjang dan produk yang dapat dicocokkan dengan aturan |

Kedua halaman menyediakan templat masing-masing, karena kebutuhan input model berbeda. Dataset awal yang sudah tersimpan tetap menjadi data historis referensi.

### 13.2 Urutan validasi

1. Periksa bahwa format file CSV atau Excel didukung dan dapat dibaca.
2. Periksa nama kolom, kolom wajib, tipe data, dan apakah terdapat isi.
3. Periksa ID transaksi/keranjang, nilai kosong, dan informasi yang diperlukan.
4. Jika model clustering memerlukan jumlah, waktu, atau fitur lainnya, periksa nilai serta hubungan antarfield sesuai definisi training.
5. Normalisasikan produk dan periksa keterkaitannya dengan katalog/encoding yang didukung model.
6. Kelompokkan baris per ID, periksa konsistensi data di dalam transaksi, dan tampilkan pratinjau.
7. Tampilkan ringkasan baris dan transaksi valid, serta daftar masalah yang harus diperbaiki.
8. Jika file tidak memenuhi validasi struktural atau mengandung nilai input yang tidak dapat diproses, arahkan pengguna memperbaiki file dan unggah kembali sebelum tombol analisis diaktifkan.
9. Ketika proses analisis berlangsung, cegah pengiriman ganda, tampilkan loading, dan pertahankan data yang telah diinput.
10. Tampilkan hasil aktual, status per ID, serta informasi unduhan.

Aturan detail seperti ukuran maksimum file, batas jumlah baris, nama kolom resmi, kebijakan duplikasi, dan strategi menangani produk asing akan ditetapkan dari notebook, metadata, dan kebutuhan teknis di PRD.

### 13.3 Kondisi dan respons sistem

| Kondisi | Respons yang terlihat |
| --- | --- |
| Belum ada input | Panduan singkat dan contoh penggunaan |
| Sedang memuat data | Skeleton chart/tabel atau indikator proses |
| File berhasil dibaca | Nama file, pratinjau, jumlah baris dan transaksi |
| Data tidak valid | Pesan pada baris/kolom bermasalah dan aksi ganti file |
| Analisis sedang berjalan | Status proses, tombol utama sementara nonaktif |
| Hasil tersedia | Ringkasan, tabel/chart, interpretasi dan tombol unduh |
| Tidak ada data pada filter | Pesan kosong dan opsi reset filter |
| Tidak ada aturan asosiasi sesuai | Pesan bahwa rekomendasi belum tersedia, hasil tetap tercatat per ID |
| Model/artefak tidak tersedia | Status fitur yang terdampak dan pesan bahwa hasil tidak dapat dihitung |
| Koneksi/API bermasalah | Pesan gagal, tindakan coba lagi, dan input tidak hilang bila dapat dipertahankan |

**Contoh validasi ilustrasi**

Jika jumlah diperlukan oleh model, "Baris 3 — jumlah item harus bernilai lebih dari 0." Pesan tersebut harus menunjuk masalah nyata dari proses validasi, bukan pesan generik untuk semua kondisi.

### 13.4 Format unduhan hasil

CSV atau Excel memungkinkan pengguna mengolah kembali hasil analisis. Output menyimpan identitas transaksi/keranjang agar hasil dapat ditelusuri. Tabel per ID menyertakan informasi sesuai fitur analisis.

| Jenis file hasil | Informasi yang ditampilkan |
| --- | --- |
| Hasil clustering | ID transaksi, isi keranjang atau fitur ringkasan yang relevan, label/nama cluster per metode, status |
| Hasil rekomendasi | ID keranjang, isi keranjang, rekomendasi per metode, alasan/status, detail ukuran bila disediakan |
| Daftar paket | Kombinasi unik produk, ukuran paket, dukungan pembelian bersama, sumber metode, alasan |

Jika tidak ada rekomendasi, tuliskan status dan alasan secara eksplisit. Jika sebagian inferensi gagal setelah file lolos validasi, identitas transaksi yang gagal tetap tercatat dan diberi keterangan. Jangan mengganti data yang gagal dengan tebakan model.

### 13.5 Penanganan data pengguna

Data historis referensi dan artefak model dikelola oleh backend. File yang diunggah pengguna diproses untuk keperluan analisis. Versi tanpa login tidak membentuk arsip histori pribadi permanen secara otomatis. Informasi pengguna yang tidak diperlukan oleh model sebaiknya tidak diminta atau ditampilkan. Data upload tidak ditaruh pada direktori publik atau disatukan secara otomatis dengan dataset training.

---

## 14. Hubungan antarfitur dan skenario pengguna

### 14.1 Skenario 1 — Memahami pola belanja toko

1. Buka Halaman Awal → Dashboard.
2. Tinjau jumlah transaksi, produk populer, dan kategori waktu.
3. Gunakan filter sesuai periode.
4. Buka Eksplorasi Dataset untuk memahami baris data dan isi transaksi.
5. Buka Pola Belanja → Profil kelompok untuk memahami karakteristik cluster.
6. Gunakan informasi tersebut sebagai wawasan awal mengenai transaksi toko pada dataset referensi.

### 14.2 Skenario 2 — Menguji satu transaksi dari kasir

1. Buka Pola Belanja → Simulasi keranjang.
2. Pilih 2 Coffee dan 1 Bread sebagai contoh transaksi.
3. Isi waktu atau informasi lain bila diperlukan oleh model.
4. Pilih K-Means, AH, atau keduanya dan tekan Analisis keranjang.
5. Baca karakteristik kelompok yang dihasilkan beserta asal model.
6. Untuk mencari produk tambahan secara terpisah, buka Rekomendasi Produk → Satu keranjang, masukkan isi keranjang yang sama, dan pilih metode asosiasi.
7. Jika aturan terkait ditemukan, baca saran serta alasannya. Jika tidak tersedia, aplikasi menjelaskan kondisi tersebut.

Clustering memberi pemahaman kelompok transaksi. Asosiasi menggunakan hubungan antarproduk. Cluster hasil Pola Belanja tidak otomatis menjadi input ECLAT atau FP-Growth kecuali tim memang melatih aturan per cluster dan mendokumentasikan integrasi tersebut. Versi awal menerapkan kedua analisis secara terpisah dalam satu platform.

### 14.3 Skenario 3 — Menguji data transaksi toko dalam jumlah banyak

1. Pengguna menentukan tujuan, pengelompokan atau rekomendasi.
2. Pengguna mengunduh templat dari fitur batch yang sesuai.
3. Pengguna mengisi data dan mengunggah file.
4. Setelah pratinjau dan validasi, pengguna memilih algoritma.
5. Pengguna menjalankan analisis.
6. Website menampilkan tabel per ID dengan kolom hasil tambahan, ringkasan serta grafik bila relevan.
7. Pengguna mengunduh file hasil untuk ditinjau atau digunakan dalam analisis lanjutan.
8. Jika pengguna juga ingin menjalankan jenis analisis lain, pengguna memakai fitur batch yang sesuai dengan input yang dapat diproses oleh model tersebut.

### 14.4 Skenario 4 — Menyusun usulan paket promosi

1. Buka Rekomendasi Produk → Pola pembelian.
2. Pilih produk awal dan baca pola transaksi yang muncul.
3. Beralih ke Paket produk.
4. Tentukan ukuran paket dan, jika perlu, produk awal.
5. Tekan Cari paket.
6. Baca kombinasi yang didukung data serta alasan rekomendasinya.
7. Unduh daftar paket untuk pertimbangan lebih lanjut bersama data stok dan biaya toko.

### 14.5 Skenario 5 — Demo akademik dan perbandingan metode

1. Buka Eksplorasi Dataset dan lihat sumber serta definisi satuan transaksi.
2. Buka Model Analytics untuk mengetahui fitur, preprocessing, parameter, dan evaluasi.
3. Pada Pola Belanja, masukkan transaksi yang juga sudah diuji pada Colab.
4. Bandingkan hasil K-Means dan/atau strategi inferensi AH pada Colab, Flask, dan website dengan input serta pipeline yang sama.
5. Pada Rekomendasi Produk, gunakan keranjang yang sesuai untuk memeriksa aturan ECLAT/FP-Growth.
6. Uji alur unggah file dan pastikan hasil per ID tercatat.
7. Tunjukkan cara aplikasi menangani kondisi tanpa rekomendasi atau file yang tidak valid.

---

## 15. Arsitektur aplikasi dan penggunaan model

### 15.1 Teknologi sesuai DESIGN.md

| Bagian | Teknologi | Tanggung jawab |
| --- | --- | --- |
| Frontend | Next.js (App Router), React, TypeScript | Menampilkan halaman, input, interaksi, tabel, chart, hasil dan status |
| Styling | CSS Variables dan CSS Modules | Menjaga konsistensi token desain |
| Animasi | Motion for React | Transisi antarmuka dan feedback konten |
| Chart | Recharts | Grafik bar, line, pie/donut dan visualisasi yang relevan |
| Backend | Python Flask REST API | Menyediakan data, melakukan validasi, preprocessing dan inferensi/rekomendasi |
| Pengolahan data | Pandas, NumPy, OpenPyXL sesuai kebutuhan | Membaca data dan file unggahan, menghitung ringkasan |
| Artefak clustering | Scikit-learn, Joblib beserta artefak pendukung | Memakai model dan pipeline yang telah dilatih |
| Artefak asosiasi | Frequent itemsets, association rules, metadata | Mencocokkan aturan, kandidat produk, dan kombinasi paket |

### 15.2 Cara frontend dan backend bekerja

```text
Pengguna
   ↓ memilih menu, mengisi input, atau unggah file
Frontend Bakalytics (Next.js)
   ↓ REST API (JSON / unggah file)
Backend Python Flask
   ├── ringkasan data historis → KPI, grafik, tabel
   ├── preprocessing → model clustering → label cluster
   ├── pencocokan association rules → rekomendasi/bundling
   └── baca hasil evaluasi → informasi model
   ↓ respons data dan status
Frontend
   ↓
Kartu hasil, chart, tabel, penjelasan, dan unduhan
```

Model dan aturan hasil training/mining disiapkan dari Google Colab. Backend menggunakan artefak yang relevan sesuai permintaan. Frontend bertanggung jawab menyajikan hasil serta interaksi pengguna, sementara perhitungan analisis dan validasi akhir berada di backend.

### 15.3 Artefak dari masing-masing notebook

| Algoritma | Artefak target yang dibutuhkan untuk integrasi |
| --- | --- |
| K-Means | Model fitted, scaler/encoder atau pipeline jika digunakan, metadata fitur, hasil evaluasi dan profil cluster |
| Agglomerative Hierarchical | Model/hasil clustering, data referensi pada ruang fitur yang benar dan label, scaler/encoder atau pipeline jika digunakan, metadata inferensi dan hasil evaluasi |
| ECLAT | Frequent itemsets dan aturan asosiasi, metadata threshold, informasi dataset, evaluasi yang tersedia |
| FP-Growth | Frequent itemsets dan aturan asosiasi, metadata threshold, informasi dataset, evaluasi yang tersedia |

Nama file dan susunan artefak harus disesuaikan dengan isi ZIP yang sebenarnya. File Joblib digunakan ketika menyimpan objek Python yang relevan, sedangkan hasil frequent itemsets/rules dapat disimpan sebagai CSV, JSON, atau format yang valid untuk dibaca backend. Notebook asli tetap berguna sebagai acuan untuk memeriksa fitur, transformasi, metrik, dan cara menghasilkan artefak. Joblib Agglomerative saja belum menjamin fitur pengujian transaksi baru dapat berjalan. Strategi inferensi serta referensinya harus tersedia dan diuji.

### 15.4 Struktur folder dokumentasi

```text
tubes_ildat/
├── docs/
│   ├── BreadInsight.pdf      # mockup rancangan awal
│   ├── BreadInsight.pptx
│   ├── DESIGN.md             # sistem desain yang telah disetujui
│   ├── APP_OVERVIEW.md       # dokumen deskripsi dan alur ini
│   └── PRD.md                # tahap penyusunan berikutnya
├── dataset/
├── notebooks/
├── models/
│   ├── kmeans/
│   ├── agglomerative/
│   ├── eclat/
│   └── fpgrowth/
├── frontend/
└── backend/
```

Nama, ikon, warna, tipografi, animasi, keadaan komponen, dan layout mengikuti DESIGN.md Bakalytics. Penamaan BreadInsight pada rancangan slide sebelumnya merupakan nama sementara yang telah diganti dengan Bakalytics.

---

## 16. Hal yang perlu dipastikan sebelum PRD

### 16.1 Keputusan yang sudah disepakati

- Nama aplikasi Bakalytics.
- Logo berupa simbol abstrak B dengan nuansa berry dan lavender yang dipilih pengguna.
- Next.js + TypeScript sebagai frontend dan Python Flask sebagai backend.
- Motion for React dan Recharts untuk animasi dan chart.
- Desain mengikuti palet asli teman, Georgia dan Inter, floating navbar, serta radius dan spacing konsisten.
- Lima menu utama setelah halaman awal, dengan subfitur sebagaimana tabel struktur menu.
- Model Information dan Model Evaluation digabung menjadi Model Analytics.
- Pengujian clustering mendukung input manual, simulasi keranjang, dan unggah file.
- Asosiasi mendukung eksplorasi pola, satu keranjang, banyak keranjang, dan paket produk.
- Versi awal tanpa login.
- Model menggunakan hasil training/mining yang telah diekspor. Input dari pengguna untuk pengujian tidak otomatis memicu training ulang.

### 16.2 Verifikasi yang dibutuhkan

| Bagian | Hal yang perlu diperiksa | Pengaruh terhadap PRD |
| --- | --- | --- |
| Dataset | Nama kolom sebenarnya, tipe data, statistik, periode, duplikat dan definisi transaksi | KPI dashboard, tabel, filter, dan templat unggah |
| K-Means | Fitur training, urutan, definisi, scaler/encoder, parameter, jumlah cluster, hasil training dan evaluasi | Form input, feature engineering, inferensi, profil dan hasil |
| AH | Fitur training, preprocessing, linkage, cluster, data referensi dan cara menentukan label transaksi baru | Kelayakan single/batch prediction, konsistensi hasil |
| ECLAT | Format itemsets/rules, min support, min confidence, filter lift, normalisasi produk | Pencocokan aturan, filter, ranking, bundling |
| FP-Growth | Format itemsets/rules, konfigurasi, normalisasi serta hasil evaluasi | Rekomendasi dan perbandingan asosiasi |
| Dua model clustering | Kesamaan atau perbedaan satuan data, fitur, encoding dan metode evaluasi | Form bersama dan interpretasi perbandingan |
| Dua model asosiasi | Dataset transaksi dan threshold yang dipakai | Kelayakan membandingkan aturan, metrik, dan runtime |
| Artefak ZIP | Daftar file, isi metadata, kompatibilitas versi library, data yang belum diekspor | Backend, model loader serta pengujian deployment |
| Profil dan metrik | Label cluster, profil, contoh transaksi, skor/metrik aktual, aturan sumber | Isi kartu, tabel, chart dan penjelasan |
| Batch analysis | Schema file, batas ukuran, aturan input/normalisasi, format hasil | Validasi dan kontrak input-output API |

### 16.3 Sasaran pengujian ketika masuk PRD

1. Hasil website konsisten dengan Colab dan backend ketika model, input, dan preprocessing sama.
2. Input manual, simulasi keranjang, dan batch yang menghasilkan fitur identik memberi hasil cluster yang sama pada satu metode.
3. Satu keranjang dan banyak keranjang dengan isi yang setara menggunakan fungsi pencocokan aturan yang sama dan menghasilkan rekomendasi yang konsisten.
4. Produk yang sudah ada dalam keranjang tidak ditawarkan kembali. Aturan tidak dipaksakan apabila tidak tersedia.
5. Bundling hanya menampilkan kombinasi yang didukung hasil mining.
6. Tabel batch memiliki satu baris per ID dengan hasil metode yang dipilih dan status yang dapat ditelusuri.
7. Data tidak valid, hasil kosong, dan kegagalan analisis ditangani dengan pesan yang dapat dipahami.
8. Dashboard, eksplorasi dataset, profil model, dan evaluasi menggunakan data aktual dengan definisi metrik yang jelas.

Hal di atas menjadi dasar penyusunan functional requirements, user stories, rincian schema input-output, endpoint API, dan acceptance criteria pada PRD berikutnya. Dokumen ini belum menetapkan kontrak teknis final atau mengklaim bahwa website dan model telah berhasil diintegrasikan.

---

## 17. Ringkasan dan referensi

Bakalytics merupakan satu aplikasi analisis data transaksi bakery dengan dua fokus yang saling melengkapi. Pola Belanja menjawab karakteristik kelompok transaksi melalui dua algoritma clustering. Rekomendasi Produk menjawab hubungan produk, rekomendasi tambahan dan usulan paket melalui dua algoritma asosiasi. Dashboard dan Eksplorasi Dataset memberi konteks data, sementara Model Analytics menjelaskan konfigurasi dan hasil setiap model.

Pengguna memasuki aplikasi dari halaman awal tanpa login, memilih tujuan analisis, memberikan input jika dibutuhkan, memeriksa hasil dan interpretasi, kemudian dapat mengunduh hasil sesuai fitur yang digunakan. Aplikasi menggunakan hasil pengolahan kelompok pada Google Colab dan menampilkan hasil melalui Next.js dan Flask sesuai sistem desain Bakalytics.

### Referensi internal proyek

1. BreadInsight.pdf / BreadInsight.pptx — rancangan antarmuka dan alur pengguna 18 slide. Nama aplikasi kemudian disepakati menjadi Bakalytics.
2. DESIGN.md Bakalytics v1.0 — referensi teknologi, token desain, visualisasi, interaksi dan status antarmuka yang telah disetujui.
3. Pekan12-ClusteringDeployment-Compress.pdf — materi hands-on Ilmu Data Lanjut mengenai ekspor model, deployment Flask dan single/batch prediction, termasuk inferensi tambahan AH menggunakan nearest neighbor.
4. [Bakery Sales Dataset, Akashdeep Kuila — Kaggle](https://www.kaggle.com/datasets/akashdeepkuila/bakery) — sumber dataset studi kasus.
5. Empat notebook Google Colab dan ZIP hasil pengolahan kelompok — sumber yang perlu diperiksa sebelum PRD, kontrak input-output dan integrasi model ditetapkan.
