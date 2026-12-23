"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, ExternalLink, AlertCircle, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm({ configured }: { configured: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") || "/";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const callbackError = searchParams.get("error");

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    callbackError === "auth_callback_failed"
      ? "Could not complete email verification. Please try signing in again."
      : null
  );
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured) {
      setError("Add your Supabase keys to .env.local and restart the dev server first.");
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createClient();

      if (mode === "signin") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        router.push(nextPath);
        router.refresh();
      } else {
        const { error: signUpErr, data } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          router.push(nextPath);
          router.refresh();
        } else {
          setMessage("Account created! Check your email for the confirmation link to sign in.");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-5">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-3 mb-7">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-900 to-blue-700 text-white grid place-items-center font-display text-2xl shadow-sm">
            D
          </div>
          <div>
            <div className="font-bold text-lg text-slate-900 leading-tight">DocShare</div>
            <div className="text-xs text-slate-500">Creator Studio Auth</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-sm">
          <div className="flex items-center gap-2 mb-1.5">
            <Lock className="w-4 h-4 text-blue-700" />
            <h1 className="text-xl font-bold text-slate-900">
              {mode === "signin" ? "Sign in to your Studio" : "Create your Studio account"}
            </h1>
          </div>
          <p className="text-sm text-slate-500 mb-6">
            Protected routes keep your documents and Q&amp;A inbox private, while shared{" "}
            <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">/s/slug</code> links stay public.
          </p>

          {!configured && (
            <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                Connect Supabase keys to enable sign-in
              </div>
              <p className="leading-relaxed">
                Copy <code className="bg-amber-100 px-1 rounded">.env.example</code> to{" "}
                <code className="bg-amber-100 px-1 rounded">.env.local</code> and add your free-tier{" "}
                <strong>NEXT_PUBLIC_SUPABASE_URL</strong> and{" "}
                <strong>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</strong> (or{" "}
                <strong>NEXT_PUBLIC_SUPABASE_ANON_KEY</strong>), then restart{" "}
                <code className="bg-amber-100 px-1 rounded">npm run dev</code>.
              </p>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg mb-5">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                  setMessage(null);
                }}
                className={`py-2 rounded-md text-xs font-semibold transition ${
                  mode === m
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {m === "signin" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !configured}
              className="w-full py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition"
            >
              {loading
                ? "Please wait..."
                : mode === "signin"
                ? "Sign In"
                : "Create Account"}
            </button>
          </form>
        </div>

        <div className="text-center mt-5">
          <Link
            href="/s/welcome-guide"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-700 transition"
          >
            Preview public shared document page
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}

