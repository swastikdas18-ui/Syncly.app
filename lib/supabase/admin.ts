import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.ts';
import { getSupabaseAdminConfig } from '@/lib/supabase/config.ts';

let adminClientFactoryOverride: (() => any) | null = null;

export function __setAdminClientFactoryOverride(fn: (() => any) | null) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('[Security Violation] Test admin client factory overrides are strictly prohibited in production mode.');
  }
  adminClientFactoryOverride = fn;
}

/**
 * Creates an admin/service-role Supabase client.
 * RESTRICTED: Strictly for server-side trusted operations (e.g. atomic join request processing
 * and synthetic test teardown). Must NEVER be exposed to client/browser.
 */
export function createAdminClient() {
  if (adminClientFactoryOverride && process.env.NODE_ENV !== 'production') {
    return adminClientFactoryOverride();
  }

  const { url, serviceRoleKey } = getSupabaseAdminConfig();

  return createClient<Database>(
    url,
    serviceRoleKey,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}
