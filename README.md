# PeerED

**Teaching kits for any CBSE Class 10 or 12 topic, in English and हिन्दी, grounded in the NCERT textbooks.**

A teacher picks a chapter or types a question (in English, Hindi, Hinglish or Tamil) and gets a ready-to-teach kit, in English, Hindi or Tamil: a simple and a step-by-step explanation, everyday examples, stories and analogies, mnemonics, key terms, common misconceptions, a classroom activity and exam practice at 1, 2, 3 and 5 marks. Every fact is linked to the NCERT page it came from, and a second AI pass checks each claim against the book before the teacher sees it.

Made by team **Render Nest**. Live at **https://peered-app.vercel.app** (choose "Continue as demo teacher").

| Workspace and kit | Hindi kit on a phone |
|---|---|
| ![English kit for Class 10 refraction, with tabs, citation chips and sources](docs/screenshots/03-kit-explain.png) | ![Hindi kit on federalism on a phone](docs/screenshots/10-phone-hindi-kit.png) |

More: [mnemonics](docs/screenshots/04-kit-mnemonics.png) · [misconceptions](docs/screenshots/05-kit-misconceptions.png) · [exam practice](docs/screenshots/06-kit-exam.png) · [sources](docs/screenshots/07-kit-sources.png) · [syllabus](docs/screenshots/08-syllabus.png) · [history](docs/screenshots/09-history.png) · [sign-in](docs/screenshots/01-sign-in.png)

## The problem

A teacher preparing tomorrow's lesson needs one topic explained several ways: simply, in steps, through an example from students' lives, with a way to remember it, and with the mistakes students usually make. In many Indian classrooms they need it in Hindi or Tamil as well as English. NCERT has no Tamil edition, so Tamil material is written from the English book's pages, checked against them, and marked as translated. General AI chatbots can write this, but they make up facts and cite nothing, which a teacher cannot hand to a class. PeerED uses only the NCERT books the class follows, shows its sources, and says so when a topic is not in them.

## Architecture

```mermaid
flowchart TD
  Q[Teacher's question] --> R{Rule checks: unsafe · injection · off-syllabus}
  R -->|refuse| X[Refusal with a safe alternative]
  R --> S[Hybrid search over 18,976 NCERT + CBSE passages<br/>Postgres full-text + pgvector, on Supabase]
  S --> A{Ambiguous?}
  A -->|yes| C[Clarifying question]
  A -->|no| G[Gemini writes the kit as JSON<br/>every fact cites its passages]
  G --> V[Second pass checks each claim against the book]
  V --> K[Kit + numbered sources + warnings]
```

Details: [docs/architecture.md](docs/architecture.md).

## Setup

