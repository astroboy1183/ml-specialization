"""Checks that run before every build and on every handbook pull request."""
import json
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'build'))
sys.path.insert(0, str(ROOT / 'tools'))
import build  # noqa: E402
import notebooks  # noqa: E402
import sessions  # noqa: E402

# The private notes repo, if it is checked out next to the site (as in CI) or given by NOTES_DIR.
NOTES = Path(os.environ.get('NOTES_DIR', ROOT / 'notes'))


class SyllabusAndCoverage(unittest.TestCase):
    def test_no_problems(self):
        syllabus, coverage = build.load()
        self.assertEqual(build.check(syllabus, coverage), [])

    def test_every_week_has_topics(self):
        syllabus, _ = build.load()
        for w in build.weeks(syllabus):
            self.assertTrue(w['topics'], w['id'])

    def test_each_written_page_is_a_syllabus_week(self):
        syllabus, _ = build.load()
        ids = {w['id'] for w in build.weeks(syllabus)}
        for page in (ROOT / 'handbook').glob('*.html'):
            if page.name.endswith('.template.html'):
                continue
            self.assertIn(page.stem, ids, f'{page.name} should be named after a week id such as c1w3.html')

    def test_section_ids_are_unique(self):
        for page in (ROOT / 'handbook').glob('*.html'):
            ids = re.findall(r'\sid="([^"]+)"', page.read_text())
            dupes = {i for i in ids if ids.count(i) > 1}
            self.assertFalse(dupes, f'{page.name} repeats ids {dupes}')


class Build(unittest.TestCase):
    def test_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = build.build(tmp, built='2026-12-06')
            out = Path(tmp)
            for f in ['index.html', 'handbook/index.html', 'handbook/c1w1.html', 'handbook/assets/handbook.js']:
                self.assertTrue((out / f).is_file(), f)
            dash = (out / 'index.html').read_text()
            self.assertNotIn('{{', dash)
            self.assertIn(f'{data["done"]} of {data["total"]} topics covered', dash)
            self.assertFalse((out / 'handbook' / 'index.template.html').exists())
            docs = json.loads((out / 'handbook' / 'search.json').read_text())
            pages = {d['p'] for d in docs}
            self.assertEqual(pages, {w['page'] for w in data['weeks'] if w['page']})
            for d in docs:
                self.assertTrue(d['l'] and d['t'] and d['x'], d)
                self.assertNotIn('\\(', d['x'], f'{d["p"]}#{d["id"]}: maths source left in the search text')
            contents = (out / 'handbook' / 'index.html').read_text()
            for d in docs:
                self.assertIn(f'href="{d["p"]}#{d["id"]}"', contents, f'contents page has no link to {d["p"]}#{d["id"]}')


class Notebooks(unittest.TestCase):
    """Every code block on a week page becomes a notebook cell, so each must be valid Python."""

    def test_each_code_block_becomes_a_cell(self):
        with tempfile.TemporaryDirectory() as tmp:
            names = notebooks.build(tmp)
            for page in sorted((ROOT / 'handbook').glob('c*w*.html')):
                html_ = page.read_text()
                blocks = html_.count('<pre><code>') + html_.count('<pre data-run="colab"><code>')
                if not blocks:
                    continue
                self.assertIn(page.stem + '.ipynb', names)
                nb = json.loads((Path(tmp) / (page.stem + '.ipynb')).read_text())
                code = [''.join(c['source']) for c in nb['cells'] if c['cell_type'] == 'code']
                self.assertEqual(len(code), blocks, page.name)
                for i, src in enumerate(code, 1):
                    compile(src, f'{page.name} code block {i}', 'exec')
                    self.assertNotRegex(src, r'&(lt|gt|amp|quot);', f'{page.name} block {i} is still escaped')

    def test_week_pages_link_to_the_notebooks(self):
        for page in (ROOT / 'handbook').glob('c*w*.html'):
            self.assertIn('<a href="../lab/tree/">Notebooks</a>', page.read_text(), page.name)


