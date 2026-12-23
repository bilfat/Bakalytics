"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Info,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";
import { PageEnter, ResultReveal } from "@/components/MotionPrimitives";
import { ProductPicker } from "@/components/ProductPicker";
import {
  ApiClientError,
  apiPostForm,
  apiPostJson,
  downloadExport,
} from "@/lib/api";
import {
  algColor,
  algLabel,
  fmtLift,
  fmtPct1,
  fmtPct2,
} from "@/lib/format";

type TabId = "patterns" | "single" | "batch" | "bundles";

interface RuleRow {
  rule_id: string;
  algorithm: string;
  antecedent: string[];
  consequent: string[];
  support: number;
  confidence: number;
  lift: number;
}

interface RecommendItem {
  product: string;
  confidence: number;
  lift: number;
  support: number;
  algorithms: string[];
  evidence_count: number;
  evidence: Array<{
    algorithm: string;
    antecedent: string[];
    support: number;
    confidence: number;
    lift: number;
  }>;
}

interface RecommendPayload {
  status: "matched" | "no_match";
  reason: string | null;
  input_products: string[];
  recommendations: RecommendItem[];
}

interface BundleRow {
  items: string[];
  size: number;
  support: number;
  count: number | null;
  algorithms: string[];
}

interface AssocPreview {
  ready: boolean;
  preview_digest: string;
  summary: { total_rows: number; total_baskets: number; error_count: number; warning_count: number };
  errors: Array<{ row?: number; transaction_id?: string; message: string }>;
  warnings: Array<{ transaction_id?: string; message: string }>;
}

interface AssocBatchRun {
  summary: { total_baskets: number; matched: number; no_match: number };
  results: Array<{
    transaction_id: string;
    input_products: string[];
    status: string;
    reason: string | null;
    recommendations: RecommendItem[];
  }>;
}

function AssociationInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const rawTab = sp.get("tab") as TabId | null;
  const tab: TabId =
    rawTab && ["patterns", "single", "batch", "bundles"].includes(rawTab) ? rawTab : "single";

  const [selectedAlgs, setSelectedAlgs] = useState<string[]>(["eclat", "fpgrowth"]);

  // Patterns
  const [rules, setRules] = useState<RuleRow[]>([]);
  const [patternProducts, setPatternProducts] = useState<string[]>([]);
  const [matchMode, setMatchMode] = useState<"subset" | "exact">("subset");
  const [minConf, setMinConf] = useState("0.30");
  const [minLift, setMinLift] = useState("0");

  // Single
  const [singleProducts, setSingleProducts] = useState<string[]>(["Toast"]);
  const [singleRes, setSingleRes] = useState<RecommendPayload | null>(null);
  const [singleErr, setSingleErr] = useState<string | null>(null);
  const [singleBusy, setSingleBusy] = useState(false);

  // Batch
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<AssocPreview | null>(null);
  const [batchRes, setBatchRes] = useState<AssocBatchRun | null>(null);
  const [batchErr, setBatchErr] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);

  // Bundles
  const [bundles, setBundles] = useState<BundleRow[]>([]);
  const [bundleSizeSummary, setBundleSizeSummary] = useState<Record<string, number>>({});

  const toggleAlg = (aid: string) => {
    setSelectedAlgs((prev) => {
      if (prev.includes(aid)) return prev.length > 1 ? prev.filter((x) => x !== aid) : prev;
      return [...prev, aid];
    });
    setPreview(null);
    setBatchRes(null);
  };

  const loadRules = async () => {
    const res = await apiPostJson<{ items: RuleRow[] }>("/association/rules/query", {
      algorithms: selectedAlgs,
      products: patternProducts,
      match_mode: matchMode,
      min_confidence: Number(minConf) || 0,
      min_lift: Number(minLift) || 0,
      sort: "confidence_desc",
      page_size: 100,
    });
    setRules(res.data.items);
  };

  const loadBundles = async () => {
    const res = await apiPostJson<{ items: BundleRow[]; size_summary: Record<string, number> }>(
      "/association/bundles/query",
      { algorithms: selectedAlgs, min_size: 2, max_size: 3, page_size: 100 }
    );
    setBundles(res.data.items);
    setBundleSizeSummary(res.data.size_summary);
  };

  useEffect(() => {
    if (tab === "patterns") void loadRules();
    if (tab === "bundles") void loadBundles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, selectedAlgs]);

  const runSingle = async () => {
    if (singleProducts.length === 0) {
      setSingleErr("Pilih minimal satu produk.");
      return;
    }
    setSingleBusy(true);
    setSingleErr(null);
    try {
      const res = await apiPostJson<RecommendPayload>("/association/recommend", {
        algorithms: selectedAlgs,
        products: singleProducts,
        sort: "confidence_desc",
      });
      setSingleRes(res.data);
    } catch (err) {
      setSingleErr((err as ApiClientError).message);
    } finally {
      setSingleBusy(false);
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
      const res = await apiPostForm<AssocPreview>("/association/batch/preview", fd);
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
      const res = await apiPostForm<AssocBatchRun>("/association/batch/recommend", fd);
      setBatchRes(res.data);
    } catch (err) {
      setBatchErr((err as ApiClientError).message);
    } finally {
      setBatchBusy(false);
    }
  };

  return (
    <PageEnter className="container">
      <div className="pageHeader">
        <h1>Rekomendasi Pasangan Produk</h1>
        <p className="pageLead">
          Temukan menu pelengkap yang cocok ditawarkan ke pelanggan dan ide paket hemat dari 93 menu
          toko roti menggunakan <strong>ECLAT</strong> dan <strong>FP-Growth</strong>.
        </p>
      </div>

      <div className="algSelectorRow" aria-label="Pilih metode rekomendasi">
        {["eclat", "fpgrowth"].map((aid) => {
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

      <div className="tabRow" role="tablist">
        {(
          [
            ["single", "Saran Satu Keranjang"],
            ["patterns", "Daftar Pasangan"],
            ["batch", "Cek Banyak Keranjang"],
            ["bundles", "Paket Produk Populer"],
          ] as Array<[TabId, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tabPill ${tab === id ? "tabPillActive" : ""}`}
            onClick={() => router.push(`/association?tab=${id}`)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* SINGLE */}
      {tab === "single" && (
        <div className="gridWorkspace">
          <div className="glassCard">
            <h2 style={{ marginBottom: 6 }}>Pilih Produk di Keranjang</h2>
            <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
              Semua 93 menu bisa dipilih. Jika ada menu yang belum memiliki saran pasangan, saran dari
              menu lain di keranjang tetap ditampilkan.
            </p>
            <ProductPicker
              purpose="association"
              selected={singleProducts}
              onChange={setSingleProducts}
              showRuleBadge
            />
            {singleErr && (
              <div className="alertBox alertError" role="alert" style={{ marginTop: 14 }}>
                {singleErr}
              </div>
            )}
            <button
              type="button"
              className="btnPrimary"
              style={{ marginTop: 16 }}
              disabled={singleBusy}
              onClick={runSingle}
            >
              <Sparkles size={17} /> {singleBusy ? "Mencari…" : "Cari rekomendasi"}
            </button>
          </div>

          <div>
            {singleRes ? (
              <ResultReveal>
                {singleRes.status === "no_match" ? (
                  <div className="glassCard">
                    <div className="alertBox alertInfo">
                      <Info size={20} style={{ flexShrink: 0 }} />
                      <div>
                        <strong>Belum ada saran pasangan yang kuat</strong>
                        <p style={{ marginTop: 4 }}>
                          Produk yang dipilih belum cukup sering dibeli bersama menu lain untuk
                          dijadikan saran otomatis. Coba tambah atau ganti produk lain.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 14 }}>
                    <div className="alertBox alertSuccess">
                      <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                      <span>
                        Ditemukan <strong>{singleRes.recommendations.length} saran menu</strong> untuk
                        keranjang berisi {singleRes.input_products.join(", ")} (menu yang sudah dipilih
                        tidak ditawarkan ulang).
                      </span>
                    </div>
                    {singleRes.recommendations.map((rec) => (
                      <div key={rec.product} className="glassCard">
                        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                          <h3>{rec.product}</h3>
                          <div style={{ display: "flex", gap: 6 }}>
                            {rec.algorithms.map((a) => (
                              <span key={a} className="badge badgeNeutral">
                                <span className="algDot" style={{ background: algColor(a), width: 8, height: 8 }} />
                                {algLabel(a)}
                              </span>
                            ))}
                          </div>
                        </div>

                        <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)", marginTop: 8 }}>
                          <strong>{fmtPct1(rec.confidence)}</strong> pembeli{" "}
                          {rec.evidence[0]?.antecedent.join(" + ")} juga membeli{" "}
                          <strong>{rec.product}</strong> (kekuatan pasangan{" "}
                          <strong>{fmtLift(rec.lift)}</strong>).
                        </p>

                        <div className="metricStrip">
                          <div className="metricCell">
                            <span className="metricCellLabel">Peluang dibeli bersama</span>
                            <span className="metricCellVal">{fmtPct1(rec.confidence)}</span>
                          </div>
                          <div className="metricCell">
                            <span className="metricCellLabel">Kekuatan pasangan</span>
                            <span className="metricCellVal">{fmtLift(rec.lift)}</span>
                          </div>
                          <div className="metricCell">
                            <span className="metricCellLabel">Kemunculan di semua struk</span>
                            <span className="metricCellVal">{fmtPct2(rec.support)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ResultReveal>
            ) : (
              <div className="glassCard" style={{ color: "var(--muted-cocoa)" }}>
                Pilih menu di sebelah kiri lalu tekan <strong>Cari rekomendasi</strong> untuk melihat
                saran pasangan produk.
              </div>
            )}
          </div>
        </div>
      )}

      {/* PATTERNS */}
      {tab === "patterns" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="glassCard">
            <h2 style={{ marginBottom: 12 }}>Saring Daftar Pasangan Produk</h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 14, alignItems: "end" }}>
              <div>
                <label className="fieldLabel">Cara pencocokan</label>
                <select className="inputControl" value={matchMode} onChange={(e) => setMatchMode(e.target.value as "subset" | "exact")}>
                  <option value="subset">Termasuk salah satu pilihan</option>
                  <option value="exact">Harus sama persis</option>
                </select>
              </div>
              <div>
                <label className="fieldLabel">Minimal peluang (0–1)</label>
                <input className="inputControl" type="number" step="0.05" min="0" max="1" value={minConf} onChange={(e) => setMinConf(e.target.value)} />
              </div>
              <div>
                <label className="fieldLabel">Minimal kekuatan pasangan</label>
                <input className="inputControl" type="number" step="0.1" min="0" value={minLift} onChange={(e) => setMinLift(e.target.value)} />
              </div>
              <button type="button" className="btnPrimary" onClick={() => void loadRules()}>
                Tampilkan
              </button>
            </div>
            <ProductPicker
              purpose="association"
              selected={patternProducts}
              onChange={setPatternProducts}
              placeholder="Saring menurut menu yang dibeli lebih dulu (opsional)…"
            />
          </div>

          <div className="tableWrap">
            <table className="dataTable">
              <thead>
                <tr>
                  <th>Metode</th>
                  <th>Jika Pelanggan Membeli</th>
                  <th>Sarankan Juga</th>
                  <th className="numCell">Muncul di Struk</th>
                  <th className="numCell">Peluang</th>
                  <th className="numCell">Kekuatan</th>
                </tr>
              </thead>
              <tbody>
                {rules.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: 28 }}>
                      Tidak ada pasangan yang sesuai dengan filter ini.
                    </td>
                  </tr>
                ) : (
                  rules.map((r) => (
                    <tr key={r.rule_id}>
                      <td>
                        <span className="badge badgeNeutral">{algLabel(r.algorithm)}</span>
                      </td>
                      <td><strong>{r.antecedent.join(", ")}</strong></td>
                      <td>{r.consequent.join(", ")}</td>
                      <td className="numCell">{fmtPct2(r.support)}</td>
                      <td className="numCell">{fmtPct1(r.confidence)}</td>
                      <td className="numCell">
                        <span className={r.lift >= 1.2 ? "badge badgeSuccess" : r.lift > 1 ? "badge badgeInfo" : "badge badgeWarning"}>
                          {fmtLift(r.lift)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BATCH */}
      {tab === "batch" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="glassCard">
            <h2 style={{ marginBottom: 6 }}>Unggah Banyak Keranjang (Excel / CSV)</h2>
            <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
              Isi file dengan kolom <strong>transaction_id</strong> dan <strong>products</strong> (nama
              produk dipisah koma). Jika ada salah ketik nama menu, file akan ditandai sebelum
              diproses.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <a className="btnDownload" href="/api/v1/templates?task=association&format=csv">
                <Download size={16} /> Unduh Contoh CSV
              </a>
              <a className="btnSecondary" href="/api/v1/templates?task=association&format=xlsx">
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
                border: "2px dashed var(--teal-accent)",
                background: "var(--warm-well)",
                cursor: "pointer",
                textAlign: "center",
              }}
            >
              <Upload size={22} color="var(--teal-deep)" />
              <strong>{file ? file.name : "Pilih file CSV atau Excel (.xlsx)"}</strong>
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
                    {preview.summary.total_baskets} keranjang • {preview.summary.error_count} kesalahan
                    • {preview.summary.warning_count} catatan
                  </p>
                </div>
                <span className={preview.ready ? "badge badgeSuccess" : "badge badgeError"}>
                  {preview.ready ? "Siap diproses" : "Ada nama produk yang salah ketik"}
                </span>
              </div>

              {preview.errors.length > 0 && (
                <div className="alertBox alertError" style={{ flexDirection: "column", marginBottom: 12 }}>
                  <strong>Kesalahan ditemukan:</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {preview.errors.map((e, i) => (
                      <li key={i}>
                        Baris {e.row ?? "—"} (ID {e.transaction_id}): {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {preview.warnings.length > 0 && (
                <div className="alertBox alertWarning" style={{ flexDirection: "column", marginBottom: 12 }}>
                  <strong>Catatan produk:</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {preview.warnings.map((w, i) => (
                      <li key={i}>
                        ID {w.transaction_id}: {w.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                className="btnPrimary"
                disabled={!preview.ready || batchBusy}
                onClick={handleRunBatch}
              >
                {batchBusy ? "Sedang memproses…" : "Cari rekomendasi semua keranjang"}
              </button>
            </div>
          )}

          {batchRes && (
            <ResultReveal className="glassCard">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                <h3>
                  Hasil: {batchRes.summary.matched} punya saran • {batchRes.summary.no_match} belum ada
                  saran
                </h3>
                <button
                  type="button"
                  className="btnDownload"
                  onClick={() =>
                    void downloadExport(
                      "association",
                      "csv",
                      batchRes.results.map((r) => ({
                        transaction_id: r.transaction_id,
                        input_products: r.input_products.join(", "),
                        status: r.status === "matched" ? "Ada saran" : "Belum ada saran",
                        recommendations: r.recommendations.map((x) => x.product).join(", "),
                        note: r.reason || "",
                      })),
                      ["transaction_id", "input_products", "status", "recommendations", "note"]
                    )
                  }
                >
                  <Download size={16} /> Unduh CSV
                </button>
              </div>
              <div className="tablePlain">
                <table className="dataTable">
                  <thead>
                    <tr>
                      <th>No. Struk</th>
                      <th>Isi Keranjang</th>
                      <th>Status</th>
                      <th>Saran Produk</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchRes.results.map((r) => (
                      <tr key={r.transaction_id}>
                        <td className="tabular"><strong>{r.transaction_id}</strong></td>
                        <td>{r.input_products.join(", ")}</td>
                        <td>
                          <span className={r.status === "matched" ? "badge badgeSuccess" : "badge badgeNeutral"}>
                            {r.status === "matched" ? "Ada saran" : "Belum ada saran"}
                          </span>
                        </td>
                        <td>
                          {r.recommendations.length > 0
                            ? r.recommendations.map((x) => `${x.product} (${fmtPct1(x.confidence)})`).join(", ")
                            : "Belum ada pasangan yang cocok"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ResultReveal>
          )}
        </div>
      )}

      {/* BUNDLES */}
      {tab === "bundles" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="alertBox alertInfo">
            <Info size={18} style={{ flexShrink: 0 }} />
            <span>
              Ide paket diambil dari kombinasi produk yang paling sering dibeli bersama dalam satu
              struk: <strong>{bundleSizeSummary["2"] || 0}</strong> paket 2 menu dan{" "}
              <strong>{bundleSizeSummary["3"] || 0}</strong> paket 3 menu.
            </span>
          </div>
          <div className="tableWrap">
            <table className="dataTable">
              <thead>
                <tr>
                  <th>Kombinasi Paket</th>
                  <th className="numCell">Isi Paket</th>
                  <th className="numCell">Muncul di Struk</th>
                  <th className="numCell">Jumlah Struk</th>
                  <th>Metode</th>
                </tr>
              </thead>
              <tbody>
                {bundles.map((b) => (
                  <tr key={b.items.join("|")}>
                    <td><strong>{b.items.join(" + ")}</strong></td>
                    <td className="numCell">{b.size} menu</td>
                    <td className="numCell">{fmtPct2(b.support)}</td>
                    <td className="numCell">{b.count ?? "—"}</td>
                    <td>{b.algorithms.map((a) => algLabel(a)).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </PageEnter>
  );
}

export default function AssociationPage() {
  return (
    <Suspense fallback={<div className="container skeleton" style={{ height: 420 }} />}>
      <AssociationInner />
    </Suspense>
  );
}
