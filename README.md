# Quizzypop

Quizzypop is a lightweight, fully responsive quiz experience designed for classrooms or quick assessments. It runs entirely in the browser, persisting progress, tab-change activity, and attempt history in local storage so that quizzes remain resilient even without a backend.

## Features

- MCQ-only quizzes with multi-subject catalog and per-attempt randomization.
- Focused student login with optional share-link deep links so teachers can hand off curated quizzes without exposing the builder.
- Dedicated teacher portal (`teacher.html`) protected by two accounts (admin1/admin2) to publish, remove, and distribute quizzes.
- Tab-change guard that issues warnings and optionally auto-submits or locks the quiz after the configured limit.
- Real-time autosave with resilient restore after reloads or accidental closes.
- Controlled reshuffle when revisiting questions, while keeping previous answers intact.
- Dark/light theme toggle, refreshed glassy palette, rounded surfaces, and buttery animations.

## Project structure

```
├─ data/quizzes.json        # Quiz catalog (extend here)
├─ index.html               # Shell with landing, login, quiz, and results views
├─ scripts/
│  ├─ app.js                # Bootstrap + global orchestration
│  ├─ config.js             # UI + guard configuration values
│  ├─ quizEngine.js         # Quiz/session logic (shuffle, scoring, guards)
│  ├─ storage.js            # LocalStorage persistence + export helpers
│  ├─ ui.js                 # View rendering + events + animations
│  └─ utils.js              # Shared helpers (shuffle, uid, formatting)
├─ styles/main.css          # Themes, layout, animation system
├─ package.json             # Dev server + smoke test wiring
└─ scripts/smoke-test.js    # Basic data validation for quizzes
```

## Getting started

```bash
npm install
npm run dev
```

The dev script launches a static server on http://localhost:4173 so that ES module imports and IndexedDB/LocalStorage interactions work consistently. Open the URL in your browser, log in with any name + roll number, and pick a quiz to start.

## Shared quiz handoff

### Teacher portal

1. Visit `teacher.html` (same origin as the student hub).
2. Log in with one of the built-in accounts: `admin1/admin1` or `admin2/admin2`.
3. Draft MCQs, publish them, and view/remove any previously created custom quizzes.
4. Copy the generated share link directly from the portal—students will only see the highlighted quiz when they open the link.
5. Use the attempts table to audit every submission captured from the student experience.

Teachers (or admins) can publish quizzes from the dedicated portal (`teacher.html`) and distribute them using query-string links such as:

```
https://example.edu/quizzypop?quiz=custom-xyz&code=share-123
```

When a student opens the link:

1. The landing page highlights the shared quiz card and surfaces a banner calling it out.
2. Students still log in with just their name + roll. Once authenticated they can tap **Start quiz** on the banner to jump straight into the shared exam.
3. The URL is automatically cleaned up after the attempt begins so that subsequent visits behave like a normal session.

Existing attempt exports and catalog items remain unchanged—the share metadata is stored in LocalStorage alongside custom quizzes.

## Validating quiz data

A lightweight smoke test ensures each quiz entry includes required fields and that every question has exactly one correct option. Run it any time you edit `data/quizzes.json`:

```bash
npm test
```

