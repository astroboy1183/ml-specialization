"""Turn each handbook week page into a Jupyter notebook.

Every <pre><code> block on a week page is runnable Python, so the notebook for a week is
those blocks in page order, each after a heading that links back to its section of the
handbook. Blocks marked <pre data-run="colab"> need TensorFlow, which doesn't run in the
browser; they get a note saying to run the notebook in Google Colab. The handbook page stays the single source: nothing here is written by hand.

    python build/notebooks.py --out work/notebooks
"""
import argparse
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_URL = 'https://jayanthappalla.com/ml-specialization/'
WEEK_PAGE = re.compile(r'^c\dw\d\.html$')


class Page(HTMLParser):
    """Collects the page title and, for each code block, the section and headings above it."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title = ''
        self.blocks = []          # (section id, h2 text, h3 text or '', code, needs Colab)
        self.section = ''
        self.h2 = self.h3 = ''
        self._grab = None         # 'h1', 'h2', 'h3' or 'code' while inside one
        self._text = []
        self._in_pre = False
        self._colab = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'section' and a.get('id'):
            self.section, self.h2, self.h3 = a['id'], '', ''
        elif tag in ('h1', 'h2', 'h3'):
            self._grab, self._text = tag, []
        elif tag == 'pre':
            self._in_pre = True
            self._colab = a.get('data-run') == 'colab'
        elif tag == 'code' and self._in_pre:
            self._grab, self._text = 'code', []

    def handle_endtag(self, tag):
        if tag == 'pre':
            self._in_pre = False
        if tag != self._grab:
            return
        text = ''.join(self._text)
        self._grab = None
        if tag == 'code':
            self.blocks.append((self.section, self.h2, self.h3, text.strip('\n'), self._colab))
            return
        text = ' '.join(text.split())
        if tag == 'h1':
            self.title = text
        elif tag == 'h2':
            self.h2, self.h3 = text, ''
        else:
            self.h3 = text

    def handle_data(self, data):
        if self._grab:
            self._text.append(data)


def maths(text):
    """KaTeX \\( \\) delimiters become the $ $ that Jupyter Markdown understands."""
    return text.replace('\\(', '$').replace('\\)', '$')


def lines(text):
    parts = text.split('\n')
    return [p + '\n' for p in parts[:-1]] + [parts[-1]]


def cell(kind, text):
    c = {'cell_type': kind, 'metadata': {}, 'source': lines(text)}
    if kind == 'code':
        c.update(execution_count=None, outputs=[])
    return c


def notebook(page_path):
    page = Page()
    page.feed(page_path.read_text())
    if not page.blocks:
        return None
    url = SITE_URL + 'handbook/' + page_path.name
    cells = [cell('markdown', '\n'.join([
        f'# {maths(page.title)}',
        '',
        f'The runnable code from [this week\'s handbook page]({url}), one cell per example. '
        'Press **Shift + Enter** to run a cell. The first run takes a few seconds while '
        'Python loads in your browser; nothing is installed on your computer.',
        '',
        'Edits are saved in this browser only. Each heading links to the explanation in the handbook.',
    ]))]
    for section, h2, h3, code, colab in page.blocks:
        heading = f'## [{maths(h2)}]({url}#{section})'
        if h3:
            heading += f'\n\n### {maths(h3)}'
        if colab:
            heading += ('\n\n*This cell needs TensorFlow, which doesn\'t run in the browser. Download '
                        'the notebook (File → Download) and open it in [Google Colab]'
                        '(https://colab.research.google.com/) to run it.*')
        cells += [cell('markdown', heading), cell('code', code)]
    return {
        'cells': cells,
        'metadata': {
            'kernelspec': {'name': 'python', 'display_name': 'Python (Pyodide)', 'language': 'python'},
            'language_info': {'name': 'python'},
        },
        'nbformat': 4,
        'nbformat_minor': 5,
    }


def build(out, handbook=ROOT / 'handbook'):
    """Write one notebook per week page that has code. Returns the notebook names."""
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    written = []
    for page in sorted(handbook.glob('*.html')):
        if not WEEK_PAGE.match(page.name):
            continue
        nb = notebook(page)
        if nb:
            name = page.stem + '.ipynb'
            (out / name).write_text(json.dumps(nb, indent=1, ensure_ascii=False) + '\n')
            written.append(name)
    return written


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--out', default='work/notebooks')
    args = ap.parse_args()
    names = build(args.out)
    print(f'Wrote {len(names)} notebooks: {", ".join(names)}')
