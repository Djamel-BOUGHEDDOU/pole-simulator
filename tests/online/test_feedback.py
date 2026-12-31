"""Ideas and bugs: from the game, alone and online, to the database and the inspector. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_feedback.py [folder for screenshots]
"""
import json,os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.error,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2592;URL=f'http://localhost:{PORT}/';bad=[];DATA=tempfile.mkdtemp(prefix='pole-')
ENV={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA}
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
def call(path,body=None,**h):
    try:
        r=urllib.request.urlopen(urllib.request.Request(URL+path,data=body and body.encode(),headers={'Content-Type':'application/json',**h}),timeout=5);return r.status,json.loads(r.read() or 'null')
    except urllib.error.HTTPError as e:return e.code,None
def cli(*a):
    r=subprocess.run(['node','--import','tsx','src/feedback/cli.ts',*a],cwd=ROOT/'apps'/'server',env=ENV,capture_output=True,text=True,encoding='utf-8');return r.returncode,r.stdout
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env=ENV,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A])
        errs=[]
        def page():
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort())
            g.goto(URL+'?q=lite');g.wait_for_selector('#play:not([disabled])');return g
        g=page();g.click('#play');g.click('[data-v=ai]');g.click('#whogo');g.wait_for_function("game.mode=='play'||!document.querySelector('#talk').hidden")
        for _ in range(8):
            if g.evaluate("game.mode=='play'"):break
            g.click('#talk');g.wait_for_timeout(250)
        g.click('#pause');shot(g,'fb_menu');g.click('#wish');check('an empty message cannot be sent',g.is_disabled('#feedback .go'));shot(g,'fb_form')
        g.click('[data-k=bug]');x=g.evaluate('[game.me.x,game.me.z]');g.click('#fbtext');g.keyboard.type("I fell through the stairs, wasd <img src=x onerror=alert(1)>")
        g.wait_for_timeout(300);check('typing does not move the player or press buttons',g.evaluate('[game.me.x,game.me.z]')==x and g.is_visible('#feedback'))
        srv_down=g.context.set_offline(True);g.click('#feedback .go');g.wait_for_function("document.querySelector('#feedback .wrong').textContent");check('without a connection the text stays','stairs' in g.input_value('#fbtext'));g.context.set_offline(False)
        g.click('#feedback .go');g.wait_for_selector('#feedback',state='hidden');l=call('inspector/wishes')[1];check('a bug sent while playing alone is stored',len(l)==1 and l[0]['kind']=='bug' and 'stairs' in l[0]['text'] and l[0]['context']['mode']=='alone' and l[0]['context']['level']=='Very light',l);g.context.close()
        g=page();g.click('#online');g.click('[data-v=ai]');g.fill('#nick','Nadia');g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');g.click('#pause');shot(g,'fb_online');g.click('text=Ideas and bugs');g.click('[data-k=mode]');g.fill('#fbtext','Football on the square');g.click('#feedback .go');g.wait_for_selector('#feedback',state='hidden')
        l=call('inspector/wishes')[1];check('and one sent online, with the username',len(l)==2 and l[0]['username']=='Nadia' and l[0]['kind']=='mode');check('the game goes on',g.evaluate("game.mode=='online'"));g.context.close()
        i=b.new_context(viewport={'width':1280,'height':800}).new_page();i.on('pageerror',lambda e:errs.append(str(e)[:300]));i.goto(URL+'inspector');i.wait_for_selector('#wishes select');check('text from players is never run as code',i.locator('#wishes img').count()==0)
        i.select_option('#wishes select[data-id="2"][data-f=status]','approved');i.wait_for_function("document.querySelector('#note').textContent=='Saved.'");i.select_option('#wishes select[data-id="2"][data-f=priority]','3');i.wait_for_timeout(500);shot(i,'fb_inspector')
        e=call('inspector/wishes')[1][0];check('the owner approves in the inspector',e['status']=='approved' and e['priority']==3,e)
        c,o=cli('approved');check('the agent reads what is approved',c==0 and 'Football' in o and 'stairs' not in o,o)
        check('and may start it, but not approve the other one',cli('move','2','building')[0]==0 and cli('move','1','approved')[0]==1)
        for h in({'X-Forwarded-For':'1.2.3.4'},{'Host':'something.trycloudflare.com'}):check(f'not readable from outside {list(h)[0]}',call('inspector/wishes',**h)[0]==404)
        check('another website cannot approve',call('inspector/wishes/1','{"status":"approved"}')[0]==403)
        good=json.dumps({'kind':'bug','text':'again and again'});r=[call('feedback',good,**{'X-Forwarded-For':'9.9.9.9'})[0] for _ in range(12)];check('nobody can flood it',r[0]==201 and r[-1]==429,r)
        check('bad messages are refused',[call('feedback',x)[0] for x in('{}','{"kind":"bug"}','{bad',json.dumps({'kind':'bug','text':'x'*9000}))]==[400,400,400,413])
        check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o.replace('ExperimentalWarning',''),o[-900:]);shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
