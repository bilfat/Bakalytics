"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  Info,
  Minus,
  Plus,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageEnter, ResultReveal } from "@/components/MotionPrimitives";
import { ProductPicker } from "@/components/ProductPicker";
import { Time24Select } from "@/components/Time24Select";
import {
  ApiClientError,
  apiGet,
  apiPostForm,
  apiPostJson,
  downloadExport,
} from "@/lib/api";
import {
  algColor,
  algLabel,
  fmtDateTime24,
  fmtDec2,
  fmtDec4,
  fmtInt,
  fmtPct1,
} from "@/lib/format";

type TabId = "profiles" | "single" | "batch";
type SingleInputMode = "manual" | "cart";

interface ClusterProfile {
  cluster_id: number;
  label: string;
  display_label?: string;
  count: number;
  share: number;
  mean_jumlah_item: number;
  mean_unique_items: number;
  mean_jam_transaksi: number;
  mean_jam_display: string;
  weekend_share: number;
  stats_summary: string;
  characteristics?: string;
  business_opportunity?: string;
  meaning?: string;
  sample_transactions?: Array<{
    transaction_id: string;
    date_time: string;
    jumlah_item: number;
    items: string[];
  }>;
}

interface ProfilesPayload {
  algorithms: Record<
    string,
    {
      id: string;
      label: string;
      status: string;
      inference_strategy: string;
      label_correction_note: string;
      profiles: ClusterProfile[];
    }
  >;
}

interface PredictResultItem {
  algorithm: string;
  status: string;
  cluster_id: number;
  cluster_label: string;
  display_label?: string;
  characteristics?: string;
  business_opportunity?: string;
  meaning?: string;
  inference_strategy: string;
  distance_to_centroid?: number;
  nearest_distance?: number;
  nearest_reference_index?: number;
  profile_summary?: ClusterProfile;
  reason?: string;
}

interface ComparisonPayload {
  alignment: "serupa" | "sebagian_serupa" | "berbeda";
  same_display_label: boolean;
  item_mean_diff: number;
  time_mean_diff_minutes: number;
  kmeans_summary: {
    display_label: string;
    mean_jumlah_item: number;
    mean_jam_display: string;
  };
  agglomerative_summary: {
    display_label: string;
    mean_jumlah_item: number;
    mean_jam_display: string;
  };
  summary: string;
}

interface PredictPayload {
  mode: string;
  input_features: {
    jumlah_item: number;
    jam_transaksi: number;
    jam_display: string;
  };
  results: Record<string, PredictResultItem>;
  comparison?: ComparisonPayload | null;
}

interface BatchPreview {
  ready: boolean;
  preview_digest: string;
  summary: {
    total_rows: number;
    total_transactions: number;
    total_uploaded_transactions?: number;
    valid_transactions?: number;
    failed_transactions?: number;
    out_of_range_count?: number;
    error_count: number;
    warning_count: number;
  };
  sample_transactions: Array<{
    transaction_id: string;
    jumlah_item: number;
    jam_display: string;
    products_preview: string;
    out_of_range: boolean;
  }>;
  errors: Array<{ row?: number; transaction_id?: string; field?: string; message: string }>;
  warnings: Array<{ code?: string; transaction_id?: string; message: string }>;
}

interface BatchAlgoDistributionItem {
  cluster_id: number;
  cluster_label: string;
  display_label: string;
  count: number;
  share: number;
  percentage: number;
  characteristics?: string;
  business_opportunity?: string;
  mean_jumlah_item?: number;
  mean_jam_display?: string;
}

interface BatchRun {
  algorithms: string[];
  total_transactions: number;
  summary?: {
    total_uploaded_transactions: number;
    succeeded: number;
    failed: number;
    out_of_range_count: number;
  };
  distribution: Record<string, Record<string, number>>;
  by_algorithm?: Record<
    string,
    {
      cluster_count: number;
      dominance_type?: "single" | "tie" | "uniform" | "none";
      dominant_clusters?: string[];
      distribution: BatchAlgoDistributionItem[];
      top_finding: string;
      opportunity: string | null;
    }
  >;
  results: Array<{
    transaction_id: string;
    jumlah_item: number;
    jam_display: string;
    out_of_range: boolean;
    predictions: Record<string, PredictResultItem>;
  }>;
  warnings?: Array<{ code?: string; transaction_id?: string; message: string }>;
}

const CLUSTER_COLORS = ["#D96C92", "#8A5A44", "#7C6BD9"];
const BATCH_PREVIEW_CAP = 100;

function formatShortLabel(label: string): string {
  if (label === "Pembelian Lebih Banyak di Siang Hari") return "Siang (Banyak Produk)";
  if (label === "Pembelian Ringan Siang–Sore Hari") return "Ringan Siang–Sore";
  if (label === "Pembelian Ringan Pagi Hari") return "Ringan Pagi Hari";
  if (label === "Pembelian Pagi Hari") return "Pagi Hari";
  if (label === "Pembelian Sore Hari") return "Sore Hari";
  return label;
}

const FALLBACK_DISPLAY_LABELS: Record<string, Record<number, string>> = {
  kmeans: {
    0: "Pembelian Pagi Hari",
    1: "Pembelian Sore Hari",
    2: "Pembelian Lebih Banyak di Siang Hari",
  },
  agglomerative: {
    0: "Pembelian Lebih Banyak di Siang Hari",
    1: "Pembelian Ringan Siang–Sore Hari",
    2: "Pembelian Ringan Pagi Hari",
  },
};

function resolveDisplayLabel(algorithm: string, clusterId: number, displayLabel?: string, rawLabel?: string): string {
  return displayLabel || FALLBACK_DISPLAY_LABELS[algorithm]?.[clusterId] || rawLabel || `Kelompok ${clusterId}`;
}

function resolveInitialTab(rawTab: string | null): TabId {
  if (rawTab === "batch") return "batch";
  if (rawTab === "single" || rawTab === "manual" || rawTab === "cart") return "single";
  return "profiles";
}

function ClusteringInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const rawMode = sp.get("mode");
  const tab: TabId = resolveInitialTab(rawTab);

  const [singleMode, setSingleMode] = useState<SingleInputMode>(
    rawTab === "cart" || rawMode === "cart" ? "cart" : "manual"
  );
  const [selectedAlgs, setSelectedAlgs] = useState<string[]>(["kmeans", "agglomerative"]);
  const [profiles, setProfiles] = useState<ProfilesPayload | null>(null);
  const [profilesErr, setProfilesErr] = useState<string | null>(null);

  // Manual form state
  const [jumlahItem, setJumlahItem] = useState("2");
  const [jam, setJam] = useState("10:30");

  // Cart builder state
  const [cartNames, setCartNames] = useState<string[]>(["Coffee", "Pastry"]);
  const [cartQty, setCartQty] = useState<Record<string, number>>({ Coffee: 1, Pastry: 1 });
  const [cartJam, setCartJam] = useState("10:30");

  // Unified single-transaction prediction state
  const [singleRes, setSingleRes] = useState<PredictPayload | null>(null);
  const [singleWarn, setSingleWarn] = useState<string[]>([]);
  const [singleErr, setSingleErr] = useState<string | null>(null);
  const [singleBusy, setSingleBusy] = useState(false);
  const [singleDirtyNotice, setSingleDirtyNotice] = useState(false);
  const singleSeqRef = useRef(0);

  // Batch analysis state
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<BatchPreview | null>(null);
  const [batchRes, setBatchRes] = useState<BatchRun | null>(null);
  const [batchErr, setBatchErr] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [visibleBatchRows, setVisibleBatchRows] = useState(BATCH_PREVIEW_CAP);
  const batchSeqRef = useRef(0);

  useEffect(() => {
    if (rawTab === "cart" || rawMode === "cart") {
      setSingleMode("cart");
    } else if (rawTab === "manual" || rawMode === "manual") {
      setSingleMode("manual");
    }
  }, [rawTab, rawMode]);

  useEffect(() => {
    apiGet<ProfilesPayload>("/clustering/profiles")
      .then((r) => {
        setProfiles(r.data);
        setProfilesErr(null);
      })
      .catch((err) => {
        setProfilesErr((err as ApiClientError).message || "Gagal memuat ringkasan pola belanja.");
      });
  }, []);

  const invalidateSingleResult = () => {
    singleSeqRef.current += 1;
    setSingleBusy(false);
    if (singleRes || singleWarn.length > 0 || singleErr) {
      setSingleRes(null);
      setSingleWarn([]);
      setSingleErr(null);
      setSingleDirtyNotice(true);
    }
  };

  const handlePreview = async (f: File, algsOverride?: string[]) => {
    const activeAlgs = algsOverride || selectedAlgs;
    const seq = ++batchSeqRef.current;
    setFile(f);
    setPreview(null);
    setBatchRes(null);
    setBatchErr(null);
    setPreviewBusy(true);
    setBatchBusy(false);
    setVisibleBatchRows(BATCH_PREVIEW_CAP);
    const fd = new FormData();
    fd.append("file", f);
    fd.append("algorithms", activeAlgs.join(","));
    try {
      const res = await apiPostForm<BatchPreview>("/clustering/batch/preview", fd);
      if (seq === batchSeqRef.current) {
        setPreview(res.data);
      }
    } catch (err) {
      if (seq === batchSeqRef.current) {
        setPreview(null);
        setBatchErr((err as ApiClientError).message);
      }
    } finally {
      if (seq === batchSeqRef.current) {
        setPreviewBusy(false);
      }
    }
  };

  const handleClearBatchFile = () => {
    batchSeqRef.current += 1;
    setFile(null);
    setPreview(null);
    setBatchRes(null);
    setBatchErr(null);
    setPreviewBusy(false);
    setBatchBusy(false);
    setVisibleBatchRows(BATCH_PREVIEW_CAP);
  };

  const toggleAlg = (aid: string) => {
    const nextAlgs = selectedAlgs.includes(aid)
      ? selectedAlgs.length > 1
        ? selectedAlgs.filter((x) => x !== aid)
        : selectedAlgs
      : [...selectedAlgs, aid];
    if (nextAlgs.join(",") === selectedAlgs.join(",")) return;
    setSelectedAlgs(nextAlgs);
    invalidateSingleResult();
    if (file) {
      void handlePreview(file, nextAlgs);
    } else {
      setPreview(null);
      setBatchRes(null);
    }
  };

  const switchTab = (next: TabId) => router.push(`/clustering?tab=${next}`);

  const switchSingleMode = (mode: SingleInputMode) => {
    if (mode !== singleMode) {
      invalidateSingleResult();
    }
    setSingleMode(mode);
    setSingleErr(null);
    router.replace(`/clustering?tab=single&mode=${mode}`, { scroll: false });
  };

  const runManual = async (e: React.FormEvent) => {
    e.preventDefault();
    const seq = ++singleSeqRef.current;
    setSingleBusy(true);
    setSingleErr(null);
    setSingleWarn([]);
    setSingleDirtyNotice(false);
    try {
      const res = await apiPostJson<PredictPayload>("/clustering/predict", {
        mode: "manual",
        jumlah_item: Number(jumlahItem),
        jam_transaksi: jam,
        algorithms: selectedAlgs,
      });
      if (seq === singleSeqRef.current) {
        setSingleRes(res.data);
        setSingleWarn(res.warnings.map((w) => (typeof w === "string" ? w : w.message || "")));
      }
    } catch (err) {
      if (seq === singleSeqRef.current) {
        setSingleErr((err as ApiClientError).message);
      }
    } finally {
      if (seq === singleSeqRef.current) {
        setSingleBusy(false);
      }
    }
  };

  const runCart = async () => {
    if (cartNames.length === 0) {
      setSingleErr("Pilih minimal satu produk terlebih dahulu untuk menyusun keranjang.");
      return;
    }
    const seq = ++singleSeqRef.current;
    setSingleBusy(true);
    setSingleErr(null);
    setSingleWarn([]);
    setSingleDirtyNotice(false);
    try {
      const res = await apiPostJson<PredictPayload>("/clustering/predict", {
        mode: "cart",
        items: cartNames.map((name) => ({ product: name, quantity: cartQty[name] || 1 })),
        jam_transaksi: cartJam,
        algorithms: selectedAlgs,
      });
      if (seq === singleSeqRef.current) {
        setSingleRes(res.data);
        setSingleWarn(res.warnings.map((w) => (typeof w === "string" ? w : w.message || "")));
      }
    } catch (err) {
      if (seq === singleSeqRef.current) {
        setSingleErr((err as ApiClientError).message);
      }
    } finally {
      if (seq === singleSeqRef.current) {
        setSingleBusy(false);
      }
    }
  };

  const handleRunBatch = async () => {
    if (!file || !preview || !preview.ready) return;
    const seq = ++batchSeqRef.current;
    setBatchBusy(true);
    setBatchErr(null);
    setVisibleBatchRows(BATCH_PREVIEW_CAP);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("algorithms", selectedAlgs.join(","));
    fd.append("preview_digest", preview.preview_digest);
    try {
      const res = await apiPostForm<BatchRun>("/clustering/batch/predict", fd);
      if (seq === batchSeqRef.current) {
        setBatchRes(res.data);
      }
    } catch (err) {
      if (seq === batchSeqRef.current) {
        setBatchErr((err as ApiClientError).message);
      }
    } finally {
      if (seq === batchSeqRef.current) {
        setBatchBusy(false);
      }
    }
  };

  const cartTotalCount = cartNames.reduce((acc, n) => acc + (cartQty[n] || 1), 0);

  const renderSingleResults = (payload: PredictPayload, warnings: string[]) => {
    const entries = Object.values(payload.results).filter((r) => r.status === "ready");
    const unavailable = Object.values(payload.results).filter((r) => r.status !== "ready");
    const outOfRange = payload.input_features.jumlah_item > 11 || warnings.length > 0;

    return (
      <ResultReveal>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* 1. Prominent out-of-range warning on main result surface */}
          {outOfRange && (
            <div className="alertBox alertWarning" role="alert">
              <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong style={{ display: "block", marginBottom: 2 }}>
                  Di luar rentang data pelatihan (1–11 produk)
                </strong>
                <span>
                  Transaksi ini memiliki {fmtInt(payload.input_features.jumlah_item)} produk,
                  sedangkan data historis The Bread Basket yang digunakan untuk melatih model berisi
                  1–11 produk per transaksi. Hasil pengelompokan tetap dihitung oleh sistem, namun
                  gunakan interpretasinya dengan pertimbangan tambahan.
                </span>
              </div>
            </div>
          )}

          {/* 2. Analyzed input recap + algorithm comparison */}
          <div className="glassCard">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <span className="badge badgeSuccess">
                <CheckCircle2 size={15} />
                Transaksi berhasil dianalisis
              </span>
              <span className="tabular" style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)" }}>
                Data dianalisis: <strong style={{ color: "var(--espresso-ink)" }}>{fmtInt(payload.input_features.jumlah_item)} produk</strong> pukul{" "}
                <strong style={{ color: "var(--espresso-ink)" }}>{payload.input_features.jam_display}</strong>
              </span>
            </div>

            {payload.comparison && (
              <div className="insetBlock" style={{ marginTop: 10 }}>
                <h3 style={{ fontSize: "0.95rem", marginBottom: 4 }}>
                  Perbandingan Hasil Kedua Metode
                </h3>
                <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                  {payload.comparison.summary}
                </p>
              </div>
            )}
          </div>

          {/* Unavailable fallback */}
          {unavailable.map((item) => (
            <div key={item.algorithm} className="alertBox alertError" role="alert">
              <XCircle size={18} />
              <span>
                {algLabel(item.algorithm)}: {item.reason || "Model belum tersedia."}
              </span>
            </div>
          ))}

          {/* 3. Side-by-side (or single) algorithm result cards in exact narrative order */}
          <div className={entries.length > 1 ? "gridTwo" : undefined} style={{ display: "grid", gap: 18 }}>
            {entries.map((r) => {
              const displayName = resolveDisplayLabel(r.algorithm, r.cluster_id, r.display_label, r.cluster_label);
              const avgItems = r.profile_summary?.mean_jumlah_item ?? 0;
              const avgJam = r.profile_summary?.mean_jam_display ?? "—";
              const meaningText =
                r.meaning ||
                `Waktu pembelian dan jumlah produk pada transaksi ini menyerupai karakteristik kelompok ${displayName.toLowerCase()} dari data historis The Bread Basket.`;
              const strategyText =
                r.business_opportunity ||
                r.profile_summary?.business_opportunity ||
                "Pertimbangkan penawaran paket produk yang sesuai dengan jam pembelian kelompok ini.";

              return (
                <article key={r.algorithm} className="glassCard">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      flexWrap: "wrap",
                      marginBottom: 10,
                    }}
                  >
                    <span className="badge badgeNeutral">
                      <span className="algDot" style={{ background: algColor(r.algorithm) }} />
                      {algLabel(r.algorithm)}
                    </span>
                    <span style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)" }}>
                      Transaksi berhasil dianalisis
                    </span>
                  </div>

                  <h3>{displayName}</h3>
                  <p style={{ marginTop: 6, fontSize: "0.9rem", color: "var(--prose-roast)" }}>
                    Transaksi ini memiliki karakteristik yang menyerupai kelompok{" "}
                    <strong>{displayName.toLowerCase()}</strong> berdasarkan analisis{" "}
                    {algLabel(r.algorithm)}.
                  </p>

                  {/* Perbandingan transaksi */}
                  <div style={{ marginTop: 16 }}>
                    <h4 style={{ fontSize: "0.9rem", marginBottom: 8 }}>Perbandingan transaksi</h4>
                    <div className="tablePlain">
                      <table className="dataTable">
                        <thead>
                          <tr>
                            <th>Karakteristik</th>
                            <th>Transaksi Anda</th>
                            <th>Rata-rata kelompok</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>Jumlah produk</td>
                            <td className="tabular">
                              <strong>{fmtInt(payload.input_features.jumlah_item)} produk</strong>
                            </td>
                            <td className="tabular">{fmtDec2(avgItems)} produk</td>
                          </tr>
                          <tr>
                            <td>Waktu pembelian</td>
                            <td className="tabular">
                              <strong>{payload.input_features.jam_display}</strong>
                            </td>
                            <td className="tabular">{avgJam}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Apa arti hasil ini? */}
                  <div style={{ marginTop: 16 }}>
                    <h4 style={{ fontSize: "0.92rem", marginBottom: 4 }}>Apa arti hasil ini?</h4>
                    <p style={{ fontSize: "0.89rem", color: "var(--prose-roast)" }}>
                      {meaningText}
                    </p>
                  </div>

                  {/* Rekomendasi strategi */}
                  <div className="insetBlock" style={{ marginTop: 14 }}>
                    <h4 style={{ fontSize: "0.92rem", marginBottom: 4 }}>Rekomendasi strategi</h4>
                    <p style={{ fontSize: "0.88rem", color: "var(--espresso-ink)" }}>
                      {strategyText}
                    </p>
                    <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                      Saran strategi ini merupakan usulan berbasis riwayat transaksi, bukan jaminan
                      kenaikan penjualan.
                    </p>
                  </div>

                  {/* Detail teknis model */}
                  <details
                    style={{
                      marginTop: 14,
                      paddingTop: 12,
                      borderTop: "1px solid var(--hairline-cocoa)",
                    }}
                  >
                    <summary
                      style={{
                        cursor: "pointer",
                        fontSize: "0.84rem",
                        fontWeight: 600,
                        color: "var(--muted-cocoa)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <ChevronDown size={15} />
                      Detail teknis model
                    </summary>
                    <div
                      style={{
                        marginTop: 10,
                        display: "grid",
                        gap: 6,
                        fontSize: "0.82rem",
                        color: "var(--prose-roast)",
                      }}
                    >
                      <div>
                        <strong>Label model asli:</strong> {r.cluster_label} (ID kelompok:{" "}
                        {r.cluster_id})
                      </div>
                      <div>
                        <strong>Perhitungan Karakteristik Transaksi:</strong>{" "}
                        {fmtInt(payload.input_features.jumlah_item)} produk • pukul{" "}
                        {payload.input_features.jam_display} ({fmtDec2(payload.input_features.jam_transaksi)}{" "}
                        jam desimal)
                      </div>
                      <div>
                        <strong>Pendekatan pencocokan:</strong>{" "}
                        {r.inference_strategy === "nearest_neighbor_reference"
                          ? `Transaksi referensi paling mirip (indeks referensi #${r.nearest_reference_index ?? "—"})`
                          : "Jarak ke titik pusat rata-rata kelompok (centroid)"}
                      </div>
                      <div>
                        <strong>Detail Teknis Analisis (jarak kemiripan):</strong>{" "}
                        <span className="tabular">
                          {r.distance_to_centroid != null
                            ? fmtDec4(r.distance_to_centroid)
                            : r.nearest_distance != null
                              ? fmtDec4(r.nearest_distance)
                              : "—"}
                        </span>
                      </div>
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
        </div>
      </ResultReveal>
    );
  };

  return (
    <PageEnter className="container">
      <div className="pageHeader">
        <h1>Kenali Pola Transaksi Pelanggan</h1>
        <p className="pageLead">
          Pahami kebiasaan pembelian pelanggan berdasarkan jumlah produk yang dibeli dan waktu
          transaksi. Gunakan informasi ini untuk membantu merencanakan promosi dan strategi
          penjualan.
        </p>
      </div>

      {/* Pemilihan Algoritma: Metode Analisis */}
      <section className="glassCard" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
          }}
        >
          <div style={{ maxWidth: "56ch" }}>
            <h2 style={{ fontSize: "1.15rem", marginBottom: 4 }}>Metode Analisis</h2>
            <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)" }}>
              Pilih metode pengelompokan yang ingin digunakan. Kamu juga dapat membandingkan hasil
              dari kedua metode.
            </p>
          </div>
          <div className="algSelectorRow" style={{ marginBottom: 0 }} aria-label="Metode Analisis">
            {["kmeans", "agglomerative"].map((aid) => {
              const active = selectedAlgs.includes(aid);
              return (
                <button
                  key={aid}
                  type="button"
                  className={`algOption ${active ? "algOptionActive" : ""}`}
                  aria-pressed={active}
                  onClick={() => toggleAlg(aid)}
                >
                  <span className="algDot" style={{ background: algColor(aid) }} />
                  {algLabel(aid)}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Submenu 3 tab */}
      <div className="tabRow" role="tablist" aria-label="Submenu Pola Belanja">
        {(
          [
            ["profiles", "Ringkasan Pola Belanja"],
            ["single", "Analisis Transaksi"],
            ["batch", "Analisis Banyak Transaksi"],
          ] as Array<[TabId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tabPill ${tab === id ? "tabPillActive" : ""}`}
            onClick={() => switchTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: RINGKASAN POLA BELANJA */}
      {tab === "profiles" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <div>
            <h2>Bagaimana Kebiasaan Pelanggan Berbelanja?</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Berdasarkan riwayat transaksi The Bread Basket, ditemukan beberapa kelompok pembelian
              dengan karakteristik yang berbeda. Kenali kapan pelanggan berbelanja dan berapa banyak
              produk yang biasanya mereka beli.
            </p>
          </div>

          {profilesErr && (
            <div className="alertBox alertError" role="alert">
              <XCircle size={18} />
              <span>{profilesErr}</span>
            </div>
          )}

          {!profiles && !profilesErr && (
            <div className="gridThree">
              <div className="skeleton" style={{ height: 240 }} />
              <div className="skeleton" style={{ height: 240 }} />
              <div className="skeleton" style={{ height: 240 }} />
            </div>
          )}

          {profiles &&
            selectedAlgs.map((aid) => {
              const alg = profiles.algorithms[aid];
              if (!alg) return null;
              const chartData = alg.profiles.map((p, idx) => {
                const resolved = resolveDisplayLabel(aid, p.cluster_id, p.display_label, p.label);
                return {
                  name: formatShortLabel(resolved),
                  fullName: resolved,
                  transaksi: p.count,
                  share: p.share,
                  color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
                };
              });

              return (
                <section key={aid} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <span className="algDot" style={{ background: algColor(aid) }} />
                    <h3>{alg.label}</h3>
                    <span className="badge badgeNeutral">
                      {alg.inference_strategy === "nearest_neighbor_reference"
                        ? "Berdasarkan kemiripan transaksi historis"
                        : "Berdasarkan rata-rata pusat kelompok"}
                    </span>
                  </div>

                  {/* Sebaran Kelompok Pembelian (Bar Chart) */}
                  <div className="chartCard">
                    <h4 style={{ marginBottom: 4 }}>Sebaran Kelompok Pembelian</h4>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 10 }}>
                      Distribusi aktual dari 9.465 transaksi historis The Bread Basket.
                    </p>
                    <div className="chartBox" style={{ height: 230 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(92, 64, 51, 0.12)" />
                          <XAxis
                            dataKey="name"
                            tick={{ fill: "#2B211D", fontSize: 12 }}
                            axisLine={{ stroke: "rgba(92, 64, 51, 0.2)" }}
                          />
                          <YAxis
                            tick={{ fill: "#2B211D", fontSize: 12 }}
                            axisLine={{ stroke: "rgba(92, 64, 51, 0.2)" }}
                            tickFormatter={(v) => fmtInt(Number(v))}
                          />
                          <Tooltip
                            formatter={(val: number, _name, item) => [
                              `${fmtInt(val)} transaksi (${fmtPct1(Number(item?.payload?.share ?? 0))})`,
                              item?.payload?.fullName || "Kelompok",
                            ]}
                          />
                          <Bar dataKey="transaksi" radius={[10, 10, 0, 0]} maxBarSize={76}>
                            {chartData.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* 3 Cluster Cards dengan copy dinamis per kelompok */}
                  <div className="gridThree">
                    {alg.profiles.map((p, idx) => {
                      const title = resolveDisplayLabel(aid, p.cluster_id, p.display_label, p.label);
                      return (
                        <article key={p.cluster_id} className="glassCard">
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              marginBottom: 4,
                            }}
                          >
                            <span
                              className="algDot"
                              style={{ background: CLUSTER_COLORS[idx % CLUSTER_COLORS.length] }}
                            />
                            <h4>{title}</h4>
                          </div>
                          <p
                            className="tabular"
                            style={{
                              fontSize: "0.86rem",
                              color: "var(--muted-cocoa)",
                              fontWeight: 600,
                            }}
                          >
                            {fmtInt(p.count)} transaksi · {fmtPct1(p.share)} dari seluruh transaksi
                          </p>

                          <div
                            className="metricStrip"
                            style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}
                          >
                            <div className="metricCell">
                              <span className="metricCellLabel">Rata-rata produk</span>
                              <span className="metricCellVal">{fmtDec2(p.mean_jumlah_item)}</span>
                            </div>
                            <div className="metricCell">
                              <span className="metricCellLabel">Rata-rata waktu</span>
                              <span className="metricCellVal">{p.mean_jam_display}</span>
                            </div>
                          </div>

                          <div style={{ marginTop: 14 }}>
                            <div
                              style={{
                                fontSize: "0.84rem",
                                fontWeight: 700,
                                color: "var(--espresso-ink)",
                                marginBottom: 4,
                              }}
                            >
                              Karakteristik pembelian
                            </div>
                            <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                              {p.characteristics || p.stats_summary}
                            </p>
                          </div>

                          <div className="insetBlock" style={{ marginTop: 14 }}>
                            <div
                              style={{
                                fontSize: "0.84rem",
                                fontWeight: 700,
                                color: "var(--espresso-ink)",
                                marginBottom: 4,
                              }}
                            >
                              Peluang bisnis
                            </div>
                            <p style={{ fontSize: "0.86rem", color: "var(--prose-roast)" }}>
                              {p.business_opportunity ||
                                "Sesuaikan ketersediaan produk dan penawaran promosi pada periode jam kelompok ini."}
                            </p>
                          </div>

                          {p.sample_transactions && p.sample_transactions.length > 0 && (
                            <p
                              style={{
                                fontSize: "0.82rem",
                                color: "var(--muted-cocoa)",
                                marginTop: 12,
                              }}
                            >
                              Contoh transaksi historis:{" "}
                              {p.sample_transactions
                                .slice(0, 2)
                                .map(
                                  (s) =>
                                    `#${s.transaction_id} (${s.jumlah_item} produk, ${fmtDateTime24(
                                      s.date_time
                                    )})`
                                )
                                .join(" · ")}
                            </p>
                          )}

                          <p
                            style={{
                              fontSize: "0.82rem",
                              color: "var(--muted-cocoa)",
                              marginTop: 8,
                            }}
                          >
                            Label model asli: {p.label}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
        </div>
      )}

      {/* TAB 2: ANALISIS TRANSAKSI */}
      {tab === "single" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <h2>Kenali Karakteristik Satu Transaksi</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Ingin mengetahui pola pembelian dari satu transaksi? Masukkan informasi struk
              penjualan atau susun keranjang belanja pelanggan. Sistem akan mencocokkannya dengan
              pola transaksi yang telah dipelajari sebelumnya.
            </p>
          </div>

          <div className="gridWorkspace">
            <div className="glassCard">
              {/* Sub-mode switch: Input Manual vs Susun Keranjang */}
              <div
                className="tabRow"
                role="tablist"
                aria-label="Cara memasukkan transaksi"
                style={{ marginBottom: 16 }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={singleMode === "manual"}
                  className={`tabPill ${singleMode === "manual" ? "tabPillActive" : ""}`}
                  onClick={() => switchSingleMode("manual")}
                >
                  Input Manual
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={singleMode === "cart"}
                  className={`tabPill ${singleMode === "cart" ? "tabPillActive" : ""}`}
                  onClick={() => switchSingleMode("cart")}
                >
                  Susun Keranjang
                </button>
              </div>

              {singleMode === "manual" ? (
                <form onSubmit={runManual}>
                  <h3 style={{ marginBottom: 4 }}>Informasi Transaksi</h3>
                  <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 16 }}>
                    Masukkan informasi berdasarkan struk penjualan pelanggan.
                  </p>

                  <div style={{ display: "grid", gap: 14 }}>
                    <div>
                      <label className="fieldLabel" htmlFor="cl-item">
                        Jumlah seluruh produk yang dibeli
                      </label>
                      <input
                        id="cl-item"
                        type="number"
                        min={1}
                        step={1}
                        required
                        className="inputControl"
                        value={jumlahItem}
                        onChange={(e) => {
                          setJumlahItem(e.target.value);
                          invalidateSingleResult();
                        }}
                      />
                      <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                        Contoh: 2 roti dan 1 kopi berjumlah 3 produk.
                      </p>
                    </div>

                    <div>
                      <label className="fieldLabel" htmlFor="cl-jam">
                        Waktu pembelian
                      </label>
                      <Time24Select
                        id="cl-jam"
                        value={jam}
                        onChange={(nextJam) => {
                          setJam(nextJam);
                          invalidateSingleResult();
                        }}
                        ariaLabel="Waktu pembelian dalam format 24 jam"
                      />
                      <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                        Masukkan jam yang tercantum pada struk dalam format 24 jam.
                      </p>
                    </div>

                    <div className="insetBlock" style={{ fontSize: "0.84rem", color: "var(--prose-roast)" }}>
                      <p>
                        Analisis Pola Belanja menggunakan jumlah produk dan waktu transaksi sebagai
                        dasar pengelompokan. Anda dapat menggunakan catatan transaksi dari toko
                        lain selama format data sesuai dengan ketentuan.
                      </p>
                      <p style={{ marginTop: 6, color: "var(--muted-cocoa)" }}>
                        Model tetap menggunakan pola transaksi historis The Bread Basket sebagai
                        acuan. Hasil terhadap toko lain perlu dipertimbangkan karena karakteristik
                        transaksinya dapat berbeda.
                      </p>
                    </div>

                    {singleErr && (
                      <div className="alertBox alertError" role="alert">
                        <XCircle size={18} /> <span>{singleErr}</span>
                      </div>
                    )}

                    <button type="submit" className="btnPrimary" disabled={singleBusy}>
                      {singleBusy ? "Sedang menganalisis…" : "Analisis Transaksi"}
                    </button>
                  </div>
                </form>
              ) : (
                <div>
                  <h3 style={{ marginBottom: 4 }}>Isi Keranjang Belanja</h3>
                  <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
                    Pilih produk yang dibeli pelanggan beserta jumlahnya. Sistem akan menghitung
                    total produk secara otomatis.
                  </p>

                  <div style={{ marginBottom: 14 }}>
                    <ProductPicker
                      purpose="clustering"
                      placeholder="Cari nama produk..."
                      selected={cartNames}
                      onChange={(next) => {
                        setCartNames(next);
                        setCartQty((prev) => {
                          const out: Record<string, number> = {};
                          next.forEach((n) => {
                            out[n] = prev[n] || 1;
                          });
                          return out;
                        });
                        invalidateSingleResult();
                      }}
                    />
                  </div>

                  {cartNames.length > 0 && (
                    <div className="dividerList" style={{ marginBottom: 14 }}>
                      {cartNames.map((name) => {
                        const q = cartQty[name] || 1;
                        return (
                          <div
                            key={name}
                            className="dividerItem"
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              paddingBlock: 8,
                            }}
                          >
                            <span style={{ fontWeight: 600, color: "var(--espresso-ink)" }}>
                              {name}
                            </span>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <button
                                type="button"
                                className="btnGhost"
                                aria-label={`Kurangi ${name}`}
                                onClick={() => {
                                  setCartQty((prev) => ({
                                    ...prev,
                                    [name]: Math.max(1, (prev[name] || 1) - 1),
                                  }));
                                  invalidateSingleResult();
                                }}
                              >
                                <Minus size={15} />
                              </button>
                              <span
                                className="tabular"
                                style={{ minWidth: 26, textAlign: "center", fontWeight: 700 }}
                              >
                                {q}
                              </span>
                              <button
                                type="button"
                                className="btnGhost"
                                aria-label={`Tambah ${name}`}
                                onClick={() => {
                                  setCartQty((prev) => ({
                                    ...prev,
                                    [name]: (prev[name] || 1) + 1,
                                  }));
                                  invalidateSingleResult();
                                }}
                              >
                                <Plus size={15} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div
                    className="insetBlock"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 14,
                    }}
                  >
                    <span style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                      Total produk dalam keranjang
                    </span>
                    <strong className="tabular" style={{ color: "var(--espresso-ink)" }}>
                      {fmtInt(cartTotalCount)} produk
                    </strong>
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <label className="fieldLabel" htmlFor="cart-jam">
                      Kapan transaksi ini terjadi?
                    </label>
                    <Time24Select
                      id="cart-jam"
                      value={cartJam}
                      onChange={(nextJam) => {
                        setCartJam(nextJam);
                        invalidateSingleResult();
                      }}
                      ariaLabel="Waktu pembelian keranjang dalam format 24 jam"
                    />
                  </div>

                  {singleErr && (
                    <div className="alertBox alertError" role="alert" style={{ marginBottom: 12 }}>
                      <XCircle size={18} /> <span>{singleErr}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    className="btnPrimary"
                    onClick={runCart}
                    disabled={singleBusy}
                    style={{ width: "100%" }}
                  >
                    {singleBusy ? "Sedang menganalisis…" : "Analisis Transaksi"}
                  </button>

                  <div
                    className="insetBlock"
                    style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 12 }}
                  >
                    <p>
                      Pemilihan nama produk di sini hanya digunakan sebagai alat bantu menghitung
                      total produk dalam keranjang. Analisis pengelompokan tetap didasarkan pada
                      jumlah produk dan waktu pembelian.
                    </p>
                    <p style={{ marginTop: 6 }}>
                      Jika produk Anda belum terdapat pada daftar katalog, gunakan mode{" "}
                      <strong>Input Manual</strong> atau <strong>Analisis Banyak Transaksi</strong>.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div>
              {singleDirtyNotice && !singleRes && !singleBusy && (
                <div className="alertBox alertInfo" role="status" style={{ marginBottom: 14 }}>
                  <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    Informasi transaksi telah berubah. Silakan jalankan analisis kembali untuk
                    mendapatkan hasil terbaru.
                  </span>
                </div>
              )}

              {singleBusy ? (
                <div className="glassCard">
                  <div className="skeleton" style={{ height: 180 }} />
                </div>
              ) : singleRes ? (
                renderSingleResults(singleRes, singleWarn)
              ) : (
                <div className="glassCard">
                  <h3 style={{ marginBottom: 6 }}>Hasil Analisis Transaksi</h3>
                  <p style={{ fontSize: "0.9rem", color: "var(--muted-cocoa)" }}>
                    Masukkan data struk atau susun keranjang belanja di sebelah kiri, lalu klik{" "}
                    <strong>Analisis Transaksi</strong> untuk melihat kelompok pembelian,
                    perbandingan transaksi, arti hasil, dan rekomendasi strateginya.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ANALISIS BANYAK TRANSAKSI */}
      {tab === "batch" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <h2>Analisis Catatan Penjualan Anda</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Unggah catatan penjualan untuk mengetahui pola pembelian dari sejumlah transaksi
              sekaligus. Sistem akan mengelompokkan setiap transaksi berdasarkan jumlah produk dan
              waktu pembelian.
            </p>
          </div>

          <div className="glassCard">
            <h3 style={{ marginBottom: 8 }}>Pilih File Penjualan Anda</h3>
            <div
              className="insetBlock"
              style={{ marginBottom: 16, fontSize: "0.86rem", color: "var(--prose-roast)" }}
            >
              <div style={{ fontWeight: 700, color: "var(--espresso-ink)", marginBottom: 4 }}>
                Ketentuan file &amp; cakupan analisis
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
                <li>
                  Format kolom wajib: <code>transaction_id</code>, <code>product</code>,{" "}
                  <code>quantity</code>, dan <code>date_time</code> (satu baris per produk; nomor
                  struk yang sama otomatis digabungkan menjadi satu transaksi).
                </li>
                <li>Batas ukuran file: maksimal 10 MB atau 20.000 baris data.</li>
                <li>
                  Analisis Pola Belanja menggunakan jumlah produk dan waktu transaksi sebagai dasar
                  pengelompokan. Anda dapat menggunakan catatan transaksi dari toko lain (nama produk
                  bebas) selama format data sesuai ketentuan.
                </li>
                <li>
                  Model tetap menggunakan pola transaksi historis <strong>The Bread Basket</strong>{" "}
                  (9.465 transaksi, rentang 1–11 produk) sebagai acuan. Hasil terhadap toko lain
                  perlu dipertimbangkan karena karakteristik transaksinya dapat berbeda.
                </li>
              </ul>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <a className="btnDownload" href="/api/v1/templates?task=clustering&format=csv">
                <Download size={16} /> Unduh Format Catatan Penjualan (CSV)
              </a>
              <a className="btnSecondary" href="/api/v1/templates?task=clustering&format=xlsx">
                <Download size={16} /> Unduh Format Catatan Penjualan (Excel)
              </a>
              {file && (
                <button type="button" className="btnGhost" onClick={handleClearBatchFile}>
                  <Trash2 size={15} /> Hapus File
                </button>
              )}
            </div>

            <label
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 6,
                padding: 22,
                borderRadius: "var(--r-control)",
                border: "2px dashed var(--ring-rose)",
                background: "var(--warm-well)",
                cursor: "pointer",
                textAlign: "center",
              }}
            >
              <Upload size={22} color="var(--berry-deep)" />
              <strong style={{ color: "var(--espresso-ink)" }}>
                {file ? `File aktif: ${file.name} (klik untuk ganti file)` : "Pilih file penjualan Anda"}
              </strong>
              <span style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                Gunakan file CSV atau Excel sesuai format yang tersedia.
              </span>
              <input
                type="file"
                accept=".csv,.xlsx"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handlePreview(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {batchErr && (
            <div className="alertBox alertError" role="alert">
              <XCircle size={18} /> <span>{batchErr}</span>
            </div>
          )}

          {previewBusy && (
            <div className="glassCard" role="status" aria-live="polite">
              <p style={{ fontWeight: 600, color: "var(--espresso-ink)", marginBottom: 10 }}>
                Sedang memeriksa format dan isi file penjualan Anda.
              </p>
              <div className="skeleton" style={{ height: 150 }} />
            </div>
          )}

          {!previewBusy && preview && (
            <div className="glassCard">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <div>
                  <h3>Periksa Data Sebelum Dianalisis</h3>
                  <p style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)", marginTop: 4 }}>
                    {fmtInt(preview.summary.total_rows)} baris data dikelompokkan menjadi{" "}
                    {fmtInt(
                      preview.summary.total_uploaded_transactions ??
                        preview.summary.total_transactions
                    )}{" "}
                    transaksi.
                  </p>
                </div>
                <span className={preview.ready ? "badge badgeSuccess" : "badge badgeError"}>
                  {preview.ready ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {preview.ready ? "Siap dianalisis" : "Perlu diperbaiki"}
                </span>
              </div>

              {/* Counts distinguishing uploaded, valid, failed, out of range */}
              <div className="gridKpi" style={{ marginBottom: 16 }}>
                <div className="insetBlock">
                  <span className="metricCellLabel">Total transaksi diunggah</span>
                  <span className="metricCellVal">
                    {fmtInt(
                      preview.summary.total_uploaded_transactions ??
                        preview.summary.total_transactions
                    )}
                  </span>
                </div>
                <div className="insetBlock">
                  <span className="metricCellLabel">Siap dianalisis</span>
                  <span className="metricCellVal">
                    {fmtInt(
                      preview.summary.valid_transactions ??
                        (preview.ready ? preview.summary.total_transactions : 0)
                    )}
                  </span>
                </div>
                <div className="insetBlock">
                  <span className="metricCellLabel">Gagal / bermasalah</span>
                  <span className="metricCellVal">
                    {fmtInt(preview.summary.failed_transactions ?? preview.summary.error_count)}
                  </span>
                </div>
                <div className="insetBlock">
                  <span className="metricCellLabel">Di luar rentang pelatihan (&gt;11 produk)</span>
                  <span className="metricCellVal">
                    {fmtInt(preview.summary.out_of_range_count ?? 0)}
                  </span>
                </div>
              </div>

              {preview.errors.length > 0 && (
                <div className="alertBox alertError" style={{ flexDirection: "column", marginBottom: 12 }}>
                  <strong>Kesalahan format yang harus diperbaiki sebelum analisis:</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {preview.errors.slice(0, 10).map((e, i) => (
                      <li key={i}>
                        Baris {e.row ?? "—"}: {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(preview.summary.out_of_range_count ?? 0) > 0 && (
                <div className="alertBox alertWarning" style={{ flexDirection: "column", marginBottom: 12 }}>
                  <strong>
                    Peringatan: {fmtInt(preview.summary.out_of_range_count ?? 0)} transaksi berada di
                    luar rentang data pelatihan (1–11 produk)
                  </strong>
                  <span>
                    Transaksi dengan lebih dari 11 produk tetap akan dianalisis dan ditandai agar
                    dapat ditinjau secara terpisah.
                  </span>
                </div>
              )}

              <div className="tablePlain" style={{ marginBottom: 16 }}>
                <table className="dataTable">
                  <thead>
                    <tr>
                      <th>No. Struk</th>
                      <th className="numCell">Produk</th>
                      <th>Waktu</th>
                      <th>Ringkasan Produk</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.sample_transactions.map((t) => (
                      <tr key={t.transaction_id}>
                        <td className="tabular">
                          <strong>{t.transaction_id}</strong>
                        </td>
                        <td className="numCell">{fmtInt(t.jumlah_item)}</td>
                        <td className="tabular">{t.jam_display}</td>
                        <td>{t.products_preview}</td>
                        <td>
                          {t.out_of_range ? (
                            <span className="badge badgeWarning">
                              Di luar rentang data pelatihan
                            </span>
                          ) : (
                            <span className="badge badgeSuccess">Siap</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                className="btnPrimary"
                disabled={!preview.ready || batchBusy}
                onClick={handleRunBatch}
              >
                {batchBusy ? "Sedang menganalisis…" : "Analisis Seluruh Transaksi"}
              </button>
            </div>
          )}

          {batchRes && (
            <ResultReveal>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                {/* Prominent warning if any transaction in batch is out of training range */}
                {(batchRes.summary?.out_of_range_count ?? 0) > 0 && (
                  <div className="alertBox alertWarning" role="alert">
                    <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong style={{ display: "block", marginBottom: 2 }}>
                        Di luar rentang data pelatihan
                      </strong>
                      <span>
                        Sebanyak {fmtInt(batchRes.summary?.out_of_range_count ?? 0)} transaksi dalam
                        file memiliki lebih dari 11 produk (rentang pelatihan The Bread Basket
                        adalah 1–11 produk). Transaksi tersebut tetap dikelompokkan dan diberi tanda
                        khusus pada tabel rincian.
                      </span>
                    </div>
                  </div>
                )}

                {/* Main batch summary card */}
                <div className="glassCard">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 12,
                      marginBottom: 16,
                    }}
                  >
                    <div>
                      <h3>Ringkasan Pola Penjualan Anda</h3>
                      <p style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)", marginTop: 4 }}>
                        Hasil pengelompokan aktual berdasarkan catatan penjualan yang Anda unggah.
                      </p>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <button
                        type="button"
                        className="btnDownload"
                        onClick={() =>
                          void downloadExport(
                            "clustering",
                            "csv",
                            batchRes.results.map((r) => ({
                              transaction_id: r.transaction_id,
                              jumlah_item: r.jumlah_item,
                              waktu: r.jam_display,
                              kmeans_kelompok:
                                r.predictions.kmeans?.display_label ||
                                r.predictions.kmeans?.cluster_label ||
                                "",
                              ah_kelompok:
                                r.predictions.agglomerative?.display_label ||
                                r.predictions.agglomerative?.cluster_label ||
                                "",
                              di_luar_rentang_pelatihan: r.out_of_range ? "ya" : "tidak",
                            })),
                            [
                              "transaction_id",
                              "jumlah_item",
                              "waktu",
                              "kmeans_kelompok",
                              "ah_kelompok",
                              "di_luar_rentang_pelatihan",
                            ]
                          )
                        }
                      >
                        <Download size={16} /> Unduh Hasil Analisis (CSV)
                      </button>
                      <button
                        type="button"
                        className="btnSecondary"
                        onClick={() =>
                          void downloadExport(
                            "clustering",
                            "xlsx",
                            batchRes.results.map((r) => ({
                              transaction_id: r.transaction_id,
                              jumlah_item: r.jumlah_item,
                              waktu: r.jam_display,
                              kmeans_kelompok:
                                r.predictions.kmeans?.display_label ||
                                r.predictions.kmeans?.cluster_label ||
                                "",
                              ah_kelompok:
                                r.predictions.agglomerative?.display_label ||
                                r.predictions.agglomerative?.cluster_label ||
                                "",
                              di_luar_rentang_pelatihan: r.out_of_range ? "ya" : "tidak",
                            })),
                            [
                              "transaction_id",
                              "jumlah_item",
                              "waktu",
                              "kmeans_kelompok",
                              "ah_kelompok",
                              "di_luar_rentang_pelatihan",
                            ]
                          )
                        }
                      >
                        <Download size={16} /> Unduh Hasil Analisis (Excel)
                      </button>
                    </div>
                  </div>

                  {/* Required explicit batch counters */}
                  <div className="gridKpi">
                    <div className="insetBlock">
                      <span className="metricCellLabel">Total transaksi diunggah</span>
                      <span className="metricCellVal">
                        {fmtInt(
                          batchRes.summary?.total_uploaded_transactions ??
                            batchRes.total_transactions
                        )}
                      </span>
                    </div>
                    <div className="insetBlock">
                      <span className="metricCellLabel">Berhasil dianalisis</span>
                      <span className="metricCellVal">
                        {fmtInt(batchRes.summary?.succeeded ?? batchRes.total_transactions)}
                      </span>
                    </div>
                    <div className="insetBlock">
                      <span className="metricCellLabel">Gagal dianalisis</span>
                      <span className="metricCellVal">
                        {fmtInt(batchRes.summary?.failed ?? 0)}
                      </span>
                    </div>
                    <div className="insetBlock">
                      <span className="metricCellLabel">Di luar rentang pelatihan</span>
                      <span className="metricCellVal">
                        {fmtInt(batchRes.summary?.out_of_range_count ?? 0)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Per-algorithm actual batch charts, findings & opportunities */}
                <div
                  className={batchRes.algorithms.length > 1 ? "gridTwo" : undefined}
                  style={{ display: "grid", gap: 20 }}
                >
                  {batchRes.algorithms.map((aid) => {
                    const algoStats = batchRes.by_algorithm?.[aid];
                    const dist = algoStats?.distribution ?? [];
                    const chartRows = dist.map((item, idx) => ({
                      name: formatShortLabel(item.display_label),
                      fullName: item.display_label,
                      jumlah: item.count,
                      share: item.share,
                      color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
                    }));

                    return (
                      <section key={aid} className="glassCard">
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            flexWrap: "wrap",
                            marginBottom: 12,
                          }}
                        >
                          <span className="badge badgeNeutral">
                            <span className="algDot" style={{ background: algColor(aid) }} />
                            {algLabel(aid)}
                          </span>
                          <span className="tabular" style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                            {fmtInt(algoStats?.cluster_count ?? dist.length)} kelompok terdeteksi
                          </span>
                        </div>

                        <h4 style={{ marginBottom: 6 }}>Sebaran Kelompok Pembelian</h4>
                        <div className="chartBox" style={{ height: 220, marginBottom: 14 }}>
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={chartRows}
                              margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                            >
                              <CartesianGrid
                                strokeDasharray="3 3"
                                stroke="rgba(92, 64, 51, 0.12)"
                              />
                              <XAxis
                                dataKey="name"
                                tick={{ fill: "#2B211D", fontSize: 12 }}
                                axisLine={{ stroke: "rgba(92, 64, 51, 0.2)" }}
                              />
                              <YAxis
                                tick={{ fill: "#2B211D", fontSize: 12 }}
                                axisLine={{ stroke: "rgba(92, 64, 51, 0.2)" }}
                                allowDecimals={false}
                              />
                              <Tooltip
                                formatter={(val: number, _name, item) => [
                                  `${fmtInt(val)} transaksi (${fmtPct1(Number(item?.payload?.share ?? 0))})`,
                                  item?.payload?.fullName || "Kelompok",
                                ]}
                              />
                              <Bar dataKey="jumlah" radius={[10, 10, 0, 0]} maxBarSize={72}>
                                {chartRows.map((entry, idx) => (
                                  <Cell key={idx} fill={entry.color} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>

                        {algoStats && (
                          <div style={{ display: "grid", gap: 12 }}>
                            <div className="insetBlock">
                              <h4 style={{ fontSize: "0.9rem", marginBottom: 4 }}>Temuan Utama</h4>
                              <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                                {algoStats.top_finding}
                              </p>
                            </div>
                            {algoStats.opportunity && algoStats.dominance_type !== "none" && (
                              <div className="insetBlock">
                                <h4 style={{ fontSize: "0.9rem", marginBottom: 4 }}>
                                  Peluang yang dapat dipertimbangkan
                                </h4>
                                <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                                  {algoStats.opportunity}
                                </p>
                                <p
                                  style={{
                                    fontSize: "0.82rem",
                                    color: "var(--muted-cocoa)",
                                    marginTop: 6,
                                  }}
                                >
                                  Saran strategi disusun dari karakteristik pola hasil batch ini,
                                  bukan jaminan kenaikan penjualan.
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>

                {/* Transaction breakdown table */}
                <div className="glassCard">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      marginBottom: 12,
                    }}
                  >
                    <div>
                      <h3>Rincian transaksi</h3>
                      <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                        Menampilkan {fmtInt(Math.min(visibleBatchRows, batchRes.results.length))}{" "}
                        dari {fmtInt(batchRes.results.length)} transaksi. File unduhan berisi seluruh
                        baris.
                      </p>
                    </div>
                  </div>

                  <div className="tablePlain">
                    <table className="dataTable">
                      <thead>
                        <tr>
                          <th>No. Struk</th>
                          <th className="numCell">Produk</th>
                          <th>Waktu</th>
                          {batchRes.algorithms.map((aid) => (
                            <th key={aid}>Kelompok ({algLabel(aid)})</th>
                          ))}
                          <th>Catatan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batchRes.results.slice(0, visibleBatchRows).map((r) => (
                          <tr key={r.transaction_id}>
                            <td className="tabular">
                              <strong>{r.transaction_id}</strong>
                            </td>
                            <td className="numCell">{fmtInt(r.jumlah_item)}</td>
                            <td className="tabular">{r.jam_display}</td>
                            {batchRes.algorithms.map((aid) => {
                              const pred = r.predictions[aid];
                              return (
                                <td key={aid}>
                                  {pred?.display_label || pred?.cluster_label || "—"}
                                </td>
                              );
                            })}
                            <td>
                              {r.out_of_range ? (
                                <span className="badge badgeWarning">
                                  Di luar rentang data pelatihan
                                </span>
                              ) : (
                                <span className="badge badgeNeutral">Sesuai rentang</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {batchRes.results.length > visibleBatchRows && (
                    <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
                      <button
                        type="button"
                        className="btnSecondary"
                        onClick={() => setVisibleBatchRows((v) => v + BATCH_PREVIEW_CAP)}
                      >
                        Tampilkan lebih banyak ({fmtInt(batchRes.results.length - visibleBatchRows)}{" "}
                        tersisa)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </ResultReveal>
          )}
        </div>
      )}
    </PageEnter>
  );
}

export default function ClusteringPage() {
  return (
    <Suspense fallback={<div className="container skeleton" style={{ height: 420 }} />}>
      <ClusteringInner />
    </Suspense>
  );
}
