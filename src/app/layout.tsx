import type { Metadata } from "next";
import Link from "next/link";
import { Inter, JetBrains_Mono } from "next/font/google";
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
    default: "ZERO LINE | Institutional Trading Execution & Market Structure",
    template: "%s | ZERO LINE",
  },
  description:
    "Structured trading education, execution discipline, and market structure manuals built for serious market participants.",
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
      <body className="flex min-h-screen flex-col bg-obsidian font-sans text-slate-100 antialiased">
        <div className="flex-1">{children}</div>

        <footer className="border-t border-white/10 bg-surface/90">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Link
                href="/"
                className="font-mono text-sm font-semibold tracking-[0.22em] text-gold uppercase"
              >
                ZERO LINE
              </Link>
              <p className="mt-1.5 text-xs text-slate-400">
                Structured trading education, reader &amp; digital library.
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-5 text-xs text-slate-400">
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
              © {new Date().getFullYear()} ZERO LINE. All rights reserved.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
