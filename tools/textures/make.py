"""Ground textures from our own photos. The photos stay outside the repository.

    python tools/textures/make.py [zip or folder with the photos]

For each surface: flattens the perspective, evens out the light, makes it repeat without a seam, writes WebP and meta.json.
How the ground is flattened: phone held upright, so the horizon is a known row; eye height gives the distances. Sizes are within about 10%.
"""
import io,json,pathlib,sys,zipfile
import numpy as np
from PIL import Image,ImageFilter,ImageOps
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=ROOT/'assets'/'textures'
PHOTOS=pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else ROOT.parent/'campus-photos'/'pole-life-source.zip'
EYE=1.6
# horizon: row of eye level. f: focal length in pixels = long side x 25 mm / 36 mm x zoom, from the data in the photo. near, left: corner of the patch in metres from the phone. size: metres that repeat
SURFACES={'promenade':dict(photo='20250425_184455.jpg',horizon=2000,f=5860,near=5.55,left=-.95,size=1.6,pixels=512,shows='Stamped stone in front of ENSIA')}
def photo(name):
    if PHOTOS.is_dir():return Image.open(PHOTOS/name)
    with zipfile.ZipFile(PHOTOS) as z:return Image.open(io.BytesIO(z.read(next(n for n in z.namelist() if n.rsplit('/',1)[-1]==name))))
def flatten(im,s,extra):
    """The ground seen from straight above, near side at the bottom."""
    n=round(s['pixels']*(1+extra));m=s['size']/s['pixels'];a=np.asarray(im,np.float32)
    v,u=np.mgrid[0:n,0:n];d=s['near']+(n-1-v)*m;x=s['left']+u*m
    X=im.width/2+x*s['f']/d;Y=s['horizon']+EYE*s['f']/d
    assert X.min()>=0 and X.max()<im.width-1 and Y.max()<im.height-1,('outside the photo',X.min(),X.max(),Y.max())
    i,j=X.astype(int),Y.astype(int);p,q=(X-i)[...,None],(Y-j)[...,None]
    return (a[j,i]*(1-p)+a[j,i+1]*p)*(1-q)+(a[j+1,i]*(1-p)+a[j+1,i+1]*p)*q
def even(a,r):
    pad=r*2;b=np.pad(a,((pad,pad),(pad,pad),(0,0)),'reflect').clip(0,255).astype(np.uint8)
    low=np.asarray(Image.fromarray(b).filter(ImageFilter.GaussianBlur(r)),np.float32)[pad:-pad,pad:-pad]
    return a/np.maximum(low,1)*a.mean((0,1))
def wrap(a,n):
    """Cuts along the line where both sides look most alike, so no stone is blended with another."""
    o=a.shape[1]-n;L,R=a[:,:o],a[:,n:];e=((L-R)**2).sum(2);c=e.copy()
    for y in range(1,len(c)):
        k=np.pad(c[y-1],1,constant_values=1e18);c[y]+=np.minimum(np.minimum(k[:-2],k[1:-1]),k[2:])
    x=int(c[-1].argmin());w=np.zeros(e.shape,np.float32)
    for y in range(len(c)-1,-1,-1):
        w[y]=np.clip((np.arange(o)-x)/3+.5,0,1)
        if y:
            lo=max(0,x-1);x=lo+int(c[y-1,lo:x+2].argmin())
    r=a[:,:n].copy();r[:,:o]=R*(1-w[...,None])+L*w[...,None];return r
for name,s in SURFACES.items():
    im=ImageOps.exif_transpose(photo(s['photo'])).convert('RGB');n=s['pixels']
    a=even(flatten(im,s,.25),n//4);a=wrap(a,n);a=wrap(a.transpose(1,0,2),n).transpose(1,0,2)
    d=OUT/name;d.mkdir(parents=True,exist_ok=True);t=Image.fromarray(a.clip(0,255).astype(np.uint8));t.save(d/'color.webp',quality=82,method=6)
    (d/'meta.json').write_text(json.dumps({'shows':s['shows'],'metres':s['size'],'photo':s['photo'],'author':'Pole Simulator team','average':'#%02x%02x%02x'%tuple(int(v) for v in a.mean((0,1)))},indent=1)+'\n',encoding='utf-8')
    print(name,t.size,(d/'color.webp').stat().st_size//1024,'KB')
