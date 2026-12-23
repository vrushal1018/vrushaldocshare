import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const configured = isSupabaseConfigured();
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 grid place-items-center text-sm text-slate-500">
          Loading sign in...
        </div>
      }
    >
      <LoginForm configured={configured} />
    </Suspense>
  );
}

