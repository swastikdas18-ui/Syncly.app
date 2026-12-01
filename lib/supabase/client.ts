import { supabase } from '@/lib/supabase.ts';

/**
 * Returns the singleton browser-side Supabase client.
 * Ensures only one GoTrue/Realtime client instance exists per browser runtime.
 */
export function createClient() {
  return supabase;
}
