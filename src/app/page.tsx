import Link from "next/link";
import { createClient, createAdminClient } from "@/lib/supabase/server";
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
  cover_url?: string | null;
};

const TRADING_FOUNDATIONS_FALLBACK: ProductRow = {
  id: "trading-foundations",
  slug: "trading-foundations",
  title: "Trading Foundations",
  subtitle: "Markets, Orders, Charts, Risk, Psychology and Trading Plan",
  description:
    "Beginner self-study guide across six modules with practice questions, explained answers, cheat sheets, glossary, and final assessment.",
  price_cents: 2400,
  currency: "USD",
  page_count: 54,
  cover_url: null,
};

function BookCoverIllustration({
  title,
  subtitle,
  pageCount,
}: {
  title: string;
  subtitle: string | null;
  pageCount: number | null;
}) {
  return (
    <div className="relative mt-5 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-6 text-white shadow-md">
      <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-amber-500/15 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-14 -left-10 h-44 w-44 rounded-full bg-emerald-500/10 blur-2xl" />

      <div className="relative flex items-center justify-between gap-3">
        <img
          src="/logo.png"
          alt="ZERO LINE"
          className="h-6 w-auto brightness-0 invert object-contain"
        />
        <span className="rounded border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-300">
          {pageCount ? `${pageCount} Pages` : "Digital Guide"}
        </span>
      </div>

      <div className="relative mt-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-400">
          Self-Study Edition
        </p>
        <h2 className="mt-1.5 text-2xl font-bold leading-tight tracking-tight text-white">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            {subtitle}
          </p>
        )}
      </div>

      <div className="relative mt-6 rounded-lg border border-white/10 bg-white/5 p-3.5">
        <div className="mb-2 flex items-center justify-between font-mono text-[10px] text-slate-400">
          <span>6 CORE MODULES</span>
          <span className="text-emerald-400">RISK + CHART STRUCTURE</span>
        </div>
        <svg
          viewBox="0 0 320 64"
          className="h-14 w-full"
          role="img"
          aria-label="Illustrative market chart graphic on book cover"
        >
          <line
            x1="0"
            y1="52"
            x2="320"
            y2="52"
            stroke="rgba(148,163,184,0.2)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <line
            x1="0"
            y1="28"
            x2="320"
            y2="28"
            stroke="rgba(148,163,184,0.15)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <polyline
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points="6,50 42,42 74,46 112,30 148,35 186,18 224,23 264,10 314,6"
          />
          <circle cx="112" cy="30" r="3.5" fill="#fbbf24" />
          <circle cx="186" cy="18" r="3.5" fill="#fbbf24" />
          <circle cx="314" cy="6" r="4" fill="#34d399" />
        </svg>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: product } = await supabase
    .from("products")
    .select(
      "id, slug, title, subtitle, description, price_cents, currency, page_count"
    )
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const book: ProductRow = product ?? TRADING_FOUNDATIONS_FALLBACK;

  let hasOwnedBook = false;
  if (user) {
    const adminClient = createAdminClient();
    const userEmail = user.email?.toLowerCase().trim() ?? "";

    const { data: orders } = await adminClient
      .from("orders")
      .select("id, user_id, customer_email, status")
      .eq("product_id", book.id)
      .in("status", ["paid", "completed"]);

    hasOwnedBook = Boolean(
      orders?.some(
        (order) =>
          order.user_id === user.id ||
          (userEmail && order.customer_email?.toLowerCase().trim() === userEmail)
      )
    );
  }

  const checkoutUrl =
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK || "/login";
  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@zerolinetrading.com";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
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
            {!hasOwnedBook && (
              <a
                href="#library"
                className="hidden text-slate-600 transition hover:text-slate-950 sm:inline"
              >
                Library
              </a>
            )}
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
        <section className="grid items-center gap-12 lg:grid-cols-12">
          <div
            className={`space-y-6 ${
              hasOwnedBook ? "lg:col-span-12" : "lg:col-span-7"
            }`}
          >
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
              Financial Market Trading Education
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              Understand financial markets from zero, step by step.
            </h1>

            <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
              Beginner self-study education covering how markets work, order
              types, reading charts, risk sizing, trading psychology, and
              building a plan, with practice questions and tools.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              {hasOwnedBook ? (
                <>
                  <Link
                    href={`/read/${book.id}`}
                    className="rounded-md bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
                  >
                    Read {book.title}
                  </Link>
                  <Link
                    href="/dashboard"
                    className="rounded-md border border-slate-300 bg-white px-6 py-3.5 text-sm font-medium text-slate-800 transition hover:border-slate-400 hover:bg-slate-100"
                  >
                    Open My Library
                  </Link>
                </>
              ) : (
                <>
                  <a
                    href={checkoutUrl}
                    className="rounded-md bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
                  >
                    Buy {book.title} (
                    {formatCurrency(book.price_cents, book.currency)})
                  </a>

                  <Link
                    href={user ? "/dashboard" : "/login"}
                    className="rounded-md border border-slate-300 bg-white px-6 py-3.5 text-sm font-medium text-slate-800 transition hover:border-slate-400 hover:bg-slate-100"
                  >
                    {user ? "Open My Library" : "Already Purchased? Sign In"}
                  </Link>
                </>
              )}
            </div>
          </div>

          {!hasOwnedBook && (
            <div id="library" className="lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
                    Standard Edition · 2026
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {book.page_count
                      ? `${book.page_count} Pages`
                      : "Instant Digital Access"}
                  </span>
                </div>

                {book.cover_url ? (
                  <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    <img
                      src={book.cover_url}
                      alt={`${book.title} cover`}
                      className="h-64 w-full object-cover"
                    />
                  </div>
                ) : (
                  <BookCoverIllustration
                    title={book.title}
                    subtitle={book.subtitle}
                    pageCount={book.page_count}
                  />
                )}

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
          )}
        </section>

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
              02. Member Library and Chat
            </p>
            <h3 className="mt-2 text-base font-semibold text-slate-950">
              Account Access and In-App Chat
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Sign in with your account to use the member chat and open
              purchased guides inside the platform reader.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
              03. Pre-Account Inquiries
            </p>
            <h3 className="mt-2 text-base font-semibold text-slate-950">
              Email Support Before Signing Up
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Don&apos;t have an account yet? Send a question by email before
              getting started.
            </p>
          </div>
        </section>

        <section
          id="ask-instructor"
          className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm"
        >
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-7">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
                Questions and Member Support
              </p>
              <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl">
                Questions about {book.title} or getting started?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                Reach out by email if you don&apos;t have an account yet, or sign
                in to your member area for direct in-app support and reading.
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
                href={user ? "/dashboard" : "/login"}
                className="rounded-md border border-slate-300 bg-slate-50 px-5 py-3 text-center text-sm font-medium text-slate-800 transition hover:bg-slate-100"
              >
                Open Student Library
              </Link>
            </div>
          </div>
        </section>
      </main>

      <a
        href={`mailto:${supportEmail}?subject=${encodeURIComponent(`ZERO LINE Question`)}`}
        aria-label="Ask a Question by Email"
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        Ask a Question
      </a>

      <footer className="border-t border-slate-200 bg-white py-6 text-center font-mono text-xs text-slate-500">
        ZERO LINE. Educational only, not financial or investment advice.
        Trading involves risk of loss.
      </footer>
    </div>
  );
}
