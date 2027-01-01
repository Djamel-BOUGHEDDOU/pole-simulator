"""Organised fights in the arena: the call to everybody, 1 vs 1 over two rounds, somebody who watches, giving up, everyone against everyone. Three players. Needs a build. Exit code 0 = everything works.

    python tests/online/test_bout.py [folder for screenshots]
GPU=1 uses the real graphics chip, which is faster.
"""
import os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2692;URL=f'http://localhost:{PORT}/';bad=[];DATA=tempfile.mkdtemp(prefix='pole-')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
def until(g,js,s=10):
    try:g.wait_for_function(js,timeout=s*1000);return True
    except Exception:return False
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'TEST_SPAWN':'3,-171','TEST_CLOCK':'600','TEST_CALL':'1'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A0=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'];errs=[];B=[]
        def shot(g,n):
            if OUT:os.makedirs(OUT,exist_ok=True);g.wait_for_timeout(250);g.screenshot(path=f'{OUT}/{n}.png')
        def join(n,q='low'):
            b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A0]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A0]);B.append(b)
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL+'?q='+q);g.wait_for_selector('#play:not([disabled])');g.click('#online');g.click('[data-v=ai]');g.fill('#nick',n);g.click('#whogo');g.wait_for_function('game.voiceUi');return g
        at=lambda g:g.evaluate('[game.me.x,game.me.z]')
        def walk(g,x,z,near=1,s=12):
            """Steers like a thumb on the stick until the player stands there."""
            t=time.time()
            while time.time()-t<s:
                d=g.evaluate("([x,z])=>{const d=Math.hypot(x-game.me.x,z-game.me.z);if(d>%s){game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,d>3?-1:-.45)}else game.joy(0,0);return d}"%near,[x,z])
                if d<=near:g.wait_for_timeout(250);return True
                g.wait_for_timeout(60)
            g.evaluate('game.joy(0,0)');return False
        V='game.boutUi.view';phase=lambda g,x,s=12:until(g,f"{V}&&{V}.phase=='{x}'",s)
        ali=join('Ali','high' if OUT else 'low');sara=join('Sara');omar=join('Omar');until(ali,'game.net.info.others.length>1')
        check('Omar goes away',walk(omar,-40,-174,2,25));check('at the ring: organise',until(ali,"!document.querySelector('#boutopen').hidden",4))
        ali.click('#boutopen');shot(ali,'menu');check('four ways to fight',ali.locator('#boutmenu .modes button').count()==4);ali.click('[data-mode=duel]')
        check('it waits for one more',phase(ali,'open',4) and '1 more' in ali.inner_text('#boutbar'),ali.inner_text('#boutbar'));shot(ali,'waiting')
        check('everybody far away is called',until(omar,"!document.querySelector('#duel').hidden",4) and 'starting in the arena' in omar.inner_text('#duel'),omar.inner_text('#duel'));shot(omar,'call');check('not who stands at the ring',sara.is_hidden('#duel'))
        omar.click('#duel button');walk(omar,3,-172,1.5,25)
        check('the other one can join',until(sara,"document.querySelector('#boutopen').innerText.includes('Join')",4));sara.click('#boutopen')
        check('full: it starts by itself',phase(ali,'count',4) and phase(sara,'count',4));p0=at(ali);ali.evaluate('game.joy(0,-1)');ali.wait_for_timeout(700);q0=at(ali);check('nobody moves before the start',abs(p0[0]-q0[0])+abs(p0[1]-q0[1])<1.2,(p0,q0));ali.evaluate('game.joy(0,0)');shot(ali,'count')
        d=abs(at(ali)[0]-at(sara)[0]);check('face to face, 8 apart',6.5<d<9,(at(ali),at(sara)));check('the watcher sees it',phase(omar,'fight',6) and omar.evaluate(f'{V}.you')==-1);check('and the button to join is gone',omar.is_hidden('#boutopen'))
        def chase(a,b,rounds=40,stop="false"):
            for i in range(rounds):
                if a.evaluate(stop):return True
                a.evaluate("([x,z])=>{const d=Math.hypot(x-game.me.x,z-game.me.z);if(d>2.4){game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,-.6)}else game.joy(0,0)}",at(b));a.click('#bw');a.wait_for_timeout(430)
                if i==2:shot(a,'fight')
            return bool(a.evaluate(stop))
        # a watcher walks at the ring and hits
        walk(omar,4,-169,.8,4);omar.evaluate('game.net.measure()');walk(omar,4,-158,1,3);e=omar.evaluate('game.net.info.biggestError');check('the edge does not shake',e<.5,e);r=at(omar);check('who watches stays outside',((r[0]-4)**2+(r[1]+158.5)**2)**.5>9.1,r)
        omar.evaluate("for(let m=0;m<9;m++)game.net.room.send('f',m)");omar.wait_for_timeout(700);check('and hits nobody',not ali.evaluate('game.net.hurt') and not sara.evaluate('game.net.hurt'))
        check('first round',chase(ali,sara,50,f"{V}.phase!='fight'") and ali.evaluate(f'{V}.wins[{V}.rows[{V}.you].side]')==1,ali.evaluate(V));shot(ali,'round');check('no ambulance',not sara.evaluate('game.vans.vans.some(v=>v.g.visible)'))
        check('second round: both on their feet',phase(sara,'fight',12) and not sara.evaluate('game.net.hurt'),sara.evaluate('game.net.hurt'))
        check('second round',chase(ali,sara,50,f"{V}.phase!='fight'"));check('Ali won',phase(ali,'over',3) and 'You won' in ali.inner_text('#boutmenu'),ali.inner_text('#boutmenu'));shot(ali,'won');check('Sara lost',until(sara,"document.querySelector('#boutmenu').innerText.includes('You lost')",3));check('on her feet again',until(sara,'!(game.net.hurt&&game.net.hurt[1])',3));shot(omar,'watched')
        for g in(ali,sara,omar):g.evaluate("document.querySelector('#boutmenu').hidden=true")
        check('the ring is free again',until(omar,f"!{V}||{V}.phase=='over'",3))
        # everyone against everyone, and giving up
        for g in(ali,sara,omar):walk(g,{ali:2,sara:4,omar:6}[g],-165,1.2,10)
        ali.wait_for_timeout(300);check('again',until(ali,"!document.querySelector('#boutopen').hidden",4));ali.click('#boutopen');ali.click('[data-mode=all]');phase(sara,'open',4);check('not alone',ali.is_disabled('#boutbar .row button'));sara.click('#boutopen');phase(omar,'open',4);omar.click('#boutopen')
        check('three are enough',until(ali,"!document.querySelector('#boutbar .row button').disabled",4));ali.click('#boutbar .row button');check('it starts',phase(ali,'count',4));check('and runs',phase(omar,'fight',8));shot(ali,'all')
        for g in(sara,omar):g.click('#boutquit');g.click('#boutquit');g.wait_for_timeout(300)
        check('the last one wins',phase(ali,'over',4) and 'You won' in ali.inner_text('#boutmenu'),ali.evaluate(V))
        ali.evaluate("document.querySelector('#boutmenu').hidden=true");ali.wait_for_timeout(400);ali.click('#boutboard');ok=until(ali,"document.querySelector('#boutmenu .you')",4);w=ali.inner_text('#boutmenu');check('the board of the week: Ali first, with both fights',ok and w.index('Ali')<w.index('Sara') and '2 wins' in w and 'Number 1' in w,w);shot(ali,'board')
        ali.evaluate("document.querySelector('#boutmenu').hidden=true");shot(ali,'gate')
        if OUT:
            import base64;u=ali.evaluate("(()=>{game.shot(8,-175,2.4,8.5,-167.9,3.2);return document.querySelector('#view').toDataURL('image/png')})()");open(f'{OUT}/sign.png','wb').write(base64.b64decode(u.split(',')[1]))
        logs=''.join(f.read_text(encoding='utf-8') for f in pathlib.Path(DATA,'logs').glob('*'));check('the log knows the fights',logs.count('"bout"')==2,logs.count('"bout"'))
        check('no page errors',not errs,errs);[b.close() for b in B]
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:]);shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
