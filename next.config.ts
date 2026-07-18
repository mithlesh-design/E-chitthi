import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the Postgres driver out of the bundle; load it as a Node module.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
