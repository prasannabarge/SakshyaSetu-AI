import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeRootOrigin } from '../utils/url';

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabaseUrl = normalizeRootOrigin(rawSupabaseUrl);
export const isSupabaseConfigured = Boolean(supabaseUrl && rawAnonKey.trim());

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, rawAnonKey.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
