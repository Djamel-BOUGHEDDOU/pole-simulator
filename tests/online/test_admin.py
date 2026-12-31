"""The admin panel from outside: password, limits, live charts, logs, errors from phones. Needs a build. Exit code 0 = everything works.

    python tests/online/test_admin.py [folder for screenshots]
"""
import json,os,secrets,sys,pathlib,shutil,subprocess,tempfile,time,urllib.error,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2594;URL=f'http://localhost:{PORT}/';bad=[];DATA=tempfile.mkdtemp(prefix='pole-')
ENV={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'ADMIN_HOST':'admin.localhost'}
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
# what nginx adds: the visitor's address, and that they came by https
def call(path,body=None,cookie='',who='9.9.9.1',**h):
    h={'Content-Type':'application/json','X-Forwarded-For':who,'X-Forwarded-Proto':'https','Host':'admin.localhost',**({'Cookie':cookie} if cookie else {}),**{k.replace('_','-'):v for k,v in h.items()}}
    try:r=urllib.request.urlopen(urllib.request.Request(URL+path,data=None if body is None else body.encode(),headers=h),timeout=5)
    except urllib.error.HTTPError as e:r=e
    return r.status,r.read().decode('utf-8','replace'),r.headers
MAIL='owner@example.org'
login=lambda w,mail=MAIL,**k:call('inspector/login',json.dumps({'email':mail,'password':w}),**k)
def keys(w):
    r=subprocess.run(['node','--import','tsx','src/admin-keys.ts'],cwd=ROOT/'apps'/'server',env={**ENV,'ADMIN_EMAIL':'Owner@Example.org','ADMIN_PASSWORD':w},capture_output=True,text=True,encoding='utf-8');return r.returncode,r.stdout
def password():
    w=secrets.token_urlsafe(15)+' é#$';pathlib.Path(DATA,'admin.json').write_text(keys(w)[1]);return w
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env=ENV,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    PATHS=['inspector','inspector/','INSPECTOR/data','inspector/data','inspector/logs','inspector/logs/2026-01-01','inspector/wishes']
    check('without a password file the panel does not exist',all(call(x)[0]==404 for x in PATHS) and login('x')[0]==404)
    check('its address shows only the panel',call('inspector')[0]==404 and call('assets/x.js')[0]==404 and call('feedback','{}')[0]==404)
    w=password();check('only a hash is kept, and a short password is refused',all(x not in pathlib.Path(DATA,'admin.json').read_text() for x in(w,MAIL)) and keys(w[:9])[0]!=0)
    check('never without https',call('inspector',X_Forwarded_Proto='http')[0]==404 and login(w,X_Forwarded_Proto='http')[0]==404)
    s,t,h=call('inspector');check('a stranger sees only the login page',s==401 and 'Log in' in t and 'cards' not in t and h['X-Frame-Options']=='DENY',s)
    check('and no data',all(call(x)[0]==401 for x in PATHS))
    check('a wrong password or email, or something strange, is refused',login(w,mail='other@example.org')[0]==403 and login('nope',who='9.9.9.4')[0]==403 and call('inspector/login','{"password":{"a":1}}')[0]==403 and call('inspector/login','{oops')[0]==400)
    check('and the address of the game does not have it',all(call(x,Host='play.localhost')[0]==404 for x in PATHS) and login(w,Host='play.localhost')[0]==404 and call('',Host='play.localhost')[0]==200)
    s,_,h=login(w);c=h.get('Set-Cookie','');k=c.split(';')[0]
    check('the right password opens it, with a protected cookie',s==200 and all(x in c for x in('HttpOnly','Secure','SameSite=Strict','Path=/inspector')),c)
    check('then the data is there',call('inspector/data',cookie=k)[0]==200 and 'id="cards"' in call('inspector',cookie=k)[1])
    end=k.split('=')[1].split('.')[0];check('a changed cookie is refused',call('inspector/data',cookie=k.replace(end,str(int(end)+1)))[0]==401 and call('inspector/data',cookie='pole_admin='+end+'.'+'0'*64)[0]==401)
    check('a button needs the header of the page',call('inspector/remove/1','{}',cookie=k)[0]==403)
    r=[login('bad',who='9.9.9.2')[0] for _ in range(7)];check('five tries, then wait',r==[403]*5+[429]*2 and login(w,who='9.9.9.2')[0]==429 and login(w)[0]==200,r)
    k2=k;w2=password();check('a new password logs everybody out',call('inspector/data',cookie=k2)[0]==401 and login(w)[0]==403);k=login(w2)[2]['Set-Cookie'].split(';')[0]
    day=json.loads(call('inspector/logs',cookie=k)[1])['day'];check('a day can be downloaded, nothing else',call('inspector/logs/'+day,cookie=k)[0]==200 and call('inspector/logs/..%2Fadmin.json',cookie=k)[0]==404)
    check('no password and no address in the logs',all(x not in pathlib.Path(DATA,'logs',day+'.jsonl').read_text(encoding='utf-8') for x in(w,w2,MAIL,'9.9.9')))
    check('a strange report is ignored',call('problem','{"message":5}',Host='play.localhost')[0]==204 and call('problem','x'*9000,Host='play.localhost')[0]==413)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A])
        errs=[];g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(30000);g.route('**/fonts.*/**',lambda r:r.abort())
        g.goto(URL+'?q=lite');g.wait_for_selector('#play:not([disabled])');g.click('#online');g.click('[data-v=ai]');g.fill('#nick','Nadia');g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length')
        g.evaluate("for(let i=0;i<9;i++)setTimeout(()=>{throw new Error('<img src=x onerror=alert(1)> broken '+i%7)},i)");time.sleep(12)
        lines=[json.loads(l) for l in pathlib.Path(DATA,'logs',day+'.jsonl').read_text(encoding='utf-8').splitlines()];q=[l for l in lines if l['event']=='problem'];check('what breaks on a phone reaches the log, five times at most',len(q)==5 and q[0]['mode']=='online' and 'Error' in q[0]['stack'],q[:1])
        for name,size,dark in(('phone',(390,844),'dark'),('desktop',(1280,900),'light')):
            x=b.new_context(viewport={'width':size[0],'height':size[1]},color_scheme=dark,extra_http_headers={'X-Forwarded-For':'9.9.9.3','X-Forwarded-Proto':'https'});i=x.new_page();i.on('pageerror',lambda e:errs.append(str(e)[:300]));i.goto(f'http://admin.localhost:{PORT}/')
            if OUT and name=='phone':os.makedirs(OUT,exist_ok=True);i.screenshot(path=f'{OUT}/admin_login.png')
            # the browser keeps a Secure cookie on localhost
            i.fill('#e',MAIL);i.fill('#p',w2);i.click('button');i.wait_for_selector('#players td');i.wait_for_function("document.querySelectorAll('#problems details').length>=5&&document.querySelectorAll('.chart path').length==8");time.sleep(6)
            check(name+': eight charts, players, problems and events',i.locator('.chart').count()==8 and i.locator('#events tr').count()>3 and 'Nadia' in i.inner_text('#players'))
            check(name+': text from phones is never run as code',i.locator('#problems img').count()==0)
            check(name+': the page does not scroll sideways',i.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            i.hover('#c-cpu svg');check(name+': a chart tells the value under the pointer',i.is_visible('#c-cpu .tip'))
            if OUT:i.screenshot(path=f'{OUT}/admin_{name}.png',full_page=True)
        i.click('#out');i.wait_for_selector('#p');check('logging out works',True);check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:]);shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
