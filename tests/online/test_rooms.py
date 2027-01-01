"""Entering buildings by their main door, online with two players and alone. Needs a build. Exit code 0 = everything works.

    python tests/online/test_rooms.py [folder for screenshots]
"""
import json,os,sys,pathlib,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2610;URL=f'http://localhost:{PORT}/';bad=[]
# a school nobody has built inside yet: it still has the banner that asks for help
DOORS=json.loads((ROOT/'packages/map/data/doors.json').read_text(encoding='utf-8'));N=next(i for i,d in enumerate(DOORS) if d['key']=='cyber');D=DOORS[N]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'DATA_DIR':tempfile.mkdtemp(prefix='pole-'),'FIGHTS':'everywhere','TEST_SPAWN':f"{D['x']},{D['z']}"},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A]);errs=[]
        def page():
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL+'?q=mid');g.wait_for_selector('#play:not([disabled])');return g
        def join(n):
            g=page();g.click('#online');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.fill('#nick',n);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');g.wait_for_timeout(400);return g
        g=page();check('the first screen leads to the source code',g.is_visible('#source a') and g.get_attribute('#source a','href').startswith('https://github.com/'));g.locator('#source').scroll_into_view_if_needed();shot(g,'start');g.context.close()
        z=lambda g:g.evaluate('game.net.info.z');X,Y=join('Ali'),join('Sara')
        check('a button at the door',X.inner_text('#ba')=='Enter',X.inner_text('#ba'));check('a light and a sign at the door, and the button calls',X.evaluate('game.doorMarks.sign')=='cybertrue' and X.evaluate("document.getElementById('ba').className.includes('call')"),X.evaluate('game.doorMarks.sign'));shot(X,'door')
        r=X.evaluate("()=>['d0','d1','o3','o2','r1','ai'].map(k=>{game.doorMarks.step(0,game.HOUSES.find(h=>h.key==k),true,game.mayGoIn);return game.doorMarks.sign})");check('green where a boy may go, red on the grounds of the girls, restaurants and offices too',r==['d0true','d1false','o3true','o2false','r1false','aitrue'],r)
        X.evaluate("game.net.room.send('h',{x:0,z:1000})") ;X.wait_for_function('game.net.info.z>900');X.wait_for_timeout(700);check('inside',X.evaluate('game.rooms.shown')==N and X.is_hidden('#bp') and not X.evaluate('game.doorMarks.visible'));shot(X,'inside')
        m=X.evaluate("game.net.friends()[0]");f=Y.evaluate("game.net.friends()[0]");Y.wait_for_timeout(1100);f=Y.evaluate("game.net.friends()[0]");check('on the map of the others you are at the door',abs(f['x']-D['x'])<=1 and abs(f['z']-D['z'])<=1 and f['distance']<12,f)
        check('and out of sight for them',not Y.evaluate("game.net.info.others.some(o=>o.name=='Ali')"))
        Y.click('#ba');Y.wait_for_function('game.net.info.z>900');Y.wait_for_timeout(600);check('two friends meet inside',Y.evaluate("game.net.info.others.some(o=>o.name=='Ali'&&o.z>900)") and X.evaluate("game.net.info.others.some(o=>o.name=='Sara'&&o.z>900)"))
        h=X.evaluate("()=>{game.net.room.send('f',5);return 1}");X.wait_for_timeout(600);check('nobody fights inside',Y.evaluate('!game.net.hurt'))
        X.evaluate("game.joy(0,-1)");X.wait_for_timeout(1000);X.evaluate("game.joy(0,0)");X.wait_for_timeout(500);check('walks to the banner, which asks for help',X.inner_text('#ba')=='Help build',(X.inner_text('#ba'),z(X)));shot(X,'banner')
        X.click('#ba');X.wait_for_timeout(300);check('and opens the form',X.is_visible('#feedback'));shot(X,'form');X.reload()
        Y.evaluate("game.joy(0,-1)");Y.wait_for_timeout(500);Y.evaluate("game.joy(0,0)");Y.wait_for_timeout(300);a=z(Y);Y.evaluate("game.net.room.send('h')");Y.wait_for_timeout(500);check('no way out through the walls',abs(z(Y)-a)<.5,z(Y))
        Y.evaluate("game.joy(0,1)");Y.wait_for_timeout(1300);Y.evaluate("game.joy(0,0)");Y.wait_for_timeout(300);check('back at the way out',Y.inner_text('#ba')=='Go out',Y.inner_text('#ba'));Y.click('#ba');Y.wait_for_function('game.net.info.z<900');Y.wait_for_timeout(500);i=Y.evaluate('game.net.info');check('outside again, in front of the door',abs(i['x']-D['x'])<1 and abs(i['z']-D['z'])<1 and Y.evaluate('game.rooms.shown')==-1);shot(Y,'out')
        G=page();G.click('#play');G.click('#whogo');G.wait_for_function("game.mode=='talk'")
        for _ in range(9):
            if G.evaluate("game.mode")!='talk':break
            G.click('#talk');G.wait_for_timeout(150)
        names=[]
        for k in('lib','d0','r0','cyber'):
            G.evaluate("k=>{const d=game.D[k];game.me.x=d.x;game.me.z=d.z;game.S.t=700}",k);G.wait_for_timeout(250)
            G.evaluate("()=>{const d=game.doorway();d&&d[1]()}");G.wait_for_timeout(900);names.append(G.evaluate("game.rooms.shown>=0&&game.HOUSES[game.rooms.shown].name"));shot(G,'alone_'+k)
            G.evaluate("()=>{const d=game.doorway();d[1]()}");G.wait_for_timeout(800);names.append(G.evaluate("game.rooms.shown"))
        check('alone: in and out of four buildings',names==['Main Library',-1,'Mahelma 3',-1,'Restaurant',-1,'ENSCS Cyber',-1],names)
        check('no page errors',not errs,errs);b.close()
finally:srv.kill()
t=srv.stdout.read();check('no server errors','rror' not in t,t[-500:] if 'rror' in t else '')
print('\nRESULT:','everything works' if not bad else 'FAILED '+', '.join(bad));sys.exit(bool(bad))
