// Reading People — app shell, router and views.
import {
  getProgress, isDone, lessonProgress, recordQuiz, recordCard, recordQuizStep, lastStartedLesson, onProgress, resetLocal,
  recordAnswer, seedReviews, dueReviews, nextReviewDate, reviewedToday, today, addDays,
  mission, saveMission, drillStats, recordDrill,
} from "./store.js";
import * as sync from "./sync.js";

const main = document.getElementById("main");
const course = { modules: [], lessons: new Map(), photos: [], drills: [] };

/* ------------------------------------------------------------------ helpers */

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Tiny Markdown: paragraphs, - lists, 1. lists, **bold**, *italic*, [link](url). */
function md(src) {
  if (!src) return "";
  const inline = (t) => esc(t)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const blocks = String(src).trim().split(/\n\s*\n/);
  return blocks.map((b) => {
    const lines = b.split("\n");
    if (lines.every((l) => /^\s*-\s+/.test(l))) {
      return "<ul>" + lines.map((l) => `<li>${inline(l.replace(/^\s*-\s+/, ""))}</li>`).join("") + "</ul>";
    }
    if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) {
      return "<ol>" + lines.map((l) => `<li>${inline(l.replace(/^\s*\d+\.\s+/, ""))}</li>`).join("") + "</ol>";
    }
    return `<p>${lines.map(inline).join("<br>")}</p>`;
  }).join("");
}

const ICONS = {
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  bubble: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 12h.01M12 12h.01M15 12h.01"/>',
  chat: '<path d="M3 5h12v8H8l-4 3v-3H3z"/><path d="M18 9h3v8h-1v3l-4-3h-6v-2"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  heart: '<path d="M12 20s-7-4.5-9-9a4.5 4.5 0 0 1 9-3 4.5 4.5 0 0 1 9 3c-2 4.5-9 9-9 9z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2A5 5 0 0 1 21.5 19"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.9-3.9L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.9 3.9L21 15"/><path d="M21 20v-5h-5"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.eye}</svg>`;
const chev = '<svg class="chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const backArrow = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

function toast(msg) {
  const t = document.querySelector(".toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, 2600);
}

function setView(html, title) {
  main.innerHTML = html;
  document.title = title ? `${title} · Reading People` : "Reading People";
  window.scrollTo(0, 0);
}

const allLessonIds = () => course.modules.flatMap((m) => m.lessons);
const moduleOf = (lessonId) => course.modules.find((m) => m.lessons.includes(lessonId));
const moduleDone = (m) => m.lessons.filter(isDone).length;

function nextLessonId() {
  return allLessonIds().find((id) => !isDone(id)) || null;
}

function ring(pct) {
  const r = 48, c = 2 * Math.PI * r;
  return `<svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true">
    <circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--line)" stroke-width="10"/>
    <circle cx="56" cy="56" r="${r}" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct / 100)}"/></svg>`;
}

function figureHtml(f) {
  if (!f) return "";
  const credit = f.credit ? `<span class="credit">${f.creditUrl ? `<a href="${esc(f.creditUrl)}" target="_blank" rel="noopener">${esc(f.credit)}</a>` : esc(f.credit)}${f.license ? `, ${esc(f.license)}` : ""}</span>` : "";
  return `<figure class="figure"><img src="${esc(f.src)}" alt="${esc(f.alt)}" loading="lazy">${f.caption || credit ? `<figcaption>${esc(f.caption || "")}${credit}</figcaption>` : ""}</figure>`;
}

/** Click-to-load YouTube embed (privacy-enhanced mode). Always keeps a plain link as fallback. */
function videoHtml(v) {
  if (!v || !/^[\w-]{11}$/.test(v.id)) return "";
  const watch = `https://www.youtube.com/watch?v=${v.id}`;
  return `<section class="video card" aria-label="Optional video">
    <p class="eyebrow">Optional video · ${esc(v.duration || "")}</p>
    <h3>${esc(v.title)}</h3>
    <p class="small muted">${esc(v.speaker && v.speaker !== v.channel ? v.speaker + " · " : "")}${esc(v.channel)}</p>
    <button class="video__frame" data-yt="${esc(v.id)}" aria-label="Play video: ${esc(v.title)}">
      <img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy" onerror="this.remove()">
      <span class="video__play" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span>
    </button>
    ${v.note ? `<p class="small" style="margin-top:12px">${esc(v.note)}</p>` : ""}
    <p class="small" style="margin:0"><a href="${watch}" target="_blank" rel="noopener">Watch on YouTube</a></p>
  </section>`;
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-yt]");
  if (!btn) return;
  const id = btn.dataset.yt;
  const iframe = document.createElement("iframe");
  iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
  iframe.title = btn.getAttribute("aria-label") || "Video";
  iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.className = "video__iframe";
  btn.replaceWith(iframe);
});

const CALLOUT_TITLES = { myth: "Myth vs. fact", science: "The science", try: "Try this", caution: "Keep in mind" };
function calloutHtml(c) {
  if (!c) return "";
  return `<div class="callout callout--${esc(c.kind)}"><h4>${esc(c.title || CALLOUT_TITLES[c.kind] || "")}</h4>${md(c.body)}</div>`;
}

/* ------------------------------------------------------------------ daily refresher */

