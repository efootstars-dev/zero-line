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
    <div className="min-h-screen bg-obsidian text-slate-100 flex flex-col justify-between">
      {/* Header with high-contrast logo badge */}
      <header className="sticky top-0 z-20 border-b border-white/10 bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="inline-flex items-center rounded-md bg-white px-3 py-1.5 shadow-sm"
          >
            <img
              src="/logo.png"
              alt="ZERO LINE"
              className="h-8 w-auto object-contain"
            />
          </Link>

          <nav className="flex items-center gap-6 text-sm">
            <a
              href="#book"
              className="hidden text-slate-300 transition hover:text-white sm:inline"
            >
              Book
            </a>
            <a
              href="#contact"
              className="hidden text-slate-300 transition hover:text-white sm:inline"
            >
              Contact
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="rounded-md bg-gold px-4 py-2 font-medium text-obsidian transition hover:bg-goldLight"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-slate-300 transition hover:text-white"
                >
                  Sign In
                </Link>
                <a
                  href={checkoutUrl}
                  className="rounded-md bg-gold px-4 py-2 font-medium text-obsidian transition hover:bg-goldLight"
                >
                  Get the Book
                </a>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 py-16 space-y-20">
        {/* Landing Hero */}
        <section className="grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <p className="font-mono text-xs uppercase tracking-[0.24em] text-emeraldAccent">
              Financial Market Trading Education
            </p>

            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Build a solid foundation in financial market trading.
            </h1>

            <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
              Practical trading education centered on market structure, risk
              control, and consistent execution. Purchase the book and access your
              study material directly inside your student account.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href={checkoutUrl}
                className="rounded-md bg-gold px-6 py-3 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
              >
                Buy {book.title} ({formatCurrency(book.price_cents, book.currency)})
              </a>

              <Link
                href={user ? "/dashboard" : "/login"}
                className="rounded-md border border-white/15 bg-surfaceElevated px-6 py-3 text-sm font-medium text-slate-200 transition hover:border-gold/50 hover:text-white"
              >
                {user ? "Open Student Dashboard" : "Student Login"}
              </Link>
            </div>
          </div>

          {/* Single Product Showcase Card */}
          <div id="book" className="lg:col-span-5">
            <div className="rounded-xl border border-gold/30 bg-surface p-6 shadow-lg">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <span className="font-mono text-xs uppercase tracking-wider text-gold">
                  Official Book
                </span>
                {book.page_count ? (
                  <span className="font-mono text-xs text-slate-400">
                    {book.page_count} Pages
                  </span>
                ) : (
                  <span className="font-mono text-xs text-slate-400">
                    Digital Edition
                  </span>
                )}
              </div>

              <div className="mt-5 flex h-52 flex-col justify-between rounded-lg border border-white/10 bg-surfaceElevated p-6">
                <div className="inline-flex w-fit items-center rounded bg-white px-2.5 py-1">
                  <img
                    src="/logo.png"
                    alt="ZERO LINE"
                    className="h-6 w-auto object-contain"
                  />
                </div>
                <div>
                  <h2 className="text-2xl font-semibold text-white">
                    {book.title}
                  </h2>
                  {book.subtitle && (
                    <p className="mt-1.5 text-sm text-slate-300">
                      {book.subtitle}
                    </p>
                  )}
                </div>
              </div>

              {book.description && (
                <p className="mt-5 text-sm leading-relaxed text-slate-400">
                  {book.description}
                </p>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5">
                <div>
                  <span className="block font-mono text-[11px] uppercase tracking-wider text-slate-400">
                    Price
                  </span>
                  <span className="text-2xl font-semibold text-white">
                    {formatCurrency(book.price_cents, book.currency)}
                  </span>
                </div>

                <a
                  href={checkoutUrl}
                  className="rounded-md bg-gold px-5 py-3 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
                >
                  Checkout
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="grid gap-6 border-t border-white/10 pt-14 sm:grid-cols-3">
          <div className="rounded-lg border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase tracking-wider text-gold">
              01. Curriculum
            </p>
            <h3 className="mt-2 text-base font-semibold text-white">
              {book.title}
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              Clear concepts covering market context, trade planning, and risk
              discipline.
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase tracking-wider text-gold">
              02. Checkout
            </p>
            <h3 className="mt-2 text-base font-semibold text-white">
              Secure Payment
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              Complete your purchase through Stripe and link access to your
              student account.
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase tracking-wider text-gold">
              03. Access
            </p>
            <h3 className="mt-2 text-base font-semibold text-white">
              Student Dashboard
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              Sign in anytime to check your purchase status and read your book.
            </p>
          </div>
        </section>

        {/* Direct Contact and Buyer Support */}
        <section
          id="contact"
          className="rounded-xl border border-white/10 bg-surface p-8 sm:p-10"
        >
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-7">
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-gold">
                Direct Contact &amp; Support
              </p>
              <h2 className="text-2xl font-semibold text-white sm:text-3xl">
                Have questions before buying or need help with access?
              </h2>
              <p className="text-sm leading-relaxed text-slate-400 sm:text-base">
                Send a message directly regarding{" "}
                <strong className="text-slate-200">{book.title}</strong>,
                payment details, or student login support.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
              <a
                href={`mailto:${supportEmail}?subject=${encodeURIComponent(`${book.title} Inquiry`)}`}
                className="rounded-md bg-gold px-5 py-3 text-center text-sm font-semibold text-obsidian transition hover:bg-goldLight"
              >
                Send an Email
              </a>
              <Link
                href="/login"
                className="rounded-md border border-white/15 bg-surfaceElevated px-5 py-3 text-center text-sm font-medium text-slate-200 transition hover:border-gold/50 hover:text-white"
              >
                Student Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-6 text-center font-mono text-xs text-slate-500">
        ZERO LINE. Trading education only. Financial markets involve risk, and
        nothing on this website constitutes financial or investment advice.
      </footer>
    </div>
  );
}