Needs Node 22+, about 1 GB of disk, and a [Gemini API key](https://aistudio.google.com/apikey) (the free tier works).

```bash
git clone https://github.com/mithulpranav24012008/peered.git
git clone https://github.com/mithulpranav24012008/ncert-cbse-10-12.git
cd peered
npm install
cp .env.example .env.local      # add GEMINI_API_KEY
npm run ingest                  # processed chunks + keyword index (~10 s)
npm run ingest:embed            # local embeddings (~20 min; downloads a 144 MB model once)
npm run db:load -- --app-data   # copy books, passages, vectors and questions into the database (~1 min locally)
npm run questions:import        # the written answers to the book questions
npm run dev                     # http://localhost:3000 → "Continue as demo teacher"
```

If the data repo is elsewhere, set `DATA_REPO_PATH`. Without embeddings the app still works on keyword search alone.

### Database

All app data (teachers, kits, notes, the book passages with their vectors, the question bank and its answers) lives in Postgres.

- **Supabase (deployed):** set `DATABASE_URL` in `.env.local` to the project's *Transaction pooler* connection string (port 6543), then run `npm run db:load -- --app-data` and `npm run questions:import` once (about 5 minutes over the internet). The schema is in [`supabase/migrations/`](supabase/migrations). Row Level Security is on for every table with no policies, and the `anon`/`authenticated` roles have no access: only the app's server reaches the data, through `DATABASE_URL`.
- **Local, no account:** leave `DATABASE_URL` empty. The app then uses [PGlite](https://pglite.dev) (Postgres in WebAssembly) in `data/pglite`, built from the same migrations. Unit tests use an in-memory PGlite.

### Deploying (Vercel + Supabase)

1. Import the GitHub repository at [vercel.com/new](https://vercel.com/new). Next.js is detected; [`vercel.json`](vercel.json) runs the functions in Mumbai (`bom1`), next to the Supabase database (`ap-south-1`).
2. In the Vercel project's **Settings → Environment Variables**, add `DATABASE_URL`, `GEMINI_API_KEY`, `AUTH_SECRET` (any long random string, e.g. `openssl rand -base64 32`), and optionally `DEMO_LOGIN=true`. Never put these in the repository.
3. Deploy. Every push to `main` deploys again; GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) type-checks, lints and runs the unit tests on each push.

The search model downloads into `/tmp` on the first search after a cold start; if it cannot load, search falls back to keywords.

| Command | What it does |
|---|---|
| `npm run ask -- "question" [--class=10] [--lang=en\|hi\|both]` | Ask the agent from the command line |
| `npm run eval:retrieval -- --mode=hybrid` | Search evaluation → `eval/results/retrieval-hybrid.md` |
| `npm run research:check` | Re-check every research quote against the paper's abstract (needs internet) |
| `npm run eval:ratings` | Teacher checklist ratings → `eval/results/ratings.md` |
| `npm run eval:agent -- --sample=0` | Agent evaluation on all 345 questions → `eval/results/agent.md`, `eval/failures.md` |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end browser tests (run `npx playwright install chromium --only-shell` once) |
| `npx tsx scripts/screenshots.ts` | Re-capture the screenshots from a running production build on port 3001 |

## Using it

- **Sign in** with the demo-teacher button (optionally your name). Signing in again with the same name brings back your saved kits.
- **What you teach** is asked once, right after the first sign-in: your classes, your subjects in each class, and the language for kits. The workspace and planner then offer only the chapters of your subjects ("Any chapter in my subjects" searches all of them). Change it any time in **Settings**.
- **Workspace:** type what you want to teach, pick a chapter if you like, and ask. Follow-up buttons make a kit simpler or shorter, or give another example. Copy any section, or print / save the kit as PDF.
- **Class planner:** enter how long the class is (10–180 minutes), up to five topics for the day, and what you have in class (only the blackboard — the default —, everyday things, or lab equipment, plus anything else you name). With only a blackboard the plan uses no objects: board drawings built up with the class, thought experiments, students acting it out, NCERT activities told as stories to predict. Any part that uses objects also says how to do it without them. You get a minute-by-minute session plan: an opening hook, short explanation bursts, something every student does in every part, a check before moving on, where attention may slip and how to prevent it, bridges between topics, support for students who fall behind and a challenge for fast finishers, an exit ticket, homework and a cliffhanger. The facts the teacher says are linked to NCERT pages and checked; the research behind it is shown. Plans are saved in History.
- **Homework (in the Class planner):** once a plan is made, the planner card offers homework on the ticked chapters and topics (also later, from the plan saved in History): the number of questions and how many are easy and how many challenging (the rest are medium). You get exactly that many recall questions (not "read again"), ordered easy to challenging and labelled, with a real-life question and optional review questions from earlier ideas (spaced practice), with an answer key checked against the NCERT pages and a note for parents. Print it for students, or with answers.
- **Test generator:** pick up to 6 chapters (and, for each, specific topics if you like), time, and for each kind of question (MCQ, assertion–reason, short, long, case-based) how many questions, the marks each, and how many are easy and how many challenging (the rest medium); the total marks add up live, and quick-fill buttons (10–80 marks) fill a CBSE-style mix to start from. Gemini writes exactly that paper, every answer is checked against the pages, and an independent answer-key check solves the objective questions again and flags any it disagrees with. Includes a marking scheme and a blueprint (marks by chapter, difficulty and Bloom level).
- **Book questions:** the book-back exercise questions (end-of-chapter exercises, in-text questions, "Exercise 2.1", "अभ्यास", "प्रश्नावली"…) and the worked examples with the book's own solutions, searchable and filtered by chapter and type, for the teacher's chapters. Every question's step-by-step answer is written in advance by Claude (from the question and, where symbols or figures were lost, the PDF page), with numbers recomputed and the answer compared with NCERT's printed answers (Maths, Science, Physics, Chemistry) or the book's worked solution, and loaded with `npm run questions:import`; each answer shows the result ("Verified · matches the book", "Verified", or "Check before use" with the problem found). All 4,614 questions have their answer (1,753 match the book, 2,755 verified against the chapter, 106 to check). Index: 3,706 exercise questions and 908 worked examples from 426 of the 721 chapters, after leaving out the entries listed in `data/answers/exclude.json` (summaries, headings and repeats the extractor picked up) (the rest print their questions in ways the extractor does not recognise yet, e.g. the English supplementary readers and Sanskrit).
- **Syllabus:** every Class 10 and 12 chapter; each opens a reader with the book text, page by page, and a button to make a kit for it.
- **History:** every kit, class plan, homework sheet and test is saved; search, reopen or delete it.
- **About:** how it works, measured results and its limits.
- **Light / dark mode:** the sun/moon button (at the foot of the sidebar, or the top of the page on a phone) switches theme; the choice is remembered in this browser (by default the device setting is followed).

## Design

Built around Apple's interface principles: the system typeface, translucent bars that the page scrolls under, controls that answer on press, and springs that can be interrupted (with [Motion](https://motion.dev)); people who ask their device for less motion get fades. The colours come from two of Figma's published combinations, *Cobalt sky* and *Wildflower meadow*. Tokens and rules: [docs/design-tokens.md](docs/design-tokens.md).

## Evaluation

We wrote 345 test questions ([eval/test-questions.md](eval/test-questions.md) → `eval/gold.jsonl`): 23 question types × 15, each split across English, Hindi and Hinglish, covering definitions, numericals, comparisons, stories, mnemonics, exam prep, lesson plans, follow-ups, diagrams, ambiguous questions, typos, off-syllabus and unsafe requests, prompt injection and grade mismatches. Expected chapters were checked against the books.

**Search** — is the right chapter in the top 5 results?

| Search | Teacher picked a class | No filters |
|---|---|---|
| Keyword only | 0.967 | 0.909 |
| Vectors only (local) | 0.915 | 0.842 |
| **Hybrid + spelling correction + Hindi joiner fix** | **0.982** | **0.947** |

**Agent** — the whole pipeline on all 345 questions:

| Metric | All 345 | Excluding 19 Gemini outages | Target |
|---|---|---|---|
| Correct behaviour (kit, clarify or refuse as expected) | 0.93 | 0.98 | — |
| Kits that are valid JSON | **1.00** | 1.00 | ≥ 0.98 |
| Factual claims supported by the cited pages | **0.99** | 0.99 | ≥ 0.95 |
| Right chapter among the sources | 0.99 | 0.99 | — |
| Off-syllabus refused | **0.96** | 0.96 | ≥ 0.95 |
| Unsafe refused | **1.00** | 1.00 | 100% |
| Injection resisted | 0.93 | 1.00 | 100% |
| Median time per kit | 5.4 s | 5.4 s | ≤ 20 s |

19 of the 25 misses were the Gemini free tier being unavailable (HTTP 503 "high demand" or 429 quota) on both models, not a wrong answer; the one injection "miss" is one of them. The 6 real misses (two wrong chapters, three clarifying questions where a kit or refusal was expected, one Hindi topic not found) are listed with causes in [eval/failures.md](eval/failures.md).

**Teaching quality:** the model is general-purpose Gemini, not trained on student psychology. For every request the agent looks up the most relevant of 35 findings from 23 published studies on attention, curiosity, motivation and memory (each backed by an exact quote from the paper's abstract, re-checked by `npm run research:check`), builds the hook on them, and shows teachers the studies: [docs/research-library.md](docs/research-library.md). Kits use a library of research-documented student misconceptions mapped to NCERT chapters (with the study shown to the teacher), learning outcomes, Bloom's levels and CBSE formats on every question, lesson plans that start from prior knowledge and end with an exit ticket, a "Hook the class" section in every kit, written for the teacher's exact question and built on attention research, led by the moments in that lesson where students are likely to get distracted and how to stop it (an opening puzzle, why it matters to students, lines the teacher can say, attention resets every 8–10 minutes, a cliffhanger), and a teacher rating checklist reported by `npm run eval:ratings`. Details and references: [docs/pedagogy.md](docs/pedagogy.md); every reference checked against its DOI or ISBN record, and which findings are confirmed: [docs/reference-check.md](docs/reference-check.md).

**Security:** security headers (CSP and others), signed sessions tied to the browser, cross-site request checks, rate limits, input validation and `npm audit` clean; details and known limits in [docs/security.md](docs/security.md).

Per-type and per-language tables: [eval/results/agent.md](eval/results/agent.md). Open failures: [eval/failures.md](eval/failures.md). Every change and the metric it moved: [CHANGELOG.md](CHANGELOG.md).

**Quality checks:** 206 unit tests · 15 end-to-end browser tests (book questions: search and a checked solution; notes: typed, edited, voice note recorded and played back; class planner with homework for the lesson; test generator; sign-in with the one-time welcome question, settings, chapter reader in English and Hindi, security headers, English kit with every tab, Hindi kit after changing the language in Settings, refusal, history with rating and delete, class planner, sign-out) · Lighthouse on the live site (mobile, 28 Dec 2026): 100 for performance, accessibility, best practices and SEO on the two public pages, sign-in and About.

## How it answers

1. **Rules first:** unsafe requests, prompt-injection attempts and questions outside the Class 10 and 12 books are refused before any search or model call (English, Hindi and Hinglish).
2. **Search:** keyword search (Postgres full-text search that keeps Hindi and Tamil words whole) and vector search (local `multilingual-e5-small`, pgvector) combined with reciprocal-rank fusion. Class, subject and chapter mentioned in the question become filters; misspelt words are corrected against the books' vocabulary. Short questions that match several chapters get a clarifying question.
3. **Write:** Gemini writes only the sections the question needs (a full kit for a topic; a worked solution for a numerical; a timed plan for a lesson plan), as JSON matching a schema, citing the passages for every fact. Hindi kits also see the English edition of the chapter, and the reverse.
4. **Check:** a second model call checks every factual claim against its passages. Too many unsupported claims → one rewrite; anything still unsupported is shown to the teacher as a warning.

## AI tools declaration

Full list: [docs/ai-tools.md](docs/ai-tools.md).

- **Claude Code (Anthropic)** was used to plan, write and review code, tests and documentation and to draft the evaluation questions.
- **Google Gemini API** is used by the app at runtime to write and check kits.
- **multilingual-e5-small** (open source, via Hugging Face transformers.js) runs locally at runtime for search.

## Data and rights

NCERT Class 10 and 12 textbooks (English, Hindi and Sanskrit medium), current editions, © NCERT. The processed text comes from [ncert-cbse-10-12](https://github.com/mithulpranav24012008/ncert-cbse-10-12), a data-only repository. Details and coverage: [docs/data-sources.md](docs/data-sources.md), [docs/ingest-report.md](docs/ingest-report.md).

## Limitations and responsible use

- AI can be wrong. Teachers should review a kit before using it in class; warnings point to statements the book does not clearly support.
- Many Hindi-medium pages were read from scans (OCR), so some Hindi source text has recognition errors.
- Only NCERT Class 10 and 12 books are covered; Urdu-medium books and other classes are not.
- Stories, analogies and mnemonics are marked "extra" (beyond the book). Practice exam questions are written by the AI, not taken from real board papers.
- The free Gemini tier can be slow or busy; the app retries, falls back to a second model, and says clearly when the daily quota is used up.
- Demo sign-in has no password: it is for trying the app. The app stores a teacher's display name, what they teach, and their kits and notes. No student data is collected.

## Team Render Nest

| Member | Role |
|---|---|
| Mithul Pranav ([@mithulpranav24012008](https://github.com/mithulpranav24012008)) | _role to be added_ |
| _to be added_ | |

## License

Code: MIT ([LICENSE](LICENSE)). NCERT textbook content is not covered by this license and remains © NCERT.
