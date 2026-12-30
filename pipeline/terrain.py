# Builds campus.js: map shapes + a height grid made from Copernicus 30 m elevation, with terraces, stairs and walls
import json,math,base64,numpy as np
from scipy.ndimage import gaussian_filter
from dem import cop
from ride import corr
D=json.load(open('campus.json'))
# who is where, from the schools' own map pins: ENSCS = far west block, ENSTSA = just west of ENSIA, ENSNN = both eastern blocks
for b in D['b']:
    cx=2*sum(a for a,_ in b['p'])/len(b['p']);cz=2*sum(c for _,c in b['p'])/len(b['p'])
    if b['k']=='auto':b['k']='nano'
    elif b['k']=='cyber':b['k']='auto'
    elif b['k']=='x' and -335<cx<-150 and -115<cz<50:b['k']='cyber'
from shapely.geometry import Polygon,LineString,Point
from shapely.ops import unary_union
# the Library is a symmetric crescent: two elliptical arcs around one axis
_h1=np.array((-57.1,-80.4));_h2=np.array((-54.5,-59.2));_m=(_h1+_h2)/2;_l=(_h2-_h1)/2;_hw=np.hypot(*_l);_l=_l/_hw;_ax=np.array((-_l[1],_l[0]))
if _ax[0]>0:_ax=-_ax
def _arc(A,B,sag,n):
    t=math.asin(min(1,_hw/B));c=sag-A
    return [_m+_ax*(c+A*math.cos(a))+_l*B*math.sin(a) for a in np.linspace(-(math.pi-t) if sag>A else -t,(math.pi-t) if sag>A else t,n)]
_o=_arc(16.4,13.4,16.4*(1+math.sqrt(1-(_hw/13.4)**2)),40);_i=_arc(12.2,11.2,12.2*(1+math.sqrt(1-(_hw/11.2)**2))*.985,30)
for b in D['b']:
    if b['k']=='lib':b['p']=[[round(float(x),2),round(float(z),2)] for x,z in _o+_i[::-1][1:-1]];b['n0']=len(_o)-1;_apex=_i[15]
# join passages that end just short of the promenade
_pr=[q for q in D['r'] if q['t']==1 and len(q['p'])>9 and any(-150<2*c<70 for a,c in q['p'])]
_pv=unary_union([LineString(q['p']) for q in _pr])
for q in list(D['r']):
    if q['t']!=0 or q['w']==3.6:continue
    for e in(q['p'][0],q['p'][-1]):
        g=Point(e);d=g.distance(_pv)
        if .5<d<14 and -210<2*e[0]<130 and -45<2*e[1]<60 and sum(tuple(e) in map(tuple,(o['p'][0],o['p'][-1])) for o in D['r'])==1:
            n=_pv.interpolate(_pv.project(g));D['r'].append({'w':5.4,'t':1,'p':[list(e),[round(n.x,1),round(n.y,1)]]});print('link',e,round(d,1))
# keep every street and every passage between the schools clear of buildings
_pass=lambda q:q['t']==1 and any(-222<2*a<130 and -45<2*c<140 and abs(2*c)<140 for a,c in q['p']) and len(q['p'])<9
_cor=unary_union([LineString(q['p']).buffer(q['w']/2+(2.1 if _pass(q) or q['w']!=3.6 else .9),cap_style=2) for q in D['r'] if len(q['p'])>1 and (q['t']!=1 or _pass(q))]+[LineString(q['p']).buffer(4,cap_style=2) for q in D['r'] if q['t']==1 and len(q['p'])>9 and any(-150<2*c<70 for a,c in q['p'])])
_n=0
for b in D['b']:
    if b['k'] in('lib','aud') or b['e'] in('527117','527118'):continue
    g=Polygon(b['p']).buffer(0)
    if not g.intersects(_cor):continue
    h=g.difference(_cor)
    if h.is_empty:b['p']=None;continue
    h=max(h.geoms,key=lambda x:x.area) if h.geom_type!='Polygon' else h
    if h.area<g.area*.35 and b['k']!='small':print('big cut',b['k'],b['e'],round(h.area/g.area,2))
    _n+=1;h=h.simplify(.15);b['p']=[[round(x,1),round(z,1)] for x,z in h.exterior.coords[:-1]]
    b['q']=[q for q in b['q'] if h.contains(Polygon(q).buffer(-.05))]
