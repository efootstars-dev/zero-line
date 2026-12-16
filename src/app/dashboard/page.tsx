import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserWithProfile, isAdminUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { formatCurrency, formatDateTime } from "@/lib/format";
import SupportChat from "@/components/SupportChat";

export const dynamic = "force-dynamic";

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

  const safeOrders = userOrders ?? [];
  const unlockedProductIds = new Set(
    safeOrders
      .filter((order) => ["paid", "completed"].includes(order.status))
      .map((order) => order.product_id)
  );

  const stripePaymentLink =
    process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK || "#";

  return (
    <div className="min-h-screen bg-obsidian text-slate-100">
      <header className="border-b border-white/10 bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="font-mono text-sm font-semibold tracking-[0.22em] text-gold uppercase"
            >
              ZERO LINE
            </Link>
            <span className="font-mono text-xs text-slate-400">
              {profile?.full_name || user.email}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {admin && (
              <Link
                href="/admin"
                className="rounded-md border border-gold/40 bg-gold/10 px-3.5 py-1.5 font-mono text-xs font-medium text-gold transition hover:bg-gold/20"
              >
                Admin Console
              </Link>
            )}
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-md border border-white/15 bg-surfaceElevated px-3.5 py-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
              >
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 space-y-12">
        <section>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-emeraldAccent">
            Member Vault
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-white">
            Your Digital Library
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Signed in as {user.email}. Purchased books open directly in the platform reader.
          </p>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {(activeProducts ?? []).map((product) => {
              const hasAccess = unlockedProductIds.has(product.id);

              return (
                <div
                  key={product.id}
                  className="flex flex-col justify-between rounded-xl border border-white/10 bg-surface p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-gold">
                        {product.file_version ? `v${product.file_version}` : "MANUAL"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-xs ${
                          hasAccess
                            ? "bg-emeraldAccent/15 text-emeraldAccent"
                            : "bg-white/10 text-slate-400"
                        }`}
                      >
                        {hasAccess ? "UNLOCKED" : "LOCKED"}
                      </span>
                    </div>

                    <h2 className="mt-3 text-xl font-semibold text-white">
                      {product.title}
                    </h2>
                    {product.subtitle && (
                      <p className="mt-1 text-sm text-slate-400">
                        {product.subtitle}
                      </p>
                    )}
                    {product.page_count && (
                      <p className="mt-3 font-mono text-xs text-slate-500">
                        {product.page_count} pages
                      </p>
                    )}
                  </div>

                  <div className="mt-6 pt-4 border-t border-white/10">
                    {hasAccess ? (
                      <Link
                        href={`/read/${encodeURIComponent(product.id)}`}
                        className="inline-flex w-full items-center justify-center rounded-md bg-gold px-4 py-2.5 text-sm font-semibold text-obsidian transition hover:bg-goldLight"
                      >
                        Open Reader
                      </Link>
                    ) : (
                      <a
                        href={stripePaymentLink}
                        className="inline-flex w-full items-center justify-center rounded-md border border-gold/50 bg-surfaceElevated px-4 py-2.5 text-sm font-medium text-gold transition hover:bg-gold/10"
                      >
                        Unlock —{" "}
                        {formatCurrency(product.price_cents, product.currency)}
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <SupportChat userEmail={user.email ?? ""} />
        </section>

        <section>
          <h2 className="text-xl font-semibold text-white">Order History</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 font-mono text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {safeOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-4 py-6 text-center text-slate-400"
                    >
                      No orders found for {user.email}.
                    </td>
                  </tr>
                ) : (
                  safeOrders.map((order) => (
                    <tr key={order.id}>
                      <td className="px-4 py-3 font-mono text-xs text-slate-300">
                        {formatDateTime(order.paid_at || order.created_at)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-white">
                        {formatCurrency(order.amount_cents, order.currency)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs uppercase text-emeraldAccent">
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
