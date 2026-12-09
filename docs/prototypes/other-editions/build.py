"""The Other Side of the Story: "editions" instead of levels. Still mocks, on the app's real CSS
(captured from the running app, 2026-12-05). Run: python3 build.py, then render.sh."""
import pathlib
HERE = pathlib.Path(__file__).parent

MASK = '<svg xmlns="http://www.w3.org/2000/svg" width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-venetian-mask" aria-hidden="true"><path d="M18 11c-1.5 0-2.5.5-3 2"></path><path d="M4 6a2 2 0 0 0-2 2v4a5 5 0 0 0 5 5 8 8 0 0 1 5 2 8 8 0 0 1 5-2 5 5 0 0 0 5-5V8a2 2 0 0 0-2-2h-3a8 8 0 0 0-5 2 8 8 0 0 0-5-2z"></path><path d="M6 11c1.5 0 2.5.5 3 2"></path></svg>'
X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>'
Q = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5h.01"></path></svg>'

# ── the covers: lettering and style only, never the edition's posters (they'd give the answers away)
COVER_CSS = r"""
.cv{--w:200px;position:relative;width:var(--w);aspect-ratio:3/4;border-radius:calc(var(--w)*.05);overflow:hidden;flex:none;
  font-size:calc(var(--w)/10);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
  box-shadow:0 .5em 1.4em rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.08);color:#fff;line-height:1}
.cv .k{position:absolute;top:.62em;left:0;right:0;font:600 .34em/1 Inter,sans-serif;letter-spacing:.14em;opacity:.75}
.cv .n{position:absolute;bottom:.62em;left:0;right:0;font:500 .42em/1 Inter,sans-serif;letter-spacing:.04em;opacity:.8}
.cv .v{font:700 .66em/1 Inter,sans-serif;letter-spacing:.1em;margin-top:.5em;opacity:.92}
.cv > *{position:relative;z-index:1}
.cv::before,.cv::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none}
.grain::after{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E");opacity:.22;mix-blend-mode:overlay}

/* Famous stories: the game's own pink, the mask */
.cv-famous{background:radial-gradient(120% 85% at 50% 30%,#ff6fae 0%,#d42a78 45%,#5a0b33 100%)}
.cv-famous .ic{color:#fff;filter:drop-shadow(0 .06em .2em rgba(90,11,51,.7));margin-bottom:.35em}
.cv-famous .t{font:400 1.55em/.92 var(--poster,var(--poster)),sans-serif;letter-spacing:.03em}

/* The 80s: neon on a sunset grid */
.cv-80s{background:linear-gradient(180deg,#12021f 0%,#2b0640 48%,#ff3d8b 49.5%,#2a0a3a 51%,#0d0118 100%)}
.cv-80s::before{top:51%;background:
  repeating-linear-gradient(90deg,rgba(255,61,139,.55) 0 1px,transparent 1px 14%),
  repeating-linear-gradient(180deg,rgba(255,61,139,.55) 0 1px,transparent 1px 18%);
  transform:perspective(3em) rotateX(38deg);transform-origin:top;opacity:.9}
.cv-80s .sun{position:absolute;left:50%;top:24%;width:3.6em;height:3.6em;margin-left:-1.8em;border-radius:50%;
  background:repeating-linear-gradient(180deg,#ffd23d 0 .32em,transparent .32em .42em),linear-gradient(#ffd23d,#ff3d8b);
  -webkit-mask:linear-gradient(#000 0 0);opacity:.95;z-index:0}
.cv-80s .t{font:400 2.5em/1 Monoton,sans-serif;color:#7df9ff;text-shadow:0 0 .12em #7df9ff,0 0 .4em #00c8ff,0 0 .9em rgba(255,61,139,.55);margin-top:.2em}
.cv-80s .e{font:400 .8em/1 var(--poster);letter-spacing:.3em;color:#ffb3d4;margin-top:.25em}

/* Classics: black and white, film grain, a thin frame */
.cv-classics{background:radial-gradient(90% 70% at 50% 45%,#5b5b5b 0%,#262626 60%,#0b0b0b 100%)}
.cv-classics::before{inset:1.1em .45em;border:1px solid rgba(255,255,255,.55);border-radius:.12em;box-shadow:inset 0 0 0 .14em rgba(0,0,0,.4),inset 0 0 0 calc(.14em + 1px) rgba(255,255,255,.25)}
.cv-classics .t{font:italic 600 1.45em/1 'Playfair Display',serif;letter-spacing:.01em}
.cv-classics .e{font:500 .42em/1 Inter;letter-spacing:.3em;margin-top:.7em;opacity:.85}

/* Series: a TV set, scan lines */
.cv-series{background:linear-gradient(160deg,#0f2c5c,#06142c 70%)}
.cv-series .tv{width:6.6em;height:4.6em;border-radius:.7em;border:.18em solid #8fc1ff;display:grid;place-items:center;
  background:repeating-linear-gradient(180deg,rgba(143,193,255,.13) 0 2px,transparent 2px 4px),radial-gradient(#1d4a8f,#0a1f42);
  box-shadow:0 0 .7em rgba(110,170,255,.45)}
.cv-series .t{font:400 1.75em/1 var(--poster);letter-spacing:.06em;color:#e7f1ff;text-shadow:0 0 .25em rgba(143,193,255,.9)}
.cv-series .legs{width:3em;height:.6em;border-bottom:.15em solid #8fc1ff;border-left:.15em solid transparent;border-right:.15em solid transparent;margin-top:.2em;opacity:.8}

/* Animated: bright, round */
.cv-anim{background:linear-gradient(170deg,#ffb238,#ff6f91 60%,#c86bfa)}
.cv-anim::before{background:radial-gradient(circle at 18% 22%,rgba(255,255,255,.35) 0 1.1em,transparent 1.15em),radial-gradient(circle at 85% 78%,rgba(255,255,255,.25) 0 1.6em,transparent 1.65em),radial-gradient(circle at 82% 18%,rgba(255,255,255,.2) 0 .5em,transparent .55em)}
.cv-anim .t{font:700 1.9em/.95 Fredoka,sans-serif;color:#fff;text-shadow:.07em .07em 0 #7a2bd6}

/* Comedy: yellow, loud, a little crooked */
.cv-comedy{background:#ffd23d;color:#151515}
.cv-comedy::before{background:repeating-conic-gradient(from 0deg at 50% 46%,rgba(255,255,255,.28) 0 10deg,transparent 10deg 20deg)}
.cv-comedy .t{font:400 1.5em/.9 'Bowlby One',sans-serif;transform:rotate(-5deg);color:#151515}
.cv-comedy .k,.cv-comedy .n{color:#151515}

/* Crime & thrillers: a case file */
.cv-crime{background:linear-gradient(170deg,#e2c084,#c29a5a 70%,#a47b3f)}
.cv-crime .t{font:400 1.35em/1.05 'Special Elite',monospace;color:#2a1c0c}
.cv-crime .stamp{font:700 .5em/1 Inter;letter-spacing:.18em;color:#c5231b;border:.14em solid #c5231b;padding:.35em .6em;border-radius:.2em;transform:rotate(-8deg);margin-bottom:.9em;opacity:.9}

/* Sci-fi & fantasy: stars and a planet's edge */
.cv-scifi{background:radial-gradient(140% 60% at 50% 118%,#3ff0d8 0%,#0e8aa0 26%,#0a3552 52%,#061322 100%)}
.cv-scifi::before{background-image:radial-gradient(1px 1px at 12% 18%,#fff 50%,transparent),radial-gradient(1px 1px at 72% 12%,#fff 50%,transparent),radial-gradient(1.5px 1.5px at 40% 30%,#fff 50%,transparent),radial-gradient(1px 1px at 88% 40%,#fff 50%,transparent),radial-gradient(1px 1px at 22% 66%,#fff 50%,transparent),radial-gradient(1.5px 1.5px at 78% 64%,#cfc4ff 50%,transparent),radial-gradient(1px 1px at 8% 80%,#fff 50%,transparent),radial-gradient(1px 1px at 92% 74%,#fff 50%,transparent),radial-gradient(1px 1px at 52% 8%,#fff 50%,transparent)}
.cv-scifi .t{font:400 1.45em/1 var(--poster);letter-spacing:.16em;color:#efeaff;text-shadow:0 0 .4em rgba(63,240,216,.9)}

/* Volumes 2+ of a set: same design, its own colour */
.cv.vol2{filter:hue-rotate(150deg)} .cv.vol3{filter:hue-rotate(55deg)} .cv.vol4{filter:hue-rotate(110deg)} .cv.vol5{filter:hue-rotate(-95deg)}
.cv-comedy.vol2{filter:hue-rotate(-25deg) saturate(1.2)}
.cv-crime.vol2{filter:hue-rotate(-30deg) saturate(.8) brightness(.9)} .cv-crime.vol3{filter:grayscale(.6) brightness(1.05)} .cv-crime.vol4{filter:hue-rotate(170deg) saturate(.7)}

/* Award winners: gold, art deco */
.cv-oscar{background:radial-gradient(110% 80% at 50% 40%,#0f5a45 0%,#073326 60%,#031a13 100%)}
.cv-oscar::before{background:repeating-conic-gradient(from -60deg at 50% 100%,rgba(232,196,104,.38) 0 2deg,transparent 2deg 12deg);-webkit-mask:linear-gradient(to top,#000,transparent 80%)}
.cv-oscar .t{font:400 1.3em/1.05 Limelight,serif;background:linear-gradient(180deg,#fff1c2,#d4af55 55%,#9a7425);-webkit-background-clip:text;background-clip:text;color:transparent}
.cv-oscar .rule{width:3.6em;height:1px;background:#d4af55;margin:.55em 0;opacity:.8}
"""

