import type { NextConfig } from "next";

const flaskOrigin = (process.env.FLASK_API_ORIGIN || "http://127.0.0.1:5000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${flaskOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
