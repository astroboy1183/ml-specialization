#!/usr/bin/env python3
"""Build the site: the progress dashboard at the root and the handbook under handbook/.

    python build/build.py --out site [--notes notes] [--lab]

--notes is a checkout of the private notes repo. It is optional: without it the dashboard
shows the sessions listed in coverage.yaml and can't tell whether new notes are waiting.

--lab also turns each week's code into a notebook (notebooks/) and builds JupyterLite (lab/),
so the notebooks run in the browser. It needs requirements-lab.txt.
"""
import argparse
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from html.parser import HTMLParser
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tools'))
sys.path.insert(0, str(ROOT / 'build'))
import sessions as session_files  # noqa: E402
import notebooks  # noqa: E402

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
    seen = set()
    for s in coverage['sessions']:
        for key in ('date', 'files', 'topics'):
            if key not in s:
                errors.append(f'coverage.yaml: a session has no {key}')
        d = str(s.get('date'))
        if d in seen:
            errors.append(f'coverage.yaml: {d} is listed twice; one entry per day')
        seen.add(d)
        for f in s.get('files') or []:
            if session_files.session_date(str(f).split('/')[0]) != d:
                errors.append(f'coverage.yaml: {f} is not in the {d} folder')
        for tid in s.get('topics') or []:
            if tid not in topics:
                errors.append(f'coverage.yaml: session {d} lists unknown topic {tid}')
    return errors


def meetings(files):
    """How many meetings a day's files record: one per Gemini document (.docx), or one for a
    day that only has typed notes."""
    return sum(str(f).lower().endswith('.docx') for f in files) or (1 if files else 0)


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
        sessions.append({**s, 'date': str(s['date']), 'new': new, 'meetings': meetings(s.get('files') or [])})
    waiting = session_files.pending(notes, coverage) if notes else []
    current = None
    if covered:
        last = max(covered, key=lambda t: order[t])
        current = next(w for w in ws if w['id'] == week_of[last])
    total = sum(w['total'] for w in ws)
    blocks = [(handbook / w['page']).read_text().count('<pre><code>') for w in ws if w['page']]
    return {'examples': sum(blocks), 'notebooks': sum(b > 0 for b in blocks),
            'weeks': ws, 'sessions': sessions, 'waiting': waiting, 'names': names,
            'covered': covered, 'current': current, 'total': total, 'done': len(covered),
            'started': sum(w['done'] > 0 for w in ws), 'pages': sum(bool(w['page']) for w in ws)}


def week_label(w):
    return f'Course {w["cn"]}, Week {w["wn"]}'


# ---------- dashboard ----------

ICONS = {
    'topics': '<path d="M12 3 3 7.5l9 4.5 9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>',
    'sessions': '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    'pages': '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    'code': '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
}


def icon(name):
    return f'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>'


def short_date(iso):
    d = date.fromisoformat(str(iso))
    return f'{d.day} {d.strftime("%b")}'


def count(value):
    """A number the page counts up to: '~95' keeps its '~'."""
    m = re.fullmatch(r'(\D*)(\d+)(\D*)', str(value))
    if not m:
        return esc(str(value))
    pre, num, suf = m.groups()
    attrs = f' data-count="{num}"' + (f' data-pre="{esc(pre)}"' if pre else '') + (f' data-suf="{esc(suf)}"' if suf else '')
    return f'<b{attrs}>{esc(str(value))}'


def topic_chips(topic_ids, data, new=()):
    items = []
    for t in topic_ids:
        name, link = esc(data['names'][t]), data['covered'].get(t)
        inner = f'<a href="handbook/{esc(str(link))}">{name}</a>' if link else f'<span>{name}</span>'
        items.append(f'<li{" class=new" if t in new else ""}>{inner}</li>')
    return f'<ul class="chips">{"".join(items)}</ul>'


