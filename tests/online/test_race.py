"""Races on foot and by bike, two players and alone. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_race.py [folder for screenshots] [part: foot, bike, alone]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import math,os,sys,pathlib,shutil,sqlite3,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8') # Windows: names of buttons have pictures in them
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=int(os.environ.get('TEST_PORT','2651'));URL=f'http://localhost:{PORT}/?q=low';PARTS=[a for a in sys.argv[1:] if a in('foot','bike','alone')] or['foot','bike','alone'];OUT=([a for a in sys.argv[1:] if a not in PARTS] or [None])[0];DATA=tempfile.mkdtemp(prefix='pole-race-');bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'FIGHTS':'everywhere','TEST_SPAWN':'-15,-16.5','DATA_DIR':DATA},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
def page(b):
    g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]))
    g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def join(b,name):
    g=page(b);g.click('#online');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
def until(g,js,s=5):
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate(js)
        if v:return v
        g.wait_for_timeout(50)
ME='(()=>{const r=game.raceUi.state&&game.raceUi.state.race;return r&&{phase:r.phase,...r.rows[r.you],n:r.rows.length}})()'
AT='({x:game.me.x,z:game.me.z,v:game.me.v||0,bike:game.me.ride})'
# a good player: looks along the road and pushes the stick
PILOT="""effort=>{clearInterval(window.pilot);window.pilot=setInterval(()=>{const r=game.raceUi;if(!r.on||r.held)return game.joy(0,0);const m=game.me,bike=m.ride,far=bike?5+m.v*.4:5,p=r.ahead().slice(1).find(p=>Math.hypot(p[0]-m.x,p[1]-m.z)>far)||[r.goal.x,r.goal.z],a=Math.atan2(p[0]-m.x,p[1]-m.z);
 if(bike){let d=(a-m.ry)%6.2832;if(d>Math.PI)d-=6.2832;if(d<-Math.PI)d+=6.2832;game.joy(Math.max(-1,Math.min(1,-d*2)),-Math.max(.35,effort-Math.abs(d)*.6))}else{game.setYaw(a+Math.PI,.27);game.joy(0,-effort)}},40)}"""
far=lambda a,b:math.hypot(a['x']-b['x'],a['z']-b['z'])
seconds=lambda t:int(t.split(':')[0])*60+float(t.split(':')[1]) if ':' in t else 999
def together(new,bike):
    k='bike' if bike else 'foot';ali,omar=('Ziad','Nadir') if bike else('Ali','Omar') # the first two may still be on the campus for some seconds
    ALI=f"game.people.find(p=>p.name=='{ali}')";A=join(new(),ali);B=join(new(),omar);A.wait_for_timeout(700)
    check(f'{k}: the button at the line offers a race',bool(until(A,"!document.querySelector('#racejoin').hidden")) and A.is_visible('#racejoin'));shot(A,f'{k}-1-line')
    A.click('#racejoin');until(A,ME);check(f'{k}: Omar sees that Ali waits',bool(until(B,"document.querySelector('#racejoin').innerText.includes('"+ali+" waiting')")),B.inner_text('#racejoin'));shot(B,f'{k}-2-ali-waits')
    B.click('#racejoin');check(f'{k}: both are in the group',bool(until(A,f'{ME}.n==2')) and bool(until(B,f'({ME}||{{}}).n==2')))
    check(f'{k}: only Ali chooses',B.locator('#racebox .go').count()==0 and B.locator('#racebox .courses button').first.is_disabled())
    if bike:A.click('#racebox .seg2 button:nth-child(2)');until(B,'game.raceUi.state.race.setup.bike')
    A.wait_for_timeout(250);shot(A,f'{k}-3-group');shot(B,f'{k}-3-group-omar')
    A.click('#racebox .go');check(f'{k}: the countdown runs for both',bool(until(A,f"{ME}.phase=='countdown'")) and bool(until(B,f"{ME}.phase=='countdown'")))
    A.wait_for_timeout(500);x=A.evaluate(AT);A.evaluate("()=>{window.kept=Object.getOwnPropertyDescriptor(game.raceUi,'held');Object.defineProperty(game.raceUi,'held',{get:()=>false,configurable:true});game.joy(0,-1)}");A.wait_for_timeout(700);shot(A,f'{k}-4-countdown')
    y=B.evaluate("(()=>{const p="+ALI+";return{x:p.x,z:p.z}})()");check(f'{k}: nobody moves before the start, not even with a modified client',far(x,y)<.2,(x,y))
    A.evaluate("()=>{game.joy(0,0);Object.defineProperty(game.raceUi,'held',kept)}");A.wait_for_timeout(500);check(f'{k}: and his own phone brings him back',far(x,A.evaluate(AT))<.1,A.evaluate(AT))
    A.evaluate('game.net.measure()') # going to the line was a jump, from here he moves by himself
    for g,e in((A,1),(B,.8)):g.evaluate(PILOT,e)
    check(f'{k}: they start',bool(until(A,f"{ME}.phase=='racing'",8)));A.wait_for_timeout(1800);shot(A,f'{k}-5-start')
    if bike:check('bike: both are on a race bike, the bikes of the campus stay',A.evaluate("game.me.ride=='bike'") and B.evaluate("(()=>{const p="+ALI+";return p.act==1&&!!p.bike})()"))
    A.evaluate("()=>{const r=game.net.room;r.send('f',0);r.send('b');r.send('o','coffee');r.send('c')}");T=[];t=time.time();cut=False
    while time.time()-t<45 and A.evaluate('game.raceUi.on'):
        A.wait_for_timeout(100);T.append((time.time(),B.evaluate("(()=>{const p="+ALI+";return p?{x:p.x,z:p.z}:null})()")))
        if len(T)==20:shot(B,f'{k}-6-behind')
        if len(T)==45:shot(A,f'{k}-7-middle')
        if len(T)==50:check(f'{k}: no fight, no bike to get off, no order on the way',not A.is_visible('#bp') and not A.is_visible('#ba') and not A.is_visible('#phoneb') and A.evaluate("!game.net.coming") and A.evaluate('!!game.me.ride')==bike)
        if len(T)==55 and not bike: # the line breaks in the middle of a race
            A.evaluate("game.net.room.connection.close()");cut=True
    me=A.evaluate(ME);check(f'{k}: Ali is first',bool(me) and me['place']==1 and 10<me['seconds']<60,me);A.wait_for_timeout(500);shot(A,f'{k}-8-finish')
    if cut:check('foot: he went on after a lost connection',me['place']==1)
    q=[(b[0]-a[0],far(a[1],b[1])) for a,b in zip(T,T[1:]) if a[1] and b[1]];check(f'{k}: on the other phone he moves without jumps',sum(d>max(4,t*32) for t,d in q)<=(2 if cut else 0),round(max(d for _,d in q),1))
    e=A.evaluate('game.net.info.biggestError');check(f'{k}: the phone guessed the way right',cut or e<1,round(e,2))
    check(f'{k}: Omar is second',bool(until(B,f'({ME}||{{}}).place==2',25)),B.evaluate(ME));check(f'{k}: Ali sees the whole list',bool(until(A,"document.querySelectorAll('#racebox li').length==2&&!document.querySelector('#racebox').innerText.includes('On the way')")),A.inner_text('#racebox'));shot(B,f'{k}-9-second')
    t=[seconds(v) for v in A.locator('#racebox li time').all_inner_texts()];check(f'{k}: times in order',len(t)==2 and t[0]<t[1],t);A.wait_for_timeout(1800)
    check(f'{k}: on foot again',A.evaluate('!game.me.ride') and B.evaluate(f'!{ALI}||!{ALI}.bike'))
    A.click('#racebox .alt2');check(f'{k}: the list closes and he walks again',bool(until(A,"game.mode=='online'&&document.querySelector('#racebox').hidden")));a=A.evaluate(AT);A.evaluate('clearInterval(pilot)');A.evaluate('game.joy(0,-1)');A.wait_for_timeout(600);A.evaluate('game.joy(0,0)');check(f'{k}: walks',far(a,A.evaluate(AT))>1)
    d=sqlite3.connect(DATA+'/pole.db');rows=d.execute('SELECT course,laps,bike,name,seconds FROM race_best WHERE bike=? ORDER BY seconds',(int(bike),)).fetchall();d.close();check(f'{k}: the times are kept',[r[3] for r in rows]==[ali,omar],rows)
    check(f'{k}: the list shows sport time, six seconds for each second of play',all(abs(v-r[4]*6)<.02 for v,r in zip(t,rows)),(t,[r[4] for r in rows]))
    check(f'{k}: no page errors',not A.errs and not B.errs,A.errs+B.errs);A.context.browser.close();B.context.browser.close()
def alone(new):
    g=page(new());g.click('#play');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.click('#whogo');g.wait_for_timeout(600)
    for _ in range(12):
        if g.evaluate("game.mode=='play'"):break
        g.keyboard.press('e');g.wait_for_timeout(150)
    g.evaluate("()=>{game.me.x=-15;game.me.z=-16.5}")
    for bike in(False,True):
        k='alone, '+('bike' if bike else 'foot');n='alone-'+('bike' if bike else 'foot')
        check(f'{k}: the button is there',bool(until(g,"!document.querySelector('#racejoin').hidden")));g.click('#racejoin');until(g,ME);g.click(f'#racebox .seg2 button:nth-child({2 if bike else 1})');g.wait_for_timeout(300);shot(g,n+'-1-choose')
        if not bike:g.click('#racebox .courses button:nth-child(4)');g.wait_for_timeout(250);shot(g,n+'-1-tour');g.click('#racebox .courses button:nth-child(1)')
        g.click('#racebox .go');check(f'{k}: three runners of the computer',bool(until(g,f"({ME}||{{}}).phase=='countdown'&&{ME}.n==4")),g.evaluate(ME));g.evaluate('game.joy(0,-1)');g.wait_for_timeout(1200);x=g.evaluate(AT);g.wait_for_timeout(700);check(f'{k}: held at the line',far(x,g.evaluate(AT))<.01);shot(g,n+'-2-countdown');g.evaluate('game.joy(0,0)')
        g.evaluate(PILOT,1);until(g,f"{ME}.phase=='racing'",8);g.wait_for_timeout(1500);shot(g,n+'-3-race');check(f'{k}: no name above them',g.evaluate("game.people.filter(p=>p.st=='wolf'&&/Runner/.test(p.name||'')).length==0"))
        g.wait_for_timeout(3500);shot(g,n+'-4-race');t=time.time()
        while time.time()-t<50 and g.evaluate('game.raceUi.on'):g.wait_for_timeout(200)
        me=g.evaluate(ME);check(f'{k}: finished with a place',bool(me) and bool(me['place']) and me['seconds']<60,me);check(f'{k}: all four finish',bool(until(g,"!document.querySelector('#racebox').innerText.includes('On the way')",30)),g.inner_text('#racebox'));shot(g,n+'-5-finish');g.wait_for_timeout(1500);check(f'{k}: on foot, own best time kept',g.evaluate('!game.me.ride') and g.evaluate("JSON.parse(localStorage['polelife-races']).length")==(2 if bike else 1))
        g.evaluate('clearInterval(pilot)');g.evaluate('game.joy(0,0)');g.click('#racebox .alt2');until(g,"game.mode=='play'");g.evaluate("()=>{game.me.x=-15;game.me.z=-16.5}")
    # giving up needs two taps
    g.wait_for_timeout(400);g.click('#racejoin');until(g,ME);g.click('#racebox .go');until(g,'game.raceUi.on');g.wait_for_timeout(300);g.click('#racequit');g.wait_for_timeout(150);check('alone: one tap only asks',g.evaluate('game.raceUi.on') and 'Give up' in g.inner_text('#racequit'));g.click('#racequit');check('alone: gives up',bool(until(g,'!game.raceUi.on')) and bool(until(g,"document.querySelector('#racebox').innerText.includes('Gave up')")));g.click('#racebox .alt2');check('alone: plays on',bool(until(g,"game.mode=='play'")))
    check('alone: no page errors',not g.errs,g.errs);g.context.browser.close()
try:
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        if 'foot' in PARTS:together(new,False)
        if 'bike' in PARTS:together(new,True)
        if 'alone' in PARTS:alone(new)
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-700:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