class Figures(unittest.TestCase):
    """Every data-fig spec on a page parses, and every formula in it only uses names the
    figure knows (the same rules as the compiler in handbook/assets/figures.js)."""

    FN = {'exp', 'log', 'ln', 'log10', 'sqrt', 'abs', 'sin', 'cos', 'tan', 'tanh', 'min', 'max', 'pow',
          'floor', 'round', 'sign', 'sigmoid', 'relu', 'clip', 'step'}
    TOKEN = re.compile(r'\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_][A-Za-z_0-9]*)|(\*\*|[-+*/^(),]))')
    SPEC = re.compile(r'<div class="pane[^"]*" data-fig="(\w+)">\s*<script type="application/json">(.*?)</script>', re.S)

    def check_formula(self, where, src, names, cols):
        src, at, ids, depth, summing = str(src), 0, [], 0, []
        while src[at:].strip():
            m = self.TOKEN.match(src, at)
            self.assertIsNotNone(m, f'{where}: can\'t read "{src}" at "{src[at:at + 12]}"')
            at = m.end()
            if m[3] == '(':
                depth += 1
            elif m[3] == ')':
                depth -= 1
                if summing and depth < summing[-1]:
                    summing.pop()
            if m[2]:
                nxt = src[at:].lstrip()[:1]
                if nxt == '(':
                    if m[2] in ('sum', 'mean'):
                        self.assertTrue(cols, f'{where}: {m[2]}() needs "data"')
                        summing.append(depth + 1)
                    else:
                        self.assertIn(m[2], self.FN, f'{where}: unknown function {m[2]}() in "{src}"')
                elif m[2] not in names and m[2] not in ('pi', 'e'):
                    self.assertTrue(summing and m[2] in cols, f'{where}: unknown name "{m[2]}" in "{src}"')
        self.assertEqual(depth, 0, f'{where}: brackets don\'t match in "{src}"')

    def test_specs_and_formulas(self):
        for page in sorted((ROOT / 'handbook').glob('*.html')):
            text = page.read_text()
            found = self.SPEC.findall(text)
            self.assertEqual(len(found), text.count('data-fig="'), f'{page.name}: a figure is not in the expected form')
            for k, (kind, raw) in enumerate(found, 1):
                where = f'{page.name} figure {k}'
                self.assertIn(kind, ('2d', '3d', 'net'), where)
                spec = json.loads(raw)
                self.assertTrue(spec.get('alt'), f'{where}: needs "alt"')
                if kind == 'net':
                    layers = spec['layers']
                    for i, w in enumerate(spec.get('weights') or [], 1):
                        self.assertEqual(len(w['W']), layers[i]['units'], f'{where}: W of layer {i}')
                        self.assertTrue(all(len(r) == layers[i - 1]['units'] for r in w['W']), f'{where}: W of layer {i}')
                        self.assertEqual(len(w['b']), layers[i]['units'], f'{where}: b of layer {i}')
                    continue
                cols = set(spec.get('data') or {})
                if cols:
                    self.assertEqual(len({len(v) for v in spec['data'].values()}), 1, f'{where}: data columns differ in length')
                names = {spec.get('x', {}).get('var', 'x'), 'm'} | {p['name'] for p in spec.get('params') or []}
                plane = names | {spec.get('y', {}).get('var', 'y')}
                forms = []
                if kind == '3d':
                    forms += [(s['f'], plane) for s in spec.get('surfaces') or [{'f': spec.get('f')}]]
                    for c in spec.get('curves') or []:
                        forms += [(c['x'], names | plane | {'t'}), (c['y'], names | plane | {'t'})]
                        if c.get('z') not in (None, 'surface', 'floor'):
                            forms.append((c['z'], plane | {'t'}))
                else:
                    for c in spec.get('curves') or []:
                        forms += [(c['x'], names | {'t'}), (c['y'], names | {'t'})] if 't' in c else [(c['f'], names)]
                    for key in ('field', 'contours'):
                        if spec.get(key):
                            forms.append((spec[key]['f'], plane))
                    for ln in spec.get('lines') or []:
                        forms += [(ln[k], names) for k in ('x', 'y') if k in ln]
                forms += [(r['f'], names) for r in spec.get('readout') or []]
                for src, nm in forms:
                    self.check_formula(where, src, nm, cols)
                pts = spec.get('points') or []
                for ps in pts if isinstance(pts, list) else [pts]:
                    if 'data' in ps:
                        for col in ps['data'].values():
                            self.assertIn(col, cols, f'{where}: points use unknown column {col}')


