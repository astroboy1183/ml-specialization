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

1. After each study session, its notes (a Google Meet "Notes by Gemini" document) are
   pushed to a private notes repository.
2. That repository sends a `notes-updated` event here. [`write-handbook.yml`](.github/workflows/write-handbook.yml)
   finds the sessions that aren't written up yet. Claude Code writes them up following
   [`HANDBOOK_WRITING.md`](HANDBOOK_WRITING.md), and the workflow opens a pull request.
3. Merging the pull request runs [`deploy.yml`](.github/workflows/deploy.yml): tests, the
   build, and publication to GitHub Pages. A daily scheduled run is a fallback.

The raw notes stay private: they contain conversation and personal details. Only the
written-up handbook is published, and a test checks it against a list of names that must
never appear.

## Layout

| Path | What it is |
|---|---|
| `syllabus.yaml` | Every course, week and topic, with stable ids |
| `coverage.yaml` | Which topics the handbook explains (topic id → page#section), and which sessions it was written from |
| `handbook/` | The week pages (`c1w1.html`, …), the contents-page template, and shared CSS, JS and the Python worker |
| `dashboard/template.html` | The dashboard page; `build/build.py` fills it in |
| `build/build.py` | Builds `site/`: the dashboard at the root and the handbook under `handbook/`; with `--lab`, also the notebooks and JupyterLite under `lab/` |
| `build/notebooks.py` | Turns each week page's code blocks into a notebook, so the handbook stays the only source |
| `tools/sessions.py` | Finds session files in the notes repo and extracts their text and slides |
| `tests/` | Checks that the syllabus, coverage and pages agree, and the privacy check |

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
