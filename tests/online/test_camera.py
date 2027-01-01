"""The camera and the walls: in ENSIA it never leaves the room, never stands in a wall, and sees the player. Alone. Needs a build. Exit code 0 = everything works.
    python tests/online/test_camera.py [folder for screenshots]
"""
import os,pathlib,subprocess,sys,tempfile,time,urllib.request
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=(sys.argv[1:] or [None])[0];PORT=2695;URL=f'http://localhost:{PORT}/';bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i if not ok else '',flush=True);ok or bad.append(n)
srv=subprocess.Popen(['node','--import','tsx','src/main.ts'],cwd=ROOT/'apps'/'server',env={**os.environ,'PORT':str(PORT),'DATA_DIR':tempfile.mkdtemp(prefix='pole-')},stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
# turns on the spot for two seconds of game time and watches every picture
WATCH="""([x,z])=>new Promise(done=>{const g=game,i=g.HOUSES.findIndex(h=>h.key=='ai'),o={x:i*200,z:1000},r=g.HOUSES[i].room,all=[];g.me.x=o.x+x;g.me.z=o.z+z;let n=0,yaw=0,wall=0,out=0,near=9,far=0,behind=0;
 const sees=(c)=>{const p=[g.me.x-o.x,2.2,g.me.z-o.z],v=[p[0]-c[0],p[1]-c[1],p[2]-c[2]];return !r.solids.some(([a,b,w,d,h])=>{let lo=.01,hi=.95;for(const[q,u,m,e]of[[c[0],v[0],a,w/2],[c[1],v[1],h/2,h/2],[c[2],v[2],b,d/2]]){if(Math.abs(u)<1e-9){if(Math.abs(q-m)>e)return false;continue}const s=(m-e-q)/u,t=(m+e-q)/u;lo=Math.max(lo,Math.min(s,t));hi=Math.min(hi,Math.max(s,t))}return lo<hi})};
 const step=()=>{yaw+=.07;g.setYaw(yaw,.3);requestAnimationFrame(()=>{const p=g.cam.position,c=[p.x-o.x,p.y,p.z-o.z];if(n>3){if(Math.abs(c[0])>r.w/2||Math.abs(c[2])>r.d/2||c[1]>r.h||c[1]<0)out++;if(r.solids.some(([a,b,w,d,h])=>Math.abs(c[0]-a)<w/2+.05&&Math.abs(c[2]-b)<d/2+.05&&c[1]<h+.05))wall++;if(!sees(c))behind++;const d=Math.hypot(c[0]-(g.me.x-o.x),c[1]-2.2,c[2]-(g.me.z-o.z));near=Math.min(near,d);far=Math.max(far,d)}if(++n<100)step();else done({wall,out,behind,near:+near.toFixed(2),far:+far.toFixed(2)})})};step()})"""
PLACES={'hall':(0,36),'middle of the first court':(0,5),'against the wall of a classroom':(12,11),'in the door of the library':(-11,33),'computer lab, in the corner':(-33.5,-3),'corridor of the amphitheatre':(0,-20),'behind the vending machines':(-8.5,26.8),'administration, by a column':(21,31.5)}
try:
    for _ in range(60):
        try:urllib.request.urlopen(URL,timeout=1);break
        except Exception:time.sleep(.2)
    with sync_playwright() as p:
        A=['--mute-audio','--ignore-gpu-blocklist'];errs=[]
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*A]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*A])
        g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();g.set_default_timeout(20000);g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.route('**/fonts.*/**',lambda r:r.abort());g.goto(URL+'?q=low');g.wait_for_selector('#play:not([disabled])');g.click('#play');g.click('#whogo');g.wait_for_function("game.mode=='talk'")
        for _ in range(12):
            if g.evaluate('game.mode')!='talk':break
            g.keyboard.press('e');g.wait_for_timeout(200)
        g.evaluate("()=>{const i=game.HOUSES.findIndex(h=>h.key=='ai');game.me.x=i*200;game.me.z=1036}");g.wait_for_function('game.rooms.blocks.length>50');g.wait_for_timeout(600)
        for n,at in PLACES.items():
            r=g.evaluate(WATCH,list(at));check(f'{n}: in front of every wall, the player in sight',not r['wall'] and not r['out'] and not r['behind'],r);print('    ',r)
            if OUT:os.makedirs(OUT,exist_ok=True);g.wait_for_timeout(700);g.screenshot(path=f"{OUT}/{n.replace(' ','-').replace(',','')}.png")
        check('no page errors',not errs,errs);b.close()
finally:srv.kill()
print('\nRESULT:','everything works' if not bad else 'FAILED '+', '.join(bad));sys.exit(bool(bad))
