import { NextResponse, type NextRequest } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { isAdminUser } from "@/lib/auth";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = await isAdminUser();
  const adminClient = createAdminClient();

  if (admin) {
    const { data, error } = await adminClient
      .from("support_messages")
      .select(
        "id, conversation_id, sender_id, user_id, customer_email, sender_role, body, message, created_at"
      )
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const normalized = (data ?? []).map((msg) => ({
      ...msg,
      message: msg.message ?? msg.body ?? "",
    }));

    return NextResponse.json({ messages: normalized, isAdmin: true });
  }

  const userEmail = user.email?.toLowerCase().trim() ?? "";

  const { data, error } = await adminClient
    .from("support_messages")
    .select(
      "id, conversation_id, sender_id, user_id, customer_email, sender_role, body, message, created_at"
    )
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const userMessages = (data ?? [])
    .filter(
      (msg) =>
        msg.user_id === user.id ||
        msg.sender_id === user.id ||
        (userEmail && msg.customer_email?.toLowerCase().trim() === userEmail)
    )
    .map((msg) => ({
      ...msg,
      message: msg.message ?? msg.body ?? "",
    }));

  return NextResponse.json({ messages: userMessages, isAdmin: false });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const rawMessage = typeof body?.message === "string" ? body.message.trim() : "";
  const targetEmail =
    typeof body?.customerEmail === "string"
      ? body.customerEmail.toLowerCase().trim()
      : "";
  const targetUserId = typeof body?.userId === "string" ? body.userId : null;

  if (!rawMessage) {
    return NextResponse.json(
      { error: "Message cannot be empty" },
      { status: 400 }
    );
  }

  const admin = await isAdminUser();
  const adminClient = createAdminClient();
  const currentUserEmail = user.email?.toLowerCase().trim() ?? "unknown";

  const senderRole = admin && body?.senderRole === "admin" ? "admin" : "student";
  const customerEmail =
    senderRole === "admin" && targetEmail ? targetEmail : currentUserEmail;
  const userIdToStore =
    senderRole === "admin" && targetUserId
      ? targetUserId
      : senderRole === "student"
        ? user.id
        : null;

  let conversationId: string | null = null;

  if (userIdToStore) {
    const { data: existingByUser } = await adminClient
      .from("support_conversations")
      .select("id")
      .eq("user_id", userIdToStore)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    conversationId = existingByUser?.id ?? null;
  }

  if (!conversationId && customerEmail && customerEmail !== "unknown") {
    const { data: existingByEmail } = await adminClient
      .from("support_conversations")
      .select("id")
      .ilike("customer_email", customerEmail)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    conversationId = existingByEmail?.id ?? null;
  }

  if (!conversationId) {
    const { data: createdConv, error: convError } = await adminClient
      .from("support_conversations")
      .insert({
        user_id: userIdToStore ?? user.id,
        customer_email: customerEmail,
        subject: "Support Request",
        status: "open",
      })
      .select("id")
      .single();

    if (convError || !createdConv) {
      return NextResponse.json(
        { error: convError?.message || "Failed to create support conversation" },
        { status: 500 }
      );
    }

    conversationId = createdConv.id;
  }

  const { data, error } = await adminClient
    .from("support_messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      user_id: userIdToStore,
      customer_email: customerEmail,
      sender_role: senderRole,
      body: rawMessage,
      message: rawMessage,
    })
    .select(
      "id, conversation_id, sender_id, user_id, customer_email, sender_role, body, message, created_at"
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      message: {
        ...data,
        message: data.message ?? data.body ?? rawMessage,
      },
    },
    { status: 201 }
  );
}
