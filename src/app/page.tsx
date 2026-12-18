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
  accent: "teal" | "amber" | "coral";
};

const ACCENT_STYLES: Record<
  ModuleItem["accent"],
  { badge: string; bar: string }
> = {
  teal: {
    badge: "bg-[#00C4B4]/12 text-[#008C82] border-[#00C4B4]/30",
    bar: "bg-[#00C4B4]",
  },
  amber: {
    badge: "bg-[#F5A623]/15 text-[#9A6000] border-[#F5A623]/35",
    bar: "bg-[#F5A623]",
  },
  coral: {
    badge: "bg-[#FF5A4E]/12 text-[#C4342A] border-[#FF5A4E]/30",
    bar: "bg-[#FF5A4E]",
  },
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
    accent: "teal",
  },
  {
    number: "02",
    title: "Order Types and Execution",
    summary: "Market, limit, stop, and slippage basics before placing entries.",
    accent: "amber",
  },
  {
    number: "03",
    title: "Reading Charts",
    summary: "Structure, trends, timeframes, volume, and common visual traps.",
    accent: "coral",
  },
  {
    number: "04",
    title: "Risk Sizing and Protection",
    summary: "Position sizing, stop placement, and drawdown boundaries.",
    accent: "teal",
  },
  {
    number: "05",
    title: "Trading Psychology",
    summary: "Handling impatience, overtrading, and emotional bias.",
    accent: "amber",
  },
  {
    number: "06",
    title: "Building Your Trading Plan",
    summary: "Rules, checklists, review habits, and final assessment.",
    accent: "coral",
  },
];

