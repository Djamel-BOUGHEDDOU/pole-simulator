import math,io,subprocess,json,numpy as np,rasterio
from rasterio.warp import transform
from PIL import Image,ImageDraw
from concurrent.futures import ThreadPoolExecutor
LA,LO=36.6891,2.8661;KX=111320*math.cos(math.radians(LA));KY=110950
X0,X1,Y0,Y1=-460,560,-420,490   # real metres east/south of the pin
def merc(x,y,z):
    la=LA-y/KY;lo=LO+x/KX;n=2**z*256;return (lo+180)/360*n,(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
u='/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/31/S/DA/2026/12/S2A_31SDA_20261214_1_L2A/'
xs,ys=np.meshgrid(np.arange(X0,X1,5)+2.5,np.arange(Y0,Y1,5)+2.5)
def rd(n):
    with rasterio.open(u+n) as d:
        X,Y=transform('EPSG:4326',d.crs,(LO+xs.ravel()/KX).tolist(),(LA-ys.ravel()/KY).tolist());c,r=~d.transform*(np.array(X),np.array(Y));r=r.astype(int);c=c.astype(int);r0,c0=r.min(),c.min()
        W=d.read(window=((r0,r.max()+1),(c0,c.max()+1)));return W[:,r-r0,c-c0].reshape(-1,*xs.shape)
R,N=rd('B04.tif')[0].astype(float),rd('B08.tif')[0].astype(float);nd=(N-R)/(N+R+1);np.save('sat/ndvi.npy',nd)
