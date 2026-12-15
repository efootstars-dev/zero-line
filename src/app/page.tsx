import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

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

  const stripePaymentLink =
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK || "#";

  return (
    <div className="min-h-screen bg-obsidian text-slate-100 flex flex-col justify-between">
      <header className="border-b border-white/10 bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="font-mono text-sm font-semibold tracking-[0.22em] text-gold uppercase"
          >
            ZERO LINE
          </Link>

          <nav className="flex items-center gap-4 text-sm">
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
                  href={stripePaymentLink}
                  className="rounded-md bg-gold px-4 py-2 font-medium text-obsidian transition hover:bg-goldLight"
                >
                  Get Access
                </a>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-20">
        <div className="max-w-3xl space-y-6">
          <p className="font-mono text-xs uppercase tracking-[0.24em] text-emeraldAccent">
            Market Structure &amp; Execution Discipline
          </p>

          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-6xl">
            {product?.title ?? "ZERO LINE Core Execution Manual"}
          </h1>

          <p className="text-lg leading-relaxed text-slate-300">
            {product?.subtitle ??
              "Precision price action, liquidity mechanics, and risk architecture without noise or retail hype."}
          </p>

          <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
            {product?.description ??
              "Built for traders who treat execution as an engineering problem. Purchase once, sign in with your email, and download your course material directly from your student dashboard."}
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-4">
            <a
              href={stripePaymentLink}
              className="rounded-md bg-gold px-6 py-3 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
            >
              {product
                ? `Enroll Now — ${formatCurrency(product.price_cents, product.currency)}`
                : "Enroll Now"}
            </a>

            <Link
              href="/login"
              className="rounded-md border border-white/15 bg-surfaceElevated px-6 py-3 text-sm font-medium text-slate-200 transition hover:border-gold/50 hover:text-white"
            >
              Student Portal
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 border-t border-white/10 pt-12 sm:grid-cols-3">
          <div className="rounded-lg border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase tracking-wider text-gold">
              01 / Structure
            </p>
            <h2 className="mt-2 text-base font-semibold text-white">
              Session &amp; Liquidity Framing
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Map high-probability reference points and session ranges before the bell.
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase tracking-wider text-gold">
              02 / Risk
            </p>
            <h2 className="mt-2 text-base font-semibold text-white">
              Asymmetric Position Sizing
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Hard invalidation rules and drawdown caps that keep your account intact.
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase tracking-wider text-gold">
              03 / Delivery
            </p>
            <h2 className="mt-2 text-base font-semibold text-white">
              Instant Vault Access
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {product?.page_count
                ? `${product.page_count}-page institutional guide delivered via time-limited signed links.`
                : "Course manuals delivered via time-limited signed links in your dashboard."}
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/10 py-6 text-center font-mono text-xs text-slate-500">
        ZERO LINE — Trading education only. Not financial or investment advice.
      </footer>
    </div>
  );
}