D['b']=[b for b in D['b'] if b['p'] and len(b['p'])>2 and Polygon(b['p']).area>3];print('buildings trimmed',_n)
VS=.8;C=2;X0,X1,Z0,Z1=-240,300,-216,250
nx=(X1-X0)//C+1;nz=(Z1-Z0)//C+1;xs=X0+C*np.arange(nx);zs=Z0+C*np.arange(nz);XX,ZZ=np.meshgrid(xs,zs)
pad=20;raw=np.array([[cop((X0+C*(i-pad))*2,(Z0+C*(j-pad))*2) for i in range(nx+2*pad)] for j in range(nz+2*pad)])
REF=112.;base=((gaussian_filter(raw,9)[pad:-pad,pad:-pad])-REF+corr(XX*2,ZZ*2))*VS      # satellite shape, corrected by the heights measured on the bike
EC=(-14,-72.5);ER=(80.5,55.5)
e=np.hypot((XX-EC[0])/ER[0],(ZZ-EC[1])/ER[1])
def at(A,x,z):
    f=min(max((x-X0)/C,0),nx-1.001);g=min(max((z-Z0)/C,0),nz-1.001);i,j=int(f),int(g);f-=i;g-=j
    return float(A[j,i]*(1-f)*(1-g)+A[j,i+1]*f*(1-g)+A[j+1,i]*(1-f)*g+A[j+1,i+1]*f*g)
R0=[(-366,242),(-225,229),(-85,214),(58,200),(200,188),(346,172)];NUM=[5,4,3,2,1,6]   # restaurants, west to east; number shown on the gate
u=np.array((.9948,-.1015));v=np.array((.1015,.9948))
sh=lambda i:np.array(R0[i],float)-np.array(R0[4],float)
stairs=[]
flight=lambda a,b,ya,yb,w:stairs.append([round(float(q),2) for q in(a[0],a[1],ya,b[0],b[1],yb,w)])
# blueprint of one residence: two footpaths with stairs round the dorm office, stamped six times
LOOP=[[(231,268),(242,246),(245,233),(246,220),(246,210),(244,201),(242,190),(237,180),(229,166)],[(178,171),(174,180),(171,193),(171,204),(171,217),(172,226),(176,237),(180,247),(197,272)]]
for i in range(6):
    s=sh(i)
    if i!=4:
        for p in LOOP:D['r'].append({'w':3.8,'t':1,'p':[[round((a+s[0])/2,1),round((b+s[1])/2,1)] for a,b in p]})
PLAT=7.4;_bl=unary_union([Polygon(b['p']).buffer(.6) for b in D['b']])
_new=[]
for q in D['r']:
    if q['t']!=1 or len(q['p'])<2:_new.append(q);continue
    g=LineString(q['p'])
    if not g.intersects(_bl):_new.append(q);continue
    g=g.difference(_bl)
    for k in (g.geoms if hasattr(g,'geoms') else [g]):
        if k.length>3:_new.append({**q,'p':[[round(x,1),round(z,1)] for x,z in k.coords]})
D['r']=_new
fixed=np.zeros_like(base,bool);val=base.copy();best=np.full_like(base,9.)
def seg(a,b,w):
    a=np.array(a,float);b=np.array(b,float);m=w/2+3
    i0=max(0,int((min(a[0],b[0])-m-X0)/C));i1=min(nx,int((max(a[0],b[0])+m-X0)/C)+2);j0=max(0,int((min(a[1],b[1])-m-Z0)/C));j1=min(nz,int((max(a[1],b[1])+m-Z0)/C)+2)
    if i0>=i1 or j0>=j1:return None
    sl=np.s_[j0:j1,i0:i1];d=b-a;L=d@d or 1;t=((XX[sl]-a[0])*d[0]+(ZZ[sl]-a[1])*d[1])/L;tc=np.clip(t,0,1);return sl,t,np.hypot(a[0]+d[0]*tc-XX[sl],a[1]+d[1]*tc-ZZ[sl]),tc,a,d
