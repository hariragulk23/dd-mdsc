"""Checks every page without opening a browser: links, images, titles, Google tags, sitemap, secrets.
Run: python3 tools/check.py   (needs: pip install beautifulsoup4 lxml). Fails if there is any ERR."""
import re,json,html,hashlib
from pathlib import Path
from collections import defaultdict
from bs4 import BeautifulSoup
R=Path(__file__).resolve().parent.parent; D='https://madridspecialtycoffee.com'
P={}
for f in list(R.glob('*.html'))+list((R/'en').glob('*.html')):
    rel=str(f.relative_to(R))[:-5]; u='/'+rel; u=re.sub(r'(^|/)index$',r'\1',u); P[u]=(f,BeautifulSoup(f.read_text('utf8'),'lxml'))
I=[]; add=lambda sev,u,m:I.append((sev,u,m))
ids={u:{e['id'] for e in s.select('[id]')} for u,(f,s) in P.items()}
sm=re.findall(r'<loc>(.*?)</loc>',(R/'sitemap.xml').read_text()); smp={x.replace(D,'') or '/' for x in sm}
T=defaultdict(list);DS=defaultdict(list); inl=defaultdict(set)
def res(u,h):
    h=h.split('?')[0]; 
    if h.startswith(D): h=h[len(D):] or '/'
    base='/en/' if u.startswith('/en/') else '/'
    if h=='' : return u
    if not h.startswith('/'):
        import posixpath; h=posixpath.normpath(base+h)+('/' if h.endswith('/') else '')
    h=re.sub(r'\.html$','',h); h=re.sub(r'(^|/)index$',r'\1',h); 
    return '/en/' if h=='/en' else h
