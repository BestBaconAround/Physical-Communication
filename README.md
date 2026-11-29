# Reading People

A private, phone-friendly course on reading people: body language, lie detection (the evidence-based version), white lies, rapport-based interviewing, trust, emotion, group dynamics, body language in business, and recognizing manipulation.

Each lesson takes about five minutes, is split into short cards, and ends with a quiz that mixes multiple choice, scenarios and spot-the-cue pictures.

- **Live site:** https://bestbaconaround.github.io/Physical-Communication/ (after the setup in [SETUP.md](SETUP.md))
- **On iPhone:** open the site in Safari, tap Share, then **Add to Home Screen** to use it like an app.

## How it's built

A static site with no build step: plain HTML, CSS and JavaScript, deployed to GitHub Pages by `.github/workflows/pages.yml` on every push to `main`.

| Path | What it is |
| --- | --- |
| `index.html`, `css/`, `js/app.js` | The app shell, design and screens |
| `js/store.js` | Progress saved in the browser (works without an account) |
| `js/sync.js`, `js/config.js` | Optional sign-in and progress sync with Supabase |
| `content/course.json` | The list of modules and which lessons belong to each |
| `content/lessons/*.json` | One file per lesson: cards, recap, real-world mission, optional video, quiz, sources |
| `content/drills.json` | Practice drills: "Name the cue" pictures and "Baseline spotting" timelines |
| `img/illustrations/` | Original SVG illustrations |
| `supabase/schema.sql` | Database table and security rules for progress sync |
| `vendor/supabase.js` | supabase-js 2.118.0 (MIT), bundled so no CDN is needed |

## Run it locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly from disk won't work, because browsers block loading the lesson files that way.

## Adding a lesson

1. Copy an existing file in `content/lessons/`, give it a new `id`, and save it as `content/lessons/<id>.json`.
2. Add the id to the right module's `lessons` list in `content/course.json`.
3. Push to `main`. The site redeploys in about a minute.

Lesson format:

```jsonc
{
  "id": "bl-3-eyes",
  "title": "What the eyes can and can't tell you",
  "minutes": 5,
  "cards": [
    {
      "heading": "Card heading",
      "body": "Paragraphs separated by blank lines. **bold**, *italic*, - bullet lists, 1. numbered lists, [links](https://example.com).",
      "figure": { "src": "img/illustrations/x.svg", "alt": "Describe the picture", "caption": "Optional",
                  "credit": "Photographer name", "creditUrl": "https://…", "license": "Unsplash License" },
      "callout": { "kind": "myth | science | try | caution", "title": "Optional", "body": "Text" }
    }
  ],
  "takeaways": ["Three", "short", "points"],
  "mission": { "title": "Short name", "task": "One small thing to try in real life", "prompt": "Journal question" },
  "video": { "id": "11-char YouTube id", "title": "…", "channel": "…", "speaker": "…", "duration": "15 min", "note": "Why it's worth watching" },
  "quiz": [
    { "type": "mc", "prompt": "…", "options": ["A", "B", "C"], "answer": 1, "explain": "…" },
    { "type": "scenario", "setup": "The situation…", "prompt": "…", "options": ["…"], "answer": 0, "explain": "…" },
    { "type": "truefalse", "prompt": "…", "answer": false, "explain": "…" },
    { "type": "spot", "prompt": "Tap the …", "image": { "src": "…", "alt": "…" },
      "hotspot": { "x": 40, "y": 30, "w": 20, "h": 20 }, "explain": "…" }
  ],
  "sources": ["Author (Year). Title. *Journal*."]
}
```

- `answer` counts from 0. Any `mc` question can also show a picture with an `image` field.
- `hotspot` values are percentages of the picture's width and height, measured from the top-left corner.
- Photos must be free-licensed (Unsplash, Pexels or public domain). Put the credit on the figure and add an entry to `photos` in `content/course.json` so it appears on the credits page.

## Practice

- **Daily review** (`#/review`): every answered quiz question joins a spaced-review deck (Leitner boxes: 1, 3, 7, 14, 30, 60 days). A wrong answer comes back tomorrow. Each session is 5 questions; more are optional. Questions are identified as `<lessonId>:<index>`, so add new quiz questions at the end of a lesson rather than reordering.
- **Drills** (`#/drill/<set>`): random rounds from `content/drills.json`. Items use the quiz format, plus a `baseline` type with `moments` (`t`, `topic`, `cues`) and the `answer` index of the moment that breaks the baseline. Multiple-choice options are shuffled unless `fixedOrder` is set.
- **Missions** (`#/missions`): each lesson's mission unlocks when its quiz is done, with an optional private note.

Review schedule, drill scores and mission notes sync through the `user_items` table in `supabase/schema.sql`.

## Content principles

- Teach what the research supports, and label popular claims that don't hold up.
- No single cue reliably reveals a lie. Teach baselines, clusters, context and good questions.
- Manipulation and dark personality traits are taught for recognition and self-defense.
- Educational only. Not psychological, medical or legal advice.
