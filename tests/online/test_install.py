"""The installed app: what a browser needs to install it, the button, no connection, and above all: a new version always arrives.
Needs a build. Exit code 0 = everything works.

    python tests/online/test_install.py
"""
import json,os,pathlib,re,shutil,subprocess,sys,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=2697;URL=f'http://localhost:{PORT}/';DATA=tempfile.mkdtemp(prefix='pole-');OUT=pathlib.Path(DATA)/'client';bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
shutil.copytree(ROOT/'apps/client/dist',OUT)
def start():
    s=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps/server',env={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'CLIENT_DIR':str(OUT)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for _ in range(80):
        try:
            if urllib.request.urlopen(URL+'health',timeout=1).status==200:return s
        except Exception:time.sleep(.15)
    raise SystemExit('the server does not start')
def version(n):
    """Publishes another version. Like a real build, a script whose content changes has another name: here all of them."""
    old=json.loads((OUT/'version.json').read_text())['build'];js=[f.name for f in(OUT/'assets').glob('*.js')];new={f:f.split('-')[0]+f'-{n}{i}.js' for i,f in enumerate(js)}
    def put(f,to):
        s=f.read_text(encoding='utf-8')
        for a,b in new.items():s=s.replace(a,b)
        f.unlink();to.write_text(s.replace(old,n) if to.parent==OUT else s,encoding='utf-8')
    for f in js:
        put(OUT/'assets'/f,OUT/'assets'/new[f])
        for end in('.br','.gz'):(OUT/'assets'/(f+end)).unlink(missing_ok=True)
    for f in('index.html','sw.js','version.json'):put(OUT/f,OUT/f)
