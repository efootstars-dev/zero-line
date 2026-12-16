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
      .select("id, user_id, customer_email, sender_role, message, created_at")
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ messages: data ?? [], isAdmin: true });
  }

  const userEmail = user.email?.toLowerCase().trim() ?? "";

  const { data, error } = await adminClient
    .from("support_messages")
    .select("id, user_id, customer_email, sender_role, message, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const userMessages = (data ?? []).filter(
    (msg) =>
      msg.user_id === user.id ||
      (userEmail && msg.customer_email?.toLowerCase().trim() === userEmail)
  );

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
      ? body.customer_email?.toLowerCase().trim() ?? body.customerEmail.toLowerCase().trim()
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
    senderRole === "admin" && targetUserId ? targetUserId : user.id;

  const { data, error } = await adminClient
    .from("support_messages")
    .insert({
      user_id: userIdToStore,
      customer_email: customerEmail,
      sender_role: senderRole,
      message: rawMessage,
    })
    .select("id, user_id, customer_email, sender_role, message, created_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: data }, { status: 201 });
}
