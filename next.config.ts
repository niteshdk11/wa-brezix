import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const engineUrl = process.env.ENGINE_URL || "http://127.0.0.1:4100";
    return [
      {
        source: "/api/wa/:path*",
        destination: `${engineUrl}/api/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${engineUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