srv=start()
try:
    def head(p):
        r=urllib.request.urlopen(URL+p);return r.headers.get('Cache-Control',''),r.headers.get('Content-Type',''),r.read()
    c,t,b=head('app.webmanifest');m=json.loads(b);check('the manifest',t.startswith('application/manifest+json') and m['display']=='fullscreen' and m['name']=='Pole Simulator',t)
    for i in m['icons']+m['screenshots']:
        try:ok=len(head(i['src'][1:])[2])>1000
        except Exception:ok=False
        check('picture '+i['src'],ok)
    for p,w in(('','no-cache'),('sw.js','no-cache'),('app.webmanifest','no-cache'),('version.json','no-store')):check(f'/{p} is asked again every time',head(p)[0]==w,head(p)[0])
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist'];b=p.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A]);errs=[]
        phone=dict(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
        def page(c):
            g=c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));return g
        ready="()=>window.game&&!document.querySelector('#play').disabled"
        build=lambda g:g.evaluate("document.querySelector('meta[name=build]').content")
        ctx=b.new_context(**phone);g=page(ctx);g.goto(URL);g.wait_for_function(ready,timeout=60000)
        check('no button while the browser cannot install',g.locator('#instb').is_hidden())
        g.evaluate("()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.asked=1};e.userChoice=Promise.resolve({outcome:'dismissed'});dispatchEvent(e)}")
        check('the button on the title',g.locator('#instb').is_visible());g.locator('#instb').tap();check('it asks the browser',g.evaluate('window.asked')==1)
        g.evaluate("()=>navigator.serviceWorker.ready.then(()=>new Promise(ok=>{const t=setInterval(()=>{if(navigator.serviceWorker.controller){clearInterval(t);ok()}},100)}))")
        kept=g.evaluate("async()=>(await(await caches.open('pole-app')).keys()).map(r=>new URL(r.url).pathname)");check('only the page and files with a changing name are kept','/' in kept and all(k=='/' or k.startswith('/assets/') for k in kept),len(kept))
        one=build(g);version('v2aaaaaaaaaa');g.reload();g.wait_for_function(ready,timeout=60000);check('a new version arrives with the first opening',one!='v2aaaaaaaaaa'==build(g),build(g))
        # an app left open on the title: it finds the version by itself
        version('v3aaaaaaaaaa')
        with g.expect_navigation(timeout=15000):g.evaluate("()=>{game.newer.look()}")
        g.wait_for_function(ready,timeout=60000);check('left open on the title, it updates by itself',build(g)=='v3aaaaaaaaaa')
        # in the middle of a game: a button, never a cut
        g.locator('#play').tap();g.wait_for_timeout(300)
        if g.locator('#whogo').is_visible():g.locator('#whogo').tap()
        g.wait_for_function("()=>game.mode=='play'||!document.querySelector('#hud').hidden",timeout=15000)
        version('v4aaaaaaaaaa');g.evaluate("()=>game.newer.look()");g.wait_for_selector('#newer:not([hidden])',state='attached',timeout=5000);check('in the middle of a game it waits for the player',build(g)=='v3aaaaaaaaaa')
        with g.expect_navigation(timeout=15000):g.evaluate("()=>document.querySelector('#newer').click()")
        g.wait_for_function(ready,timeout=60000);check('the button brings the new version',build(g)=='v4aaaaaaaaaa')
        for _ in range(60):
            left=g.evaluate("async()=>(await(await caches.open('pole-app')).keys()).map(r=>new URL(r.url).pathname)")
            if any('index-v4' in k for k in left) and not any('v3' in k or 'v2' in k for k in left):break
            time.sleep(.25)
        check('files of older versions are thrown away',not any('v3' in k or 'v2' in k for k in left) and len(left)<=len(kept)+3,(len(kept),len(left)))
        # no connection: the title still opens
        srv.terminate();srv.wait();g.reload();g.wait_for_function(ready,timeout=60000);check('without a server it still opens',build(g)=='v4aaaaaaaaaa')
        version('v5aaaaaaaaaa');srv=start();g.reload();g.wait_for_function(ready,timeout=60000);check('and takes the new version when the server is back',build(g)=='v5aaaaaaaaaa');ctx.close()
        # online: the invitation at a calm moment, and a new version that keeps the place
        on=b.new_context(**phone);g=page(on);g.goto(URL);g.wait_for_function(ready,timeout=60000);g.evaluate("()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{};e.userChoice=new Promise(()=>{});dispatchEvent(e)}")
        g.locator('#online').tap();g.locator('[data-v=ai]').tap();g.locator('#nick').fill('Visitor');g.locator('#whogo').tap();g.wait_for_function('()=>game.net&&game.voiceUi',timeout=30000);g.wait_for_timeout(1500)
        check('no invitation at the start',g.locator('#getapp').is_hidden());g.evaluate('game.install.hurry()');g.wait_for_selector('#getapp:not([hidden])',timeout=8000);check('an invitation after some minutes',True)
        g.locator('#getapp .x').tap();g.evaluate('game.install.hurry()');g.wait_for_timeout(2500);check('and not again the same day',g.locator('#getapp').is_hidden())
        g.evaluate("game.settings.open()");check('a button in the settings',g.locator('#settings .install').is_visible());g.evaluate("document.querySelector('#settings .done').click()")
        g.evaluate('game.joy(0,-1)');g.wait_for_timeout(1500);g.evaluate('game.joy(0,0)');g.wait_for_timeout(700);at=g.evaluate('[game.me.x,game.me.z]')
        version('v6aaaaaaaaaa');g.evaluate('()=>game.newer.look()');g.wait_for_selector('#newer',state='visible',timeout=8000)
        g.evaluate('()=>{window.old=1}');g.locator('#newer').tap()
        g.wait_for_function('()=>!window.old&&window.game&&game.net&&game.voiceUi',timeout=60000);g.wait_for_timeout(1000);to=g.evaluate('[game.me.x,game.me.z]');check('online the update keeps my place',build(g)=='v6aaaaaaaaaa' and abs(at[0]-to[0])+abs(at[1]-to[1])<2,(at,to));on.close()
        # a phone whose browser has no install question
        ios=b.new_context(**phone,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1');g=page(ios);g.goto(URL);g.wait_for_function(ready,timeout=60000);g.locator('#instb').tap();check('an iPhone gets the three steps',g.locator('#install li').count()==3 and 'Share' in g.locator('#install').inner_text());ios.close()
        app=b.new_context(**phone,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1');app.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})");g=page(app);g.goto(URL);g.wait_for_function(ready,timeout=60000);check('no button inside the installed app',g.locator('#instb').is_hidden());app.close()
        check('no errors',not errs,errs[:3]);b.close()
finally:srv.kill()
print('FAILED: '+', '.join(bad) if bad else 'ALL GOOD');sys.exit(bool(bad))
