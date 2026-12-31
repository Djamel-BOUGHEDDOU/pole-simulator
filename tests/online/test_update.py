"""A new version replaces the server while people play: same place, name, health and voice. Also a crash, and a phone with an old page.
Needs a build. Exit code 0 = everything works.

    python tests/online/test_update.py
"""
import json,os,pathlib,re,shutil,socket,subprocess,sys,tempfile,threading,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];DOOR,OLD,NEW,THIRD=2600,2601,2602,2603;URL=f'http://localhost:{DOOR}/';DATA=tempfile.mkdtemp(prefix='pole-');bad=[];logs=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
# the front door, like deploy/gate.conf: new connections go to the version in use, old ones stay where they are
to=[OLD]
def pipe(a,b):
    try:
        while d:=a.recv(65536):b.sendall(d)
    except OSError:pass
    for s in(a,b):
        try:s.shutdown(socket.SHUT_RDWR)
        except OSError:pass
def door():
    l=socket.socket();l.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1);l.bind(('127.0.0.1',DOOR));l.listen(50)
    while True:
        c,_=l.accept()
        try:u=socket.create_connection(('127.0.0.1',to[0]),2)
        except OSError:c.close();continue
        for x in((c,u),(u,c)):threading.Thread(target=pipe,args=x,daemon=True).start()
threading.Thread(target=door,daemon=True).start()
def start(port,client=None):
    f=open(f'{DATA}/{port}.txt','w+',encoding='utf-8');logs.append(f)
    env={**os.environ,'PORT':str(port),'DATA_DIR':DATA}
    if client:env['CLIENT_DIR']=client
    s=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env=env,stdout=f,stderr=subprocess.STDOUT)
    for _ in range(80):
        try:
            if urllib.request.urlopen(f'http://127.0.0.1:{port}/health',timeout=1).status==200:return s
        except Exception:time.sleep(.15)
    raise SystemExit('the server does not start')
