// Optional account sign-in and progress sync through Supabase.
// Loads only when js/config.js has a URL and anon key.

import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";
import { getProgress, mergeRemote, onProgress, itemRows, itemRow, mergeRemoteItems } from "./store.js";

let client = null;
let session = null;
const listeners = new Set();
let lastSync = null;
let lastError = null;
// True when the user_items table (reviews, missions, drills) hasn't been created in Supabase yet.
let itemsMissing = false;

export const isConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const getSession = () => session;
export const getStatus = () => ({ configured: isConfigured(), session, lastSync, lastError, itemsMissing });
export const onAuth = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((fn) => fn(getStatus()));

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load " + src));
    document.head.appendChild(s);
  });
}

/** True when the URL holds a sign-in result from an email link. */
export function urlHasAuthResult() {
  const h = location.hash || "";
  return /access_token=|error_description=|refresh_token=/.test(h);
}

export async function initSync() {
  if (!isConfigured()) return;
  try {
    await loadScript("vendor/supabase.js");
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        // Implicit flow lets the email link work even if it opens in a different
        // browser than the one that asked for it (common with phone mail apps).
        flowType: "implicit",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

    const hadAuthResult = urlHasAuthResult();
    const authError = hadAuthResult ? new URLSearchParams(location.hash.slice(1)).get("error_description") : null;

    const { data } = await client.auth.getSession();
    session = data.session;
    if (authError) lastError = authError.replace(/\+/g, " ");

    client.auth.onAuthStateChange((event, s) => {
      const wasSignedIn = Boolean(session);
      session = s;
      if (s && !wasSignedIn) syncNow();
      emit();
    });

    onProgress((evt) => {
      if (!session) return;
      if (evt.type === "lesson") pushLessons([evt.id]);
      if (evt.type === "item") queueItem(evt.kind, evt.id);
      if (evt.type === "items") evt.ids.forEach((id) => queueItem(evt.kind, id));
    });

    if (hadAuthResult) {
      history.replaceState(null, "", location.pathname + location.search + "#/account");
    }
    if (session) await syncNow();
    emit();
  } catch (err) {
    lastError = err.message || String(err);
    emit();
  }
}

export async function sendMagicLink(email) {
  if (!client) throw new Error("Sync is not set up yet.");
  const redirect = location.origin + location.pathname;
  const { error } = await client.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirect, shouldCreateUser: true },
  });
  if (error) throw error;
}

export async function verifyCode(email, token) {
  if (!client) throw new Error("Sync is not set up yet.");
  const { data, error } = await client.auth.verifyOtp({ email, token, type: "email" });
  if (error) throw error;
  session = data.session;
  await syncNow();
  emit();
}

export async function signOut() {
  if (!client) return;
  await client.auth.signOut();
  session = null;
  emit();
}

/** Pull server rows, merge them locally, then push the merged result back. */
export async function syncNow() {
  if (!client || !session) return;
  try {
    const { data, error } = await client
      .from("progress")
      .select("lesson_id, best_score, completed_at, updated_at, last_card, quiz_at, quiz_correct");
    if (error) throw error;
    mergeRemote(data || []);
    await pushLessons(Object.keys(getProgress().lessons));
    await syncItems();
    lastSync = new Date();
    lastError = null;
  } catch (err) {
    lastError = err.message || String(err);
  }
  emit();
}

async function pushLessons(ids) {
  if (!client || !session || !ids.length) return;
  const all = getProgress().lessons;
  const rows = ids
    .filter((id) => all[id])
    .map((id) => ({
      user_id: session.user.id,
      lesson_id: id,
      best_score: all[id].bestScore ?? 0,
      completed_at: all[id].completedAt,
      updated_at: all[id].updatedAt || new Date().toISOString(),
      last_card: all[id].lastCard ?? 0,
      quiz_at: all[id].quizAt ?? 0,
      quiz_correct: all[id].quizCorrect ?? 0,
    }));
  if (!rows.length) return;
  const { error } = await client.from("progress").upsert(rows, { onConflict: "user_id,lesson_id" });
  if (error) {
    lastError = error.message;
  } else {
    lastSync = new Date();
    lastError = null;
  }
  emit();
}

/* ------------------------------------------------------------------ reviews, missions, drills */

const isMissingTable = (error) =>
  error && (error.code === "42P01" || error.code === "PGRST205" || /user_items/.test(error.message || ""));

/** Pull user_items, keep the newer copy of each, then push anything this device has that's newer. */
async function syncItems() {
  if (!client || !session) return;
  const { data, error } = await client.from("user_items").select("kind, item_id, data, updated_at");
  if (error) {
    if (isMissingTable(error)) { itemsMissing = true; return; }
    throw error;
  }
  itemsMissing = false;
  mergeRemoteItems(data || []);
  const remote = new Map((data || []).map((r) => [`${r.kind}|${r.item_id}`, new Date(r.updated_at).toISOString()]));
  const rows = itemRows().filter((r) => {
    const at = remote.get(`${r.kind}|${r.item_id}`);
    return !at || r.updated_at > at;
  });
  const err = await pushItemRows(rows);
  if (err) throw err;
}

let pending = new Map();
let timer = null;

/** Batch item changes made close together (like answering a quiz) into one request. */
function queueItem(kind, id) {
  if (itemsMissing) return;
  pending.set(`${kind}|${id}`, [kind, id]);
  clearTimeout(timer);
  timer = setTimeout(flushItems, 800);
}

async function flushItems() {
  const batch = [...pending.values()];
  pending = new Map();
  const rows = batch.map(([kind, id]) => itemRow(kind, id)).filter(Boolean);
  await pushItemRows(rows);
  emit();
}

async function pushItemRows(rows) {
  if (!client || !session || !rows.length) return;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200).map((r) => ({ ...r, user_id: session.user.id }));
    const { error } = await client.from("user_items").upsert(chunk, { onConflict: "user_id,kind,item_id" });
    if (error) {
      if (isMissingTable(error)) { itemsMissing = true; return; }
      lastError = error.message;
      return error;
    }
  }
  lastSync = new Date();
  return null;
}
