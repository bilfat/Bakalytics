import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppMotionProvider } from "@/components/MotionPrimitives";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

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
    <html lang="id" className={inter.variable}>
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
