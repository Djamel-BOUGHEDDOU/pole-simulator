"""Automatic playtest of the prototype in web/. Exit code 0 = everything works.

    pip install playwright && playwright install chromium
    python tests/prototype/test_prototype.py

The three parts are independent, run them at the same time to save time:
    python tests/prototype/test_prototype.py missions
    python tests/prototype/test_prototype.py mechanics
    python tests/prototype/test_prototype.py dorms
QUALITY=low|mid|high forces a graphics level. GPU=1 uses the real graphics chip on Windows and Macs, much faster.

TARGET=http://localhost:2567/ tests the new build (start it with `pnpm online`) instead of web/.

Offline: set THREE_JS to a local copy of three.min.js r128.
"""
import os,sys,pathlib
from playwright.sync_api import sync_playwright
PAGE=(os.environ.get('TARGET') or (pathlib.Path(__file__).resolve().parents[2]/'web'/'index.html').as_uri())+('?q='+os.environ['QUALITY'] if os.environ.get('QUALITY') else '')
PARTS=sys.argv[1:] or ['missions','mechanics','dorms','riding']
assert set(PARTS)<={'missions','mechanics','dorms','riding'},PARTS
LOCAL=os.environ.get('THREE_JS')
DOORS=r'''()=>{const G=game,o={};for(const k in G.D){const d=G.D[k];const q=G.solid.filter(s=>!s.low&&G.inP(s.p,d.x,d.z));if(q.length)o[k]=q.map(s=>s.b.e)}for(const k in G.SPOT){const d=G.SPOT[k];if(G.solid.some(s=>!s.low&&G.inP(s.p,d.x,d.z)))o[k]=1}G.RACE.forEach((r,i)=>{if(G.solid.some(s=>!s.low&&G.inP(s.p,r[0],r[1])))o['race'+i]=1});return o}'''
MISSIONS=r'''async()=>{const G=game,o=[],w=ms=>new Promise(r=>setTimeout(r,ms));const go=p=>{G.me.x=p.x;G.me.z=p.z};
    const use=()=>{const a=G.action();o.push(a?a[0]:'none');a&&a[1]()};const talk=()=>{let i=0;while(G.mode=='talk'&&i++<9)document.getElementById('talk').click()};
    G.S.t=510;go(G.D.ai);use();for(let i=0;i<3;i++)document.getElementById('qok').click();await w(700);o.push(['m',G.S.m]);
    const beat=()=>{let n=0;while(G.foes.some(f=>!f.down)&&n++<900){const f=G.foes.find(f=>!f.down);go({x:f.x+1.5,z:f.z});G.hp=100;G.me.cd=0;G.me.stun=0;f.blk=0;G.strike(0);G.tick(.05)}o.push(['beat',n,G.step])};
    go(G.M[1].at());use();talk();beat();go(G.M[1].at());use();talk();
    go(G.M[2].at());use();talk();for(let i=0;i<9;i++){go(G.M[2].at());G.tick(.02)}o.push(['m',G.S.m]);
    go(G.M[3].at());use();talk();go(G.M[3].at());use();go(G.M[3].at());use();o.push(['m',G.S.m]);
    go(G.M[4].at());use();talk();beat();await w(1500);document.querySelector('#opts button').click();o.push(['m',G.S.m,G.mode]);return o}'''
