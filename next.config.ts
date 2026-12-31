import type { NextConfig } from "next";

// When the public address is a www host, send the bare domain to it with a
// permanent redirect, so search engines see one copy of each page, not two.
// Derived from NEXT_PUBLIC_SITE_URL, so no client domain is written here.
function bareToWww() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return [];
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!url.hostname.startsWith("www.")) return [];
    return [{
      source: "/:path*",
      has: [{ type: "host" as const, value: url.hostname.slice(4) }],
      destination: `${url.origin}/:path*`,
      permanent: true,
    }];
  } catch {
    return [];
  }
}

// The Railway address the service also answers on. Only production's is
// redirected: preview and sandbox addresses must keep serving their own copy.
function railwayToSite() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const railway = process.env.RAILWAY_PUBLIC_DOMAIN?.trim();
  if (!raw || !railway || process.env.RAILWAY_ENVIRONMENT_NAME !== "production") return [];
  try {
    const site = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = railway.replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
    if (!host.endsWith(".up.railway.app") || site.hostname.endsWith(".up.railway.app")) return [];
    return [{ source: "/:path*", has: [{ type: "host" as const, value: host }], destination: `${site.origin}/:path*`, permanent: true }];
  } catch {
    return [];
  }
}

// A cautious Content-Security-Policy: it blocks the page being framed, plugins
// and a changed base address, without limiting the scripts, styles and images
// the site and its editor use.
const csp = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'";

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [...bareToWww(), ...railwayToSite()];
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
