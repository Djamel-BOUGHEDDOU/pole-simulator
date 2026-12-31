"""Changes the character, alone and with two players. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_avatar.py [solo|online] [folder for screenshots]
The parts are independent and can run at the same time. GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,subprocess,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];A=sys.argv[1:];P=('solo','online');PARTS=[a for a in A if a in P] or list(P);OUT=next((a for a in A if a not in P),None);bad=[]
PORT=2595 if PARTS==['solo'] else 2596;URL=f'http://localhost:{PORT}/?q='+os.environ.get('QUALITY','low')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i);ok or bad.append(n)
flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
def page(p):
    b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
    g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.wait_for_timeout(350);g.screenshot(path=f'{OUT}/{n}.png')
def tab(g,n):g.click(f'#wardrobe [data-t="{n}"]')
def pick(g,part,i):g.click(f'#wardrobe [data-p={part}][data-i="{i}"]')
SIZE='game.me.g.scale.y/.8'
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'TEST_SPAWN':'-20,-28'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(50):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        if 'solo' in PARTS:
            g=page(p);g.click('#play');shot(g,'solo_0_who');g.click('#looks');g.wait_for_selector('#wardrobe:not([hidden])');shot(g,'solo_1_body')
            pick(g,'height',4);pick(g,'skin',4);check('tall',abs(g.evaluate(SIZE)-1.14)<.01)
            tab(g,2);pick(g,'hat',1);pick(g,'hatc',0);shot(g,'solo_2_cap');tab(g,3);pick(g,'style',1);pick(g,'top',1);tab(g,4);pick(g,'leg',2);pick(g,'shoe',1);shot(g,'solo_3_black')
            n=g.evaluate('game.mem().geometries')
            for i in range(24):pick(g,'leg',i%12)
            g.wait_for_timeout(300);m=g.evaluate('game.mem().geometries');check('changing clothes frees memory',m<=n+40,(n,m));pick(g,'leg',2)
            check('nothing saved over the game yet',g.evaluate("localStorage.getItem('polelife1')")is None)
            g.click('#wardrobe .ok');g.click('[data-v=cyber]');g.click('#whogo');g.click('#talk');g.click('#talk');g.wait_for_timeout(400)
            check('the game starts with this look',abs(g.evaluate(SIZE)-1.14)<.01 and g.evaluate("game.mode=='play'&&game.S.sch=='cyber'"));shot(g,'solo_4_play');av=g.evaluate('game.S.av')
            g.evaluate('game.S.t=500');g.click('#pause');g.click('#relook');pick(g,'height',0);tab(g,2);pick(g,'hat',3);shot(g,'solo_5_beanie');g.click('#wardrobe .ok');g.wait_for_timeout(300)
            check('changed during the game',abs(g.evaluate(SIZE)-.86)<.01 and g.evaluate('game.mode')=='play')
            x=g.evaluate('game.me.x+game.me.z');g.evaluate('game.joy(0,-1)');g.wait_for_timeout(500);g.evaluate('game.joy(0,0)');check('and still walks',abs(g.evaluate('game.me.x+game.me.z')-x)>.5)
            def again():g.reload();g.wait_for_selector('#play:not([disabled])');g.click('#play');g.wait_for_timeout(300)
            again();check('kept after a reload',abs(g.evaluate(SIZE)-.86)<.01 and g.evaluate('game.S.av')!=av)
            g.evaluate("localStorage.setItem('polelife1',JSON.stringify({...JSON.parse(localStorage.getItem('polelife1')),av:undefined}));localStorage.removeItem('polelife-look')")
            again();check('an older save still opens',g.evaluate("game.mode=='play'&&game.S.av.length==13"))
            check('no page errors, alone',not g.errs,g.errs);g.context.browser.close()
        if 'online' in PARTS:
            gs=[]
            for i in(0,1):
                g=page(p);g.click('#online');n0=g.input_value('#nick');check('a username is proposed',5<len(n0)<=14,n0)
                if i:g.click('[data-k=g][data-v=f]')
                g.click('[data-v=ai]');g.click('#looks')
                if i:
                    tab(g,1);pick(g,'hj',1);pick(g,'scarf',9);tab(g,2);pick(g,'hat',4);pick(g,'hatc',1);tab(g,3);pick(g,'style',3);pick(g,'top',5);shot(g,'online_1_girl')
                else:
                    pick(g,'height',4);pick(g,'skin',2);pick(g,'eyes',2);tab(g,1);pick(g,'hair',1);tab(g,3);pick(g,'style',2);pick(g,'top',10);shot(g,'online_0_boy')
                g.click('#wardrobe .ok');g.fill('#nick','Fennec');shot(g,f'online_{i}_name');g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');gs.append(g)
            a,b=gs;other="game.people.find(c=>c!=game.me&&c.kind=='player')"
            for g in gs:g.wait_for_function(other)
            names=[g.evaluate(other+'.name') for g in gs];check('usernames are never the same',names==['Fennec2','Fennec'],names)
            check('the friend is as tall as chosen',abs(b.evaluate(other+'.size')-1.14)<.01)
            for g in gs:g.evaluate(f'(()=>{{const o={other};game.setYaw(Math.atan2(game.me.x-o.x,game.me.z-o.z)+.35,.2)}})()')
            a.wait_for_timeout(700);shot(a,'online_2_a_sees_b');shot(b,'online_2_b_sees_a')
            a.click('#pause');a.click('#opts button:has-text("Change my look")');pick(a,'height',0);tab(a,3);pick(a,'top',8);a.click('#wardrobe .ok')
            try:b.wait_for_function(other+'.size<.9',timeout=4000);ok=True
            except Exception:ok=False
            check('new clothes are seen at once',ok);check('back in the game',a.evaluate("game.mode=='online'"));b.wait_for_timeout(500);shot(b,'online_3_changed')
            pos=f'[{other}.x,{other}.z]';t0=b.evaluate(pos);a.evaluate('game.joy(0,-1)');a.wait_for_timeout(900);a.evaluate('game.joy(0,0)');b.wait_for_timeout(300);t1=b.evaluate(pos);check('and still moves on the other phone',abs(t1[0]-t0[0])+abs(t1[1]-t0[1])>1)
            a.wait_for_timeout(1100);s=b.evaluate(other+'.size');a.evaluate('game.net.dress(0,[99])');a.evaluate("game.net.dress(0,'x')");a.wait_for_timeout(400);check('a false look is ignored',b.evaluate(other+'.size')==s)
            check('no page errors, online',not a.errs and not b.errs,a.errs+b.errs)
            for g in gs:g.context.browser.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:] if 'rror' in o else '')
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
