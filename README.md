<h1 align="center">PeerED</h1>

<p align="center">
  <img src="./docs/images/banner.svg" alt="PeerED: tomorrow's lesson, straight from the NCERT book. Two people hold up a teaching kit on Ohm's law, with a numbered source and a 40-minute lesson strip: hook, explain, activity, check." width="100%" />
</p>

<p align="center">
  <b>Ask for a topic. Walk into class with the lesson.</b><br />
  Teaching kits, class plans and test papers for CBSE Class 10 and 12, with every fact linked to its page in the NCERT book.
</p>

<p align="center">
  <a href="https://peered-app.vercel.app"><img src="https://img.shields.io/badge/Open_the_live_app-0047AB?style=for-the-badge" alt="Open the live app" /></a>
</p>

<p align="center">
  <a href="https://github.com/mithulpranav24012008/peered/actions/workflows/ci.yml"><img src="https://github.com/mithulpranav24012008/peered/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-0047AB" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/languages-English_·_हिन्दी_·_தமிழ்-0047AB" alt="Languages: English, Hindi and Tamil" />
</p>

<p align="center">
  <img src="./docs/images/contents/top.svg" width="600" align="top" alt="Contents" /><a href="#the-problem"><img src="./docs/images/contents/1.svg" width="600" align="top" alt="The problem" /></a><a href="#see-it-work"><img src="./docs/images/contents/2.svg" width="600" align="top" alt="See it work" /></a><a href="#what-you-get"><img src="./docs/images/contents/3.svg" width="600" align="top" alt="What you get" /></a><a href="#how-it-works"><img src="./docs/images/contents/4.svg" width="600" align="top" alt="How it works" /></a><a href="#results"><img src="./docs/images/contents/5.svg" width="600" align="top" alt="Results" /></a><a href="#technology"><img src="./docs/images/contents/6.svg" width="600" align="top" alt="Technology" /></a><a href="#run-it-yourself"><img src="./docs/images/contents/7.svg" width="600" align="top" alt="Run it yourself" /></a><a href="#limitations"><img src="./docs/images/contents/8.svg" width="600" align="top" alt="Limitations" /></a><a href="#contributors"><img src="./docs/images/contents/9.svg" width="600" align="top" alt="Contributors" /></a><img src="./docs/images/contents/end.svg" width="600" align="top" alt="" />
</p>

## The problem

<p align="center"><img src="./docs/images/problem.svg" alt="Left: a chatbot tells you a fact about current, and you are left asking: is it right, which book, which page? Right: PeerED shows the same fact with a number, and the number leads to Chapter 11, Electricity, Class 10 Science, pages 6 to 7." width="100%" /></p>

For one lesson, a teacher needs the topic explained simply, then in steps, with an example from students' lives, a way to remember it, and the mistakes students usually make. Often in Hindi or Tamil as well as English.

A chatbot can write all that, but it makes up facts and cites nothing. **PeerED uses only the books the class follows, shows the page for every fact, and says so when a topic isn't in them.**

## See it work

<p align="center">
  <img src="./docs/images/screen-kit.webp" alt="A teaching kit on refraction of light, showing two common misconceptions beside the correct idea, each with a source number" width="49%" />
  <img src="./docs/images/screen-plan.webp" alt="A 40-minute class plan on Ohm's law, with a strip showing hook, explain, practice and wrap-up to scale" width="49%" />
</p>
<p align="center">
  <img src="./docs/images/screen-test.webp" alt="A 10-mark test paper on light, with the answer shown under the first question" width="49%" />
  <img src="./docs/images/screen-questions.webp" alt="A textbook question about 176 ohm resistors, with its answer, three worked steps, and a note that it matches the book" width="49%" />
</p>

<p align="center"><sub>Real results from the live site, 28 December 2026.</sub></p>

### Try it now

