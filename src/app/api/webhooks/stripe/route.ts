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

    if (customerEmail) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", customerEmail)
        .maybeSingle();

      const { data: activeProduct } = await supabase
        .from("products")
        .select("id, name, price_cents, currency")
        .eq("is_active", true)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();

      const productId =
        session.metadata?.product_id || activeProduct?.id || null;

      if (productId) {
        const amountCents =
          typeof session.amount_total === "number"
            ? session.amount_total
            : activeProduct?.price_cents ?? 0;
        const currency = (
          session.currency ||
          activeProduct?.currency ||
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
          await supabase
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
        } else {
          await supabase.from("orders").insert({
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
        }

        await sendPurchaseConfirmationEmail({
          to: customerEmail,
          customerName: session.customer_details?.name,
          productName:
            session.metadata?.productName ||
            session.metadata?.product_name ||
            activeProduct?.name ||
            "Digital Trading Book",
        });
      }
    }
  }

  return NextResponse.json({ received: true });
}
