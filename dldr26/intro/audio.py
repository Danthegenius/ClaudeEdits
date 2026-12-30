import numpy as np,wave
from scipy.signal import butter,sosfilt,fftconvolve
sr=48000;F=30;TB=57/F;BU=118/F;WO=128/F;SA=170/F;IN=218/F;EN=272/F;T=344/F
N=int(T*sr);mix=np.zeros((N,2));wet=np.zeros((N,2));R=np.random.RandomState(1)
def flt(x,lo=None,hi=None):
    if lo and hi:return sosfilt(butter(2,[lo,hi],'band',fs=sr,output='sos'),x)
    return sosfilt(butter(2,lo or hi,'high' if lo else 'low',fs=sr,output='sos'),x)
def add(x,t,g=1,pan=0,w=.25):
    i=int(t*sr)
    if i<0:x=x[-i:];i=0
    x=x[:N-i];s=np.stack([x*(1-max(pan,0)),x*(1+min(pan,0))],1)*g;mix[i:i+len(x)]+=s;wet[i:i+len(x)]+=s*w
tt=lambda d:np.arange(int(d*sr))/sr
def boom(d=2.2,f0=95,f1=34):
    t=tt(d);f=f1+(f0-f1)*np.exp(-t*9);x=np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-t*2.3)
    return np.tanh(2.2*x)*.8+flt(R.randn(len(t)),hi=1800)*np.exp(-t*22)*.8
def hit():
    t=tt(.5);return np.sin(2*np.pi*np.cumsum(55+90*np.exp(-t*30))/sr)*np.exp(-t*9)+flt(R.randn(len(t)),900,6000)*np.exp(-t*38)*.55
def whoosh(d,peak=.6,lo=300,hi=5000):
    t=tt(d);e=np.where(t<peak*d,(t/(peak*d))**2.5,np.clip((1-t/d)/(1-peak),0,1)**1.8);n=R.randn(len(t));k=np.linspace(0,1,len(t))
    return (flt(n,lo,lo*3)*(1-k)+flt(n,hi/3,hi)*k)*e*2
def riser(d):
    t=tt(d);k=t/d;f=110*2**(k*2.0);ph=2*np.pi*np.cumsum(f)/sr
    x=sum(np.sin(ph*m*(1+.003*m))/m for m in(1,2,3,4))*.25;return (x*k**2+flt(R.randn(len(t)),2500)*k**3*.35)*np.clip((d-t)/.02,0,1)
def pad(fs,d,a=.4,rel=.8):
    t=tt(d);x=np.zeros((len(t)))
    for f in fs:
        for dt in(-.004,0,.0043):
            ph=2*np.pi*f*(1+dt)*t+R.rand()*6+.6*np.sin(2*np.pi*4.6*t+R.rand()*6)*.12
            x+=sum(np.sin(ph*m)/m**1.7 for m in(1,2,3,4,5))
    return flt(x/len(fs)/3,hi=2600)*np.clip(t/a,0,1)*np.clip((d-t)/rel,0,1)
def bell(f,d=1.8):
    t=tt(d);return sum(np.sin(2*np.pi*f*m*t)*np.exp(-t*(2.2+m))/(i+1) for i,m in enumerate((1,2.76,5.4,8.9)))
# 1 seal
add(pad([73.4,110,146.8],TB+.6,.5,.5),0,.55,w=.5)
for h in(.25,.95,1.55):add(boom(.5,70,42),h,.42);add(boom(.4,60,40),h+.16,.25)
add(riser(TB-.1),.1,.5,w=.4);add(whoosh(1.0,.92),TB-.92,.35)
add(hit(),10/F,.35);add(hit(),22/F,.45)
# 2 part + shards
add(boom(1.8),TB,.95,w=.35);add(whoosh(.7,.15),TB,.5)
for i,f in enumerate((1174,1480,1760,2349,2960,1760,2349)):add(bell(f),TB+.12+i*.21,.11,(-1)**i*.5,w=.9)
add(pad([146.8,220,293.7,440],BU-TB+.3,.6,.3),TB,.34,w=.7)
add(riser(BU-TB-.35),TB+.4,.7,w=.35);add(whoosh(.75,.8,250,7000),BU-.32,.95)
# 3 world
add(boom(2.8,120,31),WO,1.25,w=.45);add(flt(R.randn(int(2.2*sr)),4500)*np.exp(-tt(2.2)*2.4),WO,.22,w=.6)
add(pad([146.8,220,293.7,370,440,587.3],SA-WO+.3,.05,.4),WO,.75,w=.8)
add(hit(),WO+8/F,.7);add(hit(),WO+18/F,.7)
add(pad([123.5,185,246.9,293.7,370,493.9],IN-SA+.3,.04,.35),SA,.75,w=.8)
add(pad([98,196,246.9,293.7,392,587.3],EN-IN+.3,.04,.35),IN,.78,w=.8)
for i in range(3):
    add(hit(),SA+i*16/F,.95 if i==0 else .7);add(whoosh(.36,.8),SA+i*16/F-.29,.5,(-1)**i*.4)
    add(hit(),IN+i*18/F,.95 if i==0 else .7);add(whoosh(.36,.8),IN+i*18/F-.29,.5,(-1)**i*-.4)
for i in range(1,12):add(hit()[:int(.12*sr)],SA+i*8/F+4/F,.16,(-1)**i*.3) if SA+i*8/F<EN-.3 else None
# 4 lockup
add(riser(.9),EN-.92,.5);add(boom(3.0,120,29),EN,1.3,w=.5)
add(pad([73.4,146.8,220,293.7,370,440,587.3,740],T-EN,.04,1.1),EN,.95,w=.9)
for d in(4,9,14):add(hit(),EN+d/F,.75)
for i,f in enumerate((1174,1480,1760,2349)):add(bell(f,2),EN+.6+i*.14,.10,(-1)**i*.5,w=1)
ir=R.randn(int(2.4*sr),2)*np.exp(-tt(2.4)*2.6)[:,None];ir/=np.sqrt((ir**2).sum(0))
rv=np.stack([fftconvolve(flt(wet[:,c],lo=160),ir[:,c])[:N] for c in(0,1)],1)
o=mix+rv*.9;o=np.tanh(o/np.percentile(np.abs(o),99.7)*.95)*.89;o*=np.clip((T-np.arange(N)/sr)/.25,0,1)[:,None]
w=wave.open('sfx.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((o*32767).astype('<i2').tobytes());w.close()
