"""Chat of everybody online: two players, a third who comes later, limits, masks, hide, report, the owner, keys, an update. Needs a build. Exit code 0 = everything works.

    python tests/online/test_chat.py [folder for screenshots]
"""
import json,os,secrets,sys,pathlib,shutil,subprocess,tempfile,time,urllib.error,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2671;URL=f'http://localhost:{PORT}/';bad=[];DATA=tempfile.mkdtemp(prefix='pole-')
ENV={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'ADMIN_HOST':'admin.localhost','TEST_SPAWN':'-20,-44'}
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.wait_for_timeout(300);g.screenshot(path=f'{OUT}/{n}.png')
MAIL,PASS='owner@example.org',secrets.token_urlsafe(15)
def call(path,body=None,cookie='',**h):
    h={'Content-Type':'application/json','X-Forwarded-For':'9.9.9.1','X-Forwarded-Proto':'https','Host':'admin.localhost',**({'Cookie':cookie} if cookie else {}),**{k.replace('_','-'):v for k,v in h.items()}}
    try:r=urllib.request.urlopen(urllib.request.Request(URL+path,data=None if body is None else body.encode(),headers=h),timeout=5)
    except urllib.error.HTTPError as e:r=e
    return r.status,r.read().decode('utf-8','replace'),r.headers
