"""Checks that run before every build and on every handbook pull request."""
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


class SessionFiles(unittest.TestCase):
    def test_dates_from_file_names(self):
        self.assertEqual(sessions.session_date('2026-12-09.docx'), '2026-12-09')
        self.assertEqual(sessions.session_date('Meeting started 2026_12_09 10_30 EST - Notes by Gemini.docx'), '2026-12-09')
        self.assertIsNone(sessions.session_date('notes.docx'))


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
                hit = pattern.search(path.read_text(errors='replace'))
                self.assertIsNone(hit, f'{rel} contains a blocked word')


if __name__ == '__main__':
    unittest.main()
