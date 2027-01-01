"""Voices of players who are close, with the pretend microphone of the browser (a beep every second). Nothing is played aloud.
Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_voice.py [folder for screenshots]
GPU=1 uses the real graphics chip, which is faster.
"""
import json,os,re,sys,pathlib,socket,ssl,subprocess,time,urllib.error,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2606;DOOR=2607;URL=f'http://localhost:{PORT}/';bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
def until(g,js,s=12):
    try:g.wait_for_function(js,timeout=s*1000);return True
    except Exception:return False
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'SECURE_PORT':str(DOOR),'ICE_SERVERS':'[]','FIGHTS':'everywhere','TEST_SPAWN':'-20,-28'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(f'https://localhost:{DOOR}/',timeout=1,context=ssl._create_unverified_context());break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A0=['--mute-audio','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu','--ignore-gpu-blocklist',*A0]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A0])
        errs=[]
        def join(name,url=URL,wait=True):
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,ignore_https_errors=True).new_page();g.set_default_timeout(30000)
            g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.on('console',lambda m:m.type in('error','warning') and 'voice' in m.text and errs.append(m.text[:300]));g.route('**/fonts.*/**',lambda r:r.abort())
            g.goto(url+'?q=lite');g.wait_for_selector('#play:not([disabled])');g.click('#online');g.click('[data-v=ai]');g.fill('#nick',name);g.click('#whogo');g.wait_for_function('game.voiceUi')
            return g
        A=join('Amina');B=join('Bilal');a,bb=[g.evaluate('game.net.id') for g in(A,B)]
        V='game.net.voice';heard=f'{V}.speaks({a})';vol=f'({V}.peers[0]||{{}}).volume'
        check('the microphone is off at the start',A.evaluate(V+'.mic')=='off' and A.is_hidden('#say'))
        check('two players who are close get connected',until(A,V+".peers[0]?.state=='connected'") and until(B,V+".peers[0]?.state=='connected'"),(A.evaluate(V+'.peers'),B.evaluate(V+'.peers')))
        B.wait_for_timeout(1300);check('nothing is heard while the microphone is off',not B.evaluate(heard) and B.evaluate(V+'.peers[0].level')<.001)
        A.click('#micb');shot(A,'voice_sheet');A.click('#vmic [data-m=hold]');A.wait_for_selector('#say:visible');A.click('#voice .go')
        B.wait_for_timeout(1300);check('hold to talk: silent until the button is held',not B.evaluate(heard) and not A.evaluate(V+'.live'))
        x=A.locator('#say').bounding_box();A.mouse.move(x['x']+30,x['y']+30);A.mouse.down()
        check('held: the other one hears the voice',until(B,heard),B.evaluate(V+'.peers'));check('and sees who is speaking',until(B,"document.querySelector('#speaking').textContent=='Amina'"));shot(B,'voice_hears');shot(A,'voice_talks')
        A.mouse.up();check('released: silent again',until(A,f'!{V}.live',2) and until(B,'!'+heard,4))
        for w,h in((390,844),(360,640),(320,568),(844,390)):
            A.set_viewport_size({'width':w,'height':h});A.wait_for_timeout(250);shot(A,f'voice_buttons_{w}')
            l=A.evaluate("[...document.querySelectorAll('#hud button,#stick,#map')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility!='hidden').map(e=>{const r=e.getBoundingClientRect();return[e.id,r.left,r.top,r.right,r.bottom]})")
            o=[(a[0],b[0]) for i,a in enumerate(l) for b in l[i+1:] if min(a[3],b[3])-max(a[1],b[1])>1 and min(a[4],b[4])-max(a[2],b[2])>1]
            check(f'no button covers another at {w}x{h}',not o and {'say','bw','bp'}<={x[0] for x in l},(o,[x[0] for x in l]))
        A.set_viewport_size({'width':390,'height':844})
        A.click('#micb');A.click('#vmic [data-m=open]');A.click('#voice .go');check('always on: heard without holding',until(B,heard))
        B.click('#micb');B.click('#vlist button');check('mute one player',B.evaluate(vol)==0 and not B.evaluate(heard) and 'muted' in B.inner_text('#vlist'));shot(B,'voice_muted')
        B.click('#vall [data-a="0"]');check('unmute everybody',until(B,vol+'>0') and until(B,heard))
        B.click('#vall [data-a="1"]');check('mute all of them',B.evaluate(vol)==0);B.click('#vall [data-a="0"]')
        B.click('#vhear [data-h="0"]');check('hear nobody',until(B,f'!{V}.peers.length') and until(A,f'!{V}.peers.length'))
        B.click('#vhear [data-h="1"]');check('hear again',until(B,heard));B.click('#voice .go')
        # both ways at once
        B.click('#micb');B.click('#vmic [data-m=open]');B.click('#voice .go');check('both speak, both hear',until(A,f'{V}.speaks({bb})') and until(B,heard))
        near=B.evaluate(vol);A.evaluate('game.joy(0,1)');check('quieter from further away',until(B,f'{vol}<{near}*.6&&{vol}>0',15),(near,B.evaluate(vol)))
        # something may stand in the way: a step to the side, then on
        gone=0;at=None
        for i in range(30):
            gone=until(B,f'!{V}.peers.length',1)
            if gone:break
            q=A.evaluate('[game.me.x,game.me.z]')
            if at and abs(q[0]-at[0])+abs(q[1]-at[1])<1:print('    blocked at',[round(v,1) for v in q]);A.evaluate(f'game.joy({1 if i%4<2 else -1},.2)');A.wait_for_timeout(700);A.evaluate('game.joy(0,1)')
            at=q
        d=B.evaluate('game.net.near()[0].distance');A.evaluate('game.joy(0,0)');check('cut off beyond 110 m',gone and 108<d<124,d)
        B.evaluate("window.got=[];game.net.room.onMessage('v',m=>got.push(m))");A.evaluate(f"game.net.room.send('v',['sig',{bb},{{type:'offer',sdp:'v=0'}}]);game.net.room.send('v',{{a:1}});game.net.room.send('v',['sig',99999,{{ice:'x',mid:'0'}}])")
        B.wait_for_timeout(700);check('a changed phone cannot call somebody who is far',B.evaluate('got.length')==0,B.evaluate('got'))
        A.evaluate('game.joy(0,-1)');ok=until(B,V+'.peers.length',25);A.evaluate('game.joy(0,0)');check('coming back connects again',ok and until(B,heard))
        # moderation
        B.evaluate("window.got=[]");B.click('#micb');B.click('#vlist button:nth-of-type(2)');B.click('.rsp [data-why=noise]');B.click('#voice .go');B.wait_for_timeout(300)
        ctx=ssl._create_unverified_context()
        def post(h,url=URL):
            try:return urllib.request.urlopen(urllib.request.Request(url+f'inspector/remove/{a}',method='POST',headers=h),timeout=5,context=ctx if url[4]=='s' else None).status
            except urllib.error.HTTPError as e:return e.code
        R=lambda:json.loads(urllib.request.urlopen(URL+'inspector/respect',timeout=5).read())['reports']
        D=lambda:json.loads(urllib.request.urlopen(URL+'inspector/data',timeout=5).read())
        check('a report reaches the inspector',[(r['by'],r['about'],r['where']) for r in R()]==[('Bilal','Amina','voice')],R())
        check('nobody else can remove a player',post({})==403 and post({'x-inspector':'1'},f'https://localhost:{DOOR}/')==404 and A.evaluate(V+'.mic')=='open')
        check('the owner removes a player from the voice chat',post({'x-inspector':'1'})==200 and until(A,f"{V}.banned&&{V}.mic=='off'") and until(B,f'!{V}.peers.length'))
        A.evaluate("game.net.room.send('v',['on',1])");B.wait_for_timeout(700);check('and they stay out',B.evaluate(V+'.peers.length')==0 and next(x for x in D()['players'] if x['id']==a)['voice']=='removed')
        for g in(A,B):g.context.close()
        # the address for phones
        s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)
        try:s.connect(('192.0.2.1',9));ip=s.getsockname()[0]
        except OSError:ip=None
        s.close()
        if ip:
            C=join('Https',f'https://{ip}:{DOOR}/');C.click('#micb');C.click('#vmic [data-m=open]');check('the https address gives the microphone',until(C,V+".mic=='open'"));C.context.close()
            C=join('Http',f'http://{ip}:{PORT}/');C.click('#micb');C.click('#vmic [data-m=open]');check('the http address says why not',until(C,"/https/.test(document.querySelector('#toast').textContent)") and C.evaluate(V+'.mic')=='off');shot(C,'voice_http');C.context.close()
        else:print('--   no network: the phone addresses were not tried')
        check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-900:] if 'rror' in o else '')
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
