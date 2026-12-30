"""Reference track, re-cut: spoken 'domain expansion' -> riser -> drop on the portal burst -> beat looped by bar.
Drop VOICE.wav (48k) beside this script to add the 'gathering of saintly intellectuals' voice note."""
import numpy as np,wave,os,re
src=open('audio.py').read().split('# 1 seal')[0]
NB,ST,SA,IN,EN,TT=49/30,156/30,184/30,226/30,283/30,353/30
exec(re.sub(r'T=344/F','T=353/F',src))
w=wave.open('ref.wav');ref=np.frombuffer(w.readframes(10**8),'<i2').reshape(-1,2)/32768.
def seg(a,b,fi=.008,fo=.008):
    x=ref[int(a*sr):int(b*sr)].copy();n=len(x);t=np.arange(n)/sr;return x*(np.clip(t/fi,0,1)*np.clip((n/sr-t)/fo,0,1))[:,None]
def put(x,t,g=1.):
    i=int(round(t*sr));x=x[:max(0,N-i)];mus[i:i+len(x)]+=x*g
mus=np.zeros((N,2));WOR=128/30;DROP=3.10;BAR=3.755
# spoken line. The reel looped mid-recording, so the first half sits at the end of the file.
L0=.42;put(seg(7.978,8.355,.004,.012),L0,1.05)
j=L0+.377                                           # ~0.24s of 'ex-' is missing: bridge with a short unvoiced k-s-(p)
k=R.randn(int(.012*sr));put(np.stack([flt(k,1500,4000)]*2,1)*.10,j+.045)
t=tt(.095);sib=flt(R.randn(len(t)),4200,8500)*np.sin(np.pi*np.clip(t/.095,0,1))**.6*.055;put(np.stack([sib]*2,1),j+.055)
P0=j+.20;put(seg(.205,1.42,.004,.10),P0,1.05)        # '-pansion' and the bass swell behind it
print('line',L0,'->',round(P0+.38,2),' swell ends',round(P0+1.215,2))
# bed under the opening hands: the track's own low swell, stretched by crossfaded repeats
e0=P0+1.13;end=WOR-(DROP-2.2)
x=seg(.62,.92,.12,.12)
p=e0
while p<end:put(x,p,1.5);p+=.18
put(seg(2.2,DROP,.12,.004),end,1.05)                 # riser into the drop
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
mus/=np.abs(mus).max();o=mus*.80+(mix+rv*.8)*.55
if os.path.exists('VOICE.wav'):
    v=np.frombuffer(wave.open('VOICE.wav').readframes(10**8),'<i2')/32768.;print('voice',len(v)/sr)
o=np.tanh(o*1.15)/np.tanh(1.15);o*=.89/max(.89,np.abs(o).max());o*=np.clip((T-np.arange(N)/sr)/.6,0,1)[:,None]
w=wave.open('sfx2.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((o*32767).astype('<i2').tobytes());w.close()
