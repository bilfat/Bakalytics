"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  Download,
  Info,
  Search,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageEnter, ResultReveal } from "@/components/MotionPrimitives";
import { CatalogCriteria, ProductPicker } from "@/components/ProductPicker";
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
  fmtInt,
  fmtLift,
  fmtPct1,
  fmtPct2,
} from "@/lib/format";

type TabId = "single" | "patterns" | "batch" | "bundles";
type LiftRelationFilter = "all" | "positive" | "neutral" | "negative";

interface RuleMethodMetrics {
  rule_id: string;
  support: number;
  confidence: number;
  lift: number;
  extra?: Record<string, number | null>;
}

interface GroupedRuleRow {
  pair_key: string;
  antecedent: string[];
  consequent: string[];
  algorithms: string[];
  by_algorithm: Record<string, RuleMethodMetrics>;
  metrics_identical: boolean;
  support: number;
  confidence: number;
  lift: number;
  lift_relation: "positive" | "neutral" | "negative";
  lift_relation_label: string;
  lift_relation_reason: string;
  meaning: string;
  opportunity: string;
  can_recommend: boolean;
}

interface RulesQueryPayload {
  items: Array<{
    rule_id: string;
    algorithm: string;
    antecedent: string[];
    consequent: string[];
    support: number;
    confidence: number;
    lift: number;
  }>;
  grouped_items: GroupedRuleRow[];
  total: number;
  grouped_total: number;
  page: number;
  page_size: number;
  grouped_total_pages: number;
  summary: {
    unique_patterns: number;
    positive_count: number;
    neutral_count: number;
    negative_count: number;
    neutral_or_negative_count: number;
    top_pattern: {
      pair_key: string;
      antecedent: string[];
      consequent: string[];
      support: number;
      confidence: number;
      lift: number;
    } | null;
  };
}

interface SupportingRuleGroup {
  antecedent: string[];
  consequent: string[];
  algorithms: string[];
  by_algorithm: Record<
    string,
    { rule_id: string; support: number; confidence: number; lift: number }
  >;
  metrics_identical: boolean;
  support: number;
  confidence: number;
  lift: number;
  lift_relation: string;
  lift_relation_label: string;
  meaning: string;
  opportunity: string;
}

interface RecommendItem {
  product: string;
  confidence: number;
  lift: number;
  support: number;
  algorithms: string[];
  evidence_count: number;
  supporting_rules?: SupportingRuleGroup[];
  evidence: Array<{
    algorithm: string;
    rule_id?: string;
    antecedent: string[];
    support: number;
    confidence: number;
    lift: number;
  }>;
  lift_relation?: string;
  lift_relation_label?: string;
  meaning?: string;
  business_opportunity?: string;
}

interface RecommendPayload {
  status: "matched" | "no_match";
  reason_code?: "NO_RULES_FOR_BASKET" | "CRITERIA_NOT_MET" | "ALL_RECOMMENDED_IN_BASKET" | null;
  reason: string | null;
  input_products: string[];
  algorithms?: string[];
  effective_criteria?: {
    min_support: number;
    min_confidence: number;
    min_lift: number;
    lift_relation: string;
  };
  recommendations: RecommendItem[];
}

interface AssocConfigPayload {
  methods: Record<
    string,
    {
      id: string;
      label: string;
      status: string;
      total_transactions: number;
      min_support: number;
      min_confidence: number;
      total_itemsets: number;
      total_rules: number;
      metadata_caveat?: string;
    }
  >;
  mining_floors?: {
    min_support: number;
    min_confidence: number;
    note: string;
  };
  catalog_size: number;
}

interface BundleLinkedRule {
  antecedent: string[];
  consequent: string[];
  direction: string;
  support: number;
  confidence: number;
  lift: number;
  lift_relation: "positive" | "neutral" | "negative";
  lift_relation_label: string;
  ui_label: string;
  meaning: string;
  algorithms: string[];
}

interface BundleRow {
  items: string[];
  size: number;
  support: number;
  count: number | null;
  count_is_estimated?: boolean;
  denominator?: number;
  algorithms: string[];
  by_algorithm?: Record<
    string,
    {
      support: number;
      count: number | null;
      count_is_estimated?: boolean;
      total_transactions: number;
    }
  >;
  linked_rules?: BundleLinkedRule[];
  has_association_rule?: boolean;
  interpretation?: string;
  idea?: string;
}

interface BundlesPayload {
  items: BundleRow[];
  total: number;
  available_sizes?: number[];
  size_summary: Record<string, number>;
  top_bundle?: BundleRow | null;
}

interface AssocPreview {
  ready: boolean;
  preview_digest: string;
  effective_criteria?: CatalogCriteria;
  file_limits?: { max_bytes: number; max_mb: number; max_rows: number };
  summary: {
    total_rows: number;
    total_baskets: number;
    valid_baskets?: number;
    error_count: number;
    warning_count: number;
  };
  sample_baskets?: Array<{
    transaction_id: string;
    products: string[];
    unknown_products: string[];
    no_rule_products: string[];
    criteria_unmet_products?: string[];
    validation_status?: "valid" | "warning" | "error";
    validation_label?: string;
    note?: string;
  }>;
  errors: Array<{ row?: number; transaction_id?: string; message: string }>;
  warnings: Array<{ code?: string; transaction_id?: string; message: string }>;
}

interface AssocBatchRun {
  algorithms?: string[];
  effective_criteria?: CatalogCriteria;
  summary: {
    total_baskets: number;
    matched: number;
    no_match: number;
    match_rate?: number;
    top_recommended_product?: string | null;
    top_recommended_products?: Array<{ product: string; basket_count: number; share: number }>;
    top_finding?: string;
    business_opportunity?: string;
  };
  results: Array<{
    transaction_id: string;
    input_products: string[];
    status: string;
    reason_code?: string | null;
    reason: string | null;
    recommendations: RecommendItem[];
  }>;
}

const DEFAULT_CRITERIA: CatalogCriteria = {
  min_support: 0.01,
  min_confidence: 0.3,
  min_lift: 1.0,
  lift_relation: "positive",
};

const RELATION_CHART_COLORS: Record<string, string> = {
  positive: "#159A8C",
  neutral: "#8A5A44",
  negative: "#C93F6F",
};

const DONUT_COLORS = ["#159A8C", "#D9C3B8"];

function relationUiLabel(rel: string): string {
  if (rel === "positive") return "Lebih Sering dari Biasanya";
  if (rel === "neutral") return "Sesuai Kebiasaan Umum";
  if (rel === "negative") return "Lebih Jarang dari Biasanya";
  return rel;
}

function resolveTab(raw: string | null): TabId {
  if (raw === "patterns" || raw === "batch" || raw === "bundles") return raw;
  return "single";
}

function methodDescription(modeKey: "eclat" | "fpgrowth" | "both"): string {
  if (modeKey === "eclat") {
    return "ECLAT mencari produk yang sering dibeli bersama memakai daftar transaksi (9.464 transaksi tanpa Adjustment).";
  }
  if (modeKey === "fpgrowth") {
    return "FP-Growth menelusuri kombinasi belanja lewat struktur pohon frekuensi FP-Tree (9.465 transaksi).";
  }
  return "Menjalankan ECLAT dan FP-Growth sekaligus lalu mengelompokkan hasil identik atau membandingkan selisih metriknya.";
}

function AssociationInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const tab: TabId = resolveTab(sp.get("tab"));

  const [selectedAlgs, setSelectedAlgs] = useState<string[]>(["eclat", "fpgrowth"]);
  const [config, setConfig] = useState<AssocConfigPayload | null>(null);
  const [methodChangedNotice, setMethodChangedNotice] = useState(false);

  // Submenu 1: Single Recommendation
  const [singleProducts, setSingleProducts] = useState<string[]>(["Toast"]);
  const [singleRes, setSingleRes] = useState<RecommendPayload | null>(null);
  const [singleErr, setSingleErr] = useState<string | null>(null);
  const [singleBusy, setSingleBusy] = useState(false);
  const singleSeqRef = useRef(0);

  // Submenu 2: Pola Pembelian Produk
  const [rulesData, setRulesData] = useState<RulesQueryPayload | null>(null);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesErr, setRulesErr] = useState<string | null>(null);
  const [patternSearch, setPatternSearch] = useState("");
  const [patternAntecedentFilter, setPatternAntecedentFilter] = useState<string[]>([]);
  const [liftRelation, setLiftRelation] = useState<LiftRelationFilter>("positive");
  const [patternSort, setPatternSort] = useState<"confidence_desc" | "lift_desc" | "support_desc">("confidence_desc");
  const [minSupPct, setMinSupPct] = useState("1");
  const [minConfPct, setMinConfPct] = useState("30");
  const [minLiftInput, setMinLiftInput] = useState("1");
  const [matchMode, setMatchMode] = useState<"subset" | "exact">("subset");
  const [selectedPatternDetail, setSelectedPatternDetail] = useState<GroupedRuleRow | null>(null);
  const rulesSeqRef = useRef(0);

  // Submenu 3: Batch
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<AssocPreview | null>(null);
  const [batchRes, setBatchRes] = useState<AssocBatchRun | null>(null);
  const [batchErr, setBatchErr] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [expandedBatchTid, setExpandedBatchTid] = useState<string | null>(null);
  const batchSeqRef = useRef(0);

  // Submenu 4: Bundles
  const [bundlesData, setBundlesData] = useState<BundlesPayload | null>(null);
  const [knownBundleSizes, setKnownBundleSizes] = useState<string[]>(["2", "3"]);
  const [bundlesLoading, setBundlesLoading] = useState(false);
  const [bundlesErr, setBundlesErr] = useState<string | null>(null);
  const [bundleSizeFilter, setBundleSizeFilter] = useState<"all" | "2" | "3">("all");
  const [bundleSearch, setBundleSearch] = useState("");
  const [bundleSort, setBundleSort] = useState<"support_desc" | "count_desc" | "size_desc">("support_desc");
  const [selectedBundleDetail, setSelectedBundleDetail] = useState<BundleRow | null>(null);
  const bundlesSeqRef = useRef(0);

  useEffect(() => {
    apiGet<AssocConfigPayload>("/association/config")
      .then((res) => setConfig(res.data))
      .catch(() => {});
  }, []);

  const methodMode: "eclat" | "fpgrowth" | "both" =
    selectedAlgs.length === 2
      ? "both"
      : selectedAlgs[0] === "fpgrowth"
        ? "fpgrowth"
        : "eclat";

  const previewUploadedFile = useCallback(
    async (f: File, algs: string[]) => {
      const seq = ++batchSeqRef.current;
      setFile(f);
      setPreview(null);
      setBatchRes(null);
      setBatchErr(null);
      setPreviewBusy(true);
      setBatchBusy(false);
      setExpandedBatchTid(null);
      const fd = new FormData();
      fd.append("file", f);
      fd.append("algorithms", algs.join(","));
      fd.append("min_support", String(DEFAULT_CRITERIA.min_support));
      fd.append("min_confidence", String(DEFAULT_CRITERIA.min_confidence));
      fd.append("min_lift", String(DEFAULT_CRITERIA.min_lift));
      fd.append("lift_relation", DEFAULT_CRITERIA.lift_relation);
      try {
        const res = await apiPostForm<AssocPreview>("/association/batch/preview", fd);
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
    },
    []
  );

  const selectMethodMode = (mode: "eclat" | "fpgrowth" | "both") => {
    const nextAlgs =
      mode === "both" ? ["eclat", "fpgrowth"] : mode === "eclat" ? ["eclat"] : ["fpgrowth"];
    if (nextAlgs.join(",") === [...selectedAlgs].sort().join(",")) return;
    setSelectedAlgs(nextAlgs);
    if (singleRes) {
      setSingleRes(null);
      setMethodChangedNotice(true);
    }
    setSingleErr(null);
    setSelectedPatternDetail(null);
    setSelectedBundleDetail(null);
    if (file) {
      void previewUploadedFile(file, nextAlgs);
    } else {
      setPreview(null);
      setBatchRes(null);
    }
  };

  const loadRules = useCallback(async () => {
    const seq = ++rulesSeqRef.current;
    setRulesLoading(true);
    setRulesErr(null);
    try {
      const supRatio = Math.max(0, Math.min(1, (Number(minSupPct) || 0) / 100));
      const confRatio = Math.max(0, Math.min(1, (Number(minConfPct) || 0) / 100));
      const liftFloor = Math.max(0, Number(minLiftInput) || 0);
      const res = await apiPostJson<RulesQueryPayload>("/association/rules/query", {
        algorithms: selectedAlgs,
        products: patternAntecedentFilter,
        q: patternSearch,
        match_mode: matchMode,
        min_support: supRatio,
        min_confidence: confRatio,
        min_lift: liftFloor,
        lift_relation: liftRelation,
        sort: patternSort,
        page_size: 100,
      });
      if (seq === rulesSeqRef.current) {
        setRulesData(res.data);
      }
    } catch {
      if (seq === rulesSeqRef.current) {
        setRulesErr("Pola pembelian produk belum dapat dimuat. Silakan coba kembali.");
      }
    } finally {
      if (seq === rulesSeqRef.current) {
        setRulesLoading(false);
      }
    }
  }, [selectedAlgs, patternAntecedentFilter, patternSearch, matchMode, minSupPct, minConfPct, minLiftInput, liftRelation, patternSort]);

  const loadBundles = useCallback(async () => {
    const seq = ++bundlesSeqRef.current;
    setBundlesLoading(true);
    setBundlesErr(null);
    try {
      const minSize = bundleSizeFilter === "3" ? 3 : 2;
      const maxSize = bundleSizeFilter === "2" ? 2 : 3;
      const res = await apiPostJson<BundlesPayload>("/association/bundles/query", {
        algorithms: selectedAlgs,
        min_size: minSize,
        max_size: maxSize,
        sort: bundleSort,
        page_size: 100,
      });
      if (seq === bundlesSeqRef.current) {
        setBundlesData(res.data);
        if (res.data.available_sizes && res.data.available_sizes.length > 0) {
          setKnownBundleSizes(res.data.available_sizes.map(String));
        }
      }
    } catch {
      if (seq === bundlesSeqRef.current) {
        setBundlesErr("Kombinasi paket belum dapat dimuat. Silakan coba kembali.");
      }
    } finally {
      if (seq === bundlesSeqRef.current) {
        setBundlesLoading(false);
      }
    }
  }, [selectedAlgs, bundleSizeFilter, bundleSort]);

  useEffect(() => {
    if (tab === "patterns") void loadRules();
  }, [tab, loadRules]);

  useEffect(() => {
    if (tab === "bundles") void loadBundles();
  }, [tab, loadBundles]);

  const handleBasketChange = (next: string[]) => {
    setSingleProducts(next);
    setSingleRes(null);
    setSingleErr(null);
    setMethodChangedNotice(false);
  };

  const runSingle = async () => {
    if (singleProducts.length === 0) {
      setSingleErr("Pilih minimal satu produk untuk memulai analisis.");
      return;
    }
    const seq = ++singleSeqRef.current;
    setSingleBusy(true);
    setSingleErr(null);
    setMethodChangedNotice(false);
    try {
      const res = await apiPostJson<RecommendPayload>("/association/recommend", {
        algorithms: selectedAlgs,
        products: singleProducts,
        min_support: DEFAULT_CRITERIA.min_support,
        min_confidence: DEFAULT_CRITERIA.min_confidence,
        min_lift: DEFAULT_CRITERIA.min_lift,
        lift_relation: DEFAULT_CRITERIA.lift_relation,
        sort: "confidence_desc",
      });
      if (seq === singleSeqRef.current) {
        setSingleRes(res.data);
      }
    } catch {
      if (seq === singleSeqRef.current) {
        setSingleErr("Analisis belum dapat dilakukan. Silakan coba kembali.");
      }
    } finally {
      if (seq === singleSeqRef.current) {
        setSingleBusy(false);
      }
    }
  };

  const handleClearFile = () => {
    batchSeqRef.current += 1;
    setFile(null);
    setPreview(null);
    setBatchRes(null);
    setBatchErr(null);
    setPreviewBusy(false);
    setBatchBusy(false);
    setExpandedBatchTid(null);
  };

  const handleRunBatch = async () => {
    if (!file || !preview || !preview.ready) return;
    const seq = ++batchSeqRef.current;
    setBatchBusy(true);
    setBatchErr(null);
    setExpandedBatchTid(null);
    const crit = preview.effective_criteria || DEFAULT_CRITERIA;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("algorithms", selectedAlgs.join(","));
    fd.append("preview_digest", preview.preview_digest);
    fd.append("min_support", String(crit.min_support));
    fd.append("min_confidence", String(crit.min_confidence));
    fd.append("min_lift", String(crit.min_lift));
    fd.append("lift_relation", crit.lift_relation);
    try {
      const res = await apiPostForm<AssocBatchRun>("/association/batch/recommend", fd);
      if (seq === batchSeqRef.current) {
        setBatchRes(res.data);
      }
    } catch (err) {
      if (seq === batchSeqRef.current) {
        setBatchErr(
          (err as ApiClientError).message || "Analisis belum dapat dilakukan. Silakan coba kembali."
        );
      }
    } finally {
      if (seq === batchSeqRef.current) {
        setBatchBusy(false);
      }
    }
  };

  const filteredGroupedRules = useMemo(() => {
    const rows = rulesData?.grouped_items || [];
    const q = patternSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.antecedent.some((a) => a.toLowerCase().includes(q)) ||
        r.consequent.some((c) => c.toLowerCase().includes(q))
    );
  }, [rulesData, patternSearch]);

  const rulesSummary = useMemo(() => {
    if (rulesData?.summary) return rulesData.summary;
    const rows = filteredGroupedRules;
    const pos = rows.filter((r) => r.lift_relation === "positive").length;
    const neu = rows.filter((r) => r.lift_relation === "neutral").length;
    const neg = rows.filter((r) => r.lift_relation === "negative").length;
    const top = rows[0] || null;
    return {
      unique_patterns: rows.length,
      positive_count: pos,
      neutral_count: neu,
      negative_count: neg,
      neutral_or_negative_count: neu + neg,
      top_pattern: top
        ? {
            pair_key: top.pair_key,
            antecedent: top.antecedent,
            consequent: top.consequent,
            support: top.support,
            confidence: top.confidence,
            lift: top.lift,
          }
        : null,
    };
  }, [rulesData, filteredGroupedRules]);

  const patternDistributionData = useMemo(() => {
    return [
      { name: "Lebih Sering dari Biasanya", jumlah: rulesSummary.positive_count, color: RELATION_CHART_COLORS.positive },
      { name: "Sesuai Kebiasaan Umum", jumlah: rulesSummary.neutral_count, color: RELATION_CHART_COLORS.neutral },
      { name: "Lebih Jarang dari Biasanya", jumlah: rulesSummary.negative_count, color: RELATION_CHART_COLORS.negative },
    ];
  }, [rulesSummary]);

  const patternTopChartData = useMemo(() => {
    return filteredGroupedRules.slice(0, 8).map((r) => ({
      name: `${r.antecedent.join(" + ")} → ${r.consequent.join(" + ")}`,
      shortName: `${r.antecedent.join(" + ")} → ${r.consequent.join(" + ")}`,
      antecedent: r.antecedent.join(" + "),
      consequent: r.consequent.join(" + "),
      confidenceRatio: r.confidence,
      confidencePct: Number((r.confidence * 100).toFixed(1)),
      supportRatio: r.support,
      liftRaw: r.lift,
      color: RELATION_CHART_COLORS[r.lift_relation] || "#159A8C",
    }));
  }, [filteredGroupedRules]);

  const filteredBundles = useMemo(() => {
    const rows = bundlesData?.items || [];
    const q = bundleSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((b) => b.items.some((it) => it.toLowerCase().includes(q)));
  }, [bundlesData, bundleSearch]);

  const availableSizes = knownBundleSizes;

  const bundleSizeChartData = useMemo(() => {
    const ss = bundlesData?.size_summary || {};
    return Object.entries(ss).map(([k, v]) => ({
      name: `Paket ${k} produk`,
      jumlah: v,
    }));
  }, [bundlesData]);

  const bundleExportRows = () =>
    filteredBundles.map((b) => ({
      kombinasi_produk: b.items.join(" + "),
      jumlah_produk: b.size,
      support: `${(b.support * 100).toFixed(2)}%`,
      jumlah_transaksi: b.count ?? "",
      keterangan_jumlah_transaksi: b.count_is_estimated ? "Estimasi dari Support" : "Data historis aktual",
      metode: b.algorithms.map((a) => algLabel(a)).join(", "),
      interpretasi: b.interpretation || "",
    }));

  const ruleExportRows = () =>
    filteredGroupedRules.flatMap((r) =>
      r.algorithms.map((aid) => {
        const m = r.by_algorithm[aid];
        return {
          metode: algLabel(aid),
          produk_dibeli_antecedent: r.antecedent.join(", "),
          produk_pasangan_consequent: r.consequent.join(", "),
          frekuensi_dibeli_bersama_support: `${(m.support * 100).toFixed(2)}%`,
          persentase_pembelian_pasangan_confidence: `${(m.confidence * 100).toFixed(1)}%`,
          hubungan_pembelian_lift: m.lift.toFixed(4),
          kategori_hubungan: r.lift_relation_label,
        };
      })
    );

  const batchExportRows = () => {
    if (!batchRes) return [];
    const rows: Record<string, unknown>[] = [];
    for (const tx of batchRes.results) {
      const baseBasket = tx.input_products.join(", ");
      if (tx.recommendations.length === 0) {
        rows.push({
          no_struk: tx.transaction_id,
          produk_awal: baseBasket,
          produk_rekomendasi: "",
          metode: batchRes.algorithms?.map((a) => algLabel(a)).join(", ") || "",
          antecedent: "",
          consequent: "",
          support: "",
          confidence: "",
          lift: "",
          status_rekomendasi: "Belum Ada Rekomendasi",
          keterangan: tx.reason || "Belum ditemukan pasangan produk yang memenuhi kriteria.",
        });
        continue;
      }
      for (const rec of tx.recommendations) {
        const groups = rec.supporting_rules || [];
        if (groups.length === 0) {
          rows.push({
            no_struk: tx.transaction_id,
            produk_awal: baseBasket,
            produk_rekomendasi: rec.product,
            metode: rec.algorithms.map((a) => algLabel(a)).join(", "),
            antecedent: rec.evidence[0]?.antecedent.join(", ") || "",
            consequent: rec.product,
            support: `${(rec.support * 100).toFixed(2)}%`,
            confidence: `${(rec.confidence * 100).toFixed(1)}%`,
            lift: rec.lift.toFixed(4),
            status_rekomendasi: "Ada Rekomendasi",
            keterangan: rec.meaning || "",
          });
        } else {
          for (const g of groups) {
            for (const aid of g.algorithms) {
              const m = g.by_algorithm[aid];
              rows.push({
                no_struk: tx.transaction_id,
                produk_awal: baseBasket,
                produk_rekomendasi: rec.product,
                metode: algLabel(aid),
                antecedent: g.antecedent.join(", "),
                consequent: rec.product,
                support: `${(m.support * 100).toFixed(2)}%`,
                confidence: `${(m.confidence * 100).toFixed(1)}%`,
                lift: m.lift.toFixed(4),
                status_rekomendasi: "Ada Rekomendasi",
                keterangan: g.meaning,
              });
            }
          }
        }
      }
    }
    return rows;
  };

  return (
    <PageEnter className="container">
      {/* Header Halaman (5.2) */}
      <div className="pageHeader">
        <h1>Temukan Peluang Penjualan dari Kebiasaan Belanja Pelanggan</h1>
        <p className="pageLead">
          Kenali produk yang sering dibeli bersama, temukan produk tambahan yang dapat ditawarkan
          kepada pelanggan, dan susun ide paket penjualan berdasarkan riwayat transaksi.
        </p>
        <p style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
          Analisis menggunakan metode ECLAT dan FP-Growth berdasarkan pola pembelian historis The
          Bread Basket.
        </p>
      </div>

      {/* Metode Analisis (5.3) */}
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
              {methodDescription(methodMode)}
            </p>
          </div>
          <div className="algSelectorRow" style={{ marginBottom: 0 }} role="group" aria-label="Metode Analisis">
            <button
              type="button"
              className={`algOption ${methodMode === "eclat" ? "algOptionActive" : ""}`}
              aria-pressed={methodMode === "eclat"}
              title={methodDescription("eclat")}
              onClick={() => selectMethodMode("eclat")}
            >
              <span className="algDot" style={{ background: algColor("eclat") }} />
              ECLAT
            </button>
            <button
              type="button"
              className={`algOption ${methodMode === "fpgrowth" ? "algOptionActive" : ""}`}
              aria-pressed={methodMode === "fpgrowth"}
              title={methodDescription("fpgrowth")}
              onClick={() => selectMethodMode("fpgrowth")}
            >
              <span className="algDot" style={{ background: algColor("fpgrowth") }} />
              FP-Growth
            </button>
            <button
              type="button"
              className={`algOption ${methodMode === "both" ? "algOptionActive" : ""}`}
              aria-pressed={methodMode === "both"}
              title={methodDescription("both")}
              onClick={() => selectMethodMode("both")}
            >
              <span className="algDot" style={{ background: algColor("eclat") }} />
              <span className="algDot" style={{ background: algColor("fpgrowth") }} />
              Bandingkan Kedua Metode
            </button>
          </div>
        </div>
      </section>

      {/* Submenu 4 tab (5.4) */}
      <div className="tabRow" role="tablist" aria-label="Submenu Rekomendasi Produk">
        {(
          [
            ["single", "Rekomendasi Produk"],
            ["patterns", "Pola Pembelian Produk"],
            ["batch", "Analisis Banyak Transaksi"],
            ["bundles", "Ide Paket & Bundling"],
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

      {/* ===================================================================== */}
      {/* SUBMENU 1: REKOMENDASI PRODUK (single)                                */}
      {/* ===================================================================== */}
      {tab === "single" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <h2>Temukan Produk Pelengkap</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Pilih produk yang sedang dibeli pelanggan. Sistem akan mencari produk tambahan yang
              memiliki hubungan pembelian berdasarkan riwayat transaksi.
            </p>
          </div>

          <div className="gridWorkspace">
            <div className="glassCard">
              <h3 style={{ marginBottom: 6 }}>Pilih Produk di Keranjang</h3>
              <p style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
                Seluruh 93 produk The Bread Basket dapat dipilih. Secara default, sistem hanya
                menampilkan saran produk dengan hubungan pembelian positif (Lift &gt; 1).
              </p>

              <ProductPicker
                purpose="association"
                placeholder="Cari nama produk..."
                selected={singleProducts}
                onChange={handleBasketChange}
                showRuleBadge
                enableEnhancedCatalog
                algorithms={selectedAlgs}
                criteria={DEFAULT_CRITERIA}
              />

              <div
                className="insetBlock"
                style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 12 }}
              >
                <p>
                  Analisis Rekomendasi Produk menggunakan pola hubungan antarproduk yang telah
                  dipelajari dari 93 produk The Bread Basket. Oleh karena itu, rekomendasi hanya
                  dapat diberikan untuk produk dan kombinasi yang dikenali oleh model.
                </p>
                <p style={{ marginTop: 6 }}>
                  Produk baru yang belum terdapat dalam katalog belum dapat dianalisis menggunakan
                  aturan rekomendasi yang tersedia.
                </p>
              </div>

              {singleErr && (
                <div className="alertBox alertError" role="alert" style={{ marginTop: 14 }}>
                  <XCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{singleErr}</span>
                </div>
              )}

              <button
                type="button"
                className="btnPrimary"
                style={{ marginTop: 16, width: "100%" }}
                disabled={singleBusy}
                onClick={runSingle}
              >
                <Sparkles size={17} />
                {singleBusy ? "Mencari produk pelengkap…" : "Temukan Produk Pelengkap"}
              </button>
            </div>

            <div>
              {singleBusy && (
                <div className="glassCard">
                  <div className="skeleton" style={{ height: 180 }} />
                </div>
              )}

              {!singleBusy && methodChangedNotice && !singleRes && (
                <div className="alertBox alertInfo" style={{ marginBottom: 14 }}>
                  <Info size={18} style={{ flexShrink: 0 }} />
                  <span>
                    Metode analisis telah diubah. Klik <strong>Temukan Produk Pelengkap</strong>{" "}
                    untuk mendapatkan hasil terbaru sesuai metode pilihan.
                  </span>
                </div>
              )}

              {!singleBusy && !singleRes && (
                <div className="glassCard">
                  <h3 style={{ marginBottom: 6 }}>Siap Mencari Produk Pelengkap</h3>
                  <p style={{ fontSize: "0.9rem", color: "var(--muted-cocoa)" }}>
                    Pilih satu atau beberapa produk di sebelah kiri, lalu klik{" "}
                    <strong>Temukan Produk Pelengkap</strong>. Hasil akan menjelaskan produk yang
                    disarankan, dasar perhitungannya, artinya dalam bahasa sederhana, dan peluang
                    bisnis yang bisa dicoba.
                  </p>
                </div>
              )}

              {!singleBusy && singleRes && (
                <ResultReveal>
                  {singleRes.status === "no_match" ? (
                    <div className="glassCard">
                      <div className="alertBox alertInfo">
                        <Info size={20} style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <strong style={{ display: "block", marginBottom: 4 }}>
                            Belum Ada Rekomendasi
                          </strong>
                          <p style={{ fontSize: "0.9rem" }}>
                            {singleRes.reason ||
                              "Belum ditemukan pola pembelian yang dapat digunakan untuk merekomendasikan produk tambahan pada keranjang ini."}
                          </p>
                          {singleRes.reason_code === "CRITERIA_NOT_MET" && (
                            <p style={{ fontSize: "0.84rem", marginTop: 8 }}>
                              Anda tetap dapat melihat hubungan netral maupun negatif pada tab{" "}
                              <button
                                type="button"
                                className="btnGhost"
                                style={{ padding: "0 6px", minHeight: 28, display: "inline" }}
                                onClick={() => router.push("/association?tab=patterns")}
                              >
                                Pola Pembelian Produk
                              </button>
                              .
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "grid", gap: 16 }}>
                      {/* A. Status hasil analisis */}
                      <div className="alertBox alertSuccess">
                        <CheckCircle2 size={19} style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <strong>
                            Rekomendasi produk berhasil ditemukan berdasarkan isi keranjang
                            pelanggan.
                          </strong>
                          <p style={{ fontSize: "0.84rem", marginTop: 2 }}>
                            Keranjang: {singleRes.input_products.join(", ")} • Produk yang sudah ada
                            di keranjang tidak ditawarkan kembali.
                          </p>
                        </div>
                      </div>

                      {/* B–E. Kartu rekomendasi per produk */}
                      {singleRes.recommendations.map((rec) => {
                        const groups = rec.supporting_rules || [];
                        return (
                          <article key={rec.product} className="glassCard">
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                flexWrap: "wrap",
                                gap: 10,
                              }}
                            >
                              <div>
                                <span
                                  style={{
                                    fontSize: "0.82rem",
                                    fontWeight: 600,
                                    color: "var(--teal-deep)",
                                    display: "block",
                                  }}
                                >
                                  Produk Pelengkap yang Disarankan
                                </span>
                                <h3 style={{ fontSize: "1.3rem" }}>{rec.product}</h3>
                              </div>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                {rec.algorithms.map((a) => (
                                  <span key={a} className="badge badgeNeutral">
                                    <span
                                      className="algDot"
                                      style={{ background: algColor(a), width: 8, height: 8 }}
                                    />
                                    {algLabel(a)}
                                  </span>
                                ))}
                                <span className="badge badgeSuccess">
                                  {rec.lift_relation_label || "Hubungan pembelian positif"}
                                </span>
                              </div>
                            </div>

                            {/* Aturan pendukung terpisah tanpa menjumlahkan Confidence */}
                            <div style={{ marginTop: 14 }}>
                              <div
                                style={{
                                  fontSize: "0.84rem",
                                  fontWeight: 700,
                                  color: "var(--espresso-ink)",
                                  marginBottom: 6,
                                }}
                              >
                                Dasar Rekomendasi dari Isi Keranjang
                              </div>
                              <div className="dividerList">
                                {(groups.length > 0
                                  ? groups
                                  : [
                                      {
                                        antecedent: rec.evidence[0]?.antecedent || singleRes.input_products,
                                        consequent: [rec.product],
                                        algorithms: rec.algorithms,
                                        by_algorithm: {},
                                        metrics_identical: true,
                                        support: rec.support,
                                        confidence: rec.confidence,
                                        lift: rec.lift,
                                        lift_relation: "positive",
                                        lift_relation_label: "Hubungan pembelian positif",
                                        meaning: rec.meaning || "",
                                        opportunity: rec.business_opportunity || "",
                                      },
                                    ]
                                ).map((g, idx) => (
                                  <div key={idx} className="dividerItem">
                                    <div
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        flexWrap: "wrap",
                                        gap: 8,
                                      }}
                                    >
                                      <strong style={{ color: "var(--espresso-ink)" }}>
                                        Produk yang Dibeli: {g.antecedent.join(" + ")} →{" "}
                                        {rec.product}
                                      </strong>
                                      <span style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)" }}>
                                        {g.algorithms.map((a) => algLabel(a)).join(" & ")}
                                      </span>
                                    </div>
                                    <div className="metricStrip">
                                      <div className="metricCell">
                                        <span className="metricCellLabel">
                                          Frekuensi Dibeli Bersama
                                        </span>
                                        <span className="metricCellVal">{fmtPct2(g.support)}</span>
                                      </div>
                                      <div className="metricCell">
                                        <span className="metricCellLabel">
                                          Persentase Pembelian Pasangan
                                        </span>
                                        <span className="metricCellVal">{fmtPct1(g.confidence)}</span>
                                      </div>
                                      <div className="metricCell">
                                        <span className="metricCellLabel">Hubungan Pembelian</span>
                                        <span className="metricCellVal">{fmtLift(g.lift)}</span>
                                      </div>
                                    </div>
                                    {!g.metrics_identical && Object.keys(g.by_algorithm).length > 1 && (
                                      <p
                                        style={{
                                          fontSize: "0.82rem",
                                          color: "var(--muted-cocoa)",
                                          marginTop: 6,
                                        }}
                                      >
                                        Perbandingan metode:{" "}
                                        {g.algorithms
                                          .map(
                                            (aid) =>
                                              `${algLabel(aid)} (Support ${fmtPct2(
                                                g.by_algorithm[aid]?.support
                                              )}, Confidence ${fmtPct1(
                                                g.by_algorithm[aid]?.confidence
                                              )}, Lift ${fmtLift(g.by_algorithm[aid]?.lift)})`
                                          )
                                          .join(" · ")}
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* C. Apa arti hasil ini? */}
                            <div style={{ marginTop: 14 }}>
                              <h4 style={{ marginBottom: 4 }}>Apa arti hasil ini?</h4>
                              {groups.length > 1 ? (
                                <ul
                                  style={{
                                    margin: 0,
                                    paddingLeft: 18,
                                    display: "grid",
                                    gap: 6,
                                    fontSize: "0.88rem",
                                    color: "var(--prose-roast)",
                                  }}
                                >
                                  {groups.map((g, idx) => (
                                    <li key={idx}>{g.meaning}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p style={{ fontSize: "0.89rem", color: "var(--prose-roast)" }}>
                                  {rec.meaning || groups[0]?.meaning}
                                </p>
                              )}
                            </div>

                            {/* D. Peluang bisnis */}
                            <div className="insetBlock" style={{ marginTop: 14 }}>
                              <h4 style={{ marginBottom: 4 }}>Peluang bisnis</h4>
                              <p style={{ fontSize: "0.88rem", color: "var(--espresso-ink)" }}>
                                {rec.business_opportunity ||
                                  `Pertimbangkan menawarkan ${rec.product} sebagai pelengkap sesuai ketersediaan stok.`}
                              </p>
                              <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                                Rekomendasi bersifat pendukung keputusan berdasarkan pola historis,
                                bukan jaminan pelanggan pasti membeli atau kenaikan keuntungan.
                              </p>
                            </div>

                            {/* E. Detail teknis analisis */}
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
                                <ChevronDown size={15} /> Detail teknis analisis
                              </summary>
                              <div
                                style={{
                                  marginTop: 10,
                                  display: "grid",
                                  gap: 8,
                                  fontSize: "0.82rem",
                                  color: "var(--prose-roast)",
                                }}
                              >
                                <div>
                                  <strong>Kriteria aktif:</strong> Hubungan pembelian positif (Lift
                                  &gt; 1), Min. Support {fmtPct1(DEFAULT_CRITERIA.min_support)}, Min.
                                  Confidence {fmtPct1(DEFAULT_CRITERIA.min_confidence)}.
                                </div>
                                {rec.evidence.map((ev, i) => (
                                  <div key={i}>
                                    <strong>{algLabel(ev.algorithm)}</strong> — Antecedent:{" "}
                                    <code>{ev.antecedent.join(" + ")}</code> → Consequent:{" "}
                                    <code>{rec.product}</code> | Support: {fmtPct2(ev.support)} |
                                    Confidence: {fmtPct1(ev.confidence)} | Lift: {fmtLift(ev.lift)}
                                  </div>
                                ))}
                              </div>
                            </details>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </ResultReveal>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBMENU 2: POLA PEMBELIAN PRODUK (patterns)                           */}
      {/* ===================================================================== */}
      {tab === "patterns" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <h2>Jelajahi Pola Pembelian Produk</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Temukan produk yang memiliki hubungan pembelian dan pelajari kebiasaan pelanggan dalam
              membeli beberapa produk secara bersamaan.
            </p>
          </div>

          {/* Filter utama yang disederhanakan (3.1 & 3.2) */}
          <div className="glassCard">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 8,
              }}
              role="group"
              aria-label="Filter kategori hubungan pembelian"
            >
              {(
                [
                  ["all", "Semua Pola", "Menampilkan seluruh aturan hubungan (Lift berapa pun)"],
                  [
                    "positive",
                    "Lebih Sering dari Biasanya",
                    "Lift > 1: produk pasangan lebih sering dibeli bersama dibandingkan kebiasaan pembelian umumnya",
                  ],
                  [
                    "neutral",
                    "Sesuai Kebiasaan Umum",
                    "Lift = 1: muncul bersama sesuai kebiasaan pembelian masing-masing produk",
                  ],
                  [
                    "negative",
                    "Lebih Jarang dari Biasanya",
                    "Lift < 1: muncul bersama lebih jarang dibandingkan kebiasaan pembelian umumnya",
                  ],
                ] as Array<[LiftRelationFilter, string, string]>
              ).map(([rel, label, tip]) => (
                <button
                  key={rel}
                  type="button"
                  title={tip}
                  className={`tabPill ${liftRelation === rel ? "tabPillActive" : ""}`}
                  onClick={() => {
                    setLiftRelation(rel);
                    if (rel !== "positive") setMinLiftInput("0");
                    else setMinLiftInput("1");
                    setSelectedPatternDetail(null);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
              Kategori dibandingkan dengan kebiasaan pembelian umum produk pasangan (bukan sekadar
              jumlah transaksi): <strong>Lebih Sering dari Biasanya</strong> (Lift &gt; 1),{" "}
              <strong>Sesuai Kebiasaan Umum</strong> (Lift = 1),{" "}
              <strong>Lebih Jarang dari Biasanya</strong> (Lift &lt; 1).
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 12,
                alignItems: "end",
              }}
            >
              <div>
                <label className="fieldLabel" htmlFor="pat-search">
                  Cari nama produk (awal atau pasangan)
                </label>
                <div style={{ position: "relative" }}>
                  <Search
                    size={16}
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--muted-cocoa)",
                    }}
                  />
                  <input
                    id="pat-search"
                    type="search"
                    className="inputControl"
                    style={{ paddingLeft: 36 }}
                    placeholder="Contoh: Toast, Coffee, Cake…"
                    value={patternSearch}
                    onChange={(e) => setPatternSearch(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="fieldLabel" htmlFor="pat-sort">
                  Urutkan hasil berdasarkan
                </label>
                <select
                  id="pat-sort"
                  className="inputControl"
                  value={patternSort}
                  onChange={(e) =>
                    setPatternSort(
                      e.target.value as "confidence_desc" | "lift_desc" | "support_desc"
                    )
                  }
                >
                  <option value="confidence_desc">Persentase Pembelian Pasangan (Confidence)</option>
                  <option value="support_desc">Frekuensi Dibeli Bersama (Support)</option>
                  <option value="lift_desc">Nilai Lift (Lift)</option>
                </select>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btnSecondary"
                  onClick={() => {
                    setPatternSearch("");
                    setPatternAntecedentFilter([]);
                    setLiftRelation("positive");
                    setPatternSort("confidence_desc");
                    setMinSupPct("1");
                    setMinConfPct("30");
                    setMinLiftInput("1");
                    setMatchMode("subset");
                    setSelectedPatternDetail(null);
                  }}
                >
                  Reset Filter
                </button>
              </div>
            </div>

            {/* Accordion Pengaturan Analisis Lanjutan (termasuk filter produk spesifik akademik) */}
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
                  fontSize: "0.86rem",
                  fontWeight: 600,
                  color: "var(--espresso-ink)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <ChevronDown size={15} /> Pengaturan Analisis Lanjutan
              </summary>

              <div style={{ marginTop: 12, display: "grid", gap: 14 }}>
                <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                  {config?.mining_floors?.note ||
                    "Pengaturan di sini menyaring aturan hasil mining yang sudah tersedia pada model (batas mining awal Support 1% dan Confidence 30%), tidak melatih ulang model."}
                </p>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))",
                    gap: 12,
                  }}
                >
                  <div>
                    <label className="fieldLabel" htmlFor="adv-sup">
                      Minimum Support (%)
                    </label>
                    <input
                      id="adv-sup"
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      className="inputControl"
                      value={minSupPct}
                      onChange={(e) => setMinSupPct(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="fieldLabel" htmlFor="adv-conf">
                      Minimum Confidence (%)
                    </label>
                    <input
                      id="adv-conf"
                      type="number"
                      min={0}
                      max={100}
                      step="1"
                      className="inputControl"
                      value={minConfPct}
                      onChange={(e) => setMinConfPct(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="fieldLabel" htmlFor="adv-lift">
                      Minimum Lift
                    </label>
                    <input
                      id="adv-lift"
                      type="number"
                      min={0}
                      step="0.1"
                      className="inputControl"
                      value={minLiftInput}
                      onChange={(e) => setMinLiftInput(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="fieldLabel" htmlFor="adv-match">
                      Cara pencocokan produk awal
                    </label>
                    <select
                      id="adv-match"
                      className="inputControl"
                      value={matchMode}
                      onChange={(e) => setMatchMode(e.target.value as "subset" | "exact")}
                    >
                      <option value="subset">Termasuk produk pilihan</option>
                      <option value="exact">Harus sama persis</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="fieldLabel">
                    Saring Produk Awal Spesifik (Antecedent — opsional)
                  </label>
                  <ProductPicker
                    purpose="association"
                    selected={patternAntecedentFilter}
                    onChange={setPatternAntecedentFilter}
                    placeholder="Cari nama produk awal..."
                    enableEnhancedCatalog
                  />
                </div>
              </div>
            </details>
          </div>

          {rulesErr && (
            <div className="alertBox alertError" role="alert">
              <XCircle size={18} />
              <span>{rulesErr}</span>
            </div>
          )}

          {rulesLoading && !rulesData && (
            <div className="skeleton" style={{ height: 220 }} />
          )}

          {rulesData && (
            <>
              {/* Ringkasan hasil filter dinamis */}
              <div className="gridKpi">
                <div className="statCard">
                  <span className="metricCellLabel">Pola pembelian unik ditemukan</span>
                  <div className="statValue">{fmtInt(rulesSummary.unique_patterns)}</div>
                </div>
                <div className="statCard">
                  <span className="metricCellLabel">Lebih sering dari biasanya</span>
                  <div className="statValue">{fmtInt(rulesSummary.positive_count)}</div>
                </div>
                <div className="statCard">
                  <span className="metricCellLabel">Sesuai kebiasaan / lebih jarang</span>
                  <div className="statValue">
                    {fmtInt(rulesSummary.neutral_or_negative_count)}
                  </div>
                </div>
                <div className="statCard">
                  <span className="metricCellLabel">
                    {patternSort === "support_desc"
                      ? "Frekuensi Dibeli Bersama Tertinggi"
                      : patternSort === "lift_desc"
                        ? "Nilai Lift Tertinggi"
                        : "Persentase Pembelian Pasangan Tertinggi"}
                  </span>
                  <div style={{ fontWeight: 700, color: "var(--espresso-ink)", marginTop: 4 }}>
                    {rulesSummary.top_pattern
                      ? patternSort === "support_desc"
                        ? `${rulesSummary.top_pattern.pair_key} (${fmtPct2(
                            rulesSummary.top_pattern.support
                          )})`
                        : patternSort === "lift_desc"
                          ? `${rulesSummary.top_pattern.pair_key} (${fmtLift(
                              rulesSummary.top_pattern.lift
                            )})`
                          : `${rulesSummary.top_pattern.pair_key} (${fmtPct1(
                              rulesSummary.top_pattern.confidence
                            )})`
                      : "Tidak ada"}
                  </div>
                </div>
              </div>

              {/* Visualisasi */}
              {filteredGroupedRules.length > 0 && (
                <div className="gridTwo">
                  <div className="chartCard">
                    <h3 style={{ marginBottom: 4 }}>
                      Persentase Pembelian Produk Pasangan (Confidence)
                    </h3>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 10 }}>
                      Menunjukkan berapa persen transaksi produk awal yang juga disertai produk
                      pasangan.
                    </p>
                    <div className="chartBox" style={{ height: 270 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={patternTopChartData}
                          layout="vertical"
                          margin={{ top: 6, right: 18, left: 10, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(92, 64, 51, 0.12)" />
                          <XAxis
                            type="number"
                            domain={[0, 100]}
                            tick={{ fill: "#2B211D", fontSize: 12 }}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <YAxis
                            type="category"
                            dataKey="shortName"
                            width={140}
                            tick={{ fill: "#2B211D", fontSize: 12 }}
                          />
                          <Tooltip
                            formatter={(_val: number, _n, item) => [
                              `${fmtPct1(item?.payload?.confidenceRatio)} pembeli ${item?.payload?.antecedent} juga membeli ${item?.payload?.consequent} (Lift ${fmtLift(item?.payload?.liftRaw)})`,
                              "Confidence",
                            ]}
                          />
                          <Bar dataKey="confidencePct" radius={[0, 8, 8, 0]} maxBarSize={24}>
                            {patternTopChartData.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="chartCard">
                    <h3 style={{ marginBottom: 4 }}>Distribusi Kategori Hubungan Pembelian</h3>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 10 }}>
                      Perbandingan kategori hubungan pembelian (Lift &gt; 1, Lift = 1, dan Lift &lt;
                      1) dari filter saat ini.
                    </p>
                    <div className="chartBox" style={{ height: 270 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={patternDistributionData}
                          margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(92, 64, 51, 0.12)" />
                          <XAxis dataKey="name" tick={{ fill: "#2B211D", fontSize: 12 }} />
                          <YAxis tick={{ fill: "#2B211D", fontSize: 12 }} allowDecimals={false} />
                          <Tooltip
                            formatter={(val: number) => [`${fmtInt(val)} pola unik`, "Jumlah"]}
                          />
                          <Bar dataKey="jumlah" radius={[10, 10, 0, 0]} maxBarSize={72}>
                            {patternDistributionData.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* Detail panel apabila pengguna membuka Lihat Detail */}
              {selectedPatternDetail && (
                <div className="glassCard" role="region" aria-label="Detail Pola Pembelian">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <h3>
                      Detail Pola: {selectedPatternDetail.antecedent.join(" + ")} →{" "}
                      {selectedPatternDetail.consequent.join(" + ")}
                    </h3>
                    <button
                      type="button"
                      className="btnSecondary"
                      style={{ minHeight: 36, padding: "0 14px" }}
                      onClick={() => setSelectedPatternDetail(null)}
                    >
                      Tutup Detail
                    </button>
                  </div>

                  <div className="metricStrip">
                    <div className="metricCell">
                      <span className="metricCellLabel">Frekuensi Dibeli Bersama (Support)</span>
                      <span className="metricCellVal">{fmtPct2(selectedPatternDetail.support)}</span>
                    </div>
                    <div className="metricCell">
                      <span className="metricCellLabel">
                        Persentase Pembelian Pasangan (Confidence)
                      </span>
                      <span className="metricCellVal">
                        {fmtPct1(selectedPatternDetail.confidence)}
                      </span>
                    </div>
                    <div className="metricCell">
                      <span className="metricCellLabel">Hubungan Pembelian (Lift)</span>
                      <span className="metricCellVal">{fmtLift(selectedPatternDetail.lift)}</span>
                    </div>
                  </div>

                  <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
                    <div>
                      <h4 style={{ marginBottom: 4 }}>Interpretasi Bahasa Sederhana</h4>
                      <p style={{ fontSize: "0.9rem", color: "var(--prose-roast)" }}>
                        {selectedPatternDetail.meaning}
                      </p>
                    </div>
                    <div>
                      <h4 style={{ marginBottom: 4 }}>Alasan Kategori Hubungan</h4>
                      <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                        <strong>{selectedPatternDetail.lift_relation_label}:</strong>{" "}
                        {selectedPatternDetail.lift_relation_reason}
                      </p>
                    </div>
                    <div>
                      <h4 style={{ marginBottom: 4 }}>Perbandingan Metode Analisis</h4>
                      <p style={{ fontSize: "0.86rem", color: "var(--prose-roast)" }}>
                        {selectedPatternDetail.algorithms
                          .map((aid) => {
                            const m = selectedPatternDetail.by_algorithm[aid];
                            return `${algLabel(aid)}: Support ${fmtPct2(
                              m?.support
                            )}, Confidence ${fmtPct1(m?.confidence)}, Lift ${fmtLift(m?.lift)}`;
                          })
                          .join(" · ")}
                      </p>
                    </div>
                    <div className="insetBlock">
                      <h4 style={{ marginBottom: 4 }}>
                        {selectedPatternDetail.can_recommend
                          ? "Saran Pemanfaatan"
                          : "Catatan Keterbatasan"}
                      </h4>
                      <p style={{ fontSize: "0.88rem", color: "var(--espresso-ink)" }}>
                        {selectedPatternDetail.opportunity}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Tabel hasil */}
              <div className="glassCard">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 10,
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <h3>Daftar Pola Hubungan Produk ({fmtInt(filteredGroupedRules.length)} pola)</h3>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                      Aturan yang sama dari ECLAT dan FP-Growth digabung menjadi satu baris untuk
                      mencegah duplikasi tampilan.
                    </p>
                  </div>
                  {filteredGroupedRules.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <button
                        type="button"
                        className="btnDownload"
                        onClick={() => void downloadExport("rules", "csv", ruleExportRows())}
                      >
                        <Download size={16} /> Unduh CSV
                      </button>
                      <button
                        type="button"
                        className="btnSecondary"
                        onClick={() => void downloadExport("rules", "xlsx", ruleExportRows())}
                      >
                        <Download size={16} /> Unduh Excel
                      </button>
                    </div>
                  )}
                </div>

                <div className="tablePlain">
                  <table className="dataTable">
                    <thead>
                      <tr>
                        <th>Produk yang Dibeli</th>
                        <th>Produk Pasangan</th>
                        <th className="numCell">Frekuensi Dibeli Bersama</th>
                        <th className="numCell">Persentase Pembelian Pasangan</th>
                        <th>Hubungan Pembelian</th>
                        <th>Metode</th>
                        <th>Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredGroupedRules.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: "center", padding: 26 }}>
                            Belum ditemukan pola pembelian dengan kategori hubungan dan pengaturan
                            filter ini. Tidak ada aturan baru yang dibuat secara otomatis.
                          </td>
                        </tr>
                      ) : (
                        filteredGroupedRules.map((r) => (
                          <tr key={r.pair_key}>
                            <td>
                              <strong>{r.antecedent.join(" + ")}</strong>
                            </td>
                            <td>{r.consequent.join(" + ")}</td>
                            <td className="numCell">{fmtPct2(r.support)}</td>
                            <td className="numCell">{fmtPct1(r.confidence)}</td>
                            <td>
                              <span
                                className={
                                  r.lift_relation === "positive"
                                    ? "badge badgeSuccess"
                                    : r.lift_relation === "neutral"
                                      ? "badge badgeNeutral"
                                      : "badge badgeError"
                                }
                                title={r.lift_relation_label}
                              >
                                {fmtLift(r.lift)} · {relationUiLabel(r.lift_relation)}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                {r.algorithms.map((a) => (
                                  <span key={a} className="badge badgeNeutral">
                                    {algLabel(a)}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btnGhost"
                                style={{ minHeight: 34, padding: "0 10px", fontSize: "0.82rem" }}
                                onClick={() => setSelectedPatternDetail(r)}
                              >
                                Lihat Detail
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBMENU 3: ANALISIS BANYAK TRANSAKSI (batch)                          */}
      {/* ===================================================================== */}
      {tab === "batch" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <h2>Temukan Rekomendasi dari Catatan Penjualan</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Unggah catatan transaksi penjualan untuk mengetahui produk tambahan yang dapat
              direkomendasikan pada setiap transaksi menggunakan aturan yang sudah tersedia.
            </p>
          </div>

          {/* Upload & tahapan */}
          <div className="glassCard">
            <h3 style={{ marginBottom: 8 }}>Alur Analisis Catatan Penjualan</h3>
            <p style={{ fontSize: "0.86rem", color: "var(--prose-roast)", marginBottom: 14 }}>
              1. Unduh format catatan penjualan → 2. Isi data transaksi → 3. Unggah file → 4.
              Periksa pratinjau data → 5. Jalankan analisis → 6. Lihat hasil &amp; kesimpulan → 7.
              Unduh laporan hasil.
            </p>

            <div className="insetBlock" style={{ marginBottom: 14, fontSize: "0.86rem" }}>
              <div style={{ fontWeight: 700, color: "var(--espresso-ink)", marginBottom: 4 }}>
                Ketentuan Format File &amp; Cakupan Katalog
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
                <li>
                  Kolom wajib: <code>transaction_id</code> (teks/string termasuk nol di depan seperti{" "}
                  <code>00101</code>) dan <code>products</code> (dipisah tanda koma atau titik
                  koma).
                </li>
                <li>
                  Analisis Rekomendasi Produk menggunakan pola hubungan antarproduk yang telah
                  dipelajari dari 93 produk The Bread Basket. Oleh karena itu, rekomendasi hanya
                  dapat diberikan untuk produk dan kombinasi yang dikenali oleh model; produk baru
                  di luar katalog ditandai saat pratinjau.
                </li>
                <li>
                  Batas ukuran file: maksimal 10 MB atau 20.000 baris transaksi. Analisis memakai
                  kriteria default hubungan positif (Lift &gt; 1, Confidence ≥ 30%).
                </li>
              </ul>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <a className="btnDownload" href="/api/v1/templates?task=association&format=csv">
                <Download size={16} /> Unduh Format CSV
              </a>
              <a className="btnSecondary" href="/api/v1/templates?task=association&format=xlsx">
                <Download size={16} /> Unduh Format Excel
              </a>
              {file && (
                <button type="button" className="btnGhost" onClick={handleClearFile}>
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
                border: "2px dashed var(--teal-accent)",
                background: "var(--warm-well)",
                cursor: "pointer",
                textAlign: "center",
              }}
            >
              <Upload size={22} color="var(--teal-deep)" />
              <strong style={{ color: "var(--espresso-ink)" }}>
                {file ? `File terpilih: ${file.name} (klik untuk ganti file)` : "Pilih file CSV atau Excel (.xlsx)"}
              </strong>
              <span style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                Contoh isi: 00101,&quot;Toast, Cake&quot;
              </span>
              <input
                type="file"
                accept=".csv,.xlsx"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void previewUploadedFile(f, selectedAlgs);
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
                  <h3>Pratinjau Data: {file?.name}</h3>
                  <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                    Kriteria aktif: hubungan positif (Lift &gt; 1), Min. Support{" "}
                    {fmtPct1(preview.effective_criteria?.min_support ?? 0.01)}, Min. Confidence{" "}
                    {fmtPct1(preview.effective_criteria?.min_confidence ?? 0.3)}.
                  </p>
                </div>
                <span className={preview.ready ? "badge badgeSuccess" : "badge badgeError"}>
                  {preview.ready ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {preview.ready ? "Siap dianalisis" : "Ada kesalahan yang perlu diperbaiki"}
                </span>
              </div>

              <div className="gridKpi" style={{ marginBottom: 16 }}>
                <div className="insetBlock">
                  <span className="metricCellLabel">Jumlah transaksi</span>
                  <span className="metricCellVal">{fmtInt(preview.summary.total_baskets)}</span>
                </div>
                <div className="insetBlock">
                  <span className="metricCellLabel">Transaksi valid</span>
                  <span className="metricCellVal">
                    {fmtInt(preview.summary.valid_baskets ?? (preview.ready ? preview.summary.total_baskets : 0))}
                  </span>
                </div>
                <div className="insetBlock">
                  <span className="metricCellLabel">Jumlah kesalahan</span>
                  <span className="metricCellVal">{fmtInt(preview.summary.error_count)}</span>
                </div>
                <div className="insetBlock">
                  <span className="metricCellLabel">Jumlah catatan</span>
                  <span className="metricCellVal">{fmtInt(preview.summary.warning_count)}</span>
                </div>
              </div>

              {preview.errors.length > 0 && (
                <div className="alertBox alertError" style={{ flexDirection: "column", marginBottom: 12 }}>
                  <strong>Kesalahan yang memblokir analisis:</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {preview.errors.map((e, i) => (
                      <li key={i}>
                        Baris {e.row ?? "—"} (ID {e.transaction_id || "—"}): {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {preview.warnings.length > 0 && (
                <div className="alertBox alertWarning" style={{ flexDirection: "column", marginBottom: 12 }}>
                  <strong>Catatan validasi produk:</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {preview.warnings.slice(0, 12).map((w, i) => (
                      <li key={i}>
                        ID {w.transaction_id}: {w.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {preview.sample_baskets && preview.sample_baskets.length > 0 && (
                <div className="tablePlain" style={{ marginBottom: 16 }}>
                  <table className="dataTable">
                    <thead>
                      <tr>
                        <th>No. Struk</th>
                        <th>Isi Keranjang</th>
                        <th>Status Validasi</th>
                        <th>Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.sample_baskets.map((b) => (
                        <tr key={b.transaction_id}>
                          <td className="tabular">
                            <strong>{b.transaction_id}</strong>
                          </td>
                          <td>{b.products.join(", ")}</td>
                          <td>
                            <span
                              className={
                                b.validation_status === "error"
                                  ? "badge badgeError"
                                  : b.validation_status === "warning"
                                    ? "badge badgeWarning"
                                    : "badge badgeSuccess"
                              }
                            >
                              {b.validation_label || "Valid"}
                            </span>
                          </td>
                          <td>{b.note || "Siap dianalisis."}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <button
                type="button"
                className="btnPrimary"
                disabled={!preview.ready || batchBusy}
                onClick={handleRunBatch}
              >
                {batchBusy ? "Sedang menganalisis transaksi…" : "Analisis Seluruh Transaksi"}
              </button>
            </div>
          )}

          {batchRes && (
            <ResultReveal>
              <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                {/* A. Ringkasan hasil + ekspor */}
                <div className="glassCard">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      marginBottom: 16,
                    }}
                  >
                    <div>
                      <h3>Ringkasan Hasil Analisis Batch</h3>
                      <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                        Dihitung berdasarkan aturan positif aktif tanpa penghitungan ganda lintas
                        metode.
                      </p>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <button
                        type="button"
                        className="btnDownload"
                        onClick={() => void downloadExport("association", "csv", batchExportRows())}
                      >
                        <Download size={16} /> Unduh Hasil CSV
                      </button>
                      <button
                        type="button"
                        className="btnSecondary"
                        onClick={() => void downloadExport("association", "xlsx", batchExportRows())}
                      >
                        <Download size={16} /> Unduh Hasil Excel
                      </button>
                    </div>
                  </div>

                  <div className="gridKpi">
                    <div className="insetBlock">
                      <span className="metricCellLabel">Total transaksi diproses</span>
                      <span className="metricCellVal">{fmtInt(batchRes.summary.total_baskets)}</span>
                    </div>
                    <div className="insetBlock">
                      <span className="metricCellLabel">Dengan rekomendasi</span>
                      <span className="metricCellVal">
                        {fmtInt(batchRes.summary.matched)} (
                        {fmtPct1(batchRes.summary.match_rate ?? 0)})
                      </span>
                    </div>
                    <div className="insetBlock">
                      <span className="metricCellLabel">Tanpa rekomendasi</span>
                      <span className="metricCellVal">{fmtInt(batchRes.summary.no_match)}</span>
                    </div>
                    <div className="insetBlock">
                      <span className="metricCellLabel">Paling sering direkomendasikan</span>
                      <div style={{ fontWeight: 700, color: "var(--espresso-ink)", marginTop: 4 }}>
                        {batchRes.summary.top_recommended_product || "Tidak ada"}
                      </div>
                    </div>
                  </div>

                  {/* C & D. Temuan utama & Peluang bisnis */}
                  <div className="gridTwo" style={{ marginTop: 16 }}>
                    <div className="insetBlock">
                      <h4 style={{ marginBottom: 4 }}>Temuan Utama</h4>
                      <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                        {batchRes.summary.top_finding}
                      </p>
                    </div>
                    <div className="insetBlock">
                      <h4 style={{ marginBottom: 4 }}>Peluang Bisnis</h4>
                      <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                        {batchRes.summary.business_opportunity}
                      </p>
                      <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                        Produk yang sering direkomendasikan merupakan indikasi asosiasi historis,
                        bukan jaminan peningkatan penjualan.
                      </p>
                    </div>
                  </div>
                </div>

                {/* B. Visualisasi Recharts */}
                <div className="gridTwo">
                  <div className="chartCard">
                    <h4 style={{ marginBottom: 4 }}>Proporsi Transaksi dengan Rekomendasi</h4>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 8 }}>
                      Dari {fmtInt(batchRes.summary.total_baskets)} transaksi yang diproses.
                    </p>
                    <div className="chartBox" style={{ height: 235 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: "Dengan Rekomendasi", value: batchRes.summary.matched },
                              { name: "Belum Ada Rekomendasi", value: batchRes.summary.no_match },
                            ]}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={52}
                            outerRadius={82}
                            paddingAngle={2}
                          >
                            <Cell fill={DONUT_COLORS[0]} />
                            <Cell fill={DONUT_COLORS[1]} />
                          </Pie>
                          <Tooltip
                            formatter={(val: number) => [
                              `${fmtInt(val)} transaksi (${fmtPct1(
                                Number(val) / Math.max(1, batchRes.summary.total_baskets)
                              )})`,
                              "Jumlah",
                            ]}
                          />
                          <Legend formatter={(v) => <span style={{ color: "#2B211D" }}>{v}</span>} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="chartCard">
                    <h4 style={{ marginBottom: 4 }}>Produk yang Paling Sering Direkomendasikan</h4>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 8 }}>
                      Dihitung satu kali per transaksi walaupun lebih dari satu metode aktif.
                    </p>
                    {(batchRes.summary.top_recommended_products || []).length === 0 ? (
                      <div
                        className="insetBlock"
                        style={{ marginTop: 18, textAlign: "center", color: "var(--muted-cocoa)" }}
                      >
                        Belum ada produk tambahan yang direkomendasikan pada batch ini.
                      </div>
                    ) : (
                      <div className="chartBox" style={{ height: 235 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={batchRes.summary.top_recommended_products}
                            margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(92, 64, 51, 0.12)" />
                            <XAxis dataKey="product" tick={{ fill: "#2B211D", fontSize: 12 }} />
                            <YAxis
                              tick={{ fill: "#2B211D", fontSize: 12 }}
                              allowDecimals={false}
                            />
                            <Tooltip
                              formatter={(val: number) => [
                                `${fmtInt(val)} transaksi`,
                                "Muncul sebagai rekomendasi",
                              ]}
                            />
                            <Bar
                              dataKey="basket_count"
                              fill="#159A8C"
                              radius={[10, 10, 0, 0]}
                              maxBarSize={68}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>

                {/* E. Rincian hasil transaksi */}
                <div className="glassCard">
                  <h3 style={{ marginBottom: 12 }}>Rincian Hasil Transaksi</h3>
                  <div className="tablePlain">
                    <table className="dataTable">
                      <thead>
                        <tr>
                          <th>No. Struk</th>
                          <th>Isi Keranjang</th>
                          <th>Produk Rekomendasi</th>
                          <th>Persentase Pembelian Pasangan</th>
                          <th>Status</th>
                          <th>Keterangan</th>
                          <th>Detail</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batchRes.results.map((r) => {
                          const expanded = expandedBatchTid === r.transaction_id;
                          return (
                            <tr key={r.transaction_id}>
                              <td className="tabular">
                                <strong>{r.transaction_id}</strong>
                              </td>
                              <td>{r.input_products.join(", ")}</td>
                              <td>
                                {r.recommendations.length > 0
                                  ? r.recommendations.map((x) => x.product).join(", ")
                                  : "—"}
                              </td>
                              <td>
                                {r.recommendations.length > 0
                                  ? r.recommendations
                                      .flatMap((rec) =>
                                        (rec.supporting_rules || []).map(
                                          (g) =>
                                            `${g.antecedent.join("+")}→${rec.product}: ${fmtPct1(
                                              g.confidence
                                            )}`
                                        )
                                      )
                                      .join("; ")
                                  : "—"}
                              </td>
                              <td>
                                <span
                                  className={
                                    r.status === "matched" ? "badge badgeSuccess" : "badge badgeNeutral"
                                  }
                                >
                                  {r.status === "matched"
                                    ? "Ada Rekomendasi"
                                    : "Belum Ada Rekomendasi"}
                                </span>
                              </td>
                              <td>
                                {r.status === "matched"
                                  ? `Berdasarkan ${r.recommendations
                                      .flatMap((x) => x.supporting_rules || [])
                                      .map((g) => g.antecedent.join(" + "))
                                      .filter((v, i, arr) => arr.indexOf(v) === i)
                                      .join(", ")}`
                                  : r.reason || "Belum ditemukan aturan yang cocok."}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btnGhost"
                                  style={{ minHeight: 34, padding: "0 10px", fontSize: "0.82rem" }}
                                  onClick={() =>
                                    setExpandedBatchTid(expanded ? null : r.transaction_id)
                                  }
                                >
                                  {expanded ? "Tutup" : "Detail"}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {expandedBatchTid &&
                    (() => {
                      const sel = batchRes.results.find(
                        (x) => x.transaction_id === expandedBatchTid
                      );
                      if (!sel) return null;
                      return (
                        <div className="insetBlock" style={{ marginTop: 14 }}>
                          <h4 style={{ marginBottom: 6 }}>
                            Detail Transaksi #{sel.transaction_id} ({sel.input_products.join(", ")})
                          </h4>
                          {sel.recommendations.length === 0 ? (
                            <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                              {sel.reason}
                            </p>
                          ) : (
                            <div style={{ display: "grid", gap: 8, fontSize: "0.86rem" }}>
                              {sel.recommendations.map((rec) =>
                                (rec.supporting_rules || []).map((g, idx) => (
                                  <div key={`${rec.product}-${idx}`}>
                                    <strong>
                                      {g.antecedent.join(" + ")} → {rec.product}
                                    </strong>{" "}
                                    ({g.algorithms.map((a) => algLabel(a)).join(", ")}) — Support{" "}
                                    {fmtPct2(g.support)}, Confidence {fmtPct1(g.confidence)}, Lift{" "}
                                    {fmtLift(g.lift)}. {g.meaning}
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                </div>
              </div>
            </ResultReveal>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBMENU 4: IDE PAKET & BUNDLING (bundles)                             */}
      {/* ===================================================================== */}
      {tab === "bundles" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <h2>Temukan Ide Paket Penjualan</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Jelajahi kombinasi produk yang sering dibeli bersama untuk mendapatkan inspirasi dalam
              menyusun paket penjualan berdasarkan riwayat transaksi.
            </p>
          </div>

          <div className="alertBox alertInfo">
            <Info size={19} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: "0.88rem" }}>
              <p>
                Popularitas paket menunjukkan seberapa sering beberapa produk ditemukan dalam satu
                transaksi. Sementara itu, hubungan pembelian menunjukkan apakah produk tersebut
                dibeli bersama lebih sering atau lebih jarang dibandingkan kebiasaan pembelian secara
                umum.
              </p>
              <p style={{ marginTop: 6, fontWeight: 600 }}>
                Kombinasi yang populer belum tentu memiliki hubungan pembelian yang positif. Gunakan
                informasi ini sebagai bahan pertimbangan sebelum menentukan paket promosi.
              </p>
            </div>
          </div>

          {bundlesErr && (
            <div className="alertBox alertError" role="alert">
              <XCircle size={18} /> <span>{bundlesErr}</span>
            </div>
          )}

          {/* Filter dan pengurutan */}
          <div className="glassCard">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 14,
              }}
              role="group"
              aria-label="Filter ukuran paket"
            >
              <button
                type="button"
                className={`tabPill ${bundleSizeFilter === "all" ? "tabPillActive" : ""}`}
                onClick={() => setBundleSizeFilter("all")}
              >
                Semua Kombinasi
              </button>
              {availableSizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`tabPill ${bundleSizeFilter === sz ? "tabPillActive" : ""}`}
                  onClick={() => setBundleSizeFilter(sz as "2" | "3")}
                >
                  Paket {sz} Produk
                </button>
              ))}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 12,
                alignItems: "end",
              }}
            >
              <div>
                <label className="fieldLabel" htmlFor="bnd-search">
                  Cari nama produk dalam paket
                </label>
                <div style={{ position: "relative" }}>
                  <Search
                    size={16}
                    style={{
                      position: "absolute",
                      left: 12,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--muted-cocoa)",
                    }}
                  />
                  <input
                    id="bnd-search"
                    type="search"
                    className="inputControl"
                    style={{ paddingLeft: 36 }}
                    placeholder="Contoh: Bread, Coffee, Pastry…"
                    value={bundleSearch}
                    onChange={(e) => setBundleSearch(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="fieldLabel" htmlFor="bnd-sort">
                  Urutkan paket
                </label>
                <select
                  id="bnd-sort"
                  className="inputControl"
                  value={bundleSort}
                  onChange={(e) =>
                    setBundleSort(
                      e.target.value as "support_desc" | "count_desc" | "size_desc"
                    )
                  }
                >
                  <option value="support_desc">Persentase Dibeli Bersama Tertinggi</option>
                  <option value="count_desc">Jumlah Transaksi Terbanyak</option>
                  <option value="size_desc">Jumlah Produk Terbanyak</option>
                </select>
              </div>

              <div>
                <button
                  type="button"
                  className="btnSecondary"
                  onClick={() => {
                    setBundleSizeFilter("all");
                    setBundleSearch("");
                    setBundleSort("support_desc");
                    setSelectedBundleDetail(null);
                  }}
                >
                  Reset Filter
                </button>
              </div>
            </div>
          </div>

          {bundlesLoading && !bundlesData && <div className="skeleton" style={{ height: 240 }} />}

          {bundlesData && (
            <>
              {/* Ringkasan paket */}
              <div className="gridKpi">
                <div className="statCard">
                  <span className="metricCellLabel">Total kombinasi paket</span>
                  <div className="statValue">{fmtInt(filteredBundles.length)}</div>
                </div>
                <div className="statCard">
                  <span className="metricCellLabel">Kombinasi 2 produk</span>
                  <div className="statValue">{fmtInt(bundlesData.size_summary["2"] || 0)}</div>
                </div>
                <div className="statCard">
                  <span className="metricCellLabel">Kombinasi 3 produk</span>
                  <div className="statValue">{fmtInt(bundlesData.size_summary["3"] || 0)}</div>
                </div>
                <div className="statCard">
                  <span className="metricCellLabel">Paling sering dibeli bersama</span>
                  <div style={{ fontWeight: 700, color: "var(--espresso-ink)", marginTop: 4 }}>
                    {filteredBundles[0]
                      ? `${filteredBundles[0].items.join(" + ")} (${fmtPct2(
                          filteredBundles[0].support
                        )})`
                      : "Tidak ada"}
                  </div>
                </div>
              </div>

              {/* Paket Unggulan */}
              {filteredBundles.length > 0 && (
                <div>
                  <h3 style={{ marginBottom: 12 }}>Paket Unggulan</h3>
                  <div className="gridTwo">
                    {filteredBundles.slice(0, 4).map((b) => (
                      <article key={b.items.join("|")} className="glassCard">
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 8,
                            marginBottom: 6,
                          }}
                        >
                          <span className="badge badgeInfo">{b.size} jenis produk</span>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {b.algorithms.map((a) => (
                              <span key={a} className="badge badgeNeutral">
                                {algLabel(a)}
                              </span>
                            ))}
                          </div>
                        </div>

                        <h4 style={{ fontSize: "1.08rem" }}>{b.items.join(" + ")}</h4>

                        <div
                          className="metricStrip"
                          style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}
                        >
                          <div className="metricCell">
                            <span className="metricCellLabel">Persentase dibeli bersama</span>
                            <span className="metricCellVal">{fmtPct2(b.support)}</span>
                          </div>
                          <div className="metricCell">
                            <span className="metricCellLabel">
                              {b.count_is_estimated
                                ? "Perkiraan jumlah transaksi"
                                : "Jumlah transaksi historis"}
                            </span>
                            <span className="metricCellVal">
                              {b.count != null
                                ? `${b.count_is_estimated ? "≈ " : ""}${fmtInt(b.count)} struk`
                                : "—"}
                            </span>
                          </div>
                        </div>

                        <p style={{ fontSize: "0.86rem", color: "var(--prose-roast)", marginTop: 12 }}>
                          {b.interpretation}
                        </p>

                        {b.linked_rules && b.linked_rules.length > 0 ? (
                          <div
                            style={{
                              marginTop: 10,
                              fontSize: "0.82rem",
                              color: "var(--prose-roast)",
                            }}
                          >
                            {b.linked_rules.map((lr, idx) => (
                              <div key={idx}>
                                <strong>Aturan terkait:</strong> {lr.direction} · Support{" "}
                                {fmtPct2(lr.support)} · Lift {fmtLift(lr.lift)} ({lr.ui_label})
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p
                            style={{
                              marginTop: 10,
                              fontSize: "0.82rem",
                              color: "var(--muted-cocoa)",
                            }}
                          >
                            Lift aturan asosiasi tidak tersedia untuk kombinasi ini pada ambang batas
                            aktif.
                          </p>
                        )}

                        <div className="insetBlock" style={{ marginTop: 12 }}>
                          <div
                            style={{
                              fontSize: "0.84rem",
                              fontWeight: 700,
                              color: "var(--espresso-ink)",
                              marginBottom: 2,
                            }}
                          >
                            Ide pemanfaatan paket
                          </div>
                          <p style={{ fontSize: "0.84rem", color: "var(--prose-roast)" }}>
                            {b.idea}
                          </p>
                        </div>

                        <button
                          type="button"
                          className="btnGhost"
                          style={{ marginTop: 10, paddingLeft: 0 }}
                          onClick={() => setSelectedBundleDetail(b)}
                        >
                          Lihat Detail Kombinasi
                        </button>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {selectedBundleDetail && (
                <div className="glassCard" role="region" aria-label="Detail Kombinasi Paket">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <h3>Detail Paket: {selectedBundleDetail.items.join(" + ")}</h3>
                    <button
                      type="button"
                      className="btnSecondary"
                      style={{ minHeight: 36, padding: "0 14px" }}
                      onClick={() => setSelectedBundleDetail(null)}
                    >
                      Tutup Detail
                    </button>
                  </div>
                  <p style={{ fontSize: "0.9rem", color: "var(--prose-roast)", marginBottom: 10 }}>
                    {selectedBundleDetail.interpretation}
                  </p>
                  <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 12 }}>
                    Rincian per metode:{" "}
                    {selectedBundleDetail.algorithms
                      .map((aid) => {
                        const d = selectedBundleDetail.by_algorithm?.[aid];
                        if (!d) return algLabel(aid);
                        return `${algLabel(aid)} — Support ${fmtPct2(d.support)} (${
                          d.count_is_estimated ? "estimasi ≈ " : "aktual "
                        }${fmtInt(d.count)} dari ${fmtInt(d.total_transactions)} transaksi)`;
                      })
                      .join(" · ")}
                  </p>
                  {selectedBundleDetail.linked_rules &&
                  selectedBundleDetail.linked_rules.length > 0 ? (
                    <div className="insetBlock">
                      <h4 style={{ marginBottom: 6 }}>Hubungan Pembelian (Aturan Asosiasi Terkait)</h4>
                      <div style={{ display: "grid", gap: 6, fontSize: "0.86rem" }}>
                        {selectedBundleDetail.linked_rules.map((lr, idx) => (
                          <div key={idx}>
                            <strong>{lr.direction}</strong> — {lr.ui_label} (Lift{" "}
                            {fmtLift(lr.lift)}, Support {fmtPct2(lr.support)}, Confidence{" "}
                            {fmtPct1(lr.confidence)}). {lr.meaning}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="insetBlock">
                      <p style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)" }}>
                        Aturan asosiasi dan nilai Lift tidak tersedia untuk kombinasi ini pada
                        ambang batas model aktif (hanya popularitas kemunculan bersama yang diukur).
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Visualisasi */}
              {filteredBundles.length > 0 && (
                <div className="gridTwo">
                  <div className="chartCard">
                    <h4 style={{ marginBottom: 4 }}>Kombinasi Paket Paling Populer</h4>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 8 }}>
                      Persentase transaksi yang mengandung kombinasi produk ini secara bersamaan.
                    </p>
                    <div className="chartBox" style={{ height: 250 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={filteredBundles.slice(0, 8).map((b) => ({
                            name: b.items.join(" + "),
                            supportRatio: b.support,
                            supportPct: Number((b.support * 100).toFixed(2)),
                            count: b.count,
                            estimated: b.count_is_estimated,
                          }))}
                          layout="vertical"
                          margin={{ top: 6, right: 16, left: 10, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(92, 64, 51, 0.12)" />
                          <XAxis
                            type="number"
                            tick={{ fill: "#2B211D", fontSize: 12 }}
                            tickFormatter={(v) => `${String(v).replace(".", ",")}%`}
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={145}
                            tick={{ fill: "#2B211D", fontSize: 12 }}
                          />
                          <Tooltip
                            formatter={(_val: number, _n, item) => [
                              `${fmtPct2(item?.payload?.supportRatio)} transaksi (${
                                item?.payload?.estimated ? "≈ " : ""
                              }${fmtInt(item?.payload?.count)} struk)`,
                              "Support",
                            ]}
                          />
                          <Bar
                            dataKey="supportPct"
                            fill="#8A5A44"
                            radius={[0, 8, 8, 0]}
                            maxBarSize={24}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="chartCard">
                    <h4 style={{ marginBottom: 4 }}>Distribusi Jumlah Produk per Paket</h4>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 8 }}>
                      Ragam ukuran kombinasi produk yang lolos Support minimal model.
                    </p>
                    <div className="chartBox" style={{ height: 250 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={bundleSizeChartData}
                          margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(92, 64, 51, 0.12)" />
                          <XAxis dataKey="name" tick={{ fill: "#2B211D", fontSize: 12 }} />
                          <YAxis tick={{ fill: "#2B211D", fontSize: 12 }} allowDecimals={false} />
                          <Tooltip
                            formatter={(val: number) => [`${fmtInt(val)} kombinasi`, "Jumlah"]}
                          />
                          <Bar
                            dataKey="jumlah"
                            fill="#E79A2E"
                            radius={[10, 10, 0, 0]}
                            maxBarSize={76}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              )}

              {/* Tabel seluruh kombinasi */}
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
                    <h3>Seluruh Kombinasi Paket ({fmtInt(filteredBundles.length)})</h3>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                      Popularitas paket bukan jaminan keuntungan; tinjau harga pokok dan margin toko
                      sebelum menentukan harga promo.
                    </p>
                  </div>
                  {filteredBundles.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <button
                        type="button"
                        className="btnDownload"
                        onClick={() => void downloadExport("bundles", "csv", bundleExportRows())}
                      >
                        <Download size={16} /> Unduh CSV
                      </button>
                      <button
                        type="button"
                        className="btnSecondary"
                        onClick={() => void downloadExport("bundles", "xlsx", bundleExportRows())}
                      >
                        <Download size={16} /> Unduh Excel
                      </button>
                    </div>
                  )}
                </div>

                <div className="tablePlain">
                  <table className="dataTable">
                    <thead>
                      <tr>
                        <th>Kombinasi Paket</th>
                        <th className="numCell">Jumlah Produk</th>
                        <th className="numCell">Frekuensi Dibeli Bersama</th>
                        <th className="numCell">Jumlah Transaksi</th>
                        <th>Metode</th>
                        <th>Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBundles.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: "center", padding: 26 }}>
                            Belum ada kombinasi produk yang sesuai dengan pencarian saat ini.
                          </td>
                        </tr>
                      ) : (
                        filteredBundles.map((b) => (
                          <tr key={b.items.join("|")}>
                            <td>
                              <strong>{b.items.join(" + ")}</strong>
                            </td>
                            <td className="numCell">{b.size} produk</td>
                            <td className="numCell">{fmtPct2(b.support)}</td>
                            <td className="numCell">
                              {b.count != null
                                ? `${b.count_is_estimated ? "≈ " : ""}${fmtInt(b.count)} ${
                                    b.count_is_estimated ? "(estimasi)" : "(aktual)"
                                  }`
                                : "—"}
                            </td>
                            <td>{b.algorithms.map((a) => algLabel(a)).join(", ")}</td>
                            <td>
                              <button
                                type="button"
                                className="btnGhost"
                                style={{ minHeight: 34, padding: "0 10px", fontSize: "0.82rem" }}
                                onClick={() => setSelectedBundleDetail(b)}
                              >
                                Detail
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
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
