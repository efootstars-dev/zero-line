"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandAccentBar } from "@/components/BrandAccentBar";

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
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white shadow-xl shadow-[#071521]/5">
      <BrandAccentBar />

      <div className="p-8">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center">
            <img
              src="/logo.png"
              alt="ZERO LINE"
              className="h-8 w-auto object-contain"
            />
          </Link>

          <Link
            href="/"
            className="font-mono text-xs font-medium text-[#536878] transition hover:text-[#071521]"
          >
            Back to Storefront
          </Link>
        </div>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-[#071521]">
          {mode === "signup"
            ? "Create Member Account"
            : "Student and Member Sign In"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#536878]">
          {mode === "signup"
            ? "Create your account to access the member area and in app chat."
            : "Sign in with your email and password to access your library and support chat."}
        </p>

        <div className="mt-6 grid grid-cols-2 rounded-xl border border-[#DCE4EC] bg-[#F7F9FB] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setErrorMsg(null);
              setMessage(null);
            }}
            className={`rounded-lg py-2.5 transition ${
              mode === "signin"
                ? "bg-[#071521] text-white shadow-sm"
                : "text-[#536878] hover:text-[#071521]"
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
            className={`rounded-lg py-2.5 transition ${
              mode === "signup"
                ? "bg-[#071521] text-white shadow-sm"
                : "text-[#536878] hover:text-[#071521]"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#071521]"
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
              className="mt-2 w-full rounded-xl border border-[#CBD5E1] bg-[#F7F9FB] px-4 py-2.5 text-sm text-[#071521] placeholder-[#94A3B8] focus:border-[#071521] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#071521]"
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
              className="mt-2 w-full rounded-xl border border-[#CBD5E1] bg-[#F7F9FB] px-4 py-2.5 text-sm text-[#071521] placeholder-[#94A3B8] focus:border-[#071521] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#F5A623] px-4 py-3 text-sm font-semibold text-[#071521] shadow-sm transition hover:bg-[#E29514] disabled:cursor-not-allowed disabled:opacity-60"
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
          <div className="mt-4 rounded-xl border border-[#00C4B4]/40 bg-[#00C4B4]/10 p-3.5 text-sm text-[#065F58]">
            {message}
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-[#FF5A4E]/40 bg-[#FF5A4E]/10 p-3.5 text-sm text-[#9F241B]">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9FB] px-4 py-12 text-[#071521]">
      <Suspense
        fallback={
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE4EC] bg-white shadow-sm">
            <BrandAccentBar />
            <div className="p-8 text-sm text-[#536878]">
              Loading sign in portal...
            </div>
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