def roads(foot):
  best[:]=9
  for q in D['r']:
    if (q['t']==1)!=foot:continue
    for a,b in zip(q['p'],q['p'][1:]):
        s=seg(a,b,q['w']+6)
        if not s:continue
        sl,t,dist,tc,A,d=s;w=q['w']/2+(.9 if foot else 1.1 if q['w']==3.6 else 3.7);k=dist/w;m=(dist<w)&(k<best[sl])
        ya,yb=at(base,*a),at(base,*b);val[sl][m]=(ya+(yb-ya)*tc)[m];best[sl][m]=k[m];fixed[sl]|=m
roads(True)
# flat pads under buildings; blocks of one school share a level
def inside(p):
    c=np.zeros_like(base,bool)
    for i in range(len(p)):
        a,b=p[i],p[i-1]
        if a[1]!=b[1]:c^=((a[1]>ZZ)!=(b[1]>ZZ))&(XX<(b[0]-a[0])*(ZZ-a[1])/(b[1]-a[1])+a[0])
    return c
near={};lev={}
for n,b in enumerate(D['b']):
    p=b['p'];m=inside(p)
    for i in range(len(p)):
        s=seg(p[i-1],p[i],2)
        if s:m[s[0]]|=s[2]<2.6
    near[n]=m;b['_c']=[sum(a for a,_ in p)/len(p),sum(c for _,c in p)/len(p)]
for g in('ai','cyber','auto'):
    ns=[n for n,b in enumerate(D['b']) if b['k']==g];U=np.any([near[n] for n in ns],0);L=float(np.percentile(base[U],35))
    for n in ns:lev[n]=L
for n,b in enumerate(D['b']):
    if n in lev:continue
    if b['k']=='dorm':z=min(q[1] for q in b['p']);c=b['_c'];lev[n]=at(base,c[0],z)+.5        # level with its entrance, cut into the hill behind
    elif b['k'] in('lib','aud'):lev[n]=PLAT
    else:lev[n]=float(base[near[n]].mean()) if near[n].any() else at(base,*b['_c'])
for n,b in enumerate(D['b']):
    m=near[n];val[m]=lev[n];fixed|=m;b['y']=round(lev[n],2)
plat=e<.925;val[plat]=PLAT;fixed|=plat
el0=lambda a:math.hypot((a[0]-EC[0])/ER[0],(a[1]-EC[1])/ER[1])
PR=[q for q in D['r'] if q['t']==1 and len(q['p'])>9 and all(1.1<el0(a)<1.75 for a in q['p']) and any(a[1]<0 for a in q['p'])];print('promenade parts',len(PR))
bb=np.full_like(base,9.)
for q in PR:
    hs=[at(val,*a) for a in q['p']];hs=[float(np.mean(hs[max(0,i-3):i+4])) for i in range(len(hs))]
    for i in range(1,len(q['p'])):
        a,b=q['p'][i-1],q['p'][i];z=seg(a,b,13);sl,t,dist,tc,_,_=z;m=(dist<5.6)&(dist<bb[sl]);val[sl][m]=(hs[i-1]+(hs[i]-hs[i-1])*tc)[m];bb[sl][m]=dist[m];fixed[sl]|=m
roads(False)
RM=np.zeros_like(fixed)
for q in D['r']:
    if q['t']!=1:
        for a,b in zip(q['p'],q['p'][1:]):
            z=seg(a,b,q['w'])
            if z:RM[z[0]]|=z[2]<q['w']/2+1.7
