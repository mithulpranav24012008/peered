# Data sources and rights

## Textbooks

- **What:** NCERT textbooks for CBSE Class 10 and Class 12, current editions, English and Hindi medium (plus the Sanskrit subject books). Urdu-medium editions are not used in this phase.
- **Rights:** the textbooks are © NCERT. This repository grants no rights to them; make sure you have permission before publishing their text.
- **Original source:** https://ncert.nic.in/textbooks.php. The textbooks remain © NCERT.

## Processed text

- **Repository:** https://github.com/mithulpranav24012008/ncert-cbse-10-12
- **Created:** 2 Dec 2026.
- **What it contains:** text extracted from the NCERT PDFs and split into chapters and chunks. Data only.
- **How this project uses it:** `scripts/ingest/load.ts` reads it from a local checkout (`DATA_REPO_PATH`), re-chunks it, links English and Hindi editions, cleans chapter titles, and builds the search index. No code from the data repository is used.
- **Not committed here:** the processed chunks and indexes are generated into `data/`, which is git-ignored. Run `npm run ingest` to rebuild them.

## Curated metadata

`data-overrides/chapter-titles.json` holds corrected chapter titles for chapters whose extracted titles were wrong or missing. These are our own metadata, written from the books' contents pages.

## Coverage

See `docs/ingest-report.md` (generated) for books, chunk counts and quality flags per book.
