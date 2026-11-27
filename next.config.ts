import type { NextConfig } from "next";

// Static export: every page becomes an HTML file, so the site runs on free static hosting
// (GitHub Pages now, Cloudflare later). BASE_PATH is set when the site lives in a sub-folder,
// e.g. GitHub Pages project sites: https://<user>.github.io/<repo>/
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};

export default nextConfig;
