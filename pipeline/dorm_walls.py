# Last step: closed walls round the six residences. Changes ../web/campus.js in place, run it once after terrain.py.
#   f kind 1: residence walls    e: gates [residence, kind (2 main and open, 1 or 0 closed), x, z, side]
#   dm: residences {n number, p wall outline, g main gate [x, z], o direction out of the gate}
#   g: the walking graph goes in and out through the main gate only
import json,math,re
from shapely.geometry import Polygon,LineString,Point
from shapely.ops import unary_union
F='../web/campus.js';T=open(F,encoding='utf-8').read();i=T.index('const CAMPUS=');HEAD=T[:i];D=json.loads(T[i+13:].rstrip().rstrip(';'))
if 'dm' in D:raise SystemExit('already done: run terrain.py first')
HEAD=HEAD.replace(' */',', dm residences (dorm_walls.py) */')
U=(.9948,-.1015);V=(.1015,.9948)
R0=[(-366,242),(-225,229),(-85,214),(58,200),(200,188),(346,172)];NUM=[5,4,3,2,1,6]
W=[((148+a-200)/2,(277+b-188)/2) for a,b in R0]
at=lambda o,a,b:(o[0]+U[0]*a+V[0]*b,o[1]+U[1]*a+V[1]*b)
def loc(o,p):x,z=p[0]-o[0],p[1]-o[1];return x*U[0]+z*U[1],x*V[0]+z*V[1]
builds=unary_union([Polygon(b['p']).buffer(0) for b in D['b']])
HALF=3.4;CLEAR=2.3
walls=[];gates=[];dms=[]
for o,n in zip(W,NUM):
    south=41 if n==6 else 62
    box=Polygon([at(o,0,-58.5),at(o,72,-58.5),at(o,72,south+16),at(o,0,south+16)])
    cut=[]
    for q in D['r']:
        for a,b in zip(q['p'],q['p'][1:]):
            L=math.dist(a,b)
            if not L:continue
            (a0,b0),(a1,b1)=loc(o,a),loc(o,b);along=abs(a1-a0)/L>.8
            if along and -45<(b0+b1)/2<30:continue                                   # streets inside the residence
            if q['t']==1 and all(3<k<61 for k in(a0,a1)):continue                      # its own footpaths
            cut.append(LineString([a,b]).buffer(q['w']/2+CLEAR))
    p=box.difference(unary_union(cut));c=Point(at(o,33,20))
    p=next(g for g in(p.geoms if hasattr(p,'geoms') else [p]) if g.contains(c) or g.distance(c)<1)
    p=Polygon(p.buffer(-1,join_style=2).buffer(1,join_style=2).exterior).simplify(.25)
    ring=LineString(p.exterior.coords)
    want=[(at(o,0,-28.5),2,-1),(at(o,65.4,-27.5),0,1)]+([] if n==6 else [(at(o,0,0),1,-1),(at(o,65.4,0),1,1)])
    gap=[]
    for g,kd,dr in want:
        s=LineString([(g[0]-U[0]*9,g[1]-U[1]*9),(g[0]+U[0]*5,g[1]+U[1]*5)]);h=ring.intersection(s)
        h=min(h.geoms,key=lambda k:k.distance(Point(g))) if hasattr(h,'geoms') and len(h.geoms) else h
        if h.is_empty:print('no wall at gate',n,kd);continue
        x,z=round(h.x,1),round(h.y,1);gates.append([n,kd,x,z,dr]);gap.append(LineString([(x-V[0]*HALF,z-V[1]*HALF),(x+V[0]*HALF,z+V[1]*HALF)]).buffer(.9,cap_style=2))
        if kd==2:main=[x,z]
    left=ring.difference(unary_union(gap))
    for l in(left.geoms if hasattr(left,'geoms') else [left]):
        c=list(l.coords)
        for a,b in zip(c,c[1:]):
            L=math.dist(a,b);k=max(1,round(L/3))
            for j in range(k):
                e=[a[m]+(b[m]-a[m])*(j+t)/k for t in(0,1) for m in(0,1)]
                if L>.05 and not builds.contains(LineString([e[:2],e[2:]])):walls.append([1]+[round(q,2) for q in e])
    dms.append({'n':n,'p':[[round(x,2),round(z,2)] for x,z in p.exterior.coords[:-1]],'g':main,'o':[-U[0],-U[1]]})
