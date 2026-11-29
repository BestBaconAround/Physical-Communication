// Supabase settings for account sign-in and progress sync.
// SUPABASE_ANON_KEY takes either key Supabase shows under Project Settings > API Keys:
//   - the "Publishable key" (starts with sb_publishable_), or
//   - the legacy "anon public" key (a long string starting with eyJ).
// Both are safe to publish: row level security keeps each person's progress private.
// Never put the secret / service_role key here.
// Leave the key empty to use the course without accounts (progress stays on this device).
export const SUPABASE_URL = "https://vdlpbvhkcpuhdaxcvmds.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_elB2g9PIzAMVZ0mstLjNdg_-lqMMc6b";
