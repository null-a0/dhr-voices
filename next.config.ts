import type { NextConfig } from "next";

// A static site (Firebase Hosting, free plan): every page is built to out/<path>/index.html,
// so the host serves each address as a plain folder.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
};

export default nextConfig;
