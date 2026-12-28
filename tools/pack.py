import sys,numpy as np,gzip,os
N=128;raw=open(sys.argv[1],'rb').read();fs=N*N*7;out=sys.argv[2];os.makedirs(out,exist_ok=True)
nf=len(raw)//fs
P=np.stack([np.frombuffer(raw,np.int16,N*N*3,i*fs).reshape(N,N,3) for i in range(nf)]);A=np.stack([np.frombuffer(raw,np.uint8,N*N,i*fs+N*N*6).reshape(N,N) for i in range(nf)])
P=(P.astype(np.int32)+4)>>3  # 13 bit
def enc(P,A):
    # second-order row prediction, zigzag, split bytes
    d=P.astype(np.int32).copy();d[:,:,1:]-=P[:,:,:-1];e=d.copy();e[:,:,2:]-=d[:,:,1:-1];r=e.copy();r[:,1:]-=e[:,:-1]
    z=((r<<1)^(r>>31)).astype(np.uint16);z=np.moveaxis(z,3,1)
    a=(A>>2).astype(np.int16);b=a.copy();b[:,:,1:]-=a[:,:,:-1]
    return gzip.compress((z&255).astype(np.uint8).tobytes()+(z>>8).astype(np.uint8).tobytes()+(b&255).astype(np.uint8).tobytes(),9)
for n,s in(('first',slice(0,1)),('rest',slice(1,nf))):
    b=enc(P[s],A[s]);open(f'{out}/{n}.bin','wb').write(b);print(n,len(b))
