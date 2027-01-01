import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://skcbzqbtjdctpxtgglbv.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export async function createClient() {
  const cookieStore = await cookies();
  let authHeader: string | undefined;

  try {
    const headerStore = await headers();
    authHeader = headerStore.get('authorization') || undefined;
  } catch {}

  return createServerClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Can happen in Server Components
          }
        },
      },
      global: {
        headers: authHeader ? { Authorization: authHeader } : {},
      },
    }
  );
}

// Helper: create a Supabase server client that collects cookie actions for API routes
export async function createClientWithCookieCollector() {
  const cookieStore = await cookies();
  const cookieActions: Array<{ name: string; value: string; options?: CookieOptions }> = [];
  let authHeader: string | undefined;

  try {
    const headerStore = await headers();
    authHeader = headerStore.get('authorization') || undefined;
  } catch {}

  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieActions.push({ name, value, options });
          });
        },
      },
      global: {
        headers: authHeader ? { Authorization: authHeader } : {},
      },
    }
  );

  return { supabase, cookieActions } as const;
}

// Service role client for admin operations (bypasses RLS)
export function createServiceClient() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey || serviceRoleKey.trim().length === 0) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured in the server environment.');
  }
  return createServerClient(
    SUPABASE_URL,
    serviceRoleKey,
    {
      cookies: {
        get() { return undefined; },
        set() { },
        remove() { },
      },
    }
  );
}
