# dark, close, encrypted. one sound world: keys, bolt, ticks, breath
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
SR=48000;T=26;N=SR*T;R=np.random.default_rng(11);B={k:np.zeros((N+SR*4,2)) for k in('low','perc','air','lead','fx')}
def add(b,x,t,g=1,p=0):
    i=int(t*SR)
    if i<0:x=x[-i:];i=0
    n=min(len(x),len(B[b])-i);a=(p+1)*np.pi/4;B[b][i:i+n,0]+=x[:n]*g*np.cos(a)*1.41;B[b][i:i+n,1]+=x[:n]*g*np.sin(a)*1.41
tt=lambda d:np.arange(int(d*SR))/SR;hz=lambda m:440*2**((m-69)/12)
def bp(x,a,b=None,k='band'):return sosfilt(butter(2,[a,b] if k=='band' else a,k,fs=SR,output='sos'),x)
nz=lambda t:R.normal(size=len(t))
def key(v=1,f=1.):# one keyboard key: a click down, a small body, a click up
    t=tt(.16);d=bp(nz(t),1800*f,6500*f)*np.exp(-t/.0035)+np.sin(2*np.pi*(310*f)*t)*np.exp(-t/.018)*.5;u=np.where(t>.07,bp(nz(t),2500*f,8000)*np.exp(-np.maximum(t-.07,0)/.003)*.35,0);return (d+u)*v*.5
def bolt():# lock bolt: metal slide into a heavy stop
    t=tt(1.1);s=bp(nz(t),900,3200)*np.exp(-((t-.035)/.022)**2)*.5;h=np.where(t>.07,1,0);q=np.maximum(t-.07,0);m=sum(np.sin(2*np.pi*f*q)*np.exp(-q*d)*a for f,d,a in((172,14,1),(431,22,.5),(1130,30,.3),(1874,38,.18)));return s+h*(m*.7+np.sin(2*np.pi*(52*q+40*.03*(1-np.exp(-q/.03))))*np.exp(-q/.16)*1.1+bp(nz(t),300,2500)*np.exp(-q/.012)*.6)
def thud():t=tt(.5);return np.tanh(1.7*np.sin(2*np.pi*(44*t+85*.03*(1-np.exp(-t/.03))))*np.exp(-t/.15))+bp(nz(t),200,1400)*np.exp(-t/.01)*.3
def sub(m,d):t=tt(d);w=hz(m);return np.tanh(1.3*(np.sin(2*np.pi*w*t)+.35*np.sin(4*np.pi*w*t)*np.exp(-t/.2)))*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.05)
def tick(f):t=tt(.03);return np.sin(2*np.pi*f*t)*np.exp(-t/.004)
def breath(ms,d,vow=(420,900,2500),at=.5):# airy voices
    t=tt(d);x=0
    for m in ms:
        for c in(-.08,.0,.07):
            ph=2*np.pi*np.cumsum(hz(m+c)*(1+.003*np.sin(2*np.pi*(4.6+c*3)*t+c*30)))/SR;x=x+sum(np.sin(k*ph+c*9*k)/k**1.1 for k in range(1,9))
    x=x/len(ms)+nz(t)*.55;y=sum(bp(x,f*.86,f*1.16)*a for f,a in zip(vow,(1,.6,.22)));return y*np.minimum(1,t/at)*np.minimum(1,(d-t)/min(.5,d/3))*.55
def felt(m,d=2.2,v=1):
    t=tt(d);w=hz(m);x=sum(np.sin(2*np.pi*w*k*np.sqrt(1+.0003*k*k)*t+k)*np.exp(-t*(1.3+.8*k)*(w/300)**.3)/k**1.5 for k in range(1,8));return (x+bp(nz(t),300,1500)*np.exp(-t/.02)*.25)*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.1)*v*.4
def rush(d,up=1,lo=250,hi=6000):
    t=tt(d);k=t/d if up else 1-t/d;x=nz(t);o=0
    for c in np.geomspace(lo,hi,7):o=o+bp(x,c*.75,min(c*1.35,2e4))*np.exp(-((np.log(c/lo)/np.log(hi/lo)-k)**2)/.03)
    return o*np.sin(np.pi*t/d)**1.2
