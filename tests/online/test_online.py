"""Two phones in the same campus. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_online.py [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,subprocess,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=2599;URL=f'http://localhost:{PORT}/?q=low';OUT=sys.argv[1] if len(sys.argv)>1 else None;bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i);ok or bad.append(n)
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
def join(b,name,girl,school):
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);g=c.new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]))
    g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');g.click('#online')
    g.click(f'[data-k=g][data-v={"mf"[girl]}]');g.click(f'[data-v={school}]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function("game.net&&game.net.info.others.length");return g
FPS="()=>new Promise(r=>{let n=0,t=performance.now();const k=()=>{n++;performance.now()-t>1500?r(n/1.5):requestAnimationFrame(k)};k()})"
info=lambda g:g.evaluate('game.net.info')
seen=lambda g,n:next((o for o in info(g)['others'] if o.get('name')==n),None)
try:
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        # every phone gets its own browser, and a covered window must keep drawing
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        A=join(new(),'Ali',0,'ai');B=join(new(),'Omar',0,'math');A.wait_for_timeout(1500);print('info frames per second',[round(g.evaluate(FPS)) for g in(A,B)])
        a,o=seen(B,'Ali'),seen(A,'Omar');check('both see each other',bool(a and o),(a and a['name'],o and o['name']))
        na={x['id']:x for x in info(A)['others'] if x['kind']!='player'};nb={x['id']:x for x in info(B)['others'] if x['kind']!='player'};both=set(na)&set(nb)
        far=max((abs(na[i]['x']-nb[i]['x'])+abs(na[i]['z']-nb[i]['z']) for i in both),default=99);check('same crowd on both phones',len(both)>1 and far<1.5,f'{len(both)} people, {far:.2f} units apart')
        r=A.evaluate('async()=>{const n=game.net,a=n.info.tick;await new Promise(r=>setTimeout(r,2000));return(n.info.tick-a)/2}');check('the server runs 20 steps a second',18.5<=r<=21.5,r)
        x0=info(A);A.evaluate("game.joy(0,-1)");T=[]
        for _ in range(12):B.wait_for_timeout(80);q=seen(B,'Ali');T.append((q['x'],q['z']))
        A.evaluate("game.joy(0,0)");A.wait_for_timeout(700);x1=info(A);q=seen(B,'Ali');d=((x1['x']-x0['x'])**2+(x1['z']-x0['z'])**2)**.5
        check('the stick moves you',d>3,f'{d:.1f} units');check('the other phone sees the same place',abs(q['x']-x1['x'])+abs(q['z']-x1['z'])<.1,(q['x'],x1['x']))
        S=[((T[i+1][0]-T[i][0])**2+(T[i+1][1]-T[i][1])**2)**.5 for i in range(len(T)-1)];check('walks without jumps',max(S)<4 and sum(s>.02 for s in S)>6,[round(s,2) for s in S])
        check('prediction matches the server',x1['biggestError']<.05,x1['biggestError'])
        A.click('#bj');h=0
        for _ in range(12):B.wait_for_timeout(50);h=max(h,seen(B,'Ali')['jh'])
        check('the other phone sees the jump',h>.6,h)
        if OUT:
            os.makedirs(OUT,exist_ok=True);o=seen(A,'Omar');m=info(A);A.evaluate(f"game.setYaw(Math.atan2({m['x']-o['x']},{m['z']-o['z']}),.3)");A.wait_for_timeout(900);A.screenshot(path=OUT+'/A.png');B.screenshot(path=OUT+'/B.png')
        # a modified client: lies about position, floods inputs, sends rubbish
        A.evaluate("()=>{const r=game.net.room;r.send('i',[1e6,0,100,0]);r.send('i',{x:0,z:0});r.send('i',[1000001,0,9000,0]);r.send('i','hop');r.send('move',{x:0,z:0})}");A.wait_for_timeout(300)
        check('rubbish does not break the room',bool(seen(B,'Ali')) and bool(B.evaluate('game.net.info.online')==2))
        C=join(new(),'Fast',1,'nano');C.wait_for_timeout(300)
        r=C.evaluate("""async()=>{const n=game.net,t0=n.info.tick,x0=n.info.x,z0=n.info.z,t=performance.now();let s=0;while(performance.now()-t<2000){for(let i=0;i<2;i++)n.room.send('i',[++s,-1469,100,0]);await new Promise(r=>setTimeout(r,40))}await new Promise(r=>setTimeout(r,300));const i=n.info;return{d:Math.hypot(i.x-x0,i.z-z0),s,on:i.online,n:i.tick-t0}}""")
        check('flooding does not make you faster',10<r['d']<=(r['n']+8)*.65,f"{r['d']:.1f} units in {r['n']} server steps, {r['s']} inputs");C.context.browser.close();A.wait_for_timeout(200)
        # network cut, then back
        B.evaluate("()=>{game.net.room.leave(false)}");B.wait_for_timeout(3500);i0=info(B);B.evaluate("game.joy(0,-1)");B.wait_for_timeout(600);B.evaluate("game.joy(0,0)");B.wait_for_timeout(300);i1=info(B)
        check('comes back after a cut',B.evaluate('game.mode')=='online' and abs(i1['x']-i0['x'])+abs(i1['z']-i0['z'])>1 and bool(seen(A,'Omar')),B.evaluate('game.mode'))
        check('no page errors',not A.errs and not B.errs,A.errs+B.errs);check('single player save untouched',A.evaluate("localStorage.getItem('polelife1')")is None)
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-700:] if 'rror' in out else '')
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