D['f']=[w for w in D['f'] if w[0]==0]+walls;D['e']=gates;D['dm']=dms
# nothing grows in a wall or in the main gate
WL=unary_union([LineString([w[1:3],w[3:5]]) for w in walls]);GP=unary_union([Point(d['g']).buffer(5) for d in dms])
for k in('t','pl','hd','c'):
    m=len(D[k]);D[k]=[q for q in D[k] if WL.distance(Point(q[:2]))>(2.4 if k=='c' else 1) and not GP.contains(Point(q[:2]))];print(k,'removed',m-len(D[k]))
# walking graph: join the two inner streets by the footpath with stairs, then cut everything that crosses a wall
P=[[g[0],g[1]] for g in D['g']];A=[set(g[2]) for g in D['g']]
def node(x,z):
    for i,q in enumerate(P):
        if math.dist(q,(x,z))<.4:return i
    best=None
    for i in range(len(P)):
        for j in A[i]:
            if j>i:
                s=LineString([P[i],P[j]]);d=s.distance(Point(x,z))
                if d<.3 and(best is None or d<best[0]):best=(d,i,j)
    P.append([round(x,1),round(z,1)]);A.append(set());k=len(P)-1
    if best:_,i,j=best;A[i].discard(j);A[j].discard(i);[(A[q].add(k),A[k].add(q)) for q in(i,j)]
    return k
LOOP=[(231,268),(242,246),(245,233),(246,220),(246,210),(244,201),(242,190),(237,180)]
for (ra,rb),n in zip(R0,NUM):
    l=LineString([((x+ra-200)/2,(z+rb-188)/2) for x,z in LOOP]);l=LineString([(2*l.coords[0][0]-l.coords[1][0],2*l.coords[0][1]-l.coords[1][1])]+list(l.coords))
    pts=[(l.project(Point(c)),c) for c in l.coords[1:]]
    for i in range(len(P)):
        for j in list(A[i]):
            if j>i:
                h=l.intersection(LineString([P[i],P[j]]))
                if h.geom_type=='Point':pts.append((l.project(h),(h.x,h.y)))
    pts.sort();ks=[node(*c) for _,c in pts if not builds.contains(Point(c))]
    for a,b in zip(ks,ks[1:]):
        if a!=b:A[a].add(b);A[b].add(a)
OPEN={tuple(d['g']):Point(d['g']).buffer(3) for d in dms};BAR=unary_union([LineString(d['p']+d['p'][:1]) for d in dms]).difference(unary_union(list(OPEN.values())))
cutn=0
for i in range(len(P)):
    for j in list(A[i]):
        if j>i and LineString([P[i],P[j]]).intersects(BAR):A[i].discard(j);A[j].discard(i);cutn+=1
best=set()
left=set(range(len(P)))
while left:
    s=left.pop();q=[s];c={s}
    while q:
        for b in A[q.pop()]:
            if b not in c:c.add(b);q.append(b)
    left-=c;best=max(best,c,key=len)
ix={a:i for i,a in enumerate(sorted(best))};D['g']=[[*P[a],sorted(ix[b] for b in A[a])] for a in sorted(best)]
print('walls',len(walls),'gates',len(gates),'graph',len(P),'->',len(ix),'cut',cutn)
for d in dms:
    q=Polygon(d['p']);print(d['n'],'area',round(q.area),'nodes inside',sum(q.contains(Point(g[:2])) for g in D['g']))
open(F,'w',encoding='utf-8',newline='\n').write(HEAD+'const CAMPUS='+json.dumps(D,separators=(',',':'))+';\n')