# passages between residences: path, stairs, landing, stairs, path
def ramp(a,b,ya,yb,w,parts):
    a=np.array(a,float);b=np.array(b,float);S=[0];Y=[ya];rise=(yb-ya)/len(parts)
    for i,(p,q) in enumerate(parts):S+= [p,q];Y+=[ya+rise*i,ya+rise*(i+1)];flight(a+(b-a)*p,a+(b-a)*q,ya+rise*i,ya+rise*(i+1),w)
    S.append(1);Y.append(yb);s=seg(a,b,w);sl,t,dist,tc,_,_=s;m=(dist<w/2+1.2)&(t>-.02)&(t<1.02)&~RM[sl];val[sl][m]=np.interp(tc,S,Y)[m];fixed[sl]|=m
for a,b in[((-298,190),(-292,263)),((-157,176),(-150,250)),((-13,162),(-7,235)),((124,146),(133,220))]:
    a=np.array(a)/2;b=np.array(b)/2;ramp(a,b,at(val,*a),at(val,*b),4.4,[(.2,.38),(.6,.78)])
for i in range(6):
    s=sh(i)
    for a,b in(((242,246),(231,268)),((180,247),(197,272))):
        a=(np.array(a)+s)/2;b=(np.array(b)+s)/2;ya,yb=at(val,*a),at(val,*b)
        if yb-ya>.5:ramp(a,b,ya,yb,4,[(.1,.9)])
# schools -> stairs down -> oval road -> stairs up -> library and auditorium lawn
prom=[q['p'] for q in D['r'] if q['t']==1]
def dprom(x,z):
    m=99
    for p in prom:
        for a,b in zip(p,p[1:]):
            dx,dz=b[0]-a[0],b[1]-a[1];L=dx*dx+dz*dz or 1;t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/L));m=min(m,math.hypot(a[0]+dx*t-x,a[1]+dz*t-z))
    return m
big=[]
for hi,lo in[((-101,-15),(-97,-39)),((11,-2),(9,-32)),((133,-45),(109,-74)),((188,-93),(149,-127)),((-178,-56),(-164,-73))]:
    hi=np.array(hi)/2;lo=np.array(lo)/2;yl=at(val,*lo);yh=max(at(val,*hi),yl+.6);L=np.hypot(*(hi-lo));ramp(lo,hi,yl,yh,5.4,[(.06,.42),(.58,.94)] if L>10.5 else [(.05,.95)]);big.append(stairs[-1]);print('big stairs',round(yl,1),round(yh,1))
esp=[]
for a,w in[((9,-45),6),((-97,-55),6),((98,-84),6),((-178,-134),5),((128,-158),11),((-10,-248),6),((-78,-238),6)]:
    a=np.array(a)/2;c=np.array((-28,-146))/2;d=(c-a)/np.hypot(*(c-a))
    if w==11:d=np.array((-1.,0))
    k=np.hypot(*((a-np.array(EC))/ER));lo=a+d*((k-.965)*min(ER) if k>.965 else 0);yl=at(val,*(lo-d*1.5));L=max(5,(PLAT-yl)*1.9);n0=len(stairs);ramp(lo,lo+d*L,yl,PLAT,w,[(.04,.98)]);esp.append(n0);print('esplanade stairs',round(yl,1),PLAT)
h=val.copy()
for _ in range(500):
    n=np.pad(h,1,'edge');n=(n[:-2,1:-1]+n[2:,1:-1]+n[1:-1,:-2]+n[1:-1,2:])/4*.97+base*.03;h=np.where(fixed,val,n)
print('height range',h.min(),h.max(),'cells steep',int((np.hypot(*np.gradient(h,C))>.75).sum()))
# walls: campus fence and residence walls, opened wherever a road or path crosses
def segd(a,b,x,z):
    dx,dz=b[0]-a[0],b[1]-a[1];L=dx*dx+dz*dz or 1;t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/L));return math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)
