import numpy as np,rasterio,math,subprocess,io
from PIL import Image
O=(36.6891,2.8661)
ll=lambda x,y:(O[0]-y/110950,O[1]+x/89270)
d=rasterio.open('cop.tif');A=d.read(1)
def bil(A,r,c):
    i,j=int(r),int(c);f,g=r-i,c-j;return A[i,j]*(1-f)*(1-g)+A[i+1,j]*f*(1-g)+A[i,j+1]*(1-f)*g+A[i+1,j+1]*f*g
def cop(x,y):
    la,lo=ll(x,y);c,r=~d.transform*(lo,la);return bil(A,r-.5,c-.5)
Z=14;T={}
def ter(x,y):
    la,lo=ll(x,y);n=2**Z*256;px=(lo+180)/360*n-.5;py=(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n-.5
    def g(a,b):
        k=(a//256,b//256)
        if k not in T:
            q=subprocess.run(['curl','-s','-m','40',f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{k[0]}/{k[1]}.png'],capture_output=True).stdout;T[k]=np.array(Image.open(io.BytesIO(q)).convert('RGB')).astype(float)
        v=T[k][b%256,a%256];return v[0]*256+v[1]+v[2]/256-32768
    i,j=int(px),int(py);f,h=px-i,py-j;return g(i,j)*(1-f)*(1-h)+g(i+1,j)*f*(1-h)+g(i,j+1)*(1-f)*h+g(i+1,j+1)*f*h
if __name__=='__main__':
    for nm,F in(('copernicus',cop),('terrarium',ter)):
        print(nm);print('z\\x '+' '.join(f'{x:4d}' for x in range(-450,551,50)))
        for y in range(-450,501,50):print(f'{y:4d} '+' '.join(f'{F(x,y):4.0f}' for x in range(-450,551,50)))
