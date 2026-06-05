import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't let a lint nit block a demo deploy; type errors still fail the build.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
