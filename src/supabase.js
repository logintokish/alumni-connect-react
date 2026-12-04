import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const hasSupabase = Boolean(url && key && /^https?:\/\//i.test(url));

// Vite inlines these at build time. If Render/Vercel built without them,
// createClient throws and the whole page goes white.
export const sb = hasSupabase ? createClient(url, key) : null;
