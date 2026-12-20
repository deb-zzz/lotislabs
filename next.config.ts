import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "127.0.0.1",
    "localhost",
    "0.0.0.0",
    "*.cursor.sh",
    "*.cursor.com",
  ],
  outputFileTracingIncludes: {
    "/api/download": ["./private/downloads/**/*"],
  },
};

export default nextConfig;
