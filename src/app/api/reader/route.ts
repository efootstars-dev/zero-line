import { NextResponse, type NextRequest } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

const DEFAULT_PRODUCT_ID = "prod_trading_foundations_std";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawProductId = searchParams.get("productId")?.trim();

  if (!rawProductId) {
    return NextResponse.json(
      { error: "Missing productId parameter" },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const adminClient = createAdminClient();
  const userEmail = user.email?.toLowerCase().trim() ?? "";

  // Resolve o produto por id ou slug para aceitar ambos com segurança
  let resolvedProduct: {
    id: string;
    slug?: string | null;
    storage_path?: string | null;
    is_active?: boolean | null;
  } | null = null;

  const { data: productById, error: byIdError } = await adminClient
    .from("products")
    .select("id, slug, storage_path, is_active")
    .eq("id", rawProductId)
    .maybeSingle();

  if (byIdError) {
    console.error("Reader erro ao buscar produto por id:", byIdError);
  }

  if (productById) {
    resolvedProduct = productById;
  } else {
    const { data: productBySlug, error: bySlugError } = await adminClient
      .from("products")
      .select("id, slug, storage_path, is_active")
      .eq("slug", rawProductId)
      .maybeSingle();

    if (bySlugError) {
      console.error("Reader erro ao buscar produto por slug:", bySlugError);
    }
    resolvedProduct = productBySlug ?? null;
  }

  const canonicalProductId = resolvedProduct?.id ?? rawProductId;
  const possibleProductIds = Array.from(
    new Set(
      [
        rawProductId,
        resolvedProduct?.id,
        resolvedProduct?.slug,
        DEFAULT_PRODUCT_ID,
      ].filter((v): v is string => Boolean(v && v.trim()))
    )
  );

  let ordersQuery = adminClient
    .from("orders")
    .select("id, user_id, customer_email, product_id, status")
    .in("product_id", possibleProductIds)
    .in("status", ["paid", "completed"]);

  if (userEmail) {
    ordersQuery = ordersQuery.or(
      `user_id.eq.${user.id},customer_email.ilike.${userEmail}`
    );
  } else {
    ordersQuery = ordersQuery.eq("user_id", user.id);
  }

  const { data: orders, error: ordersError } = await ordersQuery;

  if (ordersError) {
    console.error("Reader erro ao consultar orders:", ordersError);
    return NextResponse.json(
      { error: "Failed to verify purchase" },
      { status: 500 }
    );
  }

  const authorizedOrder = orders?.find(
    (order) =>
      order.user_id === user.id ||
      (userEmail && order.customer_email?.toLowerCase().trim() === userEmail)
  );

  if (!authorizedOrder) {
    console.warn("Reader acesso negado (403):", {
      userId: user.id,
      userEmail,
      rawProductId,
      possibleProductIds,
      matchedOrdersCount: orders?.length ?? 0,
    });
    return NextResponse.json(
      { error: "No active purchase found for this product" },
      { status: 403 }
    );
  }

  if (!authorizedOrder.user_id) {
    const { error: linkError } = await adminClient
      .from("orders")
      .update({ user_id: user.id, updated_at: new Date().toISOString() })
      .eq("id", authorizedOrder.id);

    if (linkError) {
      console.error("Reader erro ao vincular user_id na order:", linkError);
    }
  }

  let storagePath = resolvedProduct?.storage_path ?? null;

  if (!storagePath) {
    const { data: fallbackProduct, error: fallbackError } = await adminClient
      .from("products")
      .select("id, storage_path")
      .eq("id", authorizedOrder.product_id || canonicalProductId)
      .maybeSingle();

    if (fallbackError) {
      console.error("Reader erro ao buscar fallback do produto:", fallbackError);
    }
    storagePath = fallbackProduct?.storage_path ?? null;
  }

  if (!storagePath) {
    console.error("Reader storage_path ausente:", {
      canonicalProductId,
      orderProductId: authorizedOrder.product_id,
    });
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const cleanStoragePath = storagePath.replace(/^\/+/, "");

  const { data: fileData, error: fileError } = await adminClient.storage
    .from("course-materials")
    .download(cleanStoragePath);

  if (fileError || !fileData) {
    console.error("Reader erro ao baixar arquivo do Storage:", {
      bucket: "course-materials",
      path: cleanStoragePath,
      fileError,
    });
    return NextResponse.json(
      { error: "Failed to load book file" },
      { status: 500 }
    );
  }

  const arrayBuffer = await fileData.arrayBuffer();

  return new NextResponse(arrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline",
      "Cache-Control": "no-store",
    },
  });
}
