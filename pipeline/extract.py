import xml.etree.ElementTree as E,math,json,random
random.seed(4);S=.5;O=(36.6891,2.8661);r=E.parse('osm/m.osm').getroot()
N={n.get('id'):(round((float(n.get('lon'))-O[1])*111320*math.cos(math.radians(O[0]))*S,1),round(-(float(n.get('lat'))-O[0])*110950*S,1)) for n in r.iter('node')}
W={};
for w in r.iter('way'):W[w.get('id')]=({k.get('k'):k.get('v') for k in w.iter('tag')},[n.get('ref') for n in w.iter('nd') if n.get('ref') in N])
X0,X1,Z0,Z1=-220,262,-200,238
area=lambda p:abs(sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p))))/2
def ring(ids):
    p=[N[i] for i in ids]
    if p[0]==p[-1]:p=p[:-1]
    q=[]
    for a in p:
        if not q or math.dist(a,q[-1])>.35:q.append(a)
    return q
def pip(p,x,z):
    c=False
    for i in range(len(p)):
        a,b=p[i],p[i-1]
        if (a[1]>z)!=(b[1]>z) and x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]:c=not c
    return c
def segd(a,b,x,z):
    dx,dz=b[0]-a[0],b[1]-a[1];L=dx*dx+dz*dz;t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/L)) if L else 0
    return math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)
holes={};outer=set();inner=set();kind={}
for x in r.iter('relation'):
    t={k.get('k'):k.get('v') for k in x.iter('tag')}
    if 'building' in t and t.get('type')=='multipolygon':
        o=[m.get('ref') for m in x.iter('member') if m.get('role')=='outer'];i=[m.get('ref') for m in x.iter('member') if m.get('role')=='inner']
        if len(o)==1 and o[0] in W:holes[o[0]]=[ring(W[k][1]) for k in i if k in W];outer.add(o[0]);kind[o[0]]=t['building'];inner|=set(i)
B=[]
for i,(t,ids) in W.items():
    if not('building' in t or i in outer) or i in inner or len(ids)<4:continue
    p=ring(ids)
    if len(p)<3 or area(p)<5:continue
    cx=sum(a for a,_ in p)/len(p)/S;cz=sum(b for _,b in p)/len(p)/S
    if not(-240<cx*S<300 and -215<cz*S<250):continue
    k,h='x',9
    e=i[-6:]
    if i in outer:
        print('outer',i,round(cx),round(cz),kind[i],round(area(p)))
        k,h=('dorm',15) if -430<cx<430 and 270<cz<460 else ('home',13)
    elif e=='527115':k,h='lib',11
    elif e=='527116':k,h='aud',12
    elif e=='064031':k,h='math',10
    elif e=='066776':k,h='auto',10
    elif e=='066777':k,h='nano',10
    elif e in('817021','817022','817023','817024','817025','817027'):k,h='resto',6.5
    elif e in('817016','817018','817019','817020','817026','064037','064036'):k,h='dir',8
    elif -52<cx<100 and 0<cz<142:k,h='ai',9.6 if area(p)>25 else 7
    elif -206<cx<-60 and -5<cz<135:k,h='cyber',9.6 if area(p)>25 else 7
    elif cx>440 and cz>-260:k,h='home',12
    elif cx>330 and cz<-260:k,h='sta',5
    elif cz>330 or area(p)<20:k,h='small',4
    if cx<-440:k,h='home',13
    B.append({'k':k,'h':h,'e':e,'p':p,'q':holes.get(i,[])})
wd={'primary':8,'primary_link':6,'secondary':7,'tertiary':6.5,'residential':5.5,'service':4.6}
R=[];adj={};nid={}
for i,(t,ids) in W.items():
    h=t.get('highway')
    if not h or t.get('tunnel'):continue
    p=[N[a] for a in ids]
    if not any(X0-60<a<X1+60 and Z0-60<b<Z1+40 for a,b in p):continue
    foot=h in('footway','path','steps','pedestrian');a=t.get('service')=='parking_aisle'
    R.append({'w':3.8 if foot else 3.6 if a else wd.get(h,5),'t':1 if foot else 2 if h.startswith(('primary','trunk','motorway','secondary')) else 0,'p':p})
    if h.startswith(('trunk','motorway')):continue
    for u,v in zip(ids,ids[1:]):
        if all(X0<N[z][0]<X1 and Z0<N[z][1]<Z1 for z in(u,v)) and u!=v:adj.setdefault(u,set()).add(v);adj.setdefault(v,set()).add(u)
