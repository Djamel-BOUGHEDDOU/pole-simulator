"""Fine detail near the player: comes, goes, and leaves nothing behind in the graphics memory. Needs `pnpm build` first. Exit code 0 = everything works.

    python tests/online/test_zones.py
GPU=1 uses the real graphics chip on Windows and Macs, much faster.
"""
import functools,http.server,os,sys,pathlib,threading
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];bad=[]
def check(n,ok,i=''):
    print('ok  ' if ok else 'FAIL',n,i,flush=True);ok or bad.append(n)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=(os.environ.get('CLIENT_DIR') or str(ROOT/'apps'/'client'/'dist'))));threading.Thread(target=srv.serve_forever,daemon=True).start()
# a pretend building in the middle of the square: a model with a picture, and five copies of it
ADD="""()=>{window.loads=0;game.zones.add({name:'test',x:-20,z:-60,load:async()=>{loads++;return({T,group,part,merge,bx,tex})=>{
const m=new T.MeshLambertMaterial({vertexColors:true,map:tex(256,256,g=>{g.fillStyle='#fff';g.fillRect(0,0,256,256)})});group.add(new T.Mesh(merge([part(bx(2,3,2),'#ff0000',0,1.5,0)]),m));
const i=new T.InstancedMesh(bx(.5,.5,.5),new T.MeshLambertMaterial({color:'#00f'}),5);for(let k=0;k<5;k++)i.setMatrixAt(k,new T.Matrix4().makeTranslation(k-2,4,0));group.add(i)}}})}"""
# one visit: walk up to it, look, leave. Steps the game by hand, so that nothing depends on the speed of the computer
VISIT="""async()=>{const go=async(x,z)=>{game.me.x=x;game.me.z=z;game.setYaw(0,.2);for(let i=0;i<4;i++){game.tick(.2);await new Promise(r=>setTimeout(r,0))}};
await go(-20,-42);const here=game.zones.here.includes('test'),near=game.mem();await go(200,100);const gone=!game.zones.here.includes('test');await go(-20,-42+300);const far=game.mem();return[here,gone,near.geometries,near.textures,far.geometries,far.textures]}"""
try:
    with sync_playwright() as p:
        flags=['--mute-audio','--ignore-gpu-blocklist']
        b=p.chromium.launch(channel='chromium',args=['--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu',*flags]) if os.environ.get('GPU') else p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl',*flags])
        g=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True).new_page();errs=[];g.on('pageerror',lambda e:errs.append(str(e)[:300]));g.on('console',lambda m:m.type=='error' and 'ERR_FAILED' not in m.text and errs.append(m.text[:300]))
        g.route('**/fonts.*/**',lambda r:r.abort());g.goto(f'http://127.0.0.1:{srv.server_port}/?q=low');g.click('#play:not([disabled])');g.click('[data-k=g][data-v=m]');g.click('[data-v=ai]');g.click('#whogo')
        for _ in range(12):
            if g.evaluate("game.mode=='play'"):break
            g.keyboard.press('e');g.wait_for_timeout(150)
        # nobody else, and nothing left to pack: what changes from here on is the building
        g.evaluate('window.requestAnimationFrame=()=>0');g.evaluate('()=>{game.packAll();for(const c of game.people)if(c!=game.me){c.g.visible=false;c.inside=1}}')
        g.evaluate(VISIT);g.evaluate(VISIT);g.evaluate(ADD);V=[g.evaluate(VISIT) for _ in range(20)]
        check('there when you are close, twenty times',all(v[0] for v in V) and g.evaluate('loads')==20,g.evaluate('loads'));check('gone when you leave',all(v[1] for v in V))
        check('it is really drawn',V[0][2]>V[0][4],V[0]);# a leak would add two shapes and a picture each time, 40 and 20 in all. A few more are riders and students seen for the first time
        more=[V[-1][i]-V[0][i] for i in(4,5)];check('no graphics memory left behind',more[0]<=8 and more[1]<=4,('more shapes, pictures',more))
        check('no errors',not errs,errs);b.close()
finally:srv.shutdown()
print('\nRESULT:','FAILED '+', '.join(bad) if bad else 'everything works');sys.exit(bool(bad))
