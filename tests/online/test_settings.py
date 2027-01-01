"""Settings: graphics from the title and online, and the Google link that keeps the story: two phones, a conflict, signing out, erasing. Google is a pretend one. Needs a build. Exit code 0 = everything works.

    python tests/online/test_settings.py [folder for screenshots]
GPU=1 uses the real graphics chip, which is faster.
"""
import os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2693;URL=f'http://localhost:{PORT}/';bad=[];DATA=tempfile.mkdtemp(prefix='pole-')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
def until(g,js,s=10):
    try:g.wait_for_function(js,timeout=s*1000);return True
    except Exception:return False
goo=subprocess.Popen(['node',str(ROOT/'tests/online/fake_google.mjs'),'2694'])
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'TEST_SPAWN':'3,-171','TEST_CLOCK':'600','GOOGLE_CLIENT_ID':'test-client','TEST_GOOGLE_KEYS':'http://127.0.0.1:2694/keys'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A0=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'];errs=[];B=[]
        def shot(g,n):
            if OUT:os.makedirs(OUT,exist_ok=True);g.wait_for_timeout(250);g.screenshot(path=f'{OUT}/{n}.png')
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A0]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A0])
        asked=[]
        STUB="""window.google={accounts:{id:{initialize(o){window.G=o},renderButton(at){const b=document.createElement('button');b.id='gbtn';b.textContent='Continue with Google';b.onclick=async()=>{const r=await fetch(`http://127.0.0.1:2694/sign?sub=${window.SUB||1}&aud=${G.client_id}&nonce=${window.NONCE||G.nonce}`);G.callback({credential:await r.text()})};at.append(b)}}}}"""
        def phone(q='?q=low'):
            """A new phone: nothing kept in it."""
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort())
            g.route('https://accounts.google.com/**',lambda r:(asked.append(1),r.fulfill(content_type='text/javascript',body=STUB)));g.goto(URL+q);g.wait_for_selector('#play:not([disabled])');return g
        kept=lambda g,k:g.evaluate('k=>localStorage.getItem(k)',k)
        # graphics, from the title
        a=phone('');check('Google is not asked before the settings are open',not asked);a.click('#setb');check('five levels, automatic first',a.locator('[data-set=graphics] button').all_inner_texts()==['Automatic','Very light','Light','Medium','Full'] and a.get_attribute('[data-set=graphics] button','aria-pressed')=='true');a.wait_for_selector('#gbtn');shot(a,'settings')
        a.click('[data-set=graphics] button:nth-child(3)');a.wait_for_load_state();a.wait_for_selector('#play:not([disabled])');check('the level is kept',kept(a,'polelife-q')=='low');a.click('#setb');check('and shown',a.get_attribute('[data-set=graphics] button:nth-child(3)','aria-pressed')=='true' and 'Now: Light' in a.inner_text('#settings'));a.click('[data-set=fps] button:nth-child(1)');check('FPS can be hidden',a.evaluate('game.perf.mode')==0);a.click('[data-set=fps] button:nth-child(3)');a.click('#settings .done')
        # online: the same place after the restart
        a.click('#online');a.click('[data-v=ai]');a.fill('#nick','Ali');a.click('#whogo');a.wait_for_function('game.voiceUi');a.wait_for_timeout(800);a.evaluate('game.setYaw(0,.3);game.joy(0,-1)');a.wait_for_timeout(1500);a.evaluate('game.joy(0,0)');a.wait_for_timeout(600);x0=a.evaluate('[game.me.x,game.me.z]');i0=a.evaluate('game.net.id')
        a.click('#pause');a.click('#opts button:has-text("Settings")');shot(a,'online');a.click('[data-set=graphics] button:nth-child(2)');a.wait_for_timeout(1500);a.wait_for_function('window.game&&game.net&&game.voiceUi');a.wait_for_timeout(800);x1=a.evaluate('[game.me.x,game.me.z]');check('online: new graphics, same person, same place',a.evaluate('game.net.id')==i0 and abs(x0[0]-x1[0])+abs(x0[1]-x1[1])<1.5 and kept(a,'polelife-q')=='lite',(x0,x1,i0,a.evaluate('game.net.id')))
        # playing alone, then linking
        a=phone();a.click('#play');a.click('[data-v=ai]');a.click('#whogo');a.wait_for_function("game.S&&game.S.cash==200");a.evaluate("game.S.cash=777;game.S.day=4");a.evaluate("localStorage.setItem('polelife1',JSON.stringify(game.S))");a.reload();a.wait_for_selector('#play:not([disabled])')
        a.click('#setb');a.wait_for_selector('#gbtn');a.evaluate("window.NONCE='wrong'");a.click('#gbtn');check('an answer that we did not ask for is refused',until(a,"document.querySelector('#settings .say')",5) and not kept(a,'polelife-account'))
        a.evaluate('window.NONCE=0');a.click('#gbtn');check('linked',until(a,"document.querySelector('#settings').innerText.includes('Linked to Google')",6));shot(a,'linked');a.wait_for_timeout(700);check('the phone has a secret and no cookie',len(kept(a,'polelife-account') or '')==32 and not a.context.cookies())
        # another phone
        c=phone();c.click('#setb');c.click('#gbtn');check('a new phone finds the story again',until(c,"JSON.parse(localStorage.getItem('polelife1')||'{}').cash==777",6));c.click('#settings .done');check('and can continue it',c.inner_text('#play')=='Continue',c.inner_text('#play'))
        c.click('#play');c.wait_for_function('game.S.cash==777');c.evaluate("game.S.cash=900;localStorage.setItem('polelife1',JSON.stringify(game.S));game.sync.changed()");c.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});dispatchEvent(new Event('visibilitychange'))");c.wait_for_timeout(700)
        a.reload();a.wait_for_selector('#play:not([disabled])');check('back on the first one: the newer story',until(a,"JSON.parse(localStorage.getItem('polelife1')).cash==900",6),kept(a,'polelife1'))
        # both changed: the player decides
        a.evaluate("const s=JSON.parse(localStorage.getItem('polelife1'));s.cash=111;localStorage.setItem('polelife1',JSON.stringify(s));const k=JSON.parse(localStorage.getItem('polelife-saved-story'));k.dirty=true;k.rev--;localStorage.setItem('polelife-saved-story',JSON.stringify(k))");a.reload();check('two stories: a question',until(a,"document.querySelector('#settings').innerText.includes('Two saved stories')",8));shot(a,'which');a.click('#settings button:has-text("My account")');check('the one of the account',until(a,"JSON.parse(localStorage.getItem('polelife1')).cash==900",4))
        # somebody else, signing out, erasing
        d=phone();d.evaluate('window.SUB=2');d.click('#setb');d.click('#gbtn');until(d,"localStorage.getItem('polelife-account')",5);d.wait_for_timeout(600);check('another person has nothing of it',not kept(d,'polelife1'));t=kept(d,'polelife-account')
        d.click('#settings button:has-text("Sign out")');check('signed out',until(d,"!localStorage.getItem('polelife-account')",5));check('the old secret is worth nothing',d.evaluate("t=>fetch('/account/save/story',{headers:{Authorization:'Bearer '+t}}).then(r=>r.status)",t)==401)
        check('no secret, no story',d.evaluate("fetch('/account/save/story').then(r=>r.status)")==401)
        a.click('#setb');a.click('#settings .danger');a.click('#settings .danger');check('erased',until(a,"!localStorage.getItem('polelife-account')",5) and until(a,"document.querySelector('#settings').innerText.includes('Nothing is left')",5));check('the other phone is out as well',c.evaluate("fetch('/account/save/story',{headers:{Authorization:'Bearer '+localStorage.getItem('polelife-account')}}).then(r=>r.status)")==401)
        raw=b''.join(f.read_bytes() for f in pathlib.Path(DATA).rglob('*') if f.is_file());check('no secret is written down',t.encode() not in raw)
        check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();goo.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:]);shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