function dailyRefresher() {
  const done = allLessonIds().filter(isDone);
  const pool = (done.length ? done : allLessonIds().slice(0, 2))
    .flatMap((id) => (course.lessons.get(id)?.takeaways || []).map((t) => ({ t, id })));
  if (!pool.length) return "";
  const day = Math.floor(Date.now() / 86400000);
  const pick = pool[day % pool.length];
  const lesson = course.lessons.get(pick.id);
  return `<aside class="refresher" aria-label="Today's refresher">
    <p class="eyebrow">Today's refresher</p>
    <p>${esc(pick.t)}</p>
    <p class="refresher__from">From <a href="#/lesson/${esc(pick.id)}">${esc(lesson.title)}</a></p>
  </aside>`;
}

/** Today's practice on the home page: the review, and the mission to try next. Hidden until a lesson is done. */
function todayStrip() {
  const s = reviewStatus();
  if (!s.deck) return "";
  const active = activeMissionId();
  return `<div class="section-title"><h2>Today</h2><a class="small" href="#/practice">All practice</a></div>
    <div class="today">
      ${reviewCardHtml(s)}
      ${active ? missionCard(active, { compact: true }) : ""}
    </div>`;
}

/* ------------------------------------------------------------------ views */

function viewHome() {
  const ids = allLessonIds();
  const done = ids.filter(isDone).length;
  const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
  const started = lastStartedLesson();
  const next = (started && course.lessons.has(started) && started) || nextLessonId();
  const nextLesson = next && course.lessons.get(next);
  const cta = nextLesson
    ? `<a class="btn" href="#/lesson/${esc(next)}">${done || started ? "Continue" : "Start"}: ${esc(nextLesson.title)}</a>`
    : `<a class="btn btn--ghost" href="#/module/${esc(course.modules[0].id)}">Review any lesson</a>`;

  const modules = course.modules.map((m) => {
    const d = moduleDone(m), n = m.lessons.length;
    return `<li><a class="module-card" href="#/module/${esc(m.id)}" style="--mod:${esc(m.color)}">
      <span class="module-icon">${icon(m.icon)}</span>
      <span>
        <h3>${esc(m.title)}</h3>
        <p>${esc(m.tagline)}</p>
        <span class="bar"><span style="width:${n ? (d / n) * 100 : 0}%"></span></span>
        <span class="module-meta"><span>${d}/${n} lessons</span><span>${n * 5} min</span></span>
      </span></a></li>`;
  }).join("");

  setView(`
    <section class="hero">
      <div>
        <p class="eyebrow">Your private course</p>
        <h1>Read people, not myths.</h1>
        <p class="lede">Five-minute lessons on body language, honesty, trust, emotion and influence, built on what the research actually shows. Each one ends with a quick quiz.</p>
      </div>
      <div class="card hero-card">
        <div class="progress-ring">${ring(pct)}<div class="progress-ring__label"><span>${pct}%<small>${done} of ${ids.length}</small></span></div></div>
        <div>
          <p class="eyebrow">${done ? "Keep going" : "Begin here"}</p>
          ${cta}
        </div>
      </div>
    </section>
    ${todayStrip()}
    ${dailyRefresher()}
    <div class="section-title"><h2>Modules</h2><span class="muted small">v1 · starter lessons</span></div>
    <ul class="modules">${modules}</ul>
  `);
}

function viewModule(id) {
  const m = course.modules.find((x) => x.id === id);
  if (!m) return viewNotFound();
  const items = m.lessons.map((lid, i) => {
    const l = course.lessons.get(lid);
    const p = lessonProgress(lid);
    return `<li><a class="lesson-item ${p?.completedAt ? "is-done" : ""}" href="#/lesson/${esc(lid)}">
      <span class="lesson-num">${p?.completedAt ? "✓" : i + 1}</span>
      <span><h3>${esc(l.title)}</h3><p>${l.minutes} min · ${l.quiz.length} quiz questions${p?.completedAt ? ` · best ${p.bestScore}%` : p ? " · in progress" : ""}</p></span>
      ${chev}</a></li>`;
  }).join("");
  setView(`
    <a class="backlink" href="#/">${backArrow} All modules</a>
    <div class="module-head" style="--mod:${esc(m.color)}">
      <span class="module-icon">${icon(m.icon)}</span>
      <div><p class="eyebrow">Module</p><h1 style="margin:0">${esc(m.title)}</h1></div>
    </div>
    <p class="lede">${esc(m.description || m.tagline)}</p>
    <ul class="lesson-list">${items}</ul>
    <p class="coming-soon">More lessons in this module are planned for later versions.</p>
  `, m.title);
}

