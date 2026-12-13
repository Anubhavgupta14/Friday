import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Road to Google",
  description: "Adaptive DSA + system design prep with a hint-only AI tutor and partner accountability.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#151214", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
