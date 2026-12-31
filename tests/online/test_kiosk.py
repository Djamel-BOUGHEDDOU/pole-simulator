"""Buying food from Senkouchi, two players and alone. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_kiosk.py [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=2613;URL=f'http://localhost:{PORT}/?q=low';OUT=(sys.argv[1:] or [None])[0];DATA=tempfile.mkdtemp(prefix='pole-kiosk-');bad=[]
sys.stdout.reconfigure(encoding='utf-8') # Windows: the food is an emoji
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
# two players start beside each other in front of the kiosk, never at the same places: one walks to the counter, the other away from it
start=lambda **more:subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'TEST_SPAWN':'-47.4,-87.5','DATA_DIR':DATA,**more},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
srv=start()
def ready():
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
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
SHOP="!document.querySelector('#ba').hidden&&document.querySelector('#ba').innerText=='Shop'"
SELLER="game.people.filter(p=>p.name=='Senkouchi').length"
LOOK="()=>{const s=game.people.find(p=>p.name=='Senkouchi');game.setYaw(Math.atan2(game.me.x-s.x,game.me.z-s.z)+%s,.28)}"
FAR='Math.hypot(game.me.x+53.4,game.me.z+87.1)'
def walk(g,done,way): # way: -1 to the kiosk, 1 away from it
    g.evaluate("w=>{game.setYaw(Math.atan2(game.me.x+53.4,game.me.z+87.1),.28);game.joy(0,w)}",way);until(g,FAR+done,6);g.evaluate('game.joy(0,0)');g.wait_for_timeout(300)
def pair():
    A=join(new(),'Ali');B=join(new(),'Omar');walk(B,'>7',1);walk(A,'<3.4',-1);return A,B
pick=lambda g,t:g.click(f'#opts button:has-text("{t}")')
try:
    ready()
    with sync_playwright() as p:
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        A,B=pair()
        check('Senkouchi is there for both, once',A.evaluate(SELLER)==1 and B.evaluate(SELLER)==1)
        check('the button opens the shop',bool(until(A,SHOP)));check('not from far',not B.evaluate(SHOP))
        A.evaluate(LOOK%'.35');A.wait_for_timeout(900);shot(A,'1-counter');A.click('#ba');t=A.inner_text('#panel');check('he sells garantita and pizza carré','Senkouchi' in t and 'Garantita' in t and 'Pizza carré' in t,t.replace('\n',' | '));shot(A,'2-menu')
        pick(A,'Garantita');check('Ali eats a garantita',bool(until(A,'game.me.act==22')));check('Omar sees it',bool(until(B,"game.people.some(p=>p.name=='Ali'&&p.act==22&&p.food&&p.food.visible)")));check('back in the game',A.evaluate('game.mode')=='online')
        A.evaluate(LOOK%'1.9');A.wait_for_timeout(500);shot(A,'3-eating')
        A.click('#ba');pick(A,'Pizza');A.evaluate("()=>{for(let i=0;i<20;i++)game.net.room.send('k','pizza-carre')}");A.wait_for_timeout(500);check('one at a time, not even with a modified client',A.evaluate('game.me.act')!=23)
        B.evaluate("()=>{const r=game.net.room;r.send('k','garantita');r.send('k','gold');r.send('k',{});r.send('k',null)}");B.wait_for_timeout(500);check('nobody buys from far away, or what is not sold',not B.evaluate('game.me.eat'))
        check('the snack gets finished in time, on a slow phone too',bool(until(A,'!game.me.act&&!game.me.full',9)));A.click('#ba');pick(A,'Pizza');check('then a pizza carré',bool(until(A,'game.me.act==23')));A.wait_for_timeout(300);shot(A,'4-pizza')
        check('no page errors',not A.errs and not B.errs,A.errs+B.errs);A.context.browser.close();B.context.browser.close()
        g=page(new());g.click('#play');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.click('#whogo');g.wait_for_timeout(500)
        for _ in range(12):
            if g.evaluate("game.mode=='play'"):break
            g.keyboard.press('e');g.wait_for_timeout(150)
        g.evaluate("()=>{game.me.x=-50.6;game.me.z=-87.5;game.hp=40;game.S.cash=100}");check('alone: the shop is open',bool(until(g,SHOP)) and g.evaluate(SELLER)==1)
        g.click('#ba');shot(g,'5-alone-menu');check('alone: eggs and crackers are still sold','eggs' in g.inner_text('#opts') and 'crackers' in g.inner_text('#opts'));pick(g,'Garantita')
        check('alone: costs money, gives energy',g.evaluate('[game.S.cash,game.hp]')==[70,85] and bool(until(g,'game.me.act==22')),g.evaluate('[game.S.cash,game.hp]'))
        until(g,'!game.me.full',10);g.evaluate('game.S.cash=5');g.click('#ba');pick(g,'Pizza');check('alone: no money, no pizza',g.evaluate('game.S.cash')==5 and not g.evaluate('game.me.eat'))
        ASLEEP="(s=>!!s.asleep)(game.people.find(p=>p.name=='Senkouchi'))"
        g.evaluate('game.S.t=1258');check('alone: still open just before 21:00',bool(until(g,SHOP)) and not g.evaluate(ASLEEP))
        check('alone: at 21:00 he closes and goes to sleep',bool(until(g,ASLEEP,8)));check('alone: no shop at night',bool(until(g,'!('+SHOP+')')))
        g.evaluate("()=>{game.me.x=-46.5;game.me.z=-86}");g.evaluate(LOOK%'0');g.wait_for_timeout(2500);shot(g,'6-alone-night')
        g.evaluate('game.S.t=430');check('alone: open again in the morning',bool(until(g,'!('+ASLEEP+')')));g.evaluate("()=>{game.me.x=-50.6;game.me.z=-87.5}");check('alone: the shop is back',bool(until(g,SHOP)))
        check('alone: no page errors',not g.errs,g.errs);g.context.browser.close()
        srv.kill();out=srv.communicate()[0];check('no server errors by day','rror' not in out,out[-700:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
        srv=start(TEST_CLOCK='1320');ready();A,B=pair()
        check('online at night: one player stands at the counter',A.evaluate(FAR)<4)
        check('online at night: he sleeps',bool(until(A,ASLEEP)));check('online at night: no shop',not A.evaluate(SHOP));A.evaluate("game.net.room.send('k','garantita')");A.wait_for_timeout(700)
        check('online at night: a modified client gets no food',not A.evaluate('game.me.eat||game.me.act'));A.evaluate(LOOK%'.35');A.wait_for_timeout(900);shot(A,'7-online-night');check('online at night: no page errors',not A.errs and not B.errs,A.errs+B.errs);A.context.browser.close();B.context.browser.close()
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-700:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