def cover(kind, w, vol=None, small=False):
    k = ''  # no game title on the cover: the top bar already says it
    n = ''
    v = f'<span class="v">VOL. {vol}</span>' if vol else ''
    inner = {
        'famous': f'<span class="ic">{MASK.format(s=int(w*.3), w=1.5)}</span><span class="t">Famous<br>stories</span>{v}',
        '80s': '<span class="sun"></span><span class="t">80s</span><span class="e">EDITION</span>' + v,
        'classics': f'<span class="t">The<br>Classics</span><span class="e">BEFORE 1990</span>{v}',
        'series': f'<span class="tv"><span class="t">Series</span></span><span class="legs"></span>{v}',
        'anim': f'<span class="t">Animated</span>{v}',
        'comedy': f'<span class="t">Comedy</span>{v}',
        'crime': f'<span class="stamp">CASE FILE</span><span class="t">Crime &amp;<br>Thrillers</span>{v}',
        'scifi': f'<span class="t">Sci-fi &amp;<br>Fantasy</span>{v}',
        'oscar': f'<span class="rule"></span><span class="t">Award<br>Winners</span><span class="rule"></span>{v}',
    }[kind]
    grain = ' grain' if kind in ('classics', 'crime', 'oscar') else ''
    hue = f' vol{vol}' if vol and vol > 1 else ''
    return f'<div class="cv cv-{kind}{grain}{hue}" style="--w:{w}px">{k}{inner}{n}</div>'

