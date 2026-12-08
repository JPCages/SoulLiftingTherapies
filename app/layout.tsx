import type { Metadata, Viewport } from "next";
import "./globals.css";
import localFont from "next/font/local";
import { siteUrl, DEFAULT_TITLE, DEFAULT_DESCRIPTION } from "@/lib/seo";

const base = siteUrl();

// Display serif and body sans for the high-end look. The font files are in the
// repo (app/fonts) so the build never has to download them from Google, which
// failed intermittently on Railway and blocked deploys.
const display = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin.woff2", weight: "300 500", style: "normal" },
    { path: "./fonts/cormorant-garamond-italic-latin.woff2", weight: "300 500", style: "italic" },
  ],
  variable: "--font-display", display: "swap",
});
const body = localFont({ src: [{ path: "./fonts/jost-latin.woff2", weight: "300 500", style: "normal" }], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  ...(base ? { metadataBase: base } : {}),
  // Inner pages set their own short title, e.g. "Treatments | Soul Lifting Therapies".
  title: { default: DEFAULT_TITLE, template: "%s | Soul Lifting Therapies" },
  description: DEFAULT_DESCRIPTION,
  // The icon and sharing picture follow what is uploaded in the Desk (Business details → Your branding).
  icons: {
    icon: [{ url: "/api/brand/icon.png", type: "image/png" }],
    apple: "/api/brand/icon.png",
  },
  openGraph: {
    title: "Soul Lifting Therapies",
    description:
      "Massage, facials, advanced skin treatments and Lycon waxing in Horncastle and Woodhall Spa.",
    siteName: "Soul Lifting Therapies",
    locale: "en_GB",
    type: "website",
    images: [{ url: "/api/brand/share.png", alt: "Soul Lifting Therapies" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // No maximumScale: blocking pinch-zoom fails WCAG 1.4.4.
  themeColor: "#006f66",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
