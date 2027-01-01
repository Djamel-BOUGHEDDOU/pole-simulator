"""The arena: no hit outside the ring, the invitation and the way, a fight and a knock-out inside, a spectator on the stand. Three players. Needs a build. Exit code 0 = everything works.

    python tests/online/test_arena.py [folder for screenshots]
GPU=1 uses the real graphics chip, which is faster.
"""
import json,os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.error,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2691;URL=f'http://localhost:{PORT}/';bad=[];DATA=tempfile.mkdtemp(prefix='pole-')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
def until(g,js,s=10):
    try:g.wait_for_function(js,timeout=s*1000);return True
    except Exception:return False
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'TEST_SPAWN':'3,-171','TEST_CLOCK':'600'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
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
        ali=join('Ali','high' if OUT else 'low');sara=join('Sara');until(ali,'game.net.info.others.length')
        ali.wait_for_timeout(5300) # nobody can be hit just after joining
        gone=lambda g:g.is_hidden('#bp') and g.is_hidden('#bw');check('outside the ring: no punch, no kick, still jump',gone(ali) and ali.is_visible('#bj'));check('the other one is not hit',not sara.evaluate('game.net.hurt'))
        ali.evaluate("for(let m=0;m<9;m++)game.net.room.send('f',m)");ali.wait_for_timeout(900);check('a changed game hits nobody outside either',not sara.evaluate('game.net.hurt'))
        # far away: peace
        check('away from the arena',walk(ali,3,-172,1.2) and walk(ali,-32,-174,1.5,20),at(ali));check('far away: no buttons, no invitation',gone(ali) and ali.is_hidden('#duel'));shot(ali,'outside')
        # in
        walk(ali,3,-172,1.5,20);check('in through the gate',walk(ali,3,-160,1));check('the sign: in the ring',until(ali,"!document.querySelector('#ring').hidden",2));walk(sara,3,-163)
        check('in the ring: punch and kick',until(ali,"!document.querySelector('#bp').hidden&&!document.querySelector('#bw').hidden",2));check('both are in',until(sara,"!document.querySelector('#ring').hidden",2),at(sara));shot(ali,'ring')
        omar=join('Omar');omar.wait_for_timeout(5300)
        for i in range(16):
            ali.evaluate("([x,z])=>{const d=Math.hypot(x-game.me.x,z-game.me.z);if(d>2.4){game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,-.5)}else game.joy(0,0)}",at(sara));ali.click('#bw');ali.wait_for_timeout(850)
            if i==0:check('in the ring a punch lands',bool(sara.evaluate('game.net.hurt')),sara.evaluate('game.net.hurt'));shot(ali,'fight')
            if (sara.evaluate('game.net.hurt') or [0,0])[1]:break
        h=sara.evaluate('game.net.hurt');check('knocked out',bool(h) and h[1]==1 and h[2]<-1,h);t=sara.inner_text('#goal');check('with a count, without an ambulance','Back on your feet' in t and not sara.evaluate('game.vans.vans.some(v=>v.g.visible)'),t);shot(sara,'count')
        check('back on her feet by herself',until(sara,'!game.net.hurt',8))
        # the spectator stays outside: on the stand in the east
        ali.evaluate('game.joy(0,0)');walk(omar,3,-169,.8,6);walk(ali,3,-166.3,.7);ali.evaluate('game.setYaw(0,.3)');ali.click('#bp');ali.wait_for_timeout(700);check('somebody who only watches is never hit',not omar.evaluate('game.net.hurt'))
        # on the map, and as a place to meet
        check('a place to meet',omar.evaluate("game.MEETINGS.some(m=>m.key=='arena')"));ali.click('#map');ali.wait_for_timeout(500);shot(ali,'map');ali.click('#bigx')
        # a laptop: the mouse is locked to the camera, Enter presses what is offered
        l=B[0].new_context(viewport={'width':1366,'height':768}).new_page();l.set_default_timeout(20000);l.on('pageerror',lambda e:errs.append(str(e)[:300]));l.route('**/fonts.*/**',lambda r:r.abort());l.goto(URL+'?q=low');l.wait_for_selector('#play:not([disabled])');l.click('#online');l.click('[data-v=ai]');l.fill('#nick','Lap');l.click('#whogo');l.wait_for_function('game.voiceUi');l.wait_for_timeout(500)
        if not l.evaluate('game.controls.locked'):l.mouse.click(900,300);l.wait_for_timeout(300)
        l.keyboard.press('Enter');check('laptop: Enter opens the menu of the fights, the mouse is free',until(l,"!document.querySelector('#boutmenu').hidden&&!game.controls.locked",3));shot(l,'laptop');l.click('#boutmenu .soft');l.wait_for_timeout(300)
        walk(l,-32,-174,1.5,20);l.keyboard.press('j');l.wait_for_timeout(900);check('laptop: the punch key does nothing out here',l.is_hidden('#duel') and l.evaluate('!game.me.at'),l.evaluate('game.me.at'))
        # the owner opens fights everywhere, while everybody plays, and closes them again
        def rule(on,head='1'):
            q=urllib.request.Request(f'http://localhost:{PORT}/inspector/rules',data=json.dumps({'brawl':on}).encode(),headers={'Content-Type':'application/json',**({'x-inspector':head} if head else {})})
            try:return urllib.request.urlopen(q,timeout=5).status
            except urllib.error.HTTPError as e:return e.code
        check('the switch needs the page of the owner, and a yes or no',rule(True,'')==403 and rule('yes')==400);walk(ali,3,-172,1.2);walk(sara,3,-173.5,1.2);check('before: no buttons outside',gone(ali))
        check('switched on: the buttons come outside the ring',rule(True)==200 and until(ali,"!document.querySelector('#bp').hidden&&!document.querySelector('#bw').hidden",3));shot(ali,'everywhere')
        for _ in range(40):
            x=sara.evaluate('[game.me.x,game.me.z]');d=ali.evaluate("([x,z])=>{game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);return Math.hypot(x-game.me.x,z-game.me.z)}",x);ali.evaluate(f'game.joy(0,{-.5 if d>1.6 else 0})');ali.click('#bw');ali.wait_for_timeout(350)
            h=sara.evaluate('game.net.hurt')
            if h and h[1]:break
        t=time.time();ali.evaluate('game.joy(0,0)');check('knocked out outside the ring',bool(h) and h[1]==1,h)
        check('the card says who, and both K/D',until(sara,"!document.querySelector('#ko').hidden",2) and 'Ali' in sara.inner_text('#ko') and '2 / 0' in sara.inner_text('#ko') and '0 / 2' in sara.inner_text('#ko'),sara.evaluate("document.querySelector('#ko').textContent"));shot(sara,'ko')
        check('back after three seconds, without an ambulance',until(sara,'!game.net.hurt||!game.net.hurt[1]',5) and time.time()-t<5 and not sara.evaluate('game.vans.vans.some(v=>v.act)'),time.time()-t);check('and the card is gone',until(sara,"document.querySelector('#ko').hidden",1.5))
        check('it is kept for the next start',json.loads(pathlib.Path(DATA,'rules.json').read_text())=={'brawl':True})
        walk(ali,3,-173,1.2);r=rule(False);check('switched off: the buttons go',r==200 and until(ali,"document.querySelector('#bp').hidden",4),(r,at(ali),ali.evaluate('[game.net.brawl,game.net.mayFight,game.mode]')))
        logs=''.join(f.read_text(encoding='utf-8') for f in pathlib.Path(DATA,'logs').glob('*'));check('the log knows fights of the ring','"ring":true' in logs)
        check('no page errors',not errs,errs);[b.close() for b in B]
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:]);shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