class Steps(unittest.TestCase):
    """Step-through figures: a .steps block holds one figure and a list of steps, and each
    step's data-show only sets things that figure has (FIGURES.md, "Step-through figures")."""

    BLOCK = re.compile(r'<div class="steps">\s*(<div class="pane[^"]*" data-fig="(\w+)">\s*<script type="application/json">(.*?)</script>.*?</div>)\s*<ol>(.*?)</ol>\s*</div>', re.S)

    def test_steps(self):
        for page in sorted((ROOT / 'handbook').glob('*.html')):
            text = page.read_text()
            blocks = self.BLOCK.findall(text)
            self.assertEqual(len(blocks), text.count('class="steps"'), f'{page.name}: a .steps block is not in the expected form')
            for k, (_, kind, raw, items) in enumerate(blocks, 1):
                where = f'{page.name} step-through {k}'
                spec = json.loads(raw)
                shows = re.findall(r"<li data-show='(.*?)'>", items)
                self.assertGreaterEqual(len(shows), 2, f'{where}: needs at least two steps')
                self.assertEqual(len(shows), items.count('<li'), f'{where}: every step needs data-show')
                params = {p['name'] for p in spec.get('params') or []}
                for show in shows:
                    state = json.loads(show)
                    for key, val in state.items():
                        if key == 'k':
                            self.assertTrue(spec.get('descent'), f'{where}: "k" needs a figure with "descent"')
                            self.assertTrue(val == 'all' or (isinstance(val, int) and val >= 0), f'{where}: k = {val}')
                        elif key == 'layer':
                            self.assertEqual(kind, 'net', f'{where}: "layer" is only for network figures')
                            self.assertTrue(val == 'all' or 0 <= val < len(spec['layers']), f'{where}: layer = {val}')
                        else:
                            self.assertIn(key, params, f'{where}: "{key}" is not one of the figure\'s params')


class SessionFiles(unittest.TestCase):
    def test_dates_from_file_names(self):
        self.assertEqual(sessions.session_date('2026-12-09.docx'), '2026-12-09')
        self.assertEqual(sessions.session_date('Meeting started 2026_12_09 10_30 EST - Notes by Gemini.docx'), '2026-12-09')
        self.assertIsNone(sessions.session_date('notes.docx'))

    def test_a_day_is_a_folder_and_late_files_reopen_it(self):
        with tempfile.TemporaryDirectory() as tmp:
            day = Path(tmp, 'sessions', '2026-12-09')
            day.mkdir(parents=True)
            (day / 'a.txt').write_text('first meeting')
            (day / 'b.md').write_text('second meeting')
            (day / 'slides.png').write_bytes(b'')
            Path(tmp, 'sessions', 'Meeting started 2026_12_11 10_00 EST.txt').write_text('loose file')
            days = sessions.session_days(tmp)
            self.assertEqual(days, [('2026-12-09', ['2026-12-09/a.txt', '2026-12-09/b.md']),
                                    ('2026-12-11', ['Meeting started 2026_12_11 10_00 EST.txt'])])
            done = {'sessions': [{'date': '2026-12-09', 'files': ['2026-12-09/a.txt', '2026-12-09/b.md']}]}
            self.assertEqual([d for d, _ in sessions.pending(tmp, done)], ['2026-12-11'])
            (day / 'c.txt').write_text('late notes')
            self.assertEqual([d for d, _ in sessions.pending(tmp, done)], ['2026-12-09', '2026-12-11'])
            out = sessions.extract_day(tmp, sessions.session_days(tmp)[0][1], Path(tmp, 'work'))
            text = (out / 'notes.txt').read_text()
            self.assertEqual(text.count('# FILE: '), 3)
            self.assertIn('late notes', text)


@unittest.skipUnless((NOTES / 'blocklist.txt').is_file(), 'needs the private notes repo')
class Privacy(unittest.TestCase):
    """Nothing personal from the session notes may reach the public site."""

    def test_no_blocked_words(self):
        words = [w.strip() for w in (NOTES / 'blocklist.txt').read_text().splitlines()
                 if w.strip() and not w.startswith('#')]
        pattern = re.compile(r'\b(' + '|'.join(map(re.escape, words)) + r')\b', re.I)
        skip = {'.git', 'site', 'work', 'notes', '__pycache__', '.venv'}
        text = {'.html', '.css', '.js', '.md', '.yaml', '.yml', '.py', '.txt', '.json', '.ipynb'}
        for path in ROOT.rglob('*'):
            rel = path.relative_to(ROOT)
            if path.is_file() and path.suffix in text and not skip & set(rel.parts):
                text = path.read_text(errors='replace')
                if rel == Path('syllabus.yaml'):
                    # The site owner is named once, on purpose, for the dashboard.
                    text = text.replace(f'name: {build.load()[0]["owner"]["name"]}\n', '', 1)
                hit = pattern.search(text)
                self.assertIsNone(hit, f'{rel} contains a blocked word')


if __name__ == '__main__':
    unittest.main()
