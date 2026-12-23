/* Indonesian locale (id-ID) formatting helpers per docs/DESIGN.md §13 */

const intFmt = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const dec2Fmt = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dec4Fmt = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const pct1Fmt = new Intl.NumberFormat("id-ID", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct2Fmt = new Intl.NumberFormat("id-ID", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fmtInt(n: number | null | undefined): string {
  return n == null || Number.isNaN(n) ? "—" : intFmt.format(n);
}

export function fmtDec2(n: number | null | undefined): string {
  return n == null || Number.isNaN(n) ? "—" : dec2Fmt.format(n);
}

export function fmtDec4(n: number | null | undefined): string {
  return n == null || Number.isNaN(n) ? "—" : dec4Fmt.format(n);
}

export function fmtPct1(ratio: number | null | undefined): string {
  return ratio == null || Number.isNaN(ratio) ? "—" : pct1Fmt.format(ratio);
}

export function fmtPct2(ratio: number | null | undefined): string {
  return ratio == null || Number.isNaN(ratio) ? "—" : pct2Fmt.format(ratio);
}

export function fmtLift(lift: number | null | undefined): string {
  return lift == null || Number.isNaN(lift) ? "—" : `${dec2Fmt.format(lift)}×`;
}

export function fmtHourDecimal(h: number | null | undefined): string {
  if (h == null || Number.isNaN(h)) return "—";
  const totalMin = Math.round(h * 60) % (24 * 60);
  const hh = Math.floor(totalMin / 60);
  const mm = totalMin % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function fmtDateId(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function fmtDateTime24(raw: string | null | undefined): string {
  if (!raw) return "—";
  const text = raw.trim();
  // Match MM/DD/YYYY H:MM or MM/DD/YYYY HH:MM(:SS)
  const us = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
  if (us) {
    const [, mm, dd, yyyy, hh, min] = us;
    return `${dd.padStart(2, "0")}/${mm.padStart(2, "0")}/${yyyy} ${hh.padStart(2, "0")}:${min}`;
  }
  // Match YYYY-MM-DD[T ]HH:MM
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})/);
  if (iso) {
    const [, yyyy, mm, dd, hh, min] = iso;
    return `${dd}/${mm}/${yyyy} ${hh.padStart(2, "0")}:${min}`;
  }
  return text;
}

export function algLabel(id: string): string {
  const map: Record<string, string> = {
    kmeans: "K-Means",
    agglomerative: "Agglomerative (AH)",
    eclat: "ECLAT",
    fpgrowth: "FP-Growth",
  };
  return map[id] || id;
}

export function algColor(id: string): string {
  const map: Record<string, string> = {
    kmeans: "#E85D8A",
    agglomerative: "#7C6BD9",
    eclat: "#159A8C",
    fpgrowth: "#E79A2E",
  };
  return map[id] || "#E85D8A";
}

export function algGradient(id: string): string {
  const map: Record<string, string> = {
    kmeans: "linear-gradient(135deg, #8F2F58, #E85D8A)",
    agglomerative: "linear-gradient(135deg, #3D348B, #7C6BD9)",
    eclat: "linear-gradient(135deg, #07685E, #159A8C)",
    fpgrowth: "linear-gradient(135deg, #9A5A12, #E79A2E)",
  };
  return map[id] || "linear-gradient(135deg, #8F2F58, #E85D8A)";
}
