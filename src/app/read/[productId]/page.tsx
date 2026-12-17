import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import BrandLogo from "@/components/BrandLogo";
import PDFReader from "@/components/PDFReader";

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
  const watermarkLabel = user.email || user.id;

  return (
    <div className="min-h-screen bg-obsidian text-slate-100 flex flex-col">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-surface/95 px-6 py-3.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-5">
            <Link href="/dashboard" className="inline-flex shrink-0 items-center">
              <BrandLogo />
            </Link>

            <span className="hidden h-4 w-px bg-white/15 sm:inline-block" />

            <div className="min-w-0">
              <p className="font-mono text-[11px] tracking-[0.18em] text-gold uppercase">
                Reader Workspace
              </p>
              <h1 className="truncate text-sm font-semibold text-white sm:text-base">
                {product.title}
              </h1>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="shrink-0 rounded-xl border border-white/15 bg-surfaceElevated px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:text-white"
          >
            Back to Library
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col px-4 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-lg">
          <PDFReader
            src={readerSrc}
            title={product.title}
            watermarkText={watermarkLabel}
          />
        </div>
      </main>
    </div>
  );
}