ROUTINE=r'''()=>{const G=game;G.S.t=780;G.S.done=[1,0];const t0=performance.now();let n=0;while(G.S.t<845&&n++<1500){G.hp=100;G.me.x=-14;G.me.z=-30;G.tick(.05)}const st=G.people.filter(p=>p.kind=='student');return{ms:(performance.now()-t0)/n,inside:st.filter(p=>p.inside).length,of:st.length,inWall:G.people.filter(p=>G.solid.some(s=>!s.low&&G.inP(s.p,p.x,p.z))).length,mode:G.mode}}'''
MECHANICS=r'''()=>{const G=game,o={},go=p=>{G.me.x=p.x;G.me.z=p.z},T=(n=1,d=.03)=>{for(let i=0;i<n;i++)G.tick(d)},f=G.people.find(p=>p.kind=='bully'),gd=G.people.find(p=>p.kind=='guard'),far=()=>G.people.forEach(p=>{if(p.kind=='guard'){p.x=-200+Math.random()*9;p.z=-180;p.node=null;p.home={x:-200,z:-180}}});
      far();G.S.t=660;G.S.m=1;go({x:f.x+1.6,z:f.z});G.lock=f;f.hp=6;T(5);G.me.cd=0;G.me.stun=0;f.blk=0;G.grab();T(5);o.grab=G.me.grab==f;G.strike(0);T(14);G.strike(0);T(14);G.strike(0);T(14);G.strike(0);T(4);o.hp=f.hp;if(!G.me.grab){f.stun=9;go({x:f.x+1.2,z:f.z});G.lock=f;G.me.cd=0;G.me.stun=0;G.grab()}f.hp=2;o.act=G.action()&&G.action()[0];G.doA();T(1);o.finished=f.down>0;
      G.tr=60;o.t60=G.tr;gd.x=0;gd.z=2;gd.cd=0;go({x:4,z:2});G.lock=null;T(40);o.held=!!G.me.held;for(let i=0;i<10;i++)G.doP();T(2);o.free=!G.me.held;
      far();const h=G.USE.find(u=>u.t=='hide');G.me.grab=null;G.lock=null;G.tr=50;go(h);G.me.x+=2;T(1);o.hide=G.action()&&G.action()[0];G.doA();T(90);o.trHidden=G.tr;G.doA();o.out=!G.me.hide;
      const s=G.USE.find(u=>u.t=='shop');go({x:s.x+1,z:s.z+2.4});T(1);o.shop=G.action()&&G.action()[0];
      const w=CAMPUS.f.find(w=>w[0]==0&&Math.abs(w[1])<150&&w[2]>150);go({x:(w[1]+w[3])/2+.9,z:(w[2]+w[4])/2+.6});T(1);o.climb=G.action()&&G.action()[0];G.doA();T(30);o.climbed=!G.me.climb;
      go({x:0,z:-29});G.lock=null;G.me.grab=null;G.mountUp('board');T(20);o.ride=G.me.ride;G.mountUp('board');
      G.S.it[0]=99;const f2=G.people.filter(p=>p.kind=='bully'&&!p.down)[0];go({x:f2.x+9,z:f2.z});G.lock=f2;const a=f2.hp;T(3);G.me.cd=0;f2.blk=0;G.fire();T(25);o.shot=a-f2.hp;
      G.hp=100;G.tr=0;G.lock=null;G.people.forEach(p=>{if(p.st=='fight'){p.st='wander';p.node=null}});const er=[];for(let k=0;k<6;k++){const st=G.people.find(p=>p.kind=='student'&&!p.inside&&!p.err);G.startErrand(st);let n=0;while(G.mode=='talk'&&n++<9)document.getElementById('talk').click();if(!G.E){er.push('NOERR '+G.mode+' hp'+G.hp);break}er.push(G.E.t);G.lock=null;if(G.E.use){go(G.E.at());G.doA()}else if(G.E.pick){go(G.E.at());T(2)}else{const x=G.E.foe;x.hp=.5;go({x:x.x+1.5,z:x.z});x.blk=0;G.me.cd=0;G.me.stun=0;G.strike(0);T(3)}er.push(!!G.E)}o.errands=er;o.cash=G.S.cash;o.mode=G.mode;o.tris=G.info().triangles;o.calls=G.info().calls;return o}'''
