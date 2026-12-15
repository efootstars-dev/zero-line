import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserWithProfile, isAdminUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { formatCurrency, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { user } = await getCurrentUserWithProfile();

  if (!user) {
    redirect("/login?redirectTo=/admin");
  }

  const admin = await isAdminUser();
  if (!admin) {
    redirect("/dashboard");
  }

  const adminClient = createAdminClient();

  const [{ data: products }, { data: orders }, { data: downloadLogs }] =
    await Promise.all([
      adminClient
        .from("products")
        .select("id, title, slug, price_cents, currency, storage_path, is_active")
        .order("created_at", { ascending: true }),
      adminClient
        .from("orders")
        .select("id, customer_email, amount_cents, currency, status, paid_at, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      adminClient
        .from("download_logs")
        .select("id, user_id, product_id, ip_address, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

  const paidRevenueCents = (orders ?? [])
    .filter((o) => ["paid", "completed"].includes(o.status))
    .reduce((sum, o) => sum + (o.amount_cents || 0), 0);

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
            <span className="rounded bg-gold/15 px-2.5 py-0.5 font-mono text-xs text-gold">
              ADMIN
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-md border border-white/15 bg-surfaceElevated px-3.5 py-1.5 text-xs font-medium text-slate-200 transition hover:text-white"
            >
              Student View
            </Link>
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
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase text-slate-400">
              Gross Paid Volume
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold text-gold">
              {formatCurrency(paidRevenueCents, "USD")}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase text-slate-400">
              Recorded Orders
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold text-white">
              {(orders ?? []).length}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-surface p-6">
            <p className="font-mono text-xs uppercase text-slate-400">
              Recent Downloads
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold text-emeraldAccent">
              {(downloadLogs ?? []).length}
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-white">Products</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 font-mono text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Storage Path</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {(products ?? []).map((prod) => (
                  <tr key={prod.id}>
                    <td className="px-4 py-3 font-medium text-white">
                      {prod.title}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {prod.storage_path}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gold">
                      {formatCurrency(prod.price_cents, prod.currency)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {prod.is_active ? (
                        <span className="text-emeraldAccent">ACTIVE</span>
                      ) : (
                        <span className="text-slate-500">INACTIVE</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-white">Recent Orders</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 font-mono text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {(orders ?? []).map((order) => (
                  <tr key={order.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-200">
                      {order.customer_email}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white">
                      {formatCurrency(order.amount_cents, order.currency)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs uppercase text-emeraldAccent">
                      {order.status}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {formatDateTime(order.paid_at || order.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-white">Download Audit Log</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 font-mono text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Product ID</th>
                  <th className="px-4 py-3">User ID</th>
                  <th className="px-4 py-3">IP</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {(downloadLogs ?? []).map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-300">
                      {log.product_id}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {log.user_id}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {log.ip_address || "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">
                      {formatDateTime(log.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
