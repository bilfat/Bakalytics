"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  Layers,
  ShoppingBasket,
} from "lucide-react";
import { PageEnter } from "@/components/MotionPrimitives";
import { apiGet } from "@/lib/api";
import styles from "./page.module.css";

interface HealthData {
  status: string;
  dataset: { status: string; rows: number };
  algorithms: Array<{ id: string; status: string }>;
}

const FEATURES = [
  {
    href: "/dashboard",
    title: "Ringkasan Penjualan",
    desc: "Pantau total struk belanja, jam paling ramai, dan menu terlaris sesuai rentang tanggal.",
    icon: BarChart3,
    color: "var(--berry-deep)",
  },
  {
    href: "/dataset",
    title: "Daftar Transaksi",
    desc: "Lihat catatan belanja per item maupun isi lengkap setiap struk pelanggan tanpa terpotong.",
    icon: Database,
    color: "var(--indigo-deep)",
  },
  {
    href: "/clustering",
    title: "Pola Belanja Pelanggan",
    desc: "Kenali kebiasaan belanja (pagi, siang, atau sore) dari satu struk maupun unggahan file Excel/CSV.",
    icon: Layers,
    color: "var(--berry-wine)",
  },
  {
    href: "/association",
    title: "Rekomendasi Produk",
    desc: "Temukan produk pelengkap terbaik dan ide paket hemat dari produk yang sering dibeli bersama.",
    icon: ShoppingBasket,
    color: "var(--teal-deep)",
  },
];

const STEPS = [
  {
    num: "1",
    title: "Lihat tren toko",
    body: "Buka Dashboard atau Daftar Transaksi untuk melihat jam ramai dan menu favorit pelanggan.",
  },
  {
    num: "2",
    title: "Pilih jenis analisis",
    body: "Bandingkan pola waktu belanja pelanggan atau cari saran pasangan produk terbaik untuk kasir.",
  },
  {
    num: "3",
    title: "Coba langsung atau unggah file",
    body: "Masukkan satu transaksi secara manual, susun keranjang, atau unggah banyak data lalu unduh hasilnya.",
  },
];

export default function LandingPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [healthErr, setHealthErr] = useState(false);

  useEffect(() => {
    let active = true;
    apiGet<HealthData>("/health")
      .then((res) => {
        if (active) setHealth(res.data);
      })
      .catch(() => {
        if (active) setHealthErr(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PageEnter className="container">
      <div className={styles.topBrandBar}>
        <img
          src="/brand/logo.png"
          alt="Logo Bakalytics"
          width={36}
          height={36}
          className={styles.topBrandLogo}
        />
        <div>
          <span className={styles.topWordmark}>
            Baka<span className={styles.topWordmarkAccent}>lytics</span>
          </span>
          <span className={styles.topTagline}>Studi Kasus The Bread Basket</span>
        </div>
      </div>

      <section className={styles.hero}>
        <div className={styles.heroText}>
          <h1 className={styles.heroTitle}>
            Better Insights,{" "}
            <span className={styles.heroAccent}>Better Baskets.</span>
          </h1>
          <p className={styles.heroLead}>
            Bakalytics membantu pemilik toko roti dan kasir membaca kebiasaan belanja pelanggan serta
            menemukan pasangan produk yang cocok untuk ditawarkan bersama, berdasarkan data penjualan
            nyata The Bread Basket.
          </p>
          <div className={styles.heroActions}>
            <Link href="/dashboard" className="btnPrimary">
              Buka dashboard <ArrowRight size={17} />
            </Link>
            <a href="#cara-pakai" className="btnSecondary">
              Cara penggunaan
            </a>
          </div>

          <div className={styles.statusLine} aria-live="polite">
            {health && !healthErr ? (
              <span className={health.status === "ready" ? "badge badgeSuccess" : "badge badgeWarning"}>
                <CheckCircle2 size={14} />
                Sistem siap • {health.algorithms.filter((a) => a.status === "ready").length}/4 metode
                aktif • {health.dataset.rows.toLocaleString("id-ID")} catatan penjualan
              </span>
            ) : healthErr ? (
              <span className="badge badgeError">
                <AlertCircle size={14} /> Layanan analisis belum terhubung
              </span>
            ) : (
              <span className="badge badgeNeutral">Memeriksa kesiapan layanan…</span>
            )}
          </div>
        </div>

        <div className={styles.heroVisual}>
          <div className={styles.visualCard}>
            <img
              src="/brand/logo.png"
              alt="Logo Bakalytics"
              width={88}
              height={88}
              className={styles.visualLogo}
            />
            <h2 className={styles.visualHeading}>Empat Metode Analisis</h2>
            <div className="dividerList" style={{ textAlign: "left" }}>
              {[
                { name: "K-Means", note: "Mengelompokkan struk menjadi 3 pola jam & jumlah beli", color: "var(--berry-primary)" },
                { name: "Agglomerative (AH)", note: "Mengelompokkan struk bertahap berdasarkan kemiripan", color: "var(--lavender-accent)" },
                { name: "ECLAT", note: "Mencari 61 kombinasi menu yang paling sering dibeli bersama", color: "var(--teal-accent)" },
                { name: "FP-Growth", note: "Menemukan 19 pasangan saran produk otomatis untuk kasir", color: "var(--amber-accent)" },
              ].map((m) => (
                <div key={m.name} className={styles.algRow}>
                  <span className="algDot" style={{ background: m.color, marginTop: 6 }} />
                  <div>
                    <strong>{m.name}</strong>
                    <small>{m.note}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2>Fitur Utama</h2>
          <p>Semua fitur terbuka langsung untuk dipakai tanpa perlu masuk akun.</p>
        </div>
        <div className={styles.featureGrid}>
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <Link key={feat.href} href={feat.href} className={styles.featureCard}>
                <div className={styles.featureTitleRow}>
                  <Icon size={20} style={{ color: feat.color, flexShrink: 0 }} />
                  <h3>{feat.title}</h3>
                </div>
                <p>{feat.desc}</p>
                <span className={styles.featureMore}>
                  Buka halaman <ArrowRight size={15} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section id="cara-pakai" className={styles.section}>
        <div className="glassCard">
          <div className={styles.sectionHead}>
            <h2>Cara Penggunaan</h2>
            <p>Tiga langkah singkat dari memantau penjualan hingga mengunduh hasil analisis.</p>
          </div>
          <div className="gridThree">
            {STEPS.map((s) => (
              <div key={s.num} className={styles.stepItem}>
                <h3>
                  <span className={styles.stepNum}>{s.num}.</span> {s.title}
                </h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PageEnter>
  );
}
