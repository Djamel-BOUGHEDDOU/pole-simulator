"""Friends on the map: everybody is on it, tap one to follow a line. Needs a build. Exit code 0 = everything works.

    python tests/online/test_friends.py [folder for screenshots]
"""
import os,sys,pathlib,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2590;URL=f'http://localhost:{PORT}/';bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'DATA_DIR':tempfile.mkdtemp(prefix='pole-')},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A]);errs=[]
        def join(n,girl,sch,size=(390,844)):
            g=b.new_context(viewport={'width':size[0],'height':size[1]},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL+'?q=lite');g.wait_for_selector('#play:not([disabled])')
            g.click('#online');g.click(f'[data-k=g][data-v={"mf"[girl]}]');g.click(f'[data-v={sch}]');g.fill('#nick',n);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
        goal=lambda g:g.inner_text('#goal')
        X=join('Ali',0,'ai');X.wait_for_timeout(300);X.click('#map');check('alone: the map says so','Nobody else' in X.inner_text('#big'));X.click('#bigx')
        Y=join('Sara',1,'nano');Y2=join('Omar',0,'ai',(320,568));X.wait_for_function('game.net.friends().length==2')
        f=X.evaluate('game.net.friends()');far=next(q for q in f if q['name']=='Sara');me=Y.evaluate('game.net.info')
        check('a friend out of sight is on the map',far['distance']>125 and not X.evaluate("game.net.info.others.some(o=>o.name=='Sara')"),far)
        check('at the right place',abs(far['x']-me['x'])<=1 and abs(far['z']-me['z'])<=1,(far,me['x'],me['z']))
        X.click('#map');X.wait_for_timeout(700);l=X.inner_text('#friends');check('the big map lists everybody, the nearest first','Sara' in l and 'Omar' in l and l.index('Omar')<l.index('Sara'),l);shot(X,'map_friends')
        X.click('#friends button:has-text("Sara")');X.wait_for_timeout(1400);check('tap: back to the campus, a line to her','orange line to Sara' in goal(X) and X.evaluate("game.mode=='online'"),goal(X));shot(X,'map_line')
        d0=X.evaluate("game.net.friends().find(f=>f.name=='Sara').distance");Y.evaluate('game.joy(0,-1)');X.click('#map');a=X.inner_text('#friends');X.wait_for_timeout(2500);Y.evaluate('game.joy(0,0)');check('she moves on the open map',X.inner_text('#friends')!=a,(a,X.inner_text('#friends')));shot(X,'map_line_big')
        X.click('#friends button:has-text("Omar")');X.wait_for_timeout(300);t=X.inner_text('#toast')+goal(X);check('choosing another friend changes the line, or finds them when close','Omar' in t,t)
        X.click('#map');X.click('#friends button:has-text("Sara")');Y.context.close();Y2.click('#map');Y2.wait_for_timeout(600);shot(Y2,'map_small');r=Y2.evaluate("[document.documentElement.scrollWidth<=innerWidth,document.querySelector('#bigx').getBoundingClientRect().bottom<=innerHeight]");check('fits a small phone',all(r),r)
        check('a friend who leaves goes off the map',bool(X.wait_for_function("!game.net.friends().some(f=>f.name=='Sara')",timeout=40000)));X.wait_for_timeout(600);check('and the line too','Sara' not in goal(X),goal(X))
        check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:] if 'rror' in o else '')
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
