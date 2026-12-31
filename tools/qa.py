"""Opens pages in a real browser, on desktop and phone size, and tests the cart.
python3 tools/qa.py tienda madrid      those pages
python3 tools/qa.py --all              every page
python3 tools/qa.py --cart             same cart result as the live version (origin/main); no payment is made
python3 tools/qa.py --shots DIR madrid also saves pictures
Needs: pip install playwright, and Chrome (path in CHROME if it is not /usr/bin/google-chrome)."""
import asyncio, http.server, json, os, subprocess, sys, tempfile, threading
from pathlib import Path
from playwright.async_api import async_playwright
R = Path(__file__).resolve().parent.parent
a = sys.argv[1:]; shots = None
if '--shots' in a: i = a.index('--shots'); shots = Path(a[i + 1]); shots.mkdir(parents=True, exist_ok=True); del a[i:i + 2]
bad = 0

def serve(root):
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *x, **k): super().__init__(*x, directory=str(root), **k)
        def log_message(s, *x): pass
        def do_GET(s):
            p = s.path.split('?')[0]
            if not os.path.splitext(p)[1] and not p.endswith('/') and (Path(root) / (p.lstrip('/') + '.html')).exists(): s.path = p + '.html'
            super().do_GET()
    h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=h.serve_forever, daemon=True).start()
    return f'http://localhost:{h.server_port}'

async def guard(g, sent, out):
    async def rt(r):
        u = r.request.url
        if 'shop-status' in u: await r.fulfill(json={'paused': False, 'soldout': []})
        elif 'create-checkout' in u: sent.append(json.loads(r.request.post_data)); await r.fulfill(status=400, json={'error': 'test'})
        elif 'localhost' in u or u.startswith(('data:', 'blob:')): await r.continue_()
        else: out.append(u[:90]); await r.abort()
    await g.route('**/*', rt)

LOOK = """async()=>{const H=document.documentElement.scrollHeight;for(let y=0;y<H;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}await new Promise(r=>setTimeout(r,300));
const broken=[...document.images].filter(i=>i.complete&&!i.naturalWidth&&i.offsetParent).map(i=>i.src);
const cut=[...document.querySelectorAll('.table-wrap')].filter(e=>e.offsetParent&&e.scrollWidth>e.clientWidth+3&&Math.max(...[...e.querySelectorAll('tr')].map(r=>r.cells.length))<4).length;
scrollTo(0,0);return{overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),broken,cut}}"""

async def pages(b, names):
    global bad; base = serve(R); sem = asyncio.Semaphore(3)
    async def one(n, w, h):
        global bad
        async with sem:
            c = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce'); g = await c.new_page(); er = []; out = []
            g.on('pageerror', lambda e: er.append(str(e)[:120])); g.on('response', lambda r: er.append(f'{r.status} {r.url}') if r.status >= 400 else None)
            await guard(g, [], out); await g.goto(f'{base}/{n}', wait_until='load', timeout=60000); r = await g.evaluate(LOOK)
            if shots: await g.screenshot(path=str(shots / f"{w}_{n.replace('/', '_')}.jpg"), type='jpeg', quality=70, full_page=True)
            p = {k: v for k, v in {**r, 'errors': er, 'outside': out}.items() if v}
            if p: bad += 1; print('PROBLEM', n, w, p)
            await c.close()
    await asyncio.gather(*[one(n, w, h) for n in names for w, h in ((1440, 900), (390, 844))]); print(len(names), 'pages opened on desktop and phone')

async def cart(b, base, w):
    c = await b.new_context(viewport={'width': w, 'height': 900}); g = await c.new_page(); log = []; sent = []; er = []
    g.on('pageerror', lambda e: er.append(str(e))); await guard(g, sent, []); J = g.evaluate
    await g.goto(base + '/tienda.html'); await g.wait_for_timeout(900)
    for i in range(await J("document.querySelectorAll('.sp-card [data-add]').length")): await J(f"document.querySelectorAll('.sp-card [data-add]')[{i}].click()"); await g.wait_for_timeout(80)
    log.append(await J("document.querySelector('[data-cart-count]').textContent+' '+document.querySelector('[data-total]').textContent"))
    pc = "(()=>{const p=document.querySelector('[data-postal]');p.value='%s';p.dispatchEvent(new Event('input',{bubbles:true}))})()"
    await J(pc % '07001'); log.append(await J("document.querySelector('[data-pay]').disabled"))
    await J("document.querySelector('[data-inc=\"0\"]').click()"); await J("document.querySelector('[data-dec=\"1\"]').click()"); await J(pc % '28001')
    await J("(()=>{const t=document.querySelector('[data-terms]');t.checked=true;t.dispatchEvent(new Event('change',{bubbles:true}))})()")
    log.append(await J("document.querySelector('[data-totals]').textContent")); await J("document.querySelector('[data-pay]').click()"); await g.wait_for_timeout(300)
    log += [sent, er]; await c.close(); return log

async def main():
    global bad
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        names = [x for x in a if not x.startswith('--')]
        if '--all' in a: names = [str(f.relative_to(R))[:-5] for f in sorted([*R.glob('*.html'), *R.glob('en/*.html')])]
        if names: await pages(b, names)
        if '--cart' in a:
            t = tempfile.mkdtemp(); subprocess.run(f'git -C "{R}" archive origin/main | tar -x -C "{t}"', shell=True, check=True)
            old, new = serve(t), serve(R)
            for w in (1440, 390):
                o, n = await cart(b, old, w), await cart(b, new, w); ok = o == n and n[3] and not n[4]
                bad += not ok; print('Cart', w, 'OK, same as live' if ok else 'DIFFERENT', n[0]); 
                if not ok: print(' live:', o, '\n new: ', n)
        await b.close()
    raise SystemExit(1 if bad else 0)
asyncio.run(main())
