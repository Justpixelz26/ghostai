import re,sys,numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt,fftconvolve
s=open('../promo/music.py').read();lib=s[:s.index('# harmony, D minor')]
LEN={1:12,2:13.4,3:12,4:12,5:12.8,6:12}
def make(v):
    ns={};exec(lib.replace('T=26',f'T={LEN[v]}').replace('N=SR*T','N=int(SR*T)').replace('default_rng(11)',f'default_rng({40+v})'),ns);g=lambda k:ns[k]
    SR,N,B,R,add,tt,hz,bp,key,bolt,thud,sub,tick,breath,felt,rush,hit=[g(k) for k in'SR N B R add tt hz bp key bolt thud sub tick breath felt rush hit'.split()]
    fx=lambda x,t,a=1,p=0:add('fx',x,t,a,p);T=LEN[v]
    def bed(bpm,roots,pat,kp,th,a0,a1,air=.7,mute=()):
        b=60/bpm/4;i=0;t=a0
        while t<a1-.01:
            r,ch=[(r,c) for (x,r,c) in roots if x<=t+1e-6][-1];q=i%16
            if not any(m<=t<n for m,n in mute):
                if pat[q%len(pat)]:add('low',sub(r,b*1.9),t,.62*pat[q%len(pat)])
                if q in kp:add('perc',key(1,R.uniform(.75,1.25)),t,.5 if q in(4,12) else .28,R.uniform(-.5,.5))
                if q in th:add('perc',thud(),t,.4)
                if q%2 and R.random()<.4:add('perc',tick(R.choice([2093,2637,3136,4186])),t,.06,R.uniform(-.8,.8))
            i+=1;t=a0+i*b
        for (x,r,ch),(y,_,_) in zip(roots,roots[1:]+[(a1,0,0)]):add('air',breath(ch,y-x+.35,(520,1000,2650),.3),x,air*.6,.15)
    def tune(ns_,g_=.45):
        for t,m in ns_:add('lead',felt(m,1.9),t,g_,.25*np.sin(m*2.1))
    def fin(t,r,ch,m):fx(hit(.75),t,.6);add('low',sub(r,T-t-.2),t,.7);add('air',breath(ch,T-t,(560,1050,2700),.12),t,.75);tune([(t+.05+i*.24,x) for i,x in enumerate(m)],.7)
    if v==1: # power goes out, a small warm tune carries on
        bed(112,[(0,28,[52,59,64]),(2.4,28,[52,59,62,67]),(4.6,24,[48,55,64,67]),(6.8,31,[55,59,62,66])],[1,0,.6,0,.8,0,0,.5],(2,4,10,12,15),(0,8),0,9.2,mute=((.7,2.4),))
        for i in range(3):fx(key(1.3,.6-.08*i),.78+i*.17,1)
        t=tt(.9);fx(np.sin(2*np.pi*np.cumsum(330*np.exp(-t*3.5))/SR)*np.exp(-t/.35)*.5,1.28,.8);fx(bolt(),1.36,.7);fx(rush(.7,1),2.3,.6)
        for i in range(34):fx(key(1,R.uniform(.9,1.2)),3.55+i*.15+R.uniform(0,.05),.17,R.uniform(-.3,.3))
        tune([(3.2,71),(3.75,74),(4.3,76),(5.3,74),(5.9,71),(6.8,78),(7.4,74),(8.2,71)]);fx(rush(.6,1),8.75,.7);fin(9.35,28,[52,59,62,67],[64,71,74,71])
    if v==2: # threat, then the lock
        fx(hit(1),0,.8);bed(92,[(.65,25,[49,56,61]),(3.2,26,[50,57,62]),(6.2,33,[57,64,69]),(8,28,[52,59,68])],[1,0,0,1,0,0,.8,0],(4,7,12),(0,6),.65,9.35,.5)
        t=tt(1.4)
        for a in(.95,1.6):fx(bp(R.normal(size=len(tt(.3))),500,3000)*np.exp(-tt(.3)/.05),a,.5)
        fx(rush(.6,1,300,5000),2.2,.7)
        for i in range(5):fx(felt(49+(i%2),.8),3.4+i*.42,.5,.4*(-1)**i)
        fx(rush(.9,1,800,6000),3.6,.3,.4);fx(key(1.5,.7),6.22,1.2);fx(bolt(),6.35,1.3)
        for i in range(30):fx(tick(R.uniform(1500,5200)),6.5+i*.03,.09)
        tune([(6.6,69),(7.2,73),(7.8,76),(8.6,71)]);fx(rush(.4,1),9.0,.6);fx(hit(1),9.4,.8);fx(bolt(),9.42,.9);fx(rush(.35,1),10.78,.5);fin(11.1,33,[57,61,64,69],[69,73,76,81])
    if v==3: # night, crickets of data, one bell
        bed(100,[(0,29,[53,60,65,68]),(2.4,25,[49,56,65,68]),(6.9,32,[56,60,63,68])],[1,0,0,0,.5,0,0,0],(4,12),(0,),0,9.7,1,mute=((2.2,4.3),))
        fx(rush(.7,1,300,4000),1.95,.7)
        for i in range(26):fx(tick(R.uniform(2400,5200)),2.6+i*.066,.035,R.uniform(-.8,.8))
        for k,m in enumerate((77,84,89)):fx(felt(m,2.2),4.36+k*.1,.9,.2*k-.2)
        fx(thud(),4.36,.5);fx(rush(1.0,1,200,2500),4.7,.45);tune([(5.5,72),(6.1,75),(7.4,80),(7.9,77),(8.5,75),(9.1,72)],.42);fx(rush(.5,1),9.35,.5);fin(9.85,29,[53,60,68,72],[65,72,77,80])
    if v==4: # brisk, bright keys, each row lands on a beat
        bed(116.1,[(0,31,[55,59,62]),(2.07,28,[52,59,67]),(4.14,24,[48,55,64]),(6.2,26,[50,57,66]),(8.2,31,[55,62,71])],[1,0,.7,.4,0,.8,.5,0],(2,4,7,10,12,14),(0,8,11),0,9.2,.55)
        fx(rush(1,1,150,2500),0,.5);fx(rush(.45,1),1.72,.7);fx(key(1.5,.75),3.72,1.2)
        for i in range(24):fx(tick(R.uniform(1500,5000)),3.85+i*.05,.08)
        for i,m in enumerate((67,71,74,79)):fx(thud(),5.42+i*.62,.55);fx(key(1.4,.8+.1*i),5.44+i*.62,.9);tune([(5.44+i*.62,m),(5.6+i*.62,m+12)],.5)
        tune([(.1,67),(.62,71),(1.14,74),(2.6,71),(3.1,69),(8.3,83)]);fx(rush(.45,1),9.15,.7);fin(9.62,31,[55,59,62,67],[67,74,79,83])
    if v==5: # three switches, three pitches, then the bolt
        bed(108,[(0,27,[51,58,63]),(2.2,27,[51,58,66]),(4.4,23,[47,54,63,66]),(6.7,30,[54,58,61,66])],[1,0,0,.7,0,.8,0,0],(4,6,12,15),(0,8),0,8.6,.6)
        for t,m in((.6,63),(1.3,66)):fx(key(1.5,.7),t,1.2);tune([(t,m)],.6)
        fx(rush(.5,1),1.8,.7)
        for t,m in((3.17,70),(4.52,66),(5.87,75)):fx(key(1.6,.65),t,1.3);tune([(t+.02,m),(t+.16,m+7)],.65)
        for i in range(4):fx(key(1,1.1),6.9+i*.28,.45,.4);tune([(6.9+i*.28,(66,68,70,73)[i])],.35)
        fx(rush(.45,1),8.3,.6);fx(bolt(),9.08,1.6);fx(hit(.9),9.16,.7);fx(rush(.4,1),10.2,.5);fin(10.62,27,[51,58,63,66],[63,70,75,78])
    if v==6: # call on the left, answer on the right
        bed(122,[(0,33,[57,64,69]),(1.97,29,[53,60,69]),(3.93,24,[48,55,64]),(5.9,31,[55,62,71]),(7.87,33,[57,64,72])],[1,0,.5,.8,0,.6],(2,4,6,10,12,13),(0,6,8),0,9.3,.6)
        c=[(0,69),(.24,72),(.49,76)]
        for t0,p in((.2,-.7),(1.1,-.7),(2.8,-.7),(5.95,.7),(6.7,.7)):
            for d,m in c:add('lead',felt(m+(0 if p<0 else 3),1.5),t0+d,.5,p)
        fx(rush(.55,1),1.85,.7);fx(key(1.5,.75),3.1,1.2,-.4);fx(key(1.5,.75),4.5,1.2,-.4)
        w=rush(1.1,1,300,7000);i=np.linspace(-.9,.9,len(w));[fx(w*np.clip(1-abs(i-q)*2,0,1),4.65,.7,q) for q in(-.9,-.45,0,.45,.9)];fx(thud(),5.72,.6,.4)
        fx(key(1.5,.75),7.5,1.2,.4);[fx(felt(m,1.8),7.56+k*.1,.7,.3) for k,m in enumerate((76,81,84))];fx(rush(.5,1),9.1,.6);fin(9.62,33,[57,60,64,69],[69,76,81,84])
    ir=tt(1.7);rv=np.stack([bp(R.normal(size=len(ir)),250,5200)*np.exp(-ir/.38) for _ in range(2)],1);rv/=np.sqrt((rv**2).sum(0));mix=np.zeros_like(B['low'])
    for k,(a,w) in dict(low=(.27,0),perc=(1.25,.1),air=(1.1,.35),lead=(1.35,.4),fx=(.8,.2)).items():
        x=B[k]*a;mix+=x
        if w:mix+=np.stack([fftconvolve(x[:,c],rv[:,c])[:len(x)] for c in(0,1)],1)*w
    mix=mix[:N];mix[-int(.7*SR):]*=np.linspace(1,0,int(.7*SR))[:,None]**1.3
    mix=mix+.9*sosfilt(butter(1,1500,'high',fs=SR,output='sos'),mix,axis=0);mix=sosfilt(butter(2,30,'high',fs=SR,output='sos'),mix,axis=0);mix/=np.percentile(np.abs(mix),99.6);mix=np.tanh(mix*.9);mix*=.9/np.abs(mix).max();wavfile.write(f'm{v}.wav',SR,(mix*32767).astype(np.int16))
    S=np.abs(np.fft.rfft(mix.mean(1)))**2;f=np.fft.rfftfreq(N,1/SR);e=[20*np.log10(np.sqrt((mix[int(i*SR):int((i+1)*SR)]**2).mean())+1e-6) for i in range(int(T))];print(v,'low',round(S[f<250].sum()/S.sum(),2),'rms',np.round(e).astype(int))
for v in LEN:make(v)
