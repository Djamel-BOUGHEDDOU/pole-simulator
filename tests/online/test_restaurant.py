"""Eating at a restaurant: enter, order, sit outside, wait for the waiter. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_restaurant.py [online|alone] [folder for screenshots]
Without a word both parts run. They do not depend on each other and use their own port, so they can run at the same time.
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];A=sys.argv[1:];PARTS=[A.pop(0)] if A and A[0] in('online','alone') else ['online','alone'];OUT=(A or [None])[0]
PORT={'online':2631,'alone':2632}[PARTS[0]];URL=f'http://localhost:{PORT}/?q=low';DATA=tempfile.mkdtemp(prefix='pole-eat-');bad=[]
sys.stdout.reconfigure(encoding='utf-8')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
# everybody starts in front of the door of Lookmah
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'TEST_SPAWN':'-106.2,70','DATA_DIR':DATA},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
def page(b):
    g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.errs=[];g.set_default_timeout(30000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]));g.on('console',lambda m:m.type=='error' and 'fonts' not in m.text and 'ERR_FAILED' not in m.text and g.errs.append(m.text[:300]))
    g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def join(b,name):
    g=page(b);g.click('#online');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
def until(g,js,s=8):
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate(js)
        if v:return v
        g.wait_for_timeout(50)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
button=lambda t:f"!document.querySelector('#ba').hidden&&document.querySelector('#ba').innerText=='{t}'"
state=lambda s:f"game.eatery.state&&game.eatery.state.state=='{s}'"
ROOM="game.rooms.shown>=0&&game.HOUSES[game.rooms.shown].key=='lookmah'"
def walk(g,x,z,s=12,near=.7):
    """Walks there with the stick, as a player does."""
    t=time.time()
    while time.time()-t<s:
        if g.evaluate(f"()=>{{const m=game.me,dx={x}-m.x,dz={z}-m.z,d=Math.hypot(dx,dz);if(d<{near}){{game.joy(0,0);return 1}}game.setYaw(Math.atan2(-dx,-dz));game.joy(0,-(d<3?.4:.8));return 0}}"):return True
        g.wait_for_timeout(40)
    g.evaluate('game.joy(0,0)');return False
def centre(g):return g.evaluate("(()=>{const i=game.HOUSES.findIndex(d=>d.key=='lookmah');return[i*200,1000]})()")
def door(g):return g.evaluate("(()=>{const d=game.HOUSES.find(d=>d.key=='lookmah');return[d.x,d.z]})()")
def order(g,dish,name=None):
    x,z=centre(g);check(f'walks to the counter',walk(g,x,z-1));check('the button takes the order',bool(until(g,button('Order'))));g.wait_for_timeout(500)
    if name:shot(g,name+'-counter')
    g.click('#ba');t=g.inner_text('#panel');check('the menu has every dish and price',all(w in t for w in('Millefeuille, 50 DA','Cake, 600 DA','Jus, 80 DA')),t.replace('\n',' | '))
    if name:shot(g,name+'-menu')
    g.click(f'#opts button:has-text("{dish}")')
def leave(g):
    x,z=centre(g);walk(g,x,z+5.4);until(g,button('Go out'));g.click('#ba');check('and out again',bool(until(g,'game.rooms.shown<0')));g.wait_for_timeout(500)
# the outside of chair n of the restaurant: where somebody stands to sit on it
def behind(g,n):return g.evaluate(f"(()=>{{const of=game.eatery.list.findIndex(r=>r.key=='lookmah'),c=game.SEATS.filter(c=>c.of==of)[{n}];return[c.x-Math.sin(c.ry)*1.15,c.z-Math.cos(c.ry)*1.15]}})()")
def online(new):
    a=join(new(),'Ali');b=join(new(),'Omar');shot(a,'1-arrive')
    walk(a,*door(a));check('the door can be opened',bool(until(a,button('Enter'))));a.click('#ba');check('inside',bool(until(a,ROOM)));a.wait_for_timeout(700)
    b.evaluate("()=>{const r=game.net.room;r.send('q',0);r.send('q','cake');r.send('q',-1);r.send('q',{})}");b.wait_for_timeout(400);check('nobody orders from outside',not b.evaluate('game.eatery.state'))
    order(a,'Millefeuille','2');check('ordered',bool(until(a,state('unseated'))));a.evaluate("()=>game.net.room.send('q',1)");a.wait_for_timeout(300);check('one order at a time',a.evaluate('game.eatery.state.dish')==0)
    leave(a);check('the goal says what to do','round table' in a.inner_text('#goal'),a.inner_text('#goal').replace('\n',' | '))
    check('walks to a chair',walk(a,*behind(a,1),near=.6));check('can sit, also next to the door',bool(until(a,button('Sit'))));a.click('#ba');check('sits, and it is being prepared',bool(until(a,state('cooking'))));t=time.time();a.wait_for_timeout(600);shot(a,'3-waiting')
    check('the waiter comes',bool(until(a,state('coming'),14)));check('Omar sees the tray',bool(until(b,"game.people.some(p=>p.act==26&&p.food&&p.food.visible)")))
    a.wait_for_timeout(500);shot(a,'4-waiter');check('served',bool(until(a,state('eating'),10)),f'{time.time()-t:.0f} s')
    check('both see the plate and Ali eating',bool(until(a,'game.eatery.shown==1&&game.me.dining')) and bool(until(b,"game.eatery.shown==1&&game.people.some(p=>p.name=='Ali'&&p.act==25)")));a.wait_for_timeout(500);shot(a,'5-eating')
    b.evaluate("()=>{const p=game.people.find(p=>p.name=='Ali');game.setYaw(Math.atan2(game.me.x-p.x,game.me.z-p.z),.3)}");b.wait_for_timeout(500);shot(b,'6-seen-by-omar')
    check('finished, the table is empty',bool(until(a,'!game.eatery.state&&!game.eatery.shown',12)) and bool(until(b,'!game.eatery.shown')))
    a.click('#ba');check('stands up',bool(until(a,'!game.me.sit')));check('no page errors',not a.errs and not b.errs,a.errs+b.errs)
def alone(new):
    g=page(new());g.click('#play');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.click('#whogo');g.wait_for_timeout(500)
    for _ in range(12):
        if g.evaluate("game.mode=='play'"):break
        g.keyboard.press('e');g.wait_for_timeout(150)
    x,z=door(g);g.evaluate(f"()=>{{game.me.x={x};game.me.z={z};game.hp=40;game.S.cash=100}}");until(g,button('Enter'));g.click('#ba');check('alone: inside',bool(until(g,ROOM)));g.wait_for_timeout(800)
    order(g,'Cake');check('alone: 100 DA do not buy a cake',g.evaluate('game.S.cash')==100 and not g.evaluate('game.eatery.state'))
    order(g,'Jus');check('alone: it costs 80 DA',g.evaluate('game.S.cash')==20 and bool(until(g,state('unseated'))))
    leave(g);check('alone: walks to a chair',walk(g,*behind(g,4),near=.6));until(g,button('Sit'));g.click('#ba');check('alone: being prepared',bool(until(g,state('cooking'))))
    hp=g.evaluate('game.hp');check('alone: served, and it gives energy',bool(until(g,state('eating'),30)) and g.evaluate('game.hp')==hp+25,[hp,g.evaluate('game.hp')]);g.wait_for_timeout(400);shot(g,'7-alone-eating')
    check('alone: finished',bool(until(g,'!game.eatery.state&&!game.eatery.shown',20)))
    g.click('#ba');g.wait_for_timeout(300);g.evaluate("()=>{game.me.x=-84;game.me.z=78;game.setYaw(1.2,.3)}");g.wait_for_timeout(900);shot(g,'10-from-afar')
    for n,a in(('8-front','-88,76,6,-109,69,2'),('9-side','-98,50,9,-106,71,1')):
        if OUT:g.evaluate(f'()=>game.closeup({a})');g.wait_for_timeout(200);shot(g,n)
    check('alone: no page errors',not g.errs,g.errs)
try:
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        for part in PARTS:{'online':online,'alone':alone}[part](new)
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-700:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
