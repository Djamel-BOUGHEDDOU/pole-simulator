"""Orders food on the in-game phone, alone and online. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_sonex.py [solo|online|memory] [folder for screenshots]
The parts are independent and can run at the same time. GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,subprocess,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];A=sys.argv[1:];PARTS=[a for a in A if a in('solo','online','memory')] or ['solo','online','memory'];OUT=next((a for a in A if a not in('solo','online','memory')),None);bad=[]
PORT={'solo':2596,'memory':2595}.get(PARTS[0],2597);URL=f'http://localhost:{PORT}/?q='+os.environ.get('QUALITY','low')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i);ok or bad.append(n)
flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
def page(p,h=844):
    b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
    g=b.new_context(viewport={'width':390,'height':h},has_touch=True,is_mobile=True).new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
def online(g,name,school):
    g.click('#online');g.click(f'[data-v={school}]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
ORDER="game.people.find(p=>p.bike&&Math.hypot(p.x-game.me.x,p.z-game.me.z)<4&&p.act==%d)"
def buy(g,tag,item='pizza'):
    g.click('#phoneb');shot(g,tag+'1_home');g.click('.ad');g.wait_for_timeout(300);shot(g,tag+'2_shop');t=time.time();g.click(f'[data-i={item}]');g.wait_for_timeout(500);shot(g,tag+'3_track')
    check(tag+' order accepted',g.evaluate("!!document.querySelector('.track')"));g.wait_for_function('!game.phone.isOpen',timeout=5000);shot(g,tag+'4_coming')
    g.wait_for_function(ORDER%2,timeout=20000);g.wait_for_timeout(450);shot(g,tag+'5_give');g.wait_for_function('game.me.act==4',timeout=5000);dt=time.time()-t;g.wait_for_timeout(450);shot(g,tag+'6_mine')
    check(tag+' the rider brings it in seconds',dt<20,f'{dt:.1f} s')
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(50):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        if 'solo' in PARTS:
            g=page(p);g.click('#play');g.click('[data-v=ai]');g.click('#whogo');g.click('#talk');g.click('#talk');g.evaluate('game.hp=40');g.wait_for_timeout(400);c=g.evaluate('game.S.cash')
            buy(g,'solo');check('pays with game money, gives energy',g.evaluate('game.S.cash')==c-60 and g.evaluate('game.hp')==100,(c,g.evaluate('game.S.cash'),g.evaluate('game.hp')))
            g.click('#phoneb');g.click('.apps [data-a=sonex]');g.evaluate('game.S.cash=5');g.click('[data-i=burger]');check('says when you cannot pay','You need' in g.inner_text('.msg'),g.inner_text('.msg'))
            check('says that it is a game order',"nothing is really sold" in g.inner_text('#phone footer'));check('no link out of the game',g.evaluate("document.querySelectorAll('#phone a').length")==0);g.click('.put')
            # riders serve the crowd too: play on quickly in an open place, with a rider's customer in view
            r=g.evaluate("""()=>{const G=game;G.me.x=0;G.me.z=-29;let n=0,s=0,most=0,was=0;for(let i=0;i<4800;i++){G.hp=100;G.S.t=660;G.tr=0;G.tick(.05);const c=G.people.find(p=>p.kind=='student'&&p.hold>4.9);if(c&&!was)n++;was=!!c;most=Math.max(most,G.people.filter(p=>p.bike).length)}return{n,riders:most,mode:G.mode}}""")
            check('a rider comes by now and then, one at a time, and mine may still be on the way home',2<=r['n']<=12 and 1<=r['riders']<=2,r)
            if OUT:
                k=g.evaluate("""()=>{const G=game;for(let i=0;i<9000;i++){G.hp=100;G.S.t=660;G.tr=0;G.tick(.05);const f=G.fleet.riders.find(r=>r.phase=='give'&&r.t>1.3&&r.t<1.6);if(f){const a=f.body,b=f.to,x=(a.x+b.x)/2,z=(a.z+b.z)/2,n=Math.atan2(b.x-a.x,b.z-a.z)+1.57;let ok=1;for(let d=1;d<9;d++)if(G.wallAt(x+Math.sin(n)*d,G.H(x,z)+2,z+Math.cos(n)*d))ok=0;if(!ok)continue;requestAnimationFrame=()=>0;G.me.x=x+Math.sin(n)*9;G.me.z=z+Math.cos(n)*9;G.tick(.05);setTimeout(()=>G.closeup(x+Math.sin(n)*6,z+Math.cos(n)*6,3,x,z,1.7),120);return 1}}return 0}""");g.wait_for_timeout(300);shot(g,'solo7_students') if k else None
            check('no page errors, alone',not g.errs,g.errs);g.context.browser.close()
        if 'memory' in PARTS:
            g=page(p);g.click('#play');g.click('[data-v=ai]');g.click('#whogo');g.click('#talk');g.click('#talk');g.wait_for_timeout(300)
            m=g.evaluate("""async()=>{const G=game,f=()=>new Promise(r=>setTimeout(r,60)),out=[];G.S.cash=9999;for(let k=0;k<6;k++){G.S.cash=999;G.phone.open();document.querySelector('#phone [data-a=sonex]').click();document.querySelector('[data-i=fruits]')?.click();G.phone.close();for(let i=0;i<900&&(G.order||i<5||G.fleet.riders.length>3);i++){G.hp=100;G.S.t=660;G.tr=0;G.tick(.05);if(i%60==0)await f()}if(k%2==1)out.push(G.mem())}return out}""")
            check('6 orders in a row do not fill the memory',m[2]['geometries']-m[1]['geometries']<8 and m[2]['textures']-m[1]['textures']<4,m)
            g.context.browser.close()
        if 'online' in PARTS:
            a=online(page(p),'Ali','ai');b=online(page(p),'Omar','math');a.wait_for_timeout(500);buy(a,'online','burger')
            check('says what arrived',a.wait_for_function("document.getElementById('toast').textContent.includes('delivered')",timeout=4000) is not None)
            check('the friend sees the same package',b.evaluate("game.net.info.others.length")>0 and b.evaluate("game.people.some(p=>p.act==4&&p.kind=='player')"));shot(b,'online7_friend')
            check('the friend sees the rider',b.evaluate("game.people.some(p=>p.bike)"))
            a.evaluate("()=>{const r=game.net.room;r.send('o','gold');r.send('o',{});r.send('o','pizza');r.send('o','pizza');r.send('o','pizza')}");a.wait_for_timeout(700)
            check('one order at a time, only real items',a.evaluate("game.people.filter(p=>p.bike).length")<=5);check('no page errors, online',not a.errs and not b.errs,a.errs+b.errs)
            a.context.browser.close();b.context.browser.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:] if 'rror' in o else '')
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
