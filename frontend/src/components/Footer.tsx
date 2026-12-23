import Link from "next/link";

export function Footer() {
  return (
    <footer
      style={{
        borderTop: "1px solid rgba(92, 64, 51, 0.12)",
        padding: "28px 0 36px",
        color: "var(--muted-cocoa)",
        fontSize: "0.85rem",
      }}
    >
      <div
        className="container"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}
      >
        <div>
          <strong style={{ color: "var(--espresso-ink)" }}>Bakalytics</strong> — Better Insights,
          Better Baskets. Studi kasus <em>The Bread Basket</em>.
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
          <Link href="/">Halaman Awal</Link>
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/dataset">Dataset</Link>
          <Link href="/clustering">Pola Belanja</Link>
          <Link href="/association">Rekomendasi</Link>
          <Link href="/model-analytics">Model Analytics</Link>
        </div>
      </div>
    </footer>
  );
}
