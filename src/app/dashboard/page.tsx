import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserWithProfile, isAdminUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { formatCurrency, formatDateTime } from "@/lib/format";
import BrandLogo from "@/components/BrandLogo";
import SupportChat from "@/components/SupportChat";

export const dynamic = "force-dynamic";

type LibraryProduct = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  price_cents: number;
  currency: string;
  page_count: number | null;
  file_version: string | null;
  cover_url?: string | null;
};

const FALLBACK_CATALOG: LibraryProduct[] = [
  {
    id: "prod_trading_foundations_std",
    slug: "trading-foundations",
    title: "Trading Foundations",
    subtitle:
      "Markets, Orders, Charts, Risk, Psychology and Trading Plan: 6 structured modules, exercises, cheat sheets and notes.",
    price_cents: 2400,
    currency: "USD",
    page_count: 54,
    file_version: "2026",
    cover_url: "/trading-foundations-cover.png",
  },
];

function resolveCoverSrc(product: LibraryProduct): string {
  if (product.cover_url && product.cover_url.startsWith("/")) {
    return product.cover_url;
  }
  return "/trading-foundations-cover.png";
}

export default async function DashboardPage() {
  const { user, profile } = await getCurrentUserWithProfile();

  if (!user) {
    redirect("/login?redirectTo=/dashboard");
  }

  const admin = await isAdminUser();
  const adminClient = createAdminClient();
  const userEmail = user.email?.toLowerCase().trim() ?? "";

  const [
    { data: activeProducts },
    { data: ordersByUser },
    { data: ordersByEmail },
  ] = await Promise.all([
    adminClient
      .from("products")
      .select(
        "id, slug, title, subtitle, price_cents, currency, page_count, file_version"
      )
      .eq("is_active", true)
      .order("created_at", { ascending: true }),
    adminClient
      .from("orders")
      .select(
        "id, product_id, amount_cents, currency, status, paid_at, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    userEmail
      ? adminClient
          .from("orders")
          .select(
            "id, product_id, amount_cents, currency, status, paid_at, created_at"
          )
          .ilike("customer_email", userEmail)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  const mergedOrdersMap = new Map<
    string,
    NonNullable<typeof ordersByUser>[number]
  >();
  for (const order of [...(ordersByUser ?? []), ...(ordersByEmail ?? [])]) {
    mergedOrdersMap.set(order.id, order);
  }
  const safeOrders = Array.from(mergedOrdersMap.values()).sort((a, b) => {
    const dateA = new Date(a.paid_at || a.created_at || 0).getTime();
    const dateB = new Date(b.paid_at || b.created_at || 0).getTime();
    return dateB - dateA;
  });

  const products: LibraryProduct[] =
    activeProducts && activeProducts.length > 0
      ? activeProducts
      : FALLBACK_CATALOG;

  const unlockedProductIds = new Set(
    safeOrders
      .filter((order) => ["paid", "completed"].includes(order.status))
      .map((order) => order.product_id)
  );

  const checkoutUrl =
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK || "/#library";

  return (
    <div className="min-h-screen bg-obsidian text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="inline-flex shrink-0 items-center"
            >
              <BrandLogo />
            </Link>

            <nav className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-obsidian/70 p-1 md:flex">
              <Link
                href="/dashboard"
                className="rounded-lg bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white"
              >
                Library
              </Link>
              <a
                href="#support-chat"
                className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
              >
                Support Chat
              </a>
              <Link
                href="/"
                className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
              >
                Storefront
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden max-w-[200px] truncate font-mono text-xs text-slate-400 sm:inline">
              {profile?.full_name || user.email}
            </span>
            {admin && (
              <Link
                href="/admin"
                className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 font-mono text-xs font-medium text-gold transition hover:bg-gold/20"
              >
                Admin
              </Link>
            )}
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-lg border border-white/15 bg-surfaceElevated px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:text-white"
              >
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-6 py-8">
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-surface p-6 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-obsidian px-3 py-1 font-mono text-[11px] text-gold">
              <span>ZERO LINE APP</span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-300">BOOKSTORE AND READER</span>
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              My Bookshelf
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Unlocked books open straight in the reader. Locked titles go to
              checkout.
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <a
              href="#support-chat"
              className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-xs font-semibold text-gold transition hover:bg-gold/20"
            >
              Open Support Chat
            </a>

            <div className="rounded-xl border border-white/10 bg-obsidian px-4 py-3">
              <div className="font-mono text-[10px] tracking-wider text-slate-400 uppercase">
                Unlocked Titles
              </div>
              <div className="mt-1 font-mono text-base font-semibold text-white">
                {unlockedProductIds.size}{" "}
                <span className="text-xs font-normal text-slate-500">
                  / {products.length}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="grid gap-6 md:grid-cols-2">
            {products.map((product) => {
              const isUnlocked = unlockedProductIds.has(product.id);
              const coverSrc = resolveCoverSrc(product);

              return (
                <article
                  key={product.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-sm transition hover:border-white/25"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-obsidian">
                      <img
                        src={coverSrc}
                        alt={product.title}
                        className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-[1.02]"
                      />
                      <div className="absolute top-3 left-3">
                        <span className="rounded-lg border border-white/15 bg-obsidian/90 px-2.5 py-1 font-mono text-[11px] text-slate-200 backdrop-blur-sm">
                          {product.file_version
                            ? `ED. ${product.file_version}`
                            : "DIGITAL"}
                        </span>
                      </div>
                      <div className="absolute top-3 right-3">
                        <span
                          className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold backdrop-blur-sm ${
                            isUnlocked
                              ? "border border-emeraldAccent/30 bg-emeraldAccent/20 text-emeraldAccent"
                              : "border border-amber-400/30 bg-obsidian/90 text-amber-300"
                          }`}
                        >
                          {isUnlocked ? "UNLOCKED" : "LOCKED"}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 pb-0">
                      <div className="flex items-start justify-between gap-4">
                        <h2 className="text-xl font-semibold tracking-tight text-white">
                          {product.title}
                        </h2>
                        {!isUnlocked && (
                          <span className="shrink-0 rounded-lg border border-gold/30 bg-gold/10 px-2.5 py-1 font-mono text-xs font-semibold text-gold">
                            {formatCurrency(
                              product.price_cents,
                              product.currency
                            )}
                          </span>
                        )}
                      </div>

                      {product.subtitle && (
                        <p className="mt-2 text-sm leading-relaxed text-slate-400">
                          {product.subtitle}
                        </p>
                      )}

                      <div className="mt-4 flex items-center gap-4 font-mono text-xs text-slate-400">
                        {product.page_count && (
                          <span>{product.page_count} pages</span>
                        )}
                        <span>
                          {isUnlocked
                            ? "Available in Reader"
                            : "Purchase required"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 pt-5">
                    <div className="border-t border-white/10 pt-4">
                      {isUnlocked ? (
                        <Link
                          href={`/read/${encodeURIComponent(product.id)}`}
                          className="inline-flex w-full items-center justify-center rounded-xl bg-gold px-4 py-3 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
                        >
                          Read Now
                        </Link>
                      ) : (
                        <a
                          href={checkoutUrl}
                          className="inline-flex w-full items-center justify-center rounded-xl border border-gold/50 bg-gold/10 px-4 py-3 text-sm font-semibold text-gold transition hover:bg-gold hover:text-obsidian"
                        >
                          Unlock Book ({formatCurrency(product.price_cents, product.currency)})
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section
          id="support-chat"
          className="rounded-2xl border border-white/10 bg-surface p-6 space-y-4"
        >
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-gold">
              Member Support
            </p>
            <h2 className="mt-1 text-lg font-semibold text-white">
              Start a Conversation with Support
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Send a message directly from your account to open or continue
              your support thread.
            </p>
          </div>
          <SupportChat userEmail={user.email ?? ""} />
        </section>

        <section className="rounded-2xl border border-white/10 bg-surface p-6">
          <h2 className="text-base font-semibold text-white">Order History</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-obsidian">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 font-mono text-xs text-slate-400 uppercase">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {safeOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-5 py-6 text-center text-slate-400"
                    >
                      No orders linked to {user.email} yet.
                    </td>
                  </tr>
                ) : (
                  safeOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-5 py-3 font-mono text-xs text-slate-300">
                        {formatDateTime(order.paid_at || order.created_at)}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-white">
                        {formatCurrency(order.amount_cents, order.currency)}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-emeraldAccent uppercase">
                        {order.status}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
