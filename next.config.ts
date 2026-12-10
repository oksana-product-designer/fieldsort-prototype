import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The idle Next badge sits on the sidebar's support details; errors still show without it.
  devIndicators: false,
  // The portal opens on the machine list.
  async redirects() {
    return [{source: '/', destination: '/machines', permanent: false}];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
