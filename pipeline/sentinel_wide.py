import math,numpy as np,rasterio
from rasterio.warp import transform
from PIL import Image
LA,LO=36.6891,2.8661;KX=111320*math.cos(math.radians(LA));KY=110950
u='/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/31/S/DA/2026/12/S2A_31SDA_20261214_1_L2A/TCI.tif'
n=512;g=(np.arange(n)+.5)/n*2520-1240;xs,ys=np.meshgrid(g,g)
with rasterio.open(u) as d:
    X,Y=transform('EPSG:4326',d.crs,(LO+xs.ravel()/KX).tolist(),(LA-ys.ravel()/KY).tolist());c,r=~d.transform*(np.array(X),np.array(Y));r=r.astype(int);c=c.astype(int)
    W=d.read(window=((r.min(),r.max()+1),(c.min(),c.max()+1)))
im=np.moveaxis(W[:,r-r.min(),c-c.min()].reshape(3,n,n),0,2).astype('uint8');Image.fromarray(im).save('sat/wide.png');print(im.mean((0,1)))
