import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ClipFair",
    template: "%s · ClipFair",
  },
  description:
    "Faire Clip-Zuteilung für gemeinsame TikTok-Aufnahmesessions.",
};

export const viewport: Viewport = {
  themeColor: "#111416",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body>
        {children}
      </body>
    </html>
  );
}