MOCK_CSS = COVER_CSS + r"""
html,body{margin:0}
/* Games tab card: one quiet line instead of five bars */
.wtw-play .pips .ed{margin-left:0}
.wtw-play .pips .ed em{font-style:normal;color:#d9d9de}
/* Start screen */
.wtw-play .edintro{flex:1;display:flex;flex-direction:column;align-items:center;gap:14px;padding:8px 26px 26px;min-height:0}
.wtw-play .edintro .hero{display:flex;justify-content:center;padding-top:6px}
.wtw-play .edintro .shelf-h{align-self:stretch;display:flex;justify-content:space-between;align-items:baseline;padding:0;margin-top:4px;font-size:14px;color:var(--muted)}
.wtw-play .edintro .shelf-h b{color:#fff;font-size:15px;font-weight:600}
.wtw-play .shelf{align-self:stretch;display:flex;gap:10px;overflow:hidden;padding:2px 26px 4px;margin:0 -26px}
.wtw-play .shelf .it{position:relative;flex:none;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12.5px;color:var(--muted)}
.wtw-play .shelf .it.done .cv{opacity:.45}
.wtw-play .shelf .it.now .cv{box-shadow:0 0 0 2px var(--gold),0 6px 16px rgba(0,0,0,.5)}
.wtw-play .shelf .it.now span{color:var(--gold);font-weight:600}
.wtw-play .edintro > .cta{margin-top:auto;width:100%;max-width:none}
/* End screen: what's next */
.wtw-play .nextup{display:flex;align-items:center;gap:14px;width:100%;border:1px solid var(--line-strong);border-radius:14px;padding:10px 14px;text-align:left;background:rgba(255,255,255,.03)}
.wtw-play .nextup small{display:block;font-size:12.5px;color:var(--muted);letter-spacing:.06em}
.wtw-play .nextup b{font-size:17px}
/* mock labels */
.mocknote{display:none}
.wtw-play .edline{display:inline-flex;align-items:center;gap:8px;vertical-align:middle}
.wtw-play .edline .cv{box-shadow:none;border-radius:3px}
.wtw-play .nextup{gap:12px;padding:8px 12px;cursor:pointer}
.wtw-play .nextup .nx{flex:1;min-width:0}
.wtw-play .nextup .nx b{font-size:16px}
.wtw-play .nextup .all{display:flex;align-items:center;gap:2px;font-size:13.5px;color:var(--muted);white-space:nowrap}
.wtw-play .tcard{flex:1;display:grid;place-items:center;position:relative;padding-bottom:36px}
.wtw-play .tcard .cv{--w:min(calc(100vw - 56px),360px,calc((100dvh - 150px)*.75)) !important;box-shadow:0 20px 60px rgba(0,0,0,.7)}
.wtw-play .tcard .glow{position:absolute;width:min(380px,90vw);height:min(500px,70dvh);filter:blur(70px);opacity:.55;border-radius:50%;top:50%;left:50%;transform:translate(-50%,-58%)}
.wtw-play .tcard .glow::before,.wtw-play .tcard .glow::after{display:none}

/* The shelf: Play opens it. Every edition as a cover; tap one to select it, the orange button starts it. */
.wtw-play .edshelf{flex:1;position:relative;min-height:0;display:flex;flex-direction:column}
.wtw-play .edscroll{flex:1;min-height:0;overflow:auto;padding:6px 22px 110px;scrollbar-width:none}
.wtw-play .edscroll::-webkit-scrollbar{display:none}
.wtw-play .edsec{font-size:13px;letter-spacing:.08em;color:var(--muted);margin:6px 2px 10px;font-weight:600}
.wtw-play .edsec + .edgrid + .edsec{margin-top:22px}
.wtw-play .edgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px 12px}
.wtw-play .edgrid .it{display:flex;flex-direction:column;align-items:center;gap:7px;font-size:13px;color:var(--muted);--w:calc((min(100vw,420px) - 68px)/3)}
.wtw-play .edgrid .it .cv{--w:inherit}
.wtw-play .edgrid .it.played .cv{filter:grayscale(1) brightness(.5) contrast(1.05)}
.wtw-play .edgrid .it.played > span{color:#cfcfd4}
.wtw-play .edgrid .it .cw{border-radius:calc(var(--w)*.05)}
.wtw-play .edgrid .it.sel .cw{box-shadow:0 0 0 2.5px var(--gold),0 0 18px color-mix(in srgb,var(--gold) 55%,transparent)}
.wtw-play .edshelf > .cta{position:absolute;left:22px;bottom:26px;width:calc(100% - 44px) !important;max-width:none;margin:0;z-index:5}
.wtw-play .other-over .learned-box ul{margin-top:0}

.wtw-play .other-over{gap:10px;padding-top:0}
.wtw-play .other-over .mid{flex:1;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;min-height:0}
.wtw-play .other-over .mid .glevel{margin:0 0 -4px !important}
.wtw-play .other-over > .cta{margin-top:0}
.wtw-play .other-over .bigscore{font-size:min(64px,13.4vw);white-space:nowrap}
.wtw-play .round{display:flex;gap:8px;width:100%;justify-content:center}
.wtw-play .round div{display:flex;flex-direction:column;align-items:center;gap:5px;font-size:13px;font-weight:600;color:var(--gold)}
.wtw-play .round img{width:62px;height:93px;object-fit:cover;border-radius:8px;display:block;box-shadow:0 4px 12px rgba(0,0,0,.5)}
.wtw-play .round .miss{color:var(--muted);font-weight:500}
.wtw-play .round .miss img{opacity:.5}
"""

