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
  subtitle: "Markets, Orders, Charts, Risk, Psychology & Trading Plan",
  description:
    "Beginner self-study guide across six modules with practice questions, explained answers, cheat sheets, glossary, and final assessment.",
  price_cents: 2400,
  currency: "USD",
  page_count: 54,
  cover_url: null,
};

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
              Understand financial markets from zero, step by step.
            </h1>

            <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
              Beginner self-study education covering how markets work, order
              types, reading charts, risk sizing, trading psychology, and
              building a plan—with practice questions and tools.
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

          {/* Book Showcase Card */}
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
                <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  <img
                    src={book.cover_url}
                    alt={`${book.title} cover`}
                    className="h-64 w-full object-cover"
                  />
                </div>
              ) : (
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
              )}

              {book.description && (
                <p className="mt-5 text-sm leading-relaxed text-slate-600">
                  {book.description}
                </p>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
                {hasOwnedBook ? (
                  <>
                    <div>
                      <span className="block font-mono text-[11px] uppercase tracking-wider text-emerald-700">
                        Purchased
                      </span>
                      <span className="text-sm font-semibold text-slate-950">
                        In Your Library
                      </span>
                    </div>

                    <Link
                      href={`/read/${book.id}`}
                      className="rounded-md bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                    >
                      Open Reader
                    </Link>
                  </>
                ) : (
                  <>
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
                  </>
                )}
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
              02. Member Library &amp; Chat
            </p>
            <h3 className="mt-2 text-base font-semibold text-slate-950">
              Account Access &amp; In-App Chat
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

        {/* Direct Q&A / Contact Section */}
        <section
          id="ask-instructor"
          className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm"
        >
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-7">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
                Questions &amp; Member Support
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

      {/* Floating Email Question Button for Visitors */}
      <a
        href={`mailto:${supportEmail}?subject=${encodeURIComponent(`ZERO LINE Question`)}`}
        aria-label="Ask a Question by Email"
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        Ask a Question
      </a>

      <footer className="border-t border-slate-200 bg-white py-6 text-center font-mono text-xs text-slate-500">
        ZERO LINE. Educational only—not financial or investment advice.
        Trading involves risk of loss.
      </footer>
    </div>
  );
}
