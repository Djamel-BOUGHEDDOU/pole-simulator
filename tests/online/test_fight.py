"""Two players fight, one is knocked out, the ambulance comes. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_fight.py [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import json,os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=2589;URL=f'http://localhost:{PORT}/?q='+os.environ.get('LEVEL','low');OUT=sys.argv[1] if len(sys.argv)>1 else None;bad=[]
DATA=tempfile.mkdtemp(prefix='pole-fight-')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'FIGHTS':'everywhere','TEST_RESCUE':'1','TEST_SPAWN':'-20,-24','DATA_DIR':DATA},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
def join(b,name,girl,school):
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);g=c.new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]))
    g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');g.click('#online')
    g.click(f'[data-k=g][data-v={"mf"[girl]}]');g.click(f'[data-v={school}]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function("game.net&&game.net.info.others.length");return g
HURT='game.net.hurt';VANS="game.vans.vans.map(v=>({x:v.x,z:v.z,act:v.act,seen:v.g.visible,sound:!!v.sound}))"
MEDICS="game.net.info.others.filter(o=>o.kind=='medic').length"
def shot(g,n,at=None):
    if not OUT:return
    if at:g.evaluate("([x,z])=>game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.32)",at);g.wait_for_timeout(500)
    g.screenshot(path=f'{OUT}/{n}.png')
def until(g,js,s):
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate(js)
        if v:return v
        g.wait_for_timeout(60)
try:
    if OUT:os.makedirs(OUT,exist_ok=True)
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        # every phone gets its own browser, and a covered window must keep drawing
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        A=join(new(),'Ali',0,'ai');B=join(new(),'Omar',0,'math');A.wait_for_timeout(600)
        check('kick and punch buttons show online','Kick' in A.inner_text('#bp') and 'Punch' in A.inner_text('#bw'))
        A.evaluate("()=>{const r=game.net.room;r.send('f',5);r.send('f','x');r.send('f',null)}")
        A.click('#bp');A.wait_for_timeout(800);check('protected just after joining',not B.evaluate(HURT))
        A.wait_for_timeout(5000);t=time.time()
        A.click('#bp');h=until(B,HURT,2);check('a kick lands on the other phone',bool(h) and h[0]==5 and h[1]==0,h)
        A.wait_for_timeout(700)
        # a modified client joins again with its own ticket to be protected as on the first second
        n=h[0] if h else 0;r=B.evaluate("async()=>{const o=game.net.room,j=game.net.info.id;o.onMessageHandlers.emit('u');for(let i=0;i<60&&game.net.room==o;i++)await new Promise(r=>setTimeout(r,50));return game.net.room!=o}");B.wait_for_timeout(200)
        A.click('#bp');A.wait_for_timeout(700);h=B.evaluate(HURT);check('joining again protects nobody',r and h and h[0]<n,(r,n,h));A.wait_for_timeout(300)
        # a modified client asks 40 times at once: the server keeps its own rhythm
        n=h[0] if h else 0;A.evaluate("()=>{for(let i=0;i<40;i++)game.net.room.send('f',0)}");A.wait_for_timeout(600);h=B.evaluate(HURT);check('flooding kicks does not help',h and h[0]>=n-1,h)
        A.wait_for_timeout(700);A.evaluate("([x,z])=>game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3)",B.evaluate('[game.me.x,game.me.z]'));n=h[0] if h else 0;A.dispatch_event('#bw','pointerdown');A.wait_for_timeout(600);A.dispatch_event('#bw','pointerup');A.wait_for_timeout(900);h=B.evaluate(HURT);check('the punch button held down hits twice as hard',h and h[0]==n-2,(n,h))
        for _ in range(14):
            h=B.evaluate(HURT)
            if h and h[1]:break
            A.evaluate("([x,z])=>{const d=Math.hypot(x-game.me.x,z-game.me.z);if(d>2.4){game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,-.5)}else game.joy(0,0)}",B.evaluate('[game.me.x,game.me.z]'));A.click('#bw');A.wait_for_timeout(850)
        A.evaluate('game.joy(0,0)');h=B.evaluate(HURT);A.wait_for_timeout(300);shot(A,'1-kick');check('knocked out after enough kicks',h and h[1]==1,f'{h} {time.time()-t:.1f} s')
        check('no buttons on the ground',not B.is_visible('#bp') and not B.is_visible('#bw') and not B.is_visible('#bj'))
        B.wait_for_timeout(500);b0=B.evaluate('[game.net.info.x,game.net.info.z]');B.evaluate('game.joy(0,-1)');B.wait_for_timeout(700);b1=B.evaluate('[game.net.info.x,game.net.info.z]');B.evaluate('game.joy(0,0)')
        check('who is knocked out cannot walk',abs(b0[0]-b1[0])+abs(b0[1]-b1[1])<.3,(b0,b1))
        check('the other phone sees them on the ground',A.evaluate("game.people.some(p=>p.name=='Omar'&&p.act==11)"));shot(A,'2-out',b1)
        for g,who in((A,"game.people.find(p=>p.name=='Omar')"),(B,'game.me')):
            y=g.evaluate("()=>{const c="+who+";return[c.head,c.tor,...c.J].map(b=>+(b.getWorldPosition(b.position.clone()).y-c.y).toFixed(2))}");check('lies on the ground, not under it',min(y)>-.05 and max(y)<1.3,y)
        v=until(A,f'(()=>{{const v={VANS};return v.length&&v[0].x?v:0}})()',4);far=v and ((v[0]['x']-b1[0])**2+(v[0]['z']-b1[1])**2)**.5
        check('one ambulance comes, from far, with its siren',v and len(v)==1 and far>55 and v[0]['act']&1 and v[0]['sound'],(v,far and round(far)));print('    on the screen:',B.inner_text('#goal').replace('\n',' | '))
        v=until(A,f'(()=>{{const v={VANS}[0];return v&&v.seen&&Math.hypot(v.x-game.me.x,v.z-game.me.z)<26?v:0}})()',30);check('it gets close by road',bool(v),v);v and shot(A,'3-coming',[v['x'],v['z']])
        m=until(A,MEDICS,25);check('two medics get out',m in(1,2),m);A.wait_for_timeout(700);v=A.evaluate(VANS);shot(A,'4-parked',[v[0]['x'],v[0]['z']])
        k=until(A,"game.people.some(p=>p.act==13)",25);check('they treat the person',bool(k));A.wait_for_timeout(900);shot(A,'5-care',b1)
        u=until(B,f'!{HURT}',12);check('back on their feet with full health',bool(u),f'{time.time()-t:.0f} s after the first kick');A.wait_for_timeout(250);v=A.evaluate(VANS)
        check('the siren stops',v and not v[0]['act']&1 and not v[0]['sound'],v);shot(A,'6-up',b1)
        A.click('#bp');A.wait_for_timeout(700);check('protected after the ambulance',not B.evaluate(HURT))
        x0=B.evaluate('[game.net.info.x,game.net.info.z]');B.evaluate('game.joy(0,-1)');B.wait_for_timeout(600);B.evaluate('game.joy(0,0)');x1=B.evaluate('[game.net.info.x,game.net.info.z]');check('walks again',abs(x0[0]-x1[0])+abs(x0[1]-x1[1])>1)
        e=until(A,f'!{VANS}.length',45);check('the ambulance drives away and is gone',bool(e) and not A.evaluate(MEDICS))
        check('no page errors',not A.errs and not B.errs,A.errs+B.errs)
    L=[json.loads(l) for f in pathlib.Path(DATA,'logs').glob('*.jsonl') for l in f.read_text(encoding='utf-8').splitlines()];E=[l['event'] for l in L]
    check('the server log has it',all(k in E for k in('join','out','up')) and 'error' not in E,sorted(set(E)))
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-900:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
