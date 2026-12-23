"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Calendar,
  Coffee,
  Package,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { CountUp, PageEnter } from "@/components/MotionPrimitives";
import { apiGet } from "@/lib/api";
import { fmtDateId, fmtDec2, fmtInt, fmtPct1 } from "@/lib/format";

interface DashboardData {
  source: { name: string; period_start: string; period_end: string };
  filters: { from: string; to: string; day_type: string };
  kpis: {
    total_transactions: number;
    total_items_sold: number;
    unique_products: number;
    avg_items_per_transaction: number;
    weekend_share: number;
  };
  daily_trend: Array<{ date: string; transactions: number; items: number }>;
  by_hour: Array<{ hour: number; label: string; transactions: number; items: number }>;
  top_products: Array<{ item: string; count: number; transactions: number; share_of_transactions: number }>;
  insights: Array<{ title: string; body: string }>;
}

export default function DashboardPage() {
  const reduced = useReducedMotion();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dayType, setDayType] = useState("all");

  const load = async (f: string, t: string, dt: string) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (f) params.set("from", f);
    if (t) params.set("to", t);
    if (dt && dt !== "all") params.set("day_type", dt);
    try {
      const res = await apiGet<DashboardData>(`/dashboard?${params.toString()}`);
      setData(res.data);
      if (!f) setDateFrom(res.data.filters.from);
      if (!t) setDateTo(res.data.filters.to);
    } catch (err) {
      setError((err as Error).message || "Gagal memuat ringkasan penjualan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load("", "", "all");
  }, []);

  const handleReset = () => {
    const start = data?.source.period_start || "";
    const end = data?.source.period_end || "";
    setDateFrom(start);
    setDateTo(end);
    setDayType("all");
    void load(start, end, "all");
  };

  return (
    <PageEnter className="container">
      <div className="pageHeader">
        <h1>Dashboard Penjualan</h1>
        <p className="pageLead">
          Ringkasan catatan penjualan toko <strong>The Bread Basket</strong>{" "}
          {data ? `(${fmtDateId(data.source.period_start)} – ${fmtDateId(data.source.period_end)})` : ""}
          . Catatan penyesuaian kasir tidak dihitung dalam daftar menu terjual.
        </p>
      </div>

      {/* Filter periode */}
      <div className="glassCard" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 14,
            alignItems: "end",
          }}
        >
          <div>
            <label className="fieldLabel" htmlFor="dash-from">
              Dari tanggal
            </label>
            <input
              id="dash-from"
              type="date"
              className="inputControl"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="fieldLabel" htmlFor="dash-to">
              Sampai tanggal
            </label>
            <input
              id="dash-to"
              type="date"
              className="inputControl"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
          <div>
            <label className="fieldLabel" htmlFor="dash-day">
              Jenis hari
            </label>
            <select
              id="dash-day"
              className="inputControl"
              value={dayType}
              onChange={(e) => setDayType(e.target.value)}
            >
              <option value="all">Semua hari</option>
              <option value="weekday">Hari kerja</option>
              <option value="weekend">Akhir pekan</option>
            </select>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="btnPrimary"
              onClick={() => void load(dateFrom, dateTo, dayType)}
              disabled={loading}
            >
              Tampilkan
            </button>
            <button type="button" className="btnSecondary" onClick={handleReset} disabled={loading}>
              Reset
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="alertBox alertError" role="alert" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="gridKpi">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: 110 }} />
          ))}
        </div>
      ) : data ? (
        <>
          {/* Ringkasan angka utama */}
          <h2 style={{ marginBottom: 12 }}>Ringkasan Utama</h2>
          <div className="gridKpi" style={{ marginBottom: 24 }}>
            <div className="statCard">
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--berry-deep)", marginBottom: 6 }}>
                <ShoppingBag size={17} /> <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>Jumlah Struk</span>
              </div>
              <div className="statValue">
                <CountUp value={data.kpis.total_transactions} format={(n) => fmtInt(Math.round(n))} />
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--muted-cocoa)", marginTop: 4 }}>
                Total pembeli tercatat
              </div>
            </div>

            <div className="statCard">
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--indigo-deep)", marginBottom: 6 }}>
                <Package size={17} /> <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>Produk Terjual</span>
              </div>
              <div className="statValue">
                <CountUp value={data.kpis.total_items_sold} format={(n) => fmtInt(Math.round(n))} />
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--muted-cocoa)", marginTop: 4 }}>
                Dari {fmtInt(data.kpis.unique_products)} jenis menu
              </div>
            </div>

            <div className="statCard">
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--teal-deep)", marginBottom: 6 }}>
                <TrendingUp size={17} /> <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>Rata-rata Beli</span>
              </div>
              <div className="statValue">
                <CountUp value={data.kpis.avg_items_per_transaction} format={(n) => fmtDec2(n)} />
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--muted-cocoa)", marginTop: 4 }}>
                Produk per transaksi
              </div>
            </div>

            <div className="statCard">
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--amber-deep)", marginBottom: 6 }}>
                <Calendar size={17} /> <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>Belanja Akhir Pekan</span>
              </div>
              <div className="statValue">
                <CountUp value={data.kpis.weekend_share} format={(n) => fmtPct1(n)} />
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--muted-cocoa)", marginTop: 4 }}>
                Porsi hari Sabtu–Minggu
              </div>
            </div>
          </div>

          {/* Grafik Tren & Jam */}
          <h2 style={{ marginBottom: 12 }}>Tren Waktu Penjualan</h2>
          <div className="gridTwo" style={{ marginBottom: 24 }}>
            <div className="chartCard">
              <h3 style={{ marginBottom: 4 }}>Jumlah Pembeli per Hari</h3>
              <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginBottom: 12 }}>
                Periode {fmtDateId(data.filters.from)} – {fmtDateId(data.filters.to)}
              </p>
              <div className="chartBox">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.daily_trend}>
                    <CartesianGrid stroke="#F0E3DA" strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fill: "#5D4D46", fontSize: 12 }} minTickGap={32} />
                    <YAxis tick={{ fill: "#5D4D46", fontSize: 12 }} width={40} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, borderColor: "#EAD9DF" }}
                      formatter={(v: number) => [fmtInt(v), "Transaksi"]}
                    />
                    <Line
                      type="monotone"
                      dataKey="transactions"
                      stroke="#E85D8A"
                      strokeWidth={2.5}
                      dot={false}
                      isAnimationActive={!reduced}
                      animationDuration={450}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="chartCard">
              <h3 style={{ marginBottom: 4 }}>Jam Paling Ramai</h3>
              <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginBottom: 12 }}>
                Banyaknya struk belanja berdasarkan jam buka toko
              </p>
              <div className="chartBox">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.by_hour}>
                    <CartesianGrid stroke="#F0E3DA" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: "#5D4D46", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#5D4D46", fontSize: 12 }} width={40} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, borderColor: "#EAD9DF" }}
                      formatter={(v: number) => [fmtInt(v), "Transaksi"]}
                    />
                    <Bar
                      dataKey="transactions"
                      fill="#7C6BD9"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={!reduced}
                      animationDuration={450}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <h2 style={{ marginBottom: 12 }}>Menu Terlaris &amp; Catatan Singkat</h2>
          <div className="gridWorkspace">
            <div className="chartCard">
              <h3 style={{ marginBottom: 4 }}>
                <Coffee size={17} style={{ verticalAlign: "-3px", marginRight: 6 }} />
                10 Menu Paling Laris
              </h3>
              <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginBottom: 12 }}>
                Diurutkan dari produk yang paling sering dibeli pelanggan
              </p>
              <div className="chartBox" style={{ height: 320 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.top_products} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid stroke="#F0E3DA" strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fill: "#5D4D46", fontSize: 12 }} />
                    <YAxis
                      type="category"
                      dataKey="item"
                      width={102}
                      tick={{ fill: "#2B211D", fontSize: 12 }}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, borderColor: "#EAD9DF" }}
                      formatter={(v: number) => [fmtInt(v), "Kali dibeli"]}
                    />
                    <Bar
                      dataKey="count"
                      fill="#D96C92"
                      radius={[0, 6, 6, 0]}
                      isAnimationActive={!reduced}
                      animationDuration={450}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glassCard">
              <h3 style={{ marginBottom: 8 }}>Kesimpulan Cepat</h3>
              <div className="dividerList" style={{ marginBottom: 18 }}>
                {data.insights.map((ins) => (
                  <div key={ins.title} className="dividerItem">
                    <strong style={{ color: "var(--espresso-ink)", display: "block", marginBottom: 2 }}>
                      {ins.title}
                    </strong>
                    <p style={{ fontSize: "0.9rem", color: "var(--prose-roast)" }}>{ins.body}</p>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <Link href="/clustering" className="btnPrimary">
                  Cek Pola Belanja <ArrowRight size={16} />
                </Link>
                <Link href="/association" className="btnSecondary">
                  Cari Saran Pasangan
                </Link>
                <Link href="/dataset" className="btnGhost">
                  Lihat Semua Data
                </Link>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </PageEnter>
  );
}
