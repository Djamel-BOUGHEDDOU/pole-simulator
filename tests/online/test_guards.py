"""The guards of the residences and their bats, online and alone. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_guards.py [online|alone] [folder for screenshots]
The two parts are independent, run them at the same time to save time.
GPU=1 uses the real graphics chip on Windows and Mac, much faster.
"""
import json,os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];ARGS=sys.argv[1:];PARTS=[a for a in ARGS if a in('online','alone')] or ['online','alone'];PORT=2640+('online' not in PARTS);URL=f'http://localhost:{PORT}/?q=low';OUT=([a for a in ARGS if a not in PARTS] or [None])[0];DATA=tempfile.mkdtemp(prefix='pole-guards-');bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
# in front of the gate of Mahelma 4, for girls. The gate is at -76.6,152.7 and looks east
GATE=(-76.6,152.7);SPAWN=(-69.4,152) # nearer than the closed barrier, also for whoever starts 3.2 to the side
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'FIGHTS':'everywhere','TEST_SPAWN':'%s,%s'%SPAWN,'DATA_DIR':DATA},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
def page(b):
    g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]))
    g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def join(b,name,girl):
    g=page(b);g.click('#online');g.click(f'[data-k=g][data-v={"mf"[girl]}]');g.click('[data-v=ai]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
def until(g,js,s=5):
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate(js)
        if v:return v
        g.wait_for_timeout(30)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
def walk(g,x,z,stop,s=6):
    """Towards a place, like a thumb on the stick, until stop is true."""
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate("([x,z,stop])=>{const v=eval(stop);if(v||Math.hypot(game.me.x-x,game.me.z-z)<1){game.joy(0,0);return v||'there'}game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,-1);return 0}",[x,z,stop])
        if v:return v
        g.wait_for_timeout(30)
    g.evaluate('game.joy(0,0)')
IN="(game.dormAt(game.me.x,game.me.z)||{}).n";HURT='game.net.hurt';SWING="game.people.some(p=>p.kind=='guard'&&p.move&&p.move.act==24)"
SAID="game.people.filter(p=>p.kind=='guard'&&p.bub).length"
inward=lambda d:(GATE[0]-.9948*d,GATE[1]+.1015*d)
try:
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        if 'online' in PARTS:
            G=join(new(),'Lina',1);A=join(new(),'Ali',0)
            check('Mahelma 6 is for girls too',A.evaluate("[1,2,3,4,5,6].map(n=>game.RES[n].g).join('')")=='mfmfff')
            A.wait_for_timeout(5200) # nobody is hit just after joining
            r=walk(A,*[GATE[0]+4,GATE[1]-.4],SAID);check('a guard warns him before the gate',r==1 and not A.evaluate(HURT),r);A.wait_for_timeout(300);shot(A,'1-warned')
            walk(G,*inward(9),'0');G.wait_for_timeout(1500);check('a girl walks in and nobody minds',G.evaluate(IN)==4 and not G.evaluate(HURT) and not G.evaluate(SWING),G.evaluate(IN))
            G.evaluate("([x,z])=>game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3)",list(GATE))
            walk(A,*inward(4),HURT,3);t=time.time();h=until(A,HURT,4);check('a boy who goes in is hit with the bat',bool(h) and h[0]<6,h);shot(A,'2-hit')
            s=until(G,SWING,3);G.wait_for_timeout(120);shot(G,'3-seen-by-her');check('the girl sees the swing',bool(s))
            # out again: they let him go
            walk(A,-70,150,'0',7);h=A.evaluate(HURT);A.wait_for_timeout(2500);k=A.evaluate(HURT);check('outside they leave him alone',not A.evaluate(IN) and (not k or (not k[1] and k[0]>=(h or [0])[0])),(h,k))
            b=until(A,"game.people.filter(p=>p.kind=='guard'&&Math.hypot(p.x+76.6,p.z-152.7)<5).length>=2",12);check('and walk back to the gate',bool(b))
            # a modified client asks for the door from inside, and for the bat
            A.evaluate("()=>{const r=game.net.room;r.send('f',-1);r.send('h')}");A.wait_for_timeout(300);check('nobody can ask for the bat',not G.evaluate(HURT))
            walk(A,*inward(3),'0',7);o=until(A,f'{HURT}&&{HURT}[1]',25);check('whoever stays is knocked out',bool(o),A.evaluate(HURT));A.wait_for_timeout(300);shot(A,'4-out')
            G.wait_for_timeout(1500);check('and nobody hits him on the ground',not G.evaluate(SWING))
            u=until(A,f'!{HURT}',60);check('the ambulance finds the way in',bool(u));check('no page errors',not A.errs and not G.errs,A.errs+G.errs);A.context.browser.close();G.context.browser.close()
        if 'alone' in PARTS:
            g=page(new());g.click('#play');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.click('#whogo');g.wait_for_timeout(600)
            for _ in range(12):
                if g.evaluate("game.mode=='play'"):break
                g.keyboard.press('e');g.wait_for_timeout(150)
            door=g.evaluate("()=>{const d=game.D.d2;return[d.x,d.z,d.nx,d.nz]}")
            g.evaluate("([x,z])=>{game.me.x=x;game.me.z=z}",[SPAWN[0],SPAWN[1]]);r=walk(g,GATE[0]+4,GATE[1]-.4,SAID);check('alone: the warning',r==1,r)
            g.evaluate("()=>{window.thrown=window.ran=0;setInterval(()=>{if(game.mode=='fade')window.thrown=1;if(game.people.some(c=>c.post&&c.post.busy&&c.sp>7))window.ran=1},20)}") # short moments, a slow computer would miss them
            walk(g,*inward(4),'game.hp<100',3);h=until(g,'game.hp<100&&game.hp',4);check('alone: hit with the bat',bool(h) and 80<h<90,h);shot(g,'5-alone')
            walk(g,*inward(30),'window.thrown',2.5);check('alone: they run after you',bool(until(g,'window.ran',3)));shot(g,'6-chase')
            for _ in range(8): # the hits may push him out of the gate: he goes in again
                if walk(g,*inward(5),'window.thrown',4)==1 or until(g,'window.thrown',2):break
            check('alone: thrown out in the end',g.evaluate('window.thrown')==1);until(g,"game.mode=='play'",6);w=g.evaluate("[!game.dormAt(game.me.x,game.me.z),Math.hypot(game.me.x+76.6,game.me.z-152.7),game.hp]");check('alone: in front of the gate',w[0] and w[1]<12 and w[2]>0,w)
            g.evaluate("([x,z,a,b])=>{game.hp=100;game.me.x=x+a*2;game.me.z=z+b*2;game.me.safe=3}",door);g.wait_for_timeout(200);a=g.evaluate("(()=>{const d=game.doorway();if(!d)return 0;d[1]();return[d[0],document.getElementById('toast').innerText,game.rooms.shown]})()");check('alone: the door stays closed',a and a[0]=='Enter' and 'Girls only' in a[1] and a[2]<0,a)
            check('alone: no page errors',not g.errs,g.errs)
    L=[json.loads(l) for f in pathlib.Path(DATA,'logs').glob('*.jsonl') for l in f.read_text(encoding='utf-8').splitlines()]
    if 'online' in PARTS:check('the server log says who did it',any(l['event']=='out' and l.get('by')=='guard' for l in L) and not any(l['event']=='error' for l in L))
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-700:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
