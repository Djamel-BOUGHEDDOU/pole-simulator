"""Contributors in the admin panel: they read what players ask for, and the server refuses everything else. Needs a build. Exit code 0 = everything works.

    python tests/online/test_contributor.py [folder for screenshots]
"""
import json,os,re,secrets,sqlite3,sys,pathlib,shutil,subprocess,tempfile,time,urllib.error,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2615;URL=f'http://localhost:{PORT}/';bad=[];DATA=tempfile.mkdtemp(prefix='pole-')
ENV={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'ADMIN_HOST':'admin.localhost'}
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
def call(path,body=None,cookie='',method=None,who='9.9.9.1',button=True,**h):
    h={'Content-Type':'application/json','X-Forwarded-For':who,'X-Forwarded-Proto':'https','Host':'admin.localhost',**({'X-Inspector':'1'} if button else {}),**({'Cookie':cookie} if cookie else {}),**h}
    try:r=urllib.request.urlopen(urllib.request.Request(URL+path,data=None if body is None else json.dumps(body).encode(),headers=h,method=method),timeout=5)
    except urllib.error.HTTPError as e:r=e
    t=r.read().decode('utf-8','replace')
    try:t=json.loads(t)
    except ValueError:pass
    return r.status,t,(r.headers.get('Set-Cookie') or '').split(';')[0]