def over(port):return json.load(urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{port}/handover',method='POST',headers={'x-inspector':'1'}),timeout=3))['left']
def ago(f,k):
    f.flush();f.seek(0);return k in f.read()
srv=[start(OLD)]
try:
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A]);errs=[];loads=[]
        def join(n,sch):
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,permissions=['microphone']).new_page();g.set_default_timeout(25000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.on('load',lambda:loads.append(n));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL+'?q=lite');g.wait_for_selector('#play:not([disabled])')
            g.click('#online');g.click('[data-k=g][data-v=m]');g.click(f'[data-v={sch}]');g.fill('#nick',n);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
        X=join('Ali','ai');Y=join('Omar','ai')
        X.evaluate("game.joy(0,-1)");X.wait_for_timeout(2500);X.evaluate("game.joy(0,0)");X.wait_for_timeout(600)
        for g in(X,Y):g.evaluate("game.net.voice.setMic('open')")
        talk="[...document.querySelectorAll('*')].length&&game.net.voice.live"
        me=lambda g:g.evaluate('({x:game.net.info.x,z:game.net.info.z,id:game.net.id,t:game.net.info.tick,room:game.net.room.roomId,clock:game.S.t})')
        a0,y0=me(X),me(Y);loads.clear()
        # watches every frame: how long is the phone without a server?
        for g in(X,Y):g.evaluate("""()=>{let last=game.net.info.tick,at=performance.now();window.gap=0;(function f(){const t=game.net.info.tick,n=performance.now();if(t!=last){last=t;gap=Math.max(gap,n-at);at=n}requestAnimationFrame(f)})()}""")
        X.evaluate("game.net.chat(['say','before the update'])");Y.wait_for_function('game.chat.info.lines.length==1')
        srv.append(start(NEW));to[0]=NEW;left=over(OLD);check('the old version hands over both players',left==2,left)
        for g in(X,Y):g.wait_for_function(f"game.net.room.roomId!='{a0['room']}'&&game.net.info.online==2")
        X.wait_for_timeout(1200);a1,y1=me(X),me(Y)
        Y.evaluate("game.net.chat(['say','after it'])");X.wait_for_timeout(500);l=X.evaluate('game.chat.info.lines.map(l=>[l[1],l[3]])');check('the chat goes on',l==[[a0['id'],'before the update'],[y0['id'],'after it']],l)
        check('same place',abs(a0['x']-a1['x'])+abs(a0['z']-a1['z'])<.1 and abs(y0['x']-y1['x'])+abs(y0['z']-y1['z'])<.1,(a0,a1))
        check('same number and name',a0['id']==a1['id'] and X.evaluate("game.net.friends().map(f=>f.name).join()")=='Omar' and Y.evaluate("game.net.friends().map(f=>f.name).join()")=='Ali')
        check('the hour goes on',0<=a1['clock']-a0['clock']<20,(a0['clock'],a1['clock']))
        gap=[round(g.evaluate('gap')) for g in(X,Y)];check('without a server for less than 1.5 s',max(gap)<1500,f'{gap} ms');check('the page did not reload, nobody was told anything',not loads and X.evaluate("game.mode=='online'"),loads)
        X.evaluate("game.joy(0,-1)");X.wait_for_timeout(900);X.evaluate("game.joy(0,0)");X.wait_for_timeout(500);a2=me(X);o=Y.evaluate("game.net.info.others.find(o=>o.name=='Ali')")
        check('walks on, and the other one sees it',abs(a2['x']-a1['x'])+abs(a2['z']-a1['z'])>2 and o and abs(o['x']-a2['x'])+abs(o['z']-a2['z'])<.5,(a2,o))
        X.wait_for_function("game.net.voice.live",timeout=8000);Y.wait_for_function(f"game.net.voice.speaks({a1['id']})",timeout=15000);check('the voice comes back by itself',True)
        for _ in range(30):
            if over(OLD)==0:break
            time.sleep(.1)
        check('the old version is empty',over(OLD)==0);srv[0].kill()
        # the server dies without warning, and starts again
        time.sleep(5.5);a3=me(X);srv[1].kill();time.sleep(1);srv.append(start(THIRD));to[0]=THIRD
        for g in(X,Y):g.wait_for_function(f"game.net.room.roomId!='{a3['room']}'&&game.net.info.online==2",timeout=40000)
        a4=me(X);check('after a crash: back at the same place without a tap',abs(a3['x']-a4['x'])+abs(a3['z']-a4['z'])<1 and not loads,(a3,a4))
        # somebody else's or an invented ticket gives nothing
        r=X.evaluate("""async()=>{try{const s=await fetch('/matchmake/join/campus',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({v:7,name:'Thief',g:'m',sch:'ai',hj:0,av:game.S.av,from:'A'.repeat(24)})});return s.status}catch(e){return String(e)}}""");X.wait_for_timeout(300)
        check('an invented ticket is only a normal visit',r==200 and me(X)['id']==a4['id'],r)
        # an update that old pages do not understand: the page loads the new one and walks on
        four=start(2604);srv.append(four)
        X.route('**/matchmake/**',lambda r:r.fulfill(status=426,content_type='application/json',body='{"code":426,"error":"The game was updated. Reload the page."}') if not loads else r.continue_())
        a5=me(X);to[0]=2604;over(THIRD);X.wait_for_function(f"window.game&&game.net&&game.net.info.others.length&&game.net.room.roomId!='{a5['room']}'");X.wait_for_timeout(500);a6=me(X)
        check('an old page reloads itself and lands on the same place',loads.count('Ali')==1 and abs(a5['x']-a6['x'])+abs(a5['z']-a6['z'])<.1 and a6['id']==a5['id'],(loads,a5,a6))
        old=[f for f in os.listdir(DATA+'/client/assets') if f.endswith('.js')];check('files of older versions stay available',len(old)>2,len(old))
        check('nobody from outside can start a handover',X.evaluate("fetch('/handover',{method:'POST'}).then(r=>r.status)")==404)
        check('no page errors',not errs,errs);b.close()
finally:
    for s in srv:s.kill()
t=''.join((f.flush(),f.seek(0),f.read())[2] for f in logs);check('no server errors',not re.search(r'room error|Error:|EADDR',t),t[-600:] if 'rror' in t else '')
print('\nRESULT:','everything works' if not bad else 'FAILED '+', '.join(bad));sys.exit(bool(bad))
