"""Higher or Lower: making the streak hard to miss (Eran, 2026-12-05).

A friend playing with Eran missed "In a row: 2" at first. Two options, one
JPEG per state, built on the app's real play.css (new rules marked HILO):

  A  The trail: a row of empty poster slots, one per answer the level needs.
     Each right answer drops the challenger's poster into the next slot.
  B  The counter in the top bar, as Cast Call and Line-up do it.

Real titles and their real TMDB ratings (fetched 2026-12-05). Run from the
repo root:  python3 docs/prototypes/higher-or-lower/make-mocks.py
"""
import json, os, subprocess

OUT = os.path.dirname(os.path.abspath(__file__))
IMG = 'https://image.tmdb.org/t/p/'
ACC = '#ffd23d'
DATA = json.load(open(f'{OUT}/mock-titles.json'))   # title -> {year, rating, poster, type}

X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
Q = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5h.01"/></svg>'
SH = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11z"/></svg>'

FRAME = """
html,body{{margin:0;width:{W}px;height:{H}px;overflow:hidden;background:#000}}
.wtw-play{{--font-inter:"Inter";--font-bebas:"Bebas Neue";padding:0!important;position:absolute;inset:0;width:{W}px;height:{H}px}}
.app{{position:absolute;inset:0;background:#000;isolation:isolate;--wtw-rgb:212,155,58}}
.app::before{{content:"";position:absolute;inset:0;z-index:0;background:radial-gradient(120% 60% at 50% 115%,rgba(var(--wtw-rgb),.65) 0%,rgba(var(--wtw-rgb),.22) 35%,transparent 70%),linear-gradient(180deg,#000 50%,rgba(var(--wtw-rgb),.12) 100%)}}
.inner{{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column}}
.wtw-play *,.wtw-play *::before,.wtw-play *::after{{animation:none!important;transition:none!important}}

/* HILO A: the trail. The count on the left, one slot per answer the level needs. */
.wtw-play .hl-trail{{display:flex;align-items:center;gap:12px;width:100%}}
.wtw-play .hl-count{{display:flex;flex-direction:column;align-items:center;min-width:44px}}
.wtw-play .hl-count b{{font-family:var(--poster);font-size:44px;line-height:.9;color:#3ddc97}}
.wtw-play .hl-count span{{font-size:11px;font-weight:700;letter-spacing:.08em;color:#a8a8ad;white-space:nowrap}}
.wtw-play .hl-count.zero b{{color:#fff}}
.wtw-play .hl-slots{{flex:1;display:flex;gap:5px;justify-content:flex-start}}
.wtw-play .hl-slots i{{position:relative;flex:1;max-width:46px;aspect-ratio:2/3;border-radius:5px;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.2);background:rgba(255,255,255,.04);overflow:hidden}}
.wtw-play .hl-slots i img{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}}
.wtw-play .hl-slots i.on{{box-shadow:0 0 0 2px #3ddc97}}
.wtw-play .hl-slots i.new{{box-shadow:0 0 0 2px #3ddc97,0 0 16px rgba(61,220,151,.7);transform:scale(1.12)}}
.wtw-play .hl-slots i.next{{box-shadow:inset 0 0 0 2px var(--gold)}}
.wtw-play .hl-slots i.miss{{box-shadow:inset 0 0 0 2px #e8a35a;background:rgba(232,163,90,.12)}}
.wtw-play .hl-slots i.miss::after{{content:"✕";position:absolute;inset:0;display:grid;place-items:center;color:#e8a35a;font-weight:800;font-size:15px}}
.wtw-play .hl-slots i.goal::after{{content:attr(data-n);position:absolute;inset:0;display:grid;place-items:center;font-family:var(--poster);font-size:17px;color:rgba(255,255,255,.45)}}
.wtw-play .hl-slots.full i{{box-shadow:0 0 0 2px var(--gold),0 0 12px var(--gold-glow)}}
.wtw-play .hl-note{{margin-top:-8px;width:100%;font-size:14px;color:#a8a8ad;text-align:left;padding-left:56px;box-sizing:border-box}}
.wtw-play .hl-note b{{color:#fff;font-weight:600}}
/* HILO: the verdict says the count too */
.wtw-play .verdict-tag.big{{font-size:20px;padding:9px 20px}}
/* HILO B: the counter as the top bar's title (Cast Call's .gtitle.live) */
.wtw-play .gtitle.live b{{color:#3ddc97;font-weight:400}}
"""


def poster(t, cls=''):
    d = DATA[t]
    tv = '<span class="tvb">SERIES</span>' if d['type'] == 'tv' else ''
    return f'<div class="pick{cls}"><div class="poster real"><img alt="" src="{IMG}w342{d["poster"]}">{tv}</div><div><div class="nm">{t}</div></div></div>'


def side(t, val, cls=''):
    return (f'<div class="side"><button class="rib"><span>+</span></button><button class="shc">{SH}</button>{poster(t, cls)}'
            f'<div class="hilo-val">{val}</div></div>')


def star(t): return f'★ {DATA[t]["rating"]:.1f}'


