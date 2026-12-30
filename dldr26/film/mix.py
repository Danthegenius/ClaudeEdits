import subprocess,numpy as np
from scipy.signal import butter,sosfiltfilt
from scipy.ndimage import gaussian_filter1d
from plan import *
SR=48000
def rd(f,af=None):
    c=['ffmpeg','-v','error','-i',f]+(['-af',af] if af else[])+['-ac','2','-ar','48000','-f','f32le','-'];return np.frombuffer(subprocess.run(c,capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(np.float64)
N=int(round(TOTAL/30*SR));T0=int(round(F0/30*SR));out=np.zeros((N+SR*8,2))
db=lambda v:10**(v/20);rms=lambda x:np.sqrt((x**2).mean()+1e-12)
mus=rd('a/tonal.wav')*db(4);dr=rd('a/drums.wav')*db(5);L=max(len(mus),len(dr));m=np.zeros((L,2));m[:len(mus)]+=mus;m[:len(dr)]+=dr
vo=rd('a/d3_48.wav','highpass=f=130,lowpass=f=8500,afftdn=nr=14:nf=-32,acompressor=threshold=-22dB:ratio=3:attack=8:release=160:makeup=2')
voice=np.zeros((N+SR*8,2));active=np.zeros(N+SR*8)
def say(src,beat,beats,end=None,g=-17):
    a=int(src*SR);d=int((min(beats*B,(end-src) if end else 99))*SR);x=vo[a:a+d].copy();e=np.ones(len(x));fi=int(.05*SR);fo=int(.14*SR);e[:fi]=np.linspace(0,1,fi);e[-fo:]=np.linspace(1,0,fo)**1.5
    k=np.abs(x[:,0]);act=k>np.percentile(k,60);x*=db(g)/rms(x[act]);p=T0+int(beat*B*SR);voice[p:p+len(x)]+=np.tanh(x*1.0)*e[:,None];active[p:p+len(x)]=1
q=SEC['question'][0]*4;say(0,q,6,3.3)
b=SEC['answers'][0]*4
for src,n,end in((3.80,11,None),(14.55,7,None),(18.52,7,None),(28.75,8,32.42),(35.75,7,38.62),(46.9,8,None)):say(src,b,n,end);b+=n
duck=1-(1-db(-9))*np.clip(gaussian_filter1d(active[::480],25),0,1).repeat(480)[:len(active)]
M=np.zeros_like(out);e=min(L,len(out)-T0);M[T0:T0+e]=m[:e];G=np.ones(len(M))
for k,v in dict(built=4,waited=11,came=2,question=8,prayed=8,answers=3,faces=1,close=4).items():
    a_,z_=[T0+int(u*4*B*SR) for u in SEC[k]];G[a_:z_ if k!='close' else None]=db(v)
g1=gaussian_filter1d(np.log(G[::480]),18);G=np.exp(np.repeat(g1,480))[:len(M)];M*=G[:,None];M*=duck[:len(M),None]
out+=M+voice
i=rd('../work/sfx3.wav')[:T0+int(.3*SR)];f=int(.5*SR);w=np.ones(len(i));w[-f:]=np.linspace(1,0,f);out[:len(i)]+=i*w[:,None]*db(-2)
tail=out[N:];k=int(3*SR);out=out[:N];out[:k]+=tail[:k]*np.linspace(1,0,k)[:,None]      # ringing notes carry over into the start
y=out*db(3);y=np.where(np.abs(y)>.7,np.sign(y)*(.7+.24*np.tanh((np.abs(y)-.7)/.24)),y)
subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar','48000','-ac','2','-i','-','-c:a','pcm_s24le','a/mix.wav'],input=y.tobytes(),check=True)
for s,(a,b_) in SEC.items():
    A,Z=[T0+int(v*4*B*SR) for v in(a,b_)];sp=voice[A:Z];print(s,'mix %.1f'%(20*np.log10(rms(y[A:Z]))),'music %.1f'%(20*np.log10(rms(M[A:Z]))),'voice %.1f'%(20*np.log10(rms(sp))))
print('intro %.1f'%(20*np.log10(rms(y[:T0]))),'last .2s %.1f first .2s %.1f'%(20*np.log10(rms(y[-9600:])),20*np.log10(rms(y[:9600]))),'seam step',np.abs(y[0]-y[-1]).max(),'peak',np.abs(y).max())
