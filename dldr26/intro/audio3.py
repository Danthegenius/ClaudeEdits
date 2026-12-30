"""Reference track, re-cut: spoken 'domain expansion' -> riser -> drop on the portal burst -> beat looped by bar.
Expects the voice notes as ../vo/t1.wav (48k mono): 'gathering of saintly intellectuals' voice note."""
import numpy as np,wave,os,re
src=open('audio.py').read().split('# 1 seal')[0]
NB,ST,SA,IN,EN,TT=50/30,156/30,184/30,226/30,283/30,353/30
exec(re.sub(r'T=344/F','T=353/F',src))
w=wave.open('ref.wav');ref=np.frombuffer(w.readframes(10**8),'<i2').reshape(-1,2)/32768.
def seg(a,b,fi=.008,fo=.008):
    x=ref[int(a*sr):int(b*sr)].copy();n=len(x);t=np.arange(n)/sr;return x*(np.clip(t/fi,0,1)*np.clip((n/sr-t)/fo,0,1))[:,None]
def put(x,t,g=1.):
    i=int(round(t*sr));x=x[:max(0,N-i)];mus[i:i+len(x)]+=x*g
mus=np.zeros((N,2));WOR=128/30;DROP=3.10;BAR=3.755
# bed under the opening line: the track's low swell (instrumental part only), then its riser
end=WOR-(DROP-2.2);x=seg(.62,.92,.12,.12);p=0.
while p<end:
    if not .95<p<1.75:put(x,p,1.4)
    p+=.18
put(seg(.62,1.42,.15,.15),.95,.95)
put(seg(2.2,DROP,.12,.004),end,1.05)
# beat: play bar 1, then loop it on the bar line (skips a phone beep in the recording at 7.0s)
p=WOR;b=seg(DROP,DROP+BAR,.002,.010)
while p<T:put(b,p,1.0);p+=BAR-.005
# light support layers
add(riser(NB-.2),.2,.10,w=.4)
for i,f in enumerate((1174,1480,1760,2349,2960)):add(bell(f),NB+.15+i*.2,.05,(-1)**i*.5,w=.9)
add(whoosh(.8,.35,250,5000),NB-.1,.20);add(whoosh(.7,.8,250,7000),WOR-.45,.42)
add(boom(1.6),NB+.05,.28,w=.3);add(boom(2.4,120,31),WOR,.55,w=.4);add(boom(2.6,120,30),EN,.50,w=.4)
for c in(ST,SA,SA+.469,SA+.9375,IN,IN+.469,IN+.9375):add(whoosh(.3,.8),c-.24,.16);add(hit(),c,.22)
ir=R.randn(int(1.8*sr),2)*np.exp(-tt(1.8)*3.2)[:,None];ir/=np.sqrt((ir**2).sum(0))
rv=np.stack([fftconvolve(flt(wet[:,c],lo=180),ir[:,c])[:N] for c in(0,1)],1)
mus/=np.abs(mus).max()
# ---- voice note, take 1 throughout; phrases spaced to land on the beat
def rd(k):return np.frombuffer(wave.open(f'../vo/t{k}.wav').readframes(10**8),'<i2')/32768.
def clean(x):
    n=960;w=np.hanning(n*2);h=n//2;X=np.stack([np.fft.rfft(x[k:k+2*n]*w) for k in range(0,len(x)-2*n,h)])
    nf=np.percentile(np.abs(X),12,axis=0)*1.6;g=np.clip(1-nf/(np.abs(X)+1e-9),.12,1);y=np.zeros(len(x));z=y+1e-6
    for q,k in enumerate(range(0,len(x)-2*n,h)):y[k:k+2*n]+=np.fft.irfft(X[q]*g[q])*w;z[k:k+2*n]+=w*w
    return y/np.maximum(z,.05)
V=np.zeros(N)
def say(k,a,b,t,lvl=.115):
    x=rd(k)[int(a*sr):int(b*sr)];x=clean(np.concatenate([np.zeros(960),x,np.zeros(1920)]))[960:]
    x=flt(x,lo=85);x=x+.55*flt(x,lo=2200)+.25*flt(x,hi=190)                   # clarity + weight
    e=np.sqrt(np.maximum(flt(x*x,hi=9),0)+1e-9);pk=np.percentile(e,95);x=x*(pk/np.maximum(e,pk*.10))**.5   # even out quiet syllables
    x*=lvl/np.sqrt((x[np.abs(e)>pk*.3]**2).mean());m=len(x);u=np.arange(m)/sr;x*=np.clip(u/.012,0,1)*np.clip((m/sr-u)/.06,0,1)
    i=int(t*sr);V[i:i+m]+=x[:N-i]
say(1,.62,1.36,.34);say(1,1.348,2.32,1.068,.15);say(1,2.99,4.14,4.25,.15);say(1,4.17,4.935,5.76,.13);say(1,4.895,6.08,7.50,.13)
V=np.tanh(V*2.6)/2.6
env=np.sqrt(np.maximum(flt(V*V,hi=5),0));dk=1-.62*np.clip(env/.07,0,1)            # music dips under the words
vr=np.stack([fftconvolve(flt(V,lo=250),ir[:,c])[:N] for c in(0,1)],1);ec=np.zeros(N)
for q,gq in((.234,.22),(.469,.11)):ec[int(q*sr):]+=flt(V,300,3200)[:N-int(q*sr)]*gq
bed=(mus*.80+(mix+rv*.8)*.55)*dk[:,None];vox=(V[:,None]*1.0+ec[:,None]+vr*.30)*2.1
bp=lambda x:flt(x.mean(1),300,3400)
for nm,p,q in(('domain',.4,1.05),('expansion',1.1,1.8),('gathering',4.3,5.0),('of saintly',5.85,7.0),('intellectuals',7.53,8.7)):
    z=slice(int(p*sr),int(q*sr));print(nm,'voice over music %.1f dB'%(10*np.log10((bp(vox)[z]**2).mean()/(bp(bed)[z]**2).mean())))
o=bed+vox
if os.environ.get("DRY"):
    w=wave.open("dry.wav","wb");w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((V/np.abs(V).max()*.7*32767).astype("<i2").tobytes());w.close()
o=np.tanh(o*1.15)/np.tanh(1.15);o*=.89/max(.89,np.abs(o).max());o*=np.clip((T-np.arange(N)/sr)/.6,0,1)[:,None]
w=wave.open('sfx3.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((o*32767).astype('<i2').tobytes());w.close()
