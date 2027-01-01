"""Sitting on the wooden benches and on the curved ones of the oval gardens, two players and alone. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_benches.py [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=2612;URL=f'http://localhost:{PORT}/?q=low';OUT=(sys.argv[1:] or [None])[0];DATA=[];bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
def serve(spawn): # its own folder: nothing is left over from the server before
    DATA.append(tempfile.mkdtemp(prefix='pole-benches-'))
    srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'FIGHTS':'everywhere','TEST_SPAWN':spawn,'DATA_DIR':DATA[-1]},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    return srv
def stop(srv):
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-700:] if 'rror' in out else '')
srv=serve('-18.8,-85') # in front of the north row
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
    if OUT:os.makedirs(OUT,exist_ok=True);g.wait_for_timeout(900);g.screenshot(path=f'{OUT}/{n}.png')
BUTTON=lambda t:f"!document.querySelector('#ba').hidden&&document.querySelector('#ba').innerText=='{t}'"
AT='[game.me.x,game.me.z]';SAT="game.me.sit&&[game.me.sit.x,game.me.sit.z]"
near=lambda a,b,d:abs(a[0]-b[0])+abs(a[1]-b[1])<d
try:
    with sync_playwright() as p:
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        A=join(new(),'Ali');B=join(new(),'Omar')
        check('the button offers a seat',until(A,BUTTON('Sit')) and until(B,BUTTON('Sit')));shot(A,'1-beside')
        A.click('#ba');a=until(A,SAT);A.wait_for_timeout(700);check('Ali sits on the bench',bool(a) and near(a,A.evaluate(AT),.2),(a,A.evaluate(AT)))
        check('only one button is left',until(A,BUTTON('Stand up')) and all(A.is_hidden(k) for k in('#bp','#bw','#bj')))
        check('Omar sees him sit',bool(until(B,"game.people.some(p=>p.name=='Ali'&&p.act==21)")))
        A.evaluate('game.joy(0,-1)');A.wait_for_timeout(500);A.evaluate('game.joy(0,0)');A.evaluate("()=>{const r=game.net.room;r.send('i',[1e6,0,100,1]);r.send('f',0);r.send('b')}");A.wait_for_timeout(300)
        check('sitting people do not walk, not even with a modified client',near(a,A.evaluate(AT),.1),A.evaluate(AT))
        B.evaluate("([x,z])=>{game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3)}",a);shot(B,'2-seen-by-omar')
        if until(B,BUTTON('Sit')):B.click('#ba')
        b=until(B,SAT);check('Omar gets another bench',bool(b) and not near(a,b,.5),(a,b));shot(A,'3-both')
        A.evaluate("()=>{game.setYaw(.5,.25)}");shot(A,'4-front')
        A.click('#ba');u=until(A,'!game.me.sit');A.wait_for_timeout(700);check('Ali stands up in front of it',bool(u) and .8<abs(A.evaluate(AT)[1]-a[1])<1.6,A.evaluate(AT))
        check('no page errors',not A.errs and not B.errs,A.errs+B.errs);A.context.browser.close();B.context.browser.close()
        g=page(new());g.click('#play');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.click('#whogo');g.wait_for_timeout(600)
        for _ in range(12):
            if g.evaluate("game.mode=='play'"):break
            g.keyboard.press('e');g.wait_for_timeout(150)
        g.evaluate("()=>{game.me.x=-18.8;game.me.z=-85.1}");check('alone: the button offers a seat',bool(until(g,BUTTON('Sit'))),g.inner_text('#ba'))
        g.click('#ba');c=until(g,SAT);g.evaluate('game.joy(0,-1)');g.wait_for_timeout(500);g.evaluate('game.joy(0,0)');check('alone: sits and stays',bool(c) and near(c,g.evaluate(AT),.1),(c,g.evaluate(AT)));shot(g,'5-alone')
        g.click('#ba');check('alone: stands up',bool(until(g,'!game.me.sit')));z=g.evaluate(AT);g.evaluate('game.joy(0,-1)');g.wait_for_timeout(500);g.evaluate('game.joy(0,0)');check('alone: walks again',not near(z,g.evaluate(AT),.5));g.evaluate('()=>{game.me.x=-20;game.me.z=-63.8}');until(g,BUTTON('Sit'));g.click('#ba');d=until(g,SAT);check('alone: the other row faces this one',bool(d) and abs(d[1]+62.5)<.1 and g.evaluate('Math.cos(game.me.ry)')<-.99,d);shot(g,'6-other-row');g.click('#ba');check('alone: gets up towards the palm trees',bool(until(g,'!game.me.sit')) and g.evaluate(AT)[1]<-63.4,g.evaluate(AT));
        # the garden at -52,-39: from its middle to each of the two curved benches
        for name,x,z in(('grey',-54,-42),('ochre',-50,-36)):
            g.evaluate('([x,z])=>{game.me.x=x;game.me.z=z}',[x,z]);until(g,BUTTON('Sit'));g.click('#ba');e=until(g,SAT)
            check(f'alone: sits on the {name} curved bench and looks into the garden',bool(e) and g.evaluate('Math.sin(game.me.ry)*(-52-game.me.x)+Math.cos(game.me.ry)*(-39-game.me.z)')>1,e);shot(g,f'7-{name}')
            g.evaluate('game.setYaw(game.me.ry+.6,.3)');shot(g,f'7-{name}-front');g.click('#ba');check(f'alone: gets up from the {name} one',bool(until(g,'!game.me.sit')))
        check('alone: no page errors',not g.errs,g.errs);g.context.browser.close()
        stop(srv);srv=serve('-49.6,-42.1') # the first player starts 3.2 to the west of it, the second one on it
        A=join(new(),'Ali');B=join(new(),'Omar');until(A,BUTTON('Sit'));A.click('#ba');a=until(A,SAT);until(B,"game.people.some(p=>p.name=='Ali'&&p.act==21)");until(B,BUTTON('Sit'));B.click('#ba');b=until(B,SAT);A.wait_for_timeout(700)
        check('curved bench online: two people on it',bool(a and b) and 1<((a[0]-b[0])**2+(a[1]-b[1])**2)**.5<6 and near(a,A.evaluate(AT),.2),(a,b));A.evaluate('game.setYaw(game.me.ry+.5,.3)');shot(A,'8-curved-online')
        A.evaluate('game.joy(0,-1)');A.wait_for_timeout(500);A.evaluate('game.joy(0,0)');check('curved bench online: sitting people stay',near(a,A.evaluate(AT),.2),A.evaluate(AT))
        A.click('#ba');check('curved bench online: stands up',bool(until(A,'!game.me.sit')));check('curved bench online: no page errors',not A.errs and not B.errs,A.errs+B.errs)
finally:
    stop(srv);[shutil.rmtree(d,ignore_errors=True) for d in DATA]
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