ROADS=r'''()=>{const G=game,h={};CAMPUS.r.forEach((q,ri)=>{for(let i=1;i<q.p.length;i++){const a=q.p[i-1],b=q.p[i],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=Math.ceil(L);for(let k=0;k<=n;k++)for(const e of[-.8,0,.8]){const w=q.w/2*e,x=a[0]+(b[0]-a[0])*k/n-(b[1]-a[1])/L*w,z=a[1]+(b[1]-a[1])*k/n+(b[0]-a[0])/L*w;if(x<-216||x>260||z<-196||z>236)continue;for(const s of G.solid){let hit=0,t;if(s.low){hit=Math.abs(x-s.x)<s.w/2+.3&&Math.abs(z-s.z)<s.d/2+.3;t='low '+s.w}else{hit=x>s.x0&&x<s.x1&&z>s.z0&&z<s.z1&&G.inP(s.p,x,z);t=s.b?'building '+s.b.k+' '+s.b.e:s.thin?'fence/gate h'+s.h:'TOWER'}if(hit){const K=t+' road'+ri+' t'+q.t;(h[K]=h[K]||[0,Math.round(x*2),Math.round(z*2)])[0]++}}}}});return Object.entries(h).sort((a,b)=>b[1][0]-a[1][0])}'''
# every residence: closed except the main gate, door reachable from the gate, no climbing, no running through walls
WALLS=r'''()=>{const G=game,o={leak:[],door:[],climb:[],tunnel:0,runs:0};const near=(x,z)=>G.solid.some(s=>x>s.x0-.6&&x<s.x1+.6&&z>s.z0-.6&&z<s.z1+.6&&(s.low?1:G.inP(s.p,x,z)||s.p.some((a,i)=>{const b=s.p[(i+1)%s.p.length],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)<.6})));
 for(const d of G.DM){const C=.5,x0=d.x0-8,z0=d.z0-8,nx=Math.ceil((d.x1+8-x0)/C),nz=Math.ceil((d.z1+8-z0)/C),B=new Uint8Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)B[j*nx+i]=near(x0+i*C,z0+j*C)?1:0;
  const flood=plug=>{const V=new Uint8Array(nx*nz),q=[Math.round((d.g[1]+d.o[1]*5-z0)/C)*nx+Math.round((d.g[0]+d.o[0]*5-x0)/C)];V[q[0]]=1;while(q.length){const n=q.pop(),i=n%nx,j=n/nx|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const I=i+a,J=j+b,m=J*nx+I;if(I<0||J<0||I>=nx||J>=nz||V[m]||B[m])continue;if(plug){const X=x0+I*C-d.g[0],Z=z0+J*C-d.g[1];if(Math.abs(X*d.o[0]+Z*d.o[1])<.8&&Math.abs(Z*d.o[0]-X*d.o[1])<4)continue}V[m]=1;q.push(m)}}return V};
  const a=flood(1),b=flood(0);let n=0;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)if(a[j*nx+i]&&G.inP(d.p,x0+i*C,z0+j*C)&&Math.hypot(x0+i*C-d.g[0],z0+j*C-d.g[1])>6)n++;if(n)o.leak.push([d.n,n]);
  const k=G.D[G.RES[d.n].key];let ok=0;for(let j=-3;j<4;j++)for(let i=-3;i<4;i++){const I=Math.round((k.x-x0)/C)+i,J=Math.round((k.z-z0)/C)+j;if(b[J*nx+I])ok=1}if(!ok)o.door.push(d.n)}
 const W=CAMPUS.f.filter(w=>w[0]==1);G.people.forEach(p=>{if(p!=G.me){p.x=-200;p.z=-180;p.home={x:-200,z:-180};p.node=null}});for(let i=0;i<W.length;i+=9){const w=W[i],mx=(w[1]+w[3])/2,mz=(w[2]+w[4])/2,L=Math.hypot(w[3]-w[1],w[4]-w[2]),nx=-(w[4]-w[2])/L,nz=(w[3]-w[1])/L;for(const e of[-1,1]){const m=G.me;m.x=mx+nx*e*1;m.z=mz+nz*e*1;if(near(m.x,m.z))continue;G.tr=0;G.lock=null;m.held=null;m.stun=0;const a=G.action();if(a&&a[0]=='Climb')o.climb.push(i);
   for(let k=0;k<12;k++){m.kx=-nx*e*24;m.kz=-nz*e*24;G.setYaw(Math.atan2(nx*e,nz*e),.3);G.joy(0,-1);G.tick(.05)}G.joy(0,0);m.kx=m.kz=0;o.runs++;if(((m.x-mx)*nx+(m.z-mz)*nz)*e<0&&Math.abs((m.x-mx)*nz-(m.z-mz)*nx)<L*3)o.tunnel++}}return o}'''