FONTS = 'https://fonts.googleapis.com/css2?family=Monoton&family=Playfair+Display:ital,wght@1,600&family=Special+Elite&family=Fredoka:wght@700&family=Bowlby+One&family=Limelight&display=block'

def page(phone, tabs=False, tabbar=''):
    return f"""<!doctype html><html lang="en" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="css/app-layout.css"><link rel="stylesheet" href="css/app-play-layout.css"><link rel="stylesheet" href="css/app-play-page.css"><link rel="stylesheet" href="css/app-loading.css">
<link rel="stylesheet" href="{FONTS}"><style>{MOCK_CSS}</style></head>
<body class="__variable_176161 font-sans"><div class="wtw-play __variable_e75d01"><div class="WTWApp_page__1SfoB"><div class="WTWApp_app__6AWuV{' WTWApp_withTabs__p_XMu' if tabs else ' '}"><canvas class="WTWApp_canvas__js3Ga"></canvas><div class="WTWApp_appInner__BkCiN">{phone}</div>{tabbar}</div></div></div></body></html>"""

# ── 1. Games tab (captured markup; only the Other Side card's bottom line changes)
lobby = (HERE / 'cap-lobby.html').read_text()
def games_tab(line, stats=('9', '2', '3')):
    h = lobby
    old = '<span class="pips"><i class=""></i><i class=""></i><i class=""></i><i class=""></i><i class=""></i><span>Level 1 of 5</span></span>'
    assert old in h
    h = h.replace(old, f'<span class="pips"><span class="ed">{line}</span></span>', 1)
    h = h.replace('<span class="pips"><i class=""></i><i class=""></i><i class=""></i><i class=""></i><i class=""></i><span>Level 1 of 5</span></span>',
                  '<span class="pips"><i class="on"></i><i class="on"></i><i class=""></i><i class=""></i><i class=""></i><span>Level 3 of 5 · best 6</span></span>', 1)
    for a, b in zip(('<b>0</b><span>GAMES PLAYED', '<b>0</b><span>LEVELS CLEARED', '<b>0</b><span>BEST SCORES'), stats):
        h = h.replace(a, a.replace('<b>0</b>', f'<b>{b}</b>'))
    phone, tabbar = h.split('<nav', 1)
    return page(phone, tabs=True, tabbar='<nav' + tabbar)

