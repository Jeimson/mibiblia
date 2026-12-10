import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    "/api/search": ["./data/bible/**/*.json"],
    "/api/books/[slug]": ["./data/bible/**/*.json"],
  },
};

export default nextConfig;
