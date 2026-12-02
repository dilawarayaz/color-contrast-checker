import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Color Contrast Checker — Is Your Text Readable? Check WCAG Instantly",
  description:
    "Check any text and background color pair against WCAG accessibility standards. Get the exact contrast ratio, AA / AAA verdicts, a live preview — and a one-click fix when your colors fail.",
  keywords: [
    "color contrast checker",
    "wcag contrast checker",
    "accessibility checker",
    "contrast ratio",
    "AA AAA contrast",
    "accessible colors",
  ],
  openGraph: {
    title: "Color Contrast Checker — Is Your Text Readable?",
    description:
      "Paste two colors, get the WCAG contrast ratio, AA/AAA verdicts and a one-click fix. Free, instant, no sign-up.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
