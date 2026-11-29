// Local progress store. Works with no account; sync.js mirrors it to Supabase.
//
// Shape:
// {
//   lessons: { [lessonId]: {
//     bestScore: 0-100, completedAt: ISO|null, updatedAt: ISO,
//     lastCard: card index you were on, quizAt: next quiz question, quizCorrect: right answers so far
//   } },
//   // Everything below syncs through the user_items table, one row per item.
//   reviews:  { ["<lessonId>:<question index>"]: { box: 0-5, due: "YYYY-MM-DD", lapses, seen, last: "YYYY-MM-DD", updatedAt } },
//   missions: { [lessonId]: { doneAt: ISO|null, note: string, updatedAt } },
//   drills:   { [drillSetId]: { best: 0-100, runs, lastAt: ISO, updatedAt } },
// }
// An entry with no completedAt is a lesson in progress.

const KEY = "rp.progress.v1";
const listeners = new Set();

/** Item kinds that sync as rows of user_items. */
export const ITEM_KINDS = ["reviews", "missions", "drills"];
const KIND_TO_ROW = { reviews: "review", missions: "mission", drills: "drill" };
const ROW_TO_KIND = { review: "reviews", mission: "missions", drill: "drills" };

const empty = () => ({ lessons: {}, reviews: {}, missions: {}, drills: {} });

function safeRead() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const data = JSON.parse(raw);
    if (!data || typeof data.lessons !== "object") return empty();
    for (const k of ITEM_KINDS) if (!data[k] || typeof data[k] !== "object") data[k] = {};
    return data;
  } catch {
    return empty();
  }
}

let state = safeRead();

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage blocked: keep in memory */ }
}

const emit = (evt) => listeners.forEach((fn) => fn(evt));

export function getProgress() { return state; }

export function lessonProgress(id) { return state.lessons[id] || null; }

export function isDone(id) { return Boolean(state.lessons[id]?.completedAt); }

const blank = () => ({ bestScore: 0, completedAt: null, updatedAt: null, lastCard: 0, quizAt: 0, quizCorrect: 0 });

function update(id, changes) {
  const prev = state.lessons[id];
  const entry = { ...blank(), ...prev, ...changes, updatedAt: new Date().toISOString() };
  state.lessons[id] = entry;
  save();
  emit({ type: "lesson", id, entry });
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

/* ------------------------------------------------------------------ dates */

/** Today's date in the learner's own time zone, as YYYY-MM-DD. */
export function today(now = new Date()) {
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, "0"), d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return today(new Date(y, m - 1, d + n));
}

/* ------------------------------------------------------------------ spaced review */

// Leitner boxes. A right answer moves a question up one box and spaces it further out.
// A wrong answer sends it back to box 0, to come back tomorrow.
export const INTERVALS = [1, 3, 7, 14, 30, 60]; // days until the next review, by box

function setItem(kind, id, entry) {
  state[kind][id] = { ...entry, updatedAt: new Date().toISOString() };
  save();
  emit({ type: "item", kind, id, entry: state[kind][id] });
  return state[kind][id];
}

/** Record an answer to a quiz question (from a lesson quiz or a review) and reschedule it. */
export function recordAnswer(qid, correct) {
  const prev = state.reviews[qid];
  const now = today();
  let box;
  if (!prev) box = correct ? 1 : 0;
  else box = correct ? Math.min((prev.box ?? 0) + 1, INTERVALS.length - 1) : 0;
  return setItem("reviews", qid, {
    box,
    due: addDays(now, INTERVALS[box]),
    lapses: (prev?.lapses ?? 0) + (correct ? 0 : 1),
    seen: (prev?.seen ?? 0) + 1,
    last: now,
  });
}

/**
 * Put a finished lesson's questions into the review deck if they aren't there yet
 * (lessons finished before spaced review existed). Spread over a few days so it doesn't pile up.
 */
export function seedReviews(lessonId, questionCount) {
  const ids = Array.from({ length: questionCount }, (_, i) => `${lessonId}:${i}`);
  if (ids.some((id) => state.reviews[id])) return false;
  const now = today();
  // An old timestamp, so a real answer synced from another device always wins over a seed.
  const stamp = "2000-01-01T00:00:00.000Z";
  ids.forEach((id, i) => {
    state.reviews[id] = { box: 1, due: addDays(now, i % 3), lapses: 0, seen: 0, last: null, updatedAt: stamp };
  });
  save();
  emit({ type: "items", kind: "reviews", ids });
  return true;
}

/** Review questions that are due today or earlier: missed ones first, then the most overdue. */
export function dueReviews(validIds, on = today()) {
  return Object.entries(state.reviews)
    .filter(([id, r]) => validIds.has(id) && r.due <= on)
    .sort(([, a], [, b]) => (a.box - b.box) || a.due.localeCompare(b.due))
    .map(([id]) => id);
}

/** The next date anything is due, or null. */
export function nextReviewDate(validIds) {
  let next = null;
  for (const [id, r] of Object.entries(state.reviews)) {
    if (validIds.has(id) && (!next || r.due < next)) next = r.due;
  }
  return next;
}

export function reviewedToday(validIds) {
  const now = today();
  return Object.entries(state.reviews).filter(([id, r]) => validIds.has(id) && r.last === now).length;
}

/* ------------------------------------------------------------------ missions and drills */

export function mission(lessonId) { return state.missions[lessonId] || null; }

export function saveMission(lessonId, { done, note }) {
  const prev = state.missions[lessonId];
  return setItem("missions", lessonId, {
    doneAt: done ? prev?.doneAt || new Date().toISOString() : null,
    note: String(note ?? prev?.note ?? "").slice(0, 1000),
  });
}

export function drillStats(setId) { return state.drills[setId] || null; }

export function recordDrill(setId, score) {
  const prev = state.drills[setId];
  return setItem("drills", setId, {
    best: Math.max(prev?.best ?? 0, score),
    runs: (prev?.runs ?? 0) + 1,
    lastAt: new Date().toISOString(),
  });
}

/* ------------------------------------------------------------------ sync helpers */

/** Every synced item as a row for user_items. */
export function itemRows() {
  const rows = [];
  for (const kind of ITEM_KINDS) {
    for (const [id, e] of Object.entries(state[kind])) {
      const { updatedAt, ...data } = e;
      rows.push({ kind: KIND_TO_ROW[kind], item_id: id, data, updated_at: updatedAt || new Date().toISOString() });
    }
  }
  return rows;
}

export function itemRow(kind, id) {
  const e = state[kind]?.[id];
  if (!e) return null;
  const { updatedAt, ...data } = e;
  return { kind: KIND_TO_ROW[kind], item_id: id, data, updated_at: updatedAt || new Date().toISOString() };
}

/** Merge user_items rows from the server. The newer copy of each item wins. Returns true if anything changed. */
export function mergeRemoteItems(rows) {
  let changed = false;
  for (const r of rows) {
    const kind = ROW_TO_KIND[r.kind];
    if (!kind || !r.item_id || typeof r.data !== "object" || !r.data) continue;
    const local = state[kind][r.item_id];
    const remoteAt = new Date(r.updated_at).toISOString();
    if (!local || remoteAt > (local.updatedAt || "")) {
      state[kind][r.item_id] = { ...r.data, updatedAt: remoteAt };
      changed = true;
    }
  }
  if (changed) {
    save();
    emit({ type: "merge" });
  }
  return changed;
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
    emit({ type: "merge" });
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
  state = empty();
  save();
  emit({ type: "reset" });
}

export function onProgress(fn) { listeners.add(fn); return () => listeners.delete(fn); }
