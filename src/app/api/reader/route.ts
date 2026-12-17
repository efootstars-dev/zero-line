import { NextResponse, type NextRequest } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId")?.trim();

  if (!productId) {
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

  const { data: orders, error: ordersError } = await adminClient
    .from("orders")
    .select("id, user_id, customer_email, product_id, status")
    .eq("product_id", productId)
    .in("status", ["paid", "completed"]);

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
      productId,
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

  const { data: product, error: productError } = await adminClient
    .from("products")
    .select("id, storage_path, is_active")
    .eq("id", productId)
    .maybeSingle();

  if (productError || !product || !product.storage_path) {
    console.error("Reader produto ou storage_path ausente:", {
      productId,
      productError,
      product,
    });
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const cleanStoragePath = product.storage_path.replace(/^\/+/, "");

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