# walk into a residence and see what the guards do
VISIT=r'''n=>{const G=game,d=G.DM.find(d=>d.n==n);G.S.t=660;G.S.m=1;G.hp=100;G.tr=0;G.lock=null;G.me.held=null;G.me.safe=0;const m=G.me;m.x=d.g[0]-d.o[0]*3;m.z=d.g[1]-d.o[1]*3;let mx=0,held=0,k=0;for(;k<260;k++){G.tick(.05);mx=Math.max(mx,G.tr);if(m.held||G.hp<100)held=1;/* the prototype holds you, the game hits you with a bat */if(held&&G.mode!='play')break}return{trouble:Math.round(mx),held,busted:G.mode=='fade'}}'''
bad=[]
def check(name,ok,info=''):
    print('ok  ' if ok else 'FAIL',name,info);ok or bad.append(name)
def start(b,girl=0,school='ai'):
    g=b.new_context(viewport={'width':390,'height':760},has_touch=True,is_mobile=True).new_page();g.errs=[]
    g.set_default_timeout(120000);g.on('pageerror',lambda e:g.errs.append(str(e)[:300]))
    if LOCAL:g.route('**/three.min.js',lambda r:r.fulfill(body=open(LOCAL).read(),content_type='text/javascript'))
    g.route('**/fonts.*/**',lambda r:r.abort())
    g.goto(PAGE);g.wait_for_selector('#play:not([disabled])');g.click('#play')
    if girl:g.click('[data-k=g][data-v=f]')
    g.click(f'[data-v={school}]');g.click('#whogo');g.click('#talk');g.click('#talk');g.wait_for_timeout(1200);g.evaluate('game.quiet()');return g