function viewLesson(id, cardIndex) {
  const l = course.lessons.get(id);
  if (!l) return viewNotFound();
  const m = moduleOf(id);
  const total = l.cards.length + 1; // +1 for the takeaways screen
  const saved = lessonProgress(id);
  // No card in the link: resume where you left off (unless the lesson is finished).
  if (cardIndex == null) cardIndex = saved && !saved.completedAt ? saved.lastCard || 0 : 0;
  const i = Math.max(0, Math.min(cardIndex, total - 1));
  recordCard(id, i);
  const steps = Array.from({ length: total }, (_, k) => `<span class="${k <= i ? "on" : ""}"></span>`).join("");

  let body;
  if (i < l.cards.length) {
    const c = l.cards[i];
    body = `<article class="lesson-card card">
      ${i === 0 ? `<p class="eyebrow">${esc(m.title)}</p><h1>${esc(l.title)}</h1>` : ""}
      ${c.heading ? `<h2>${esc(c.heading)}</h2>` : ""}
      ${c.figure && c.figureFirst ? figureHtml(c.figure) : ""}
      <div class="body">${md(c.body)}</div>
      ${c.figure && !c.figureFirst ? figureHtml(c.figure) : ""}
      ${calloutHtml(c.callout)}
    </article>`;
  } else {
    body = `<article class="lesson-card card">
      <p class="eyebrow">Recap</p>
      <h2>Remember these three things</h2>
      <ul class="takeaways">${l.takeaways.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      <p class="muted">Next: a ${l.quiz.length}-question quiz. It takes about a minute.</p>
    </article>
    ${l.mission ? `<aside class="refresher mission-teaser"><p class="eyebrow">Your real-world mission</p><p><strong>${esc(l.mission.title)}.</strong> ${esc(l.mission.task)}</p><p class="refresher__from">It unlocks on your Practice page when you finish the quiz.</p></aside>` : ""}
    ${videoHtml(l.video)}`;
  }

  const prev = i > 0 ? `<a class="btn btn--ghost" href="#/lesson/${esc(id)}/${i - 1}">Back</a>` : `<a class="btn btn--ghost" href="#/module/${esc(m.id)}">Exit</a>`;
  const next = i < total - 1
    ? `<a class="btn" href="#/lesson/${esc(id)}/${i + 1}">Next</a>`
    : `<a class="btn" href="#/quiz/${esc(id)}">${saved?.quizAt > 0 && saved.quizAt < l.quiz.length ? `Resume the quiz (question ${saved.quizAt + 1})` : "Start the quiz"}</a>`;

  setView(`
    <div class="reader-top">
      <div class="steps" aria-hidden="true">${steps}</div>
      <div class="reader-meta"><a href="#/module/${esc(m.id)}">${backArrow.replace('width="18" height="18"', 'width="14" height="14" style="display:inline;vertical-align:-2px"')} ${esc(m.title)}</a><span>${i + 1} / ${total}</span></div>
    </div>
    ${body}
    <nav class="reader-nav" aria-label="Lesson">${prev}${next}</nav>
  `, l.title);
}

/* ------------------------------------------------------------------ question engine */

const TYPE_LABEL = { mc: "Multiple choice", scenario: "Scenario", spot: "Spot the cue", truefalse: "True or false", baseline: "Baseline spotting" };

function questionInner(q) {
  let inner = "";
  if (q.type === "scenario") inner += `<div class="scenario-box">${md(q.setup)}</div>`;
  if (q.type === "baseline") inner += `<div class="scenario-box baseline-person"><p class="eyebrow">Their baseline</p>${md(q.setup)}</div>`;
  if (q.image && q.type !== "spot") inner += figureHtml(q.image);
  inner += `<p class="prompt">${esc(q.prompt)}</p>`;
  if (q.type === "spot") {
    inner += `<div class="spot" role="button" tabindex="0" aria-label="${esc(q.image.alt)}. Tap the cue.">
      <img src="${esc(q.image.src)}" alt="${esc(q.image.alt)}"></div>
      <p class="spot-hint">Tap the picture where you see it.</p>`;
    if (q.image.credit) inner += `<p class="spot-hint">${esc(q.image.credit)}</p>`;
  } else if (q.type === "baseline") {
    inner += `<ol class="options timeline">${q.moments.map((m, k) => `<li><button class="option option--moment" data-k="${k}">
      <span class="moment-t">${esc(m.t)}</span>
      <span class="moment-body"><strong>${esc(m.topic)}</strong><span>${esc(m.cues)}</span></span></button></li>`).join("")}</ol>`;
  } else {
    const opts = q.type === "truefalse" ? ["True", "False"] : q.options;
    inner += `<ul class="options">${opts.map((o, k) => `<li><button class="option" data-k="${k}"><span class="key">${String.fromCharCode(65 + k)}</span><span>${esc(o)}</span></button></li>`).join("")}</ul>`;
  }
  return inner;
}

/** Wire up answering. Calls onAnswer(correct, chosenIndex) once. */
function wireQuestion(root, q, onAnswer) {
  let answered = false;
  if (q.type === "spot") {
    const box = root.querySelector(".spot");
    const handle = (xPct, yPct) => {
      if (answered) return;
      answered = true;
      const h = q.hotspot;
      const ok = xPct >= h.x && xPct <= h.x + h.w && yPct >= h.y && yPct <= h.y + h.h;
      const mk = document.createElement("span");
      mk.className = "spot-marker" + (ok ? " ok" : "");
      mk.style.left = xPct + "%"; mk.style.top = yPct + "%";
      box.appendChild(mk);
      if (!ok) {
        const z = document.createElement("span");
        z.className = "spot-zone";
        Object.assign(z.style, { left: h.x + "%", top: h.y + "%", width: h.w + "%", height: h.h + "%" });
        box.appendChild(z);
      }
      box.classList.add("is-locked");
      onAnswer(ok, null);
    };
    box.addEventListener("click", (e) => {
      const r = box.getBoundingClientRect();
      handle(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    });
    box.addEventListener("keydown", (e) => {
      // Keyboard users: Enter reveals the answer (counts as a miss).
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handle(-1, -1); }
    });
    return;
  }
  const correctK = q.type === "truefalse" ? (q.answer ? 0 : 1) : q.answer;
  root.querySelectorAll(".option").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (answered) return;
      answered = true;
      const k = Number(btn.dataset.k);
      root.querySelectorAll(".option").forEach((b) => {
        const bk = Number(b.dataset.k);
        b.disabled = true;
        if (bk === correctK) b.classList.add("is-correct");
        else if (bk === k) b.classList.add("is-wrong");
        else b.classList.add("is-dim");
      });
      onAnswer(k === correctK, k);
    });
  });
}

