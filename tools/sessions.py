#!/usr/bin/env python3
"""Study-session files in the private notes repo.

A session file is a .docx in the notes repo's sessions/ folder whose name contains its date,
either as 2026-12-09 or as Gemini's own 2026_12_09 ("Meeting started 2026_12_09 10_30 EST -
Notes by Gemini.docx"), so files can be pushed exactly as Google Meet saves them.

    python tools/sessions.py pending --notes notes --work work

lists the files that coverage.yaml doesn't mention yet, extracts each one's text and slide
images into work/sessions/<date>/ for the handbook writer, and prints `count=`, `dates=` and
`files=` lines (the format of $GITHUB_OUTPUT).
"""
import argparse
import os
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

import yaml

ROOT = Path(__file__).resolve().parent.parent
DATE = re.compile(r'(\d{4})[-_](\d{2})[-_](\d{2})')
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def session_date(name):
    """The ISO date in a session file name, or None."""
    m = DATE.search(name)
    return f'{m[1]}-{m[2]}-{m[3]}' if m else None


def session_files(notes_dir):
    """[(file name, ISO date)] for every session file, oldest first."""
    folder = Path(notes_dir) / 'sessions'
    if not folder.is_dir():
        return []
    found = [(p.name, session_date(p.name)) for p in folder.glob('*.docx')]
    return sorted((f, d) for f, d in found if d)


def pending(notes_dir, coverage):
    done = {s['file'] for s in coverage.get('sessions') or []}
    return [(f, d) for f, d in session_files(notes_dir) if f not in done]


def extract(docx, out_dir):
    """Write the document's text to notes.txt (headings marked with #, list items with -, and
    each picture as [IMAGE name]) and its pictures to images/."""
    out_dir = Path(out_dir)
    (out_dir / 'images').mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(docx) as z:
        root = ET.fromstring(z.read('word/document.xml'))
        rels = ET.fromstring(z.read('word/_rels/document.xml.rels'))
        target = {r.get('Id'): r.get('Target') for r in rels}
        lines = []
        for para in root.iter(W + 'p'):
            style = para.find(f'{W}pPr/{W}pStyle')
            style = style.get(W + 'val') if style is not None else ''
            level = para.find(f'{W}pPr/{W}numPr/{W}ilvl')
            text = ''
            for el in para.iter():
                if el.tag == W + 't':
                    text += el.text or ''
                elif el.tag == W + 'tab':
                    text += '\t'
                elif el.tag == W + 'br':
                    text += '\n'
                elif el.tag.endswith('}blip'):
                    rid = [v for k, v in el.attrib.items() if k.endswith('embed')]
                    if rid:
                        text += f'[IMAGE {os.path.basename(target.get(rid[0], "?"))}]'
            if not text.strip():
                continue
            prefix = '#' * int(style[-1]) + ' ' if re.match(r'Heading\d', style) else ''
            if level is not None:
                prefix = '  ' * int(level.get(W + 'val')) + '- ' + prefix
            lines.append(prefix + text)
        (out_dir / 'notes.txt').write_text('\n'.join(lines) + '\n')
        for name in z.namelist():
            if name.startswith('word/media/'):
                (out_dir / 'images' / os.path.basename(name)).write_bytes(z.read(name))
    return out_dir


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('command', choices=['pending', 'list'])
    ap.add_argument('--notes', default='notes', help='checkout of the private notes repo')
    ap.add_argument('--work', default='work', help='where to extract new sessions')
    args = ap.parse_args(argv)
    coverage = yaml.safe_load((ROOT / 'coverage.yaml').read_text()) or {}
    if args.command == 'list':
        for f, d in session_files(args.notes):
            print(d, f)
        return
    new = pending(args.notes, coverage)
    for f, d in new:
        extract(Path(args.notes) / 'sessions' / f, Path(args.work) / 'sessions' / d)
    print(f'count={len(new)}')
    print('dates=' + ','.join(d for _, d in new))
    print('files=' + '|'.join(f for f, _ in new))


if __name__ == '__main__':
    sys.exit(main())
