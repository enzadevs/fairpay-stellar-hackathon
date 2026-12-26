import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { Snowfall } from "@/components/snow";
import "./globals.css";

const hanken = localFont({ src: "./hanken.woff2", weight: "400 900", variable: "--hanken" });

export const metadata: Metadata = {
  title: { default: "FairPay: pay only for the months you use", template: "%s | FairPay" },
  description: "Pay an app only for the months you open it. The rest comes back.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={hanken.variable}>
      <body className="site">
        <Snowfall />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