for u,(f,s) in P.items():
    rob=s.find('meta',{'name':'robots'}); noidx=bool(rob and 'noindex' in rob['content'])
    t=s.title.text.strip() if s.title else ''; d=s.find('meta',{'name':'description'}); d=d['content'] if d else ''
    if not t: add('ERR',u,'no title')
    if not noidx:
        T[t].append(u); DS[d].append(u)
        if not d: add('ERR',u,'no description')
        if len(t)>65: add('low',u,f'title {len(t)}: {t}')
        if len(d)>165: add('low',u,f'desc {len(d)}')
        c=s.find('link',rel='canonical'); 
        if not c: add('ERR',u,'no canonical')
        elif c['href'].replace(D,'') not in (u,u or '/'): add('ERR',u,'canonical '+c['href'])
        if u not in smp: add('ERR',u,'indexable but not in sitemap')
        og=s.find('meta',property='og:image')
        if not og: add('mid',u,'no og:image')
        elif og['content'].startswith(D) and not (R/og['content'][len(D)+1:].split('?')[0]).exists(): add('ERR',u,'og missing '+og['content'])
    elif u in smp: add('ERR',u,'noindex in sitemap')
    h1=s.find_all('h1'); 
    if len(h1)!=1: add('mid',u,f'h1 count {len(h1)}')
    lv=[int(h.name[1]) for h in s.find_all(re.compile('^h[1-6]$'))]
    for a,b in zip(lv,lv[1:]):
        if b>a+1: add('low',u,f'heading jump h{a}->h{b}'); break
    dup=[x for x in ids[u] if len(s.select(f'[id="{x}"]'))>1]
    if dup: add('ERR',u,f'dup ids {dup}')
    for i in s.find_all('img'):
        if not i.has_attr('alt'): add('mid',u,'img no alt '+i.get('src','')[:60])
        if not(i.has_attr('width') and i.has_attr('height')): add('low',u,'img no size '+i.get('src','')[:60])
    for e,a in [(x,a) for a in('src','href','poster') for x in s.select(f'[{a}]')]:
        h=e[a].strip()
        if re.match(r'(https?:)?//',h) and not h.startswith(D):
            if e.name=='a' and e.get('target')=='_blank' and 'noopener' not in (e.get('rel') or []): add('low',u,'blank no noopener '+h)
            if e.name!='a' and e.name!='link': add('ERR',u,'external resource '+h)
            continue
        if re.match(r'(mailto:|tel:|data:|javascript:)',h): continue
        if h.startswith('#'):
            if len(h)>1 and h[1:] not in ids[u]: add('ERR',u,'anchor '+h)
            continue
        p,_,fr=h.partition('#')
        if e.name=='a':
            r=res(u,p)
            if r in P:
                if r!=u: inl[r].add(u)
                if fr and fr not in ids[r]: add('mid',u,f'anchor {h}')
            elif not (R/r.lstrip('/')).exists(): add('ERR',u,'broken link '+h)
        elif not h.startswith(D):
            x=p.split('?')[0]; q=(R/x.lstrip('/')) if x.startswith('/') else (f.parent/x)
            if not q.exists(): add('ERR',u,'missing asset '+h)
    for i in s.select('[srcset]'):
        for x in i['srcset'].split(','):
            x=x.strip().split(' ')[0]
            q=(R/x.lstrip('/')) if x.startswith('/') else (f.parent/x)
            if x and not x.startswith('http') and not q.exists(): add('ERR',u,'srcset '+x)
    for j in s.select('script[type="application/ld+json"]'):
        try: o=json.loads(j.string)
        except Exception as e: add('ERR',u,f'jsonld {e}'); continue
        vis=re.sub(r'\s+',' ',s.body.get_text(' '))
        def walk(o):
            if isinstance(o,dict):
                if o.get('@type')=='Question' and re.sub(r'\s+',' ',o['name']) not in vis: add('mid',u,'FAQ q not visible: '+o['name'])
                for v in o.values(): walk(v)
            elif isinstance(o,list): [walk(v) for v in o]
            elif isinstance(o,str) and o.startswith(D+'/') and '#' not in o:
                k=o[len(D):]
                if k not in P and not (R/k.lstrip('/')).exists(): add('ERR',u,'jsonld url '+o)
        walk(o)
    hl={l['hreflang']:l['href'].replace(D,'') for l in s.select('link[rel=alternate][hreflang]')}
    for l,h in hl.items():
        if h not in P: add('ERR',u,f'hreflang {l} {h}')
        else:
            back={x['href'].replace(D,'') for x in P[h][1].select('link[rel=alternate][hreflang]')}
            if u not in back: add('ERR',u,f'hreflang not reciprocal {h}')
    lang=s.html.get('lang','')
    if (u.startswith('/en/'))!=lang.startswith('en'): add('ERR',u,'lang '+lang)
    tx=s.body.get_text(' ')
    for m in re.findall(r'(lorem|TODO|FIXME|undefined|\{\{|Ã|â€|\[pendiente|XXX)',tx): add('ERR',u,'text '+m)
for k,v in T.items():
    if len(v)>1: add('ERR',v,'dup title '+k)
for k,v in DS.items():
    if len(v)>1: add('ERR',v,'dup desc')
for x in smp:
    if x not in P: add('ERR',x,'sitemap url missing')
for u in P:
    if u in smp and len(inl[u])<2: add('mid',u,f'only {len(inl[u])} internal links in')
for p in (R/'assets/images').rglob('*'):
    if p.is_file() and p.stat().st_size>350000: add('low',str(p.relative_to(R)),f'{p.stat().st_size//1024} KB')
SECRET=r'(sk|rk)_(live|test)_[A-Za-z0-9]{8,}|whsec_[A-Za-z0-9]{8,}|sk-ant-[A-Za-z0-9-]{8,}|AIza[0-9A-Za-z_-]{30,}'
for p in R.rglob('*'):
    if '.git' in p.parts or not p.is_file() or p.suffix not in ('.html','.js','.mjs','.json','.css','.md','.py','.toml','.txt','.xml'): continue
    if re.search(SECRET,p.read_text('utf8','ignore')): add('ERR',str(p.relative_to(R)),'possible secret key')
print(len(P),'pages; sitemap',len(sm))
for sev in('ERR','mid','low'):
    x=[i for i in I if i[0]==sev]; print('==',sev,len(x)); [print('  ',i[1],'|',i[2]) for i in x[:70]]

raise SystemExit(1 if any(i[0]=='ERR' for i in I) else 0)