/**
 * Show a run of questions one at a time.
 * opts: items, start, correct, label(i, q) for the top-right text, exitHref/exitLabel,
 *       title, onAnswer(i, ok), onFinish(correct), afterFeedback(i, q) → extra HTML
 */
function runQuestions(opts) {
  const st = { i: opts.start || 0, correct: opts.correct || 0 };
  const n = opts.items.length;
  const render = () => {
    if (st.i >= n) return opts.onFinish(st.correct);
    const q = opts.items[st.i];
    const steps = opts.items.map((_, k) => `<span class="${k < st.i ? "on" : ""}"></span>`).join("");
    setView(`
      <div class="reader-top">
        <div class="steps" aria-hidden="true">${steps}</div>
        <div class="reader-meta"><span class="quiz-type">${esc(TYPE_LABEL[q.type] || "Question")}</span><span>${esc(opts.label ? opts.label(st.i, q) : `Question ${st.i + 1} of ${n}`)}</span></div>
      </div>
      <section class="quiz-q card">${questionInner(q)}<div class="fb-slot"></div></section>
      <nav class="reader-nav" aria-label="Questions"><a class="btn btn--ghost" href="${esc(opts.exitHref)}">${esc(opts.exitLabel)}</a><button class="btn next-q" disabled>${st.i === n - 1 ? "See result" : "Next question"}</button></nav>
    `, opts.title);
    main.querySelector(".next-q").addEventListener("click", () => { st.i++; render(); });
    wireQuestion(main.querySelector(".quiz-q"), q, (ok, chosen) => {
      if (ok) st.correct++;
      opts.onAnswer?.(st.i, ok, st.correct);
      const why = q.why && chosen != null && q.why[chosen] ? q.why[chosen] : "";
      const slot = main.querySelector(".fb-slot");
      slot.innerHTML = `<div class="feedback ${ok ? "ok" : "no"}" role="status">
        <h4>${ok ? "Correct" : "Not quite"}</h4>${why && !ok ? md(why) : ""}${md(q.explain)}</div>${opts.afterFeedback ? opts.afterFeedback(st.i, q, ok) : ""}`;
      main.querySelector(".next-q").disabled = false;
      setTimeout(() => slot.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    });
  };
  render();
}

/* ------------------------------------------------------------------ lesson quiz */

const qid = (lessonId, i) => `${lessonId}:${i}`;

function viewQuiz(id, fresh = false) {
  const l = course.lessons.get(id);
  if (!l) return viewNotFound();
  const m = moduleOf(id);
  let start = 0, correct = 0;
  // Pick up a quiz you left partway through, unless you asked to retake it.
  const saved = lessonProgress(id);
  if (fresh) {
    if (saved?.quizAt) recordQuizStep(id, 0, 0);
  } else if (saved?.quizAt > 0 && saved.quizAt < l.quiz.length) {
    start = saved.quizAt;
    correct = Math.min(saved.quizCorrect || 0, saved.quizAt);
  }

  runQuestions({
    items: l.quiz,
    start, correct,
    title: `Quiz: ${l.title}`,
    exitHref: `#/lesson/${id}`, exitLabel: "Lesson",
    onAnswer: (i, ok, soFar) => {
      recordAnswer(qid(id, i), ok);
      if (i + 1 < l.quiz.length) recordQuizStep(id, i + 1, soFar);
    },
    onFinish: (right) => {
      const score = Math.round((right / l.quiz.length) * 100);
      const prevBest = lessonProgress(id)?.bestScore ?? null;
      recordQuiz(id, score);
      const nextId = nextLessonId();
      const verdict = score === 100 ? "Perfect." : score >= 70 ? "Nicely done." : "Good start. Your daily review will bring the missed ones back.";
      setView(`
        <section class="card result">
          <p class="eyebrow">${esc(l.title)}</p>
          <div class="score">${score}%</div>
          <p class="lede">${right} of ${l.quiz.length} correct. ${verdict}</p>
          ${prevBest != null && score > prevBest ? `<p class="pill pill--done">New best score</p>` : ""}
          <div class="row">
            <a class="btn btn--ghost" href="#/quiz/${esc(id)}?again=${Date.now()}">Retake quiz</a>
            ${nextId ? `<a class="btn" href="#/lesson/${esc(nextId)}">Next lesson</a>` : `<a class="btn" href="#/">Back to course</a>`}
          </div>
          <p class="small muted" style="margin-top:16px"><a href="#/module/${esc(m.id)}">Back to ${esc(m.title)}</a></p>
        </section>
        ${missionCard(id)}
      `, `Result: ${l.title}`);
    },
  });
}

/* ------------------------------------------------------------------ spaced review */

const REVIEW_SIZE = 5;

function allQuestionIds() {
  const ids = new Set();
  for (const id of allLessonIds()) course.lessons.get(id).quiz.forEach((_, i) => ids.add(qid(id, i)));
  return ids;
}

function questionById(id) {
  const cut = id.lastIndexOf(":");
  const l = course.lessons.get(id.slice(0, cut));
  return l?.quiz[Number(id.slice(cut + 1))] || null;
}

/** Lessons finished before spaced review existed get their questions added to the deck. */
function seedFinishedLessons() {
  for (const id of allLessonIds()) if (isDone(id)) seedReviews(id, course.lessons.get(id).quiz.length);
}

function niceDate(dateStr) {
  if (!dateStr) return "";
  const t = today();
  if (dateStr <= t) return "today";
  if (dateStr === addDays(t, 1)) return "tomorrow";
  const [y, mo, d] = dateStr.split("-").map(Number);
  return new Date(y, mo - 1, d).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

function reviewStatus() {
  const valid = allQuestionIds();
  const due = dueReviews(valid);
  return { valid, due, ready: Math.min(due.length, REVIEW_SIZE), next: nextReviewDate(valid), doneToday: reviewedToday(valid), deck: Object.keys(getProgress().reviews).filter((id) => valid.has(id)).length };
}

function viewReview() {
  const s = reviewStatus();
  if (!s.due.length) {
    return setView(`
      <a class="backlink" href="#/practice">${backArrow} Practice</a>
      <section class="card result">
        <p class="eyebrow">Daily review</p>
        <h1>${s.deck ? "All caught up" : "Nothing to review yet"}</h1>
        <p class="lede">${s.deck ? `Your next review is ${esc(niceDate(s.next))}.` : "Finish a lesson quiz and its questions join your review deck."}</p>
        <div class="row"><a class="btn" href="#/practice">Back to practice</a></div>
      </section>`, "Daily review");
  }
  const ids = s.due.slice(0, REVIEW_SIZE);
  const items = ids.map(questionById);
  runQuestions({
    items,
    title: "Daily review",
    exitHref: "#/practice", exitLabel: "Stop",
    label: (i) => `Review ${i + 1} of ${items.length}`,
    afterFeedback: (i) => {
      const lessonId = ids[i].slice(0, ids[i].lastIndexOf(":"));
      const l = course.lessons.get(lessonId);
      return `<p class="small muted review-from">From <a href="#/lesson/${esc(lessonId)}/0">${esc(l.title)}</a></p>`;
    },
    onAnswer: (i, ok) => recordAnswer(ids[i], ok),
    onFinish: (right) => {
      const after = reviewStatus();
      setView(`
        <section class="card result">
          <p class="eyebrow">Daily review</p>
          <div class="score">${right}/${items.length}</div>
          <p class="lede">${right === items.length ? "All correct. Those questions move further out." : "Missed ones come back tomorrow. Right answers wait longer each time."}</p>
          <div class="row">
            ${after.due.length ? `<a class="btn btn--ghost" href="#/review?more=${Date.now()}">${after.ready} more</a>` : ""}
            <a class="btn" href="#/practice">Done</a>
          </div>
          <p class="small muted" style="margin-top:16px">${after.due.length ? `${after.due.length} more ${after.due.length === 1 ? "is" : "are"} due, but you've done today's set. Stopping here is fine.` : `Next review: ${esc(niceDate(after.next))}.`}</p>
        </section>`, "Review done");
    },
  });
}

/* ------------------------------------------------------------------ drills */

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

function viewDrill(setId) {
  const set = course.drills.find((d) => d.id === setId);
  if (!set) return viewNotFound();
  // Shuffle the answer options too, so the right answer isn't always in the same spot.
  const items = shuffle(set.items).slice(0, set.perRun || 6).map((q) => {
    if (q.type !== "mc" || q.fixedOrder) return q;
    const order = shuffle(q.options.map((_, k) => k));
    return { ...q, options: order.map((k) => q.options[k]), answer: order.indexOf(q.answer) };
  });
  runQuestions({
    items,
    title: set.title,
    exitHref: "#/practice", exitLabel: "Stop",
    label: (i) => `Round ${i + 1} of ${items.length}`,
    onFinish: (right) => {
      const score = Math.round((right / items.length) * 100);
      const prevBest = drillStats(set.id)?.best ?? null;
      recordDrill(set.id, score);
      setView(`
        <section class="card result">
          <p class="eyebrow">${esc(set.title)}</p>
          <div class="score">${right}/${items.length}</div>
          <p class="lede">${score === 100 ? "Sharp eyes." : score >= 60 ? "Good reads." : "Reps make this easier. Each run mixes up new examples."}</p>
          ${prevBest != null && score > prevBest ? `<p class="pill pill--done">New best</p>` : ""}
          <div class="row">
            <a class="btn btn--ghost" href="#/drill/${esc(set.id)}?again=${Date.now()}">Run again</a>
            <a class="btn" href="#/practice">Done</a>
          </div>
        </section>`, `${set.title}: result`);
    },
  });
}

/* ------------------------------------------------------------------ missions */

/** The mission to suggest now: from the most recently finished lesson whose mission isn't done. */
function activeMissionId() {
  const done = allLessonIds()
    .filter((id) => isDone(id) && course.lessons.get(id).mission && !mission(id)?.doneAt)
    .sort((a, b) => (lessonProgress(b).completedAt || "").localeCompare(lessonProgress(a).completedAt || ""));
  return done[0] || null;
}

function missionCard(lessonId, { compact = false } = {}) {
  const l = course.lessons.get(lessonId);
  const ms = l?.mission;
  if (!ms) return "";
  const saved = mission(lessonId);
  return `<section class="mission card${compact ? " mission--compact" : ""}">
    <p class="eyebrow">${saved?.doneAt ? "Mission done ✓" : "Real-world mission"}</p>
    <h3>${esc(ms.title)}</h3>
    ${compact ? `<p class="small muted" style="margin:0 0 12px">${esc(ms.task.length > 120 ? ms.task.slice(0, 117).replace(/\s+\S*$/, "") + "…" : ms.task)}</p>` : `<p>${esc(ms.task)}</p>`}
    <a class="btn btn--sm ${saved?.doneAt ? "btn--ghost" : ""}" href="#/mission/${esc(lessonId)}">${saved?.doneAt ? "See your note" : compact ? "Open mission" : "Log it when you've tried it"}</a>
  </section>`;
}

function viewMission(lessonId) {
  const l = course.lessons.get(lessonId);
  if (!l?.mission) return viewNotFound();
  const ms = l.mission;
  const saved = mission(lessonId);
  setView(`
    <a class="backlink" href="#/missions">${backArrow} Missions</a>
    <section class="card stack">
      <p class="eyebrow">Real-world mission · ${esc(l.title)}</p>
      <h1 style="margin:0">${esc(ms.title)}</h1>
      <p class="lede" style="margin:0">${esc(ms.task)}</p>
      <form class="form" data-form="mission">
        <div class="field"><label for="note">${esc(ms.prompt)} <span class="muted">(optional)</span></label>
        <textarea class="input textarea" id="note" maxlength="1000" rows="5" placeholder="A sentence or two is plenty.">${esc(saved?.note || "")}</textarea></div>
        <label class="check"><input type="checkbox" name="done" ${saved?.doneAt ? "checked" : ""}> I tried this mission</label>
        <button class="btn btn--block" type="submit">Save</button>
      </form>
      <p class="small muted" style="margin:0">Notes stay private to you. They save on this device and sync to your account if you're signed in.</p>
    </section>
  `, ms.title);
  main.querySelector('[data-form="mission"]').addEventListener("submit", (e) => {
    e.preventDefault();
    saveMission(lessonId, { done: e.target.done.checked, note: e.target.note.value.trim() });
    toast(e.target.done.checked ? "Mission saved" : "Note saved");
    location.hash = "#/missions";
  });
}

function viewMissions() {
  const unlocked = allLessonIds().filter((id) => isDone(id) && course.lessons.get(id).mission);
  const locked = allLessonIds().filter((id) => !isDone(id) && course.lessons.get(id).mission).length;
  const active = activeMissionId();
  const doneIds = unlocked.filter((id) => mission(id)?.doneAt)
    .sort((a, b) => mission(b).doneAt.localeCompare(mission(a).doneAt));
  const open = unlocked.filter((id) => !mission(id)?.doneAt && id !== active);
  const row = (id) => {
    const l = course.lessons.get(id), s = mission(id);
    return `<li><a class="lesson-item ${s?.doneAt ? "is-done" : ""}" href="#/mission/${esc(id)}">
      <span class="lesson-num">${s?.doneAt ? "✓" : "○"}</span>
      <span><h3>${esc(l.mission.title)}</h3>${s?.note ? `<p class="journal-note">“${esc(s.note)}”</p>` : `<p>${esc(l.title)}</p>`}</span>${chev}</a></li>`;
  };
  setView(`
    <a class="backlink" href="#/practice">${backArrow} Practice</a>
    <h1>Missions</h1>
    <p class="lede">One small thing to try in real life after each lesson. Do them whenever they fit. There's no deadline.</p>
    ${active ? `<div class="section-title"><h2>Up next</h2></div>${missionCard(active)}` : unlocked.length ? "" : `<div class="notice">Finish a lesson to unlock its mission.</div>`}
    ${open.length ? `<div class="section-title" style="margin-top:22px"><h2>Also open</h2></div><ul class="lesson-list" style="margin-top:0">${open.map(row).join("")}</ul>` : ""}
    ${doneIds.length ? `<div class="section-title" style="margin-top:22px"><h2>Your journal</h2><span class="muted small">${doneIds.length} done</span></div><ul class="lesson-list" style="margin-top:0">${doneIds.map(row).join("")}</ul>` : ""}
    ${locked ? `<p class="coming-soon">${locked} more mission${locked === 1 ? "" : "s"} unlock as you finish lessons.</p>` : ""}
  `, "Missions");
}

/* ------------------------------------------------------------------ practice hub */

function reviewCardHtml(s) {
  const sub = !s.deck ? "Finish a lesson quiz to start your review deck."
    : s.ready ? `${s.ready} question${s.ready === 1 ? "" : "s"} · about ${Math.max(1, Math.round(s.ready * 0.4))} min`
    : `All caught up. Next review ${esc(niceDate(s.next))}.`;
  return `<a class="practice-card ${s.ready ? "is-ready" : ""}" href="#/review" style="--mod:var(--accent)">
    <span class="module-icon">${icon("refresh")}</span>
    <span><h3>Daily review</h3><p>${sub}</p></span>${chev}</a>`;
}

function viewPractice() {
  const s = reviewStatus();
  const drills = course.drills.map((d) => {
    const st = drillStats(d.id);
    return `<li><a class="practice-card" href="#/drill/${esc(d.id)}" style="--mod:${esc(d.color)}">
      <span class="module-icon">${icon(d.icon)}</span>
      <span><h3>${esc(d.title)}</h3><p>${esc(d.tagline)}</p>
      <span class="module-meta"><span>${d.perRun} quick rounds</span><span>${st ? `best ${st.best}%` : "new"}</span></span></span>${chev}</a></li>`;
  }).join("");
  const unlocked = allLessonIds().filter((id) => isDone(id) && course.lessons.get(id).mission);
  const doneCount = unlocked.filter((id) => mission(id)?.doneAt).length;
  setView(`
    <h1>Practice</h1>
    <p class="lede">Short reps that make the lessons stick. A couple of minutes a day is plenty.</p>
    <div class="section-title"><h2>Today</h2></div>
    ${reviewCardHtml(s)}
    <div class="section-title" style="margin-top:22px"><h2>Drills</h2></div>
    <ul class="lesson-list" style="margin-top:0">${drills}</ul>
    <div class="section-title" style="margin-top:22px"><h2>Real-world missions</h2></div>
    <a class="practice-card" href="#/missions" style="--mod:var(--gold)">
      <span class="module-icon">${icon("flag")}</span>
      <span><h3>Missions &amp; journal</h3><p>${unlocked.length ? `${doneCount} of ${unlocked.length} unlocked missions done.` : "Finish a lesson to unlock its mission."}</p></span>${chev}</a>
  `, "Practice");
}

/* ------------------------------------------------------------------ account */

function viewAccount() {
  const s = sync.getStatus();
  const local = Object.keys(getProgress().lessons).length;
  let inner;

  if (!s.configured) {
    inner = `<div class="notice">Account sync isn't switched on yet. Your progress is saved in this browser, so it's safe on this device.</div>
      <p class="small muted">To sync across devices, add the Supabase Project URL and anon key to <code>js/config.js</code>. The setup guide in the repository explains each step.</p>`;
  } else if (s.session) {
    inner = `<div class="notice ok">Signed in. Your progress syncs automatically.</div>
      <dl class="kv"><dt>Email</dt><dd>${esc(s.session.user.email)}</dd>
      <dt>Last sync</dt><dd>${s.lastSync ? esc(s.lastSync.toLocaleString()) : "Not yet"}</dd></dl>
      ${s.lastError ? `<div class="notice err">Sync problem: ${esc(s.lastError)}</div>` : ""}
      ${s.itemsMissing ? `<div class="notice">Lesson progress syncs. Review, drill and mission data is saved on this device and will sync once the practice table is added in Supabase (see SETUP.md, step 3).</div>` : ""}
      <div class="row"><button class="btn btn--ghost btn--sm" data-act="sync">Sync now</button><button class="btn btn--quiet btn--sm" data-act="signout">Sign out</button></div>`;
  } else {
    inner = `<p>Sign in with your email to keep your progress in sync between your phone and computer. No password: we email you a sign-in link.</p>
      ${s.lastError ? `<div class="notice err">${esc(s.lastError)}</div>` : ""}
      <form class="form" data-form="email">
        <div class="field"><label for="email">Email</label>
        <input class="input" id="email" type="email" autocomplete="email" inputmode="email" required placeholder="you@example.com"></div>
        <button class="btn btn--block" type="submit">Email me a sign-in link</button>
      </form>
      <form class="form" data-form="code" hidden>
        <div class="notice ok">Check your inbox. Open the link <strong>on this device, in this same browser</strong>. You stay signed in only in the browser that opens the link.</div>
        <p class="small muted" style="margin:0">On iPhone, if your mail app opens the link in its own built-in browser, you'll be signed in there and not in Safari. Long-press the link and choose <strong>Open in Safari</strong>. The home-screen app keeps its own sign-in separate from Safari, and email links open in Safari, so use the site in Safari to stay signed in.</p>
        <div class="field"><label for="code">6-digit code (optional)</label>
        <input class="input" id="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="123456"></div>
        <button class="btn btn--block" type="submit">Sign in with code</button>
      </form>`;
  }

  setView(`
    <a class="backlink" href="#/">${backArrow} Course</a>
    <h1>Account</h1>
    <section class="card stack">${inner}</section>
    <section class="card stack" style="margin-top:16px">
      <h3>On this device</h3>
      <p class="muted small" style="margin:0">${local} lesson${local === 1 ? "" : "s"} with saved progress.</p>
      <div class="row"><button class="btn btn--quiet btn--sm" data-act="reset">Reset progress on this device</button></div>
    </section>
    <section class="card stack" style="margin-top:16px">
      <h3>Use it like an app</h3>
      <p class="muted small" style="margin:0">On iPhone, open this site in Safari, tap Share, then <strong>Add to Home Screen</strong>. It opens full-screen like an app.</p>
    </section>
  `, "Account");

  let pendingEmail = "";
  main.querySelector('[data-form="email"]')?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button");
    pendingEmail = e.target.email.value.trim();
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      await sync.sendMagicLink(pendingEmail);
      e.target.hidden = true;
      main.querySelector('[data-form="code"]').hidden = false;
    } catch (err) {
      toast(err.message || "Could not send the email");
      btn.disabled = false; btn.textContent = "Email me a sign-in link";
    }
  });
  main.querySelector('[data-form="code"]')?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = e.target.code.value.trim();
    if (!/^\d{6}$/.test(code)) return toast("Enter the 6-digit code from the email");
    try { await sync.verifyCode(pendingEmail, code); toast("Signed in"); viewAccount(); }
    catch (err) { toast(err.message || "That code didn't work"); }
  });
  main.querySelector('[data-act="sync"]')?.addEventListener("click", async () => { await sync.syncNow(); toast("Synced"); viewAccount(); });
  main.querySelector('[data-act="signout"]')?.addEventListener("click", async () => { await sync.signOut(); toast("Signed out"); viewAccount(); });
  main.querySelector('[data-act="reset"]')?.addEventListener("click", () => {
    const btn = main.querySelector('[data-act="reset"]');
    if (btn.dataset.armed) { resetLocal(); toast("Progress on this device was reset"); viewAccount(); return; }
    btn.dataset.armed = "1";
    btn.textContent = "Tap again to confirm reset";
  });
}

