"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";
  const initialError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(
    initialError
      ? "Authentication link expired or invalid. Request a new sign-in link below."
      : null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setMessage(null);

    const supabase = createClient();
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;

    const safeRedirect = redirectTo.startsWith("/") ? redirectTo : "/dashboard";
    const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(
      safeRedirect
    )}`;

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo,
      },
    });

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setMessage(
      "Check your inbox for your ZERO LINE sign-in link. Open it on this device to continue."
    );
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-white/10 bg-surface p-8 shadow-2xl">
      <Link
        href="/"
        className="font-mono text-xs font-semibold tracking-[0.22em] text-gold uppercase"
      >
        ← ZERO LINE
      </Link>

      <h1 className="mt-5 text-2xl font-semibold text-white">
        Student &amp; Member Sign In
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        Enter the email address used for your account or Stripe purchase to receive a one-time sign-in link.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block font-mono text-xs uppercase tracking-wider text-slate-300"
          >
            Email Address
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="trader@example.com"
            className="mt-2 w-full rounded-md border border-white/15 bg-obsidian px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-gold focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-gold px-4 py-2.5 text-sm font-semibold text-obsidian transition hover:bg-goldLight disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Sending Link..." : "Send Sign-In Link"}
        </button>
      </form>

      {message && (
        <div className="mt-4 rounded-md border border-emeraldAccent/40 bg-emeraldAccent/10 p-3 text-sm text-emerald-200">
          {message}
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {errorMsg}
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-obsidian px-4 py-12">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-xl border border-white/10 bg-surface p-8 text-sm text-slate-400">
            Loading sign-in portal...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