login=lambda mail,w,**k:call('inspector/login',{'email':mail,'password':w},**k)
BOSS,SARA,ALI='owner@example.org','sara@example.org','ali@example.org';W=secrets.token_urlsafe(15);MINE='my own long password é'
r=subprocess.run(['node','--import','tsx','src/admin-keys.ts'],cwd=ROOT/'apps'/'server',env={**ENV,'ADMIN_EMAIL':BOSS,'ADMIN_PASSWORD':W},capture_output=True,text=True,encoding='utf-8');pathlib.Path(DATA,'admin.json').write_text(r.stdout)
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env=ENV,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    for kind,text in(('bug','The bike <img src=x onerror=alert(1)> freezes'),('feature','A longer day please'),('mode','Something rude, not read yet'),('feature','Spam spam'),('feature','The day is too short'),('bug','The door was closed')):
        call('feedback',{'kind':kind,'text':text,'name':'SecretZed','context':{'x':12,'z':-7,'fps':31,'ping':77,'device':'Samsung A30','level':'mid','screen':'390x844'}},Host='play.localhost')
    o=login(BOSS,W)[2]
    for i,c in((1,{'status':'approved','plan':'Look at the brake'}),(2,{'status':'discussing'}),(4,{'status':'declined'}),(6,{'status':'done'})):call(f'inspector/wishes/{i}',c,o)
    d=sqlite3.connect(DATA+'/pole.db');d.execute("UPDATE feedback SET status='duplicate',duplicate_of=2 WHERE id=5");d.commit();d.close()

    s,r,_=call('inspector/accounts',{'email':' Sara@Example.org '},o);T=r.get('password','')
    check('the owner adds somebody and gets a temporary password',s==201 and re.fullmatch(r'([a-z2-9]{4}-){3}[a-z2-9]{4}',T),r)
    check('not twice, and only a real address',[call('inspector/accounts',{'email':m},o)[0] for m in(SARA,'nobody','a@b','<b>@x.org',{'a':1})]==[400]*5)
    check('a button needs the header of the page',call('inspector/accounts',{'email':ALI},o,button=False)[0]==403 and len(call('inspector/accounts',cookie=o)[1])==1)
    A=call('inspector/accounts',{'email':ALI},o)[1]['password'];check('everybody gets another password',A!=T)
    raw=b''.join(p.read_bytes() for p in pathlib.Path(DATA).glob('pole.db*'));check('no password is kept, only a hash',T.encode() not in raw and A.encode() not in raw)
    check('the list shows no hash',set(call('inspector/accounts',cookie=o)[1][0])=={'id','email','mustChange','expired','created_at','last_login'})

    # every address of the panel, read from the code: one that is added later is tried too
    src='\n'.join(p.read_text(encoding='utf-8') for p in(ROOT/'apps/server/src').rglob('*.ts'));ROUTES=sorted({(m.upper(),re.sub(r':\w+','1',p)) for m,p in re.findall(r"app\.(get|post|put|patch|delete)\('/(inspector[^']*)'",src)})
    check('the addresses were found in the code',len(ROUTES)>=14 and ('GET','inspector/data') in ROUTES,ROUTES)
    def opened(cookie,allowed):return [x for x in ROUTES if x not in allowed and call(x[1],{} if x[0]!='GET' else None,cookie,x[0])[0]!=403]
    FREE=[('GET','inspector'),('POST','inspector/login'),('POST','inspector/logout'),('POST','inspector/password')]
    s,_,n=login(SARA,T);check('the temporary password opens only the page to choose another',s==200 and 'Choose your password' in call('inspector',cookie=n)[1] and not opened(n,FREE),opened(n,FREE))
    check('weak or wrong choices are refused',[call('inspector/password',{'old':a,'password':b},n)[0] for a,b in((T,'short'),(T,T),('wrong',MINE))]==[400]*3)
    s,_,k=call('inspector/password',{'old':T,'password':MINE},n);check('they choose their own',s==200 and k.startswith('pole_admin=c'))
    check('the temporary one and the old login stop working',login(SARA,T,who='9.9.9.5')[0]==403 and call('inspector/requests',cookie=n)[0]==401)
    s,_,k=login('SARA@example.org',MINE);page=call('inspector',cookie=k)[1];check('and they see their own page, not the panel',s==200 and 'What players ask for' in page and 'id="cards"' not in page and 'inspector/data' not in page)
    FREE+=[('GET','inspector/requests'),('GET','inspector/password')];check('the server refuses everything else',not opened(k,FREE),opened(k,FREE))
    odd=[('GET','inspector/DATA'),('GET','INSPECTOR/data'),('GET','inspector//data'),('GET','inspector/requests/../data'),('GET','inspector/data/'),('GET','inspector/%64ata'),('GET','inspector/data?x=/requests'),('HEAD','inspector/data'),('PUT','inspector/wishes/1'),('DELETE','inspector/accounts/1')]
    check('also when the address is written in a strange way',all(call(p,None,k,m)[0] in(403,404) for m,p in odd),[(p,call(p,None,k,m)[0]) for m,p in odd])
    check('and nothing was changed by trying',[(e['id'],e['status']) for e in sorted(call('inspector/wishes',cookie=o)[1],key=lambda e:e['id'])][:2]==[(1,'approved'),(2,'discussing')] and len(call('inspector/accounts',cookie=o)[1])==2)
    s,l,_=call('inspector/requests',cookie=k);by={e['id']:e for e in l}
    check('they read only what the owner has read and kept',s==200 and sorted(by)==[1,2,6],sorted(by));check('how often it was asked',by[2]['asked']==2 and by[1]['asked']==1)
    check('never who asked, and no ping or screen',all(x not in json.dumps(l) for x in('SecretZed','username','"ping"','390x844')),l)
    check('the phone and the place only for a bug',by[1]['bug']=={'device':'Samsung A30','level':'mid','x':12,'z':-7} and 'bug' not in by[2])
    check('a made-up cookie is refused',all(call('inspector/requests',cookie='pole_admin='+c)[0]==401 for c in('c1.9999999999999.'+'0'*64,k.split('=')[1].replace('c1.','c2.'),k.split('=')[1][1:],'c1')))
    check('not on the address of the game, not without https',call('inspector/requests',cookie=k,Host='play.localhost')[0]==404 and call('inspector/requests',cookie=k,**{'X-Forwarded-Proto':'http'})[0]==404)
    r=[login(SARA,'bad',who='9.9.9.2')[0] for _ in range(6)];check('five tries, then wait',r==[403]*5+[429],r)
    r=[call('inspector/password',{'old':'bad','password':MINE+'x'},k)[0] for _ in range(6)];check('also for guessing the current password',r==[400]*5+[429],r)

    ids={e['email']:e['id'] for e in call('inspector/accounts',cookie=o)[1]};r=call(f'inspector/accounts/{ids[SARA]}/reset',{},o)[1]
    check('a new password from the owner logs them out',call('inspector/requests',cookie=k)[0]==401 and login(SARA,MINE,who='9.9.9.6')[0]==403 and login(SARA,r['password'],who='9.9.9.7')[0]==200)
    a=login(ALI,A,who='9.9.9.8')[2];call(f'inspector/accounts/{ids[ALI]}/remove',{},o);check('somebody removed is out at once',call('inspector',cookie=a)[0]==401 and login(ALI,A,who='9.9.9.8')[0]==403)
    A2=call('inspector/accounts',{'email':ALI},o)[1]['password'];check('and an old cookie does not open a new account',call('inspector',cookie=a)[0]==401)
    d=sqlite3.connect(DATA+'/pole.db');d.execute('UPDATE contributors SET temporary_until=1 WHERE email=?',(ALI,));d.commit();d.close();check('a temporary password dies after a while',login(ALI,A2,who='9.9.9.9')[0]==403)
    def raw_(path,method='GET',cookie='',**h):
        q=urllib.request.Request(URL+path,headers={'X-Forwarded-For':'9.9.9.1','X-Forwarded-Proto':'https','Host':'admin.localhost',**({'Cookie':cookie} if cookie else {}),**h},method=method)
        if h.get('Host','').startswith('localhost'):q.remove_header('X-forwarded-for')
        try:r=urllib.request.urlopen(q,timeout=5)
        except urllib.error.HTTPError as e:r=e
        return r.status,r.headers,r.read()
    evil=[raw_('inspector/wishes','GET',o,Origin='https://'+x) for x in('evil.example','polesimulator.online','play.localhost')]+[raw_('inspector/wishes','OPTIONS','',Origin='https://evil.example')]
    check('no other website reads the panel, not even the game',[e[0] for e in evil[:3]]==[403]*3 and all(e[1].get('Access-Control-Allow-Origin') is None and e[1].get('Access-Control-Allow-Credentials') is None and b'SecretZed' not in e[2] for e in evil) and raw_('inspector/wishes','GET',o,Origin='http://admin.localhost')[0]==200,[(e[0],dict(e[1])) for e in evil])
    check('nor on the computer where the game runs without a password',raw_('inspector/wishes','GET','',Origin='https://evil.example',Host=f'localhost:{PORT}')[0]==403 and raw_('inspector/wishes','GET','',Host=f'localhost:{PORT}')[0]==200)
    d=sqlite3.connect(DATA+'/pole.db');d.executemany("INSERT INTO feedback (created_at,kind,text,username,context,updated_at) VALUES ('2030-01-01','bug',?,'x','{}','2030-01-01')",[(f'junk {i}',) for i in range(600)]);d.commit();d.close()
    d=login(SARA,r['password'],who='9.9.9.7')[2];call('inspector/password',{'old':r['password'],'password':MINE+'2'},d);d=login(SARA,MINE+'2',who='9.9.9.7')[2];check('a flood of new entries hides nothing from contributors',sorted(e['id'] for e in call('inspector/requests',cookie=d)[1])==[1,2,6])
    call('inspector/accounts',{'email':BOSS},o);check('the owner stays the owner, even if added by mistake','id="cards"' in call('inspector',cookie=login(BOSS,W,who='9.9.9.10')[2])[1])
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--mute-audio']);errs=[];said=[]
        def page(size,dark):
            x=b.new_context(viewport={'width':size[0],'height':size[1]},color_scheme=dark,extra_http_headers={'X-Forwarded-For':'9.9.8.'+str(size[0]%200),'X-Forwarded-Proto':'https'});g=x.new_page();g.set_default_timeout(10000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.on('dialog',lambda q:(said.append(q.message),q.accept()));g.goto(f'http://admin.localhost:{PORT}/');return g
        def shot(g,n):
            if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
        def enter(g,m,w):g.fill('#e',m);g.fill('#p',w);g.click('button')
        for n,size,dark in(('phone',(390,844),'dark'),('desktop',(1280,900),'light')):
            m=n+'@example.org';g=page(size,dark);enter(g,BOSS,W);g.wait_for_selector('#people td');g.fill('#mail',m);g.click('#add button');g.wait_for_selector('#pass pre');t=g.inner_text('#pass pre');w=re.search(r'password: (\S+)',t)[1]
            g.evaluate("document.querySelector('#people-h').scrollIntoView()");g.wait_for_timeout(300);shot(g,'owner_'+n);check(n+': the owner adds somebody on the page',m in t and m in g.inner_text('#people'));check(n+': the panel does not scroll sideways',g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            c=page(size,dark);enter(c,m,w);c.wait_for_selector('#o');shot(c,'choose_'+n);c.fill('#o',w);c.fill('#n',MINE);c.fill('#r',MINE+'x');c.click('button');check(n+': two different new passwords are noticed','not the same' in c.inner_text('[role=alert]'))
            c.fill('#r',MINE);c.click('button');c.wait_for_selector('article');check(n+': they read the requests, what is ready to build first',c.locator('article').count()==2 and 'Ready to build' in c.inner_text('article >> nth=0') and c.locator('article img').count()==0,c.inner_text('#list'));shot(c,'requests_'+n)
            c.fill('#find','longer');check(n+': search',c.locator('article').count()==1);check(n+': no sideways scrolling',c.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            g.locator('#people tr',has_text=m).get_by_text('Remove').click();g.wait_for_function("m=>!document.querySelector('#people').innerText.includes(m)",arg=m);c.reload();c.wait_for_selector('#e');check(n+': removed on the page, they are out',True)
        check('nothing from players was run as code',all('logged out' in q or 'temporary' in q for q in said),said);check('no page errors',not errs,errs);b.close()
    logs=''.join(p.read_text(encoding='utf-8') for p in pathlib.Path(DATA,'logs').glob('*.jsonl'));check('no email and no password in the logs, but who logged in',all(x not in logs for x in('@example.org',T,MINE,W)) and '"contributor in"' in logs)
    # last, because it closes the door for everybody unknown
    g=[]
    for _ in range(4):g+=[login(BOSS,'bad',who='9.9.7.1')[0],login(BOSS,'bad',who='9.9.7.1')[0],login(SARA,MINE+'2',who='9.9.7.1')[0]]
    check('a good login does not give wrong tries back',g.count(403)==5 and g[-1]==429,g)
    known=raw_('inspector','GET',o)[1].get('Set-Cookie','').split(';')[0]
    for i in range(12):[login(BOSS,'bad',who=f'9.9.6.{i}') for _ in range(5)]
    check('strangers close the door for strangers only',known.startswith('pole_known=o.') and login(BOSS,W,who='9.9.5.1')[0]==429 and login(BOSS,W,cookie=known,who='9.9.5.1')[0]==200 and login(BOSS,W,cookie='pole_known=o.'+'0'*64,who='9.9.5.2')[0]==429)
    r=[login(BOSS,'bad',cookie=known)[0] for _ in range(6)];check('and a known browser has five tries too',r==[403]*5+[429],r)
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:]);shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