/* ------------------------------------------------------------------ credits */

function viewCredits() {
  const sources = [];
  for (const id of allLessonIds()) {
    const l = course.lessons.get(id);
    for (const s of l.sources || []) if (!sources.includes(s)) sources.push(s);
  }
  const videos = allLessonIds().map((id) => course.lessons.get(id).video).filter(Boolean);
  const photos = course.photos.length
    ? `<ul class="credits-list">${course.photos.map((p) => `<li>${esc(p.description)}: <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.author)}</a>, ${esc(p.license)}</li>`).join("")}</ul>`
    : `<p class="muted">No photos are used yet. Every photo added later is listed here with its author and license.</p>`;
  setView(`
    <a class="backlink" href="#/">${backArrow} Course</a>
    <h1>Sources &amp; credits</h1>
    <section class="card stack">
      <h3>About this course</h3>
      <p>A private, educational course for one learner. It teaches what research supports, flags popular claims that don't hold up, and covers manipulation so you can recognize it and protect yourself. It is not psychological, medical or legal advice, and it can't diagnose anyone.</p>
      <h3>Illustrations</h3>
      <p>All illustrations are original artwork made for this course.</p>
      <h3>Photos</h3>
      ${photos}
      <h3>Videos</h3>
      <ul class="credits-list">${videos.map((v) => `<li><a href="https://www.youtube.com/watch?v=${esc(v.id)}" target="_blank" rel="noopener">${esc(v.title)}</a>, ${esc(v.speaker && v.speaker !== v.channel ? v.speaker + ", " : "")}${esc(v.channel)}. Embedded from YouTube; rights remain with the creator.</li>`).join("")}</ul>
      <h3>Research behind the lessons</h3>
      <ul class="credits-list">${sources.map((s) => `<li>${md(s).replace(/^<p>|<\/p>$/g, "")}</li>`).join("")}</ul>
      <h3>Software</h3>
      <p class="small">Sign-in uses <a href="https://github.com/supabase/supabase-js" target="_blank" rel="noopener">supabase-js</a> (MIT license). Fonts: Fraunces and Inter (SIL Open Font License) via Google Fonts.</p>
    </section>
  `, "Sources & credits");
}

