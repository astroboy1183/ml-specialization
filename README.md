# Machine Learning Specialization: dashboard and handbook

Study notes and progress for Andrew Ng's
[Machine Learning Specialization](https://www.coursera.org/specializations/machine-learning-introduction)
(DeepLearning.AI and Stanford Online).

- **Dashboard:** <https://jayanthappalla.com/ml-specialization/>. The syllabus of all
  3 courses and 10 weeks, with every covered topic ticked and linked to its write-up.
- **Handbook:** <https://jayanthappalla.com/ml-specialization/handbook/>. One page per
  week: each idea explained once, with worked examples, interactive 3D figures, and
  Python code blocks you can edit and run in the browser (Pyodide).
- **Notebooks:** <https://jayanthappalla.com/ml-specialization/lab/tree/>. Each week's code
  as a Jupyter notebook, running in the browser with [JupyterLite](https://jupyterlite.readthedocs.io/).
  Nothing to install; edits are kept in your browser.

## How it updates

1. After each study day, its notes (the Google Meet "Notes by Gemini" document of each
   meeting, plus any other notes) go into that day's folder, `sessions/YYYY-MM-DD/`, in a
   private notes repository, and are pushed.
2. That repository sends a `notes-updated` event here. [`write-handbook.yml`](.github/workflows/write-handbook.yml)
   finds the days that aren't written up yet, or that gained files since. Claude Code writes them up following
   [`HANDBOOK_WRITING.md`](HANDBOOK_WRITING.md), and the workflow opens a pull request.
   Meanwhile [`deploy.yml`](.github/workflows/deploy.yml) rebuilds the dashboard, which shows
   the day as being written up.
3. If the tests pass (including the privacy check), the workflow merges the pull request and
   deploys: the new topics are ticked on the dashboard and the handbook pages go live. To
   review each write-up first, set the repository variable `HANDBOOK_REVIEW` to `true`; the
   pull request then waits for you. A daily scheduled run is a fallback.

The raw notes stay private: they contain conversation and personal details. Only the
written-up handbook is published, and a test checks it against a list of names that must
never appear.

## Layout

| Path | What it is |
|---|---|
| `syllabus.yaml` | Every course, week and topic, with stable ids |
| `coverage.yaml` | Which topics the handbook explains (topic id → page#section), and which study days (and their files) it was written from |
| `handbook/` | The week pages (`c1w1.html`, …), the contents-page template, and shared CSS, JS and the Python worker. `handbook.css` and `handbook.js` add the reading layout to every page: section rail or menu, progress bar, search, display settings (theme, text size, coloured symbols) and step-through figures |
| `handbook/assets/figures.js` | Draws the interactive figures (3D surfaces, 2D plots, network diagrams) from JSON specs written in the pages; [`FIGURES.md`](FIGURES.md) documents the spec |
| `dashboard/template.html` | The dashboard page; `build/build.py` fills it in |
| `build/build.py` | Builds `site/`: the dashboard at the root and the handbook under `handbook/` (the contents page with a card per week, and `search.json`, the search index); with `--lab`, also the notebooks and JupyterLite under `lab/` |
| `build/notebooks.py` | Turns each week page's code blocks into a notebook, so the handbook stays the only source |
| `tools/sessions.py` | Finds the study days in the notes repo and extracts each day's text and slides |
| `tests/` | Checks that the syllabus, coverage and pages agree, that every figure spec and code block is valid, and the privacy check |

## Build locally

```bash
pip install -r requirements.txt            # requirements-lab.txt as well for --lab
python -m unittest discover -s tests
python build/build.py --out site            # add --notes ../ml-specialization-notes to see waiting sessions,
                                            # and --lab to build the notebooks
python -m http.server -d site 8000          # the code blocks need http://, not file://
```

## Secrets

| Repository | Secret | What it needs |
|---|---|---|
| this one | `NOTES_READ_TOKEN` | Fine-grained token with Contents: read on `ml-specialization-notes` |
| this one | `CLAUDE_CODE_OAUTH_TOKEN` | Output of `claude setup-token` |
| `ml-specialization-notes` | `SITE_DISPATCH_TOKEN` | Fine-grained token with Contents: read and write on this repository |

Without them the site still builds and deploys from `coverage.yaml`. Only the automatic
write-ups and the "waiting" sessions on the dashboard need them.
