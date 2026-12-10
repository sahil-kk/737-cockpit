import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.114.163.187"],
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
