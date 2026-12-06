#!/usr/bin/env python3
"""Build the site: the progress dashboard at the root and the handbook under handbook/.

    python build/build.py --out site [--notes notes]

--notes is a checkout of the private notes repo. It is optional: without it the dashboard
shows the sessions listed in coverage.yaml and can't tell whether new notes are waiting.
"""
import argparse
import html
import shutil
import sys
from datetime import date
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
import sessions as session_files  # noqa: E402

REPO_URL = 'https://github.com/astroboy1183/ml-specialization'
esc = html.escape


def load(root=ROOT):
    syllabus = yaml.safe_load((root / 'syllabus.yaml').read_text())
    coverage = yaml.safe_load((root / 'coverage.yaml').read_text()) or {}
    coverage.setdefault('topics', {})
    coverage.setdefault('sessions', [])
    return syllabus, coverage


def weeks(syllabus):
    """Every week in order, with its course, its number inside the course and overall."""
    out, n = [], 0
    for ci, course in enumerate(syllabus['courses'], 1):
        for wi, week in enumerate(course['weeks'], 1):
            n += 1
            out.append({'course': course, 'cn': ci, 'wn': wi, 'n': n, **week})
    return out


def check(syllabus, coverage, handbook=ROOT / 'handbook'):
    """Problems that would make the dashboard wrong. An empty list means all is well."""
    errors, topics = [], {}
    for w in weeks(syllabus):
        for t in w['topics']:
            if t['id'] in topics:
                errors.append(f'syllabus.yaml: topic id {t["id"]} is used twice')
            if not t['id'].startswith(w['id'] + '-'):
                errors.append(f'syllabus.yaml: topic id {t["id"]} should start with {w["id"]}-')
            topics[t['id']] = t
    for tid, link in coverage['topics'].items():
        if tid not in topics:
            errors.append(f'coverage.yaml: {tid} is not a topic in syllabus.yaml')
        page, _, anchor = str(link).partition('#')
        path = handbook / page
        if not path.is_file():
            errors.append(f'coverage.yaml: {tid} links to {page}, which does not exist')
        elif anchor and f'id="{anchor}"' not in path.read_text():
            errors.append(f'coverage.yaml: {tid} links to #{anchor}, which {page} does not have')
    for s in coverage['sessions']:
        for key in ('file', 'date', 'topics'):
            if key not in s:
                errors.append(f'coverage.yaml: a session has no {key}')
        for tid in s.get('topics') or []:
            if tid not in topics:
                errors.append(f'coverage.yaml: session {s.get("file")} lists unknown topic {tid}')
    return errors


def nice_date(iso):
    d = date.fromisoformat(str(iso))
    return f'{d.day} {d.strftime("%b %Y")}'


def collect(syllabus, coverage, notes=None, handbook=ROOT / 'handbook'):
    """Everything the dashboard and the handbook contents page show."""
    covered = coverage['topics']
    names = {t['id']: t['title'] for w in weeks(syllabus) for t in w['topics']}
    order = {t['id']: i for i, t in enumerate(t for w in weeks(syllabus) for t in w['topics'])}
    week_of = {t['id']: w['id'] for w in weeks(syllabus) for t in w['topics']}
    ws = []
    for w in weeks(syllabus):
        page = f'{w["id"]}.html'
        ws.append({**w, 'page': page if (handbook / page).is_file() else None,
                   'total': len(w['topics']), 'done': sum(t['id'] in covered for t in w['topics'])})
    seen, sessions = set(), []
    for s in sorted(coverage['sessions'], key=lambda s: str(s['date'])):
        new = [t for t in s['topics'] if t not in seen]
        seen.update(s['topics'])
        sessions.append({**s, 'date': str(s['date']), 'new': new})
    waiting = session_files.pending(notes, coverage) if notes else []
    current = None
    if covered:
        last = max(covered, key=lambda t: order[t])
        current = next(w for w in ws if w['id'] == week_of[last])
    total = sum(w['total'] for w in ws)
    return {'weeks': ws, 'sessions': sessions, 'waiting': waiting, 'names': names,
            'covered': covered, 'current': current, 'total': total, 'done': len(covered),
            'started': sum(w['done'] > 0 for w in ws), 'pages': sum(bool(w['page']) for w in ws)}


