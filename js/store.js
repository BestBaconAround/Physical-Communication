// Local progress store. Works with no account; sync.js mirrors it to Supabase.
//
// Shape: { lessons: { [lessonId]: { bestScore: 0-100, completedAt: ISO|null, updatedAt: ISO } } }

const KEY = "rp.progress.v1";
const listeners = new Set();

function safeRead() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { lessons: {} };
    const data = JSON.parse(raw);
    return data && typeof data.lessons === "object" ? data : { lessons: {} };
  } catch {
    return { lessons: {} };
  }
}

let state = safeRead();

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked: keep in memory */ }
}

export function getProgress() { return state; }

export function lessonProgress(id) { return state.lessons[id] || null; }

export function isDone(id) { return Boolean(state.lessons[id]?.completedAt); }

/** Record a finished quiz. Keeps the best score and the first completion time. */
export function recordQuiz(id, score) {
  const now = new Date().toISOString();
  const prev = state.lessons[id];
  const entry = {
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    completedAt: prev?.completedAt || now,
    updatedAt: now,
  };
  state.lessons[id] = entry;
  save();
  listeners.forEach((fn) => fn({ type: "lesson", id, entry }));
  return entry;
}

/** Merge rows from the server into local progress. Returns true if anything changed. */
export function mergeRemote(rows) {
  let changed = false;
  for (const r of rows) {
    const local = state.lessons[r.lesson_id];
    const merged = mergeEntry(local, {
      bestScore: r.best_score ?? 0,
      completedAt: r.completed_at,
      updatedAt: r.updated_at,
    });
    if (JSON.stringify(merged) !== JSON.stringify(local)) {
      state.lessons[r.lesson_id] = merged;
      changed = true;
    }
  }
  if (changed) {
    save();
    listeners.forEach((fn) => fn({ type: "merge" }));
  }
  return changed;
}

export function mergeEntry(a, b) {
  if (!a) return { ...b };
  if (!b) return { ...a };
  const earliest = [a.completedAt, b.completedAt].filter(Boolean).sort()[0] || null;
  const latest = [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() || null;
  return {
    bestScore: Math.max(a.bestScore ?? 0, b.bestScore ?? 0),
    completedAt: earliest,
    updatedAt: latest,
  };
}

export function resetLocal() {
  state = { lessons: {} };
  save();
  listeners.forEach((fn) => fn({ type: "reset" }));
}

export function onProgress(fn) { listeners.add(fn); return () => listeners.delete(fn); }