def comps():
    seen=set();out=[]
    for s in adj:
        if s in seen:continue
        q=[s];seen.add(s);c=[]
        while q:
            a=q.pop();c.append(a)
            for b in sorted(adj[a]):
                if b not in seen:seen.add(b);q.append(b)
        out.append(c)
    return sorted(out,key=len,reverse=True)
C=comps();print('components',[len(c) for c in C])
polys=[b['p'] for b in B]
for c in C[1:]:
    m=min(((math.dist(N[a],N[b]),a,b) for a in c for b in C[0]))
    if m[0]<14:adj[m[1]].add(m[2]);adj[m[2]].add(m[1])
main=comps()[0];ix={a:i for i,a in enumerate(main)};G=[[*N[a],[ix[b] for b in sorted(adj[a])]] for a in main];print('graph',len(G))
P=[ring(ids) for t,ids in W.values() if t.get('amenity')=='parking' and len(ids)>3 and X0<N[ids[0]][0]<X1+30 and Z0-5<N[ids[0]][1]<Z1]
rail=[[N[a] for a in ids] for t,ids in W.values() if t.get('railway')=='rail' and any(-100<N[a][0]<400 for a in ids)]
def clear(x,z,m,roads=True):
    for p in polys:
        if pip(p,x,z) or min(segd(p[i],p[i-1],x,z) for i in range(len(p)))<m:return False
    if roads:
        for q in R:
            for a,b in zip(q['p'],q['p'][1:]):
                if segd(a,b,x,z)<q['w']/2+1.1:return False
        if any(pip(p,x,z) for p in P):return False
    return True
T=[]
far=lambda x,z,m:all(math.hypot(x-a,z-b)>m for a,b in T)
for q in R:
    if q['t']==2:continue
    acc=0
    for a,b in zip(q['p'],q['p'][1:]):
        L=math.dist(a,b)
        while acc<L and L>0:
            f=acc/L;x=a[0]+(b[0]-a[0])*f;z=a[1]+(b[1]-a[1])*f;nx,nz=-(b[1]-a[1])/L,(b[0]-a[0])/L
            for s in(-1,1):
                xx,zz=x+nx*s*(q['w']/2+2),z+nz*s*(q['w']/2+2)
                if X0<xx<X1 and Z0<zz<Z1 and far(xx,zz,9) and clear(xx,zz,2.6):T.append((round(xx,1),round(zz,1)))
            acc+=11
        acc-=L
for _ in range(500):
    x,z=random.uniform(X0,X1),random.uniform(Z0,Z1)
    if far(x,z,14) and clear(x,z,4) and math.hypot((x+20)/42,(z+72)/30)>1:T.append((round(x,1),round(z,1)))
cars=[]
for i,(t,ids) in W.items():
    if t.get('service')!='parking_aisle':continue
    p=[N[a] for a in ids]
    for a,b in zip(p,p[1:]):
        L=math.dist(a,b);k=3
        while k<L-3:
            f=k/L;s=random.choice((-1,1));nx,nz=-(b[1]-a[1])/L,(b[0]-a[0])/L;x,z=a[0]+(b[0]-a[0])*f+nx*s*3.4,a[1]+(b[1]-a[1])*f+nz*s*3.4
            if random.random()<.45 and X0<x<X1 and Z0<z<Z1 and clear(x,z,2.4,False) and any(pip(q,x,z) for q in P) and all(math.hypot(x-c[0],z-c[1])>3.2 for c in cars):cars.append((round(x,1),round(z,1),round(math.atan2(nx,nz),2)))
            k+=2.6
print(len(B),'b',len(R),'r',len(T),'trees',len(cars),'cars',len(P),'parks',len(rail),'rail')
D={'b':B,'r':R,'g':G,'t':T,'c':cars,'p':P,'l':rail,'w':[X0,X1,Z0,Z1]}
open('campus.json','w').write(json.dumps(D,separators=(',',':')));print(len(open('campus.json').read()))
