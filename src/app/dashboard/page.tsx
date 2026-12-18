import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserWithProfile, isAdminUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { BrandAccentBar } from "@/components/BrandAccentBar";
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
    <div className="min-h-screen bg-[#F7F9FB] text-[#071521]">
      <header className="sticky top-0 z-30 border-b border-[#DCE4EC] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex items-center gap-6">
            <Link
              href="/dashboard"
              className="inline-flex shrink-0 items-center"
            >
              <img
                src="/logo.png"
                alt="ZERO LINE"
                className="h-8 w-auto object-contain"
              />
            </Link>

            <nav className="hidden items-center gap-1.5 rounded-xl border border-[#DCE4EC] bg-[#F7F9FB] p-1 md:flex">
              <Link
                href="/dashboard"
                className="rounded-lg bg-[#071521] px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Library
              </Link>
              <a
                href="#support-chat"
                className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-[#536878] transition hover:text-[#071521]"
              >
                Support Chat
              </a>
              <Link
                href="/"
                className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-[#536878] transition hover:text-[#071521]"
              >
                Storefront
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden max-w-[200px] truncate font-mono text-xs text-[#536878] sm:inline">
              {profile?.full_name || user.email}
            </span>
            {admin && (
              <Link
                href="/admin"
                className="rounded-lg border border-[#F5A623]/40 bg-[#F5A623]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#9A6000] transition hover:bg-[#F5A623]/25"
              >
                Admin
              </Link>
            )}
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-medium text-[#071521] transition hover:bg-[#F7F9FB]"
              >
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-6 py-8">
        <section className="overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white shadow-sm">
          <BrandAccentBar />
          <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE4EC] bg-[#F7F9FB] px-3 py-1 font-mono text-[11px] font-semibold text-[#071521]">
                <span className="h-2 w-2 rounded-full bg-[#00C4B4]" />
                <span className="h-2 w-2 rounded-full bg-[#F5A623]" />
                <span className="h-2 w-2 rounded-full bg-[#FF5A4E]" />
                <span className="ml-0.5">ZERO LINE APP</span>
                <span className="text-[#9FB0BE]">•</span>
                <span className="text-[#536878]">BOOKSTORE AND READER</span>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#071521] sm:text-3xl">
                My Bookshelf
              </h1>
              <p className="mt-1 text-sm text-[#536878]">
                Unlocked books open straight in the reader. Locked titles go to
                checkout.
              </p>
            </div>

            <div className="flex items-center gap-3 self-start sm:self-center">
              <a
                href="#support-chat"
                className="rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/15 px-4 py-2.5 text-xs font-semibold text-[#9A6000] transition hover:bg-[#F5A623]/25"
              >
                Open Support Chat
              </a>

              <div className="rounded-xl border border-[#DCE4EC] bg-[#F7F9FB] px-4 py-3">
                <div className="font-mono text-[10px] tracking-wider text-[#536878] uppercase">
                  Unlocked Titles
                </div>
                <div className="mt-1 font-mono text-base font-bold text-[#071521]">
                  {unlockedProductIds.size}{" "}
                  <span className="text-xs font-normal text-[#536878]">
                    / {products.length}
                  </span>
                </div>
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
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white shadow-sm transition hover:border-[#B8C7D6] hover:shadow-md"
                >
                  <div>
                    <BrandAccentBar className="h-1" />
                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#DCE4EC] bg-[#F7F9FB]">
                      <img
                        src={coverSrc}
                        alt={product.title}
                        className="h-full w-full object-cover object-center transition duration-300 group-hover:scale-[1.02]"
                      />
                      <div className="absolute top-3 left-3">
                        <span className="rounded-lg border border-white/20 bg-[#071521]/90 px-2.5 py-1 font-mono text-[11px] font-medium text-white backdrop-blur-sm">
                          {product.file_version
                            ? `ED. ${product.file_version}`
                            : "DIGITAL"}
                        </span>
                      </div>
                      <div className="absolute top-3 right-3">
                        <span
                          className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold backdrop-blur-sm ${
                            isUnlocked
                              ? "border border-[#00C4B4]/40 bg-[#071521]/90 text-[#00C4B4]"
                              : "border border-[#F5A623]/40 bg-[#071521]/90 text-[#F5A623]"
                          }`}
                        >
                          {isUnlocked ? "UNLOCKED" : "LOCKED"}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 pb-0">
                      <div className="flex items-start justify-between gap-4">
                        <h2 className="text-xl font-bold tracking-tight text-[#071521]">
                          {product.title}
                        </h2>
                        {!isUnlocked && (
                          <span className="shrink-0 rounded-lg border border-[#F5A623]/35 bg-[#F5A623]/15 px-2.5 py-1 font-mono text-xs font-semibold text-[#9A6000]">
                            {formatCurrency(
                              product.price_cents,
                              product.currency
                            )}
                          </span>
                        )}
                      </div>

                      {product.subtitle && (
                        <p className="mt-2 text-sm leading-relaxed text-[#536878]">
                          {product.subtitle}
                        </p>
                      )}

                      <div className="mt-4 flex items-center gap-4 font-mono text-xs text-[#536878]">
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
                    <div className="border-t border-[#E6ECF2] pt-4">
                      {isUnlocked ? (
                        <Link
                          href={`/read/${encodeURIComponent(product.id)}`}
                          className="inline-flex w-full items-center justify-center rounded-xl bg-[#071521] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#13293D]"
                        >
                          Read Now
                        </Link>
                      ) : (
                        <a
                          href={checkoutUrl}
                          className="inline-flex w-full items-center justify-center rounded-xl bg-[#F5A623] px-4 py-3 text-sm font-semibold text-[#071521] shadow-sm transition hover:bg-[#E29514]"
                        >
                          Unlock Book (
                          {formatCurrency(
                            product.price_cents,
                            product.currency
                          )}
                          )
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
          className="rounded-2xl border border-[#DCE4EC] bg-white p-6 shadow-sm space-y-4"
        >
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#008C82]">
              Member Support
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#071521]">
              Start a Conversation with Support
            </h2>
            <p className="mt-0.5 text-xs text-[#536878]">
              Send a message directly from your account to open or continue
              your support thread.
            </p>
          </div>
          <SupportChat userEmail={user.email ?? ""} />
        </section>

        <section className="rounded-2xl border border-[#DCE4EC] bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-[#071521]">Order History</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-[#DCE4EC] bg-[#F7F9FB]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DCE4EC] bg-white font-mono text-xs text-[#536878] uppercase">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC]">
                {safeOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-5 py-6 text-center text-[#536878]"
                    >
                      No orders linked to {user.email} yet.
                    </td>
                  </tr>
                ) : (
                  safeOrders.map((order) => (
                    <tr key={order.id} className="bg-white">
                      <td className="px-5 py-3 font-mono text-xs text-[#536878]">
                        {formatDateTime(order.paid_at || order.created_at)}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#071521]">
                        {formatCurrency(order.amount_cents, order.currency)}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-[#008C82] uppercase">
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
