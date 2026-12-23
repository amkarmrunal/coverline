import React, { Suspense } from "react";
import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";
import { CoverLineProvider } from "@/components/CoverLineProvider";
import { AppShell } from "@/components/AppShell";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-bricolage",
});

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
});

export const metadata: Metadata = {
  title: "CoverLine — Smart Roster Management",
  description:
    "Keep every D2C brand covered across CS, ACC, Retention, and NDR without silent gaps.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${atkinson.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-mist text-ink font-sans">
        <CoverLineProvider>
          <Suspense fallback={<div className="min-h-screen bg-mist p-6 text-sm text-ink-muted">Loading CoverLine...</div>}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </CoverLineProvider>
      </body>
    </html>
  );
}
