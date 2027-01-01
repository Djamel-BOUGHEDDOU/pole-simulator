"""Games at the tables: Domino alone and with two players, cheats refused, hands kept secret. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_tables.py [solo|online] [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];A=sys.argv[1:];P=('solo','online');PARTS=[a for a in A if a in P] or list(P);OUT=next((a for a in A if a not in P),None);bad=[]
PORT=int(os.environ.get('TABLES_PORT','2613'));URL=f'http://localhost:{PORT}/?q='+os.environ.get('QUALITY','low');DATA=tempfile.mkdtemp(prefix='pole-tables-')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
flags=['--mute-audio','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
def page(p,h=844):
    b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
    g=b.new_context(viewport={'width':390,'height':h},has_touch=True,is_mobile=True,permissions=['microphone']).new_page();g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
def until(g,js,s=6):
    t=time.time()
    while time.time()-t<s:
        v=g.evaluate(js)
        if v:return v
        g.wait_for_timeout(40)
HERE='game.tableUi.state?.here';V=HERE+'.view';MINE=f"{HERE}?.turns.includes({HERE}.seat)"
# alone, the rest of the match without waiting: the same messages as the board sends
FAST="""()=>{for(let i=0;i<1e5;i++){const n=game.tables.news('me',true),h=n.here,v=h.view;if(h.phase!='play')return game.tableUi.update(JSON.parse(JSON.stringify(n)));if(h.turns.includes(h.seat))game.tables.message('me',{},['move',v.must?[v.must]:['play',v.can[0].tile,v.can[0].sides&2?1:0]]);else game.tables.step(.5)}}"""
hp=lambda g:g.evaluate('({x:game.me.x,z:game.me.z})')
def turn(g,tag='x'):
    """One move with the fingers, the way a player does it."""
    if g.query_selector('.domino .act .big'):g.click('.domino .act .big');return 'draw'
    b=g.query_selector('.domino .hand .fits')
    if not b:return None
    b.click(timeout=1500)
    e=g.query_selector('.domino .act .end')
    if e:tag!='x' and shot(g,f'{tag}_ends');e.click(timeout=1500);return 'end'
    return 'play'
def match(gs,secs,until_=lambda:False,tag=None):
    t=time.time();n=0;kinds=set()
    while time.time()-t<secs and not until_():
        for i,g in enumerate(gs):
            if g.evaluate(MINE):
                was=g.evaluate(f'JSON.stringify({V})')
                if tag and n%4==0:g.wait_for_timeout(300);shot(g,f'{tag}_turn_{n}_{i}')
                try:k=turn(g,tag)
                except Exception:k=None
                if k:
                    kinds.add(k);n+=1
                    until(g,f"JSON.stringify({V})!={was!r}" if "'" not in was else 'true',2)
        if gs[0].evaluate(f'!!{V}?.result') and tag and 'result' not in kinds:kinds.add('result');gs[0].wait_for_timeout(400);shot(gs[0],f'{tag}_result')
        gs[0].wait_for_timeout(60)
    return n,kinds
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'FIGHTS':'everywhere','TEST_SPAWN':'-42.5,-45.4','DATA_DIR':DATA},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(100):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        if 'solo' in PARTS:
            g=page(p);g.click('#play');g.click('[data-v=ai]');g.click('#whogo');g.click('#talk');g.click('#talk')
            g.evaluate("game.me.x=game.TABLES[0].x+1;game.me.z=game.TABLES[0].z+4.6;game.S.t=660;game.setYaw(.35,.3)");g.wait_for_selector('#tablejoin:not([hidden])');g.wait_for_timeout(900);shot(g,'solo_0_near');check('only one button to sit down',g.is_hidden('#wolfjoin'))
            g.click('#tablejoin');g.wait_for_selector('#table:not([hidden])');g.wait_for_timeout(700);check('you sit on a stool',g.evaluate("game.mode=='table'&&Math.hypot(game.me.x-game.TABLES[0].x,game.me.z-game.TABLES[0].z)<game.TABLE.ring+.1"));shot(g,'solo_1_lobby')
            seats=lambda:g.evaluate(HERE+'.seats.length');bodies=lambda:g.evaluate("game.people.filter(c=>c.st=='wolf'&&Math.hypot(c.x-game.TABLES[0].x,c.z-game.TABLES[0].z)<3).length")
            check('the computer sits on the free seats',(seats(),bodies())==(4,3),(seats(),bodies()))
            g.click('[aria-label="Fewer people"]');g.click('[aria-label="Fewer people"]');g.wait_for_timeout(200);check('you choose how many people',(seats(),bodies())==(2,1) and g.is_disabled('[aria-label="Fewer people"]'),(seats(),bodies()))
            small=[g.evaluate("""()=>[...document.querySelectorAll('#table button')].filter(b=>b.offsetParent&&(b.offsetHeight<44||b.offsetWidth<44)).map(b=>b.className+b.textContent)""")]
            g.click('#table .how');g.wait_for_timeout(350);shot(g,'solo_2_rules');g.click('#table .rules .big');t0=g.evaluate('game.S.t');g.click('#table .lobby .big');g.wait_for_selector('.domino .hand .tile');check('seven tiles in the hand',g.locator('.domino .hand .tile').count()==7);small.append(g.evaluate("""()=>[...document.querySelectorAll('#table button')].filter(b=>b.offsetParent&&(b.offsetHeight<44||b.offsetWidth<44)).map(b=>b.className+b.textContent)"""));check('every button is large enough for a thumb',not any(small),small)
            n,kinds=match([g],100,lambda:g.evaluate(f'!!{V}?.result'),'solo');check('a round to its end with two',bool(until(g,f'!!{V}?.result',3)),(n,kinds));g.wait_for_timeout(400);shot(g,'solo_3_result')
            check('school time waits while you play',g.evaluate('game.S.t')-t0<3)
            fits=g.evaluate("""()=>{const f=document.querySelector('.domino .felt').getBoundingClientRect();return[...document.querySelectorAll('.domino .felt>.tile')].every(t=>{const r=t.getBoundingClientRect();return r.left>=f.left&&r.right<=f.right&&r.top>=f.top&&r.bottom<=f.bottom})}""");check('the whole chain is on the screen',fits)
            check('the next round follows',bool(until(g,f'{V}?.round==2',12)));g.click('#table .out');g.wait_for_selector('#table',state='hidden');g.wait_for_timeout(300);check('you can get up',g.evaluate("game.mode=='play'&&!game.me.sit"),hp(g));check('nobody stays behind',bodies()==0)
            x=hp(g);g.evaluate('game.joy(1,0)');g.wait_for_timeout(600);g.evaluate('game.joy(0,0)');y=hp(g);check('and walk again',abs(x['x']-y['x'])+abs(x['z']-y['z'])>.5,(x,y))
            g.evaluate('game.me.x=game.TABLES[0].x+1;game.me.z=game.TABLES[0].z+4');g.wait_for_selector('#tablejoin:not([hidden])');g.click('#tablejoin');g.wait_for_selector('.domino .hand .tile');check('and come back to the same match',g.evaluate(f'{V}.round')>=2)
            g.evaluate(FAST);n=g.evaluate(HERE+'.view.round');until(g,f"{HERE}.phase=='end'");check('a whole match ends',g.evaluate(f"{HERE}.phase=='end'"),n)
            g.wait_for_timeout(900);shot(g,'solo_4_last_move');g.wait_for_selector('#table .over:not([hidden])');g.wait_for_timeout(400);shot(g,'solo_5_places');g.click('#table .over .big');check('the next match starts at once',bool(until(g,f"{HERE}.match==2&&{HERE}.phase=='play'")))
            check('no page errors, alone',not g.errs,g.errs);g.context.browser.close()
        if 'online' in PARTS:
            gs=[]
            for n,s in(('Ali','ai'),('Omar','math')):
                g=page(p);g.click('#online');g.click(f'[data-v={s}]');g.fill('#nick',n);g.click('#whogo');g.wait_for_function('game.net&&game.tableUi.state');gs.append(g)
            a,b=gs;a.evaluate("game.net.table(['join',2])");a.wait_for_timeout(500);check('nobody joins from far away',not a.evaluate(HERE))
            for g in gs:g.wait_for_selector('#tablejoin:not([hidden])')
            a.wait_for_timeout(700);shot(a,'online_0_near');a.click('#tablejoin');a.wait_for_selector('#table:not([hidden])');b.wait_for_timeout(700);shot(b,'online_1_friend_sits');check('the button says who waits','1 player' in b.inner_text('#tablejoin'),b.inner_text('#tablejoin'))
            check('Omar sees Ali sit',bool(until(b,"game.people.some(p=>p.name=='Ali'&&p.act==21)")));b.click('#tablejoin');b.wait_for_selector('#table:not([hidden])');a.wait_for_timeout(500);check('both sit at the same table',a.evaluate(HERE+'.seats.filter(s=>s.human).length')==2);shot(a,'online_2_lobby');shot(b,'online_2_lobby_b')
            check('only the first one chooses',a.locator('#table .step button').count()==2 and b.locator('#table .step button').count()==0);b.evaluate("game.net.table(['setup','domino',2])");b.wait_for_timeout(400);check('and the server refuses the others',a.evaluate(HERE+'.seats.length')==4)
            for g in gs:g.evaluate("game.net.voice.setMic('hold')")
            FREE="()=>['#say','#micb'].every(i=>{const e=document.querySelector(i);if(!e||e.hidden)return 0;const r=e.getBoundingClientRect();return[.1,.5,.9].every(k=>e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height*k)))})"
            check('the voice buttons stay free to press',bool(until(a,f'({FREE})()')));shot(a,'online_3_voice')
            a.click('#table .lobby .big');b.wait_for_selector('.domino .hand .tile');at=[hp(g) for g in gs]
            for g in gs:g.evaluate("()=>{const r=game.net.room;game.joy(0,-1);r.send('i',[1e6,0,100,1]);r.send('f',0);r.send('b');r.send('c');r.send('h');r.send('g',['join']);r.send('o','burger');r.send('k','garantita')}")
            a.wait_for_timeout(700);[g.evaluate('game.joy(0,0)') for g in gs];check('nobody walks, fights, rides or orders from a stool',all(abs(x['x']-y['x'])+abs(x['z']-y['z'])<.1 for x,y in zip(at,[hp(g) for g in gs])) and all(g.evaluate("game.mode=='table'&&!game.net.coming") for g in gs))
            # cheats: tiles of others, tiles that do not fit, moves out of turn, rubbish
            until(b,'false',.5);hands=[set(g.evaluate(V+'.hand')) for g in gs];check('two different hands',not hands[0]&hands[1])
            for g,o in((a,b),(b,a)):
                known=g.evaluate(f"JSON.stringify({HERE})");theirs=o.evaluate(V+'.hand');v=g.evaluate(V);seen=set(v['hand'])|{c['tile'] for c in v['can']}|{int(''.join(sorted(f'{t:02d}'))) for t in v['chain']};check('the hand of the other never arrives',not seen&set(theirs) and '"hands"' not in known and not v['result'])
            before=a.evaluate(V+'.counts');idle=b if a.evaluate(MINE) else a;idle.evaluate("""()=>{const r=game.net.room,h=game.tableUi.state.here.view.hand;for(const t of h)for(const s of[0,1])r.send('t',['move',['play',t,s]]);r.send('t',['move',['draw']]);r.send('t',['move',['pass']]);r.send('t',['move',null]);r.send('t',['move',{}]);r.send('t',[]);r.send('t',['setup','domino',2]);r.send('t',['x'])}""");idle.wait_for_timeout(400)
            me=idle.evaluate(HERE+'.seat');late=idle.evaluate(V+'.counts');check('moves out of turn are refused',idle.evaluate(MINE) or late[me]==before[me],(before,late))
            for g in gs:
                if until(g,MINE,30):
                    s=g.evaluate(HERE+'.seat');h=g.evaluate(V+'.hand');g.evaluate("""()=>{const r=game.net.room,v=game.tableUi.state.here.view,fit=new Map(v.can.map(c=>[c.tile,c.sides]));for(let t=0;t<67;t++)for(const s of[0,1])if(!((fit.get(t)||0)&(s?2:1)))r.send('t',['move',['play',t,s]]);if(!v.must)r.send('t',['move',['draw']])}""");g.wait_for_timeout(500);check('tiles that do not fit are refused',g.evaluate(V+'.hand')==h and g.evaluate(MINE));turn(g)
            # the line is cut and comes back
            seat=b.evaluate(HERE+'.seat');b.evaluate("game.net.room.connection.close()");check('the computer plays while the line is cut',bool(until(a,f'{HERE}.seats[{seat}].away',8)));check('and gives the seat back',bool(until(a,f'!{HERE}.seats[{seat}].away&&{HERE}.seats[{seat}].human',20)))
            n,kinds=match(gs,110,lambda:a.evaluate(f'!!{V}?.result'),'online');check('a round to its end, with fingers',bool(until(a,f'!!{V}?.result',4)),(n,kinds))
            b.evaluate("game.net.table(['leave'])");b.wait_for_selector('#table',state='hidden');check('one leaves, the match goes on',bool(until(a,f'!{HERE}.seats[{seat}].human')) and a.evaluate(HERE+'.phase')!='lobby');b.wait_for_selector('#tablejoin:not([hidden])');b.click('#tablejoin');ended=a.evaluate(HERE+'.phase')=='end';check('and takes the same seat again',until(b,f'{HERE}?.seat==={seat}') is True or ended,'the match was over' if ended else '')
            b.context.browser.close();check('a closed page is replaced by the computer',bool(until(a,f'!{HERE}.seats[{seat}].human||{HERE}.seats[{seat}].away',10)));check('no page errors, online',not a.errs and not b.errs,a.errs+b.errs);a.context.browser.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-900:] if 'rror' in o else '');shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