def trail(run, target, state='play'):
    """run: titles got right so far. state: play | right (last one just landed) | wrong | cleared."""
    n = len(run)
    slots = []
    for k in range(target):
        if k < n:
            cls = 'on new' if (state == 'right' and k == n - 1) else 'on'
            slots.append(f'<i class="{cls}"><img src="{IMG}w92{DATA[run[k]]["poster"]}" alt=""></i>')
        elif k == n and state == 'wrong':
            slots.append('<i class="miss"></i>')
        elif k == n and state == 'play':
            slots.append('<i class="next"></i>')
        elif k == target - 1:
            slots.append(f'<i class="goal" data-n="{target}"></i>')
        else:
            slots.append('<i></i>')
    done = ' full' if state == 'cleared' else ''
    return (f'<div class="hl-trail"><div class="hl-count{" zero" if n == 0 else ""}"><b>{n}</b><span>IN A ROW</span></div>'
            f'<div class="hl-slots{done}">{"".join(slots)}</div></div>')


def screen(W, H, title, level, stage):
    return f"""<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Bebas+Neue&display=swap">
<link rel="stylesheet" href="../../../src/app/play/play.css"><style>{FRAME.format(W=W, H=H)}</style></head><body>
<div class="wtw-play"><div class="app"><div class="inner"><div class="phone arcade" style="--gacc:{ACC}"><div class="screen game-screen">
<div class="topbar"><button class="hb">{X}</button><div class="gtitle{' live' if 'live' in title else ''}">{title.replace('live:', '')}</div><button class="hb r">{Q}</button></div>
<div class="glevel">{level}</div>
<div class="gstage hilo">{stage}</div>
</div></div></div></div></div>{FIT}</body></html>"""


def duel(a, b, b_val, b_cls=''):
    return f'<div class="duel" style="padding:0;width:100%">{side(a, star(a))}{side(b, b_val, b_cls)}</div>'


def ask(b):
    return ('<h2 class="gq">Rated higher or lower?</h2>'
            '<div class="row-btns" style="width:100%"><button class="opt primary">↑ Higher</button><button class="opt">↓ Lower</button></div>'
            '<p class="q" style="text-align:center">TMDB audience rating</p>')


# Level 1, 5 in a row. A real run: each answer checked against the ratings below.
RUN = ['Toy Story', 'Frozen', 'Interstellar', 'Barbie', 'The Matrix']
START = 'Twilight'
LV1 = 'LEVEL <b>1</b> · Famous films · Ratings · 5 in a row'


def states(W, H):
    # A1: guessing, 3 in a row (Toy Story ↑, Frozen ↓, Interstellar ↑); Barbie is next.
    yield 'a1-guess', screen(W, H, 'Higher or Lower', LV1,
                             trail(RUN[:3], 5) + duel('Interstellar', 'Barbie', '?') + ask('Barbie'))
    # A2: right: Barbie is lower; her poster lands in slot 4.
    yield 'a2-right', screen(W, H, 'Higher or Lower', LV1,
                             trail(RUN[:4], 5, 'right') + duel('Interstellar', 'Barbie', star('Barbie'), ' chosen')
                             + '<div class="verdict-tag ok big">✓ Right · 4 in a row</div><button class="cta">Next challenger</button>')
    # A3: wrong: said Higher on Barbie; the run ends at 3.
    yield 'a3-wrong', screen(W, H, 'Higher or Lower', LV1,
                             trail(RUN[:3], 5, 'wrong') + duel('Interstellar', 'Barbie', star('Barbie'), ' wrong')
                             + '<div class="verdict-tag no big">✗ Not this time · 3 in a row</div><button class="cta">See your run</button>')
    # A4: cleared: The Matrix is higher than Barbie, 5 of 5.
    yield 'a4-cleared', screen(W, H, 'Higher or Lower', LV1,
                               trail(RUN, 5, 'cleared') + duel('Barbie', 'The Matrix', star('The Matrix'), ' chosen')
                               + '<div class="verdict-tag ok big">✓ 5 in a row · Level cleared</div><button class="cta">See your run</button>')
    # B1/B2: the counter in the top bar instead.
    yield 'b1-guess', screen(W, H, 'live:<b>3</b> IN A ROW · 5 CLEARS IT', 'LEVEL <b>1</b> · Famous films · Ratings',
                             duel('Interstellar', 'Barbie', '?') + ask('Barbie'))
    yield 'b2-right', screen(W, H, 'live:<b>4</b> IN A ROW · 5 CLEARS IT', 'LEVEL <b>1</b> · Famous films · Ratings',
                             duel('Interstellar', 'Barbie', star('Barbie'), ' chosen')
                             + '<div class="verdict-tag ok big">✓ Right · 4 in a row</div><button class="cta">Next challenger</button>')


