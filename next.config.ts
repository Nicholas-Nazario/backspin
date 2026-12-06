import type { NextConfig } from "next";
const config: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  output: "standalone",
  outputFileTracingExcludes: {
    "/api/**": [
      "./data/discogs-masters.sqlite",
      "./data/musicbrainz.sqlite",
      "./data/genre-prevalence.json",
    ],
  },
  logging: {
    incomingRequests: { ignore: [/\/api\/(?:auth|spotify)\/callback/] },
  },
  serverExternalPackages: ["better-sqlite3"],
  async redirects() {
    return [
      {
        source: "/settings",
        destination: "/?settings=preferences",
        permanent: false,
      },
      {
        source: "/settings/accounts",
        destination: "/?settings=accounts",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default config;