def topbar(sub):
    gl = f'<div class="glevel">{sub}</div>' if sub else ''
    return (f'<div class="topbar"><button class="hb" aria-label="Exit game">{X}</button><div class="gtitle">The Other Side of the Story</div>'
            f'<button class="hb r" aria-label="How to play">{Q}</button></div>{gl}')

def game(body, sub):
    return page(f'<div class="phone arcade" style="--gacc: #ff5fa2;"><div class="screen game-screen">{topbar(sub)}{body}</div></div>')

SHELF = [('famous', None, 'done', '21/25'), ('series', 1, 'done', '18/25'), ('comedy', 1, 'done', '15/25'), ('anim', 1, 'done', '19/25'),
         ('crime', 1, 'done', '12/25'), ('classics', None, 'done', '17/25'), ('80s', None, 'now', 'Next'), ('scifi', 1, '', 'New'),
         ('series', 2, '', 'New'), ('oscar', None, '', 'New')]

NAMES = {'famous': 'Famous Stories', 'series': 'Series', '80s': 'The 80s Edition', 'classics': 'The Classics', 'anim': 'Animated',
         'comedy': 'Comedy', 'crime': 'Crime & Thrillers', 'scifi': 'Sci-fi & Fantasy', 'oscar': 'Award Winners'}