def long_states(W, H):
    # The finale needs 10: does the trail fit on a small phone? 7 in a row, a long challenger title.
    run = ['Toy Story', 'Frozen', 'Interstellar', 'Barbie', 'The Matrix', 'Twilight', 'Pulp Fiction']
    b = DATA['_long']
    yield 'a5-ten-375x667', screen(W, H, 'Higher or Lower', 'LEVEL <b>15</b> · The finale · Ratings · 10 in a row',
                                   trail(run, 10) + duel('Pulp Fiction', b, '?') + ask(b))


FIT = '''<script>
// Fit rule for the build: shrink the long title first (16 -> 14px), then both posters together;
// the names keep the column's width, the ribbon and share button stay on the poster's corners.
const scr=document.querySelector('.screen'), sides=[...document.querySelectorAll('.duel .side')];
const over=()=>scr.scrollHeight>scr.clientHeight+1;
if(over()) document.querySelectorAll('.duel .nm').forEach(n=>n.style.fontSize='14px');
const col=sides[0].getBoundingClientRect().width; let w=col;
while(over() && w>96){w-=4; for(const s of sides){
  const p=s.querySelector('.poster'); p.style.width=w+'px'; p.style.margin='0 auto'; s.querySelector('.nm').style.textAlign='center';
  const off=(col-w)/2;
  s.querySelector('.rib').style.right=(off+8)+'px';
  const sh=s.querySelector('.shc'); sh.style.top=(w*1.5-46)+'px'; sh.style.right=(off+8)+'px';
}}
</script>'''


LADDER = [('Famous films', 'Ratings', 5), ('Which came first?', 'Year', 5), ('Which is longer?', 'Running time', 6), ('Box office', 'Box office', 6),
          ('The 80s', 'Ratings', 6), ('The 90s', 'Box office', 7), ('Horror', 'Ratings', 7), ('Animation', 'Which came first?', 7),
          ('Series', 'More episodes', 7), ('Superheroes', 'Box office', 8), ('Famous directors', 'Ratings', 8), ('The 2000s', 'Which is longer?', 8),
          ('Sci-fi', 'Which came first?', 8), ('Deep cuts', 'Ratings', 9), ('The finale', 'Ratings', 10)]


def intro(W, H, lv):
    """The intro at level `lv` (0-based): the list shows a window of three rows around it, not all fifteen."""
    lo = max(0, min(lv - 1, len(LADDER) - 3))
    rows = []
    for i in range(lo, lo + 3):
        name, stat, n = LADDER[i]
        tail = ' ✓' if i < lv else ' · next' if i == lv else ''
        rows.append(f'<div class="{"now" if i == lv else ""}"><span>Level {i + 1}</span><span>{name} · {n} in a row{tail}</span></div>')
    more = f'<div class="more"><span>{len(LADDER) - lo - 3} more levels, up to the finale</span></div>' if lo + 3 < len(LADDER) else ''
    name, stat, n = LADDER[lv]
    body = (f'<div class="gintro"><div class="gbadge">↕</div><h2>Horror films. Which one is rated higher?</h2>'
            '<ol class="rules"><li>Two titles. Each level asks something new: rating, year, length, box office.</li>'
            '<li>Right: the challenger stays and a new one arrives.</li><li>One wrong answer ends the run.</li></ol>'
            f'<div class="lvl-list">{"".join(rows)}{more}</div><button class="cta">Start level {lv + 1}</button></div>')
    return f"""<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Bebas+Neue&display=swap">
<link rel="stylesheet" href="../../../src/app/play/play.css"><style>{FRAME.format(W=W, H=H)}
.wtw-play .lvl-list .more{{border:0;justify-content:center;color:var(--dim);font-size:13px}}</style></head><body>
<div class="wtw-play"><div class="app"><div class="inner"><div class="phone arcade" style="--gacc:{ACC}"><div class="screen game-screen">
<div class="topbar"><button class="hb">{X}</button><div class="gtitle">Higher or Lower</div><button class="hb r">{Q}</button></div>
<div class="glevel">LEVEL <b>{lv + 1}</b> · {name} · {stat} · {n} in a row</div>
{body}
</div></div></div></div></div></body></html>"""


CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'


def render(name, html, W, H):
    fn = f'{OUT}/{name}'
    open(f'{fn}.html', 'w').write(html)
    subprocess.run([CH, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--window-size={W},{H}', '--force-device-scale-factor=2',
                    '--virtual-time-budget=6000', f'--screenshot={fn}.png', f'file://{fn}.html'], capture_output=True)
    subprocess.run(['sips', '-c', str(H * 2), str(W * 2), '--cropOffset', '0', '0', f'{fn}.png', '--out', f'{fn}.png'], capture_output=True)
    subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', f'{fn}.png', '--out', f'{fn}.jpg'], capture_output=True)
    os.remove(f'{fn}.png')
    print(name)


for name, html in states(412, 772): render(name, html, 412, 772)
for name, html in states(375, 667):
    if name in ('a1-guess', 'a2-right'): render(f'{name}-375x667', html, 375, 667)
for name, html in long_states(375, 667): render(name, html, 375, 667)

render('c1-intro', intro(412, 772, 6), 412, 772)
render('c1-intro-375x667', intro(375, 667, 6), 375, 667)
