"""Respect: covered words and their warnings, reports from the voice chat and the chat, the break, and the owner. Four players. Needs a build. Exit code 0 = everything works.

    python tests/online/test_respect.py [folder for screenshots]
GPU=1 uses the real graphics chip, which is faster.
"""
import json,os,sys,pathlib,shutil,subprocess,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2683;URL=f'http://localhost:{PORT}/';bad=[];DATA=tempfile.mkdtemp(prefix='pole-');BREAK=25
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
def shot(g,n):
    if OUT:os.makedirs(OUT,exist_ok=True);g.wait_for_timeout(300);g.screenshot(path=f'{OUT}/{n}.png')
def until(g,js,s=12):
    try:g.wait_for_function(js,timeout=s*1000);return True
    except Exception:return False
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'DATA_DIR':DATA,'ICE_SERVERS':'[]','TEST_SPAWN':'-20,-28','TEST_BREAK':str(BREAK)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A0=['--mute-audio','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--ignore-gpu-blocklist','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A0]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A0]);errs=[]
        def enter(g,n):
            g.goto(URL+'?q=lite');g.wait_for_selector('#play:not([disabled])');g.click('#online');g.click('[data-v=ai]');g.fill('#nick',n);g.click('#whogo')
        def join(n):
            g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(25000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());enter(g,n);g.wait_for_function('game.voiceUi');return g
        def app(g):g.click('#phoneb');g.click('.apps button:has-text("Chat")')
        def say(g,t):g.wait_for_timeout(2150);g.fill('.ch textarea',t);g.click('.ch .send')
        got=lambda g,t:until(g,f'game.chat.info.lines.some(l=>l[3]=={json.dumps(t)})',5)
        status=lambda g,t:until(g,f"document.querySelector('.ch .status').textContent.includes({json.dumps(t)})",4)
        ali=join('Ali');sara=join('Sara');app(ali);app(sara)
        say(ali,'القسم راه معمر, nike ou succès?');check('ordinary words stay',got(sara,'القسم راه معمر, nike ou succès?') and ali.inner_text('.ch .status')=='')
        say(ali,'rak ka7ba');check('a bad word is covered for everybody',got(sara,'rak *****'));check('and the writer is told kindly, 1 of 3',status(ali,'(1 of 3)'));check('the others are not',sara.inner_text('.ch .status')=='');shot(ali,'warning1')
        say(ali,'يا ولد القحبة');check('Arabic too, with a last warning',got(sara,'يا *** ******') and status(ali,'(2 of 3)'),sara.evaluate('game.chat.info.lines.at(-1)[3]'));shot(ali,'warning2')
        say(ali,'nik mok');ok=until(ali,"document.querySelector('.rsp.rest')");t0=time.time();check('the third: a short break',ok);shot(ali,'break')
        t=ali.inner_text('.rsp.rest');check('a kind message with the time left','just a game' in t and '0:2' in t and 'لعبة' in t,t);check('joining is not possible yet',ali.is_disabled('.rsp .main'))
        check('gone for the others',until(sara,'game.net.info.online==1'),sara.evaluate('game.net.info.online'))
        ali.click('.rsp .plain');ali.wait_for_selector('#online:visible');enter(ali,'Somebody else');check('the same phone under another name: still a break',until(ali,"document.querySelector('.rsp.rest')",15))
        omar=join('Omar');check('others may join',sara.evaluate('game.net.info.online')==2 or until(sara,'game.net.info.online==2'))
        check('afterwards the button works',until(ali,"!document.querySelector('.rsp .main').disabled",BREAK+5) and time.time()-t0>BREAK-3);shot(ali,'break_over')
        ali.click('.rsp .main');ali.wait_for_selector('#online:visible');enter(ali,'Ali');check('and Ali is back',until(ali,'game.voiceUi',20))
        # reports: two from the voice chat, one from the chat
        lina=join('Lina');i=omar.evaluate('game.net.id')
        ali.click('#micb');check('nothing to report before somebody spoke',ali.locator('#vlist button:text-is("Report"):visible').count()==0);ali.click('#voice .go')
        omar.click('#micb');omar.click('#vmic [data-m=open]');omar.click('#voice .go');app(omar);say(omar,'something not in the list');got(sara,'something not in the list')
        def report(g,why):
            check(f'{why}: the voice is heard',until(g,f'game.net.voice.speaks({i})'));g.click('#micb');r=g.locator(f'#vlist [data-id="{i}"] button:text-is("Report")');r.click();return r
        report(ali,'words');shot(ali,'reasons');ali.click('.rsp .plain');check('cancel: nothing happens',ali.locator('.rsp').count()==0 and ali.locator('#vlist button:text-is("Reported")').count()==0)
        ali.click(f'#vlist [data-id="{i}"] button:text-is("Report")');ali.click('.rsp [data-why=words]');check('reported, and muted for me','Reported' in ali.inner_text('#vlist') and ali.evaluate(f'game.net.muted.has({i})'));shot(ali,'reported');ali.click('#voice .go')
        ali.evaluate(f"for(let k=0;k<5;k++)game.net.room.send('z',['report',{i},'words']);game.net.room.send('z',['report',{i},'nonsense']);game.net.room.send('z',5)");ali.wait_for_timeout(500);check('one person counts once',not omar.query_selector('.rsp.rest'))
        report(lina,'dirty');lina.click('.rsp [data-why=dirty]');lina.click('#voice .go');lina.wait_for_timeout(500);check('two people: still here',not omar.query_selector('.rsp.rest'))
        sara.locator('.one:has-text("something not in the list") .dots').click();sara.click('.acts button:has-text("Report")');sara.click('.rsp [data-why=bother]')
        check('three people: a break',until(omar,"document.querySelector('.rsp.rest')"));check('in other words, and without names','did not feel comfortable' in omar.inner_text('.rsp.rest') and not any(n in omar.inner_text('.rsp.rest') for n in('Ali','Lina','Sara')));check('the microphone is off',omar.evaluate("game.net.voice.mic")=='off');shot(omar,'break_reports')
        # the owner, on this computer
        o=b.new_context(viewport={'width':390,'height':844}).new_page();o.on('pageerror',lambda e:errs.append(str(e)[:300]));o.goto(URL+'inspector');o.wait_for_selector('[data-forgive]');t=o.inner_text('#reports');check('the owner sees who, why, where',all(x in t for x in('Omar','Lina','Bad words','chat','voice')),t);o.locator('#breaks').scroll_into_view_if_needed();shot(o,'owner')
        o.click('[data-forgive]');o.wait_for_timeout(400);omar.click('.rsp .plain');omar.wait_for_selector('#online:visible');enter(omar,'Omar');check('and can let them back at once',until(omar,'game.voiceUi',15))
        omar.reload();enter(omar,'zebi');check('no bad word above a head',until(omar,'game.voiceUi',20) and until(sara,"game.net.friends().some(f=>f.name.startsWith('Student'))"),sara.evaluate('game.net.friends().map(f=>f.name)'))
        # a name that got around the list, reported from the settings
        def name_report(g,who):
            g.evaluate('game.settings.open()');g.select_option('#settings .names select',label=who);g.click('#settings .names button')
            ok='is reported' in g.inner_text('#settings .names') and g.locator(f'#settings .names option:text-is("{who}")').count()==0
            if who=='Omar2' and g is ali:g.evaluate("document.querySelector('#settings .names').scrollIntoView()");shot(ali,'name_report')
            g.click('#settings .done');return ok
        bad_one=join('Omar2');until(ali,"game.net.friends().some(f=>f.name=='Omar2')");ok=[name_report(g,'Omar2') for g in(ali,lina)];bad_one.wait_for_timeout(500);check('a name is reported from the settings, without any voice',all(ok) and not bad_one.query_selector('.rsp.rest'),ok)
        check('the owner sees it',until(o,"[...document.querySelectorAll('#reports tr')].filter(r=>r.textContent.includes('Omar2')&&r.textContent.includes('invalid name')).length==2",8))
        logs=''.join(f.read_text(encoding='utf-8') for f in pathlib.Path(DATA,'logs').glob('*'));check('the log counts, without what was said','"warned"' in logs and '"break"' in logs and '"reported"' in logs and 'ka7ba' not in logs and 'القحبة' not in logs)
        check('no page errors',not errs,errs);b.close()
finally:
    srv.kill();o='\n'.join(l for l in srv.communicate()[0].splitlines() if not l.startswith('ServerError 423: '));check('no server errors','rror' not in o,o[-600:]);shutil.rmtree(DATA,ignore_errors=True)
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
