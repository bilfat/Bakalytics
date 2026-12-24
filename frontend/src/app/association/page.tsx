"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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

type TabId = "summary" | "cart" | "batch";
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
  summary?: {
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
const INITIAL_BUNDLE_CARDS = 4;
const INITIAL_RULE_ROWS = 6;

function resolveTab(raw: string | null): TabId {
  if (raw === "cart" || raw === "single") return "cart";
  if (raw === "batch") return "batch";
  return "summary";
}

function relationUiLabel(rel: string): string {
  if (rel === "positive") return "Lebih Sering dari Biasanya";
  if (rel === "neutral") return "Sesuai Kebiasaan Umum";
  if (rel === "negative") return "Lebih Jarang dari Biasanya";
  return rel;
}

function methodDescription(modeKey: "eclat" | "fpgrowth" | "both"): string {
  if (modeKey === "eclat") {
    return "ECLAT mencari kombinasi produk dari daftar transaksi (9.464 transaksi tanpa Adjustment).";
  }
  if (modeKey === "fpgrowth") {
    return "FP-Growth menelusuri kombinasi belanja melalui struktur pohon frekuensi FP-Tree (9.465 transaksi).";
  }
  return "Menjalankan ECLAT dan FP-Growth sekaligus dalam satu tampilan terpadu tanpa duplikasi baris.";
}

function AssociationInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const rawTab = sp.get("tab");
  const tab: TabId = resolveTab(rawTab);

  // Default: Bandingkan Kedua Metode (ECLAT & FP-Growth)
  const [selectedAlgs, setSelectedAlgs] = useState<string[]>(["eclat", "fpgrowth"]);
  const [config, setConfig] = useState<AssocConfigPayload | null>(null);
  const [methodChangedNotice, setMethodChangedNotice] = useState(false);

  // Overview state for Ringkasan Statistik, Grafik, & Kesimpulan (unfiltered totals per active algorithm)
  const [overviewBundles, setOverviewBundles] = useState<BundlesPayload | null>(null);
  const [overviewRules, setOverviewRules] = useState<RulesQueryPayload | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewErr, setOverviewErr] = useState<string | null>(null);
  const overviewSeqRef = useRef(0);

  // Bundling explorer inside Ringkasan Pola Pembelian
  const [bundlesData, setBundlesData] = useState<BundlesPayload | null>(null);
  const [knownBundleSizes, setKnownBundleSizes] = useState<string[]>(["2", "3"]);
  const [bundlesLoading, setBundlesLoading] = useState(false);
  const [bundlesErr, setBundlesErr] = useState<string | null>(null);
  const [bundleSizeFilter, setBundleSizeFilter] = useState<"all" | "2" | "3">("all");
  const [bundleSearch, setBundleSearch] = useState("");
  const [bundleSort, setBundleSort] = useState<"support_desc" | "count_desc" | "size_desc">(
    "support_desc"
  );
  const [showAllBundles, setShowAllBundles] = useState(false);
  const [selectedBundleDetail, setSelectedBundleDetail] = useState<BundleRow | null>(null);
  const bundlesSeqRef = useRef(0);

  // Rules explorer inside Ringkasan Pola Pembelian
  const [rulesData, setRulesData] = useState<RulesQueryPayload | null>(null);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [rulesErr, setRulesErr] = useState<string | null>(null);
  const [patternSearch, setPatternSearch] = useState("");
  const [patternAntecedentFilter, setPatternAntecedentFilter] = useState<string[]>([]);
  const [liftRelation, setLiftRelation] = useState<LiftRelationFilter>("positive");
  const [patternSort, setPatternSort] = useState<"confidence_desc" | "lift_desc" | "support_desc">(
    "confidence_desc"
  );
  const [minSupPct, setMinSupPct] = useState("1");
  const [minConfPct, setMinConfPct] = useState("30");
  const [minLiftInput, setMinLiftInput] = useState("1");
  const [matchMode, setMatchMode] = useState<"subset" | "exact">("subset");
  const [showAllRules, setShowAllRules] = useState(false);
  const [selectedPatternDetail, setSelectedPatternDetail] = useState<GroupedRuleRow | null>(null);
  const rulesSeqRef = useRef(0);

  // Submenu 2: Analisis Keranjang
  const [cartProducts, setCartProducts] = useState<string[]>(["Toast"]);
  const [cartRes, setCartRes] = useState<RecommendPayload | null>(null);
  const [cartErr, setCartErr] = useState<string | null>(null);
  const [cartBusy, setCartBusy] = useState(false);
  const cartSeqRef = useRef(0);

  // Submenu 3: Analisis Banyak Transaksi
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<AssocPreview | null>(null);
  const [batchRes, setBatchRes] = useState<AssocBatchRun | null>(null);
  const [batchErr, setBatchErr] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [expandedBatchTid, setExpandedBatchTid] = useState<string | null>(null);
  const batchSeqRef = useRef(0);

  useEffect(() => {
    apiGet<AssocConfigPayload>("/association/config")
      .then((res) => setConfig(res.data))
      .catch(() => {});
  }, []);

  // Scroll smoothly to target section when arriving via legacy ?tab=bundles or ?tab=patterns
  useEffect(() => {
    if (tab !== "summary") return;
    const targetId =
      rawTab === "bundles" ? "ide-paket" : rawTab === "patterns" ? "pola-pembelian" : null;
    if (!targetId) return;
    const timer = window.setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [tab, rawTab]);

  const methodMode: "eclat" | "fpgrowth" | "both" =
    selectedAlgs.length === 2
      ? "both"
      : selectedAlgs[0] === "fpgrowth"
        ? "fpgrowth"
        : "eclat";

  // Load unfiltered summary metrics + charts whenever active algorithms change
  const loadOverview = useCallback(async () => {
    const seq = ++overviewSeqRef.current;
    setOverviewLoading(true);
    setOverviewErr(null);
    try {
      const [bRes, rRes] = await Promise.all([
        apiPostJson<BundlesPayload>("/association/bundles/query", {
          algorithms: selectedAlgs,
          min_size: 2,
          max_size: 3,
          sort: "support_desc",
          page_size: 100,
        }),
        apiPostJson<RulesQueryPayload>("/association/rules/query", {
          algorithms: selectedAlgs,
          lift_relation: "all",
          min_lift: 0,
          sort: "lift_desc",
          page_size: 100,
        }),
      ]);
      if (seq === overviewSeqRef.current) {
        setOverviewBundles(bRes.data);
        setOverviewRules(rRes.data);
        if (bRes.data.available_sizes && bRes.data.available_sizes.length > 0) {
          setKnownBundleSizes(bRes.data.available_sizes.map(String));
        }
      }
    } catch {
      if (seq === overviewSeqRef.current) {
        setOverviewErr("Ringkasan pola pembelian belum dapat dimuat. Silakan coba kembali.");
      }
    } finally {
      if (seq === overviewSeqRef.current) {
        setOverviewLoading(false);
      }
    }
  }, [selectedAlgs]);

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
        setBundlesErr("Daftar ide paket belum dapat dimuat. Silakan coba kembali.");
      }
    } finally {
      if (seq === bundlesSeqRef.current) {
        setBundlesLoading(false);
      }
    }
  }, [selectedAlgs, bundleSizeFilter, bundleSort]);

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
        setRulesErr("Tabel pola pembelian produk belum dapat dimuat. Silakan coba kembali.");
      }
    } finally {
      if (seq === rulesSeqRef.current) {
        setRulesLoading(false);
      }
    }
  }, [
    selectedAlgs,
    patternAntecedentFilter,
    patternSearch,
    matchMode,
    minSupPct,
    minConfPct,
    minLiftInput,
    liftRelation,
    patternSort,
  ]);

  useEffect(() => {
    if (tab === "summary") {
      void loadOverview();
      void loadBundles();
      void loadRules();
    }
  }, [tab, loadOverview, loadBundles, loadRules]);

  const previewUploadedFile = useCallback(async (f: File, algs: string[]) => {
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
  }, []);

  const selectMethodMode = (mode: "eclat" | "fpgrowth" | "both") => {
    const nextAlgs =
      mode === "both" ? ["eclat", "fpgrowth"] : mode === "eclat" ? ["eclat"] : ["fpgrowth"];
    if (nextAlgs.join(",") === [...selectedAlgs].sort().join(",")) return;
    setSelectedAlgs(nextAlgs);
    cartSeqRef.current += 1;
    setCartBusy(false);
    if (cartRes) {
      setCartRes(null);
      setMethodChangedNotice(true);
    }
    setCartErr(null);
    setSelectedPatternDetail(null);
    setSelectedBundleDetail(null);
    if (file) {
      void previewUploadedFile(file, nextAlgs);
    } else {
      setPreview(null);
      setBatchRes(null);
    }
  };

  const handleBasketChange = (next: string[]) => {
    cartSeqRef.current += 1;
    setCartBusy(false);
    setCartProducts(next);
    setCartRes(null);
    setCartErr(null);
    setMethodChangedNotice(false);
  };

  const runCartAnalysis = async () => {
    if (cartProducts.length === 0) {
      setCartErr("Pilih minimal satu produk untuk memulai analisis.");
      return;
    }
    const seq = ++cartSeqRef.current;
    setCartBusy(true);
    setCartErr(null);
    setMethodChangedNotice(false);
    try {
      const res = await apiPostJson<RecommendPayload>("/association/recommend", {
        algorithms: selectedAlgs,
        products: cartProducts,
        min_support: DEFAULT_CRITERIA.min_support,
        min_confidence: DEFAULT_CRITERIA.min_confidence,
        min_lift: DEFAULT_CRITERIA.min_lift,
        lift_relation: DEFAULT_CRITERIA.lift_relation,
        sort: "confidence_desc",
      });
      if (seq === cartSeqRef.current) {
        setCartRes(res.data);
      }
    } catch {
      if (seq === cartSeqRef.current) {
        setCartErr("Analisis belum dapat dilakukan. Silakan coba kembali.");
      }
    } finally {
      if (seq === cartSeqRef.current) {
        setCartBusy(false);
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

  // Derived Overview Metrics & Charts (3.A, 3.B, 3.E)
  const overviewGroupedRules = useMemo(() => overviewRules?.grouped_items || [], [overviewRules]);
  const positiveOverviewRules = useMemo(
    () =>
      overviewGroupedRules
        .filter((r) => r.lift_relation === "positive")
        .sort((a, b) => b.lift - a.lift || b.confidence - a.confidence),
    [overviewGroupedRules]
  );

  const strongestLiftRule = positiveOverviewRules[0] || null;
  const highestConfidencePositiveRule = useMemo(() => {
    if (positiveOverviewRules.length === 0) return null;
    return [...positiveOverviewRules].sort(
      (a, b) => b.confidence - a.confidence || b.lift - a.lift
    )[0];
  }, [positiveOverviewRules]);

  const topBundleOverall = overviewBundles?.top_bundle || overviewBundles?.items?.[0] || null;

  const positiveLinkedBundles = useMemo(() => {
    const items = overviewBundles?.items || [];
    return items.filter((b) => b.linked_rules?.some((lr) => lr.lift_relation === "positive"));
  }, [overviewBundles]);

  const popularBundlesChartData = useMemo(() => {
    return (overviewBundles?.items || []).slice(0, 10).map((b) => ({
      name: b.items.join(" + "),
      supportRatio: b.support,
      supportPct: Number((b.support * 100).toFixed(2)),
      count: b.count,
      estimated: b.count_is_estimated,
    }));
  }, [overviewBundles]);

  const strongestLiftChartData = useMemo(() => {
    return positiveOverviewRules.slice(0, 10).map((r) => ({
      name: `${r.antecedent.join(" + ")} → ${r.consequent.join(" + ")}`,
      antecedent: r.antecedent.join(" + "),
      consequent: r.consequent.join(" + "),
      liftVal: Number(r.lift.toFixed(2)),
      liftRaw: r.lift,
      confidenceRatio: r.confidence,
      supportRatio: r.support,
    }));
  }, [positiveOverviewRules]);

  // Filtered bundles & rules inside Ringkasan Pola Pembelian
  const filteredBundles = useMemo(() => {
    const rows = bundlesData?.items || [];
    const q = bundleSearch.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((b) => b.items.some((it) => it.toLowerCase().includes(q)));
  }, [bundlesData, bundleSearch]);

  const displayedBundles = showAllBundles
    ? filteredBundles
    : filteredBundles.slice(0, INITIAL_BUNDLE_CARDS);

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

  const displayedRules = showAllRules
    ? filteredGroupedRules
    : filteredGroupedRules.slice(0, INITIAL_RULE_ROWS);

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

  const bundleExportRows = () =>
    filteredBundles.map((b) => ({
      kombinasi_produk: b.items.join(" + "),
      jumlah_produk: b.size,
      support: `${(b.support * 100).toFixed(2)}%`,
      jumlah_transaksi: b.count ?? "",
      keterangan_jumlah_transaksi: b.count_is_estimated
        ? "Estimasi dari Support"
        : "Data historis aktual",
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
      {/* 1. Judul dan deskripsi halaman */}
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

      {/* 2. Pemilihan Metode Analisis */}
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
          <div
            className="algSelectorRow"
            style={{ marginBottom: 0 }}
            role="group"
            aria-label="Metode Analisis"
          >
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

      {/* 3. Tiga Submenu Utama */}
      <div className="tabRow" role="tablist" aria-label="Submenu Rekomendasi Produk">
        {(
          [
            ["summary", "Ringkasan Pola Pembelian"],
            ["cart", "Analisis Keranjang"],
            ["batch", "Analisis Banyak Transaksi"],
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
      {/* SUBMENU 1 (DEFAULT): RINGKASAN POLA PEMBELIAN                         */}
      {/* ===================================================================== */}
      {tab === "summary" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div>
            <h2>Ringkasan Kebiasaan Pembelian Produk</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Pahami kombinasi produk yang paling sering dibeli bersama dan hubungan antarproduk dari
              riwayat transaksi The Bread Basket dalam satu tampilan terpadu.
            </p>
          </div>

          {overviewErr && (
            <div className="alertBox alertError" role="alert">
              <XCircle size={18} /> <span>{overviewErr}</span>
            </div>
          )}

          {overviewLoading && !overviewBundles && <div className="skeleton" style={{ height: 140 }} />}

          {/* 4. Empat Kartu Statistik Ringkasan (3.A) */}
          {(overviewBundles || overviewRules) && (
            <div className="gridKpi">
              <div className="statCard">
                <span className="metricCellLabel">Kombinasi produk ditemukan</span>
                <div className="statValue">{fmtInt(overviewBundles?.total ?? 0)}</div>
                <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                  Paket {fmtInt(overviewBundles?.size_summary?.["2"] ?? 0)} dua produk &amp;{" "}
                  {fmtInt(overviewBundles?.size_summary?.["3"] ?? 0)} tiga produk
                </p>
              </div>

              <div className="statCard">
                <span className="metricCellLabel">Aturan pembelian ditemukan</span>
                <div className="statValue">{fmtInt(overviewRules?.grouped_total ?? 0)}</div>
                <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                  {fmtInt(positiveOverviewRules.length)} lebih sering dari biasanya (Lift &gt; 1)
                </p>
              </div>

              <div className="statCard">
                <span className="metricCellLabel">Kombinasi paling populer</span>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: "1.02rem",
                    color: "var(--espresso-ink)",
                    marginTop: 6,
                  }}
                >
                  {topBundleOverall ? topBundleOverall.items.join(" + ") : "Tidak ada"}
                </div>
                <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                  {topBundleOverall
                    ? `Muncul bersama pada ${fmtPct2(topBundleOverall.support)} transaksi`
                    : "Belum ada kombinasi"}
                </p>
              </div>

              <div className="statCard">
                <span className="metricCellLabel">Hubungan terkuat (Lift positif)</span>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: "1.02rem",
                    color: "var(--espresso-ink)",
                    marginTop: 6,
                  }}
                >
                  {strongestLiftRule
                    ? `${strongestLiftRule.antecedent.join(" + ")} → ${strongestLiftRule.consequent.join(" + ")}`
                    : "Tidak ada"}
                </div>
                <p style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)", marginTop: 6 }}>
                  {strongestLiftRule
                    ? `Lift ${fmtLift(strongestLiftRule.lift)} · ${fmtPct1(strongestLiftRule.confidence)} beli pasangan`
                    : "Tidak ada hubungan Lift positif"}
                </p>
              </div>
            </div>
          )}

          {/* 5. Dua Grafik Pola Pembelian (3.B) */}
          {(popularBundlesChartData.length > 0 || strongestLiftChartData.length > 0) && (
            <div className="gridTwo">
              <div className="chartCard">
                <h3 style={{ marginBottom: 4 }}>Kombinasi Produk Paling Populer</h3>
                <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 10 }}>
                  Maksimal 10 kombinasi teratas berdasarkan persentase transaksi yang memuat
                  produk-produk tersebut secara bersamaan (Support).
                </p>
                <div className="chartBox" style={{ height: 290 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={popularBundlesChartData}
                      layout="vertical"
                      margin={{ top: 6, right: 18, left: 10, bottom: 4 }}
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
                          item?.payload?.name || "Kombinasi",
                        ]}
                      />
                      <Bar dataKey="supportPct" fill="#8A5A44" radius={[0, 8, 8, 0]} maxBarSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="chartCard">
                <h3 style={{ marginBottom: 4 }}>Hubungan Pembelian Produk Terkuat</h3>
                <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)", marginBottom: 10 }}>
                  Diurutkan berdasarkan Lift tertinggi (Lift &gt; 1). Hubungan kuat tidak selalu
                  berarti kombinasi tersebut memiliki jumlah transaksi paling banyak.
                </p>
                {strongestLiftChartData.length === 0 ? (
                  <div className="insetBlock" style={{ marginTop: 20 }}>
                    Belum ada aturan dengan hubungan positif pada metode aktif.
                  </div>
                ) : (
                  <div className="chartBox" style={{ height: 290 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={strongestLiftChartData}
                        layout="vertical"
                        margin={{ top: 6, right: 18, left: 10, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(92, 64, 51, 0.12)" />
                        <XAxis
                          type="number"
                          domain={[0.8, "auto"]}
                          tick={{ fill: "#2B211D", fontSize: 12 }}
                          tickFormatter={(v) => `${String(v).replace(".", ",")}×`}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={150}
                          tick={{ fill: "#2B211D", fontSize: 12 }}
                        />
                        <Tooltip
                          formatter={(_val: number, _n, item) => [
                            `Lift ${fmtLift(item?.payload?.liftRaw)} · ${fmtPct1(
                              item?.payload?.confidenceRatio
                            )} beli pasangan (Support ${fmtPct2(item?.payload?.supportRatio)})`,
                            `${item?.payload?.antecedent} → ${item?.payload?.consequent}`,
                          ]}
                        />
                        <Bar
                          dataKey="liftVal"
                          fill="#159A8C"
                          radius={[0, 8, 8, 0]}
                          maxBarSize={22}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. Ide Paket dan Bundling Unggulan (3.C) */}
          <section
            id="ide-paket"
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
            aria-label="Ide Paket dan Bundling"
          >
            <div>
              <h2>Ide Paket &amp; Bundling Produk</h2>
              <p className="pageLead" style={{ marginTop: 4 }}>
                Inspirasi kombinasi paket produk berdasarkan barang yang sering muncul dalam satu
                struk belanja.
              </p>
            </div>

            <div className="alertBox alertInfo">
              <Info size={19} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: "0.88rem", maxWidth: "70ch" }}>
                <p>
                  Popularitas paket menunjukkan seberapa sering beberapa produk ditemukan dalam satu
                  transaksi. Sementara itu, hubungan pembelian menunjukkan apakah produk tersebut
                  dibeli bersama lebih sering atau lebih jarang dibandingkan kebiasaan pembelian
                  secara umum.
                </p>
                <p style={{ marginTop: 6, fontWeight: 600 }}>
                  Kombinasi yang populer belum tentu memiliki hubungan pembelian yang positif, dan
                  popularitas paket bukan jaminan kenaikan keuntungan.
                </p>
              </div>
            </div>

            {/* Filter Ide Paket */}
            <div className="glassCard">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} role="group" aria-label="Filter ukuran paket">
                  <button
                    type="button"
                    className={`tabPill ${bundleSizeFilter === "all" ? "tabPillActive" : ""}`}
                    onClick={() => setBundleSizeFilter("all")}
                  >
                    Semua Paket
                  </button>
                  {knownBundleSizes.map((sz) => (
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
                    Cari produk dalam ide paket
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
                    Reset Filter Paket
                  </button>
                </div>
              </div>
            </div>

            {bundlesErr && (
              <div className="alertBox alertError" role="alert">
                <XCircle size={18} /> <span>{bundlesErr}</span>
              </div>
            )}

            {bundlesLoading && !bundlesData && <div className="skeleton" style={{ height: 200 }} />}

            {bundlesData && filteredBundles.length === 0 && (
              <div className="glassCard">
                <p style={{ color: "var(--muted-cocoa)" }}>
                  Belum ditemukan kombinasi paket yang sesuai dengan filter dan pencarian saat ini.
                </p>
              </div>
            )}

            {/* Kartu Kombinasi Unggulan (4 teratas default, atau seluruhnya bila dibuka) */}
            {filteredBundles.length > 0 && (
              <div className="gridTwo">
                {displayedBundles.map((b) => (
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
                            <span
                              className="algDot"
                              style={{ background: algColor(a), width: 8, height: 8 }}
                            />
                            {algLabel(a)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <h3>{b.items.join(" + ")}</h3>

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
                      <div style={{ marginTop: 8, fontSize: "0.82rem", color: "var(--prose-roast)" }}>
                        {b.linked_rules.map((lr, idx) => (
                          <div key={idx}>
                            <strong>Aturan terkait:</strong> {lr.direction} · Lift{" "}
                            {fmtLift(lr.lift)} ({lr.ui_label})
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ marginTop: 8, fontSize: "0.82rem", color: "var(--muted-cocoa)" }}>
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
                        Ide promosi yang dapat dipertimbangkan
                      </div>
                      <p style={{ fontSize: "0.84rem", color: "var(--prose-roast)" }}>{b.idea}</p>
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
                  <h3>Detail Kombinasi: {selectedBundleDetail.items.join(" + ")}</h3>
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
                    <h4 style={{ marginBottom: 6 }}>Aturan Asosiasi Terkait</h4>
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
                      Tidak ada aturan asosiasi yang memenuhi batas Confidence/Support untuk
                      kombinasi ini, sehingga nilai Lift tidak tersedia.
                    </p>
                  </div>
                )}
              </div>
            )}

            {filteredBundles.length > INITIAL_BUNDLE_CARDS && (
              <div style={{ display: "flex", justifyContent: "center" }}>
                <button
                  type="button"
                  className="btnSecondary"
                  onClick={() => setShowAllBundles((v) => !v)}
                >
                  {showAllBundles ? (
                    <>
                      <ChevronUp size={16} /> Ringkas ke {INITIAL_BUNDLE_CARDS} Paket Unggulan
                    </>
                  ) : (
                    <>
                      <ChevronDown size={16} /> Lihat Semua Ide Paket ({fmtInt(filteredBundles.length)})
                    </>
                  )}
                </button>
              </div>
            )}
          </section>

          {/* 7. Jelajahi Pola Pembelian Produk (3.D) */}
          <section
            id="pola-pembelian"
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
            aria-label="Jelajahi Pola Pembelian Produk"
          >
            <div>
              <h2>Jelajahi Pola Pembelian Produk</h2>
              <p className="pageLead" style={{ marginTop: 4 }}>
                Telusuri arah hubungan antarproduk yang ditemukan dari riwayat transaksi. Aturan
                identik dari ECLAT dan FP-Growth digabung menjadi satu baris terpadu.
              </p>
            </div>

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
                      "Lift > 1: produk pasangan lebih sering dibeli bersama dibandingkan kebiasaan umumnya",
                    ],
                    [
                      "neutral",
                      "Sesuai Kebiasaan Umum",
                      "Lift = 1: muncul bersama sesuai kebiasaan pembelian masing-masing",
                    ],
                    [
                      "negative",
                      "Lebih Jarang dari Biasanya",
                      "Lift < 1: muncul bersama lebih jarang dibandingkan kebiasaan umumnya",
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
                Menampilkan {fmtInt(rulesSummary.unique_patterns)} pola unik pada filter ini (
                {fmtInt(rulesSummary.positive_count)} lebih sering dari biasanya,{" "}
                {fmtInt(rulesSummary.neutral_or_negative_count)} sesuai kebiasaan/lebih jarang).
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
                    Cari produk (dibeli atau pasangan)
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
                    Urutkan aturan berdasarkan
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
                    <option value="lift_desc">Kekuatan Hubungan (Lift)</option>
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
                    Reset Filter Pola
                  </button>
                </div>
              </div>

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
                      "Pengaturan ini menyaring aturan yang sudah dihasilkan model (batas awal Support 1% dan Confidence 30%), tidak menjalankan mining ulang."}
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
                    <label className="fieldLabel">Saring Produk Awal Spesifik (opsional)</label>
                    <ProductPicker
                      purpose="association"
                      selected={patternAntecedentFilter}
                      onChange={setPatternAntecedentFilter}
                      placeholder="Cari produk awal..."
                      enableEnhancedCatalog
                    />
                  </div>
                </div>
              </details>
            </div>

            {rulesErr && (
              <div className="alertBox alertError" role="alert">
                <XCircle size={18} /> <span>{rulesErr}</span>
              </div>
            )}

            {rulesLoading && !rulesData && <div className="skeleton" style={{ height: 220 }} />}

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
                    <span className="metricCellLabel">Kekuatan Hubungan (Lift)</span>
                    <span className="metricCellVal">{fmtLift(selectedPatternDetail.lift)}</span>
                  </div>
                </div>

                <div style={{ marginTop: 14, display: "grid", gap: 10 }}>
                  <div>
                    <h4 style={{ marginBottom: 4 }}>Penjelasan Sederhana</h4>
                    <p style={{ fontSize: "0.9rem", color: "var(--prose-roast)" }}>
                      {selectedPatternDetail.meaning}
                    </p>
                  </div>
                  <div>
                    <h4 style={{ marginBottom: 4 }}>Detail Teknis Analisis &amp; Perbandingan Metode</h4>
                    <p style={{ fontSize: "0.86rem", color: "var(--prose-roast)" }}>
                      Kategori akademik: <strong>{selectedPatternDetail.lift_relation_label}</strong>.{" "}
                      {selectedPatternDetail.algorithms
                        .map((aid) => {
                          const m = selectedPatternDetail.by_algorithm[aid];
                          return `${algLabel(aid)} (Support ${fmtPct2(
                            m?.support
                          )}, Confidence ${fmtPct1(m?.confidence)}, Lift ${fmtLift(m?.lift)})`;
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

            {rulesData && (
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
                    <h3>
                      Tabel Hubungan Pembelian Produk ({fmtInt(filteredGroupedRules.length)} pola)
                    </h3>
                    <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
                      Menampilkan {fmtInt(displayedRules.length)} dari{" "}
                      {fmtInt(filteredGroupedRules.length)} aturan unik.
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
                        <th>Produk yang dibeli</th>
                        <th>Produk yang cenderung ikut dibeli</th>
                        <th className="numCell">Frekuensi dibeli bersama (Support)</th>
                        <th className="numCell">Persentase pembelian pasangan (Confidence)</th>
                        <th>Kekuatan hubungan (Lift)</th>
                        <th>Sumber algoritma</th>
                        <th>Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedRules.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: "center", padding: 26 }}>
                            Belum ditemukan pola pembelian dengan kategori hubungan dan pengaturan
                            filter saat ini. Tidak ada aturan tambahan yang dibuat secara otomatis.
                          </td>
                        </tr>
                      ) : (
                        displayedRules.map((r) => (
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

                {filteredGroupedRules.length > INITIAL_RULE_ROWS && (
                  <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
                    <button
                      type="button"
                      className="btnSecondary"
                      onClick={() => setShowAllRules((v) => !v)}
                    >
                      {showAllRules ? (
                        <>
                          <ChevronUp size={16} /> Ringkas ke {INITIAL_RULE_ROWS} Pola Unggulan
                        </>
                      ) : (
                        <>
                          <ChevronDown size={16} /> Lihat Semua Pola ({fmtInt(filteredGroupedRules.length)})
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 8. Kesimpulan Pola dan Peluang Bisnis (3.E) */}
          {(overviewBundles || overviewRules) && (
            <section className="glassCard" aria-label="Kesimpulan dan Peluang Bisnis">
              <h2 style={{ marginBottom: 6 }}>Kesimpulan Pola &amp; Peluang Bisnis</h2>
              <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
                Ringkasan dinamis berdasarkan hasil analisis aktual{" "}
                {methodMode === "both" ? "ECLAT & FP-Growth" : algLabel(selectedAlgs[0])}.
              </p>

              <div className="gridTwo">
                <div className="insetBlock">
                  <h3 style={{ fontSize: "0.95rem", marginBottom: 4 }}>Kombinasi Paling Populer</h3>
                  <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                    {topBundleOverall
                      ? `${topBundleOverall.items.join(" + ")} menjadi kombinasi paling sering dibeli bersama (${fmtPct2(
                          topBundleOverall.support
                        )} atau ${topBundleOverall.count_is_estimated ? "perkiraan " : ""}${fmtInt(
                          topBundleOverall.count
                        )} transaksi).`
                      : "Belum tersedia kombinasi produk pada metode aktif."}
                  </p>
                </div>

                <div className="insetBlock">
                  <h3 style={{ fontSize: "0.95rem", marginBottom: 4 }}>Hubungan Produk Terkuat</h3>
                  <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                    {strongestLiftRule
                      ? `${strongestLiftRule.antecedent.join(" + ")} → ${strongestLiftRule.consequent.join(
                          " + "
                        )} memiliki hubungan positif tertinggi (Lift ${fmtLift(
                          strongestLiftRule.lift
                        )}), artinya ${strongestLiftRule.consequent.join(
                          " + "
                        )} paling menonjol kemunculannya pada transaksi berisi ${strongestLiftRule.antecedent.join(
                          " + "
                        )} dibanding rata-rata pembelian umumnya.`
                      : "Belum ada aturan dengan hubungan positif pada metode aktif."}
                  </p>
                </div>

                <div className="insetBlock">
                  <h3 style={{ fontSize: "0.95rem", marginBottom: 4 }}>
                    Produk Berpeluang Sebagai Pelengkap
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                    {highestConfidencePositiveRule
                      ? `${highestConfidencePositiveRule.consequent.join(
                          ", "
                        )} berpeluang ditawarkan sebagai produk pelengkap ketika pelanggan memesan ${highestConfidencePositiveRule.antecedent.join(
                          " + "
                        )} (${fmtPct1(
                          highestConfidencePositiveRule.confidence
                        )} transaksi tersebut juga memuat ${highestConfidencePositiveRule.consequent.join(
                          ", "
                        )}).`
                      : "Belum ada rekomendasi pelengkap dengan hubungan positif."}
                  </p>
                </div>

                <div className="insetBlock">
                  <h3 style={{ fontSize: "0.95rem", marginBottom: 4 }}>
                    Ide Paket Promosi yang Dapat Dipertimbangkan
                  </h3>
                  <p style={{ fontSize: "0.88rem", color: "var(--prose-roast)" }}>
                    {positiveLinkedBundles.length > 0
                      ? `Kombinasi seperti ${positiveLinkedBundles
                          .slice(0, 3)
                          .map((b) => b.items.join(" + "))
                          .join(
                            ", "
                          )} dapat diuji sebagai paket promosi karena memiliki frekuensi kemunculan tinggi sekaligus hubungan pembelian positif. Tetap sesuaikan harga pokok, stok, dan minat pelanggan karena pola historis bukan jaminan kenaikan penjualan.`
                      : topBundleOverall
                        ? `Kombinasi seperti ${topBundleOverall.items.join(
                            " + "
                          )} layak ditinjau dari sisi stok dan kecocokan produk dengan mempertimbangkan hubungan pembeliannya.`
                        : "Belum ada saran paket promosi pada data aktif."}
                  </p>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBMENU 2: ANALISIS KERANJANG (cart / legacy single)                  */}
      {/* ===================================================================== */}
      {tab === "cart" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <h2>Analisis Keranjang Belanja</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Pilih produk yang sedang dibeli pelanggan. Sistem akan mencari produk pelengkap yang
              memiliki hubungan pembelian positif berdasarkan riwayat transaksi.
            </p>
          </div>

          <div className="gridWorkspace">
            <div className="glassCard">
              <h3 style={{ marginBottom: 6 }}>Susun Keranjang Pelanggan</h3>
              <p style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
                Seluruh 93 produk The Bread Basket dapat dipilih. Produk yang sudah ada di keranjang
                tidak akan direkomendasikan kembali.
              </p>

              <ProductPicker
                purpose="association"
                placeholder="Cari nama produk..."
                selected={cartProducts}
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

              {cartErr && (
                <div className="alertBox alertError" role="alert" style={{ marginTop: 14 }}>
                  <XCircle size={18} style={{ flexShrink: 0 }} />
                  <span>{cartErr}</span>
                </div>
              )}

              <button
                type="button"
                className="btnPrimary"
                style={{ marginTop: 16, width: "100%" }}
                disabled={cartBusy}
                onClick={runCartAnalysis}
              >
                <Sparkles size={17} />
                {cartBusy ? "Mencari produk pelengkap…" : "Temukan Produk Pelengkap"}
              </button>
            </div>

            <div>
              {cartBusy && (
                <div className="glassCard">
                  <div className="skeleton" style={{ height: 180 }} />
                </div>
              )}

              {!cartBusy && methodChangedNotice && !cartRes && (
                <div className="alertBox alertInfo" style={{ marginBottom: 14 }}>
                  <Info size={18} style={{ flexShrink: 0 }} />
                  <span>
                    Metode analisis atau isi keranjang telah berubah. Klik{" "}
                    <strong>Temukan Produk Pelengkap</strong> untuk melihat hasil terbaru.
                  </span>
                </div>
              )}

              {!cartBusy && !cartRes && (
                <div className="glassCard">
                  <h3 style={{ marginBottom: 6 }}>Hasil Analisis Keranjang</h3>
                  <p style={{ fontSize: "0.9rem", color: "var(--muted-cocoa)" }}>
                    Pilih satu atau beberapa produk di sebelah kiri, lalu klik{" "}
                    <strong>Temukan Produk Pelengkap</strong> untuk melihat produk rekomendasi,
                    alasannya, metrik pendukung, dan ide penawaran.
                  </p>
                </div>
              )}

              {!cartBusy && cartRes && (
                <ResultReveal>
                  {cartRes.status === "no_match" ? (
                    <div className="glassCard">
                      <div className="alertBox alertInfo">
                        <Info size={20} style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <strong style={{ display: "block", marginBottom: 4 }}>
                            Belum Ada Rekomendasi
                          </strong>
                          <p style={{ fontSize: "0.9rem" }}>
                            {cartRes.reason ||
                              "Belum ditemukan pola pembelian yang dapat digunakan untuk merekomendasikan produk tambahan pada keranjang ini."}
                          </p>
                          {cartRes.reason_code === "CRITERIA_NOT_MET" && (
                            <p style={{ fontSize: "0.84rem", marginTop: 8 }}>
                              Anda tetap dapat melihat hubungan kebiasaan umum maupun lebih jarang
                              pada bagian{" "}
                              <button
                                type="button"
                                className="btnGhost"
                                style={{ padding: "0 6px", minHeight: 28, display: "inline" }}
                                onClick={() => router.push("/association?tab=patterns")}
                              >
                                Jelajahi Pola Pembelian Produk
                              </button>
                              .
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "grid", gap: 16 }}>
                      <div className="alertBox alertSuccess">
                        <CheckCircle2 size={19} style={{ flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <strong>
                            Rekomendasi produk berhasil ditemukan berdasarkan isi keranjang
                            pelanggan.
                          </strong>
                          <p style={{ fontSize: "0.84rem", marginTop: 2 }}>
                            Keranjang: {cartRes.input_products.join(", ")} • Produk yang sudah ada
                            di keranjang tidak direkomendasikan ulang.
                          </p>
                        </div>
                      </div>

                      {cartRes.recommendations.map((rec) => {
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
                                  Produk Pelengkap yang Direkomendasikan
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
                                  {relationUiLabel(rec.lift_relation || "positive")}
                                </span>
                              </div>
                            </div>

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
                                        antecedent:
                                          rec.evidence[0]?.antecedent || cartRes.input_products,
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
                                      <span
                                        style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)" }}
                                      >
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
                                        <span className="metricCellVal">
                                          {fmtPct1(g.confidence)}
                                        </span>
                                      </div>
                                      <div className="metricCell">
                                        <span className="metricCellLabel">Kekuatan Hubungan</span>
                                        <span className="metricCellVal">{fmtLift(g.lift)}</span>
                                      </div>
                                    </div>
                                    {!g.metrics_identical &&
                                      Object.keys(g.by_algorithm).length > 1 && (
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

                            <div style={{ marginTop: 14 }}>
                              <h4 style={{ marginBottom: 4 }}>Alasan Produk Direkomendasikan</h4>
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

                            <div className="insetBlock" style={{ marginTop: 14 }}>
                              <h4 style={{ marginBottom: 4 }}>Ide Penawaran kepada Pelanggan</h4>
                              <p style={{ fontSize: "0.88rem", color: "var(--espresso-ink)" }}>
                                {rec.business_opportunity ||
                                  `Pertimbangkan menawarkan ${rec.product} sebagai pelengkap sesuai ketersediaan stok.`}
                              </p>
                              <p
                                style={{
                                  fontSize: "0.82rem",
                                  color: "var(--muted-cocoa)",
                                  marginTop: 6,
                                }}
                              >
                                Saran bersifat pendukung keputusan dari pola historis, bukan jaminan
                                pelanggan pasti membeli atau kenaikan penjualan.
                              </p>
                            </div>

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
      {/* SUBMENU 3: ANALISIS BANYAK TRANSAKSI (batch)                          */}
      {/* ===================================================================== */}
      {tab === "batch" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div>
            <h2>Analisis Banyak Transaksi</h2>
            <p className="pageLead" style={{ marginTop: 6 }}>
              Unggah catatan transaksi penjualan untuk mengetahui produk tambahan yang dapat
              direkomendasikan pada setiap struk menggunakan aturan yang sudah tersedia.
            </p>
          </div>

          <div className="glassCard">
            <h3 style={{ marginBottom: 8 }}>Alur Analisis Catatan Penjualan</h3>
            <p style={{ fontSize: "0.86rem", color: "var(--prose-roast)", marginBottom: 14 }}>
              1. Unduh template CSV atau Excel → 2. Isi catatan transaksi → 3. Unggah file → 4.
              Periksa pratinjau dan validasi → 5. Pilih metode analisis → 6. Jalankan analisis → 7.
              Periksa hasil dan unduh laporan.
            </p>

            <div className="insetBlock" style={{ marginBottom: 14, fontSize: "0.86rem", maxWidth: "72ch" }}>
              <div style={{ fontWeight: 700, color: "var(--espresso-ink)", marginBottom: 4 }}>
                Ketentuan Format File &amp; Cakupan Katalog
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, textWrap: "pretty" }}>
                <li>
                  Kolom wajib: <code>transaction_id</code> (teks/string termasuk nol di depan seperti{" "}
                  <code>00101</code>) dan <code>products</code> (dipisah tanda koma atau titik
                  koma).
                </li>
                <li>
                  Analisis Rekomendasi Produk menggunakan pola hubungan antarproduk yang telah
                  dipelajari dari 93 produk The Bread Basket. Produk di luar katalog ditandai
                  pada tabel&nbsp;pratinjau.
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
                {file
                  ? `File terpilih: ${file.name} (klik untuk ganti file)`
                  : "Pilih file CSV atau Excel (.xlsx)"}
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
                    Kriteria aktif: lebih sering dari biasanya (Lift &gt; 1), Min. Support{" "}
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
                    {fmtInt(
                      preview.summary.valid_baskets ??
                        (preview.ready ? preview.summary.total_baskets : 0)
                    )}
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
                <div
                  className="alertBox alertError"
                  style={{ flexDirection: "column", marginBottom: 12 }}
                >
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
                <div
                  className="alertBox alertWarning"
                  style={{ flexDirection: "column", marginBottom: 12 }}
                >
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
                        Dihitung berdasarkan aturan hubungan positif aktif tanpa penghitungan ganda
                        lintas metode.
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
                      <span className="metricCellVal">
                        {fmtInt(batchRes.summary.total_baskets)}
                      </span>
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
                                    r.status === "matched"
                                      ? "badge badgeSuccess"
                                      : "badge badgeNeutral"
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
