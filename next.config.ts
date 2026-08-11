import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@goodagent/widget"],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
