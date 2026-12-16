 import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserWithProfile, isAdminUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { formatCurrency, formatDateTime } from "@/lib/format";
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
    id: "trading-foundations",
    slug: "trading-foundations",
    title: "Trading Foundations",
    subtitle:
      "Markets, Orders, Charts, Risk, Psychology & Trading Plan — 6 structured modules, exercises, cheat sheets & notes.",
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

  const ordersFilter = userEmail
    ? `user_id.eq.${user.id},customer_email.ilike.${userEmail}`
    : `user_id.eq.${user.id}`;

  const [{ data: activeProducts }, { data: userOrders }] = await Promise.all([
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
      .or(ordersFilter)
      .order("created_at", { ascending: false }),
  ]);

  const products: LibraryProduct[] =
    activeProducts && activeProducts.length > 0
      ? activeProducts
      : FALLBACK_CATALOG;

  const safeOrders = userOrders ?? [];
  const unlockedProductIds = new Set(
    safeOrders
      .filter((order) => ["paid", "completed"].includes(order.status))
      .map((order) => order.product_id)
  );

  const checkoutUrl =
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK || "/#library";

  return (
    <div className="min-h-screen bg-obsidian text-slate-100">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="font-mono text-sm font-semibold tracking-[0.22em] text-gold uppercase"
            >
              ZERO LINE
            </Link>
            <span className="hidden h-4 w-px bg-white/15 sm:inline-block" />
            <span className="truncate font-mono text-xs text-slate-400">
              {profile?.full_name || user.email}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {admin && (
              <Link
                href="/admin"
                className="rounded-lg border border-gold/40 bg-gold/10 px-3.5 py-2 font-mono text-xs font-medium text-gold transition hover:bg-gold/20"
              >
                Admin Console
              </Link>
            )}
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-lg border border-white/15 bg-surfaceElevated px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-white/30 hover:text-white"
              >
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-6 py-10">
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-emeraldAccent">
                ZERO LINE Bookstore &amp; Reader
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
                Your Library
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Purchased titles open directly in the reader; locked titles go
                straight to checkout.
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-surface px-3.5 py-1.5 font-mono text-xs text-slate-300">
              {unlockedProductIds.size} of {products.length} unlocked
            </span>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {products.map((product) => {
              const isUnlocked = unlockedProductIds.has(product.id);
              const coverSrc = resolveCoverSrc(product);

              return (
                <article
                  key={product.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-lg transition hover:border-white/20"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-white/10 bg-obsidian">
                      <img
                        src={coverSrc}
                        alt={product.title}
                        className="h-full w-full object-cover object-center transition duration-300 hover:scale-[1.02]"
                      />
                      <div className="absolute top-3 left-3">
                        <span className="rounded-md bg-obsidian/85 px-2.5 py-1 font-mono text-xs text-gold backdrop-blur-sm">
                          {product.file_version
                            ? `EDITION ${product.file_version}`
                            : "DIGITAL EDITION"}
                        </span>
                      </div>
                      <div className="absolute top-3 right-3">
                        <span
                          className={`rounded-full px-3 py-1 font-mono text-xs font-medium backdrop-blur-sm ${
                            isUnlocked
                              ? "bg-emeraldAccent/20 text-emeraldAccent"
                              : "bg-obsidian/85 text-amber-300"
                          }`}
                        >
                          {isUnlocked ? "UNLOCKED" : "NOT PURCHASED"}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 pb-0">
                      <h2 className="text-xl font-semibold text-white">
                        {product.title}
                      </h2>
                      {product.subtitle && (
                        <p className="mt-2 text-sm leading-relaxed text-slate-400">
                          {product.subtitle}
                        </p>
                      )}

                      <div className="mt-4 flex items-center gap-4 font-mono text-xs text-slate-500">
                        {product.page_count && (
                          <span>{product.page_count} pages</span>
                        )}
                        <span>
                          {isUnlocked
                            ? "Reader & notes ready"
                            : formatCurrency(
                                product.price_cents,
                                product.currency
                              )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 pt-5">
                    <div className="border-t border-white/10 pt-5">
                      {isUnlocked ? (
                        <Link
                          href={`/read/${encodeURIComponent(product.id)}`}
                          className="inline-flex w-full items-center justify-center rounded-lg bg-gold px-4 py-3 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
                        >
                          Open Reader
                        </Link>
                      ) : (
                        <a
                          href={checkoutUrl}
                          className="inline-flex w-full items-center justify-center rounded-lg border border-gold/50 bg-gold/10 px-4 py-3 text-sm font-semibold text-gold transition hover:bg-gold hover:text-obsidian"
                        >
                          Unlock Book —{" "}
                          {formatCurrency(product.price_cents, product.currency)}
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-surface/60 p-6">
          <SupportChat userEmail={user.email ?? ""} />
        </section>

        <section>
          <h2 className="text-lg font-semibold text-white">Order History</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 font-mono text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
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
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-300">
                        {formatDateTime(order.paid_at || order.created_at)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-white">
                        {formatCurrency(order.amount_cents, order.currency)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs uppercase text-emeraldAccent">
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
