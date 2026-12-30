import xml.etree.ElementTree as E,math,json,glob,base64,io,numpy as np
from PIL import Image,ImageEnhance
from scipy.ndimage import gaussian_filter
from dem import cop
from ride import corr
O=(36.6891,2.8661);N={};W={}
for f in glob.glob('osm2/t*.osm'):
    r=E.parse(f).getroot()
    for n in r.iter('node'):N[n.get('id')]=(round((float(n.get('lon'))-O[1])*111320*math.cos(math.radians(O[0]))/2,1),round(-(float(n.get('lat'))-O[0])*110950/2,1))
    for w in r.iter('way'):W[w.get('id')]=({k.get('k'):k.get('v') for k in w.iter('tag')},[n.get('ref') for n in w.iter('nd')])
B=[];R=[]
def area(p):return abs(sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p))))/2
for i,(t,ids) in W.items():
    p=[N[a] for a in ids if a in N]
    if len(p)<2:continue
    cx=sum(a for a,_ in p)/len(p);cz=sum(b for _,b in p)/len(p)
    if 'building' in t and len(p)>3 and t['building'] not in('no','roof'):
        if -230<cx<300 and -215<cz<250 or max(abs(cx),abs(cz))>600:continue
        q=[]
        for a in p[:-1]:
            if not q or math.dist(a,q[-1])>.7:q.append(a)
        A=area(q) if len(q)>2 else 0
        if A<14:continue
        try:l=float(t.get('building:levels',0))
        except:l=0
        h=l*2.7 if l else (13.5 if A>45 else 5.6)
        B.append([round(min(h,34),1)]+[c for a in q for c in a])
    elif t.get('highway') in('motorway','trunk','primary','secondary','tertiary','residential','unclassified','motorway_link','trunk_link','primary_link','secondary_link','service'):
        w={'motorway':11,'trunk':10,'primary':8,'secondary':7}.get(t['highway'].split('_')[0],4 if t['highway']!='service' else 2.6)
        if any(max(abs(a),abs(b))<620 for a,b in p):R.append([w]+[c for a in p for c in a])
im=Image.open('sat/wide.png');im=ImageEnhance.Brightness(im).enhance(1.12);im=ImageEnhance.Color(im).enhance(.85);b=io.BytesIO();im.save(b,'JPEG',quality=82)
c=10;X=np.arange(-620,641,c);h=np.array([[(cop(x*2,z*2)-112)*.8 for x in X] for z in X]);h=gaussian_filter(h,1.1)+corr(*np.meshgrid(X*2.,X*2.))*.8
a=np.asarray(im).astype(int);T=[];rng=np.random.default_rng(2)
for _ in range(9000):
    x,z=rng.uniform(-600,600,2)
    if -235<x<296 and -212<z<246:continue
    p=a[int((z+620)/1260*511),int((x+620)/1260*511)]
    if p[1]>p[0]*.98 and p[1]>p[2]*1.15 and p.sum()<330:T.append([round(float(x)),round(float(z))])
T=T[:700]
D={'b':B,'r':R,'t':T,'img':'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode(),'h':{'x':-620,'z':-620,'c':c,'nx':len(X),'nz':len(X),'d':base64.b64encode(np.round(h*100).astype('<i2').tobytes()).decode()}}
open('../web/town.js','w').write('/* Surroundings, half scale. Outlines and roads: OpenStreetMap contributors (ODbL). Image: modified Copernicus Sentinel-2 data, 14 Dec 2026. Heights: Copernicus GLO-30, corrected with a bike ride.\n b [height,x,z,...], r [width,x,z,...], t trees */\nconst TOWN='+json.dumps(D,separators=(',',':'))+';\n')
import os;print(len(B),'buildings',len(R),'roads',len(T),'trees',os.path.getsize('../web/town.js'),h.min(),h.max())
