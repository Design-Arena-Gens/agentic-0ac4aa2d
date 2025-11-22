import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Agentic Intraday Desk",
  description:
    "Intraday trading dashboard with live price action, volume analytics, and tactical playbook insights.",
  keywords: [
    "intraday trading",
    "stock market",
    "day trading",
    "market data",
    "real-time chart",
  ],
  metadataBase: new URL("https://agentic-0ac4aa2d.vercel.app"),
  openGraph: {
    title: "Agentic Intraday Desk",
    description:
      "Track live intraday price action, trend momentum, and session structure for your watchlist tickers.",
    url: "https://agentic-0ac4aa2d.vercel.app",
    siteName: "Agentic Intraday Desk",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Agentic Intraday Desk",
    description:
      "Tailored intraday trading surface with live quotes, volume context, and tactical notes.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
