"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Eye, Search, X } from "lucide-react";
import { PageEnter } from "@/components/MotionPrimitives";
import { apiGet } from "@/lib/api";
import { fmtDateTime24, fmtHourDecimal, fmtInt } from "@/lib/format";

interface DatasetInfo {
  source: { name: string; file: string; period_start: string; period_end: string };
  stats: {
    rows: number;
    unique_transactions_all: number;
    unique_transactions_no_adjustment: number;
    unique_items_all: number;
    unique_items_no_adjustment: number;
    adjustment_rows: number;
    duplicate_tx_item_pairs: number;
    null_count: number;
  };
}

interface RowResult {
  view: string;
  items: Array<Record<string, unknown>>;
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

interface TxDetail {
  transaction_id: string;
  date_time: string;
  period_day: string;
  weekday_weekend: string;
  jumlah_item: number;
  unique_items: number;
  jam_transaksi: number;
  item_breakdown: Array<{ item: string; quantity: number }>;
}

const PERIOD_LABEL: Record<string, string> = {
  morning: "Pagi",
  afternoon: "Siang",
  evening: "Sore/Malam",
  night: "Malam",
};

const DAY_LABEL: Record<string, string> = {
  weekday: "Hari kerja",
  weekend: "Akhir pekan",
};

function DatasetInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const view = sp.get("view") === "transactions" ? "transactions" : "items";