with sync_playwright() as p:
    b=p.chromium.launch(channel='chromium',args=['--mute-audio','--use-angle='+('metal' if sys.platform=='darwin' else 'd3d11'),'--enable-gpu','--force_high_performance_gpu','--ignore-gpu-blocklist']) if os.environ.get('GPU') else p.chromium.launch(args=['--mute-audio','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    if 'missions' in PARTS:
        g=start(b)
        d=g.evaluate(DOORS);check('doors and mission spots are reachable',not d,d)
        r=g.evaluate(MISSIONS);check('all five missions can be finished',r[-1]==['m',5,'play'],r[-1])
        r=g.evaluate(ROUTINE);check('students go to class',r['inside']>=r['of']*.6,f"{r['inside']}/{r['of']}");check('nobody stuck in a wall',r['inWall']==0,r['inWall']);check('no page error',not g.errs,g.errs);g.context.close()
    if 'mechanics' in PARTS:
        g=start(b);o=g.evaluate(MECHANICS)
        for k in('grab','finished','held','free','out','climbed'):check(k,bool(o[k]),o[k])
        check('hiding clears trouble',o['trHidden']==0);check('board',o['ride']=='board');check('slingshot',o['shot']>0);check('errands',not any(str(e).startswith('NOERR') for e in o['errands']))
        t=[x for x in g.evaluate(ROADS) if x[0].startswith('TOWER') or 'building ai' in x[0] or 'building math' in x[0] or 'building cyber' in x[0] or 'building nano' in x[0] or 'building auto' in x[0]]
        check('no school or tower on a road',not t,t);check('no page error (2)',not g.errs,g.errs)
        print('size',o['tris'],'triangles',o['calls'],'draw calls')
    if 'riding' in PARTS:
        # every campus bike: get on, ride, get off, then a real picture, which also moves everybody
        g=start(b);r=g.evaluate('''async()=>{const G=game,m=G.me,out=[];for(const u of G.USE.filter(u=>u.t=='bike')){let a;for(let k=0;k<8&&!(a&&a[0]=='Ride');k++){m.x=u.x+Math.sin(k*.8)*2.5;m.z=u.z+Math.cos(k*.8)*2.5;G.lock=null;a=G.action()}if(!a||a[0]!='Ride'){out.push([a&&a[0]]);continue}a[1]();const on=m.ride,x=m.x,z=m.z;await new Promise(r=>setTimeout(r,250));G.joy(0,-1);await new Promise(r=>setTimeout(r,700));G.joy(0,0);const far=Math.hypot(m.x-x,m.z-z);G.mountUp('bike');await new Promise(r=>setTimeout(r,250));out.push([on,far>1,!m.ride])}return out}''')
        check('each campus bike can be ridden',len(r)==5 and all(x==['bike',True,True] for x in r),r);check('no page error (5)',not g.errs,g.errs[:2]);g.context.close()
    if 'dorms' in PARTS:
        LIVE={('m','ai'):3,('m','math'):3,('m','cyber'):1,('m','auto'):1,('m','nano'):1,('f','ai'):4,('f','math'):4,('f','cyber'):2,('f','auto'):2,('f','nano'):2}
        WHERE="()=>[game.S.g,game.S.sch,(game.dormAt(game.me.x,game.me.z)||{}).n,game.me.fem,game.home().n,game.M[0].d()]"
        g=start(b,0,'cyber');w=g.evaluate(WHERE);check('boy of ENSCS starts inside Mahelma 1',w[2]==1 and not w[3],w)
        for n,no in((1,0),(3,0),(2,1),(4,1),(5,1))+(((6,1),) if os.environ.get('TARGET') else ()):
            v=g.evaluate(VISIT,n);check(f'boy in Mahelma {n}: '+('chased and thrown out' if no else 'welcome'),(v['trouble']>=60 and v['held'] and v['busted']) if no else v['trouble']==0,v)
            if no:
                g.wait_for_timeout(700);w=g.evaluate("n=>{const d=game.DM.find(d=>d.n==n),m=game.me;return[!game.dormAt(m.x,m.z),Math.hypot(m.x-d.g[0],m.z-d.g[1])<12]}",n);check('  left outside the gate',all(w),w)
        check('no page error (3)',not g.errs,g.errs);g.context.close()
        g=start(b,1,'math');w=g.evaluate(WHERE);check('girl of NHSM starts inside Mahelma 4',w[2]==4 and w[3],w)
        m=g.evaluate("L=>L.map(([a,b])=>{game.S.g=a;game.S.sch=b;return game.home().n})",[list(k) for k in LIVE]);check('everyone lives in the right residence',m==[f'Mahelma {n}' for n in LIVE.values()],m)
        g.evaluate("game.S.g='f'");v=g.evaluate(VISIT,2);check('girl in Mahelma 2: welcome',v['trouble']==0,v);v=g.evaluate(VISIT,3);check('girl in Mahelma 3: chased',v['trouble']>=60 and v['held'],v)
        g.context.close();g=start(b)
        w=g.evaluate(WALLS);check('residence walls have no hole',not w['leak'],w['leak']);check('door reachable from the gate',not w['door'],w['door']);check('residence walls cannot be climbed',not w['climb'],w['climb'][:5]);check('nobody runs through a wall',w['tunnel']==0,f"{w['tunnel']} of {w['runs']}")
        w=g.evaluate("()=>[game.DM.every(d=>d.o[0]>.9),(()=>{const w=CAMPUS.f.filter(w=>w[0]==2);let hop=0,n=0;for(let i=0;i<w.length;i+=6){const a=w[i],m=game.me;m.x=(a[1]+a[3])/2+.9;m.z=(a[2]+a[4])/2+.3;game.lock=null;const q=game.action();n++;if(q&&q[0]=='Climb')hop++}return[w.length,hop,n]})(),['ai','math','cyber','nano','auto'].map(k=>{const p=game.pathLen(game.home(),game.D[k]);return Math.round(p)})]")
        check('entrance gates are on the east side',w[0]);check('low walls between schools can be hopped over',w[1][0]>60 and w[1][1]>w[1][2]*.6,w[1]);check('every school can be reached on foot',all(p<1000 for p in w[2]),w[2])
        check('no page error (4)',not g.errs,g.errs)
    b.close()
sys.exit(1 if bad else 0)
