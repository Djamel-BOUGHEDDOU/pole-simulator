"""One player knocks out three others: two ambulances, and a nurse on a bicycle for the third. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_nurses.py [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import json,os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];PORT=2597;URL=f'http://localhost:{PORT}/?q='+os.environ.get('LEVEL','low');OUT=sys.argv[1] if len(sys.argv)>1 else None;bad=[]
DATA=tempfile.mkdtemp(prefix='pole-nurses-')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'FIGHTS':'everywhere','TEST_RESCUE':'1','TEST_SPAWN':'-20,-24','DATA_DIR':DATA},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
def join(b,name,girl,school):
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);g=c.new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]))
    g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');g.click('#online')
    g.click(f'[data-k=g][data-v={"mf"[girl]}]');g.click(f'[data-v={school}]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function("game.net&&game.net.info.others.length");return g
HURT='game.net.hurt';VANS="game.vans.vans.map(v=>({x:v.x,z:v.z,act:v.act,seen:v.g.visible,sound:!!v.sound}))"
MEDICS="game.net.info.others.filter(o=>o.kind=='medic').length"
def shot(g,n,at=None):
    if not OUT:return
    if at:g.evaluate("([x,z])=>game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.32)",at);g.wait_for_timeout(500)
    g.screenshot(path=f'{OUT}/{n}.png')
def until(g,js,s):
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate(js)
        if v:return v
        g.wait_for_timeout(60)
try:
    if OUT:os.makedirs(OUT,exist_ok=True)
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        # every phone gets its own browser, and a covered window must keep drawing
        flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
        new=lambda:p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        A=join(new(),'Ali',0,'ai');X=[join(new(),n,0,'math') for n in('Omar','Sami','Nadir')]
        NURSE="game.net.info.others.filter(o=>o.kind=='nurse')";N="(()=>{const l=game.people.filter(p=>p.bike&&p.st=='net');return l.length&&l[0].x?{x:l[0].x,z:l[0].z,act:l[0].act,sp:l[0].sp}:0})()"
        A.wait_for_timeout(5500);t=time.time();down=lambda g:(g.evaluate(HURT) or [6,0])[1]==1
        # who is hit flies a little: walk to the nearest who still stands
        for g in X:
            for _ in range(40):
                if down(g):break
                A.evaluate("([x,z])=>{const d=Math.hypot(x-game.me.x,z-game.me.z);game.setYaw(Math.atan2(game.me.x-x,game.me.z-z),.3);game.joy(0,d>2?-.6:0)}",g.evaluate('[game.net.info.x,game.net.info.z]'));A.click('#bw');A.wait_for_timeout(420)
        A.evaluate('game.joy(0,0)');out=[down(g) for g in X];check('three people are on the ground together',all(out),(out,round(time.time()-t)))
        v=until(A,N,12);check('a nurse comes on a bicycle',bool(v),v);far=v and min(((v['x']-p[0])**2+(v['z']-p[1])**2)**.5 for p in[g.evaluate('[game.me.x,game.me.z]') for g in X]);check('from far, riding',v and far>25 and v['act']==1,far and round(far))
        for _ in range(60):
            v=A.evaluate(N)
            if v and ((v['x']-A.evaluate('game.me.x'))**2+(v['z']-A.evaluate('game.me.z'))**2)**.5<16:break
            A.wait_for_timeout(100)
        v and shot(A,'1-riding',[v['x'],v['z']])
        k=until(A,f"(()=>{{const v={N};return v&&v.act==13?v:0}})()",25);check('gets off and treats the person, alone',bool(k),k);A.wait_for_timeout(900);k and shot(A,'2-care',[k['x'],k['z']])
        for g in X:
            p=k and g.evaluate('[game.me.x,game.me.z]')
            if k and abs(p[0]-k['x'])+abs(p[1]-k['z'])<4:shot(g,'2-care-close',[k['x'],k['z']])
        print('    on the screen:',[g.inner_text('#goal').replace('\n',' | ') for g in X])
        u=until(A,f"(()=>{{const v={N};return v&&v.act==12?v:0}})()",9);n=sum(not g.evaluate(HURT) for g in X);check('the person is up again',bool(u) and n>=1,n);u and shot(A,'3-up',[u['x'],u['z']])
        for _ in range(140):
            if not any(g.evaluate(HURT) for g in X):break
            A.wait_for_timeout(500)
        check('everybody is up',not any(g.evaluate(HURT) for g in X),f'{time.time()-t:.0f} s after the first punch')
        check('the nurse rides away and is gone',until(A,f'!{NURSE}.length',45))
        check('no page errors',not any(g.errs for g in[A,*X]),[g.errs for g in[A,*X]])
    L=[json.loads(l) for f in pathlib.Path(DATA,'logs').glob('*.jsonl') for l in f.read_text(encoding='utf-8').splitlines()];E=[l['event'] for l in L]
    check('the server log has it',all(k in E for k in('join','out','up')) and 'error' not in E,sorted(set(E)))
finally:
    srv.kill();out=srv.communicate()[0];check('no server errors','rror' not in out,out[-900:] if 'rror' in out else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