def week_label(w):
    return f'Course {w["cn"]}, Week {w["wn"]}'


# ---------- dashboard ----------

def render_dashboard(syllabus, data, built):
    spec, ws, cur = syllabus['specialization'], data['weeks'], data['current']
    last = data['sessions'][-1] if data['sessions'] else None
    if cur:
        state = 'done' if cur['done'] == cur['total'] else 'under way'
        title = f'{week_label(cur)} {state}: {data["done"]} of {data["total"]} topics covered'
    else:
        title = f'Starting out: 0 of {data["total"]} topics covered'

    tiles = [
        ('Topics covered', f'{data["done"]} <small>of {data["total"]}</small>',
         f'+{len(last["new"])} in the latest session' if last else 'None yet'),
        ('Weeks started', f'{data["started"]} <small>of {len(ws)}</small>',
         f'Now on {week_label(cur)}' if cur else 'Not started'),
        ('Study sessions', str(len(data['sessions'])),
         f'Latest on {nice_date(last["date"])}' if last else 'None yet'),
        ('Handbook pages', str(data['pages']), 'One page per week'),
    ]
    if data['waiting']:
        n = len(data['waiting'])
        tiles[2] = ('Study sessions', str(len(data['sessions']) + n),
                    f'{n} new {"session" if n == 1 else "sessions"} being written up')
    tiles_html = ''.join(f'<div class="tile"><span>{esc(a)}</span><b>{b}</b><em>{esc(c)}</em></div>'
                         for a, b, c in tiles)

    rows = []
    for ci, course in enumerate(syllabus['courses'], 1):
        cells = []
        for w in (w for w in ws if w['cn'] == ci):
            pct = round(100 * w['done'] / w['total'])
            now = cur is not None and w['id'] == cur['id']
            href = f'handbook/{w["page"]}' if w['page'] else f'#{w["id"]}'
            cells.append(
                f'<a class="wk{" now" if now else ""}{" full" if pct == 100 else ""}" href="{href}">'
                f'<span class="wn">Week {w["wn"]}{"<i>Now</i>" if now else ""}</span>'
                f'<span class="wt">{esc(w["title"])}</span>'
                f'<span class="meter" role="img" aria-label="{w["done"]} of {w["total"]} topics covered"><span style="width:{pct}%"></span></span>'
                f'<span class="wc">{w["done"]} of {w["total"]} topics</span></a>')
        rows.append(f'<div class="crow"><div class="cname"><b>Course {ci}</b>{esc(course["title"])}</div>'
                    f'<div class="cweeks" style="--n:{len(course["weeks"])}">{"".join(cells)}</div></div>')

    tabs, panels = [], []
    for ci, course in enumerate(syllabus['courses'], 1):
        cw = [w for w in ws if w['cn'] == ci]
        done = sum(w['done'] for w in cw)
        total = sum(w['total'] for w in cw)
        tabs.append(f'<button type="button" role="tab" id="tab-c{ci}" aria-controls="panel-c{ci}">'
                    f'Course {ci} <small>{done} of {total}</small></button>')
        cards = []
        for w in cw:
            items = []
            for t in w['topics']:
                opt = ' <small>optional</small>' if t.get('optional') else ''
                link = data['covered'].get(t['id'])
                if link:
                    items.append(f'<li class="done"><a href="handbook/{esc(str(link))}">{esc(t["title"])}</a>{opt}</li>')
                else:
                    items.append(f'<li>{esc(t["title"])}{opt}</li>')
            page = (f'<a class="read" href="handbook/{w["page"]}">Read the {esc(week_label(w))} page</a>'
                    if w['page'] else '<span class="read none">No handbook page yet</span>')
            cards.append(f'<article class="card" id="{w["id"]}"><h3>Week {w["wn"]}: {esc(w["title"])}</h3>'
                         f'<p class="cc">{w["done"]} of {w["total"]} topics covered</p><ul class="tl">{"".join(items)}</ul>{page}</article>')
        panels.append(f'<div class="panel" role="tabpanel" id="panel-c{ci}" aria-labelledby="tab-c{ci}">'
                      f'<h3 class="ptitle">Course {ci}: {esc(course["title"])}</h3><div class="cards">{"".join(cards)}</div></div>')

    srows = []
    for s in reversed(data['sessions']):
        topics = ', '.join(esc(data['names'][t]) for t in s['topics'])
        new = len(s['new'])
        srows.append(f'<tr><td class="nw">{esc(nice_date(s["date"]))}</td><td>{topics}</td>'
                     f'<td class="n">{new if new else "–"}</td></tr>')
    for f, d in reversed(data['waiting']):
        srows.insert(0, f'<tr class="wait"><td class="nw">{esc(nice_date(d))}</td>'
                        f'<td>Notes received. The write-up is on its way.</td><td class="n">…</td></tr>')

    facts = ''.join(f'<div class="fact"><b>{esc(str(f["value"]))}</b><span>{esc(f["label"])}</span></div>'
                    for f in spec['facts'])
    fill = {
        'TITLE': esc(title),
        'TILES': tiles_html,
        'ROADMAP': ''.join(rows),
        'TABS': ''.join(tabs),
        'PANELS': ''.join(panels),
        'SESSIONS': ''.join(srows) or '<tr><td colspan="3">No sessions yet.</td></tr>',
        'FACTS': facts,
        'SPEC_NAME': esc(spec['name']),
        'SPEC_BY': esc(spec['by']),
        'INSTRUCTOR': esc(spec['instructor']),
        'COURSE_URL': esc(spec['url']),
        'LEVEL': esc(spec['level']),
        'TOOLS': esc(', '.join(spec['tools'])),
        'APPROACH': esc(spec['approach']),
        'NOT_COVERED': esc(spec['not_covered']),
        'REPO_URL': REPO_URL,
        'BUILT': esc(nice_date(built)),
    }
    out = (ROOT / 'dashboard' / 'template.html').read_text()
    for k, v in fill.items():
        out = out.replace('{{' + k + '}}', v)
    return out


