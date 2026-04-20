import { createClient } from "@supabase/supabase-js";

// --- REPLACE THESE WITH YOUR ACTUAL SUPABASE CREDENTIALS ---
// Prefer environment variables if available
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://faonelmriqlvgcticlsx.supabase.co";
const SUPABASE_PUBLIC_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_eXVoMqmHb6VOBet4NSgztA_xHtXPfa6";
// -----------------------------------------------------------

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    // Disable the lock mechanism which often causes "Lock broken by another request" in iframes
    storageKey: 'velo-auth-token',
    storage: window.localStorage,
    // This is the key part to avoid the lock error in some environments
    lock: {
      acquire: () => Promise.resolve(null),
      release: () => Promise.resolve(),
    }
  }
});
