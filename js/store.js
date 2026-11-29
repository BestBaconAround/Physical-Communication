// Local progress store. Works with no account; sync.js mirrors it to Supabase.
//
// Shape: { lessons: { [lessonId]: {
//   bestScore: 0-100, completedAt: ISO|null, updatedAt: ISO,
//   lastCard: card index you were on, quizAt: next quiz question, quizCorrect: right answers so far
// } } }
// An entry with no completedAt is a lesson in progress.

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

const blank = () => ({ bestScore: 0, completedAt: null, updatedAt: null, lastCard: 0, quizAt: 0, quizCorrect: 0 });

function update(id, changes) {
  const prev = state.lessons[id];
  const entry = { ...blank(), ...prev, ...changes, updatedAt: new Date().toISOString() };
  state.lessons[id] = entry;
  save();
  listeners.forEach((fn) => fn({ type: "lesson", id, entry }));
  return entry;
}

/** Remember which card of a lesson you're on, so you can pick up where you left off. */
export function recordCard(id, card) {
  if (state.lessons[id]?.lastCard === card) return state.lessons[id];
  return update(id, { lastCard: card });
}

/** Remember quiz progress after each answer: the next question and how many were right. */
export function recordQuizStep(id, quizAt, quizCorrect) {
  return update(id, { quizAt, quizCorrect });
}

/** Record a finished quiz. Keeps the best score and the first completion time, and clears the quiz position. */
export function recordQuiz(id, score) {
  const prev = state.lessons[id];
  return update(id, {
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    completedAt: prev?.completedAt || new Date().toISOString(),
    quizAt: 0,
    quizCorrect: 0,
  });
}

/** The in-progress lesson you touched most recently, if any. */
export function lastStartedLesson() {
  let best = null;
  for (const [id, e] of Object.entries(state.lessons)) {
    if (e.completedAt) continue;
    if (!best || (e.updatedAt || "") > (state.lessons[best].updatedAt || "")) best = id;
  }
  return best;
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
      lastCard: r.last_card ?? 0,
      quizAt: r.quiz_at ?? 0,
      quizCorrect: r.quiz_correct ?? 0,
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
  // Where you are in the lesson comes from whichever device was used last.
  const newer = (b.updatedAt || "") > (a.updatedAt || "") ? b : a;
  return {
    bestScore: Math.max(a.bestScore ?? 0, b.bestScore ?? 0),
    completedAt: earliest,
    updatedAt: latest,
    lastCard: newer.lastCard ?? 0,
    quizAt: newer.quizAt ?? 0,
    quizCorrect: newer.quizCorrect ?? 0,
  };
}

export function resetLocal() {
  state = { lessons: {} };
  save();
  listeners.forEach((fn) => fn({ type: "reset" }));
}

export function onProgress(fn) { listeners.add(fn); return () => listeners.delete(fn); }
