"""Plays Loup-Garou in the circle, alone and with two players. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_wolf.py [solo|online] [folder for screenshots]
The parts are independent and can run at the same time. GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import os,sys,pathlib,subprocess,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];A=sys.argv[1:];P=('solo','online');PARTS=[a for a in A if a in P] or list(P);OUT=next((a for a in A if a not in P),None);bad=[]
PORT=2593 if PARTS==['solo'] else 2594;URL=f'http://localhost:{PORT}/?q='+os.environ.get('QUALITY','low')
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i);ok or bad.append(n)
flags=['--mute-audio','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-features=CalculateNativeWinOcclusion','--ignore-gpu-blocklist']
def page(p):
    b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
    g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.add_init_script("window.said=[];if(window.speechSynthesis)speechSynthesis.speak=u=>said.push(u.lang+' '+u.text)");g.errs=[];g.set_default_timeout(20000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL);g.wait_for_selector('#play:not([disabled])');return g
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=f'{OUT}/{n}.png')
V='game.wolfUi.state.view';phase=lambda g:g.evaluate(V+'.phase')
def play(gs,until,secs,tag=None):
    """Everybody chooses the first allowed person. Takes a picture of every new phase."""
    t=time.time();seen=[]
    while time.time()-t<secs:
        ph=phase(gs[0])
        if ph not in seen:
            seen.append(ph)
            for i,g in enumerate(gs):
                if tag:g.wait_for_timeout(900 if i==0 else 0);shot(g,f'{tag}_{len(seen)}_{ph}_{i}')
        if ph in until:break
        for g in gs:
            b=g.query_selector('#wolf .who button[aria-pressed=false]')
            if b and not g.query_selector('#wolf .who button[aria-pressed=true]'):
                try:b.click(timeout=800)
                except Exception:pass
        gs[0].wait_for_timeout(150)
    return seen
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'TEST_SPAWN':'-20,-28'},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(50):
        try:urllib.request.urlopen(f'http://localhost:{PORT}/',timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        if 'solo' in PARTS:
            g=page(p);g.click('#play');g.click('[data-v=ai]');g.click('#whogo');g.click('#talk');g.click('#talk')
            g.evaluate("game.me.x=game.CIRCLE.x+7;game.me.z=game.CIRCLE.z+9;game.S.t=660;game.setYaw(.66,.35)");g.wait_for_selector('#wolfjoin:not([hidden])');g.wait_for_timeout(700);shot(g,'solo_0_near')
            t0=g.evaluate('game.S.t');g.click('#wolfjoin');g.wait_for_selector('#wolf:not([hidden])');check('you sit down',g.evaluate("game.mode=='wolf'&&Math.hypot(game.me.x-game.CIRCLE.x,game.me.z-game.CIRCLE.z)<5"));g.wait_for_timeout(300)
            size=lambda:g.evaluate(V+'.seats.length');bodies=lambda:g.evaluate("game.people.filter(c=>c.st=='wolf').length");NAMED="game.people.filter(c=>c.plate&&c.kind!='player'&&isNaN(c.over)).length"
            shot(g,'solo_1_setup');n=size();check('the first player chooses the cards',g.locator('#wolf .setup .chips button').count()==6);check('one body for each free seat',bodies()==n,(bodies(),n)) # the animator is one more, the player one less
            g.click('[aria-label="More: people"]');g.click('[aria-label="More: people"]');g.wait_for_timeout(300);check('the circle grows',size()==n+2 and bodies()==n+2,(size(),bodies()))
            g.click('[aria-label="More: people"]');g.wait_for_timeout(200);had=g.evaluate(V+'.setup.roles');g.click('.chips [aria-label=Ancien]');g.wait_for_timeout(300);check('and gets other cards',g.evaluate(V+'.setup.roles')!=had and g.evaluate(V+'.setup.wolves')==2);shot(g,'solo_2_setup')
            for _ in range(9):
                if g.is_enabled('[aria-label="Fewer: people"]'):g.click('[aria-label="Fewer: people"]');g.wait_for_timeout(120)
            check('never fewer than five',size()==5 and bodies()==5,(size(),bodies()))
            for _ in range(9):
                if g.is_enabled('[aria-label="More: people"]'):g.click('[aria-label="More: people"]');g.wait_for_timeout(120)
            g.wait_for_timeout(300);check('never more than twelve',size()==12);shot(g,'solo_3_twelve');check('no names on the computer players, only numbers',g.evaluate(NAMED)==0 and g.evaluate("game.people.filter(c=>c.st=='wolf'&&c.plate).length")==11)
            g.click('#wolf .now')
            seen=play([g],['day'],110,'solo');check('a night, then a day',{'deal','sleep','wolves','dawn'}<=set(seen),seen)
            said=g.evaluate('said');check('the animator speaks French',len(said)>3 and all(s.startswith('fr') for s in said),said[:3])
            check('school time waits while you play',g.evaluate('game.S.t')-t0<3)
            if phase(g)=='day':
                g.wait_for_timeout(3500);shot(g,'solo_9_vote')
            g.click('#wolf .out');g.wait_for_selector('#wolf',state='hidden');g.wait_for_timeout(300);check('you can stand up and leave',g.evaluate("game.mode=='play'"));check('the numbers go away',g.evaluate("game.people.filter(c=>c.st=='wolf'&&c.plate).length")==0)
            x=g.evaluate('game.me.x+game.me.z');g.evaluate('game.joy(0,-1)');g.wait_for_timeout(500);g.evaluate('game.joy(0,0)');check('and walk again',abs(g.evaluate('game.me.x+game.me.z')-x)>.5)
            check('no page errors, alone',not g.errs,g.errs);g.context.browser.close()
        if 'online' in PARTS:
            gs=[]
            for n,s in(('Ali','ai'),('Omar','math')):
                g=page(p);g.click('#online');g.click(f'[data-v={s}]');g.fill('#nick',n);g.click('#whogo');g.wait_for_function('game.net&&game.net.info.others.length');gs.append(g)
            a,b=gs;a.evaluate("game.net.wolf(['join'])");a.wait_for_timeout(500);check('nobody joins from far away',a.evaluate('game.wolfUi.seat')==-1)
            # walk the last part for real, the server refuses anything else
            for g in gs:g.evaluate("game.setYaw(Math.atan2(game.me.x-game.CIRCLE.x,game.me.z-game.CIRCLE.z),.35);game.joy(0,-1)")
            for g in gs:g.wait_for_function('Math.hypot(game.me.x-game.CIRCLE.x,game.me.z-game.CIRCLE.z)<12',timeout=8000);g.evaluate('game.joy(0,0)')
            a.wait_for_timeout(500);shot(a,'online_0_near')
            for g in gs:g.click('#wolfjoin')
            for g in gs:g.wait_for_selector('#wolf:not([hidden])')
            a.wait_for_timeout(500);check('both sit in the same circle',a.evaluate(V+'.humans')==2 and b.evaluate(V+'.humans')==2)
            host=[g.evaluate(V+'.you.host') for g in gs];check('one of them chooses the cards',sorted(host)==[False,True],host);h=gs[host.index(True)];o=gs[host.index(False)]
            check('the other one only sees them',o.locator('#wolf .setup button').count()==0 and o.locator('#wolf .setup p').count()==1);o.evaluate("game.net.wolf(['setup',{size:12,wolves:3,roles:[]}])");o.wait_for_timeout(300);check('and the server refuses their choice',o.evaluate(V+'.seats.length')<12)
            for _ in range(2):h.click('[aria-label="More: people"]');h.wait_for_timeout(250)
            a.wait_for_timeout(500);check('both see the larger circle',[g.evaluate(V+'.seats.length') for g in gs]==[8,8]);check('only players have a name',all(g.evaluate("game.people.filter(c=>c.plate&&c.kind!='player'&&isNaN(c.over)).length")==0 and g.evaluate("game.people.filter(c=>c.plate&&c.kind=='player').length")>=1 for g in gs));shot(a,'online_1_setup');shot(b,'online_1_setup_b');a.click('#wolf .now')
            seen=play(gs,['wolves'],60,'online');dark=[g.evaluate("document.querySelector('#wolf').classList.contains('asleep')") for g in gs];roles=[g.evaluate(V+'.you.role') for g in gs]
            check('only the wolves see, the others are in the dark',phase(a)!='wolves' or all(d==(r!='wolf') for d,r in zip(dark,roles)),(roles,dark))
            leak=[g.evaluate(f"{V}.seats.filter((s,i)=>s.role&&s.alive&&i!={V}.you.seat).map(s=>s.role)") for g in gs];check('the phone does not receive the secrets',all(r=='voyante' or l==([] if r!='wolf' else ['wolf']) for l,r in zip(leak,roles)) or not all(g.evaluate(f"{V}.seats[{V}.you.seat].alive") for g in gs),leak)
            b.context.browser.close();a.wait_for_timeout(800);check('the match goes on when a friend leaves',a.evaluate('game.wolfUi.seat')>=0);check('no page errors, online',not a.errs and not b.errs,a.errs+b.errs);a.context.browser.close()
finally:
    srv.kill();o=srv.communicate()[0];check('no server errors','rror' not in o,o[-600:] if 'rror' in o else '')
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
