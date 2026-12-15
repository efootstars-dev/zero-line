import { NextResponse, type NextRequest } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId");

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

  const { data: orders } = await adminClient
    .from("orders")
    .select("id, user_id, customer_email, status")
    .eq("product_id", productId)
    .in("status", ["paid", "completed"]);

  const authorizedOrder = orders?.find(
    (order) =>
      order.user_id === user.id ||
      (userEmail && order.customer_email?.toLowerCase().trim() === userEmail)
  );

  if (!authorizedOrder) {
    return NextResponse.json(
      { error: "No active purchase found for this product" },
      { status: 403 }
    );
  }

  if (!authorizedOrder.user_id) {
    await adminClient
      .from("orders")
      .update({ user_id: user.id, updated_at: new Date().toISOString() })
      .eq("id", authorizedOrder.id);
  }

  const { data: product, error: productError } = await adminClient
    .from("products")
    .select("id, storage_path, is_active")
    .eq("id", productId)
    .single();

  if (productError || !product || !product.is_active) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const expiresInSeconds = 120;
  const { data: signedData, error: signedError } = await adminClient.storage
    .from("course-materials")
    .createSignedUrl(product.storage_path, expiresInSeconds, {
      download: true,
    });

  if (signedError || !signedData?.signedUrl) {
    return NextResponse.json(
      { error: "Failed to generate download link" },
      { status: 500 }
    );
  }

  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ipAddress = forwardedFor ? forwardedFor.split(",")[0].trim() : null;
  const userAgent = request.headers.get("user-agent");

  await adminClient.from("download_logs").insert({
    user_id: user.id,
    order_id: authorizedOrder.id,
    product_id: product.id,
    signed_url_expires_at: expiresAt,
    ip_address: ipAddress,
    user_agent: userAgent,
  });

  return NextResponse.redirect(signedData.signedUrl, { status: 302 });
}
