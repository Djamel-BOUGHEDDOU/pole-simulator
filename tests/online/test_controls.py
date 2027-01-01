"""Keyboard and mouse on a laptop, alone and online. Needs a build. Exit code 0 = everything works.

    python tests/online/test_controls.py [folder for screenshots]
"""
import os,sys,pathlib,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2608;URL=f'http://localhost:{PORT}/';bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'FIGHTS':'everywhere','PORT':str(PORT),'DATA_DIR':tempfile.mkdtemp(prefix='pole-')},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A]);errs=[]
        c=b.new_context(viewport={'width':1366,'height':768})
        def page():
            g=c.new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL+'?q=low');g.wait_for_selector('#play:not([disabled])');return g
        g=page();t=g.inner_text('#guide');check('the guide is on the first screen',all(k in t for k in('Walk','Punch','Kick','Jump','Left click')) and g.is_hidden('#help'),t.replace('\n',' '));shot(g,'title')
        g.click('#gopen');shot(g,'settings');g.click('[data-key=punch]');g.keyboard.press('x');check('a key can be changed',g.inner_text('[data-key=punch]')=='X')
        g.click('[data-key=kick]');g.keyboard.press('x');check('two actions never share a key',(g.inner_text('[data-key=kick]'),g.inner_text('[data-key=punch]'))==('X','K'));g.click('#kclose')
        g.click('#online');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.fill('#nick','Wasd kick');check('typing a name moves nothing',g.input_value('#nick')=='Wasd kick');g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');g.wait_for_timeout(400)
        if not g.evaluate('game.controls.locked'):g.mouse.click(700,300);g.wait_for_timeout(300)
        check('the mouse belongs to the camera',g.evaluate('game.controls.locked'))
        cam="Math.atan2(game.cam.position.x-game.me.x,game.cam.position.z-game.me.z)"
        a=g.evaluate(cam);g.mouse.move(700,300);g.mouse.move(900,300,steps=8);g.wait_for_timeout(500);d=g.evaluate(cam)-a;check('moving it turns the camera, no button held',abs(d)>.15,round(d,2))
        me='[game.me.x,game.me.z]';x=g.evaluate(me);g.keyboard.down('w');g.wait_for_timeout(900);g.keyboard.up('w');g.wait_for_timeout(300);y=g.evaluate(me);check('W walks',abs(x[0]-y[0])+abs(x[1]-y[1])>3)
        g.wait_for_timeout(300);z=g.evaluate(me);check('and stops',abs(z[0]-y[0])+abs(z[1]-y[1])<.3)
        g.evaluate("()=>{window.sent=[];const r=game.net.room,s=r.send.bind(r);r.send=(t,m)=>{if(t=='f')sent.push(m);return s(t,m)}}")
        def hit(f):
            g.wait_for_timeout(1500);g.evaluate('sent.length=0');f();g.wait_for_timeout(300);return g.evaluate('sent.join()')
        r=[hit(lambda:g.mouse.click(700,300)),hit(lambda:g.mouse.click(700,300,button='right')),hit(lambda:g.keyboard.press('k')),hit(lambda:g.keyboard.press('x'))]
        def big():g.mouse.down();g.wait_for_timeout(600);g.mouse.up()
        r.append(hit(big));P,Q=('5','6','7'),('0','1','2','4');check('left punches, right kicks, the new keys too, holding is the heavy one',r[0] in P and r[1] in Q and r[2] in P and r[3] in Q and r[4]=='8',r)
        g.wait_for_timeout(1300);g.keyboard.press('Space');g.wait_for_timeout(200);check('Space jumps',g.evaluate('game.me.jh>.2'));shot(g,'online')
        g.keyboard.press(g.evaluate("game.controls.codeOf('map')"));g.wait_for_timeout(400);check('the map gives the mouse back',g.is_visible('#big') and not g.evaluate('game.controls.locked'))
        g.keyboard.press(g.evaluate("game.controls.codeOf('map')"));g.wait_for_timeout(500);check('and closing it takes it again',g.is_hidden('#big') and g.evaluate('game.controls.locked'))
        g.keyboard.press('p');g.click('#opts button:has-text("Keys and mouse")');g.uncheck('#mlook');g.click('#kclose');g.wait_for_timeout(400);check('mouse look can be turned off',not g.evaluate('game.controls.locked') and g.is_hidden('#lookhint'))
        a=g.evaluate(cam);g.mouse.move(600,300);g.mouse.down();g.mouse.move(800,300,steps=6);g.mouse.up();g.wait_for_timeout(500);check('then dragging turns, like before',abs(g.evaluate(cam)-a)>.15);g.close()
        g=page();check('choices are kept','K' in g.inner_text('#guide').split() and not g.evaluate("JSON.parse(localStorage['polelife-controls']).look"))
        g.evaluate("localStorage.removeItem('polelife-controls')");g.reload();g.wait_for_selector('#play:not([disabled])');g.click('#play');g.click('#whogo');g.wait_for_function("game.mode=='talk'")
        for _ in range(8):
            if g.evaluate("game.mode")!='talk':break
            g.keyboard.press('e');g.wait_for_timeout(200)
        check('alone: E goes through what people say',g.evaluate("game.mode=='play'"));g.wait_for_timeout(300)
        if not g.evaluate('game.controls.locked'):g.mouse.click(700,300);g.wait_for_timeout(300)
        n=g.evaluate(me);g.keyboard.down('ArrowUp');g.wait_for_timeout(700);g.keyboard.up('ArrowUp');m=g.evaluate(me);check('alone: the arrows walk',abs(n[0]-m[0])+abs(n[1]-m[1])>2)
        g.keyboard.press('p');g.wait_for_timeout(300);check('alone: P opens the menu, the mouse is free',g.is_visible('#menu') and not g.evaluate('game.controls.locked'));g.keyboard.press('p');g.wait_for_timeout(200);check('and P closes it',g.is_hidden('#menu'))
        f=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();f.goto(URL+'?q=lite');f.wait_for_selector('#play:not([disabled])');check('phones see nothing of this',f.is_hidden('#guide') and f.is_visible('#help'))
        check('no page errors',not errs,errs);b.close()
finally:srv.kill()
print('\nRESULT:','everything works' if not bad else 'FAILED '+', '.join(bad));sys.exit(bool(bad))
