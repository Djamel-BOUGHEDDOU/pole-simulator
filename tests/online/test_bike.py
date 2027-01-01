"""The campus bikes with two players. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_bike.py [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import math,os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=2611;URL=f'http://localhost:{PORT}/?q=low';OUT=(sys.argv[1:] or [None])[0];DATA=tempfile.mkdtemp(prefix='pole-bike-');bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
# the bike of ENSIA is at -13.5, 7.6. The first player starts 3.2 to the west of this place, the second on it: one on each side of the bike
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'FIGHTS':'everywhere','TEST_SPAWN':'-11.9,6.6','DATA_DIR':DATA},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
def join(b,name):
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);g=c.new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]))
    g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');g.click('#online')
    g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
def until(g,js,s=5):
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate(js)
        if v:return v
        g.wait_for_timeout(50)
info=lambda g:g.evaluate('game.net.info')
far=lambda a,b:math.hypot(a['x']-b['x'],a['z']-b['z'])
BIKES="game.USE.filter(u=>u.t=='bike').map(u=>({x:u.g.position.x,y:u.g.position.y,z:u.g.position.z,seen:u.g.visible}))"
ALI="(()=>{const p=game.people.find(p=>p.name=='Ali');return{x:p.x,z:p.z,act:p.act}})()"
try:
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        A=join(new(),'Ali');B=join(new(),'Omar');A.wait_for_timeout(800)
        check('the button offers a ride',until(A,"document.querySelector('#ba').innerText=='Ride'") and until(B,"document.querySelector('#ba').innerText=='Ride'"),(A.inner_text('#ba'),B.inner_text('#ba')));shot(A,'1-beside')
        A.click('#ba');check('Ali is on the bike',bool(until(A,"game.me.ride=='bike'")))
        check('no kicks from the saddle, one button to get off',bool(until(A,"document.querySelector('#ba').innerText=='Get off'")) and A.is_hidden('#bp') and A.is_hidden('#bw') and A.is_visible('#bj'))
        check('Omar sees it',bool(until(B,f'{ALI}.act==1')))
        ON="game.USE.filter(u=>u.t=='bike').indexOf(game.me.cycle)"
        B.evaluate("()=>{game.net.room.send('b');game.net.room.send('b',{bike:0,x:0})}");B.wait_for_timeout(600);check('he gets another one, never the one of Ali',B.evaluate("game.me.ride=='bike'") and A.evaluate("game.me.ride=='bike'") and A.evaluate(ON)!=B.evaluate(ON),(A.evaluate(ON),B.evaluate(ON)))
        B.evaluate("game.net.room.send('b')");check('and off again',bool(until(B,'!game.me.ride')))
        x0=info(A);A.evaluate('game.net.room.send("f",0)');A.evaluate('game.joy(.35,-.94)');T=[];V=[]
        for i in range(16):
            A.wait_for_timeout(90);T.append(B.evaluate(ALI));V.append(A.evaluate('game.me.v'))
            if i==9:shot(A,'2-riding')
        b=B.evaluate(f'(()=>{{const a={ALI};return {BIKES}.map(b=>Math.hypot(b.x-a.x,b.z-a.z))}})()');shot(B,'3-seen-by-omar')
        check('faster than on foot',max(V)>13.2,round(max(V),1));check('it moves on the server',far(info(A),x0)>8,round(far(info(A),x0),1))
        check('on the other phone the bike is under its rider',min(b)<.1,round(min(b),2))
        S=[far(T[i+1],T[i]) for i in range(len(T)-1)];check('and rides without jumps',max(S)<6 and sum(s>.05 for s in S)>8,[round(s,1) for s in S])
        A.click('#bj');h=0;y=0
        for _ in range(10):A.wait_for_timeout(40);q=A.evaluate('[game.me.jh,game.me.cycle.g.position.y-game.me.y]');h=max(h,q[0]);y=max(y,q[1])
        check('a hop takes the bike along',h>.5 and y>.5,(round(h,2),round(y,2)))
        A.evaluate('game.joy(0,1)');A.wait_for_timeout(500);A.evaluate('game.joy(0,0)');until(A,'!game.me.v&&!game.me.jh');A.wait_for_timeout(300)
        # the ghost of the phone and the truth of the server may differ while getting on, never while riding
        i=info(A);q=B.evaluate(ALI);check('both phones agree after the ride',far(i,q)<.1,(i['x'],q['x']));check('the phone guessed the ride right',i['biggestError']<3,round(i['biggestError'],2))
        A.click('#ba');check('Ali gets off',bool(until(A,'!game.me.ride')));A.wait_for_timeout(500);a=A.evaluate(BIKES);c=B.evaluate(BIKES);k=min(range(len(a)),key=lambda n:far(a[n],info(A)))
        check('the bike stays beside, for both',far(a[k],info(A))<2.6 and far(a[k],c[k])<.05 and c[k]['seen'],(a[k],c[k]));shot(A,'4-off')
        w=info(A);s=0
        for x,y in((0,-1),(0,1),(1,0)): # the ride may have ended in front of a wall
            if s<=1:A.evaluate(f'game.joy({x},{y})');A.wait_for_timeout(500);A.evaluate('game.joy(0,0)');A.wait_for_timeout(300);s=far(w,info(A))
        check('walks again',s>1,round(s,2))
        # a modified client: many rides asked for at once
        A.evaluate("()=>{for(let i=0;i<40;i++)game.net.room.send('b')}");A.wait_for_timeout(500);check('flooding does not break the room',info(B)['online']==2)
        # Omar kicks while Ali rides: Ali falls off
        def mount():
            for _ in range(60):
                if A.evaluate('!!game.me.ride'):return
                d=A.evaluate(f"(()=>{{const b={BIKES}[{k}];return[b.x,b.z,Math.hypot(b.x-game.me.x,b.z-game.me.z)]}})()")
                if A.evaluate("!document.querySelector('#ba').hidden&&document.querySelector('#ba').innerText=='Ride'"):A.evaluate('game.joy(0,0)');A.evaluate("document.querySelector('#ba').click()");A.wait_for_timeout(700)
                else:A.evaluate("([x,z])=>{game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,-.5)}",d);A.wait_for_timeout(80)
        A.wait_for_timeout(700);mount();v=0;A.wait_for_timeout(400);check('on the bike for the kick',bool(A.evaluate('!!game.me.ride')),A.evaluate('[game.me.ride,document.querySelector("#ba").innerText,game.net.hurt,game.mode]'));t=time.time()
        while A.evaluate('!!game.me.ride') and time.time()-t<25:
            # both towards each other, and Omar kicks as soon as the bike is near
            o=info(B);i=info(A);A.evaluate("([x,z])=>{game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,-1)}",[o['x'],o['z']])
            B.evaluate("([x,z])=>{game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,-1)}",[i['x'],i['z']]);v=A.evaluate('game.me.sp')
            if far(o,i)<7:B.evaluate("game.net.room.send('f',0)")
            B.wait_for_timeout(50)
        A.evaluate('game.joy(0,0)');B.evaluate('game.joy(0,0)');fell=not A.evaluate('!!game.me.ride');check('a kick throws a rider off the bike',fell and bool(A.evaluate('game.net.hurt')),(round(time.time()-t,1),v,A.evaluate('game.net.hurt')));shot(B,'5-fell');B.evaluate("game.joy(0,1)");B.wait_for_timeout(1500);B.evaluate('game.joy(0,0)')
        # somebody who leaves on a bike does not take it along
        if not A.evaluate('!!game.me.ride'):
            for _ in range(40):
                d=A.evaluate(f"(()=>{{const b={BIKES}[{k}];return[b.x,b.z,Math.hypot(b.x-game.me.x,b.z-game.me.z)]}})()")
                if d[2]<2:break
                A.evaluate("([x,z])=>{game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,-.5)}",d);A.wait_for_timeout(80)
            A.evaluate('game.joy(0,0)');A.wait_for_timeout(600);A.click('#ba')
        check('on it again',bool(until(A,"game.me.ride=='bike'")));errs=A.errs;A.evaluate('()=>{const r=game.net.room;r.onLeave.clear();return r.leave()}');A.context.browser.close() # really leaves: whoever is only cut off keeps the bike for 30 s
        check('it is free when its rider leaves',bool(until(B,f"!game.people.some(p=>p.name=='Ali')&&{BIKES}[{k}].seen",8)))
        check('no page errors',not errs and not B.errs,errs+B.errs)
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-700:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