def render_curve(data, ws):
    """Cumulative topics after each session, as a line over a plot grid."""
    points = [('Start', 0, None)]
    for s in data['sessions']:
        points.append((short_date(s['date']), points[-1][1] + len(s['new']), s))
    done, cur = data['done'], data['current']
    # The next milestone: the end of the current course (counted from the start of the specialization).
    course_ends = []
    for ci in sorted({w['cn'] for w in ws}):
        course_ends.append((ci, sum(w['total'] for w in ws if w['cn'] <= ci)))
    target = next(((ci, n) for ci, n in course_ends if n > done), course_ends[-1])
    top = max(target[1], done)
    step = 5 if top <= 40 else 10 if top <= 100 else 20
    ymax = (int(top * 1.12) // step + 1) * step
    n = len(points)
    xs = [50.0] if n == 1 else [100 * i / (n - 1) for i in range(n)]
    ys = [100 * v / ymax for _, v, _ in points]
    X = [x * 10 for x in xs]                 # the svg is 1000 x 400, stretched to the box
    Y = [400 - y * 4 for y in ys]
    line = f'M{X[0]:.1f} {Y[0]:.1f}'
    for i in range(1, n):
        mid = (X[i - 1] + X[i]) / 2
        line += f' C{mid:.1f} {Y[i - 1]:.1f} {mid:.1f} {Y[i]:.1f} {X[i]:.1f} {Y[i]:.1f}'
    area = f'{line} L{X[-1]:.1f} 400 L{X[0]:.1f} 400 Z'
    ns = 'vector-effect="non-scaling-stroke"'
    grid = ''.join(f'<line class="gl" x1="0" x2="1000" y1="{400 - v / ymax * 400:.1f}" y2="{400 - v / ymax * 400:.1f}" {ns}/>'
                   for v in range(0, ymax + 1, step))
    ty = 400 - target[1] / ymax * 400
    svg = (f'<svg viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true"><defs>'
           f'<linearGradient id="lg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#21918c"/><stop offset=".65" stop-color="#5ec962"/><stop offset="1" stop-color="#fde725"/></linearGradient>'
           f'<linearGradient id="ag" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5ec962" stop-opacity=".32"/><stop offset="1" stop-color="#21918c" stop-opacity="0"/></linearGradient></defs>'
           f'{grid}<line class="tg" x1="0" x2="1000" y1="{ty:.1f}" y2="{ty:.1f}" {ns}/>'
           f'<path class="area" d="{area}"/><path class="line" d="{line}" pathLength="1" {ns}/></svg>')
    ylabels = ''.join(f'<span class="yl" style="bottom:{100 * v / ymax:.2f}%">{v}</span>' for v in range(0, ymax + 1, step))
    every = max(1, -(-n // 7))
    xlabels = ''
    for i, (label, _, _) in enumerate(points):
        if i % every == 0 or i == n - 1:
            pos = ' first' if i == 0 and n > 1 else ' last' if i == n - 1 and n > 1 else ''
            xlabels += f'<span class="xl{pos}" style="left:{xs[i]:.2f}%">{esc(label)}</span>'
    dots = ''
    for i, (label, total, s) in enumerate(points):
        style = f'left:{xs[i]:.2f}%;bottom:{ys[i]:.2f}%;--d:{0.5 + 0.25 * i:.2f}s'
        if s is None:
            dots += f'<span class="dot start" style="{style}"></span>'
            continue
        new, is_last = len(s['new']), i == n - 1
        two = f'{s["meetings"]} sessions, ' if s['meetings'] > 1 else ''
        tip = f'{nice_date(s["date"])}: {two}{len(s["topics"])} topics, {new} new. {total} in total.'
        mark = f'{total} topics' if is_last else (f'+{new}' if new else '')
        side = ' last' if is_last else ' r' if xs[i] > 60 else ' l' if xs[i] < 25 else ''  # keep tooltips inside the chart
        dots += (f'<span class="dot{side}" style="{style}" tabindex="0" aria-label="{esc(tip)}">'
                 f'<i>{esc(mark)}</i><span class="tip">{esc(tip)}</span></span>')
    goal = f'Course {target[0]} complete · {target[1]}'
    return (f'<div class="plot" role="img" aria-label="Learning curve: {done} topics covered after {len(data["sessions"])} study days">'
            f'{svg}{ylabels}{xlabels}<span class="tgl" style="bottom:{100 * target[1] / ymax:.2f}%">{esc(goal)}</span>{dots}</div>')


def render_contours():
    """The background: a bowl-shaped cost function's contour lines."""
    return ''.join(f'<ellipse cx="930" cy="300" rx="{58 * k}" ry="{30 * k}"/>' for k in range(1, 16))


def render_dashboard(syllabus, data, built):
    spec, owner, ws, cur = syllabus['specialization'], syllabus['owner'], data['weeks'], data['current']
    last = data['sessions'][-1] if data['sessions'] else None
    pct = round(100 * data['done'] / data['total']) if data['total'] else 0
    now_label = f'Course {cur["cn"]} · Week {cur["wn"]}' if cur else 'Starting out'

    first = data['sessions'][0] if data['sessions'] else None
    pills = [f'<span class="pill">{esc(now_label)}</span>']
    if first:
        pills.append(f'<span class="pill">Started {esc(nice_date(first["date"]))}</span>')
    if data['waiting']:
        k = len(data['waiting'])
        pills.append(f'<span class="pill wait"><i></i>Notes from {k} {"day" if k == 1 else "days"} being written up</span>')
    pills.append('<span class="pill"><i></i>Auto-updating</span>')

    groups = []
    for ci, course in enumerate(syllabus['courses'], 1):
        cw = [w for w in ws if w['cn'] == ci]
        segs = []
        for w in cw:
            wpct = round(100 * w['done'] / w['total'])
            now = cur is not None and w['id'] == cur['id']
            label = f'{week_label(w)}: {w["title"]}. {w["done"]} of {w["total"]} topics covered'
            here = f'<span class="here">You are here · Week {w["wn"]}</span>' if now else ''
            segs.append(f'<a class="seg{" now" if now else ""}" href="#{w["id"]}" style="flex:{w["total"]}" title="{esc(label)}" aria-label="{esc(label)}">'
                        f'<span class="clip"><span class="fill" style="width:{wpct}%"></span></span><span class="sl">W{w["wn"]}</span>{here}</a>')
        groups.append(f'<div class="cg" style="flex:{sum(w["total"] for w in cw)}"><span class="cl">Course {ci}</span><div class="segs">{"".join(segs)}</div></div>')

    n_sessions = sum(s['meetings'] for s in data['sessions'])
    days = len(data['sessions'])
    sessions_note = f'On {days} {"day" if days == 1 else "days"}, latest {nice_date(last["date"])}' if last else 'None yet'
    if data['waiting']:
        known = {s['date']: set(s.get('files') or []) for s in data['sessions']}
        n_sessions += sum(meetings(set(fs) - known.get(d, set())) for d, fs in data['waiting'])
        k = len(data['waiting'])
        sessions_note = f'Notes from {k} {"day" if k == 1 else "days"} being written up'
    stats = [
        ('topics', data['done'], f'of {data["total"]}', 'topics covered',
         f'+{len(last["new"])} in the latest session' if last else 'None yet'),
        ('sessions', n_sessions, '', 'study sessions', sessions_note),
        ('pages', data['pages'], f'of {len(ws)}', 'handbook pages', 'One page per week, with 3D figures'),
        ('code', data['examples'], '', 'runnable examples',
         f'In the pages and {data["notebooks"]} notebook{"s" if data["notebooks"] != 1 else ""}'),
    ]
    stats_html = ''.join(
        f'<div class="stat rv">{icon(ic)}<b data-count="{num}">{num}{f"<small>{esc(of)}</small>" if of else ""}</b>'
        f'<span class="lbl">{esc(lbl)}</span><em>{esc(note)}</em></div>' for ic, num, of, lbl, note in stats)

    if last:
        latest = (f'<p class="eyebrow">Latest session</p><h3>{esc(nice_date(last["date"]))}</h3>'
                  f'<p class="meta">{len(last["topics"])} topics · {len(last["new"])} new</p>'
                  f'{topic_chips(last["topics"], data, set(last["new"]))}'
                  f'<a class="go" href="#sessions">All sessions →</a>')
    else:
        latest = '<p class="eyebrow">Latest session</p><h3>None yet</h3>'
    if data['waiting']:
        d = data['waiting'][-1][0]
        latest = (f'<p class="pill wait" style="color:var(--ink);background:var(--panel2);border-color:var(--rule);margin:0 0 16px;align-self:flex-start">'
                  f'<i></i>Notes from {esc(nice_date(d))} received</p>') + latest

    rows = []
    for ci, course in enumerate(syllabus['courses'], 1):
        cw = [w for w in ws if w['cn'] == ci]
        cells = []
        for w in cw:
            wpct = round(100 * w['done'] / w['total'])
            now = cur is not None and w['id'] == cur['id']
            href = f'handbook/{w["page"]}' if w['page'] else f'#{w["id"]}'
            flag = '<i>Now</i>' if now else '<span class="ok">✓ Done</span>' if wpct == 100 else ''
            cells.append(
                f'<a class="wk{" now" if now else ""}" href="{href}">'
                f'<span class="wn">Week {w["wn"]}{flag}</span>'
                f'<span class="wt">{esc(w["title"])}</span>'
                f'<span class="meter" role="img" aria-label="{w["done"]} of {w["total"]} topics covered"><span style="width:{wpct}%"></span></span>'
                f'<span class="wc">{w["done"]} / {w["total"]} topics</span></a>')
        done = sum(w['done'] for w in cw)
        total = sum(w['total'] for w in cw)
        rows.append(f'<div class="crow rv"><div class="cname"><b>Course {ci}</b>{esc(course["title"])}'
                    f'<span class="mono">{done} / {total} topics</span></div>'
                    f'<div class="cweeks" style="--n:{len(cw)}">{"".join(cells)}</div></div>')

    tabs, panels = [], []
    for ci, course in enumerate(syllabus['courses'], 1):
        cw = [w for w in ws if w['cn'] == ci]
        done = sum(w['done'] for w in cw)
        total = sum(w['total'] for w in cw)
        tabs.append(f'<button type="button" role="tab" id="tab-c{ci}" aria-controls="panel-c{ci}">'
                    f'Course {ci} <small>{done}/{total}</small></button>')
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
            page = (f'<a class="read" href="handbook/{w["page"]}">Read the {esc(week_label(w))} page →</a>'
                    if w['page'] else '<span class="read none">No handbook page yet</span>')
            now = cur is not None and w['id'] == cur['id']
            wpct = round(100 * w['done'] / w['total'])
            cards.append(f'<article class="card tcard{" wk-now" if now else ""}" id="{w["id"]}"><h3>Week {w["wn"]}: {esc(w["title"])}</h3>'
                         f'<p class="cc"><span class="meter"><span style="width:{wpct}%"></span></span>{w["done"]} / {w["total"]} covered</p>'
                         f'<ul class="tl">{"".join(items)}</ul>{page}</article>')
        panels.append(f'<div class="panel" role="tabpanel" id="panel-c{ci}" aria-labelledby="tab-c{ci}">'
                      f'<h3 class="ptitle">Course {ci}: {esc(course["title"])}</h3><div class="cards">{"".join(cards)}</div></div>')

    timeline = []
    written = {s['date'] for s in data['sessions']}
    for d, fs in reversed(data['waiting']):
        what = 'More notes received for this day' if d in written else 'Notes received'
        timeline.append(f'<li class="wait"><span class="node"></span><time datetime="{esc(d)}">{esc(nice_date(d))}</time>'
                        f'<p>{what}. The write-up is on its way.</p></li>')
    for s in reversed(data['sessions']):
        new = len(s['new'])
        badge = f'<span class="badge">+{new} new</span>' if new else ''
        if s['meetings'] > 1:
            badge += f'<span class="badge two">{s["meetings"]} sessions</span>'
        timeline.append(f'<li><span class="node"></span><time datetime="{esc(s["date"])}">{esc(nice_date(s["date"]))}</time>{badge}'
                        f'{topic_chips(s["topics"], data, set(s["new"]))}</li>')
    if timeline:
        timeline[0] = timeline[0].replace('<li', '<li class="first"', 1).replace('class="first" class="wait"', 'class="first wait"')

    facts = ''.join(f'<div class="fact">{count(f["value"])}</b><span>{esc(f["label"])}</span></div>'
                    for f in spec['facts'])

    toast = ''
    if last:
        toast = (f'<div class="toast" id="toast" data-key="{esc(last["date"])}" role="status" hidden><i></i>'
                 f'<p><b>Latest session</b> <span>· {esc(nice_date(last["date"]))}</span><br>'
                 f'{len(last["topics"])} topics, {len(last["new"])} of them new. <a href="#curve">See the learning curve</a></p>'
                 f'<button type="button" aria-label="Close">×</button><span class="bar"></span></div>')

    name = esc(spec['name'])
    head, _, tail = name.rpartition(' ')
    fill = {
        'OWNER': esc(owner['name']),
        'OWNER_URL': esc(owner['url']),
        'NOW_LABEL': esc(now_label),
        'PCT': str(pct),
        'MINI_DASH': f'{pct * 0.9425:.1f} 999',  # 2π × 15 / 100 per percent
        'DONE': str(data['done']),
        'TOTAL': str(data['total']),
        'PILLS': ''.join(pills),
        'WEEKBAR': ''.join(groups),
        'STATS': stats_html,
        'CURVE': render_curve(data, ws),
        'LATEST': latest,
        'CONTOURS': render_contours(),
        'ROADMAP': ''.join(rows),
        'TABS': ''.join(tabs),
        'PANELS': ''.join(panels),
        'TIMELINE': ''.join(timeline) or '<li><span class="node"></span><p>No sessions yet.</p></li>',
        'FACTS': facts,
        'TOAST': toast,
        'SPEC_NAME_HTML': f'{head} <span class="grad">{tail}</span>' if head else name,
        'SPEC_NAME': name,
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


# ---------- handbook contents page and search ----------

MATH = re.compile(r'\\\((.*?)\\\)|\\\[(.*?)\\\]', re.S)


class PageText(HTMLParser):
    """Each section of a week page: its id, heading and plain text (scripts and figure specs left out)."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.sections, self.cur, self.skip, self.in_h2 = [], None, 0, False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('script', 'style'):
            self.skip += 1
        elif tag == 'section' and a.get('id'):
            self.cur = {'id': a['id'], 'h2': '', 'text': []}
            self.sections.append(self.cur)
        elif tag == 'h2' and self.cur is not None:
            self.in_h2 = True

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.skip -= 1
        elif tag == 'h2':
            self.in_h2 = False
        elif tag == 'section':
            self.cur = None

    def handle_data(self, data):
        if self.skip or self.cur is None:
            return
        if self.in_h2:
            self.cur['h2'] += data
        else:
            self.cur['text'].append(data)


def plain(text):
    """Text without KaTeX sources, on one line."""
    return re.sub(r'\s+', ' ', MATH.sub(' ', text)).strip()


def page_sections(path):
    """The (id, label) pairs of a week page's section list."""
    nav = re.search(r'<nav aria-label="Sections">(.*?)</nav>', path.read_text(), re.S)
    return re.findall(r'<a href="#([\w-]+)">(.*?)</a>', nav.group(1)) if nav else []


def search_docs(data, handbook=ROOT / 'handbook'):
    """One search entry per section of every written page (handbook/search.json)."""
    docs = []
    for w in data['weeks']:
        if not w['page']:
            continue
        path = handbook / w['page']
        labels = dict(page_sections(path))
        parser = PageText()
        parser.feed(path.read_text())
        for sec in parser.sections:
            docs.append({'p': w['page'], 'id': sec['id'], 'w': week_label(w),
                         'l': html.unescape(labels.get(sec['id'], plain(sec['h2']))),
                         't': plain(sec['h2']), 'x': plain(' '.join(sec['text']))[:6000]})
    return docs


def render_contents(syllabus, data, handbook=ROOT / 'handbook'):
    parts = []
    for ci, course in enumerate(syllabus['courses'], 1):
        cards = []
        for w in (w for w in data['weeks'] if w['cn'] == ci):
            title = f'<span>Week {w["wn"]}</span>{esc(w["title"])}'
            if w['page']:
                pct = round(100 * w['done'] / w['total']) if w['total'] else 0
                secs = ''.join(f'<li><a href="{w["page"]}#{sid}">{label}</a></li>'
                               for sid, label in page_sections(handbook / w['page']))
                cards.append(f'<article class="week"><h3><a href="{w["page"]}">{title}</a></h3>'
                             f'<div class="meter" role="img" aria-label="{w["done"]} of {w["total"]} topics written"><i style="width:{pct}%"></i></div>'
                             f'<p class="small">{w["done"]} of {w["total"]} topics written</p><ol>{secs}</ol></article>')
            else:
                cards.append(f'<article class="week off"><h3>{title}</h3><p class="small">Not written yet: it appears when the study sessions reach this week.</p></article>')
        parts.append(f'<div class="course"><span class="cn">Course {ci}</span><h2>{esc(course["title"])}</h2>'
                     f'<div class="weeks">{"".join(cards)}</div></div>')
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
    (out / 'handbook' / 'search.json').write_text(json.dumps(search_docs(data), ensure_ascii=False, separators=(',', ':')))
    (out / 'index.html').write_text(render_dashboard(syllabus, data, built or date.today().isoformat()))
    (out / '.nojekyll').write_text('')
    return data


def build_lab(out):
    """Write the week notebooks to out/notebooks and build JupyterLite into out/lab."""
    out = Path(out)
    names = notebooks.build(out / 'notebooks')
    with tempfile.TemporaryDirectory() as lite_dir:  # an empty lite dir, so no stray config is picked up
        subprocess.run([
            sys.executable, '-m', 'jupyterlite_core', 'build',
            '--lite-dir', lite_dir, '--contents', str((out / 'notebooks').resolve()),
            '--output-dir', str((out / 'lab').resolve()),
            '--apps', 'lab', '--apps', 'notebooks', '--apps', 'tree',
            '--no-sourcemaps', '--no-unused-shared-packages',
        ], check=True, cwd=lite_dir, stdout=subprocess.DEVNULL)
    return names


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', default='site')
    ap.add_argument('--notes', help='checkout of the private notes repo (optional)')
    ap.add_argument('--lab', action='store_true', help='also build the notebooks and JupyterLite')
    args = ap.parse_args(argv)
    notes = args.notes if args.notes and Path(args.notes).is_dir() else None
    data = build(args.out, notes)
    print(f'Built {args.out}: {data["done"]} of {data["total"]} topics, {sum(x["meetings"] for x in data["sessions"])} sessions on {len(data["sessions"])} days, '
          f'{len(data["waiting"])} waiting, {data["pages"]} handbook pages')
    if args.lab:
        names = build_lab(args.out)
        print(f'Built {args.out}/lab: {len(names)} notebooks ({", ".join(names)})')


if __name__ == '__main__':
    main()
