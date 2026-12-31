"""Low walls and people in the way: jumping over a wall between the schools, walking around another player. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_walls.py [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import math,os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=2614;URL=f'http://localhost:{PORT}/?q=low';OUT=(sys.argv[1:] or [None])[0];DATA=tempfile.mkdtemp(prefix='pole-walls-');bad=[]
WALL=(-112.17,26.92);N=(-.84,-.53);START=(WALL[0]-N[0]*3.5,WALL[1]-N[1]*3.5) # the middle of a low wall, the way across, and a place in front
PAST=f'((game.me.x-({WALL[0]}))*{N[0]}+(game.me.z-({WALL[1]}))*{N[1]})'
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'TEST_SPAWN':'%.2f,%.2f'%START,'DATA_DIR':DATA},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
def page(b):
    g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]))
    g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def join(b,name):
    g=page(b);g.click('#online');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
def until(g,js,s=5):
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate(js)
        if v:return v
        g.wait_for_timeout(50)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
ACROSS='()=>{game.setYaw(%f,.3);game.joy(0,-1)}'%(math.atan2(*N)-math.pi);STOP='game.joy(0,0)'
OTHER=lambda n:"(()=>{const o=game.people.find(p=>p.name=='%s');return o&&[o.x,o.z,o.jh]})()"%n
def over(g,who):
    g.evaluate(ACROSS);g.wait_for_timeout(1500);p=g.evaluate(PAST);check(who+': walking does not get through the wall',p<0,round(p,2));shot(g,who+'-wall')
    for _ in range(4):
        g.evaluate('game.doJ()')
        if until(g,PAST+'>.8',1.2):break
    p=g.evaluate(PAST);g.evaluate(STOP);check(who+': a jump gets over it',p>.8,round(p,2));check(who+': and lands on the ground',bool(until(g,'game.me.jh==0',3)))
try:
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        A=join(new(),'Ali');B=join(new(),'Omar');until(A,OTHER('Omar'));B.wait_for_timeout(600)
        b0=B.evaluate('[game.me.x,game.me.z]');A.evaluate("()=>{const o=game.people.find(p=>p.name=='Omar');game.setYaw(Math.atan2(game.me.x-o.x,game.me.z-o.z),.3);game.joy(0,-.55)}")
        # measured on Ali's phone, picture by picture: the nearest he gets, and how far behind Omar he ends
        near=A.evaluate("()=>new Promise(r=>{const o=game.people.find(p=>p.name=='Omar'),d=()=>Math.hypot(o.x-game.me.x,o.z-game.me.z),d0=d(),nx=(o.x-game.me.x)/d0,nz=(o.z-game.me.z)/d0;let m=9;const t=performance.now(),k=()=>{m=Math.min(m,d());performance.now()-t>1600?r([d0,m,(game.me.x-o.x)*nx+(game.me.z-o.z)*nz]):requestAnimationFrame(k)};k()})");A.evaluate(STOP);shot(A,'people')
        check('Ali does not walk through Omar',.5<near[1]<near[0],[round(v,2) for v in near]);check('but gets past',near[2]>1)
        A.wait_for_timeout(400);b1=B.evaluate('[game.me.x,game.me.z]');check('Omar is not pushed',math.dist(b0,b1)<.01,math.dist(b0,b1))
        e=A.evaluate('game.net.info.biggestError');check('the phone and the server agree on the way around',e<.6,round(e,3))
        over(B,'online');o=until(A,OTHER('Omar'));q=(o[0]-WALL[0])*N[0]+(o[1]-WALL[1])*N[1];A.wait_for_timeout(500);check('Ali sees Omar behind the wall',q>.5,round(q,2))
        check('no page errors',not A.errs and not B.errs,A.errs+B.errs);A.context.browser.close();B.context.browser.close()
        g=page(new());g.click('#play');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.click('#whogo');g.wait_for_timeout(500)
        for _ in range(12):
            if g.evaluate("game.mode=='play'"):break
            g.keyboard.press('e');g.wait_for_timeout(150)
        g.evaluate('()=>{game.me.x=%f;game.me.z=%f}'%START);over(g,'alone');check('alone: no page errors',not g.errs,g.errs)
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-700:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
