import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export async function getCurrentUserWithProfile() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, profile: null };
  }

  const adminClient = createAdminClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  return { user, profile: profile ?? null };
}

export async function isAdminUser(): Promise<boolean> {
  const { user, profile } = await getCurrentUserWithProfile();
  if (!user) return false;

  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const userEmail = user.email?.toLowerCase().trim();

  if (profile?.role === "admin") return true;
  if (adminEmail && userEmail && adminEmail === userEmail) return true;

  return false;
}