lines=[(a,b,q['w']/2+1.0) for q in D['r'] for a,b in zip(q['p'],q['p'][1:])]+[(g[:2],D['g'][j][:2],1.6) for g in D['g'] for j in g[2]]
def pin(p,x,z):
    c=False
    for i in range(len(p)):
        a,b=p[i],p[i-1]
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:c=not c
    return c
def free(x,z):return all(segd(a,b,x,z)>w for a,b,w in lines) and not any(pin(b['p'],x,z) or min(segd(b['p'][i],b['p'][i-1],x,z) for i in range(len(b['p'])))<.8 for b in D['b'] if abs(b['_c'][0]-x)<70 and abs(b['_c'][1]-z)<70)
walls=[]
for i in range(6):
    for g in[np.array((148,277.))-57*v,np.array((278,263.))-55*v]+([] if i==5 else [np.array((148,277.)),np.array((278,263.))]):
        g=(g+sh(i))/2;lines.append((list(g-3*u),list(g+3*u),3.4))
def wall(p,kind,close=True):
    for a,b in zip(p,p[1:]+p[:1] if close else p[1:]):
        L=math.dist(a,b);n=max(1,round(L/3))
        for i in range(n):
            q=[[a[k]+(b[k]-a[k])*t for k in(0,1)] for t in(i/n,(i+1)/n)];mid=[(q[0][k]+q[1][k])/2 for k in(0,1)]
            if all(free(*z) for z in(q[0],mid,q[1])) and all(-219<z[0]<262 and -200<z[1]<238 for z in q):walls.append([kind]+[round(z,1) for z in q[0]+q[1]])
import xml.etree.ElementTree as E
r=E.parse('osm/m.osm').getroot();N={n.get('id'):[(float(n.get('lon'))-2.8661)*111320*math.cos(math.radians(36.6891))/2,-(float(n.get('lat'))-36.6891)*110950/2] for n in r.iter('node')}
for w in r.iter('way'):
    if w.get('id')=='387256106':wall([N[n.get('ref')] for n in w.iter('nd')][:-1],0)
gates=[]
for i in range(6):
    s=sh(i);W=np.array((148,277.))+s;Ea=np.array((278,263.))+s;S=82 if i==5 else 124
    wall([list(q/2) for q in(W-117*v,Ea-116*v,Ea+S*v,W+S*v)],1)
    P=[(W-57*v,2,-1),(Ea-55*v,0,1)]+([] if i==5 else [(W,1,-1),(Ea,1,1)])
    for p,kd,dr in P:gates.append([NUM[i],kd]+[round(float(q)/2,1) for q in p]+[dr])
