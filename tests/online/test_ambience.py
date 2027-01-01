"""Steps, campus sounds and wind, alone. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_ambience.py [folder for screenshots]
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import functools,http.server,os,sys,pathlib,threading
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=(os.environ.get('CLIENT_DIR') or str(ROOT/'apps'/'client'/'dist'))));threading.Thread(target=srv.serve_forever,daemon=True).start()
# counts the noises that start, and every graphics program that did not link: the game itself does not look, to start faster
SPY="""(()=>{window.noises=0;const b=BaseAudioContext.prototype,f=b.createBufferSource;b.createBufferSource=function(){noises++;return f.call(this)};
window.broken=[];for(const C of[WebGLRenderingContext,WebGL2RenderingContext]){const l=C.prototype.linkProgram;C.prototype.linkProgram=function(p){l.call(this,p);if(!this.getProgramParameter(p,this.LINK_STATUS)){broken.push(this.getProgramInfoLog(p)+this.getAttachedShaders(p).map(s=>this.getShaderInfoLog(s)).join(' '))}}}})()"""
# two pictures of the same view, a moment apart, with everybody gone: what changed is the wind
WAVE="""(at)=>{const v=document.querySelector('#view'),c=document.createElement('canvas');c.width=195;c.height=422;const g=c.getContext('2d',{willReadFrequently:true}),shot=()=>{game.shot(...at);g.drawImage(v,0,0,195,422);return g.getImageData(0,0,195,422).data};
for(const p of game.people)p.g.visible=false;const a=shot();game.tick(.05);game.tick(.05);game.tick(.05);for(const p of game.people)p.g.visible=false;const b=shot();let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])>24)n++;return n/(a.length/4)}"""
try:
    with sync_playwright() as p:
        flags=['--mute-audio','--autoplay-policy=no-user-gesture-required','--ignore-gpu-blocklist']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();errs=[];g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.add_init_script(SPY)
        g.route('**/fonts.*/**',lambda r:r.abort());g.goto(f'http://127.0.0.1:{srv.server_port}/?q=low');g.click('#play:not([disabled])');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.click('#whogo')
        for _ in range(12):
            if g.evaluate("game.mode=='play'"):break
            g.keyboard.press('e');g.wait_for_timeout(150)
        g.evaluate('()=>{game.me.x=-20;game.me.z=-42;for(const c of[...game.people])if(c!=game.me){c.x+=900;c.st="idle"}}');g.wait_for_timeout(400)
        n=lambda:g.evaluate('noises');a=n();g.wait_for_timeout(900);check('nobody walks: no steps',n()==a,n()-a)
        a=n();g.evaluate('game.joy(0,-1)');g.wait_for_timeout(1500);g.evaluate('game.joy(0,0)');s=n()-a;check('running makes steps',4<=s<=20,s)
        g.wait_for_timeout(300);a=n();g.evaluate('game.doJ()');g.wait_for_timeout(1100);check('landing makes one noise',n()-a==1,n()-a)
        k=g.evaluate("[[-20,-60],[0,990]].map(p=>game.groundAt(...p))");G=g.evaluate("(()=>{const n=[0,0,0];for(let x=-150;x<150;x+=3)for(let z=-150;z<150;z+=3)n[game.groundAt(x,z)]++;return n})()");check('stone, soft ground and road are told apart',min(G)>300,(k,G))
        g.click('#pause');g.click('#setm');g.click('[data-set=sounds] button');g.click('#settings .done');g.click('#mclose');a=n();g.evaluate('game.joy(0,-1)');g.wait_for_timeout(800);g.evaluate('game.joy(0,0)');check('sounds off: silent',n()==a and not g.evaluate('game.ambience.playing'));g.evaluate('game.ambience.toggle()')
        g.evaluate('window.requestAnimationFrame=()=>0');g.evaluate('game.packAll()')
        w=g.evaluate(WAVE,[-20,-57,3,-20,-72,5.5]);check('leaves move in the wind',.003<w<.4,round(w,4)) # the palm trees of the square;w0=g.evaluate(WAVE,[-20,-42,40,-20.1,-42.1,0]);check('the ground does not',w0<.02,round(w0,4))
        if OUT:os.makedirs(OUT,exist_ok=True);g.screenshot(path=OUT+'/wind.png')
        check('every graphics program works',not g.evaluate('broken'),g.evaluate('broken')[:1]);check('no page errors',not errs,errs);b.close()
finally:srv.shutdown()
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