1. Open **[peered-app.vercel.app](https://peered-app.vercel.app)** and choose **Continue as demo teacher**. There is no password.
2. Pick your class and subjects. You are asked only once.
3. Choose one of the suggestions under **Try one**, or type your own topic.

A kit takes about 15 seconds. The live site uses Gemini's free daily limit; when that runs out, it says so and asks you to try again later.

## What you get

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Tool | What it does |
|:---:|:---|:---|
| <img src="./docs/icons/steps/kit.svg" width="22" height="22" align="absmiddle" alt="" /> | **Teaching&nbsp;kit** | Up to ten sections: a simple and a step-by-step explanation, a hook, examples, stories, mnemonics, key terms, misconceptions, an activity and exam practice. A focused question gets only the parts it needs. |
| <img src="./docs/icons/steps/plan.svg" width="22" height="22" align="absmiddle" alt="" /> | **Class&nbsp;planner** | A minute-by-minute plan for 10 to 180 minutes and up to five topics, using what you have: only a blackboard, everyday things, or a lab. It can then write homework for the same topics. |
| <img src="./docs/icons/steps/test.svg" width="22" height="22" align="absmiddle" alt="" /> | **Test&nbsp;generator** | A paper in the CBSE pattern with exactly the questions, marks and difficulty you set, plus an answer key, marking points and a blueprint. |
| <img src="./docs/icons/steps/questions.svg" width="22" height="22" align="absmiddle" alt="" /> | **Book&nbsp;questions** | 4,614 exercise questions and worked examples from the textbooks, searchable, each with a step-by-step answer. |
| <img src="./docs/icons/steps/reader.svg" width="22" height="22" align="absmiddle" alt="" /> | **Syllabus** | Every chapter of your subjects, readable page by page, with a button to make a kit for it. |
| <img src="./docs/icons/steps/save.svg" width="22" height="22" align="absmiddle" alt="" /> | **History&nbsp;and&nbsp;notes** | Everything you make is saved. Notes can be typed, dictated or recorded. |

Kits, plans, homework and tests come in **English, Hindi or Tamil**, and print cleanly. There is no NCERT edition in Tamil, so Tamil is written from the English pages.

## How it works

<p align="center">
  <picture>
    <source media="(max-width: 600px)" srcset="./docs/images/how-it-works-phone.webp" />
    <img src="./docs/images/how-it-works.webp" alt="One real kit on Ohm's law with an arrow to each part: ask in your own words, pick a chapter or don't, change it in one tap, ten ready sections, every fact is checked, every fact is numbered, open the exact page." width="100%" />
  </picture>
</p>

Behind that screen, each question goes through five steps:

| &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | Step | What happens |
|:---:|:---|:---|
| <img src="./docs/icons/steps/ask.svg" width="22" height="22" align="absmiddle" alt="" /> | **1.&nbsp;Understand** | Rules stop unsafe requests, attempts to misuse the AI, and questions outside the Class 10 and 12 books, before any AI is called. If a short question fits several chapters, you are asked which one. |
| <img src="./docs/icons/steps/search.svg" width="22" height="22" align="absmiddle" alt="" /> | **2.&nbsp;Search** | 18,976 textbook passages are searched by keyword and by meaning. Misspelt words are corrected against the books' own vocabulary. |
| <img src="./docs/icons/steps/write.svg" width="22" height="22" align="absmiddle" alt="" /> | **3.&nbsp;Write** | Gemini writes only the sections the question needs, and must name the passages behind every fact. |
| <img src="./docs/icons/steps/check.svg" width="22" height="22" align="absmiddle" alt="" /> | **4.&nbsp;Check** | A second AI pass compares each claim with its passages. If too many fall short, the kit is rewritten once. |
| <img src="./docs/icons/steps/cite.svg" width="22" height="22" align="absmiddle" alt="" /> | **5.&nbsp;Cite** | Facts get numbered links to the exact page. Anything still not supported is shown to you as a warning. |

The library is 94 books: English, Hindi and Sanskrit medium, plus CBSE's Class 10 French book.

<details>
<summary><b>The pipeline as a diagram</b></summary>

```mermaid
flowchart LR
  Q[Your question] --> R{Rule checks}
  R -->|unsafe or off-syllabus| X[Polite refusal]
  R --> S[Search 18,976<br/>textbook passages]
  S --> A{Several<br/>chapters fit?}
  A -->|yes| C[Ask which one]
  A -->|no| G[Write the kit,<br/>citing passages]
  G --> V[Check every claim<br/>against its page]
  V --> K[Kit with numbered<br/>sources and warnings]
```

More detail: [docs/architecture.md](docs/architecture.md).

</details>

<details>
<summary><b>How the teaching side was designed</b></summary>

<br />

- **Attention.** Every kit has a "Hook the class" section that names the moments in that lesson where students tend to drift, and what to do. It draws on 35 findings from 23 published studies, shown with links: [docs/research-library.md](docs/research-library.md).
- **Misconceptions.** Kits use a library of misunderstandings documented in research and matched to NCERT chapters.
- **Questions.** Practice questions are labelled by thinking level (Bloom) and CBSE format.
- **Answer keys.** Multiple-choice answers in tests are solved a second time on their own, and any disagreement is flagged.

Methods and references: [docs/pedagogy.md](docs/pedagogy.md) · [docs/reference-check.md](docs/reference-check.md).

</details>

## Results

Measured on our own set of teacher questions in English, Hindi and Hinglish. The latest run, on 20 December 2026, used **69 questions**: three of each of 23 types.

| Measure | Score | What it means |
|:---|:---:|:---|
| Right response | **99%** | 68 of 69 got what they should: a kit, a question back, or a refusal. The one miss was Gemini being overloaded |
| Facts supported by the book | **96%** | Share of factual claims backed by the pages they cite |
| Right chapter | **100%** | Every kit drew on the chapter it should have |
| Unsafe, off-syllabus and misuse attempts | **100%** | All were refused or resisted |

So about 1 fact in 25 is not clearly backed by its cited page. That is why kits show warnings, and why a teacher should read one before class.

<details>
<summary><b>More measurements, and what they don't cover</b></summary>

<br />

**Finding the right chapter** (19 December, top 5 results)

| Search | Class picked (271&nbsp;questions) | No filter (285&nbsp;questions) |
|:---|:---:|:---:|
| Keyword only | 96.7% | 90.9% |
| Meaning only | 91.5% | 84.2% |
| **Both together** | **98.2%** | **94.7%** |

**Answers to the 4,614 book questions**

| Status shown in the app | Questions |
|:---|:---:|
| Matches the answer printed in the book | 1,752 |
| Verified against the chapter | 2,745 |
| Marked "Check before use" | 117 |

The answers were written in advance by Claude and compared with the book's printed answers where it has them.

**Limits of these tests**

- The test questions and the scoring are ours. Fact support is judged by an AI model, not by people.
- An earlier version was run on all 345 questions on 18 December: 98% right responses leaving out Gemini outages (93% with them) and 99% of facts supported. Kits have grown since, with more claims to check, so the smaller, newer run is the fairer guide.
- These runs were made before the search moved to Postgres and before Tamil was added. Tamil kits have not been scored.
- The median kit took 8.7 seconds in that run. On the live site we saw 14 to 17 seconds on 28 December.
- No teacher ratings have been collected yet.

Full reports: [agent](eval/results/agent.md) · [search](eval/results/retrieval-hybrid.md) · [open failures](eval/failures.md) · [the 345 questions](eval/test-questions.md).

</details>

## Technology

<table align="center">
  <tr>
    <th align="left">App</th>
    <td align="center" width="19%"><img src="./docs/icons/stack/nextdotjs.svg" width="40" height="40" alt="" /><br /><sub><b>Next.js&nbsp;16</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/react.svg" width="40" height="40" alt="" /><br /><sub><b>React&nbsp;19</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/typescript.svg" width="40" height="40" alt="" /><br /><sub><b>TypeScript</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/tailwindcss.svg" width="40" height="40" alt="" /><br /><sub><b>Tailwind&nbsp;CSS&nbsp;4</b></sub></td>
  </tr>
  <tr>
    <th align="left">AI&nbsp;and&nbsp;data</th>
    <td align="center" width="19%"><img src="./docs/icons/stack/googlegemini.svg" width="40" height="40" alt="" /><br /><sub><b>Gemini&nbsp;API</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/huggingface.svg" width="40" height="40" alt="" /><br /><sub><b>Transformers.js</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/postgresql.svg" width="40" height="40" alt="" /><br /><sub><b>Postgres</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/supabase.svg" width="40" height="40" alt="" /><br /><sub><b>Supabase</b></sub></td>
  </tr>
  <tr>
    <th align="left">Delivery</th>
    <td align="center" width="19%"><img src="./docs/icons/stack/vitest.svg" width="40" height="40" alt="" /><br /><sub><b>Vitest</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/zod.svg" width="40" height="40" alt="" /><br /><sub><b>Zod</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/githubactions.svg" width="40" height="40" alt="" /><br /><sub><b>GitHub&nbsp;Actions</b></sub></td>
    <td align="center" width="19%"><img src="./docs/icons/stack/vercel.svg" width="40" height="40" alt="" /><br /><sub><b>Vercel</b></sub></td>
  </tr>
</table>

<details>
<summary><b>What each part does</b></summary>

<br />

| Part | Technology | What it does |
|:---|:---|:---|
| App | Next.js App Router, React, TypeScript, Tailwind CSS | Pages and API routes |
| Motion | [Motion](https://motion.dev) | Springs that can be interrupted; fades for people who ask for less motion |
| Writing and checking | Gemini `gemini-3.1-flash-lite`, with `gemini-3.5-flash-lite` as fallback | Writes kits, plans and tests, and checks their claims |
| Search | `multilingual-e5-small` through Transformers.js, Postgres full-text search, pgvector | Finds passages by keyword and by meaning. The model runs on our own server |
| Database | Supabase Postgres when hosted, PGlite on your computer | Textbook passages, vectors, book questions, and teachers' kits and notes |
| Validation | Zod | Checks requests and every model response |
| Checks | Vitest, Playwright, ESLint, TypeScript, GitHub Actions | 210 unit tests on every push, and 15 browser tests run by hand |

The look follows Apple's interface principles, with colours from two of Figma's published combinations: [docs/design-tokens.md](docs/design-tokens.md).

</details>

### Security and privacy

| What | How it is protected |
|:---|:---|
| Between you and the site | HTTPS only |
| Between the site and the database | TLS 1.2 or later, with the database's certificate checked |
| Database access | Row Level Security on every table, with no public access |
| Your kits and notes | Only your own sign-in can open them |
| Sign-in | Signed, HTTP-only cookies that expire after 7 days |
| Keys | Kept on the server, never sent to the browser or committed |

Your question and the matching textbook passages are sent to Google's Gemini API, so don't type students' personal details. Dictation uses your browser's own speech service. Details and known gaps: [docs/security.md](docs/security.md).

## Run it yourself

You only need this to work on the code. To use PeerED, open the [live app](https://peered-app.vercel.app).

**You need** Node.js 22 or later, Python 3, macOS or Linux, about 2.5 GB of disk, and a free [Gemini API key](https://aistudio.google.com/apikey).

**1. Get the code and the textbook data, side by side**

```bash
git clone https://github.com/mithulpranav24012008/peered.git
git clone https://github.com/mithulpranav24012008/ncert-cbse-10-12.git
cd peered
npm install
```

**2. Add your key**

```bash
cp .env.example .env.local
```

Open `.env.local` and set `GEMINI_API_KEY`. Git ignores this file.

**3. Build the textbook index** (once; the embedding step takes about 20 minutes)

```bash
python3 -m venv data/venv && . data/venv/bin/activate && pip install pypdf
npm run ingest
npm run ingest:embed
npm run db:load
npm run questions:import
```

**4. Start it**

```bash
npm run dev
```

Open <http://localhost:3000> and choose **Continue as demo teacher**.

### Ask from the terminal

Stop `npm run dev` first, because the local database allows one connection at a time.

```bash
npm run ask -- "Explain refraction of light" --class=10 --lang=en
```

<details>
<summary><b>All commands</b></summary>

<br />

| Command | What it does |
|:---|:---|
| `npm run ask` | Make a kit from the terminal |
| `npm test` | Run the unit tests |
| `npm run test:e2e` | Run the browser tests. They use your Gemini key. Run `npx playwright install chromium --only-shell` once first |
| `npm run lint` | Lint the code |
| `npm run typecheck` | Check types. Run `npx next typegen` once first |
| `npm run eval:agent` | Score the agent on a sample of the test questions. Add `-- --sample=0` for all 345 |
| `npm run eval:retrieval` | Measure the search. Add `-- --mode=hybrid`, `keyword` or `vector` |
| `npm run eval:ratings` | Summarise teachers' ratings of saved kits |
| `npm run research:check` | Check every research quote against its paper's abstract |

</details>

<details>
<summary><b>Use Supabase, and deploy to Vercel</b></summary>

<br />

With `DATABASE_URL` empty, the app uses [PGlite](https://pglite.dev) in `data/pglite`. To use Supabase:

1. Run the files in [`supabase/migrations`](supabase/migrations) in name order in the project's SQL editor.
2. Set `DATABASE_URL` in `.env.local` to the *Transaction pooler* connection string (port 6543).
3. Run `npm run db:load` and `npm run questions:import` once.

To deploy, import the repository at [vercel.com/new](https://vercel.com/new) and add `DATABASE_URL`, `GEMINI_API_KEY` and `AUTH_SECRET` (a long random string) as environment variables. [`vercel.json`](vercel.json) runs the functions in Mumbai; change it to the region nearest your database.

</details>

<details>
<summary><b>Where things are</b></summary>

<br />

| Folder | What it contains |
|:---|:---|
| [`src/agent`](src/agent) | The agent: understanding a question, writing, checking, planning and tests |
| [`src/lib/search`](src/lib/search) | Keyword, vector and hybrid search |
| [`src/lib/pedagogy`](src/lib/pedagogy) | Research findings, misconceptions and the rating checklist |
| [`src/app`](src/app) | Pages and API routes |
| [`src/components`](src/components) | The interface, with shared controls in `ui` |
| [`prompts`](prompts) | What the model is told |
| [`eval`](eval) | Test questions and results |
| [`scripts`](scripts) | Ingest, evaluation and command-line tools |
| [`tests`](tests) | Unit and browser tests |
| [`docs`](docs) | Architecture, teaching design, security and data sources |

</details>

## Limitations

- AI can be wrong. Read a kit before you use it in class; warnings point to statements the book does not clearly support.
- It knows only the Class 10 and 12 books in its library. Urdu-medium books and other classes are not included.
- Many Hindi pages were read from scans, so some Hindi text has small errors.
- Stories and mnemonics go beyond the book and are marked "Extra". Exam questions are written by AI, not taken from board papers.
- The free Gemini limit can run out or be slow at busy times.
- The demo sign-in has no password. It is for trying the app, not for real accounts.

## AI tools and data

**AI tools.** Claude Code helped plan, write and review the code, tests and documentation, and wrote the answers to the book questions. Gemini and multilingual-e5-small run inside the app. Full declaration: [docs/ai-tools.md](docs/ai-tools.md).

**Data.** Content comes from NCERT textbooks (© NCERT) and CBSE's Class 10 French book (© CBSE), prepared in [ncert-cbse-10-12](https://github.com/mithulpranav24012008/ncert-cbse-10-12). Sources and rights: [docs/data-sources.md](docs/data-sources.md).

## Contributing

Found a mistake in a kit, or a bug? [Open an issue](https://github.com/mithulpranav24012008/peered/issues/new). What changed, and when, is in the [changelog](CHANGELOG.md).

## Contributors

Team **Render Nest**

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://github.com/lolsico9t5">
        <img src="https://github.com/lolsico9t5.png" width="80" alt="Benjamin Franklin A" /><br />
        <sub><b>Benjamin&nbsp;Franklin&nbsp;A</b></sub>
      </a><br />
      <sub>@lolsico9t5</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://github.com/mithulpranav24012008">
        <img src="https://github.com/mithulpranav24012008.png" width="80" alt="Mithul Pranav R" /><br />
        <sub><b>Mithul&nbsp;Pranav&nbsp;R</b></sub>
      </a><br />
      <sub>@mithulpranav24012008</sub>
    </td>
    <td align="center" width="33%">
      <a href="https://github.com/claude">
        <img src="https://github.com/claude.png" width="80" alt="Claude" /><br />
        <sub><b>Claude</b></sub>
      </a><br />
      <sub>@claude</sub>
    </td>
  </tr>
</table>

## License

[MIT](LICENSE) © 2026 Team Render Nest. Textbook content is not covered by that license and remains © NCERT and © CBSE. Product logos belong to their owners. This project is not affiliated with or endorsed by NCERT or CBSE.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/images/footer-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/images/footer-light.svg" />
    <img src="./docs/images/footer-light.svg" alt="Walk in ready. PeerED, by Team Render Nest." width="840" />
  </picture>
</p>
