"""The two dogs of the campus, alone and online: they play, warn, bite and go away. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_dogs.py [solo|online] [folder for screenshots]
The parts are independent and can run at the same time. GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,subprocess,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];A=sys.argv[1:];P=('solo','online');PARTS=[a for a in A if a in P] or list(P);OUT=next((a for a in A if a not in P),None);bad=[]
PORT=2661 if PARTS==['solo'] else 2662;URL=f'http://localhost:{PORT}/?q='+os.environ.get('QUALITY','low')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i);ok or bad.append(n)
flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
def page(p):
    b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
    g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'TEST_SPAWN':'10,-37'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
# the player stands next to a dog that is in the mood asked for
MOOD="""([i,mood,secs])=>{const G=game,d=G.pack.dogs[i];d.body.x=d.kind?10:2;d.body.z=d.kind?-40:73;G.S.t=660;G.hp=100;G.me.x=d.body.x+2.6;G.me.z=d.body.z+1.4;d.to=G.me;d.mood=mood;d.t=0;d.long=20;d.bites=0;d.cool=0;let hp=100,acts={};for(let k=0;k<secs*20;k++){G.S.t=660;G.tr=0;G.tick(.05);acts[d.act]=1;hp=Math.min(hp,G.hp);if(mood=='warn'&&d.mood=='away')break}return{hp,acts:Object.keys(acts).map(Number),mood:d.mood,calm:d.calm}}"""
try:
    for _ in range(50):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        if 'solo' in PARTS:
            g=page(p);g.click('#play');g.click('[data-v=ai]');g.click('#whogo');g.click('#talk');g.click('#talk');g.wait_for_function('game.pack');check('two dogs, far from each other',g.evaluate("game.dogs.dogs.length==2&&Math.hypot(game.dogs.dogs[0].x-game.dogs.dogs[1].x,game.dogs.dogs[0].z-game.dogs.dogs[1].z)>50"))
            for i,n in enumerate(('shepherd','small')):
                for m,s in(('play',.6),('follow',2.5),('warn',1.2)):
                    g.evaluate(MOOD,[i,m,s]);g.evaluate("i=>{const d=game.pack.dogs[i].body,m=game.me;const a=Math.atan2(m.x-d.x,m.z-d.z)+1.1,x=(d.x+m.x)/2,z=(d.z+m.z)/2;requestAnimationFrame(()=>0);game.closeup(x+Math.sin(a)*4.4,z+Math.cos(a)*4.4,2.1,x,z,1.1)}",i);g.wait_for_timeout(120);shot(g,f'{n}_{m}')
                r=g.evaluate(MOOD,[i,'warn',12]);check(f'the {n} warns, runs, bites, and goes away',r['mood']=='away' and r['hp']<100 and r['hp']>60 and {2,3,5}<=set(r['acts']) and r['calm']>20,r)
                r=g.evaluate(MOOD,[i,'play',6]);check(f'the {n} plays and hurts nobody',r['hp']==100 and {1,6,7}<=set(r['acts']),r)
            check('no page errors, alone',not g.errs,g.errs);g.context.browser.close()
        if 'online' in PARTS:
            gs=[]
            for n,s in(('Ali','ai'),('Omar','math')):
                g=page(p);g.click('#online');g.click(f'[data-v={s}]');g.fill('#nick',n);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');gs.append(g)
            D="game.dogs.dogs.find(d=>d.kind==1&&(d.x||d.z))";a,b=gs
            for g in gs:g.wait_for_function(D)
            check('both see the small dog',True);t=time.time();acts=set();hp=100;close=[]
            while time.time()-t<70 and not(hp<100 and len(acts)>4): # walks after it until something has happened
                for g in gs[:1]:
                    r=g.evaluate(f"""()=>{{const d={D};if(!d)return null;const x=d.x-game.me.x,z=d.z-game.me.z,l=Math.hypot(x,z);game.setYaw(Math.atan2(-x,-z),.3);game.joy(0,l>3?-1:0);return[d.act,l,game.hp]}}""")
                    if r:acts.add(r[0]);close.append(r[1]);hp=min(hp,r[2])
                if len(close)%25==1:
                    q=[g.evaluate(f"(()=>{{const d={D};return d&&[d.x,d.z]}})()") for g in gs]
                    if q[0] and q[1]:check('the same place on both phones',abs(q[0][0]-q[1][0])<4 and abs(q[0][1]-q[1][1])<4,q) if len(close)<30 else None
                a.wait_for_timeout(120)
            a.evaluate('game.joy(0,0)');shot(a,'online');check('it notices who comes close',min(close)<4 and bool(acts&{1,2,3,4,5,6,7,8,9}),(min(close),sorted(acts),hp))
            check('no page errors, online',not a.errs and not b.errs,a.errs+b.errs);a.context.browser.close();b.context.browser.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:] if 'rror' in o else '')
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