pathlib.Path(DATA,'admin.json').write_text(subprocess.run(['node','--import','tsx','src/admin-keys.ts'],cwd=ROOT/'apps'/'server',env={**ENV,'ADMIN_EMAIL':MAIL,'ADMIN_PASSWORD':PASS},capture_output=True,text=True,encoding='utf-8').stdout)
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env=ENV,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A]);errs=[]
        def page(size=(390,844),touch=True,q='?q=lite'):
            g=b.new_context(viewport={'width':size[0],'height':size[1]},has_touch=touch,is_mobile=touch).new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.on('dialog',lambda d:(errs.append('dialog '+d.message),d.dismiss()));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL+q);g.wait_for_selector('#play:not([disabled])');return g
        def join(n,**k):
            g=page(**k);g.click('#online');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.fill('#nick',n);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');return g
        say=lambda g,t:(g.fill('.ch textarea',t),g.click('.ch .send'))
        def app(g):
            if not g.evaluate('game.chat.isOpen'):g.click('#phoneb');g.click('.apps button:has-text("Chat")')
        away=lambda g:g.click('.put')
        wait=lambda g:g.wait_for_timeout(2100)
        got=lambda g,t:bool(g.wait_for_function('t=>game.chat.info.lines.some(l=>l[3]==t)',arg=t,timeout=4000))
        X=join('Ali');Y=join('Sara')
        app(X);check('nobody has written: the app says what it is for','Nobody has written yet' in X.inner_text('.ch'));shot(X,'empty')
        check('and how many are there','2 online' in X.inner_text('.ch .top'),X.inner_text('.ch .top'))
        T='نتلاقاو قدام الأنسية';say(X,T);check('a message reaches the other phone',got(Y,T))
        check('it shows at the edge while playing',Y.inner_text('#chatline')=='Ali\n'+T,Y.inner_text('#chatline'));check('with a number on the phone button',Y.inner_text('#phoneb em')=='1');shot(Y,'line')
        box=lambda g,s:g.eval_on_selector(s,'e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]}')
        over=lambda r,q:r[0]<q[2] and q[0]<r[2] and r[1]<q[3] and q[1]<r[3]
        r=box(Y,'#chatline');check('covering no button and not the map',not any(over(r,box(Y,s)) for s in('#map','#pause','#phoneb','#micb','#bp','#bw','#bj','#stick','#info')),r)
        check('Arabic from right to left',Y.evaluate("getComputedStyle(document.querySelector('#chatline span')).direction")=='rtl')
        Y.click('#phoneb');check('the app has the number too',Y.inner_text('.apps .chat em')=='1');shot(Y,'home');Y.click('.apps button:has-text("Chat")')
        check('reading takes the number away',Y.evaluate('game.chat.info.unread')==0 and Y.inner_text('.one:not(.mine) .by')=='Ali')
        S='<script>alert(1)</script><img src=x onerror=alert(2)>';say(Y,S);got(X,S);check('a script stays text',X.locator('.wall script,.wall img').count()==0 and S in X.inner_text('.wall'))
        check('mine on the other side',Y.locator('.one.mine').count()==1 and box(Y,'.one.mine .bub')[2]>box(Y,'.one:not(.mine) .bub')[2])
        check('the colour of the map',X.evaluate("getComputedStyle(document.querySelector('.one:not(.mine) .face')).backgroundColor")==X.evaluate("(()=>{const c=['#19c3e8','#e0449a','#ff8a1f','#2fae48','#9a5cf0','#ffd23c'][game.net.friends()[0].id%6],d=document.body.appendChild(document.createElement('i'));d.style.color=c;const v=getComputedStyle(d).color;d.remove();return v})()"))
        say(Y,'too fast');Y.wait_for_function("document.querySelector('.ch .status').textContent.includes('Wait')");check('two at once: wait, and the text is still there',Y.input_value('.ch textarea')=='too fast');shot(Y,'refused')
        wait(X);say(X,'call 05 55 12 34 56 or evil.com/x you putain 😂');M='call [number hidden] or [link hidden] you ****** 😂';check('numbers, links and insults are masked',got(Y,M));check('nothing can be pressed',Y.locator('.wall a').count()==0)
        wait(X);say(X,'again');got(Y,'again');wait(X);say(X,'again');X.wait_for_function("document.querySelector('.ch .status').textContent.includes('just sent')");check('not the same twice',True);X.fill('.ch textarea','')
        # a changed phone sends rubbish
        X.evaluate("for(const m of [null,5,['say',{}],['say','x'.repeat(999)],['say','\\u202e\\u200b'],['report','x'],['say','a','../../x']])game.net.room.send('x',m)");X.wait_for_timeout(400);n=Y.evaluate('game.chat.info.lines.length');check('rubbish is refused',n==4,n)
        wait(X);X.click('.chips .meet');shot(X,'places');names=X.inner_text('.spots');check('places of the campus',all(k in names for k in('ENSIA','Mahelma 3','Main Library','The kiosk')),names);X.click('.spots button:text-is("ENSIA")')
        check('meet me: sent with one tap',got(Y,'Meet me at ENSIA'));shot(X,'chat');shot(Y,'chat_other')
        Y.click('.ch .to');Y.wait_for_timeout(1300);check('the button shows the way',not Y.evaluate('game.phone.isOpen') and 'orange line to ENSIA' in Y.inner_text('#goal'),Y.inner_text('#goal'));shot(Y,'way');Y.click('#map');Y.wait_for_timeout(500);shot(Y,'way_map');Y.click('#bigx')
        # somebody who arrives later
        Z=join('Omar',size=(1366,768),touch=False,q='?q=low');check('later: the history is there, and not counted as new',Z.evaluate('game.chat.info.lines.length')==5 and Z.evaluate('game.chat.info.unread')==0)
        wait(X);say(X,'who is new here?');got(Z,'who is new here?');shot(Z,'laptop_line')
        a=Z.evaluate('[game.me.x,game.me.z]');Z.keyboard.press('c');Z.wait_for_selector('.ch textarea:focus');check('the key opens it, without its letter',Z.input_value('.ch textarea')=='');Z.keyboard.type('wasd we walk and jump m p o c',delay=25);Z.wait_for_timeout(300)
        c=Z.evaluate('[game.me.x,game.me.z]');check('typing moves nobody and opens nothing',abs(a[0]-c[0])+abs(a[1]-c[1])<.01 and Z.evaluate("game.mode=='online'") and Z.input_value('.ch textarea')=='wasd we walk and jump m p o c');shot(Z,'laptop')
        Z.keyboard.press('Enter');check('Enter sends',got(X,'wasd we walk and jump m p o c'));Z.keyboard.press('Escape');check('Esc puts it away',not Z.evaluate('game.phone.isOpen'))
        Z.keyboard.down('w');Z.wait_for_timeout(500);Z.keyboard.press('c');Z.wait_for_timeout(200);d=Z.evaluate('[game.me.x,game.me.z]');Z.keyboard.up('w');Z.wait_for_timeout(500);e=Z.evaluate('[game.me.x,game.me.z]');Z.keyboard.press('Escape');Z.wait_for_timeout(400);f=Z.evaluate('[game.me.x,game.me.z]');check('opening it while walking stops the player',abs(d[0]-c[0])+abs(d[1]-c[1])>.5 and abs(e[0]-f[0])+abs(e[1]-f[1])<.05,(c,d,e,f))
        # report and hide
        wait(Z);Z.keyboard.press('c');say(Z,'something ugly');got(X,'something ugly');got(Y,'something ugly');Z.keyboard.press('Escape')
        app(Y)
        for g in(X,Y):g.locator('.one:has-text("something ugly") .dots').click();g.wait_for_timeout(150);g==Y and shot(Y,'actions');g.click('.acts button:has-text("Report")');g==Y and shot(Y,'reasons');g.click('.rsp [data-why=words]')
        Y.click('.acts button:has-text("Hide")');check('hidden: all of theirs is gone','ugly' not in Y.inner_text('.wall') and 'wasd' not in Y.inner_text('.wall'))
        wait(Z);Z.keyboard.press('c');say(Z,'can you hear me');got(X,'can you hear me');Y.wait_for_timeout(300);check('and stays hidden','hear me' not in Y.inner_text('.wall'));Y.click('.ch .gear');shot(Y,'settings');Y.click('.who button');Y.click('.cap button');check('until I show them again','hear me' in Y.inner_text('.wall'))
        # the keyboard of a phone, as the browser tells it
        X.focus('.ch textarea');X.evaluate("Object.defineProperty(visualViewport,'height',{value:500,configurable:true});visualViewport.dispatchEvent(new Event('resize'))");X.wait_for_timeout(200);r=box(X,'.ch textarea');s=X.evaluate("[document.querySelector('#view').clientHeight,innerHeight]");check('the keyboard does not cover the box, the world keeps its size',r[3]<=500 and s==[844,844],(r,s));X.fill('.ch textarea','I am coming, wait for me. '*6);shot(X,'keyboard')
        X.fill('.ch textarea','');X.evaluate("delete visualViewport.height;document.activeElement.blur()");X.wait_for_timeout(200);check('and it goes back',not X.evaluate("document.querySelector('#phone').classList.contains('typing')"))
        # switched off
        X.click('.ch .gear');X.click('#chatshow');X.click('.cap button');away(X);say(Y,'do you see this?');got(X,'do you see this?');X.wait_for_timeout(200);check('switched off: no line, the number stays',X.inner_text('#chatline')=='' and X.inner_text('#phoneb em')=='1');app(X);X.click('.ch .gear');X.click('#chatshow');X.click('.cap button');away(X)
        # the owner
        check('strangers and buttons without the header are refused',call('inspector/chat')[0]==401 and call('inspector/chat/remove/1','{}')[0]==401);k=call('inspector/login',json.dumps({'email':MAIL,'password':PASS}))[2]['Set-Cookie'].split(';')[0]
        d=json.loads(call('inspector/chat',cookie=k)[1]);q=d['reports'];check('the owner sees what was reported and how often, not by whom',len(q)==1 and q[0]['text']=='something ugly' and q[0]['times']==2 and q[0]['name']=='Omar' and 'Sara' not in json.dumps(d) and 'Ali' not in json.dumps(d),d)
        check('no button without the header',call(f"inspector/chat/remove/{q[0]['id']}",'{}',cookie=k)[0]==403)
        cx=b.new_context(viewport={'width':390,'height':844},extra_http_headers={'X-Forwarded-For':'9.9.9.3','X-Forwarded-Proto':'https'});i=cx.new_page();i.on('dialog',lambda d:d.accept());i.on('pageerror',lambda e:errs.append(str(e)[:300]));i.goto(f'http://admin.localhost:{PORT}/');i.fill('#e',MAIL);i.fill('#p',PASS);i.click('button');i.wait_for_selector('#chat [data-chat]');i.locator('#chat-h').scroll_into_view_if_needed();i.evaluate("document.querySelector('#chat-h').scrollIntoView()");shot(i,'inspector')
        i.click('[data-chat=remove]');X.wait_for_function("!game.chat.info.lines.some(l=>l[3]=='something ugly')");check('removed for everybody',True);i.click('[data-chat=mute]');Z.wait_for_function('game.chat.info.state==2');check('stopped: the box is gone, and it says why',Z.is_hidden('.ch form') and 'cannot write' in Z.inner_text('.ch .status'));shot(Z,'muted')
        Z.evaluate("game.net.room.send('x',['say','I write anyway'])");X.wait_for_timeout(400);check('also for a changed phone',not X.evaluate("game.chat.info.lines.some(l=>l[3]=='I write anyway')"))
        i.wait_for_selector('[data-chat=allow]');shot(i,'inspector_after');i.click('[data-chat=allow]');Z.wait_for_function('game.chat.info.state==0');check('and allowed again',Z.is_visible('.ch form'));Z.keyboard.press('Escape');cx.close()
        # Loup-Garou: open while people wait, closed in the match
        X.wait_for_selector('#wolfjoin:not([hidden])');X.click('#wolfjoin');X.wait_for_selector('#chatb:visible');wait(Y);say(Y,'I come and play too');X.wait_for_selector('#chatline div');shot(X,'wolf_lobby');X.click('#chatb');X.wait_for_selector('.ch form:visible');wait(X);say(X,'sit down, we start');check('in the circle, before the match: open',got(Y,'sit down, we start'));shot(X,'wolf_app');away(X)
        X.click('#wolf .now');X.wait_for_function('game.chat.info.state==1',timeout=15000);check('in the match: closed',X.is_hidden('#chatb'));wait(Y);say(Y,'the wolf is Omar');Y.wait_for_timeout(500);X.evaluate("game.net.room.send('x',['say','it is me'])");X.wait_for_timeout(300)
        check('nothing goes in or out',not X.evaluate("game.chat.info.lines.some(l=>l[3].includes('wolf is'))") and not Y.evaluate("game.chat.info.lines.some(l=>l[3]=='it is me')"));shot(X,'wolf_match')
        X.click('#wolf .out');X.wait_for_function("game.chat.info.lines.some(l=>l[3]=='the wolf is Omar')");X.wait_for_timeout(300);check('whoever leaves reads what they missed',X.inner_text('#phoneb em')!='')
        # inside, and on a small phone
        W=join('Lina with a lon',size=(320,568));app(W);shot(W,'small');say(W,'صباح الخير everybody, on se voit à 5h قدام المكتبة 👨‍👩‍👧');check('mixed text arrives whole',got(X,'صباح الخير everybody, on se voit à 5h قدام المكتبة 👨‍👩‍👧'));shot(W,'small_mixed');check('fits a small phone',W.evaluate("document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.ch .bub,.ch form')].every(e=>e.getBoundingClientRect().right<=innerWidth)"))
        app(X);shot(X,'full')
        # alone
        G=page();G.click('#play');G.click('[data-v=ai]');G.click('#whogo');G.wait_for_function("game.mode!='title'")
        for _ in range(6):
            if G.is_visible('#talk'):G.click('#talk')
        G.click('#phoneb');G.click('.apps button:has-text("Chat")');check('alone: it needs Play online','Play online' in G.inner_text('.ch') and G.locator('.ch textarea').count()==0);shot(G,'alone');G.click('.ch .main');G.wait_for_selector('#online:visible');check('and the button leads there',True)
        logs=''.join(f.read_text(encoding='utf-8') for f in pathlib.Path(DATA,'logs').glob('*'));check('what people write is not in the logs',all(t not in logs for t in('ugly','hear me','ENSIA','Meet me','الأنسية')) and 'chat mute' in logs)
        time.sleep(5.5);f=pathlib.Path(DATA,'chat.json').read_text(encoding='utf-8');check('kept for an update, without an address','hear me' in f and '127.0.0.1' not in f and '::1' not in f)
        check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:]);shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