def hit(v=1):t=tt(2.4);return (np.tanh(2.6*np.sin(2*np.pi*(36*t+90*.05*(1-np.exp(-t/.05))))*np.exp(-t/.5))+bp(nz(t),80,2200)*(np.exp(-t/.03)*.8+np.exp(-t/.45)*.12))*v
# harmony, D minor, changes every bar of 2 s
roots=[(0,26,[50,57,60,65]),(2,26,[50,57,64,65]),(3,22,[46,58,62,65]),(5,29,[53,57,60,67]),(6.25,24,[48,55,62,64]),(8,26,[50,57,62]),(9.6,26,[50,57,65,69]),(11,24,[48,60,64,67]),(12.5,22,[46,58,65,69]),(14,29,[53,60,65,69]),(15.5,24,[48,60,64,67]),(16.5,26,[50,60,65,69]),(18.9,22,[46,57,62,65]),(20.5,33,[45,57,61,64]),(22,26,[50,57,62,69]),(26,0,[])]
quiet=lambda t:9.0<=t<9.6
for (a,r,ch),(b,_,_) in zip(roots,roots[1:]):
    d=b-a
    br={0:.5,3:.55,8:.25,12.5:.95,14:.95,15.5:.8,18.9:.95,22:1.1}.get(a,.7)
    if a==8:d=1.0
    add('air',breath(ch,d+.35,(380,820,2400) if a<8 else (560,1050,2700),.12 if a in(9.6,18.9,22) else .45),a-.02,br*.5,.15*(-1)**int(a))
    # bass figure: same pulse, new shape per part
    x=a;i=0
    while x<b-.01:
        if a==22:add('low',sub(r,3.4),22,.75);break
        if not quiet(x):
            pat={0:[1,0,0,1],3:[1,0,1,1],8:[1,0,0,0]}.get(3 if 3<=a<8 else 8 if a==8 else 0) if a<9 else [1,.6,.8,.6] if a<12.5 else [1,0,.7,0] if a<16.5 else [1,.6,.8,.9]
            g=pat[i%4]
            if g:add('low',sub(r+(12 if (i%8==6 and a>=9.6) else 0),.23),x,.62*g)
        x+=.25;i+=1
# percussion made of keys and the bolt
for i in range(int(22/.125)):
    t=i*.125
    if quiet(t) or t<.5 or t>21.4:continue
    part=0 if t<3 else 1 if t<8 else 2 if t<9 else 3 if t<12.5 else 4 if t<16.5 else 5;s=i%16
    keys={0:[4,12],1:[2,3,6,10,11,14],2:[4,12],3:[2,4,6,7,10,12,14,15],4:[4,10,12],5:[2,3,4,7,10,12,13,15]}[part]
    if s in keys:add('perc',key(1,R.uniform(.75,1.25)),t+R.uniform(-.004,.004),.55 if s in(4,12) else .3,R.uniform(-.5,.5))
    if part in(1,3,5) and s%2==1 and R.random()<.7:add('perc',tick(R.choice([2093,2637,3136,4186])),t,.07,R.uniform(-.8,.8))
    if (s in(0,8) if part in(0,4) else s in(0,6,8) if part==1 else s in(0,8,11) if part in(3,5) else s==0):add('perc',thud(),t,.36)
    if part in(3,5) and s in(4,12):add('perc',bolt()[int(.06*SR):int(.36*SR)]*np.linspace(1,0,int(.3*SR)),t,.26)
# theme D A C G A
def theme(t0,sp,g,o=0):
    for i,(m,l) in enumerate([(62,0),(69,1),(72,2),(67,3),(69,4.5)]):add('lead',felt(m+o,2.4),t0+l*sp,g,.2*(-1)**i);add('lead',breath([m+o],.9,(650,1150,2900),.08),t0+l*sp,g*.35)
theme(.2,.375,.55);theme(22.05,.375,.8)
for t,m in((9.75,69),(10.25,72),(10.75,74),(11.5,72),(12.9,74),(13.4,77),(14.4,76),(14.9,72),(15.4,69),(17.5,69),(18,72),(19,77),(19.5,74),(20,76)):add('lead',felt(m,1.8),t,.42,.3*np.sin(m))
# events
fx=lambda x,t,g=1,p=0:add('fx',x,t,g,p)
for i in range(60):fx(tick(R.uniform(1800,6000)),R.random()**1.5*1.1,.09,R.uniform(-.2,.9))
fx(rush(1.0,1),2.0,.8);fx(hit(.9),3.0,.75)
for i in range(38):
    if "How do I tell my family I lost my job?"[i]!=' ':fx(key(1,R.uniform(.9,1.15)),3.05+i*1.3/38,.5,-.35)
