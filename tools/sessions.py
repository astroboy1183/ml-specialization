#!/usr/bin/env python3
"""Study sessions in the private notes repo.

Each study day is a folder, sessions/YYYY-MM-DD/, holding everything from that day: the
Gemini document of every meeting (long notes and transcript), short notes, anything else
written down. .docx, .txt and .md files are read. A loose file directly in sessions/ whose
name contains a date (2026-12-09 or Gemini's 2026_12_09) counts towards that day too.

    python tools/sessions.py pending --notes notes --work work

lists the days that coverage.yaml doesn't list yet, or that gained files since they were
written up, extracts each day's text and slide images into work/sessions/<date>/ for the
handbook writer, and prints `count=`, `dates=` and `files=` lines (the format of
$GITHUB_OUTPUT).
"""
import argparse
import json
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
READABLE = {'.docx', '.txt', '.md'}


def session_date(name):
    """The ISO date in a folder or file name, or None."""
    m = DATE.search(name)
    return f'{m[1]}-{m[2]}-{m[3]}' if m else None


def session_days(notes_dir):
    """[(ISO date, [file paths relative to sessions/])] for every study day, oldest first."""
    folder = Path(notes_dir) / 'sessions'
    if not folder.is_dir():
        return []
    days = {}
    for p in folder.rglob('*'):
        if not p.is_file() or p.suffix.lower() not in READABLE or p.name.startswith('.'):
            continue
        rel = p.relative_to(folder)
        d = session_date(rel.parts[0]) if len(rel.parts) > 1 else session_date(p.name)
        if d:
            days.setdefault(d, []).append(rel.as_posix())
    return sorted((d, sorted(fs)) for d, fs in days.items())


def pending(notes_dir, coverage):
    """Days that aren't written up yet, or that have files the write-up didn't use."""
    done = {str(s['date']): set(s.get('files') or []) for s in coverage.get('sessions') or []}
    return [(d, fs) for d, fs in session_days(notes_dir) if d not in done or not set(fs) <= done[d]]


def extract_day(notes_dir, files, out_dir):
    """Write one day's files into out_dir: notes.txt with every file's text under a
    `# FILE:` heading, and their pictures in images/ (prefixed 1-, 2-, … per file so the
    names don't clash)."""
    out_dir = Path(out_dir)
    (out_dir / 'images').mkdir(parents=True, exist_ok=True)
    parts = []
    for k, rel in enumerate(files, 1):
        path = Path(notes_dir) / 'sessions' / rel
        if path.suffix.lower() == '.docx':
            text = extract(path, out_dir, tag=f'{k}-')
        else:
            text = path.read_text(errors='replace')
        parts.append(f'# FILE: {rel}\n\n{text.rstrip()}\n')
    (out_dir / 'notes.txt').write_text('\n\n'.join(parts))
    return out_dir


def extract(docx, out_dir, tag=''):
    """The document's text (headings marked with #, list items with -, and each picture as
    [IMAGE name]); its pictures are written to out_dir/images/, their names starting with tag."""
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
                        text += f'[IMAGE {tag}{os.path.basename(target.get(rid[0], "?"))}]'
            if not text.strip():
                continue
            prefix = '#' * int(style[-1]) + ' ' if re.match(r'Heading\d', style) else ''
            if level is not None:
                prefix = '  ' * int(level.get(W + 'val')) + '- ' + prefix
            lines.append(prefix + text)
        for name in z.namelist():
            if name.startswith('word/media/'):
                (out_dir / 'images' / (tag + os.path.basename(name))).write_bytes(z.read(name))
    return '\n'.join(lines) + '\n'


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('command', choices=['pending', 'list'])
    ap.add_argument('--notes', default='notes', help='checkout of the private notes repo')
    ap.add_argument('--work', default='work', help='where to extract new sessions')
    args = ap.parse_args(argv)
    coverage = yaml.safe_load((ROOT / 'coverage.yaml').read_text()) or {}
    if args.command == 'list':
        for d, fs in session_days(args.notes):
            print(d, *fs, sep='\n  ')
        return
    new = pending(args.notes, coverage)
    for d, fs in new:
        extract_day(args.notes, fs, Path(args.work) / 'sessions' / d)
    print(f'count={len(new)}')
    print('dates=' + ','.join(d for d, _ in new))
    print('files=' + json.dumps({d: fs for d, fs in new}))


if __name__ == '__main__':
    sys.exit(main())
