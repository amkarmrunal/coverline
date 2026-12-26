import React, { Suspense } from "react";
import type { Metadata } from "next";
import {
  Fraunces,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { CoverLineProvider } from "@/components/CoverLineProvider";
import { AppShell } from "@/components/AppShell";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fraunces",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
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
      className={`${fraunces.variable} ${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-mist text-ink font-sans">
        <CoverLineProvider>
          <Suspense
            fallback={
              <div className="min-h-screen bg-mist p-6 text-sm text-ink-muted">
                Loading CoverLine...
              </div>
            }
          >
            <AppShell>{children}</AppShell>
          </Suspense>
        </CoverLineProvider>
      </body>
    </html>
  );
}
