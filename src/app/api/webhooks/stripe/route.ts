import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/server";
import { sendPurchaseConfirmationEmail } from "@/lib/send-purchase-email";

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Missing STRIPE_WEBHOOK_SECRET" },
      { status: 500 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  const stripe = getStripeClient();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid signature";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const supabase = createAdminClient();

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const customerEmail =
      session.customer_details?.email?.toLowerCase().trim() ||
      session.customer_email?.toLowerCase().trim() ||
      null;

    if (!customerEmail) {
      console.error(
        "Webhook checkout.session.completed sem e-mail do cliente:",
        session.id
      );
      return NextResponse.json({ received: true });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", customerEmail)
      .maybeSingle();

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
    console.log("DEBUG SUPABASE:", {
      url: supabaseUrl,
      hasServiceKey: Boolean(serviceRoleKey),
      keyLength: serviceRoleKey.length,
    });

    const identifierFromSession =
      session.metadata?.product_id ||
      session.metadata?.product_slug ||
      session.metadata?.slug ||
      null;

    let product: {
      id: string;
      name?: string | null;
      price_cents?: number | null;
      currency?: string | null;
    } | null = null;

    if (identifierFromSession) {
      const { data: byId, error: errById } = await supabase
        .from("products")
        .select("id, name, price_cents, currency")
        .eq("id", identifierFromSession)
        .maybeSingle();

      if (errById) console.error("DEBUG errById:", errById);

      if (byId) {
        product = byId;
      } else {
        const { data: bySlug, error: errBySlug } = await supabase
          .from("products")
          .select("id, name, price_cents, currency")
          .eq("slug", identifierFromSession)
          .maybeSingle();
        if (errBySlug) console.error("DEBUG errBySlug:", errBySlug);
        product = bySlug ?? null;
      }
    }

    if (!product) {
      const { data: activeProduct, error: errActive } = await supabase
        .from("products")
        .select("id, name, price_cents, currency")
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();
      if (errActive) console.error("DEBUG errActive:", errActive);
      product = activeProduct ?? null;
    }

    if (!product) {
      const { data: anyProduct, error: errAny } = await supabase
        .from("products")
        .select("id, name, price_cents, currency")
        .limit(1)
        .maybeSingle();
      if (errAny) console.error("DEBUG errAny:", errAny);
      product = anyProduct ?? null;
    }

    const productId = product?.id ?? null;

    if (!productId) {
      console.error("Nenhum productId encontrado para sessão:", session.id);
      return NextResponse.json(
        { error: "No product found to attach to order" },
        { status: 500 }
      );
    }

    const amountCents =
      typeof session.amount_total === "number"
        ? session.amount_total
        : product?.price_cents ?? 0;
    const currency = (
      session.currency ||
      product?.currency ||
      "usd"
    ).toUpperCase();

    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id ?? null;

    const customerId =
      typeof session.customer === "string"
        ? session.customer
        : session.customer?.id ?? null;

    const paidAt = new Date().toISOString();

    const { data: existingOrder } = await supabase
      .from("orders")
      .select("id")
      .eq("stripe_session_id", session.id)
      .maybeSingle();

    if (existingOrder) {
      const { error: updateError } = await supabase
        .from("orders")
        .update({
          user_id: profile?.id ?? null,
          customer_email: customerEmail,
          product_id: productId,
          stripe_payment_intent_id: paymentIntentId,
          stripe_customer_id: customerId,
          amount_cents: amountCents,
          currency,
          status: "paid",
          paid_at: paidAt,
          updated_at: paidAt,
        })
        .eq("id", existingOrder.id);

      if (updateError) {
        console.error("Erro ao atualizar order no Supabase:", updateError);
        return NextResponse.json(
          { error: "Failed to update order" },
          { status: 500 }
        );
      }
    } else {
      const { error: insertError } = await supabase.from("orders").insert({
        user_id: profile?.id ?? null,
        customer_email: customerEmail,
        product_id: productId,
        stripe_session_id: session.id,
        stripe_payment_intent_id: paymentIntentId,
        stripe_customer_id: customerId,
        amount_cents: amountCents,
        currency,
        status: "paid",
        paid_at: paidAt,
      });

      if (insertError) {
        console.error("Erro ao inserir order no Supabase:", insertError);
        return NextResponse.json(
          { error: "Failed to insert order" },
          { status: 500 }
        );
      }
    }

    await sendPurchaseConfirmationEmail({
      to: customerEmail,
      customerName: session.customer_details?.name,
      productName:
        session.metadata?.productName ||
        session.metadata?.product_name ||
        product?.name ||
        "Digital Trading Book",
    });
  }

  return NextResponse.json({ received: true });
}