def ename(k, v): return NAMES[k] + (f' Vol. {v}' if v else '')

NEW = [('80s', None), ('scifi', 1), ('series', 2), ('comedy', 2), ('anim', 2), ('crime', 2), ('scifi', 2), ('series', 3), ('famous', 2),
       ('oscar', None), ('anim', 3), ('crime', 3), ('series', 4), ('scifi', 3), ('anim', 4), ('crime', 4), ('series', 5), ('scifi', 4)]
PLAYED = [('famous', 1, 21), ('series', 1, 18), ('comedy', 1, 15), ('anim', 1, 19), ('crime', 1, 12), ('classics', None, 17)]

def shelf(sel=('80s', None), scroll=False, just=None):
    NEWL = [x for x in NEW if x != just] if just else NEW
    PL = ([(just[0], just[1], 18)] + PLAYED) if just else PLAYED
    def it(k, v, extra='', label=''):
        cls = 'it' + extra + (' sel' if (k, v) == sel else '')
        return f'<div class="{cls}"><div class="cw">{cover(k, 100, v, small=True)}</div><span>{label}</span></div>'.replace('style="--w:100px"', '')
    new = ''.join(it(k, v) for k, v in NEWL)
    played = ''.join(it(k, v, ' played', f'{sc} of 25') for k, v, sc in PL)
    js = '<script>document.querySelector(".edscroll").scrollTop=1e5</script>' if scroll else ''
    body = (f'<div class="edshelf"><div class="edscroll"><div class="edsec">NEW · {len(NEWL)}</div><div class="edgrid">{new}</div>'
            f'<div class="edsec">PLAYED · {len(PL)}</div><div class="edgrid">{played}</div></div>'
            f'<button class="cta">Start {ename(*sel).replace("&", "&amp;")}</button></div>{js}')
    return game(body, f'<b>{len(PL)}</b> of 24 played')

ROUND = '<div class="round">' + ''.join(f'<div class="{"miss" if p == 0 else ""}"><img src="https://image.tmdb.org/t/p/w185{src}" alt=""><span>{"+" + str(p) if p else "missed"}</span></div>' for src, p in [
    ('/vN5B5WgYscRGcQpVhHl6p9DDTP0.jpg', 5), ('/uAR0AWqhQL1hQa69UDEbb2rE5Wx.jpg', 4), ('/qvktm0BHcnmDpul4Hz01GIazWPr.jpg', 0),
    ('/ceG9VzoRAVGwivFU403Wc3AHRys.jpg', 5), ('/iQ5ztdjvteGeboxtmRdXEChJOHh.jpg', 4)]) + '</div>'

def edline(k, v):
    # the line under the game title: a tiny cover and the edition's name
    return f'<span class="edline">{cover(k, 18, None, small=True)}<span>{ename(k, v).replace("&", "&amp;")}</span></span>'

