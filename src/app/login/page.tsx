"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo") || "/dashboard";
  const initialError = searchParams.get("error");

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(
    initialError
      ? "Authentication link expired or invalid. Sign in with your email and password below."
      : null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setMessage(null);

    const supabase = createClient();
    const cleanEmail = email.trim().toLowerCase();
    const safeRedirect = redirectTo.startsWith("/") ? redirectTo : "/dashboard";

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });

      setLoading(false);

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      if (data.session) {
        router.push(safeRedirect);
        router.refresh();
        return;
      }

      setMessage(
        "Account created. If email confirmation is enabled in Supabase, confirm your inbox first or sign in with your password."
      );
      setMode("signin");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    router.push(safeRedirect);
    router.refresh();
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
        {mode === "signup" ? "Create Member Account" : "Student & Member Sign In"}
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        {mode === "signup"
          ? "Create your account to access the member area and in-app chat."
          : "Sign in with your email and password to access your library and support chat."}
      </p>

      <div className="mt-6 grid grid-cols-2 rounded-lg border border-white/10 bg-obsidian p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setErrorMsg(null);
            setMessage(null);
          }}
          className={`rounded-md py-2 transition ${
            mode === "signin"
              ? "bg-gold text-obsidian"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setErrorMsg(null);
            setMessage(null);
          }}
          className={`rounded-md py-2 transition ${
            mode === "signup"
              ? "bg-gold text-obsidian"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Create Account
        </button>
      </div>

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

        <div>
          <label
            htmlFor="password"
            className="block font-mono text-xs uppercase tracking-wider text-slate-300"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="mt-2 w-full rounded-md border border-white/15 bg-obsidian px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-gold focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md bg-gold px-4 py-2.5 text-sm font-semibold text-obsidian transition hover:bg-goldLight disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading
            ? mode === "signup"
              ? "Creating Account..."
              : "Signing In..."
            : mode === "signup"
            ? "Create Account"
            : "Sign In"}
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
