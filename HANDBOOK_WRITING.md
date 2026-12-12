# How to write up a study session

Instructions for whoever turns a new study session into handbook pages: the
`write-handbook` GitHub workflow (Claude Code) or a person doing it by hand. Read the
whole file before you start.

## What you get

Each study day is a folder in the private notes repo (`sessions/YYYY-MM-DD/`) and is
extracted to `work/sessions/<date>/`:

- `notes.txt`: every file of that day, each under a `# FILE: <name>` heading. A day can
  have several meetings. Each Gemini file holds short notes, long notes and the full
  transcript, with `[IMAGE name]` where a slide screenshot appeared.
- `images/`: those slide screenshots, named `1-image3.jpg` for the first file's
  `image3.jpg` and so on. Open them: they are the most reliable source for formulas,
  notation and numbers.

The notes come from automatic transcription of a study session of the
[Machine Learning Specialization](https://www.coursera.org/specializations/machine-learning-introduction).
They contain course content, conversation, and some personal talk.

## What you produce

1. New or extended handbook pages in `handbook/`, one page per syllabus week, named
   after the week id in `syllabus.yaml` (`c1w3.html`, `c2w1.html` and so on).
2. An updated `coverage.yaml`:
   - add one `sessions` entry per study day: `date`, `files` (that day's files exactly as
     given, paths under `sessions/`), and the syllabus topic ids the day covered. If the day
     is already listed, it has new files: add them to its `files` and extend its `topics`;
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

**Cover everything, in depth.** Every course topic the session discusses must end up in
the handbook, explained in full: what it is, why it matters, the formula with every symbol
explained, at least one worked example with real numbers, and the common mistakes (the
quizzes discussed in sessions are a good guide to these). A reader who missed the session
should be able to learn the topic from the page alone.

**Show it.** Give every topic that has a shape an interactive figure (`FIGURES.md`):

- a 3D surface wherever something depends on two inputs: cost surfaces over (w, b), a
  model plane over two features, a sigmoid surface over two features with its decision
  boundary, two surfaces compared side by side;
- a 2D plot with sliders where one parameter changes a curve: the sigmoid, polynomial fits,
  learning curves, a decision boundary in the plane of two features, a contour plot with
  a gradient descent path;
- a network diagram for neural networks, with weights when forward propagation is the
  point.

A figure must make its point at a glance and say in its caption what to try. Work out
every number a figure or caption claims by running Python first.

## How a page is built

Copy the structure of `handbook/c1w1.html` and `handbook/c1w2.html` exactly: the same
`<head>`, top bar, hero, section nav, footer and scripts. Use only the CSS classes that
already exist in `handbook/assets/handbook.css`.

The look and the navigation come from that structure. `handbook.css` and `handbook.js`
turn the section nav into a side rail (or a "Sections" menu on smaller screens) that
follows the reader, and add the reading-progress bar, search, the display settings
(theme, text size, coloured symbols) and the symbol key. So keep the markup as it is in
the existing pages, and don't add navigation, styles or scripts of your own. The `<head>`
loads the fonts and applies the reader's display settings before the page draws: copy it
unchanged. Search indexes every section's heading and text, so a clear `<h2>` helps
readers find the section.

- One `<section class="band" id="short-id">` per topic, with a `.main` column and a
  `.side` aside holding two or three "Check yourself" questions in `<details>`.
- Explain simply, then precisely. Give every idea at least one worked example in a
  `<div class="ex">` with real numbers.
- Write formulas in KaTeX: `\( … \)` inline, `\[ … \]` in a `<div class="box eq">`.
- The page gives the model's symbols one colour each, everywhere: \(w\) (weights),
  \(b\) (bias), \(x\) (inputs) and \(\alpha\) (learning rate), including bold and
  vector forms (`\mathbf{w}`, `\vec{x}`) and capitals (`W`, `X`). This works only on
  KaTeX, so write these symbols as `\(w\)` in running text too, not as plain letters.
  Don't use these letters for anything else; pick another letter for a counter or a
  constant.
- Tables go in `<div class="tbl">`.
- Code goes in `<pre><code>…</code></pre>` (escape `<`, `>` and `&`). Each block must run
  on its own: import what it needs, define its data, and `print` its results. The page
  turns every block into a runnable cell (Pyodide with NumPy, Matplotlib, pandas and
  scikit-learn), and the build also puts the page's blocks, in order, into that week's
  notebook (`build/notebooks.py`), under the heading of the section they sit in. Test each
  block with `python3` first.
- TensorFlow doesn't run in the browser. Put TensorFlow code in `<pre data-run="colab"><code>`:
  the page then says to run it in Google Colab instead of showing a Run button. Where you
  can, follow it with the same computation in NumPy in an ordinary block, so the reader
  can still run it.
- Copy the top bar from an existing week page unchanged: it links to the dashboard, the
  handbook contents and the notebooks.
- Add the section to the page's nav, and update the footer's list of session dates.
- A new week page also needs a pager: link to the previous week and to the next week
  if it exists, and fix the previous page's pager so it links to the new page.
- Never copy slide screenshots or other course files into the site: they are the
  course's material. Explain with words, tables, formulas and code instead.
- Figures are written in the page as `data-fig` specs (`FIGURES.md`). Don't edit
  `handbook/assets/`; if a figure needs something the spec can't do, choose a different
  figure.
- Where the order of events is the point (gradient descent taking its steps, forward
  propagation layer by layer), a figure can be stepped through: the reader clicks through
  numbered steps and the figure changes with each one ("Step-through figures" in
  `FIGURES.md`). Use it sparingly, at most once or twice a page. An ordinary figure with
  sliders is the default.

## Before you finish

Run both and fix every failure:

```bash
python -m unittest discover -s tests
python build/build.py --out site --notes notes
```

The tests check that every link in `coverage.yaml` reaches a real section, that ids are
unique, that every figure spec parses and its formulas only use names it knows, that every
step-through only sets things its figure has, that every code block is valid Python, and (when the notes repo is checked out) that no name from its
`blocklist.txt` appears anywhere in the handbook.
