# Lumio — Personal Language Learning Web App

Lumio is a private, mobile-first learning app built with Next.js. It teaches several languages and two programming languages with separate curricula, a personal vocabulary notebook with spaced repetition, real-life scenarios, speech practice where it makes sense, and an offline-first tutor with an original yellow robot mascot (Nori).

Everything works without registration, subscription or a paid API. Learning data stays in the browser (IndexedDB) by default; an optional account (Neon Auth) can sync it to your Neon Postgres database across devices — nothing is sent until you explicitly enable it.

## Requirements

- Node.js 20 or newer (Node 22 recommended)
- npm 10 or newer
- A modern browser for speech features (Chrome/Edge give the best Web Speech API support)

## Installation and launch

```bash
git clone <repository-url>
cd PROJECT-PERSONAL-LANGUAGE-LEARNING-WEB-APP
npm run dev
```

> O repositório inclui `.npmrc` com `legacy-peer-deps=true`, porque `@neondatabase/auth` (beta)
> declara `next >= 16` como peer opcional; o projeto mantém o Next 15 por estabilidade.
> Sem ele, a resolução estrita falha com `ERESOLVE` (afetou a CI e os builds da Vercel).

Open [http://localhost:3000](http://localhost:3000). The dev server binds to `0.0.0.0`, so it also works behind a proxied preview host.

Production build:

```bash
npm run build
npm start
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Next.js development server |
| `npm run build` | Creates an optimized production build |
| `npm start` | Serves the production build |
| `npm run typecheck` | Strict TypeScript check with no emit |
| `npm run lint` | ESLint over `app`, `components`, `lib` and `tests` |
| `npm test` | Runs 350 unit/integration tests (scoring, XP, analytics, SRS, backup, IndexedDB, full lesson flow, language packs, progress isolation, gamification, weekly and monthly routines, voice ranking, tutor fluency and characters, visual life, content catalogue, sample exams, achievements, the intro splash, the full onboarding flow and the cloud sync routes/rules) |

## What is included

- **Ten learning packs, 72 lessons total**, all authored as validated structured data with real questions, Portuguese explanations and examples:
  - English — 17 lessons (A1→B1), the full original curriculum plus an exam-style reading/formal-email drill
  - Spanish — 7 lessons, Dutch — 6, French — 6, German — 6, Italian — 6 (each with an A2 exam-format drill: notices, announcements and formal register — plus two extra A1 lessons each: travel/directions/family/time/shopping themes)
  - Swedish — 8 lessons (4 A1 + 3 A2/B1 + 1 A2 exam drill), Norwegian — 8 lessons (same profile); both now carry practice scenarios and in-character tutor dialogues, A1–A2 sample exams and an A2 exam-style drill, but still lack human review by a fluent speaker
  - JavaScript — 4 lessons, Python — 4 lessons (an L3 code-reading exam drill each)
  - Programming packs use `L1/L2/L3` difficulty labels instead of inventing CEFR levels and have no fake listening/audio exercises.
- **Progress isolation**: completions, attempts, vocabulary and tutor sessions are tagged with the language id; switching packs never mixes statistics. Backups contain every pack and validate the new fields.
- **Nine exercise formats**: multiple choice, translation, word ordering, matching, fill-in-the-blank, listening, dialogue completion, sentence construction and reading comprehension.
- **Lesson engine** with instant feedback, hearts as gentle feedback (never a hard lock), first-completion XP only, mistake review and a completion summary.
- **Vocabulary notebook** with automatic import from lessons, manual entries, search, filters and editing.
- **Spaced repetition** with transparent intervals (1, 2, 4, 7, 15, 30, 60, 120 days), priority for new/overdue/frequently missed words, four review grades, per-word history and explicit mastery states.
- **Speech service** using the Web Speech API and the selected language locale: locally declared voices, replay, normal/slower playback, and local-only recognition where supported. The practice score measures transcript similarity, not phonetic pronunciation. Speech controls are hidden for code tracks; see [voice privacy and offline limitations](docs/voz-e-privacidade.md).
- **Voice personas and per-language voice selection** in Settings: four speaking styles (automática, Nori energético, Mentor calmo and Expresso) that reshape the system voice, plus a ranked picker of the voices the browser/OS actually exposes per language, with a preview button. Honest empty state when no voice is detected. Fully local; nothing is recorded or transmitted.
- **Real-life practice** with twenty-eight scenarios (nine English plus two–three per additional pack, including A2 formal job interviews in five languages) and keyword-based answer feedback.
- **Tutor with role-play characters and voice conversation**: each scenario is a realistic character who stays in scene (Nori, Maya, Tomás, Rui, Sofia, Leo, Dr.ª Campos, Ana, Lucía, Sanne, Théo, Jonas, Giulia, Dev Ruiz, Priya, Elena Ruiz, Mark, Chloé, Hannah and Marco). The action bar has a **Conversa por voz** toggle (only when the browser supports speech synthesis and recognition): speak, the message is transcribed and sent when you stop talking, and the character answers out loud in your chosen voice persona. User messages sent by voice are labelled as browser dictation, and the correction/feedback flow is unchanged. A local **fluency panel** ("Como está a tua fluência") works from the text you wrote or dictated only — words, variety, filler words and average sentence length, plus a one-click difficulty suggestion. It never claims to score pronunciation, accent, intonation or speaking times.
- **Tutor** with offline structured dialogues adapted to the selected pack, three personalities, four difficulty levels, European/Brazilian Portuguese support, in-character dialogue (the AI opens the scene when you press "Começar com {personagem}"), suggested responses, corrections, natural alternatives, session history and summaries. Remote modes are validated, rate-limited and opt-in, and stay in character with short replies and pronunciation study tips (never pronunciation scores).
- **App-first entry**: opening the app paints a full-screen splash immediately (dark Lumio identity background with the official `public/icon.svg`, SSR'd into the first HTML — no white flash). The splash is fully local, never blocks on network and closes as soon as the app is ready (IndexedDB read and UI prepared), with a short 650 ms minimum presentation and a 6 s hard cap as a safety net; it respects `prefers-reduced-motion` and is mounted once per app start — internal navigation never re-shows it.
- **Gamification and analytics** derived only from saved activity: XP, streaks, achievements, weekly calendar, session history and personal bests.
- **Six daily missions**: four fixed (first lesson, ten answers, XP goal, three reviews) plus two rotating ones chosen deterministically by the local calendar day from a pool of seven (practice scenario, correct answers, second lesson, study minutes, listening reps, perfect lesson, notebook words) — always measured from today's saved activity.
- **Personal leagues** (Bronze → Diamante) based only on the learner's own saved XP, with clear thresholds and progress to the next tier.
- **Session review** after each lesson: accuracy by exercise type, saved mistakes and a direct link to the review notebook.
- **Weekly challenges**: four of six rotating goals (weekly XP, active days, answers, reviews, 45 study minutes, two flawless lessons) shown with a Monday-to-Sunday window; all values come from that week's saved events.
- **Monthly challenge**: one large monthly goal chosen by the local calendar (400 XP, 12 active days, 120 answers or 8 lessons), measured only from this month's saved events.
- **Habit garden**: 28 calendar days with real saved activity only. Empty days are never penalised and never reduce XP, league or achievements.
- **Motion feedback**: confetti burst on correct answers, a short card shake plus the lost heart pop on mistakes, bouncing mascot and counted-up XP/accuracy/minutes on the summary screen, animated skill bars and a pulsing streak flame — all respecting `prefers-reduced-motion`.
- **Simulados in progress**: the Progress page has a dedicated section per available exam — best score, pass status, attempts, XP, and the last four attempts with date, score and XP — all derived from saved attempts; programming packs get an honest empty state.
- **Simulados on the dashboard and in review**: the home sidebar shows a real card per available exam (best score, attempts, XP earned and pass status, derived only from saved practice attempts), and the review page carries a banner with the best exam result and a direct link to `/exames`. Programming packs get an honest line instead of an empty card.
- **Adaptive next step** on the dashboard with explicit rules for overdue reviews, repeated mistakes, weak categories and the next unlocked lesson.
- **Original illustrations** (Nori's journey for onboarding and OpenGraph, the league podium, the habit garden, Nori at the café counter for practice, Nori at his reading nook for review/empty states, Nori on the summit for progress, Nori on the path for learn and Nori at the chalkboard for lesson intros) were commissioned for Lumio and live in `public/images/`. The mascot remains an inline SVG; no borrowed characters or assets.
- **Original app icon & PWA manifest**: Nori (the official inline-SVG brand symbol) is composed on the Lumio violet (`#7C3AED`) and exported as `public/icon.svg`, `icon-192.png`, `icon-512.png`, a 180×180 `apple-touch-icon.png` (iOS home screen) and a multi-size `favicon.ico`. `app/manifest.ts` serves `/manifest.webmanifest` (name `Lumio English`, short_name `Lumio`, `start_url` `/`, `display` standalone, `background_color` `#1E1B23` (idêntico à splash — first paint consistente), `theme_color` `#7C3AED`) and the root metadata declares the icon set plus the iOS web-app tags (`apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, `status-bar-style`). **Offline/PWA**: a hand-written service worker (`public/sw.js` + `public/sw-classifier.js`) pre-caches the app shell — the initial page, the main routes (`/learn`, `/practice`, `/tutor`, `/vocabulary`, `/review`, `/progress`, `/exames`, `/settings`, `/onboarding`), the manifest, the icons, `offline.html` and every illustration in `public/images/` — serves `/_next/static/*` cache-first (hashed filenames) and navigations network-first with a cached fallback and a clear Portuguese offline page as the last resort. `/api/snapshot`, `/api/auth/*` and `/api/tutor` are never cached — they always hit the network and fail with a clear PT `503` JSON message when offline. The update flow never reloads mid-lesson: a "Nova versão do Lumio pronta" card offers "Atualizar agora". Registration happens only in production. Verified in this environment: unit tests for the request classifier, cache-version cleanup and the fetch handler (mocked network/caches), plus HTTP checks on the production build; **the cold offline reload in a real browser and a physical iPhone check remain pending** (see `VALIDATION_REPORT.md` — they were not run in this sandbox).
- **Motion feedback**: confetti on correct answers and lesson/practice/review completions, counted-up XP, staggered entrances on grids (practice scenarios), fade-up section entrances, shimmer on progress bars and spring-pop achievement badges — all respecting `prefers-reduced-motion`. Illustrated empty states (review, vocabulary) keep no-data screens friendly instead of blank.
- **Backup**: export/import validated JSON and reset with explicit confirmation.
- **Sample exams (“Simulados”)**: original mock exams at `/exames` — A1 for English, Spanish, Dutch, French, German, Italian, Swedish and Norwegian (10 questions, 10 minutes), plus A2 for English, Spanish, Swedish and Norwegian (15 questions, 15 minutes, reading 6 / listening 5 / vocabulary 4). Reading questions share a passage, listening uses the system voice (replayable) and vocabulary checks exam-register terms; strict timer with automatic submission, per-section scoring, indicative pass mark of 60%, XP (1 per correct answer + 10 pass bonus) and confetti on approval. Every question is original, not taken from any official exam; results are indicative only and never certify anything. Attempts are stored as regular practice attempts. En/ES/Sv/Nb learners get an A1–A2 level picker; programming packs get an honest empty state instead of a fake exam.
- **Responsive UI**: desktop sidebar and mobile bottom navigation, accessible focus states, reduced-motion support, loading/empty/error states.
- **Resilience & hardening**: branded Portuguese error and 404 screens with a recovery path (`app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`), security headers on every route (`X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` — microphone allowed for the app's own origin only), and exam attempts normalized so study minutes never double-count (`lib/exams.ts → buildExamAttempts`).

## Routes

| Route | Purpose |
| --- | --- |
| `/` | App entry — adaptive route: renders the real dashboard for configured profiles; redirects to `/welcome` for first-run (no app chrome, no marketing) |
| `/welcome` | First-run door — splash → boas-vindas for people without a configured profile (no app chrome); redirects to `/` for everyone else |
| `/entrar` | Optional account sign-in / sign-up (Neon Auth) — only needed for cloud sync |
| `/onboarding` | Nine-stage guided setup: Nori's presentation (two user-controlled dialogue lines), target language (every pack with real lessons — derived, never a static list), goal, self-reported level, optional acquisition source and challenges, daily commitment (5–20 min), a plan generated from the actual choices, and a real course-preparation stage that validates the content, derives the first lesson and saves the profile — with resume-after-reload, failure-safe completion and no fake progress. **Mandatory first:** until the profile is configured, every interior page redirects to `/welcome` (the entry points are `/welcome`, `/onboarding` and `/entrar` — nothing else renders) |
| `/learn` | Gamified learning map (“Mapa do curso”): etapas/unidades numeradas com estado, secções expansíveis, winding path with lesson nodes (locked/current/available/completed with real stars), Lumi guidance, next verifiable achievement, unit chests unlocked by completion — plus the Smart Learning strip (“Continuar aprendizagem” / “Rever palavras” / “Consolidar uma dificuldade”, with the mandatory lesson always visible) |
| `/lesson/[id]` | Interactive lesson player |
| `/practice` | Real-life scenarios |
| `/tutor` | Offline-first AI conversation interface |
| `/vocabulary` | Personal word notebook with the five-state evidence-based status (Nova / Em aprendizagem / A consolidar / Dominada / A rever) and filters by status |
| `/review` | Smart Learning sessions: prioritised spaced-repetition queue from real evidence, recognition/recall/translation/listening card types, immediate feedback with explanations, end-of-session consolidation round for misses, configurable session length (5/10/15) and a verify-first persistence flow |
| `/exames` | Sample A1 (all eight natural packs) and A2 (English, Spanish, Swedish, Norwegian) exams with timer, per-section scoring and indicative results |
| `/progress` | Analytics and achievements, including the “Onde estás a tropeçar” panel: error buckets classified from real attempts (vocabulário, tradução, ordem das palavras, compreensão auditiva, leitura) with minimum evidence thresholds and concrete recommendations |
| `/settings` | Learning preferences (language, level, goal, support locale, daily target), privacy note and optional account sync — no technical backup/delete/voice sections are exposed |

## Optional AI providers (server-side adapters)

The local tutor mode needs no provider configuration; opening it offline depends on the required app resources being cached. To enable a remote/local model, create `.env.local`:

```env
# Option A: local Ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2

# Option B: any OpenAI-compatible endpoint
OPENAI_COMPATIBLE_BASE_URL=https://your-provider.example/v1
OPENAI_COMPATIBLE_MODEL=your-model
OPENAI_COMPATIBLE_API_KEY=your-server-side-key
```

Notes:

- `GET /api/tutor` reports which modes are configured **without exposing keys**.
- `POST /api/tutor` builds the prompt and keeps credentials on the server. The browser never receives API keys.
- If a provider is unavailable, the app shows a clear error and offers to continue the same conversation offline.
- Ollama must be reachable from the server process. For local development `http://localhost:11434` works; on Vercel use a reachable endpoint or keep the offline mode.

## Optional account and cloud sync (Neon Auth + Postgres)

The app works fully without an account. If you want your progress on every device, sign in on **Settings → Conta e sincronização** (`/entrar`). This uses [Neon Auth](https://neon.tech/) (better-auth) and your own Neon Postgres database.

How it works:

- One row per user in the `lumio_snapshot` table (`user_id` primary key, `snapshot` jsonb with the same payload as a JSON backup, `updated_at`). The table is created idempotently on first use.
- The cloud is the source of truth once sync is enabled: on load, a newer cloud snapshot replaces the local state; local changes are pushed with a 1.5s debounce. Conflicts are last-writer-wins via `updated_at` (documented in `lib/sync.ts`).
- **Opt-in**: nothing leaves the browser until you click "Ativar sincronização". If the cloud already has a snapshot, you choose explicitly which side wins.
- Sessions are proxied through `/api/auth/*` (your credentials never touch a third party beyond Neon itself).

Environment variables (set in Vercel, never committed):

```env
NEON_AUTH_BASE_URL=https://<your-neon-auth-host>   # Neon console → branch → Auth
NEON_AUTH_COOKIE_SECRET=<random-32+-char-secret>   # signs this app's session cookies
DATABASE_URL=postgresql://...-pooler...neon.tech/...?sslmode=require
```

Without these, the app builds and runs exactly as before (local-only); `/api/snapshot` and `/api/auth/*` answer `503` and the sign-in page says the account is unavailable instead of failing cryptically.

## Data and privacy

- IndexedDB stores preferences, lesson completions, exercise attempts, vocabulary, review schedules and tutor sessions in `components/AppContext.tsx` via `lib/db.ts`.
- If IndexedDB is blocked, the app falls back to session-only memory storage and displays a warning.
- No learning data is transmitted anywhere by default. Tutor offline mode is entirely local.
- If you enable the optional account, the snapshot (profile, completions, attempts, vocabulary, sessions) is stored in **your** Neon Postgres, validated on upload by `lib/backup.ts` before anything is replaced.
- The settings page is intentionally limited to learning preferences and optional account sync; the backup/restore and danger-zone UI is not exposed. Snapshots are still validated by `lib/backup.ts` before any data is replaced (cloud sync path).

## Project structure

```text
app/                 App Router pages and the server-side tutor API
components/          Shared UI, AppContext, lesson player, speech controls, mascot, celebration effects (confetti, count-up)
public/images/       Original Nori illustrations used by onboarding, league, garden, practice, review, vocabulary and progress
lib/content/         Validated lesson packs and practice scenarios for all eight tracks
lib/exams.ts         Original sample A1/A2 exams (reading, listening, vocabulary) and scoring
lib/analytics.ts     Metrics derived from saved events
lib/scoring.ts       Answer checking and XP rules
lib/srs.ts           Spaced-repetition scheduling
lib/db.ts            IndexedDB wrapper with memory fallback
lib/languages.ts     Language catalogue, locales, labels and metadata
lib/tutor/           Offline dialogue engine, role-play characters and local fluency analysis per pack
tests/               Unit tests
```

## CI

GitHub Actions runs on every PR and push to `main` (`.github/workflows/ci.yml`): checkout, Node 22 with npm cache, `npm ci`, typecheck, lint, the 214 tests and a production build. Merging a PR is the only way to production; the CI job must be green first if branch protection is enabled.

## Deployment on Vercel

1. Push this repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repository.
3. No environment variables are required for the offline app. Add only the optional provider variables shown above if you want remote tutor modes.
4. Deploy. The app is statically rendered where possible and uses a single Node.js API route for the optional tutor adapters.

## Offline resources

Fonts use the local system/Inter stack (no Google Fonts request), the mascot is an inline SVG, illustrations are local JPGs bundled in `public/images/`, icons are bundled from `lucide-react`, and lessons/scenarios are TypeScript data in `lib/content/`. Lesson content is bundled locally, although loading pages and assets may require the network if they are not cached. Only the optional tutor adapters in `app/api/tutor/route.ts` can reach external endpoints, and they are disabled unless environment variables are configured.

## Design system

See `DESIGN_SYSTEM.md` for the documented colour, typography, spacing, radius, elevation, motion and component tokens used by the existing Tailwind setup.

## Accessibility

Keyboard and screen-reader support is built in: a skip link to the main content, labelled progress bars, landmark navigation (`nav`/`main`) with `aria-current` on the active item, semantic `fieldset`/`legend` question groups in the exam runner, `aria-pressed` toggles/filters, a labelled countdown timer, `role="log"` for the tutor conversation with `aria-live`, labelled lesson answer input, named lesson links (“Começar lição: …”), focus moved to the exam heading when a run starts, visible focus outlines, and `prefers-reduced-motion` respected by all animation (including the confetti). Decorative icons and illustrations are hidden from assistive technology. Text colours pass WCAG AA: `muted` (`#68675F`), `success` (`#2C7A4E`), `danger` (`#BC4334`) and `sun-ink` (`#7A6800`, for gold emphasis text) all clear 4.5:1 on white and on the soft backgrounds used across the app.

## Design notes

The visual system uses yellow `#FFE500`, warm cream `#F7F5EF`, dark ink `#20201D`, soft green success states and warm red errors with Inter/system typography, rounded cards and restrained Framer Motion transitions. The mascot, name, illustrations and layouts are original to this project and are not copies of any reference app.

## Limitations

- Offline availability is best effort: after a production visit, the service worker attempts to cache the app shell and previously requested resources, but cache eviction, missing Next.js assets or dynamic pages can prevent an offline load. The Settings cache check only counts cached responses for three routes, not their dependencies or lessons. Test the installed app and required lessons on the target device before relying on offline access. The first load, account flows, cloud sync and remote tutor require a network. Progress is stored locally when IndexedDB is available; cloud sync is optional. Installed apps and browsers may have separate storage on some devices.
- Speech recognition requires a browser and an installed language model that support verified local processing; transcription quality depends on the device, microphone and speaker. The 0–100 score measures text similarity, not phonetic pronunciation. Local synthesis depends on installed voices. See [voice privacy](docs/voz-e-privacidade.md).
- CEFR labels (natural languages) and L1/L2/L3 labels (programming) describe content difficulty. The app does not issue assessed levels or certificates.
- AI feedback is learning assistance, not guaranteed linguistic assessment.
- Remote tutor rate limiting is per server process; serverless platforms may run several instances.
- The full lesson flow and language isolation are covered by integration tests with simulated IndexedDB; speech recognition and real-browser checks are documented in `VALIDATION_REPORT.md`.
- Performance is measured in the field, not presumed: JS payload per route is recorded in `docs/performance.md` (shared 103 kB, largest route 308 kB at the time of writing) and the official Lighthouse/Core Web Vitals procedure lives in the same file — lab scores, when measured on a machine with Chrome, are recorded in `VALIDATION_REPORT.md`.
