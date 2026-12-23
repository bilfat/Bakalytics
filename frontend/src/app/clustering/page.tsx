"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Minus,
  Plus,
  Upload,
  XCircle,
} from "lucide-react";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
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
  algGradient,
  algLabel,
  fmtDateTime24,
  fmtDec2,
  fmtDec4,
  fmtInt,
  fmtPct1,
} from "@/lib/format";

type TabId = "profiles" | "manual" | "cart" | "batch";

interface ClusterProfile {
  cluster_id: number;
  label: string;
  count: number;
  share: number;
  mean_jumlah_item: number;
  mean_unique_items: number;
  mean_jam_transaksi: number;
  mean_jam_display: string;
  weekend_share: number;
  stats_summary: string;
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
  inference_strategy: string;
  distance_to_centroid?: number;
  nearest_distance?: number;
  profile_summary?: ClusterProfile;
  reason?: string;
}

interface PredictPayload {
  mode: string;
  input_features: { jumlah_item: number; jam_transaksi: number; jam_display: string };
  results: Record<string, PredictResultItem>;
}

interface BatchPreview {
  ready: boolean;
  preview_digest: string;
  summary: {
    total_rows: number;
    total_transactions: number;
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

interface BatchRun {
  algorithms: string[];
  total_transactions: number;
  distribution: Record<string, Record<string, number>>;
  results: Array<{
    transaction_id: string;
    jumlah_item: number;
    jam_display: string;
    out_of_range: boolean;
    predictions: Record<string, PredictResultItem>;
  }>;
}

const PIE_COLORS = ["#D96C92", "#8A5A44", "#E8B4C4"];

function ClusteringInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const rawTab = sp.get("tab") as TabId | null;
  const tab: TabId =
    rawTab && ["profiles", "manual", "cart", "batch"].includes(rawTab) ? rawTab : "profiles";

  const [selectedAlgs, setSelectedAlgs] = useState<string[]>(["kmeans", "agglomerative"]);
  const [profiles, setProfiles] = useState<ProfilesPayload | null>(null);

  // Manual state
  const [jumlahItem, setJumlahItem] = useState("2");
  const [jam, setJam] = useState("10:30");
  const [manualRes, setManualRes] = useState<PredictPayload | null>(null);
  const [manualWarn, setManualWarn] = useState<string[]>([]);
  const [manualErr, setManualErr] = useState<string | null>(null);
  const [manualBusy, setManualBusy] = useState(false);

  // Cart state
  const [cartNames, setCartNames] = useState<string[]>(["Coffee", "Pastry"]);
  const [cartQty, setCartQty] = useState<Record<string, number>>({ Coffee: 1, Pastry: 1 });
  const [cartJam, setCartJam] = useState("10:30");
  const [cartRes, setCartRes] = useState<PredictPayload | null>(null);
  const [cartWarn, setCartWarn] = useState<string[]>([]);
  const [cartErr, setCartErr] = useState<string | null>(null);
  const [cartBusy, setCartBusy] = useState(false);

  // Batch state
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<BatchPreview | null>(null);
  const [batchRes, setBatchRes] = useState<BatchRun | null>(null);
  const [batchErr, setBatchErr] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);

  useEffect(() => {
    apiGet<ProfilesPayload>("/clustering/profiles")
      .then((r) => setProfiles(r.data))
      .catch(() => {});
  }, []);

  const toggleAlg = (aid: string) => {
    setSelectedAlgs((prev) => {
      if (prev.includes(aid)) {
        return prev.length > 1 ? prev.filter((x) => x !== aid) : prev;
      }
      return [...prev, aid];
    });
    setPreview(null);
    setBatchRes(null);
  };

  const switchTab = (next: TabId) => router.push(`/clustering?tab=${next}`);

