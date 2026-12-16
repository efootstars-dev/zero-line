import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

type ProductRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  price_cents: number;
  currency: string;
  page_count: number | null;
};

const TRADING_FOUNDATION_FALLBACK: ProductRow = {
  id: "trading-foundation",
  slug: "trading-foundation",
  title: "Trading Foundation",
  subtitle: "Market Structure, Price Action, Risk Management and Execution",
  description:
    "A structured trading manual focused on reading market context, managing risk per trade, and executing with discipline.",
  price_cents: 2400,
  currency: "USD",
  page_count: null,
};

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: product } = await supabase
    .from("products")
    .select("id, slug, title, subtitle, description, price_cents, currency, page_count")
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const book: ProductRow = product ?? TRADING_FOUNDATION_FALLBACK;
  const checkoutUrl = process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK || "/login";
  const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@zerolinetrading.com";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      {/* Clean Light Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center">
            <img
              src="/logo.png"
              alt="ZERO LINE"
              className="h-9 w-auto object-contain"
            />
          </Link>

          <nav className="flex items-center gap-6 text-sm font-medium">
            <a
              href="#library"
              className="hidden text-slate-600 transition hover:text-slate-950 sm:inline"
            >
              Library
            </a>
            <a
              href="#ask-instructor"
              className="hidden text-slate-600 transition hover:text-slate-950 sm:inline"
            >
              Ask a Question
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="rounded-md bg-slate-900 px-4 py-2 text-white transition hover:bg-slate-800"
              >
                My Library
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-slate-700 transition hover:text-slate-950"
                >
                  Student Sign In
                </Link>
                <a
                  href={checkoutUrl}
                  className="rounded-md bg-slate-900 px-4 py-2 text-white transition hover:bg-slate-800"
                >
                  Get the Book
                </a>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 py-16 space-y-20">
        {/* Hero Section */}
        <section className="grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
              Financial Market Trading Education
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Build a solid foundation in financial market trading.
            </h1>

            <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
              Practical trading education centered on market structure, risk
              control, and consistent execution. Purchase the book directly and
              unlock your digital library with your student login.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href={checkoutUrl}
                className="rounded-md bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
              >
                Buy {book.title} ({formatCurrency(book.price_cents, book.currency)})
              </a>

              <Link
                href={user ? "/dashboard" : "/login"}
                className="rounded-md border border-slate-300 bg-white px-6 py-3.5 text-sm font-medium text-slate-800 transition hover:border-slate-400 hover:bg-slate-100"
              >
                {user ? "Open My Library" : "Already Purchased? Sign In"}
              </Link>
            </div>
          </div>

          {/* Book Showcase Card */}
          <div id="library" className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
                  Digital Library Edition
                </span>
                <span className="font-mono text-xs text-slate-500">
                  {book.page_count ? `${book.page_count} Pages` : "Instant Digital Access"}
                </span>
              </div>

              <div className="mt-5 flex h-52 flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-6">
                <img
                  src="/logo.png"
                  alt="ZERO LINE"
                  className="h-7 w-fit object-contain"
                />
                <div>
                  <h2 className="text-2xl font-bold text-slate-950">
                    {book.title}
                  </h2>
                  {book.subtitle && (
                    <p className="mt-1.5 text-sm text-slate-600">
                      {book.subtitle}
                    </p>
                  )}
                </div>
              </div>

              {book.description && (
                <p className="mt-5 text-sm leading-relaxed text-slate-600">
                  {book.description}
                </p>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
                <div>
                  <span className="block font-mono text-[11px] uppercase tracking-wider text-slate-500">
                    One-Time Purchase
                  </span>
                  <span className="text-2xl font-bold text-slate-950">
                    {formatCurrency(book.price_cents, book.currency)}
                  </span>
                </div>

                <a
                  href={checkoutUrl}
                  className="rounded-md bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Buy Now
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* How Access & Support Work */}
        <section className="grid gap-6 border-t border-slate-200 pt-14 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
              01. Direct Checkout
            </p>
            <h3 className="mt-2 text-base font-semibold text-slate-950">
              No Account Required to Buy
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Complete your purchase directly through Stripe using your email
              address.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
              02. Open Library for Buyers
            </p>
            <h3 className="mt-2 text-base font-semibold text-slate-950">
              Access {book.title} Anytime
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Sign in with your purchase email to unlock your personal library
              and read your material.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
              03. Student Q&amp;A
            </p>
            <h3 className="mt-2 text-base font-semibold text-slate-950">
              Direct Support Channel
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Have a question about the material or your purchase? Reach out
              directly anytime.
            </p>
          </div>
        </section>

        {/* Direct Q&A / Contact Section */}
        <section
          id="ask-instructor"
          className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm"
        >
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-7">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
                Student Support &amp; Direct Chat
              </p>
              <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl">
                Questions about {book.title} or trading concepts?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                Send your question directly to get help with the book content,
                checkout, or access to your student library.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
              <a
                href={`mailto:${supportEmail}?subject=${encodeURIComponent(`${book.title} Question`)}`}
                className="rounded-md bg-slate-900 px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Ask a Question
              </a>
              <Link
                href="/login"
                className="rounded-md border border-slate-300 bg-slate-50 px-5 py-3 text-center text-sm font-medium text-slate-800 transition hover:bg-slate-100"
              >
                Open Student Library
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Floating Chat / Question Button */}
      <a
        href={`mailto:${supportEmail}?subject=${encodeURIComponent(`ZERO LINE Student Question`)}`}
        aria-label="Chat with ZERO LINE"
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        Chat / Ask a Question
      </a>

      <footer className="border-t border-slate-200 bg-white py-6 text-center font-mono text-xs text-slate-500">
        ZERO LINE. Trading education only. Financial markets involve risk, and
        nothing on this website constitutes financial or investment advice.
      </footer>
    </div>
  );
}
