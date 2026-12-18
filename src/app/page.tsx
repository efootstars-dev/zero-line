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

type ModuleItem = {
  number: string;
  title: string;
  summary: string;
};

const TRADING_FOUNDATIONS_FALLBACK: ProductRow = {
  id: "trading-foundations",
  slug: "trading-foundations",
  title: "Trading Foundations",
  subtitle: "Markets, Orders, Charts, Risk, Psychology and Trading Plan",
  description:
    "Beginner self study guide across six modules with practice questions, explained answers, cheat sheets, glossary, and final assessment.",
  price_cents: 2499,
  currency: "USD",
  page_count: 54,
  cover_url: "/trading-foundations-cover.png",
};

const CURRICULUM_MODULES: ModuleItem[] = [
  {
    number: "01",
    title: "Markets and Mechanics",
    summary: "How exchanges, liquidity, spreads, and sessions work together.",
  },
  {
    number: "02",
    title: "Order Types and Execution",
    summary: "Market, limit, stop, and slippage basics before placing entries.",
  },
  {
    number: "03",
    title: "Reading Charts",
    summary: "Structure, trends, timeframes, volume, and common visual traps.",
  },
  {
    number: "04",
    title: "Risk Sizing and Protection",
    summary: "Position sizing, stop placement, and drawdown boundaries.",
  },
  {
    number: "05",
    title: "Trading Psychology",
    summary: "Handling impatience, overtrading, and emotional bias.",
  },
  {
    number: "06",
    title: "Building Your Trading Plan",
    summary: "Rules, checklists, review habits, and final assessment.",
  },
];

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
  const coverSrc = book.cover_url || "/trading-foundations-cover.png";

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
            <a
              href="#catalog"
              className="hidden text-slate-600 transition hover:text-slate-950 sm:inline"
            >
              Catalog
            </a>
            <a
              href="#modules"
              className="hidden text-slate-600 transition hover:text-slate-950 sm:inline"
            >
              Modules
            </a>
            <a
              href="#about"
              className="hidden text-slate-600 transition hover:text-slate-950 md:inline"
            >
              About
            </a>
            <a
              href="#contact"
              className="hidden text-slate-600 transition hover:text-slate-950 sm:inline"
            >
              Contact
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
        <section id="catalog" className="grid items-center gap-12 lg:grid-cols-12">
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
              Beginner self study education covering how markets work, order
              types, reading charts, risk sizing, trading psychology, and
              building a plan, with practice questions and study tools.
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

            {!hasOwnedBook && (
              <p className="text-sm text-slate-500">
                Instant web reader access after checkout. Use the same email at
                Stripe checkout to sign in.
              </p>
            )}
          </div>

          {!hasOwnedBook && (
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
                    Current Catalog · Edition 2026
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {book.page_count
                      ? `${book.page_count} Pages`
                      : "Instant Digital Access"}
                  </span>
                </div>

                <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <img
                    src={coverSrc}
                    alt={`${book.title} cover`}
                    className="h-auto w-full object-cover"
                  />
                </div>

                {book.description && (
                  <p className="mt-5 text-sm leading-relaxed text-slate-600">
                    {book.description}
                  </p>
                )}

                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
                  <div>
                    <span className="block font-mono text-[11px] uppercase tracking-wider text-slate-500">
                      One Time Purchase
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

                <p className="mt-3 text-xs text-slate-500">
                  Unlocks directly in your member reader using your checkout
                  email.
                </p>
              </div>
            </div>
          )}
        </section>

        <section
          id="modules"
          className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm space-y-8"
        >
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
              What Is Inside
            </p>
            <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl">
              Six structured modules from zero to a written plan.
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              Includes practice questions, explained answers, cheat sheets,
              glossary terms, and a final assessment inside your reader.
            </p>
          </div>

          <div className="grid gap-5 border-t border-slate-100 pt-8 sm:grid-cols-2 lg:grid-cols-3">
            {CURRICULUM_MODULES.map((mod) => (
              <div
                key={mod.number}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-5"
              >
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
                  Module {mod.number}
                </p>
                <h3 className="mt-2 text-base font-semibold text-slate-950">
                  {mod.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {mod.summary}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="about"
          className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm space-y-8"
        >
          <div className="max-w-3xl space-y-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
              About ZERO LINE
            </p>
            <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl">
              Structured trading education built for independent learners.
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              ZERO LINE focuses on foundational market mechanics, risk
              discipline, chart literacy, and decision making without hype,
              signals, or shortcuts. Every guide is designed to be read at your
              own pace inside a clean, distraction free workspace.
            </p>
          </div>

          <div className="grid gap-6 border-t border-slate-100 pt-8 sm:grid-cols-3">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
                01. Curriculum First
              </p>
              <h3 className="mt-2 text-base font-semibold text-slate-950">
                Core Concepts Before Execution
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Learn how liquidity, order types, volatility, and position
                sizing fit together before risking capital.
              </p>
            </div>

            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
                02. Instant Online Reader
              </p>
              <h3 className="mt-2 text-base font-semibold text-slate-950">
                Built for Your Member Library
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Purchased editions open directly in your web reader with zoom,
                page controls, and fullscreen mode.
              </p>
            </div>

            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700">
                03. Expandable Catalog
              </p>
              <h3 className="mt-2 text-base font-semibold text-slate-950">
                Designed to Grow With New Guides
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Start with Trading Foundations and access future releases from
                one unified student account.
              </p>
            </div>
          </div>
        </section>

        <section
          id="contact"
          className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm"
        >
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-3 lg:col-span-7">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
                Contact and Support
              </p>
              <h2 className="text-2xl font-bold text-slate-950 sm:text-3xl">
                Questions about {book.title} or your account?
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                Send an email to {supportEmail} for pre purchase questions, or
                sign in to your member library to access your purchased book and
                support tools.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
              <a
                href={`mailto:${supportEmail}?subject=${encodeURIComponent(`${book.title} Inquiry`)}`}
                className="rounded-md bg-slate-900 px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Email Support
              </a>
              <Link
                href={user ? "/dashboard" : "/login"}
                className="rounded-md border border-slate-300 bg-slate-50 px-5 py-3 text-center text-sm font-medium text-slate-800 transition hover:bg-slate-100"
              >
                {user ? "Go to Library" : "Student Sign In"}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <a
        href={`mailto:${supportEmail}?subject=${encodeURIComponent("ZERO LINE Contact")}`}
        aria-label="Contact ZERO LINE by Email"
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        Contact
      </a>

      <footer className="border-t border-slate-200 bg-white py-6 text-center font-mono text-xs text-slate-500">
        ZERO LINE. Educational only, not financial or investment advice.
        Trading involves risk of loss.
      </footer>
    </div>
  );
}
