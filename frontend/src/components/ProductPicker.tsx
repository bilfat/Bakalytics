"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { apiGet } from "@/lib/api";

export interface CatalogItem {
  key: string;
  label: string;
  in_frequent_itemsets?: boolean;
  has_rules?: boolean;
  supported_algorithms?: string[];
}

interface ProductPickerProps {
  purpose: "clustering" | "association";
  selected: string[];
  onChange: (next: string[]) => void;
  showRuleBadge?: boolean;
  placeholder?: string;
}

const catalogCache = new Map<string, CatalogItem[]>();

export function ProductPicker({
  purpose,
  selected,
  onChange,
  showRuleBadge = false,
  placeholder = "Cari nama roti atau minuman…",
}: ProductPickerProps) {
  const cached = catalogCache.get(purpose);
  const [items, setItems] = useState<CatalogItem[]>(cached || []);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hit = catalogCache.get(purpose);
    if (hit) {
      setItems(hit);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    apiGet<{ items: CatalogItem[]; coverage: string; total: number }>(
      `/catalog?purpose=${purpose}&page_size=200`
    )
      .then((res) => {
        catalogCache.set(purpose, res.data.items);
        if (active) {
          setItems(res.data.items);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || "Gagal memuat daftar produk.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [purpose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => it.label.toLowerCase().includes(q));
  }, [items, query]);

  const selectedSet = useMemo(() => new Set(selected.map((s) => s.toLowerCase())), [selected]);

  const toggle = (label: string) => {
    const low = label.toLowerCase();
    if (selectedSet.has(low)) {
      onChange(selected.filter((s) => s.toLowerCase() !== low));
    } else {
      onChange([...selected, label]);
    }
  };

  return (
    <div>
      {selected.length > 0 && (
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
            maxHeight: 210,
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
            <span style={{ color: "var(--muted-cocoa)", fontSize: "0.875rem" }}>
              Tidak ada produk yang cocok dengan &ldquo;{query}&rdquo;.
            </span>
          ) : (
            filtered.map((item) => {
              const active = selectedSet.has(item.label.toLowerCase());
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggle(item.label)}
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
                      title={
                        item.has_rules
                          ? "Memiliki saran pasangan populer"
                          : "Produk tersedia (belum punya saran pasangan kuat)"
                      }
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        background: item.has_rules ? "var(--teal-accent)" : "var(--muted-cocoa)",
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
            gap: 14,
            marginTop: 8,
            fontSize: "0.8rem",
            color: "var(--muted-cocoa)",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--teal-accent)" }} />
            Punya saran pasangan
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--muted-cocoa)" }} />
            Belum punya saran pasangan kuat
          </span>
        </div>
      )}
    </div>
  );
}