const INCLUDED_EXTRAS = [
  { value: "6", label: "Core Modules", dot: "bg-[#00C4B4]" },
  { value: "54+", label: "Structured Pages", dot: "bg-[#F5A623]" },
  { value: "Included", label: "Cheat Sheets and Glossary", dot: "bg-[#FF5A4E]" },
  { value: "One Time", label: "Online Reader Access", dot: "bg-[#00C4B4]" },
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
    <div className="min-h-screen bg-[#F7F9FB] text-[#071521] flex flex-col justify-between">
      <header className="sticky top-0 z-30 border-b border-[#DCE4EC] bg-white/95 backdrop-blur-md">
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
              href="#modules"
              className="hidden text-[#536878] transition hover:text-[#071521] sm:inline"
            >
              Modules
            </a>
            <a
              href="#about"
              className="hidden text-[#536878] transition hover:text-[#071521] md:inline"
            >
              About
            </a>
            <a
              href="#contact"
              className="hidden text-[#536878] transition hover:text-[#071521] sm:inline"
            >
              Contact
            </a>

            {user ? (
              <Link
                href="/dashboard"
                className="rounded-lg bg-[#071521] px-4 py-2 text-white shadow-sm transition hover:bg-[#13293D]"
              >
                My Library
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-[#536878] transition hover:text-[#071521]"
                >
                  Sign In
                </Link>
                <a
                  href={checkoutUrl}
                  className="rounded-lg bg-[#F5A623] px-4 py-2 font-semibold text-[#071521] shadow-sm transition hover:bg-[#E29514]"
                >
                  Get the Book
                </a>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="w-full">
        <section className="border-b border-[#DCE4EC] bg-white">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-12 lg:py-24">
            <div
              className={`space-y-7 ${
                hasOwnedBook ? "lg:col-span-12" : "lg:col-span-7"
              }`}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE4EC] bg-[#F7F9FB] px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#071521]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#00C4B4]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF5A4E]" />
                <span className="ml-1">Trading Education · Edition 2026</span>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-[#071521] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
                Understand financial markets from zero, step by step.
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-[#536878] sm:text-lg">
                A clean self study guide covering how markets work, order types,
                reading charts, risk sizing, trading psychology, and building a
                written plan. No signals, no hype, just clear foundations.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                {hasOwnedBook ? (
                  <>
                    <Link
                      href={`/read/${book.id}`}
                      className="rounded-lg bg-[#071521] px-7 py-4 text-sm font-semibold text-white shadow-md transition hover:bg-[#13293D]"
                    >
                      Read {book.title}
                    </Link>
                    <Link
                      href="/dashboard"
                      className="rounded-lg border border-[#CBD5E1] bg-white px-7 py-4 text-sm font-medium text-[#071521] transition hover:bg-[#F7F9FB]"
                    >
                      Open My Library
                    </Link>
                  </>
                ) : (
                  <>
                    <a
                      href={checkoutUrl}
                      className="rounded-lg bg-[#F5A623] px-7 py-4 text-sm font-semibold text-[#071521] shadow-md transition hover:bg-[#E29514]"
                    >
                      Buy {book.title} for{" "}
                      {formatCurrency(book.price_cents, book.currency)}
                    </a>

                    <Link
                      href={user ? "/dashboard" : "/login"}
                      className="rounded-lg border border-[#CBD5E1] bg-white px-7 py-4 text-sm font-medium text-[#071521] transition hover:bg-[#F7F9FB]"
                    >
                      {user ? "Open My Library" : "Already Purchased? Sign In"}
                    </Link>
                  </>
                )}
              </div>

              {!hasOwnedBook && (
                <p className="text-sm text-[#536878]">
                  Instant web reader access after checkout. Use the same email
                  at Stripe checkout to sign in.
                </p>
              )}
            </div>

            {!hasOwnedBook && (
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white shadow-xl shadow-[#071521]/5">
                  <div className="grid grid-cols-3 h-1.5">
                    <div className="bg-[#00C4B4]" />
                    <div className="bg-[#F5A623]" />
                    <div className="bg-[#FF5A4E]" />
                  </div>

                  <div className="p-6">
                    <div className="flex items-center justify-between pb-4">
                      <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#071521]">
                        {book.title}
                      </span>
                      <span className="rounded-full bg-[#F7F9FB] border border-[#DCE4EC] px-3 py-1 font-mono text-xs text-[#536878]">
                        {book.page_count
                          ? `${book.page_count} Pages`
                          : "Digital Reader"}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-[#DCE4EC] bg-[#F7F9FB]">
                      <img
                        src={coverSrc}
                        alt={`${book.title} cover`}
                        className="h-auto w-full object-cover"
                      />
                    </div>

                    {book.description && (
                      <p className="mt-5 text-sm leading-relaxed text-[#536878]">
                        {book.description}
                      </p>
                    )}

                    <div className="mt-6 flex items-center justify-between border-t border-[#E6ECF2] pt-5">
                      <div>
                        <span className="block font-mono text-[11px] uppercase tracking-wider text-[#536878]">
                          One Time Purchase
                        </span>
                        <span className="text-3xl font-bold tracking-tight text-[#071521]">
                          {formatCurrency(book.price_cents, book.currency)}
                        </span>
                      </div>

                      <a
                        href={checkoutUrl}
                        className="rounded-lg bg-[#071521] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#13293D]"
                      >
                        Buy Now
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="border-b border-[#13293D] bg-[#071521] text-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-6 py-10 sm:grid-cols-4">
            {INCLUDED_EXTRAS.map((item) => (
              <div key={item.label} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
                  <p className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {item.value}
                  </p>
                </div>
                <p className="font-mono text-xs uppercase tracking-wider text-[#9FB0BE]">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="modules" className="mx-auto max-w-6xl px-6 py-20 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#536878]">
              Curriculum Overview
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#071521] sm:text-4xl">
              Six modules designed to build your base in order.
            </h2>
            <p className="text-base leading-relaxed text-[#536878]">
              Every chapter connects into the next, ending with practice
              questions, explained answers, cheat sheets, glossary terms, and a
              final assessment.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {CURRICULUM_MODULES.map((mod) => {
              const style = ACCENT_STYLES[mod.accent];
              return (
                <div
                  key={mod.number}
                  className="overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white shadow-sm transition hover:shadow-md"
                >
                  <div className={`h-1.5 w-full ${style.bar}`} />
                  <div className="p-6">
                    <span
                      className={`inline-flex rounded-md border px-2.5 py-1 font-mono text-xs font-semibold ${style.badge}`}
                    >
                      Module {mod.number}
                    </span>
                    <h3 className="mt-4 text-lg font-semibold text-[#071521]">
                      {mod.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#536878]">
                      {mod.summary}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section id="about" className="border-y border-[#DCE4EC] bg-white">
          <div className="mx-auto max-w-6xl px-6 py-20 space-y-12">
            <div className="max-w-3xl space-y-3">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#536878]">
                About ZERO LINE
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-[#071521] sm:text-4xl">
                Built for learners who want clarity instead of noise.
              </h2>
              <p className="text-base leading-relaxed text-[#536878]">
                ZERO LINE focuses on market mechanics, risk discipline, chart
                literacy, and decision making. Every edition opens inside a
                clean online workspace made for focused reading.
              </p>
            </div>

            <div className="grid gap-8 sm:grid-cols-3">
              <div className="space-y-2 border-l-2 border-[#00C4B4] pl-4">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#008C82]">
                  01. Curriculum First
                </p>
                <h3 className="text-lg font-semibold text-[#071521]">
                  Core Concepts Before Execution
                </h3>
                <p className="text-sm leading-relaxed text-[#536878]">
                  Learn how liquidity, order types, volatility, and position
                  sizing fit together before risking capital.
                </p>
              </div>

              <div className="space-y-2 border-l-2 border-[#F5A623] pl-4">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#9A6000]">
                  02. Instant Online Reader
                </p>
                <h3 className="text-lg font-semibold text-[#071521]">
                  Ready on Your Member Library
                </h3>
                <p className="text-sm leading-relaxed text-[#536878]">
                  Purchased editions open directly in your web reader with zoom,
                  page controls, and fullscreen mode.
                </p>
              </div>

              <div className="space-y-2 border-l-2 border-[#FF5A4E] pl-4">
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#C4342A]">
                  03. Expandable Catalog
                </p>
                <h3 className="text-lg font-semibold text-[#071521]">
                  One Account for Future Guides
                </h3>
                <p className="text-sm leading-relaxed text-[#536878]">
                  Start with Trading Foundations and access future releases from
                  the same student account.
                </p>
              </div>
            </div>
          </div>
        </section>

        {!hasOwnedBook && (
          <section className="mx-auto max-w-6xl px-6 py-20">
            <div className="overflow-hidden rounded-3xl bg-[#071521] text-center text-white shadow-xl">
              <div className="grid grid-cols-3 h-1.5">
                <div className="bg-[#00C4B4]" />
                <div className="bg-[#F5A623]" />
                <div className="bg-[#FF5A4E]" />
              </div>

              <div className="px-8 py-14 sm:px-14">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#F5A623]">
                  Start Today
                </p>
                <h2 className="mx-auto mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
                  Build your trading foundation the right way.
                </h2>
                <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                  Get full access to {book.title} for a one time payment of{" "}
                  {formatCurrency(book.price_cents, book.currency)}. Use the same
                  email at Stripe checkout to unlock your reader right away.
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                  <a
                    href={checkoutUrl}
                    className="rounded-lg bg-[#F5A623] px-8 py-4 text-sm font-semibold text-[#071521] shadow-md transition hover:bg-[#E29514]"
                  >
                    Buy {book.title} Now
                  </a>
                  <Link
                    href="/login"
                    className="rounded-lg border border-[#334E68] bg-[#102A43] px-8 py-4 text-sm font-medium text-white transition hover:bg-[#183B5C]"
                  >
                    Student Sign In
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        <section id="contact" className="mx-auto max-w-6xl px-6 pb-20">
          <div className="rounded-2xl border border-[#DCE4EC] bg-white p-8 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="space-y-3 lg:col-span-7">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#536878]">
                  Contact and Support
                </p>
                <h2 className="text-2xl font-bold text-[#071521] sm:text-3xl">
                  Questions about {book.title} or your account?
                </h2>
                <p className="text-sm leading-relaxed text-[#536878] sm:text-base">
                  Send an email to {supportEmail} for pre purchase questions, or
                  sign in to your member library to access your book and support
                  tools.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
                <a
                  href={`mailto:${supportEmail}?subject=${encodeURIComponent(`${book.title} Inquiry`)}`}
                  className="rounded-lg bg-[#071521] px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#13293D]"
                >
                  Email Support
                </a>
                <Link
                  href={user ? "/dashboard" : "/login"}
                  className="rounded-lg border border-[#CBD5E1] bg-[#F7F9FB] px-5 py-3 text-center text-sm font-medium text-[#071521] transition hover:bg-[#E6ECF2]"
                >
                  {user ? "Go to Library" : "Student Sign In"}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <a
        href={`mailto:${supportEmail}?subject=${encodeURIComponent("ZERO LINE Contact")}`}
        aria-label="Contact ZERO LINE by Email"
        className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-2 rounded-full bg-[#071521] px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-[#13293D]"
      >
        <span className="h-2 w-2 rounded-full bg-[#00C4B4]" />
        Contact
      </a>

      <footer className="border-t border-[#DCE4EC] bg-white py-6 text-center font-mono text-xs text-[#536878]">
        ZERO LINE. Educational only, not financial or investment advice.
        Trading involves risk of loss.
      </footer>
    </div>
  );
}
