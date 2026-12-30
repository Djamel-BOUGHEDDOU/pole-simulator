# Height correction in metres, from a bike ride with a barometer (ride_heights.csv). Added to the smoothed satellite heights.
import numpy as np
from scipy.ndimage import gaussian_filter,map_coordinates
from dem import cop
P=np.loadtxt('ride_heights.csv',delimiter=',',skiprows=1)
C=4;X0,X1,Z0,Z1=-1300,1320,-1300,1320;nx=(X1-X0)//C+1;nz=(Z1-Z0)//C+1
def smooth_cop():
    # same smoothing as terrain.py: sigma 36 m on a 4 m grid
    a,b=-600,680;n=(b-a)//C+1;A=np.array([[cop(a+C*i,a+C*j) for i in range(n)] for j in range(n)]);return gaussian_filter(A,9),a
_S,_a=smooth_cop()
_res=P[:,2]-map_coordinates(_S,[(P[:,1]-_a)/C,(P[:,0]-_a)/C],order=1)
F=np.zeros((nz,nx));_u=(P[:,0]-X0)/C;_v=(P[:,1]-Z0)/C;_i=np.round(_u).astype(int);_j=np.round(_v).astype(int)
W0=np.zeros_like(F);np.add.at(W0,(_j,_i),1)
for s,k in((60,.02),(25,.05),(10,.08),(5,.08)):          # wide shape first, then finer detail; fades to zero away from the ride
    left=_res-map_coordinates(F,[_v,_u],order=1);A=np.zeros_like(F);np.add.at(A,(_j,_i),left);s/=C
    w=gaussian_filter(W0,s);F+=gaussian_filter(A,s)/(w+k*.16*(1 if s>3 else 1))
def corr(x,z):
    return map_coordinates(F,[np.atleast_1d((np.asarray(z)-Z0)/C).ravel(),np.atleast_1d((np.asarray(x)-X0)/C).ravel()],order=1,mode='constant').reshape(np.shape(x))
if __name__=='__main__':
    e=_res-map_coordinates(F,[_v,_u],order=1);print('before: median',np.median(abs(_res)).round(2),'p90',np.percentile(abs(_res),90).round(2),'| after: median',np.median(abs(e)).round(2),'p90',np.percentile(abs(e),90).round(2),'m');print('correction',F.min().round(1),F.max().round(1),'at map edge',abs(F[:,:20]).max().round(2))
    print('far decay E',[round(float(corr(x,300)),1) for x in range(300,800,50)],'S',[round(float(corr(280,z)),1) for z in range(350,800,50)])
