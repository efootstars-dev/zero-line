import type { Metadata } from "next";
import Link from "next/link";
import { Inter, JetBrains_Mono } from "next/font/google";
import BrandLogo from "@/components/BrandLogo";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ZERO LINE | Digital Bookstore & Reader",
    template: "%s | ZERO LINE",
  },
  description:
    "Digital bookstore and reading workspace for structured trading education, market structure, and execution manuals.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="flex min-h-screen flex-col bg-obsidian font-sans text-slate-100 antialiased selection:bg-gold/30 selection:text-white">
        <div className="flex-1">{children}</div>

        <footer className="border-t border-white/10 bg-surface">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <Link href="/" className="inline-flex items-center">
                <BrandLogo />
              </Link>
              <p className="text-xs text-slate-400">
                Digital bookstore &amp; web reader built for focused study.
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-400">
              <Link href="/" className="transition hover:text-white">
                Storefront
              </Link>
              <Link href="/dashboard" className="transition hover:text-white">
                Library
              </Link>
              <Link href="/login" className="transition hover:text-white">
                Account
              </Link>
            </nav>

            <p className="font-mono text-[11px] text-slate-500">
              © {new Date().getFullYear()} ZERO LINE
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
