"""The Simulator: two students and somebody who plays the arcade. The title, the first class on real seats, what the server keeps. Needs a build. Exit code 0 = everything works.
    python tests/online/test_study.py [folder for screenshots]
"""
import json,os,pathlib,sqlite3,subprocess,sys,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2693;URL=f'http://localhost:{PORT}/';DATA=tempfile.mkdtemp(prefix='pole-');bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
# everybody starts in the TD classroom of ENSIA, half past eight, and a class is three times as fast
def start(port,data,spawn,clock):return subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(port),'DATA_DIR':data,'TEST_SPAWN':spawn,'TEST_CLOCK':str(clock),'TEST_PACE':'3'},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
srv=start(PORT,DATA,'18,1005',505)
# a second campus, where everybody starts inside the restaurant: rooms stand 200 apart, in the order of the doors
RESTO=[d['key'] for d in json.load(open(ROOT/'packages/map/data/doors.json',encoding='utf-8'))].index('resto');srv2=start(PORT+1000,tempfile.mkdtemp(prefix='pole-'),f'{RESTO*200},1004',1250)
GO="""([x,z])=>new Promise(ok=>{const t0=performance.now(),f=()=>{const g=game,dx=x-g.me.x,dz=z-g.me.z,d=Math.hypot(dx,dz);if(d<.35||performance.now()-t0>9000){g.joy(0,0);return ok(d)}g.setYaw(0,.3);const k=Math.min(1,.35+d/3);g.joy(dx/d*k,dz/d*k);requestAnimationFrame(f)};f()})"""
srv3=start(PORT+2000,tempfile.mkdtemp(prefix='pole-'),'0,1035.5',505) # and a third, where everybody starts at the entrance of ENSIA
VIEW='game.studyUi.view'
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL+'health',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding'];errs=[]
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A])
        def phone(url=URL):
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2 if OUT else 1).new_page();g.set_default_timeout(30000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.continue_() if OUT else r.abort());g.goto(url+'?q=low');g.wait_for_selector('#play:not([disabled])',timeout=60000);return g
        def join(g,how,name):g.tap(how);g.fill('#nick',name);g.tap('#whogo');g.wait_for_function('game.mode=="online"');g.wait_for_timeout(400)
        a,c=phone(),phone()
        check('the title has two modes, and the story below',a.inner_text('#online b')=='Arcade' and a.inner_text('#sim b')=='Simulator' and a.inner_text('#play')=='Play alone',a.inner_text('#tcard')[:120]);shot(a,'1-title')
        a.tap('#sim');check('only schools with lessons are offered',a.locator('#slist button').count()==1 and 'ENSIA' in a.inner_text('#slist') and a.locator('#simnote').is_visible());shot(a,'2-who')
        a.fill('#nick','Student');a.tap('#whogo');a.wait_for_function('game.studyUi.on');join(c,'#online','Walker')
        a.wait_for_selector('#studies:not([hidden])');check('the first time explains the rules',a.locator('#studies li').count()==4);shot(a,'3-intro');a.tap('#studies button');a.wait_for_timeout(400)
        check('energy, money and the next class on the screen','100' in a.inner_text('#studybar .values') and '200 DA' in a.inner_text('#studybar .values') and 'Foundational Mathematics' in a.inner_text('#studybar .next'),a.inner_text('#studybar'));shot(a,'4-walk')
        check('the arcade shows nothing of it',c.locator('#studybar').is_hidden() and not c.evaluate('game.studyUi.on'))
        a.tap('#studybar .values');check('my studies',a.locator('#studies .row').count()>=3);shot(a,'5-studies');a.tap('#studies .soft')
        d=phone();join(d,'#sim','Friend');d.wait_for_selector('#studies:not([hidden])');d.tap('#studies button')
        for g,x,z in((a,13.3,1001.68),(d,13.3,1008.32),(c,13.3,1009.98)):g.evaluate(GO,[x,z]);g.wait_for_function("document.querySelector('#ba').textContent=='Sit'");g.tap('#ba');g.wait_for_function('game.me.sit')
        a.wait_for_function(f'{VIEW}.cls',timeout=90000);shot(a,'6-wait');check('sitting in the right room starts the class',True);check('not for somebody of the arcade on the next seat',c.locator('#classroom').is_hidden())
        a.wait_for_function(f'{VIEW}.cls&&{VIEW}.cls.step=="idea"',timeout=90000);a.wait_for_timeout(500);shot(a,'7-idea');both=[g.evaluate(f'(({{cls}})=>cls&&[cls.step,cls.i,cls.text,cls.here])({VIEW})') for g in(a,d)];check('both hear the same at the same time',both[0]==both[1] and both[0][3]==2,both)
        sent=[];RIGHT={'P is true and Q is false. What is "if P then Q"?':'False','"If it rains, the ground is wet." Which one says the same?':'If the ground is not wet, it does not rain'}
        for i in(1,2):
            a.wait_for_function(f'{VIEW}.cls&&{VIEW}.cls.step=="ask"&&{VIEW}.cls.i=={i}',timeout=40000);q=a.evaluate(f'{VIEW}.cls');sent.append(q)
            if i==1:shot(a,'8-ask')
            a.locator('#classroom .answers button').nth(q['answers'].index(RIGHT[q['text']])).tap();a.wait_for_selector('#classroom .said');check(f'question {i}: right','Right!' in a.inner_text('#classroom .said'),a.inner_text('#classroom'))
            if i==1:a.wait_for_timeout(150);shot(a,'9-said')
        check('the phone never gets the answer with the question',all('said' not in q and 'right' not in json.dumps(q) for q in sent))
        a.wait_for_selector('#studies .big');check('the result','2 of 2' in a.inner_text('#studies'));shot(a,'10-end');a.tap('#studies .soft')
        d.wait_for_selector('#studies .big',timeout=40000);check('no answer is no point','0 of 2' in d.inner_text('#studies'),d.inner_text('#studies'))
        v=a.evaluate(f'{VIEW}.me');check('energy went down, knowledge up, the next class is another',(v['energy'],v['knowledge']['math'],v['slot'],v['next']['room'])==(80,4,1,'Computer lab'),v)
        a.evaluate("game.net.room.send('st',['do','job']);game.net.room.send('st',['money',9999]);game.net.room.send('st',['enroll'])");a.wait_for_timeout(700);check('a changed game cannot ask for money or a semester',a.evaluate(f'[{VIEW}.me.money,{VIEW}.me.semester]')==[200,1])
        a.tap('#ba');a.wait_for_function('!game.me.sit');a.evaluate('game.net.again()');a.wait_for_function('window.game&&game.studyUi&&game.studyUi.on',timeout=60000);check('after a new start of the page everything is there',a.evaluate(f'[{VIEW}.me.slot,{VIEW}.me.energy]')==[1,80])
        rows=[json.loads(r[0]) for r in sqlite3.connect(DATA+'/pole.db').execute('SELECT data FROM student')];check('two students on the server, none for the arcade',len(rows)==2 and sorted(r['slot'] for r in rows)==[1,1],rows)
        e=phone(f'http://localhost:{PORT+1000}/');join(e,'#sim','Hungry');e.wait_for_selector('#studies:not([hidden])');e.tap('#studies button');e.wait_for_selector('#studybar .deeds button')
        check('the restaurant offers a meal and a job',[x.split(' ',1)[1] for x in e.locator('#studybar .deeds button').all_inner_texts()]==['Eat, 10 DA','Wash dishes, +60 DA'],e.inner_text('#studybar'));shot(e,'11-places')
        e.locator('#studybar .deeds button').first.tap();e.wait_for_selector('#studybar .busy');shot(e,'12-busy');e.wait_for_function(f'{VIEW}.me.money==190&&!{VIEW}.me.busy',timeout=30000);check('a meal takes a moment and costs 10 DA',True)
        e.tap('#studybar .values');check('everybody is asked what to change',e.locator('#studies .ideas').is_visible());shot(e,'13-ideas');e.tap('#studies .ideas');check('and can write it',e.evaluate('game.mode')=='panel')
        f=phone(f'http://localhost:{PORT+2000}/');join(f,'#sim','Newcomer');f.wait_for_selector('#studies:not([hidden])');f.tap('#studies button');f.wait_for_function('game.guide.path&&game.guide.mark');f.wait_for_timeout(900);shot(f,'14-arrows')
        check('from the entrance: arrows to a free seat, and the metres on the card',f.evaluate('game.guide.path.length')>2 and ' m' in f.inner_text('#studybar .next') and 'TD classroom' in f.inner_text('#studybar .next'),f.inner_text('#studybar'))
        f.tap('#map');f.wait_for_timeout(500);shot(f,'15-map');f.tap('#bigx');corners=f.evaluate('game.guide.path.slice(1)');opened=0
        for i,c in enumerate(corners):
            f.evaluate(GO,[c['x'],c['z']])
            if f.evaluate('game.guide.shut') and not opened:
                check('a closed door on the way: the card says so, the button opens it','Open the door' in f.inner_text('#studybar .next') and f.inner_text('#ba')=='Open door',[f.inner_text('#studybar .next'),f.inner_text('#ba')]);shot(f,'16-door');f.tap('#ba');f.wait_for_function('!game.guide.shut');opened=1
            left=f.evaluate(GO,[c['x'],c['z']])
        f.wait_for_timeout(300);shot(f,'17-seat');check('the door was closed',opened==1);check('who follows them can sit down',f.inner_text('#ba')=='Sit',[left,f.evaluate('[game.me.x,game.me.z]'),corners])
        f.tap('#ba');f.wait_for_function('game.me.sit');f.wait_for_timeout(400);check('and then the arrows are gone',f.evaluate('game.guide.path')==None)
        check('no page errors',not errs,errs);b.close()
finally:srv.kill();srv2.kill();srv3.kill()
print('\nRESULT:','everything works' if not bad else 'FAILED '+', '.join(bad));sys.exit(bool(bad))