def title_card(k='80s', v=None):
    body = f'<div class="tcard"><div class="glow cv-{k}"></div>{cover(k, 250, v)}</div>'
    return page(f'<div class="phone arcade" style="--gacc: #ff5fa2;"><div class="screen game-screen"><div class="topbar"><button class="hb" aria-label="Exit game">{X}</button><div class="gtitle">The Other Side of the Story</div><button class="hb r" aria-label="How to play">{Q}</button></div>{body}</div></div>')

def play():
    body = ('<div class="gstage other-play"><div class="ptsrow"><span>Story 2 of 5</span><span>Points <b>5</b></span></div><div class="clues">'
            '<div class="clue past"><small>Clue 1 - The old caretaker</small><p>“I looked after this hotel before him. I corrected my wife and daughters, too.”</p></div>'
            '<div class="clue"><small>Clue 2 - The bartender</small><p>“The bar was closed for the winter, but I poured him a drink anyway. His money was no good here.”</p><span class="clue-more">3 more clues · the next is worth 3</span></div></div>'
            '<h2 class="gq">Which story is it? <span>Worth 4 now</span></h2><div class="tguess"><input placeholder="Type the Title…" aria-label="Type the title" autocomplete="off" value=""></div>'
            '<div class="row-btns"><button class="ghost">Next clue</button></div></div>')
    return game(body, edline('80s', None))

def over():
    body = ('<div class="gover other-over"><div class="mid"><div class="glevel">' + edline('80s', None) + '</div><div class="bigscore">18 of 25 points</div><h2>Nicely done.</h2>' + ROUND +
            '<div class="learned-box"><ul><li><span>You named 4 of 5 on the first two clues.</span></li>'
            '<li><span><em>The Terminator</em> kept its secret to the end.</span></li></ul></div></div>'
            f'<div class="nextup">{cover("scifi", 40, 1, small=True)}<div class="nx"><small>NEXT UP</small><b>Sci-fi &amp; Fantasy Vol. 1</b></div><span class="all">All editions<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span></div>'
            '<button class="cta">Next edition</button></div>')
    return game(body, '')

def covers_sheet():
    ks = [('famous', None), ('series', 1), ('comedy', 1), ('anim', 1), ('crime', 1), ('classics', None), ('80s', None), ('scifi', 1), ('oscar', None)]
    grid = ''.join(cover(k, 112, v) for k, v in ks)
    return f"""<!doctype html><html class="dark"><head><meta charset="utf-8"><link rel="stylesheet" href="css/app-layout.css"><link rel="stylesheet" href="css/app-play-layout.css"><link rel="stylesheet" href="{FONTS}">
<style>{COVER_CSS} body{{margin:0;background:#000;font-family:Inter,sans-serif}} .g{{display:grid;grid-template-columns:repeat(3,112px);gap:14px;justify-content:center;padding:22px 0}}</style></head>
<body class="__variable_176161 font-sans"><div class="wtw-play __variable_e75d01"><div class="g">{grid}</div></div></body></html>"""

(HERE / '1-games-tab.html').write_text(games_tab('Next: <em>The 80s Edition</em> · best 21'))
(HERE / '1b-games-tab-all-played.html').write_text(games_tab('All 24 editions played · best 23'))
(HERE / '2-shelf.html').write_text(shelf())
(HERE / '2b-shelf-picked.html').write_text(shelf(('comedy', 2)))
(HERE / '2c-shelf-scrolled.html').write_text(shelf(scroll=True))
(HERE / '3-end.html').write_text(over())
(HERE / '5-title-card.html').write_text(title_card())
(HERE / '6-play.html').write_text(play())
(HERE / '2d-shelf-from-end.html').write_text(shelf(('scifi', 1), just=('80s', None)))
(HERE / '2e-shelf-played.html').write_text(shelf(('scifi', 1), scroll=True, just=('80s', None)))
(HERE / '4-covers.html').write_text(covers_sheet())
print('ok')
