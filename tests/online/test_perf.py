"""The FPS and ping display, the levels of graphics and the inspector. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_perf.py [folder for screenshots]
It checks that the numbers are there and that lightening draws less, not how fast this computer is.
"""
import json,os,sys,pathlib,subprocess,time,urllib.error,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2597;URL=f'http://localhost:{PORT}/';bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
def get(path,**h):
    try:
        r=urllib.request.urlopen(urllib.request.Request(URL+path,headers=h),timeout=5);return r.status,dict(r.headers),r.read()
    except urllib.error.HTTPError as e:return e.code,dict(e.headers),b''
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'TEST_SPAWN':'-20,-28'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(50):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    js=next(p for p in (pathlib.Path(os.environ.get('CLIENT_DIR') or ROOT/'apps/client/dist')/'assets').glob('index*.js'))
    for enc in('br','gzip','identity'):
        c,h,b=get('assets/'+js.name,**{'Accept-Encoding':enc});check(f'the code is sent as {enc}',c==200 and h.get('Content-Encoding','identity')==enc and (len(b)<js.stat().st_size*.45)==(enc!='identity') and 'javascript' in h['Content-Type'],len(b))
    check('the inspector opens on this computer',get('inspector')[0]==200)
    for h in({'X-Forwarded-For':'1.2.3.4'},{'Cf-Connecting-Ip':'1.2.3.4'},{'Host':'something.trycloudflare.com'},{'Host':'192.168.1.20:2567'}):
        for path in('inspector','inspector/data'):check(f'not from outside: {path} {list(h.values())[0]}',get(path,**h)[0]==404)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A])
        errs=[];calls={}
        for q in('lite','high'):
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(30000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort())
            g.goto(URL+'?q='+q);g.wait_for_selector('#play:not([disabled])');g.click('#online');g.click('[data-v=ai]');g.fill('#nick','Ping'+q);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');g.wait_for_timeout(2600);calls[q]=g.evaluate('game.perf.now.calls')
            t=g.inner_text('#perf');check(f'{q}: FPS and ping are shown',' FPS' in t and ' ms' in t,t);shot(g,f'perf_{q}')
            g.click('#perf');check('a tap shows the details','triangles' in g.inner_text('#perf'));shot(g,f'perf_{q}_details')
            if q=='lite':g.context.close()
        check('very light draws much less than full',calls['lite']<calls['high']*.75,calls)
        # things to use are copies of one model: a bike at its stand is three pieces (two wheels that turn, the rest), machines and bins have none of their own
        pieces=g.evaluate("game.USE.filter(u=>u.t!='shop').map(u=>{let n=0;u.g.traverse(m=>{n+=!!m.isMesh});return[u.t,n]})")
        check('bikes, machines and bins are drawn in few pieces',{t for t,n in pieces}=={'bike','soda','hide'} and all(n==(3 if t=='bike' else 0) for t,n in pieces),pieces)
        # on the highest level the frame is drawn into a picture and smeared onto the screen: one more draw, and the first thing given up. A slow machine may have given it up already
        had,with_it,without=g.evaluate("(()=>{const had=!game.eased.includes('blur'),v=[20,-62,7,-58.5,0,62];game.shot(...v);const a=game.info().calls;game.ease('blur');game.shot(...v);return[had,a,game.info().calls]})()")
        check('the smear of what moves is one more draw, and none once given up',with_it-without==(1 if had else 0),(had,with_it,without))
        n=g.evaluate('game.eased.length')
        for k in('shadow','near','nearer','pixels','fewer'):g.evaluate(f"game.ease('{k}')")
        g.wait_for_timeout(1200);check('every step of lightening works',g.evaluate('game.eased.length')==6 and g.evaluate('game.perf.now.calls')<calls['high'],(n,g.evaluate('game.perf.now.calls')));shot(g,'perf_eased')
        g.wait_for_timeout(1500);d=json.loads(get('inspector/data')[2]);r=next(x for x in d['players'] if x['name']=='Pinghigh')
        check('the inspector knows each phone',r['ping']>=0 and r['perf']['fps']>0 and r['out']>0,r);check('and how long opening took',{l['name'] for l in d['loads']}=={'Pinglite','Pinghigh'} and all(l['load']['world']>0 and l['load']['picture']>0 for l in d['loads']),[(l['name'],l['load']['world'],l['load']['picture']) for l in d['loads']])
        check('and what the server spends time on',{'Whole step','Send to phones','Students and guards'}<={x['name'] for x in d['parts']},[(x['name'],x['mean']) for x in d['parts']])
        g.evaluate("game.net.room.send('p','x');game.net.room.send('l',{files:5});game.net.room.send('l',{files:[],device:'<img src=x onerror=alert(1)>'})")
        i=b.new_context(viewport={'width':1280,'height':800}).new_page();i.on('pageerror',lambda e:errs.append(str(e)[:300]));i.goto(URL+'inspector');i.wait_for_function("document.querySelectorAll('#players tr').length>1");shot(i,'inspector')
        check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:] if 'rror' in o else '')
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