# ---------- handbook contents page ----------

def render_contents(syllabus, data):
    parts = []
    for ci, course in enumerate(syllabus['courses'], 1):
        items = []
        for w in (w for w in data['weeks'] if w['cn'] == ci):
            label = f'Week {w["wn"]}: {esc(w["title"])}'
            if w['page']:
                items.append(f'<li><a href="{w["page"]}">{label}</a> <span class="small">{w["done"]} of {w["total"]} topics</span></li>')
            else:
                items.append(f'<li class="small">{label}: not reached yet</li>')
        parts.append(f'<h2>Course {ci}: {esc(course["title"])}</h2><ul>{"".join(items)}</ul>')
    return '\n'.join(parts)


def build(out, notes=None, built=None):
    syllabus, coverage = load()
    errors = check(syllabus, coverage)
    if errors:
        raise SystemExit('Build stopped:\n  ' + '\n  '.join(errors))
    data = collect(syllabus, coverage, notes)
    out = Path(out)
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(ROOT / 'handbook', out / 'handbook', ignore=shutil.ignore_patterns('*.template.html'))
    template = (ROOT / 'handbook' / 'index.template.html').read_text()
    (out / 'handbook' / 'index.html').write_text(template.replace('<!--CONTENTS-->', render_contents(syllabus, data)))
    (out / 'index.html').write_text(render_dashboard(syllabus, data, built or date.today().isoformat()))
    (out / '.nojekyll').write_text('')
    return data


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default='site')
    ap.add_argument('--notes', help='checkout of the private notes repo (optional)')
    args = ap.parse_args(argv)
    notes = args.notes if args.notes and Path(args.notes).is_dir() else None
    data = build(args.out, notes)
    print(f'Built {args.out}: {data["done"]} of {data["total"]} topics, {len(data["sessions"])} sessions, '
          f'{len(data["waiting"])} waiting, {data["pages"]} handbook pages')


if __name__ == '__main__':
    main()
