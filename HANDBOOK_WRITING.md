# How to write up a study session

Instructions for whoever turns a new study session into handbook pages: the
`write-handbook` GitHub workflow (Claude Code) or a person doing it by hand. Read the
whole file before you start.

## What you get

Each new session is extracted to `work/sessions/<date>/`:

- `notes.txt`: the meeting notes and the full transcript, with `[IMAGE name]` where a
  slide screenshot appeared.
- `images/`: those slide screenshots. Open them: they are the most reliable source
  for formulas, notation and numbers.

The notes come from automatic transcription of a study session of the
[Machine Learning Specialization](https://www.coursera.org/specializations/machine-learning-introduction).
They contain course content, conversation, and some personal talk.

## What you produce

1. New or extended handbook pages in `handbook/`, one page per syllabus week, named
   after the week id in `syllabus.yaml` (`c1w3.html`, `c2w1.html` and so on).
2. An updated `coverage.yaml`:
   - add one `sessions` entry for each new session (`file` exactly as in the notes repo,
     `date`, and the syllabus topic ids the session covered);
   - map every topic the handbook now explains to its section (`c1w3-logreg: c1w3.html#logreg`).
3. Nothing else. Don't edit `build/`, `dashboard/`, `tools/`, `tests/`, `.github/`,
   `syllabus.yaml`, or `handbook/assets/`.

## Rules

**Privacy comes first. The site is public.** Never include:

- names of anyone in the session other than the course's own people (Andrew Ng, and guests
  the course itself names);
- prices, subscriptions, payments, money, travel, housing, jobs, schedules, study plans,
  health, family, or anything else personal;
- anything about the meeting itself: who said what, the note-taking tool, dates or times of
  day beyond the session date in `coverage.yaml`.

Write as a textbook, not as minutes: "The cost function measures…", never "In the session, the presenter explained…".

**Accuracy.**

- Check every formula, symbol and number against the slide screenshots.
- The transcript mishears words. Write the correct version, taken from the slides or the
  course, and don't mention the mistake: the handbook has no corrections list.
- Work out every number in a worked example by running Python (`python3 -c ...`) before
  you write it down.

**No repetition.** Sessions often re-watch videos. Before writing, read the existing page
for that week and every topic already in `coverage.yaml`. Extend an existing section
rather than repeating it. Each idea appears once in the whole handbook. Link back with
`<a href="c1w1.html#cost">` instead of explaining something twice.

**Cover everything.** Every course topic the session discusses must end up in the
handbook, explained in full.

## How a page is built

Copy the structure of `handbook/c1w1.html` and `handbook/c1w2.html` exactly: the same
`<head>`, top bar, hero, section nav, footer and scripts. Use only the CSS classes that
already exist in `handbook/assets/handbook.css`.

- One `<section class="band" id="short-id">` per topic, with a `.main` column and a
  `.side` aside holding two or three "Check yourself" questions in `<details>`.
- Explain simply, then precisely. Give every idea at least one worked example in a
  `<div class="ex">` with real numbers.
- Write formulas in KaTeX: `\( … \)` inline, `\[ … \]` in a `<div class="box eq">`.
- Tables go in `<div class="tbl">`.
- Code goes in `<pre><code>…</code></pre>` (escape `<`, `>` and `&`). Each block must run
  on its own: import what it needs, define its data, and `print` its results. The page
  turns every block into a runnable cell (Pyodide with NumPy and Matplotlib), and the
  build also puts the page's blocks, in order, into that week's notebook (`build/notebooks.py`),
  under the heading of the section they sit in. Test each block with `python3` first.
- Copy the top bar from an existing week page unchanged: it links to the dashboard, the
  handbook contents and the notebooks.
- Add the section to the page's nav, and update the footer's list of session dates.
- A new week page also needs a pager: link to the previous week and to the next week
  if it exists, and fix the previous page's pager so it links to the new page.
- Never copy slide screenshots or other course files into the site: they are the
  course's material. Explain with words, tables, formulas and code instead.
- Interactive figures in `handbook/assets/handbook.js` are out of scope for the workflow.

## Before you finish

Run both and fix every failure:

```bash
python -m unittest discover -s tests
python build/build.py --out site --notes notes
```

The tests check that every link in `coverage.yaml` reaches a real section, that ids are
unique, and (when the notes repo is checked out) that no name from its `blocklist.txt`
appears anywhere in the handbook.
