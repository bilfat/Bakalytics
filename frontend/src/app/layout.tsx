import type { Metadata } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./globals.css";
import { AppMotionProvider } from "@/components/MotionPrimitives";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Bakalytics — Better Insights, Better Baskets.",
  description:
    "Platform analisis pola transaksi belanja dan rekomendasi produk bakery menggunakan K-Means, Agglomerative Hierarchical, ECLAT, dan FP-Growth.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>
        <AppMotionProvider>
          <Navbar />
          <main className="pageMain">{children}</main>
          <Footer />
        </AppMotionProvider>
      </body>
    </html>
  );
}
