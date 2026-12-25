import type { NextConfig } from "next";

const config: NextConfig = {
  allowedDevOrigins: ["172.19.0.1"],
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" }, // nobody can hide our buttons inside their page
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
    // App makers load this script from their own sites.
    { source: "/fairpay.js", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
  ],
};
export default config;