print(len(walls),'wall pieces',len(stairs),'flights')
# coarse surroundings
cs=20;cx=np.arange(-620,641,cs);cz=np.arange(-620,641,cs);co=np.array([[(cop(x*2,z*2)-REF)*VS for x in cx] for z in cz]);co=gaussian_filter(co,.6)+corr(*np.meshgrid(cx*2.,cz*2.))*VS
b64=lambda A:base64.b64encode(np.round(A*100).astype('<i2').tobytes()).decode()
for b in D['b']:del b['_c']
nd=np.load('sat/ndvi.npy');ndv=lambda x,z:nd[int(min(max((z*2+420)/5,0),nd.shape[0]-1)),int(min(max((x*2+460)/5,0),nd.shape[1]-1))]
import random;random.seed(3)
el=lambda x,z:math.hypot((x-EC[0])/ER[0],(z-EC[1])/ER[1])
ok=lambda t,m=0:all(segd(s[:2],s[3:5],*t)>s[6]/2+1.6 for s in stairs) and all(segd(w[1:3],w[3:5],*t)>.9 for w in walls) and all(math.hypot(g[2]-t[0],g[3]-t[1])>8 for g in gates) and all(segd(a,b,*t)>w-.2+m for a,b,w in lines) and all(not pin(b['p'],*t) and min(segd(b['p'][i],b['p'][i-1],*t) for i in range(len(b['p'])))>2 for b in D['b'] if abs(b['p'][0][0]-t[0])<70 and abs(b['p'][0][1]-t[1])<70)
palms=[];cell={}
def far(x,z,m):
    k=(int(x//8),int(z//8));return all(math.hypot(x-a,z-b)>m for i in(-1,0,1) for j in(-1,0,1) for a,b in cell.get((k[0]+i,k[1]+j),[]))
def add(L,x,z):x=round(x,1);z=round(z,1);L.append([x,z]);cell.setdefault((int(x//8),int(z//8)),[]).append((x,z))
for q in D['r']:
    if q['t']==1 or q['w']==3.6:continue
    acc=0
    for a,b in zip(q['p'],q['p'][1:]):
        L=math.dist(a,b)
        while L and acc<L:
            f=acc/L
            for sd in(-1,1):
                x=a[0]+(b[0]-a[0])*f-(b[1]-a[1])/L*sd*(q['w']/2+1.25);z=a[1]+(b[1]-a[1])*f+(b[0]-a[0])/L*sd*(q['w']/2+1.25)
                if -218<x<260 and -198<z<236 and far(x,z,6.5) and ok((x,z)):add(palms,x,z)
            acc+=7
        acc-=L
for x in range(-60,8,15):
    for sd,z in((-1,-151),(1,-134)):add(palms,x/2,(z-(x+60)*.1)/2)
T=[]
for gx in range(-216,260,5):
    for gz in range(-196,236,5):
        x=gx+random.uniform(-.8,.8);z=gz+random.uniform(-.8,.8)
        if el(x,z)>1.08 and ndv(x,z)>.33 and random.random()<.62 and far(x,z,4.2) and ok((x,z),.8):add(T,x,z)
D['c']=[c for c in D['c'] if all(segd(a,b,c[0],c[1])>q['w']/2+1.35 for q in D['r'] for a,b in zip(q['p'],q['p'][1:]))]
D['t']=T;D['pl']=palms;print(len(T),'trees',len(palms),'palms')
hed=[]
for k in(1.13,1.2,1.27):
    for i in range(0,360,2):
        a=math.radians(i-90);x=EC[0]+math.sin(a)*ER[0]*k;z=EC[1]+math.cos(a)*ER[1]*k
        if i<=196 and ndv(x,z)>-.1 and all(segd(p,q,x,z)>w+.4 for p,q,w in lines) and all(segd(s[:2],s[3:5],x,z)>s[6]/2+1.3 for s in stairs) and all(not pin(b['p'],x,z) and min(segd(b['p'][i2],b['p'][i2-1],x,z) for i2 in range(len(b['p'])))>1.5 for b in D['b'] if abs(b['p'][0][0]-x)<70 and abs(b['p'][0][1]-z)<70):hed.append([round(x,1),round(z,1),round(math.atan2(math.cos(a)*ER[0],-math.sin(a)*ER[1]),2)])
D['hd']=hed;D['pt']=PLAT;D['es']=esp;D['nv']={'w':nd.shape[1],'h':nd.shape[0],'d':base64.b64encode((np.clip((nd+.05)/.6,0,1)*255).astype('uint8').tobytes()).decode()}
D.update(h={'x':X0,'z':Z0,'c':C,'nx':nx,'nz':nz,'d':b64(h)},o={'x':-620,'z':-620,'c':cs,'nx':len(cx),'nz':len(cz),'d':b64(co)},s=stairs,f=walls,e=gates)
open('../web/campus.js','w').write('/* Campus data. Outlines: OpenStreetMap contributors (ODbL). Heights: Copernicus GLO-30 DEM, corrected with a bike ride on campus (barometer). Vegetation (nv): Sentinel-2, 14 Dec 2026. Half scale horizontally, 0.8 vertically.\n b buildings, r roads, g walking graph, t trees, c cars, p parking, l rail, h height grid, o outer heights, s stairs, f walls, e residence gates, pl palms, hd hedges, es esplanade stairs, pt esplanade level */\nconst CAMPUS='+json.dumps(D,separators=(',',':'))+';\n')
import os;print(os.path.getsize('../web/campus.js'))
