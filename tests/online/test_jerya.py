"""Jerya, the running app on the phone: two players run together, upload, cheer and comment, then the limits, the owner, and somebody alone. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_jerya.py [online|alone] [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import json,os,re,sys,pathlib,shutil,sqlite3,subprocess,tempfile,time,urllib.error,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];A=sys.argv[1:];PARTS=[a for a in A if a in('online','alone')] or ['online','alone'];OUT=next((a for a in A if a not in('online','alone')),None)
PORT=int(os.environ.get('TEST_PORT',2641));URL=f'http://localhost:{PORT}/';DATA=tempfile.mkdtemp(prefix='pole-jerya-');bad=[];errs=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.wait_for_timeout(350);g.screenshot(path=f'{OUT}/{n}.png')
def call(path,body=None,method=None,**h):
    q=urllib.request.Request(URL+path,data=None if body is None else (body if isinstance(body,str) else json.dumps(body)).encode(),method=method,headers={'Content-Type':'application/json',**{k.replace('_','-'):v for k,v in h.items()}})
    try:
        with urllib.request.urlopen(q,timeout=5) as r:return r.status,json.loads(r.read() or 'null')
    except urllib.error.HTTPError as e:
        t=e.read().decode('utf-8','replace')
        try:return e.code,json.loads(t)
        except ValueError:return e.code,t
# follows the ring road to the east and back, for ever. On a bike the stick steers
DRIVE="""()=>{const P=[[-9,4.6],[-2.8,4.7],[9.3,3.2],[23.5,.2],[36.6,-3.6],[51,-9],[59.8,-13],[68.4,-17.6],[79.4,-24.6],[70,-18.4],[51,-9],[36.6,-3.6],[23.5,.2],[9.3,3.2],[-2.8,4.7]];let i=P.reduce((b,p,n)=>Math.hypot(p[0]-game.me.x,p[1]-game.me.z)<Math.hypot(P[b][0]-game.me.x,P[b][1]-game.me.z)?n:b,0);clearInterval(window.legs);
 window.legs=setInterval(()=>{const m=game.me,p=P[i];if(Math.hypot(p[0]-m.x,p[1]-m.z)<3)i=(i+1)%P.length;const a=Math.atan2(P[i][0]-m.x,P[i][1]-m.z);if(m.ride){let d=(m.ry-a)%6.2832;if(d>Math.PI)d-=6.2832;if(d<-Math.PI)d+=6.2832;game.joy(Math.max(-.9,Math.min(.9,d*1.5)),-.8)}else{game.setYaw(a-Math.PI);game.joy(0,-1)}},50)}"""
STOP='()=>{clearInterval(window.legs);game.joy(0,0)}'
M='game.jerya.now?game.jerya.now.m:-1'
def page(b,name=None):
    g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort())
    g.goto(URL+'?q='+os.environ.get('QUALITY','low'));g.wait_for_selector('#play:not([disabled])')
    if name:g.click('#online');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length')
    else:
        g.click('#play');g.click('[data-v=ai]');g.click('#whogo')
        for _ in range(10):
            if g.evaluate("game.mode=='play'"):break
            if g.is_visible('#talk'):g.click('#talk')
            g.wait_for_timeout(250)
    return g
def app(g):
    if not g.evaluate('game.phone.isOpen'):g.click('#phoneb')
    if not g.query_selector('.jy'):
        g.click('.homeb');g.click('.apps .jerya')
    g.wait_for_selector('.jy')
def tab(g,name):app(g);g.click(f'.jy .tabs button:has-text("{name}")')
env={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'TEST_SPAWN':'-11.9,5.4'}
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(100):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        F=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*F]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*F])
        if 'online' in PARTS:
            a=page(b,'Ali');o=page(b,'Omar')
            a.click('#phoneb');shot(a,'j01_home');a.click('.apps .jerya');a.wait_for_selector('.jy .empty');shot(a,'j02_empty');a.click('.jy .empty .main');shot(a,'j03_start')
            a.click('.jy .seg button:has-text("Together")');shot(a,'j04_together');a.click('.jy .main');a.wait_for_function("game.jerya.now&&game.jerya.now.phase=='ready'");shot(a,'j05_ready')
            o.wait_for_selector('#jyrun:not([hidden])');check('a friend next to me sees the invitation',"Join Ali's run" in o.inner_text('#jyrun'),o.inner_text('#jyrun'));shot(o,'j06_invited');o.click('#jyrun')
            o.wait_for_function('!!game.jerya.now');a.wait_for_function('game.jerya.now.with.length==1');check('both are in the same group',a.evaluate('game.jerya.now.with[0][0]')=='Omar')
            a.wait_for_function('!game.phone.isOpen');a.wait_for_timeout(1200);check('the clock waits for the first step',a.evaluate('game.jerya.now.s')==0)
            # my own count of the way, to compare. Not more often: the small corrections of the picture would count as way
            a.evaluate("()=>{let x=game.me.x,z=game.me.z;window.way=0;setInterval(()=>{window.way+=2*Math.hypot(game.me.x-x,game.me.z-z);x=game.me.x;z=game.me.z},200)}")
            for g in(a,o):g.evaluate(DRIVE)
            a.wait_for_timeout(9000);shot(a,'j07_pill');check('it goes on with the phone put away',a.is_visible('#jyrun') and a.evaluate(M)>100,a.inner_text('#jyrun'))
            a.click('#jyrun');a.wait_for_selector('.jy .clock');
            T=a.evaluate("()=>new Promise(ok=>{const l=[],s=()=>document.querySelector('.jy .clock').textContent.split(':').reduce((a,b)=>a*60+ +b),t=setInterval(()=>{l.push(s());if(l.length>39){clearInterval(t);ok(l)}},100)})");step=[y-x for x,y in zip(T,T[1:])];check('the clock runs in sport time, smoothly',18<=T[-1]-T[0]<=29 and 0<=min(step) and max(step)<=3,(T[0],T[-1],max(step)))
            a.wait_for_timeout(2600);shot(a,'j08_live');check('the page shows the way so far, and the friend','Omar' in a.inner_text('.jy .pals'))
            a.click('.put')
            # cheating: numbers from a phone are not listened to
            a.evaluate("()=>{const r=game.net.room;for(const m of[['m',99999],['finish',99999],['start','run',0],['upload','early'],['join',2],{m:9},'finish',['hello','x']])r.send('y',m)}")
            a.wait_for_function('game.jerya.now.s>31',timeout=45000);a.evaluate(STOP);a.wait_for_timeout(1500);m,w=a.evaluate(M),a.evaluate('window.way');check('the distance is the way I went, 1 unit = 2 m',abs(m-w)<w*.04,(m,round(w)))
            s=a.evaluate('game.jerya.now.s');a.wait_for_timeout(3000);s2=a.evaluate('game.jerya.now.s');a.wait_for_timeout(1500);check('standing still stops the clock',a.evaluate('game.jerya.now.s')==s2,(s,s2))
            a.click('#jyrun');a.click('.jy .keys .stop');a.wait_for_selector('.jy .sheet');shot(a,'j09_sheet');t=a.inner_text('.jy .sheet');check('the pace looks like that of a runner',re.search(r'\b(3:[45]\d|4:[0-2]\d) min/km',t) is not None,t.replace('\n',' '));a.fill('.jy .name input','Tour of the ring road <img src=x onerror=alert(1)>'[:40]);check('letters do not move the player',a.is_visible('.jy .sheet'));a.click('.jy .main');a.wait_for_selector('.jy h2:has-text("Tour")');shot(a,'j10_mine')
            check('text from players stays text',a.locator('.jy img').count()==0)
            o.wait_for_function('game.jerya.now.s>31',timeout=30000);o.evaluate(STOP);tab(o,'Now');o.click('.jy .keys .stop');o.wait_for_selector('.jy .sheet');o.click('.jy .main');o.wait_for_selector('.jy h2');check('they are linked','Together with Ali' in o.inner_text('.jy .body'));tab(o,'Campus');o.wait_for_selector('.jy article >> nth=1')
            t=o.inner_text('.jy .body');check('the other one sees it in the feed','Tour of the ring road' in t and 'with Omar' in t,t[:200]);shot(o,'j11_feed')
            c=o.locator('.jy article',has_text='Tour');c.locator('.act').first.click();o.wait_for_function("[...document.querySelectorAll('.jy .act')].some(b=>b.textContent.includes('1 Bravo'))");c.locator('.ttl').click();o.wait_for_selector('.jy .write input')
            o.fill('.jy .write input','Bravo khoya! <b>fast</b>');o.click('.jy .send');o.wait_for_selector('.jy .say');shot(o,'j12_more');o.evaluate("document.querySelector('.jy .body').scrollTop=9999");shot(o,'j13_talk');check('the comment is there, as text','<b>fast</b>' in o.inner_text('.jy .say'))
            tab(a,'Me');a.wait_for_selector('.jy article');t=a.inner_text('.jy .body');check('my list, my sums, my bravo','1 Bravo' in t and '1 comment' in t and 'All time' in t,t[:80]);shot(a,'j14_me')
            a.click('.jy article .ttl');a.wait_for_selector('.jy .say');a.click('.jy .say .quiet');a.click('.jy .say .quiet');a.wait_for_selector('.jy .say',state='detached');check('a reported comment is gone for me',o.locator('.jy .say').count()==1)
            check('my own activity takes no bravo from me',a.locator('.jy .act').first.is_disabled())
            # what the web gives
            K=a.evaluate("localStorage.getItem('polelife-jerya')");KO=o.evaluate("localStorage.getItem('polelife-jerya')");s,l=call('jerya/feed',x_jerya=K);raw=json.dumps([l,call('jerya/a/1')[1],call('jerya/mine',x_jerya=K)[1]])
            check('no key and no hash in any answer',s==200 and K not in raw and KO not in raw and not re.search(r'[\w-]{40,}',raw) and 'author' not in raw)
            d=sqlite3.connect(f'file:{DATA}/pole.db?mode=ro',uri=True);full='\n'.join(d.iterdump());d.close();check('the key is not in the database either',K not in full and KO not in full)
            check('others cannot delete it',call('jerya/activity/1',method='DELETE',x_jerya=KO)[0]==404 and call('jerya/activity/1',method='DELETE')[0]==401)
            check('writing needs a key, and somebody in the game',[call('jerya/a/1/bravo',{'on':True})[0],call('jerya/a/1/bravo',{'on':True},x_jerya='q'*32)[0]]==[401,409])
            check('bad messages are refused',[call('jerya/a/1/comments',x,x_jerya=KO)[0] for x in('{bad','{}',{'text':'   '},{'text':'x'*201},{'text':['a']},{'text':'x'*3000})]==[400,400,400,400,400,413])
            check('pages have a fixed size, odd addresses give nothing',len(call('jerya/feed?before=99999&limit=500')[1])<=10 and call('jerya/a/1%20or%201=1')[0]==404)
            r=[call('jerya/a/2/comments',{'text':f'again {i}'},x_jerya=K)[0] for i in range(62)];check('nobody can flood it',r[0]==201 and r[-1]==429,(r.count(201),r[-1]))
            check('a name comes from the game, not from the message',call('jerya/a/2/comments')[1][0]['by']=='Ali')
            # the owner
            check('the owner page is closed from outside',[call('inspector/jerya',X_Forwarded_For='1.2.3.4')[0],call('inspector/jerya',X_Forwarded_For='1.2.3.4',X_Forwarded_Proto='https')[0]]==[404,404])
            l=call('inspector/jerya')[1];check('the owner sees the report first, without who',l[0]['reports']==1 and 'khoya' in l[0]['text'] and set(l[0])=={'what','id','at','by','text','activity','reports','numbers'},l[0])
            check('another website cannot remove',call('inspector/jerya',{'what':'activity','id':1,'keep':False})[0]==403 and call('inspector/jerya',{'what':'activity','id':1,'keep':False},X_Inspector='1',Origin='https://evil.example')[0]==403)
            i=b.new_context(viewport={'width':1280,'height':800}).new_page();i.on('pageerror',lambda e:errs.append(str(e)[:300]));i.on('dialog',lambda d:d.accept());i.goto(URL+'inspector');i.wait_for_selector('#jerya [data-judge]');i.locator('#jerya-h').scroll_into_view_if_needed();shot(i,'j15_inspector');i.click('#jerya [data-judge]');i.wait_for_function("document.querySelector('#jnote').textContent=='Removed.'");i.context.close()
            check('removed by the owner, gone for everybody',call('jerya/a/1/comments')[1]==[])
            # bikes and doors
            tab(a,'Start');a.click('.jy .seg button:has-text("Alone")');a.click('.jy .seg button:has-text("Run")');a.click('.jy .main');a.wait_for_function('!!game.jerya.now');a.click('.put')
            a.evaluate(DRIVE);a.wait_for_function(M+'>60');a.wait_for_function('Math.hypot(game.me.x-game.HOUSES[0].x,game.me.z-game.HOUSES[0].z)<200')
            # back to the bike of ENSIA at -13.5, 7.6
            GO="""([x,z])=>new Promise(ok=>{clearInterval(window.legs);window.legs=setInterval(()=>{const m=game.me,d=Math.hypot(x-m.x,z-m.z);if(d<1){clearInterval(window.legs);game.joy(0,0);ok(1)}else{game.setYaw(Math.atan2(x-m.x,z-m.z)-Math.PI);game.joy(0,d<4?-.4:-1)}},50);setTimeout(ok,15000)})"""
            a.evaluate(GO,[-10,4.6]);a.evaluate(GO,[-12,6.6]);a.wait_for_timeout(1200);m=a.evaluate(M);a.evaluate('game.net.bike()');a.wait_for_function('game.me.ride');a.evaluate(DRIVE);a.wait_for_timeout(5000);shot(a,'j16_bike');check('a bike adds nothing to a run',a.evaluate(M)==m and a.evaluate('game.jerya.now.wait')=='bike',(m,a.evaluate(M)))
            app(a);tab(a,'Now');shot(a,'j17_wait');a.click('.put');a.evaluate(STOP);a.wait_for_timeout(2500);a.evaluate('game.net.bike()');a.wait_for_function('!game.me.ride');a.wait_for_timeout(600);D=a.evaluate("(()=>{const d=game.HOUSES.find(d=>d.key=='ai');return[d.x+d.nx*2,d.z+d.nz*2]})()");a.evaluate(GO,D);a.wait_for_timeout(1300);m=a.evaluate(M)
            a.evaluate('game.net.door()');a.wait_for_function('game.me.z>900');a.wait_for_timeout(1300);w=a.evaluate('game.jerya.now.wait');a.evaluate('game.net.door()');a.wait_for_function('game.me.z<900');a.wait_for_timeout(1500);check('through a door and back is no distance',w=='inside' and abs(a.evaluate(M)-m)<8,(m,a.evaluate(M),w))
            m=a.evaluate(M);a.evaluate('game.net.room.connection.close()');a.wait_for_timeout(3500);a.wait_for_function('!!game.jerya.now');check('a lost line loses nothing',a.evaluate(M)>=m,(m,a.evaluate(M)))
            a.evaluate("game.net.room.send('y',['drop'])");a.wait_for_function('!game.jerya.now')
            # delete my own
            tab(a,'Me');a.wait_for_selector('.jy article');a.click('.jy article .ttl');a.wait_for_selector('.jy .body>.quiet');a.click('.jy .body>.quiet');a.click('.jy .body>.quiet');a.wait_for_function("!document.querySelector('.jy article')");check('I delete my own activity, for everybody',call('jerya/a/1')[0]==404)
            # a ride, from the bike
            tab(o,'Start');o.click('.jy .seg button:has-text("Ride")');shot(o,'j18_ride');o.click('.jy .main');o.wait_for_function('!!game.jerya.now');o.click('.put');o.evaluate(DRIVE);o.wait_for_timeout(2000);check('a ride does not count on foot',o.evaluate(M)==0 and o.evaluate('game.jerya.now.wait')=='foot')
            B="game.USE.filter(u=>u.t=='bike').map(u=>[u.g.position.x,u.g.position.z]).sort((p,q)=>Math.hypot(p[0]-game.me.x,p[1]-game.me.z)-Math.hypot(q[0]-game.me.x,q[1]-game.me.z))[0]"
            o.wait_for_function(f"(b=>Math.hypot(b[0]-game.me.x,b[1]-game.me.z)<9)({B})",timeout=30000);o.evaluate(GO,o.evaluate(B));o.wait_for_timeout(500);o.evaluate('game.net.bike()');o.wait_for_function('game.me.ride');o.evaluate(DRIVE);o.wait_for_function('game.jerya.now.s>12',timeout=30000);shot(o,'j19_riding');o.evaluate(STOP);tab(o,'Now');o.click('.jy .keys .stop');o.wait_for_selector('.jy .sheet');shot(o,'j19_ride_sheet');o.fill('.jy .name input','Around on two wheels');o.click('.jy .main');o.wait_for_selector('.jy h2:has-text("two wheels")');shot(o,'j19_ride_more')
            r=call('jerya/feed')[1][0];check('a ride is uploaded, in km/h',r['sport']=='ride' and r['m']>100 and r['s']>=10 and 'km/h' in o.inner_text('.jy .stats') and 10<r['m']/r['s']*.6<26,(r['m'],r['s'],round(r['m']/r['s']*.6,1)))
            n=next(x['numbers'] for x in call('inspector/jerya')[1] if x['what']=='activity' and x['id']==r['id']);t=o.inner_text('.jy .stats');check('the owner sees the same numbers',all(w in t.replace('\n',' ') for w in n.replace(',','').split()),(n,t.replace('\n',' ')))
            logs=''.join(f.read_text('utf-8') for f in pathlib.Path(DATA,'logs').glob('*'));check('no key in the logs',K not in logs and KO not in logs)
            a.context.close();o.context.close()
        if 'alone' in PARTS:
            g=page(b);tab(g,'Start');t=g.inner_text('.jy .body');check('alone it says how to upload','Play online' in t and 'Together' not in t);shot(g,'j20_alone');g.click('.jy .main');g.wait_for_function('!!game.jerya.now');g.click('.put')
            g.evaluate("()=>{game.me.x=-9;game.me.z=4.6}");g.evaluate(DRIVE);g.evaluate("()=>{setInterval(()=>{game.tr=0;game.hp=100;game.S.t=660},200)}");g.wait_for_function('game.jerya.now.s>32',timeout=70000);g.evaluate(STOP);g.wait_for_timeout(700)
            m=g.evaluate(M);g.evaluate('()=>{game.me.x+=60}');g.wait_for_timeout(700);check('alone a jump is no distance either',g.evaluate(M)-m<4,(m,g.evaluate(M)))
            g.click('#jyrun');g.click('.jy .keys .stop');g.wait_for_selector('.jy .sheet');check('alone nothing can be uploaded',g.locator('.jy .main:has-text("Upload")').count()==0 and 'Play online' in g.inner_text('.jy .body'));shot(g,'j21_alone_sheet');g.click('.jy .main');tab(g,'Me');shot(g,'j22_alone_me')
            k=json.loads(g.evaluate("localStorage.getItem('polelife-jerya-best')"));check('the best times stay on the phone',k['run']['n']==1 and k['run']['longest']>100,k);check('and nothing went to the server',all(not x['mine'] for x in call('jerya/feed')[1]));g.context.close()
        check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o.replace('ExperimentalWarning',''),o[-900:] if 'rror' in o.replace('ExperimentalWarning','') else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