fx(rush(.9,1,400,4000),4.3,.35,.4);fx(hit(.7),5.0,.6,.2);t=tt(1.1);fx(np.sin(2*np.pi*(hz(38)+3*np.sin(2*np.pi*5*t))*t)*np.exp(-t/.5)*.5,5.05,.6,.4)
fx(key(1.4,.7),6.22,1.1);fx(rush(.4,0),6.25,.5)
for i in range(5):fx(thud()*.5,6.4+i*.07,.35)
fx(rush(.75,1,150,3000),7.25,.7)
fx(key(1.6,.55),9.0,1.5);t=tt(.55);fx(np.sin(2*np.pi*np.cumsum(420*np.exp(-t*5))/SR)*np.exp(-t/.2)*.5,9.02,.7) # everything loses power
fx(rush(.28,1),9.34,.5);fx(hit(1),9.6,.95)
fx(rush(.62,1,200,8000),11.82,.8);fx(hit(.6),12.5,.6);fx(rush(.7,0,300,3000),12.5,.4,.6)
fx(key(1.4,.75),13.8,1);fx(bolt(),13.86,1.35)
for i in range(40):fx(tick(R.uniform(1500,5200)),13.95+i*.045+R.uniform(0,.02),.1,.5+R.uniform(-.3,.3))
for i in range(18):fx(tick(1200+i*90),14.4+i*.04,.08,-.5)
fx(rush(.75,1,200,5000),15.72,.7);fx(hit(.7),16.5,.7);fx(rush(1.2,0,200,2500),16.5,.45,-.3)
fx(rush(.35,1,500,5000),17.4,.35,-.6);fx(key(1.6,.8),18.9,1.4);fx(hit(.6),18.92,.6)
for k,m in enumerate((74,81)):fx(felt(m,1.6),18.97+k*.09,.5,.3)
fx(rush(.75,1,250,7000),20.72,.85)
for i in range(50):fx(tick(R.uniform(1800,6000)),21.45+R.random()*.7,.1,R.uniform(-.8,.8))
fx(hit(.8),22.0,.6)
for i in range(22):fx(key(1,R.uniform(.9,1.15)),22.96+i*.74/22,.42,.1)
fx(key(1.3,.7),23.75,.8)
# room
ir=tt(1.9);rv=np.stack([bp(R.normal(size=len(ir)),250,5200)*np.exp(-ir/.42) for _ in range(2)],1);rv/=np.sqrt((rv**2).sum(0))
mix=np.zeros((N+SR*4,2))
for k,(g,w) in dict(low=(.27,0),perc=(1.25,.1),air=(1.15,.35),lead=(1.35,.4),fx=(.72,.2)).items():
    x=B[k]*g;mix+=x
    if w:mix+=np.stack([fftconvolve(x[:,c],rv[:,c])[:len(x)] for c in(0,1)],1)*w
t=np.arange(len(mix))/SR;env=np.ones(len(t))
for h in(3.0,5.0,9.6,16.5,22.0):env*=1-.75*np.exp(-((t-(h-.06))/.035)**2)
dry=(t>9.02)&(t<9.58);env[dry]*=.28
mix*=env[:,None];mix=mix[:N];mix[-int(.9*SR):]*=np.linspace(1,0,int(.9*SR))[:,None]**1.3
mix=mix+.9*sosfilt(butter(1,1500,'high',fs=SR,output='sos'),mix,axis=0)
mix=sosfilt(butter(2,30,'high',fs=SR,output='sos'),mix,axis=0);mix/=np.percentile(np.abs(mix),99.7);mix=np.tanh(mix*.95);mix*=.93/np.abs(mix).max();wavfile.write('music.wav',SR,(mix*32767).astype(np.int16))
r=[20*np.log10(np.sqrt((mix[int(i*SR):int((i+1)*SR)]**2).mean())+1e-6) for i in range(26)];print('rms/s',np.round(r,1))
S=np.abs(np.fft.rfft(mix.mean(1)))**2;f=np.fft.rfftfreq(N,1/SR);print('below 250Hz',round(S[f<250].sum()/S.sum(),2),'250-2k',round(S[(f>250)&(f<2000)].sum()/S.sum(),2),'2k+',round(S[f>2000].sum()/S.sum(),2))

# how alike are the 2 s blocks (1 = pasted)
def sp(i):
    x=mix[i*2*SR:(i+1)*2*SR].mean(1);return np.log1p(np.abs(np.fft.rfft(x.reshape(16,-1),axis=1))[:,:400]).ravel()
q=[sp(i) for i in range(13)];q=[(a-a.mean())/a.std() for a in q];print('closest pair',round(max((q[i]*q[j]).mean() for i in range(13) for j in range(i)),2))
