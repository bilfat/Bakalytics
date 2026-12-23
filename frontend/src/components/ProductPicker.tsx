"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, Search, Trash2, X } from "lucide-react";
import { apiGet } from "@/lib/api";

export type RuleStatus = "available" | "criteria_not_met" | "no_rules";

export interface CatalogItem {
  key: string;
  label: string;
  transaction_count?: number;
  transaction_share?: number;
  popular_rank?: number;
  in_frequent_itemsets?: boolean;
  has_rules?: boolean;
  has_any_rules?: boolean;
  multi_antecedent_only?: boolean;
  rule_status?: RuleStatus;
  rule_status_label?: string;
  rule_status_reason?: string | null;
  supported_algorithms?: string[];
}

export interface CatalogCriteria {
  min_support: number;
  min_confidence: number;
  min_lift: number;
  lift_relation: string;
}

interface ProductPickerProps {
  purpose: "clustering" | "association";
  selected: string[];
  onChange: (next: string[]) => void;
  showRuleBadge?: boolean;
  placeholder?: string;
  algorithms?: string[];
  criteria?: CatalogCriteria;
  enableEnhancedCatalog?: boolean;
}

const catalogCache = new Map<string, CatalogItem[]>();

export function ProductPicker({
  purpose,
  selected,
  onChange,
  showRuleBadge = false,
  placeholder = "Cari nama roti atau minuman…",
  algorithms,
  criteria,
  enableEnhancedCatalog = false,
}: ProductPickerProps) {
  const algKey = algorithms && algorithms.length > 0 ? [...algorithms].sort().join(",") : "";
  const critKey = criteria
    ? `${criteria.min_support}|${criteria.min_confidence}|${criteria.min_lift}|${criteria.lift_relation}`
    : "";
  const basketKey = enableEnhancedCatalog
    ? [...selected].map((s) => s.toLowerCase()).sort().join(",")
    : "";
  const cacheKey = `${purpose}::${algKey}::${critKey}::${basketKey}`;

  const cached = catalogCache.get(cacheKey);
  const [items, setItems] = useState<CatalogItem[]>(cached || []);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | RuleStatus>("all");
  const [showAll, setShowAll] = useState(!enableEnhancedCatalog);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const hit = catalogCache.get(cacheKey);
    if (hit) {
      setItems(hit);
      setLoading(false);
      setError(null);
      return;
    }
    const seq = ++seqRef.current;
    let active = true;
    // Keep previous items visible during incremental basket re-checks so catalog doesn't flicker
    if (items.length === 0) setLoading(true);

    const params = new URLSearchParams({
      purpose,
      page_size: "200",
    });
    if (algKey) params.set("algorithms", algKey);
    if (criteria) {
      params.set("min_support", String(criteria.min_support));
      params.set("min_confidence", String(criteria.min_confidence));
      params.set("min_lift", String(criteria.min_lift));
      params.set("lift_relation", criteria.lift_relation);
    }
    if (basketKey) {
      params.set("basket", selected.join(","));
    }

    apiGet<{ items: CatalogItem[]; coverage: string; total: number }>(
      `/catalog?${params.toString()}`
    )
      .then((res) => {
        catalogCache.set(cacheKey, res.data.items);
        if (active && seq === seqRef.current) {
          setItems(res.data.items);
          setError(null);
        }
      })
      .catch((err) => {
        if (active && seq === seqRef.current) {
          setError(err.message || "Gagal memuat daftar produk.");
        }
      })
      .finally(() => {
        if (active && seq === seqRef.current) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  const statusCounts = useMemo(() => {
    const counts: Record<"all" | RuleStatus, number> = {
      all: items.length,
      available: 0,
      criteria_not_met: 0,
      no_rules: 0,
    };
    for (const it of items) {
      const st: RuleStatus =
        it.rule_status || (it.has_rules ? "available" : "no_rules");
      counts[st] += 1;
    }
    return counts;
  }, [items]);

  const popularItems = useMemo(() => {
    return [...items]
      .filter((it) => typeof it.popular_rank === "number")
      .sort((a, b) => (a.popular_rank || 999) - (b.popular_rank || 999))
      .slice(0, 12);
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let base = items;
    if (enableEnhancedCatalog && !showAll && !q && statusFilter === "all") {
      base = popularItems.length > 0 ? popularItems : items.slice(0, 12);
    }
    if (statusFilter !== "all") {
      base = base.filter(
        (it) => (it.rule_status || (it.has_rules ? "available" : "no_rules")) === statusFilter
      );
    }
    if (q) {
      base = base.filter((it) => it.label.toLowerCase().includes(q));
    }
    return base;
  }, [items, popularItems, query, statusFilter, showAll, enableEnhancedCatalog]);

  const selectedSet = useMemo(() => new Set(selected.map((s) => s.toLowerCase())), [selected]);

  const toggle = (label: string) => {
    const low = label.toLowerCase();
    if (selectedSet.has(low)) {
      onChange(selected.filter((s) => s.toLowerCase() !== low));
    } else {
      onChange([...selected, label]);
    }
  };

  const dotColor = (item: CatalogItem): string => {
    const st: RuleStatus = item.rule_status || (item.has_rules ? "available" : "no_rules");
    if (st === "available") return "var(--teal-accent)";
    if (st === "criteria_not_met") return "var(--amber-accent)";
    return "var(--muted-cocoa)";
  };

  return (
    <div>
      {/* Ringkasan Keranjang Belanja */}
      {enableEnhancedCatalog && (
        <div
          className="insetBlock"
          style={{
            marginBottom: 12,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <span style={{ fontSize: "0.86rem", fontWeight: 700, color: "var(--espresso-ink)" }}>
              Keranjang Saat Ini:{" "}
              <span className="tabular">{selected.length} jenis produk dipilih</span>
            </span>
            {selected.length > 0 && (
              <button
                type="button"
                className="btnGhost"
                onClick={() => onChange([])}
                style={{
                  minHeight: 34,
                  padding: "0 10px",
                  fontSize: "0.82rem",
                  color: "var(--berry-wine)",
                }}
              >
                <Trash2 size={14} /> Kosongkan keranjang
              </button>
            )}
          </div>

          {selected.length === 0 ? (
            <p style={{ fontSize: "0.84rem", color: "var(--muted-cocoa)" }}>
              Belum ada produk dipilih. Klik produk di bawah untuk menambahkannya ke keranjang.
            </p>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {selected.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggle(name)}
                  aria-label={`Hapus ${name} dari keranjang`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    borderRadius: "var(--r-pill)",
                    border: "none",
                    background: "var(--berry-deep)",
                    color: "var(--pure-white)",
                    fontWeight: 600,
                    fontSize: "0.84rem",
                    cursor: "pointer",
                  }}
                >
                  {name} <X size={14} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!enableEnhancedCatalog && selected.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {selected.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => toggle(name)}
              aria-label={`Hapus ${name}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "6px 12px",
                borderRadius: "var(--r-pill)",
                border: "none",
                background: "var(--berry-deep)",
                color: "var(--pure-white)",
                fontWeight: 600,
                fontSize: "0.84rem",
                cursor: "pointer",
              }}
            >
              {name} <X size={14} />
            </button>
          ))}
        </div>
      )}

      {/* Search */}
      <div style={{ position: "relative", marginBottom: 10 }}>
        <Search
          size={17}
          style={{
            position: "absolute",
            left: 14,
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--muted-cocoa)",
          }}
        />
        <input
          type="search"
          className="inputControl"
          style={{ paddingLeft: 40 }}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label="Cari produk"
        />
      </div>

      {/* Filter ketersediaan aturan dinamis */}
      {enableEnhancedCatalog && showRuleBadge && !loading && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            marginBottom: 10,
          }}
          role="group"
          aria-label="Filter status aturan produk"
        >
          {(
            [
              ["all", `Semua (${statusCounts.all})`],
              ["available", `Tersedia rekomendasi (${statusCounts.available})`],
              ["criteria_not_met", `Belum memenuhi kriteria (${statusCounts.criteria_not_met})`],
              ["no_rules", `Belum tersedia aturan (${statusCounts.no_rules})`],
            ] as Array<["all" | RuleStatus, string]>
          ).map(([id, text]) => {
            const active = statusFilter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className="tabPill"
                style={{
                  minHeight: 34,
                  padding: "0 11px",
                  fontSize: "0.82rem",
                  background: active ? "var(--blush-tint)" : "var(--pure-white)",
                  borderColor: active ? "var(--ring-rose)" : "var(--hairline-cocoa)",
                  color: "var(--espresso-ink)",
                }}
              >
                {text}
              </button>
            );
          })}
        </div>
      )}

      {enableEnhancedCatalog && !query && statusFilter === "all" && !loading && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 8,
          }}
        >
          <span style={{ fontSize: "0.84rem", fontWeight: 600, color: "var(--prose-roast)" }}>
            {showAll
              ? `Menampilkan seluruh ${items.length} produk katalog`
              : "Produk populer dari riwayat penjualan The Bread Basket"}
          </span>
          <button
            type="button"
            className="btnGhost"
            onClick={() => setShowAll((v) => !v)}
            style={{ minHeight: 34, padding: "0 10px", fontSize: "0.82rem" }}
          >
            {showAll ? (
              <>
                <ChevronUp size={15} /> Ringkas ke Produk Populer
              </>
            ) : (
              <>
                <ChevronDown size={15} /> Lihat Semua Produk ({items.length})
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div className="alertBox alertError" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="skeleton" style={{ height: 130 }} />
      ) : (
        <div
          style={{
            maxHeight: showAll ? 250 : 210,
            overflowY: "auto",
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            padding: 12,
            borderRadius: "var(--r-control)",
            background: "var(--warm-well)",
          }}
        >
          {filtered.length === 0 ? (
            <span style={{ color: "var(--muted-cocoa)", fontSize: "0.86rem" }}>
              Tidak ada produk yang cocok dengan filter atau pencarian saat ini.
            </span>
          ) : (
            filtered.map((item) => {
              const active = selectedSet.has(item.label.toLowerCase());
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggle(item.label)}
                  title={item.rule_status_reason || item.rule_status_label || item.label}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "6px 12px",
                    borderRadius: "var(--r-pill)",
                    border: active ? "1px solid var(--teal-text)" : "1px solid var(--hairline-cocoa)",
                    background: active ? "var(--mint-surface)" : "var(--peach-tint)",
                    color: active ? "var(--teal-text)" : "var(--chip-roast)",
                    fontSize: "0.82rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {active && <Check size={13} />}
                  <span>{item.label}</span>
                  {showRuleBadge && (
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        flexShrink: 0,
                        background: dotColor(item),
                      }}
                    />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}

      {showRuleBadge && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            marginTop: 8,
            fontSize: "0.82rem",
            color: "var(--muted-cocoa)",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--teal-accent)" }} />
            Tersedia rekomendasi
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--amber-accent)" }} />
            Belum memenuhi kriteria
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--muted-cocoa)" }} />
            Belum tersedia aturan
          </span>
        </div>
      )}
    </div>
  );
}
