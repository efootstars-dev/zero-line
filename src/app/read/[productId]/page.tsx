import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type ReadPageProps = {
  params: Promise<{ productId: string }>;
};

export default async function ReadBookPage({ params }: ReadPageProps) {
  const { productId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const adminClient = createAdminClient();
  const userEmail = user.email?.toLowerCase().trim() ?? "";

  const { data: orders } = await adminClient
    .from("orders")
    .select("id, user_id, customer_email, status")
    .eq("product_id", productId)
    .in("status", ["paid", "completed"]);

  const hasAccess = Boolean(
    orders?.find(
      (order) =>
        order.user_id === user.id ||
        (userEmail && order.customer_email?.toLowerCase().trim() === userEmail)
    )
  );

  if (!hasAccess) {
    redirect("/dashboard");
  }

  const { data: product } = await adminClient
    .from("products")
    .select("id, title, subtitle")
    .eq("id", productId)
    .eq("is_active", true)
    .maybeSingle();

  if (!product) {
    redirect("/dashboard");
  }

  const readerSrc = `/api/reader?productId=${encodeURIComponent(product.id)}`;

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900 px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-wider text-amber-400">
            ZERO LINE Reader
          </p>
          <h1 className="truncate text-base sm:text-lg font-bold">
            {product.title}
          </h1>
        </div>

        <Link
          href="/dashboard"
          className="shrink-0 rounded-md border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
        >
          Back to Library
        </Link>
      </header>

      <main className="flex-1 p-4 sm:p-6">
        <div className="mx-auto h-[80vh] max-w-6xl overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
          <iframe
            src={readerSrc}
            title={product.title}
            className="h-full w-full border-0"
          />
        </div>
      </main>
    </div>
  );
}