  const [info, setInfo] = useState<DatasetInfo | null>(null);
  const [rows, setRows] = useState<RowResult | null>(null);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sort, setSort] = useState("date_asc");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<TxDetail | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query), 220);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    apiGet<DatasetInfo>("/dataset/info").then((r) => setInfo(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      view,
      page: String(page),
      page_size: "20",
      sort,
    });
    if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
    apiGet<RowResult>(`/dataset/rows?${params.toString()}`)
      .then((res) => {
        if (active) setRows(res.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [view, page, sort, debouncedQuery]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetail(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const switchView = (next: "items" | "transactions") => {
    setPage(1);
    router.push(`/dataset?view=${next}`);
  };

  const openDetail = async (tid: string) => {
    const res = await apiGet<TxDetail>(`/dataset/transactions/${encodeURIComponent(tid)}`);
    setDetail(res.data);
  };

  return (
    <PageEnter className="container">
      <div className="pageHeader">
        <h1>Eksplorasi Data Penjualan</h1>
        <p className="pageLead">
          Telusuri catatan penjualan <strong>The Bread Basket</strong> per menu atau per nomor struk.
          Saat mencari nama produk, isi keranjang pada struk tetap tampil lengkap.
        </p>
      </div>

      {info && (
        <>
          <div className="gridKpi" style={{ marginBottom: 20 }}>
            <div className="statCard">
              <div style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)" }}>Total catatan baris</div>
              <div className="statValue">{fmtInt(info.stats.rows)}</div>
            </div>
            <div className="statCard">
              <div style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)" }}>Jumlah struk belanja</div>
              <div className="statValue">{fmtInt(info.stats.unique_transactions_all)}</div>
            </div>
            <div className="statCard">
              <div style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)" }}>Jenis menu asli</div>
              <div className="statValue">{fmtInt(info.stats.unique_items_no_adjustment)}</div>
            </div>
            <div className="statCard">
              <div style={{ fontSize: "0.82rem", color: "var(--muted-cocoa)" }}>Data kosong / koreksi</div>
              <div className="statValue">
                {info.stats.null_count} / {info.stats.adjustment_rows}
              </div>
            </div>
          </div>

          <div className="glassCard" style={{ marginBottom: 22 }}>
            <h2 style={{ marginBottom: 10 }}>Keterangan Data</h2>
            <div className="gridTwo" style={{ gap: 16 }}>
              <div>
                <h3>Isi Kolom</h3>
                <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: "0.88rem" }}>
                  <li><strong>Nomor Struk:</strong> identitas unik setiap pembelian.</li>
                  <li><strong>Menu:</strong> nama roti atau minuman yang dibeli.</li>
                  <li><strong>Tanggal &amp; Jam:</strong> waktu transaksi terjadi.</li>
                  <li><strong>Waktu &amp; Hari:</strong> pagi/siang/sore serta hari kerja atau akhir pekan.</li>
                </ul>
              </div>
              <div>
                <h3>Catatan Pengolahan</h3>
                <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: "0.88rem" }}>
                  <li>Produk yang dibeli lebih dari satu kali dalam satu struk tetap dihitung sesuai jumlahnya.</li>
                  <li>Terdapat 1 catatan koreksi kasir (<em>Adjustment</em>) yang dipisahkan dari daftar menu jual.</li>
                  <li>Tidak ada data kosong pada seluruh catatan penjualan.</li>
                </ul>
              </div>
            </div>
          </div>
        </>
      )}

      <h2 style={{ marginBottom: 12 }}>Daftar Data</h2>
      <div className="tabRow" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={view === "items"}
          className={`tabPill ${view === "items" ? "tabPillActive" : ""}`}
          onClick={() => switchView("items")}
        >
          Per Menu Terjual
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === "transactions"}
          className={`tabPill ${view === "transactions" ? "tabPillActive" : ""}`}
          onClick={() => switchView("transactions")}
        >
          Ringkasan Per Struk
        </button>
      </div>

      <div
        className="glassCard"
        style={{
          marginBottom: 16,
          padding: 16,
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
        }}
      >
        <div style={{ position: "relative", flex: "1 1 240px", minWidth: 0 }}>
          <Search
            size={17}
            style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--muted-cocoa)" }}
          />
          <input
            type="search"
            className="inputControl"
            style={{ paddingLeft: 40 }}
            placeholder="Cari nomor struk atau nama menu (mis. Coffee)…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="inputControl"
          style={{ flex: "1 1 170px", minWidth: 0 }}
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          aria-label="Urutkan data"
        >
          <option value="date_asc">Terlama dulu</option>
          <option value="date_desc">Terbaru dulu</option>
          {view === "transactions" ? (
            <>
              <option value="items_desc">Item terbanyak</option>
              <option value="items_asc">Item tersedikit</option>
            </>
          ) : (
            <>
              <option value="item_asc">Nama menu A–Z</option>
              <option value="item_desc">Nama menu Z–A</option>
            </>
          )}
        </select>
      </div>

      <div className="tableWrap">
        <table className="dataTable">
          <thead>
            {view === "transactions" ? (
              <tr>
                <th>No. Struk</th>
                <th>Waktu</th>
                <th>Sesi</th>
                <th>Hari</th>
                <th className="numCell">Total Item</th>
                <th>Isi Belanja Lengkap</th>
                <th>Detail</th>
              </tr>
            ) : (
              <tr>
                <th>No. Struk</th>
                <th>Menu</th>
                <th>Waktu</th>
                <th>Sesi</th>
                <th>Hari</th>
                <th>Struk</th>
              </tr>
            )}
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: 28 }}>
                  Memuat data…
                </td>
              </tr>
            ) : rows && rows.items.length > 0 ? (
              rows.items.map((r, i) => {
                const tid = String(r.transaction_id);
                const pd = PERIOD_LABEL[String(r.period_day)] || String(r.period_day);
                const dy = DAY_LABEL[String(r.weekday_weekend)] || String(r.weekday_weekend);
                return view === "transactions" ? (
                  <tr key={tid}>
                    <td className="tabular"><strong>{tid}</strong></td>
                    <td className="tabular">{fmtDateTime24(String(r.date_time))}</td>
                    <td>{pd}</td>
                    <td>{dy}</td>
                    <td className="numCell">{String(r.jumlah_item)}</td>
                    <td style={{ maxWidth: 340 }}>{String(r.items_display)}</td>
                    <td>
                      <button type="button" className="btnGhost" onClick={() => void openDetail(tid)}>
                        <Eye size={15} /> Lihat
                      </button>
                    </td>
                  </tr>
                ) : (
                  <tr key={String(r.row_id || i)}>
                    <td className="tabular">{tid}</td>
                    <td>
                      <strong>{String(r.item)}</strong>{" "}
                      {Boolean(r.is_adjustment) && <span className="badge badgeWarning">Koreksi</span>}
                    </td>
                    <td className="tabular">{fmtDateTime24(String(r.date_time))}</td>
                    <td>{pd}</td>
                    <td>{dy}</td>
                    <td>
                      <button type="button" className="btnGhost" onClick={() => void openDetail(tid)}>
                        <Eye size={15} /> Isi Struk
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} style={{ textAlign: "center", padding: 28 }}>
                  Tidak ada data yang cocok dengan pencarian.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {rows && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginTop: 14,
          }}
        >
          <span style={{ fontSize: "0.86rem", color: "var(--muted-cocoa)" }}>
            Halaman {fmtInt(rows.page)} dari {fmtInt(rows.total_pages)} ({fmtInt(rows.total)} catatan)
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btnSecondary"
              disabled={rows.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={16} /> Sebelumnya
            </button>
            <button
              type="button"
              className="btnSecondary"
              disabled={rows.page >= rows.total_pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {detail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail struk ${detail.transaction_id}`}
          onClick={() => setDetail(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(43, 33, 29, 0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 80,
          }}
        >
          <div
            className="glassCard"
            onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 460, background: "#FFFFFF" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h3>Struk #{detail.transaction_id}</h3>
              <button type="button" className="btnGhost" onClick={() => setDetail(null)} aria-label="Tutup jendela">
                <X size={20} />
              </button>
            </div>
            <p style={{ fontSize: "0.88rem", color: "var(--muted-cocoa)", marginBottom: 14 }}>
              {fmtDateTime24(detail.date_time)} (pukul {fmtHourDecimal(detail.jam_transaksi)}) •{" "}
              {PERIOD_LABEL[detail.period_day] || detail.period_day} •{" "}
              {DAY_LABEL[detail.weekday_weekend] || detail.weekday_weekend} • {detail.jumlah_item} item
            </p>
            <div className="tablePlain">
              <table className="dataTable">
                <thead>
                  <tr>
                    <th>Menu</th>
                    <th className="numCell">Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.item_breakdown.map((it) => (
                    <tr key={it.item}>
                      <td>{it.item}</td>
                      <td className="numCell">{it.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </PageEnter>
  );
}

export default function DatasetPage() {
  return (
    <Suspense fallback={<div className="container skeleton" style={{ height: 400 }} />}>
      <DatasetInner />
    </Suspense>
  );
}