  const runManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualBusy(true);
    setManualErr(null);
    setManualWarn([]);
    try {
      const res = await apiPostJson<PredictPayload>("/clustering/predict", {
        mode: "manual",
        jumlah_item: Number(jumlahItem),
        jam_transaksi: jam,
        algorithms: selectedAlgs,
      });
      setManualRes(res.data);
      setManualWarn(res.warnings.map((w) => (typeof w === "string" ? w : w.message || "")));
    } catch (err) {
      setManualErr((err as ApiClientError).message);
    } finally {
      setManualBusy(false);
    }
  };

  const runCart = async () => {
    if (cartNames.length === 0) {
      setCartErr("Pilih minimal satu produk terlebih dahulu.");
      return;
    }
    setCartBusy(true);
    setCartErr(null);
    setCartWarn([]);
    try {
      const res = await apiPostJson<PredictPayload>("/clustering/predict", {
        mode: "cart",
        items: cartNames.map((name) => ({ product: name, quantity: cartQty[name] || 1 })),
        jam_transaksi: cartJam,
        algorithms: selectedAlgs,
      });
      setCartRes(res.data);
      setCartWarn(res.warnings.map((w) => (typeof w === "string" ? w : w.message || "")));
    } catch (err) {
      setCartErr((err as ApiClientError).message);
    } finally {
      setCartBusy(false);
    }
  };

  const handlePreview = async (f: File) => {
    setFile(f);
    setBatchBusy(true);
    setBatchErr(null);
    setBatchRes(null);
    const fd = new FormData();
    fd.append("file", f);
    fd.append("algorithms", selectedAlgs.join(","));
    try {
      const res = await apiPostForm<BatchPreview>("/clustering/batch/preview", fd);
      setPreview(res.data);
    } catch (err) {
      setPreview(null);
      setBatchErr((err as ApiClientError).message);
    } finally {
      setBatchBusy(false);
    }
  };

  const handleRunBatch = async () => {
    if (!file || !preview) return;
    setBatchBusy(true);
    setBatchErr(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("algorithms", selectedAlgs.join(","));
    fd.append("preview_digest", preview.preview_digest);
    try {
      const res = await apiPostForm<BatchRun>("/clustering/batch/predict", fd);
      setBatchRes(res.data);
    } catch (err) {
      setBatchErr((err as ApiClientError).message);
    } finally {
      setBatchBusy(false);
    }
  };

  const renderResultCards = (payload: PredictPayload, warnings: string[]) => (
    <ResultReveal>
      {warnings.map((w, i) => (
        <div key={i} className="alertBox alertWarning" role="alert" style={{ marginBottom: 14 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{w}</span>
        </div>
      ))}
      <div
        className="insetBlock"
        style={{ marginBottom: 14, fontSize: "0.88rem", color: "var(--prose-roast)" }}
      >
        Data yang dicek: <strong>{payload.input_features.jumlah_item} produk</strong> • pukul{" "}
        <strong>{payload.input_features.jam_display}</strong>
      </div>
      <div style={{ display: "grid", gap: 14 }}>
        {Object.values(payload.results).map((r) => (
          <div
            key={r.algorithm}
            className="resultCard"
            style={{ background: algGradient(r.algorithm) }}
          >
            <div style={{ position: "relative", zIndex: 1 }}>
              <div style={{ fontSize: "0.82rem", opacity: 0.92, fontWeight: 600 }}>
                {algLabel(r.algorithm)} •{" "}
                {r.inference_strategy === "nearest_neighbor_reference"
                  ? "Dicocokkan dengan transaksi historis paling mirip"
                  : "Dicocokkan dengan rata-rata kelompok"}
              </div>
              <h3 style={{ color: "#FFFFFF", fontSize: "1.4rem", marginTop: 6 }}>
                {r.cluster_label}
              </h3>
              <p style={{ color: "rgba(255,255,255,0.94)", fontSize: "0.9rem", marginTop: 8 }}>
                {r.profile_summary?.stats_summary || `Kelompok ${r.cluster_id}`}
              </p>
              <div style={{ marginTop: 10, fontSize: "0.82rem", opacity: 0.92 }}>
                {r.distance_to_centroid != null && (
                  <>Jarak kemiripan ke pusat kelompok: {fmtDec2(r.distance_to_centroid)}</>
                )}
                {r.nearest_distance != null && (
                  <>Jarak kemiripan ke contoh terdekat: {fmtDec4(r.nearest_distance)}</>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </ResultReveal>
  );

  return (
    <PageEnter className="container">
      <div className="pageHeader">
        <h1>Pola Belanja Pelanggan</h1>
        <p className="pageLead">
          Kenali kelompok kebiasaan belanja berdasarkan banyak item dan jam transaksi menggunakan
          metode <strong>K-Means</strong> dan <strong>Agglomerative (AH)</strong>.
        </p>
      </div>

      {/* Pilihan Metode */}
      <div className="algSelectorRow" aria-label="Pilih metode pengelompokan">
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

      {/* Tab */}
      <div className="tabRow" role="tablist">
        {(
          [
            ["profiles", "Ringkasan Kelompok"],
            ["manual", "Hitung Satu Struk"],
            ["cart", "Simulasi Keranjang"],
            ["batch", "Unggah Banyak Data"],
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

      {/* PROFILES */}
      {tab === "profiles" && profiles && (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {selectedAlgs.map((aid) => {
            const alg = profiles.algorithms[aid];
            if (!alg) return null;
            return (
              <section key={aid}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
                  <span className="algDot" style={{ background: algColor(aid) }} />
                  <h2>{alg.label}</h2>
                  <span className="badge badgeNeutral">
                    {alg.inference_strategy === "nearest_neighbor_reference"
                      ? "Berbasis kemiripan transaksi"
                      : "Berbasis rata-rata kelompok"}
                  </span>
                </div>

                <div className="gridWorkspace">
                  <div className="chartCard">
                    <h3 style={{ marginBottom: 4 }}>Sebaran Transaksi per Kelompok</h3>
                    <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginBottom: 8 }}>
                      Porsi dari 9.465 transaksi The Bread Basket
                    </p>
                    <div className="chartBox">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={alg.profiles.map((p) => ({ name: p.label, value: p.count }))}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={52}
                            outerRadius={84}
                            paddingAngle={2}
                          >
                            {alg.profiles.map((p, idx) => (
                              <Cell key={p.cluster_id} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(v: number) => [fmtInt(v), "Transaksi"]} />
                          <Legend formatter={(val) => <span style={{ color: "#2B211D" }}>{val}</span>} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="glassCard">
                    <h3 style={{ marginBottom: 8 }}>Ciri Khas Setiap Kelompok</h3>
                    <div className="dividerList">
                      {alg.profiles.map((p, idx) => (
                        <div key={p.cluster_id} className="dividerItem">
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, color: "var(--espresso-ink)" }}>
                              <span
                                className="algDot"
                                style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }}
                              />
                              {p.label}
                            </span>
                            <span className="badge badgeNeutral tabular">
                              {fmtInt(p.count)} struk ({fmtPct1(p.share)})
                            </span>
                          </div>
                          <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)", marginTop: 6 }}>
                            {p.stats_summary}
                          </p>
                          {p.sample_transactions && p.sample_transactions.length > 0 && (
                            <p style={{ fontSize: "0.8rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                              Contoh struk:{" "}
                              {p.sample_transactions
                                .map((s) => `#${s.transaction_id} (${s.jumlah_item} item, ${fmtDateTime24(s.date_time)})`)
                                .join(" • ")}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* MANUAL */}
      {tab === "manual" && (
        <div className="gridWorkspace">
          <form className="glassCard" onSubmit={runManual}>
            <h2 style={{ marginBottom: 6 }}>Masukkan Info Struk</h2>
            <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 18 }}>
              Data latih umumnya berisi 1–11 item. Jika jumlah item lebih dari 11, sistem tetap
              menghitung dengan catatan khusus.
            </p>
            <div style={{ display: "grid", gap: 14 }}>
              <div>
                <label className="fieldLabel" htmlFor="cl-item">
                  Total produk dalam satu struk
                </label>
                <input
                  id="cl-item"
                  type="number"
                  min={1}
                  step={1}
                  required
                  className="inputControl"
                  value={jumlahItem}
                  onChange={(e) => setJumlahItem(e.target.value)}
                />
              </div>
              <div>
                <label className="fieldLabel" htmlFor="cl-jam">
                  Jam pembelian (format 24 jam, WIB/00–23)
                </label>
                <Time24Select
                  id="cl-jam"
                  value={jam}
                  onChange={setJam}
                  ariaLabel="Jam pembelian 24 jam"
                />
              </div>
              {manualErr && (
                <div className="alertBox alertError" role="alert">
                  <XCircle size={18} /> <span>{manualErr}</span>
                </div>
              )}
              <button type="submit" className="btnPrimary" disabled={manualBusy}>
                {manualBusy ? "Sedang menghitung…" : "Analisis transaksi"}
              </button>
            </div>
          </form>

          <div>
            {manualRes ? (
              renderResultCards(manualRes, manualWarn)
            ) : (
              <div className="glassCard" style={{ color: "var(--muted-cocoa)" }}>
                Isi jumlah produk dan jam pembelian lalu tekan <strong>Analisis transaksi</strong> untuk
                melihat kelompok belanja.
              </div>
            )}
          </div>
        </div>
      )}

      {/* CART */}
      {tab === "cart" && (
        <div className="gridWorkspace">
          <div className="glassCard">
            <h2 style={{ marginBottom: 6 }}>Susun Keranjang Pelanggan</h2>
            <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
              Pilih roti/minuman beserta jumlahnya, lalu tentukan jam transaksi.
            </p>
            <div style={{ marginBottom: 14 }}>
              <ProductPicker
                purpose="clustering"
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
                      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBlock: 8 }}
                    >
                      <span style={{ fontWeight: 600, color: "var(--espresso-ink)" }}>{name}</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button
                          type="button"
                          className="btnGhost"
                          aria-label={`Kurangi ${name}`}
                          onClick={() =>
                            setCartQty((prev) => ({ ...prev, [name]: Math.max(1, (prev[name] || 1) - 1) }))
                          }
                        >
                          <Minus size={15} />
                        </button>
                        <span className="tabular" style={{ minWidth: 24, textAlign: "center", fontWeight: 700 }}>
                          {q}
                        </span>
                        <button
                          type="button"
                          className="btnGhost"
                          aria-label={`Tambah ${name}`}
                          onClick={() =>
                            setCartQty((prev) => ({ ...prev, [name]: (prev[name] || 1) + 1 }))
                          }
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{ marginBottom: 14 }}>
              <label className="fieldLabel" htmlFor="cart-jam">
                Jam pembelian (format 24 jam, 00–23)
              </label>
              <Time24Select
                id="cart-jam"
                value={cartJam}
                onChange={setCartJam}
                ariaLabel="Jam pembelian keranjang 24 jam"
              />
            </div>

            {cartErr && (
              <div className="alertBox alertError" role="alert" style={{ marginBottom: 12 }}>
                {cartErr}
              </div>
            )}
            <button type="button" className="btnPrimary" onClick={runCart} disabled={cartBusy}>
              {cartBusy
                ? "Sedang menghitung…"
                : `Cek pola keranjang (${cartNames.reduce((acc, n) => acc + (cartQty[n] || 1), 0)} item)`}
            </button>
          </div>

          <div>
            {cartRes ? (
              renderResultCards(cartRes, cartWarn)
            ) : (
              <div className="glassCard" style={{ color: "var(--muted-cocoa)" }}>
                Pilih menu dan jumlahnya di sebelah kiri untuk mengetahui pola belanja pelanggan.
              </div>
            )}
          </div>
        </div>
      )}

      {/* BATCH */}
      {tab === "batch" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="glassCard">
            <h2 style={{ marginBottom: 6 }}>Unggah Catatan Penjualan (Excel / CSV)</h2>
            <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
              Isi file dengan kolom: <strong>transaction_id</strong>, <strong>product</strong>,{" "}
              <strong>quantity</strong>, dan <strong>date_time</strong> (satu baris untuk satu
              produk; nomor struk yang sama otomatis digabung). Maksimal 10 MB / 20.000 baris.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <a className="btnDownload" href="/api/v1/templates?task=clustering&format=csv">
                <Download size={16} /> Unduh Contoh CSV
              </a>
              <a className="btnSecondary" href="/api/v1/templates?task=clustering&format=xlsx">
                <Download size={16} /> Unduh Contoh Excel
              </a>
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
              <strong>{file ? file.name : "Pilih file CSV atau Excel (.xlsx)"}</strong>
              <span style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)" }}>
                Data akan diperiksa terlebih dahulu sebelum diproses
              </span>
              <input
                type="file"
                accept=".csv,.xlsx"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handlePreview(f);
                }}
              />
            </label>
          </div>

          {batchErr && (
            <div className="alertBox alertError" role="alert">
              <XCircle size={18} /> <span>{batchErr}</span>
            </div>
          )}

          {preview && (
            <div className="glassCard">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                <div>
                  <h3>Hasil Pemeriksaan File</h3>
                  <p style={{ fontSize: "0.85rem", color: "var(--muted-cocoa)" }}>
                    {preview.summary.total_rows} baris → {preview.summary.total_transactions} struk
                    belanja • {preview.summary.error_count} kesalahan • {preview.summary.warning_count}{" "}
                    catatan
                  </p>
                </div>
                <span className={preview.ready ? "badge badgeSuccess" : "badge badgeError"}>
                  {preview.ready ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {preview.ready ? "Siap diproses" : "Perbaiki kesalahan dulu"}
                </span>
              </div>

              {preview.errors.length > 0 && (
                <div className="alertBox alertError" style={{ flexDirection: "column", marginBottom: 12 }}>
                  <strong>Ada bagian yang perlu diperbaiki:</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {preview.errors.slice(0, 10).map((e, i) => (
                      <li key={i}>
                        Baris {e.row ?? "—"}: {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {preview.warnings.length > 0 && (
                <div className="alertBox alertWarning" style={{ flexDirection: "column", marginBottom: 12 }}>
                  <strong>Catatan:</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {preview.warnings.slice(0, 6).map((w, i) => (
                      <li key={i}>{w.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="tablePlain" style={{ marginBottom: 14 }}>
                <table className="dataTable">
                  <thead>
                    <tr>
                      <th>No. Struk</th>
                      <th className="numCell">Total Item</th>
                      <th>Jam</th>
                      <th>Contoh Menu</th>
                      <th>Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.sample_transactions.map((t) => (
                      <tr key={t.transaction_id}>
                        <td className="tabular"><strong>{t.transaction_id}</strong></td>
                        <td className="numCell">{t.jumlah_item}</td>
                        <td className="tabular">{t.jam_display}</td>
                        <td>{t.products_preview}</td>
                        <td>
                          {t.out_of_range ? (
                            <span className="badge badgeWarning">&gt;11 item (di atas rata-rata latih)</span>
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
                {batchBusy ? "Sedang memproses…" : "Proses semua transaksi"}
              </button>
            </div>
          )}

          {batchRes && (
            <ResultReveal className="glassCard">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                <h3>Hasil ({fmtInt(batchRes.total_transactions)} struk belanja)</h3>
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
                          jam: r.jam_display,
                          kmeans_cluster: r.predictions.kmeans?.cluster_label || "",
                          ah_cluster: r.predictions.agglomerative?.cluster_label || "",
                          out_of_range: r.out_of_range ? "ya" : "tidak",
                        })),
                        ["transaction_id", "jumlah_item", "jam", "kmeans_cluster", "ah_cluster", "out_of_range"]
                      )
                    }
                  >
                    <Download size={16} /> Unduh CSV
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
                          jam: r.jam_display,
                          kmeans_cluster: r.predictions.kmeans?.cluster_label || "",
                          ah_cluster: r.predictions.agglomerative?.cluster_label || "",
                          out_of_range: r.out_of_range ? "ya" : "tidak",
                        })),
                        ["transaction_id", "jumlah_item", "jam", "kmeans_cluster", "ah_cluster", "out_of_range"]
                      )
                    }
                  >
                    <Download size={16} /> Unduh Excel
                  </button>
                </div>
              </div>

              <div className="tablePlain">
                <table className="dataTable">
                  <thead>
                    <tr>
                      <th>No. Struk</th>
                      <th className="numCell">Item</th>
                      <th>Jam</th>
                      {batchRes.algorithms.map((aid) => (
                        <th key={aid}>{algLabel(aid)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {batchRes.results.map((r) => (
                      <tr key={r.transaction_id}>
                        <td className="tabular"><strong>{r.transaction_id}</strong></td>
                        <td className="numCell">{r.jumlah_item}</td>
                        <td className="tabular">{r.jam_display}</td>
                        {batchRes.algorithms.map((aid) => (
                          <td key={aid}>{r.predictions[aid]?.cluster_label || "—"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ fontSize: "0.8rem", color: "var(--muted-cocoa)", marginTop: 10 }}>
                Nomor struk tetap terjaga utuh dan file unduhan aman dibuka di Excel.
              </p>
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
