"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Info } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageEnter } from "@/components/MotionPrimitives";
import { apiGet } from "@/lib/api";
import { fmtDec2, fmtDec4, fmtInt, fmtPct2 } from "@/lib/format";

type TabId = "clustering" | "association";

interface KEvalRow {
  k: number;
  inertia?: number;
  silhouette: number;
  davies_bouldin: number;
  calinski_harabasz: number;
}

interface LinkageRow {
  linkage: string;
  silhouette: number;
  davies_bouldin: number;
  calinski_harabasz: number;
  cluster_sizes: number[];
}

interface ModelsPayload {
  clustering: {
    models: Record<
      string,
      {
        id: string;
        label: string;
        inference_strategy: string;
        label_correction_note: string;
        metrics: {
          silhouette: number;
          davies_bouldin: number;
          calinski_harabasz: number;
          inertia?: number;
        };
        k_evaluation?: KEvalRow[];
        linkage_comparison?: LinkageRow[];
      }
    >;
    crosstab_km_vs_ah: Record<string, Record<string, number>>;
  };
  association: {
    models: Record<
      string,
      {
        id: string;
        label: string;
        total_transactions: number;
        min_support: number;
        min_confidence: number;
        max_len: number;
        total_itemsets: number;
        total_rules: number;
        execution_time_seconds: number | null;
        metadata_caveat: string;
      }
    >;
    min_support_experiment: Array<{
      min_support: number;
      frequent_itemsets: number;
      rules_min_conf_0_30: number;
      rules_lift_gt_1: number;
    }>;
  };
  unverified_items: string[];
}

function AnalyticsInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const tab: TabId = sp.get("tab") === "association" ? "association" : "clustering";
  const [data, setData] = useState<ModelsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<ModelsPayload>("/models")
      .then((r) => setData(r.data))
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return (
      <div className="container">
        <div className="alertBox alertError">{error}</div>
      </div>
    );
  }

  const km = data?.clustering.models.kmeans;
  const ah = data?.clustering.models.agglomerative;

  return (
    <PageEnter className="container">
      <div className="pageHeader">
        <h1>Performa &amp; Perbandingan Metode</h1>
        <p className="pageLead">
          Ringkasan uji kualitas keempat metode berdasarkan catatan penjualan The Bread Basket agar
          hasil analisis mudah dibandingkan dan transparan.
        </p>
      </div>

      <div className="tabRow" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "clustering"}
          className={`tabPill ${tab === "clustering" ? "tabPillActive" : ""}`}
          onClick={() => router.push("/model-analytics?tab=clustering")}
        >
          Pengelompokan Belanja
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "association"}
          className={`tabPill ${tab === "association" ? "tabPillActive" : ""}`}
          onClick={() => router.push("/model-analytics?tab=association")}
        >
          Saran Pasangan Produk
        </button>
      </div>

      {!data ? (
        <div className="skeleton" style={{ height: 320 }} />
      ) : tab === "clustering" && km && ah ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <h2 style={{ marginBottom: -10 }}>Skor Pemisahan Kelompok (3 Kelompok)</h2>
          <div className="gridTwo">
            {[km, ah].map((m) => (
              <div key={m.id} className="glassCard">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                  <h3>{m.label}</h3>
                  <span className="badge badgeInfo">
                    {m.inference_strategy === "nearest_neighbor_reference"
                      ? "Kemiripan contoh historis"
                      : "Rata-rata kelompok"}
                  </span>
                </div>
                <p style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)", marginTop: 8 }}>
                  {m.id === "kmeans"
                    ? "Memisahkan struk ke dalam 3 pola utama: pagi sedikit, sore sedikit, dan siang/banyak item."
                    : "Mengelompokkan struk secara bertahap (Ward) dan memberi label Cluster 0, Cluster 1, Cluster 2."}
                </p>
                <div className="metricStrip">
                  <div className="metricCell">
                    <span className="metricCellLabel">Kerapian (Silhouette ↑)</span>
                    <span className="metricCellVal">{fmtDec4(m.metrics.silhouette)}</span>
                  </div>
                  <div className="metricCell">
                    <span className="metricCellLabel">Jarak tumpang (DBI ↓)</span>
                    <span className="metricCellVal">{fmtDec4(m.metrics.davies_bouldin)}</span>
                  </div>
                  <div className="metricCell">
                    <span className="metricCellLabel">Kepadatan (CH ↑)</span>
                    <span className="metricCellVal">{fmtDec2(m.metrics.calinski_harabasz)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="gridTwo">
            <div className="chartCard">
              <h3 style={{ marginBottom: 4 }}>Perbandingan Kualitas Pengelompokan</h3>
              <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginBottom: 10 }}>
                Silhouette lebih tinggi dan Davies–Bouldin lebih rendah menandakan batas kelompok lebih
                rapi.
              </p>
              <div className="chartBox">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[
                      {
                        metric: "Silhouette (↑)",
                        KMeans: km.metrics.silhouette,
                        AH: ah.metrics.silhouette,
                      },
                      {
                        metric: "Davies–Bouldin (↓)",
                        KMeans: km.metrics.davies_bouldin,
                        AH: ah.metrics.davies_bouldin,
                      },
                    ]}
                  >
                    <CartesianGrid stroke="#F0E3DA" strokeDasharray="3 3" />
                    <XAxis dataKey="metric" tick={{ fill: "#5D4D46", fontSize: 12 }} />
                    <YAxis tick={{ fill: "#5D4D46", fontSize: 12 }} width={38} />
                    <Tooltip formatter={(v: number) => fmtDec4(v)} />
                    <Legend formatter={(val) => <span style={{ color: "#2B211D" }}>{val}</span>} />
                    <Bar dataKey="KMeans" name="K-Means" fill="#E85D8A" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="AH" name="Agglomerative" fill="#7C6BD9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glassCard">
              <h3 style={{ marginBottom: 6 }}>Perbandingan Anggota Kelompok (9.465 Struk)</h3>
              <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 12 }}>
                Nomor kelompok antara K-Means dan AH tidak sama persis, sehingga keduanya dibaca lewat
                ciri rata-ratanya.
              </p>
              <div className="tablePlain">
                <table className="dataTable">
                  <thead>
                    <tr>
                      <th>K-Means \ AH</th>
                      <th className="numCell">Cluster 0</th>
                      <th className="numCell">Cluster 1</th>
                      <th className="numCell">Cluster 2</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["0", "Pagi item sedikit"],
                      ["1", "Sore item sedikit"],
                      ["2", "Siang item banyak"],
                    ].map(([k, lbl]) => (
                      <tr key={k}>
                        <td><strong>{lbl}</strong></td>
                        <td className="numCell">{fmtInt(data.clustering.crosstab_km_vs_ah[k]?.["0"])}</td>
                        <td className="numCell">{fmtInt(data.clustering.crosstab_km_vs_ah[k]?.["1"])}</td>
                        <td className="numCell">{fmtInt(data.clustering.crosstab_km_vs_ah[k]?.["2"])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <h2 style={{ marginBottom: -10 }}>Pengujian Jumlah Kelompok &amp; Metode Penggabungan</h2>
          <div className="gridTwo">
            {km.k_evaluation && km.k_evaluation.length > 0 && (
              <div className="chartCard">
                <h3 style={{ marginBottom: 4 }}>Uji Jumlah Kelompok K-Means (2–9 Kelompok)</h3>
                <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginBottom: 10 }}>
                  Dipilih 3 kelompok karena paling seimbang dengan nilai Silhouette tertinggi (0,419).
                </p>
                <div className="chartBox">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={km.k_evaluation}>
                      <CartesianGrid stroke="#F0E3DA" strokeDasharray="3 3" />
                      <XAxis dataKey="k" tick={{ fill: "#5D4D46", fontSize: 12 }} />
                      <YAxis yAxisId="left" tick={{ fill: "#5D4D46", fontSize: 12 }} width={48} />
                      <YAxis yAxisId="right" orientation="right" domain={[0.3, 0.45]} tick={{ fill: "#5D4D46", fontSize: 12 }} width={44} />
                      <Tooltip />
                      <Legend formatter={(val) => <span style={{ color: "#2B211D" }}>{val}</span>} />
                      <Line yAxisId="left" type="monotone" dataKey="inertia" name="Sebaran (Inertia)" stroke="#E85D8A" strokeWidth={2.5} />
                      <Line yAxisId="right" type="monotone" dataKey="silhouette" name="Silhouette" stroke="#7C6BD9" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {ah.linkage_comparison && ah.linkage_comparison.length > 0 && (
              <div className="glassCard">
                <h3 style={{ marginBottom: 6 }}>Perbandingan Cara Menggabungkan Kelompok (AH)</h3>
                <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 12 }}>
                  Metode <strong>ward</strong> dipilih karena membagi 3 kelompok dengan ukuran yang
                  seimbang, bukan memisahkan beberapa transaksi pencilan saja.
                </p>
                <div className="tablePlain">
                  <table className="dataTable">
                    <thead>
                      <tr>
                        <th>Cara Gabung</th>
                        <th className="numCell">Silhouette</th>
                        <th className="numCell">DBI</th>
                        <th>Ukuran Kelompok</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ah.linkage_comparison.map((row) => (
                        <tr key={row.linkage}>
                          <td>
                            <strong>{row.linkage}</strong>{" "}
                            {row.linkage === "ward" && <span className="badge badgeSuccess">Dipakai</span>}
                          </td>
                          <td className="numCell">{fmtDec4(row.silhouette)}</td>
                          <td className="numCell">{fmtDec4(row.davies_bouldin)}</td>
                          <td className="tabular">{row.cluster_sizes.map((x) => fmtInt(x)).join(" / ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <h2 style={{ marginBottom: -10 }}>Ringkasan Metode Rekomendasi</h2>
          <div className="gridTwo">
            {Object.values(data.association.models).map((m) => (
              <div key={m.id} className="glassCard">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                  <h3>{m.label}</h3>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <span className="badge badgeSuccess">{fmtInt(m.total_transactions)} struk</span>
                    {m.execution_time_seconds != null && (
                      <span className="badge badgeInfo">
                        Waktu proses: {fmtDec4(m.execution_time_seconds)} dtk
                      </span>
                    )}
                  </div>
                </div>
                <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)", marginBottom: 12 }}>
                  Menemukan <strong>{m.total_itemsets}</strong> kombinasi produk sering muncul (batas
                  minimal {fmtPct2(m.min_support)}) dan <strong>{m.total_rules}</strong> pasangan saran
                  produk (minimal peluang {fmtPct2(m.min_confidence)}).
                </p>
                <div className="alertBox alertWarning">
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: "0.84rem" }}>
                    {m.id === "eclat"
                      ? "Catatan koreksi kasir (1 transaksi) tidak diikutkan sehingga memakai 9.464 struk."
                      : "Semua 19 pasangan saran tetap ditampilkan (termasuk yang kekuatannya di bawah 1,2×) agar kasir bisa memilih yang paling relevan."}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="chartCard">
            <h3 style={{ marginBottom: 4 }}>Pengaruh Batas Kemunculan Produk</h3>
            <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 10 }}>
              Batas minimal 1% dipakai agar kombinasi roti yang jarang tetap bisa memberi saran yang
              beragam (pada batas 5% hanya tersisa 1 pasangan saran).
            </p>
            <div className="chartBox">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.association.min_support_experiment}>
                  <CartesianGrid stroke="#F0E3DA" strokeDasharray="3 3" />
                  <XAxis dataKey="min_support" tickFormatter={(v) => `${v * 100}%`} tick={{ fill: "#5D4D46", fontSize: 12 }} />
                  <YAxis tick={{ fill: "#5D4D46", fontSize: 12 }} width={36} />
                  <Tooltip />
                  <Legend formatter={(val) => <span style={{ color: "#2B211D" }}>{val}</span>} />
                  <Bar dataKey="frequent_itemsets" name="Kombinasi Populer" fill="#159A8C" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="rules_min_conf_0_30" name="Saran Pasangan" fill="#E79A2E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {data && data.unverified_items.length > 0 && (
        <div className="glassCard" style={{ marginTop: 22 }}>
          <h2 style={{ marginBottom: 8, fontSize: "1.12rem" }}>
            <Info size={17} style={{ verticalAlign: "-3px", marginRight: 6 }} />
            Catatan Kelengkapan Data
          </h2>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.87rem", display: "grid", gap: 6 }}>
            {data.unverified_items.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
        </div>
      )}
    </PageEnter>
  );
}

export default function ModelAnalyticsPage() {
  return (
    <Suspense fallback={<div className="container skeleton" style={{ height: 420 }} />}>
      <AnalyticsInner />
    </Suspense>
  );
}