function viewNotFound() {
  setView(`<section class="card"><h1>Not found</h1><p>That page doesn't exist.</p><a class="btn" href="#/">Back to the course</a></section>`, "Not found");
}

/* ------------------------------------------------------------------ router */

function route() {
  if (sync.urlHasAuthResult()) return; // sync.js is finishing an email sign-in
  const hash = location.hash.replace(/^#\/?/, "");
  const [path] = hash.split("?");
  const parts = path.split("/").filter(Boolean);
  document.querySelectorAll("[data-nav]").forEach((a) => a.removeAttribute("aria-current"));
  const PRACTICE = ["practice", "review", "drill", "missions", "mission"];
  const nav = parts[0] === "account" ? "account" : parts.length === 0 ? "home" : PRACTICE.includes(parts[0]) ? "practice" : null;
  if (nav) document.querySelector(`[data-nav="${nav}"]`)?.setAttribute("aria-current", "page");

  switch (parts[0]) {
    case undefined: return viewHome();
    case "module": return viewModule(parts[1]);
    case "lesson": return viewLesson(parts[1], parts[2] == null ? null : Number(parts[2]) || 0);
    case "quiz": return viewQuiz(parts[1], /(^|[?&])again=/.test(hash.split("?")[1] || ""));
    case "practice": return viewPractice();
    case "review": return viewReview();
    case "drill": return viewDrill(parts[1]);
    case "missions": return viewMissions();
    case "mission": return viewMission(parts[1]);
    case "account": return viewAccount();
    case "credits": return viewCredits();
    default: return viewNotFound();
  }
}

function updateSyncDot() {
  const s = sync.getStatus();
  document.querySelector(".sync-dot")?.classList.toggle("is-on", Boolean(s.session));
}

async function boot() {
  try {
    const res = await fetch("content/course.json", { cache: "no-cache" });
    const data = await res.json();
    course.modules = data.modules;
    course.photos = data.photos || [];
    const ids = course.modules.flatMap((m) => m.lessons);
    const lessons = await Promise.all(ids.map((id) => fetch(`content/lessons/${id}.json`, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(`Missing lesson file: ${id}`);
      return r.json();
    })));
    lessons.forEach((l) => course.lessons.set(l.id, l));
    const drills = await fetch("content/drills.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : { sets: [] }));
    course.drills = drills.sets || [];
  } catch (err) {
    main.innerHTML = `<section class="card"><h1>Couldn't load the course</h1><p>${esc(err.message)}</p><p class="muted small">If you opened index.html directly from your computer, run a local web server instead (see README).</p></section>`;
    return;
  }

  sync.onAuth(() => {
    updateSyncDot();
    if (location.hash.startsWith("#/account")) viewAccount();
  });
  seedFinishedLessons();
  onProgress((evt) => {
    if (evt.type === "merge") seedFinishedLessons();
    if (!location.hash || location.hash === "#/") viewHome();
  });

  window.addEventListener("hashchange", route);
  if (sync.urlHasAuthResult()) {
    main.innerHTML = `<div class="loading" role="status">Signing you in…</div>`;
    await sync.initSync();
    route();
  } else {
    route();
    sync.initSync();
  }
}

boot();
