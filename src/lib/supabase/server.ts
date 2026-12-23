import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "./config";

export async function createClient() {
  const cookieStore = await cookies();
  const { url, key } = getSupabaseEnv();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component — middleware handles cookie refresh.
        }
      },
    },
  });
}

/**
 * Verifies the authenticated user on protected API routes using
 * supabase.auth.getUser() (never trust getSession() for server authorization).
 */
export async function requireUser() {
  if (!isSupabaseConfigured()) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        {
          error:
            "Supabase Auth is not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) in .env.local.",
        },
        { status: 503 }
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Unauthorized — please sign in to access this resource." },
        { status: 401 }
      ),
    };
  }

  return { user, errorResponse: null };
}

