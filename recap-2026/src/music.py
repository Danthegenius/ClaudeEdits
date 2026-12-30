"""Original score: piano and strings, 96 bpm, D major, 52 bars, cut to the film's scene changes."""
import numpy as np, wave, sys
SR=48000; BAR=2.5; N=int(130*SR); L=np.zeros(N+SR*4); Rr=np.zeros(N+SR*4); rng=np.random.default_rng(7)
f=lambda m:440*2**((m-69)/12)
def add(x,t,pan,g):
    i=int(t*SR); x=x[:len(L)-i]; L[i:i+len(x)]+=x*g*np.cos(pan*np.pi/2); Rr[i:i+len(x)]+=x*g*np.sin(pan*np.pi/2)
def piano(m,t,v,d=3.2):
    n=int(d*SR); x=np.arange(n)/SR; y=0; F=f(m)
    for h in range(1,9):
        fh=F*h*np.sqrt(1+.0004*h*h)
        if fh<9000: y=y+np.sin(2*np.pi*fh*x+h)*np.exp(-x*(.9+.55*h)*(F/300)**.35)/h**(1.75-.5*v)
    y*=np.minimum(1,x/.004)*np.minimum(1,(d-x)/.25); add(y,t,.5+(m-66)/70,.16*v)
def strings(m,t,d,v):
    a,rl=.7,1.1; n=int((d+rl)*SR); x=np.arange(n)/SR; F=f(m)
    env=np.minimum(1,x/a)**1.5*np.clip((d+rl-x)/rl,0,1)**1.5
    for k,pan in((-1,.2),(0,.5),(1,.8)):
        ph=2*np.pi*F*(1+k*.0022)*x+.0035*F*np.sin(2*np.pi*(5+.3*k)*x+k)/5*np.minimum(1,x); y=0
        for h in range(1,11):
            if F*h<6000: y=y+np.sin(h*ph+rng.random()*6)/h**(1.9-.5*v)
        add(y*env,t,pan,.045*v)
# bass, chord tones
C={'D':(38,[62,66,69]),'A':(45,[61,64,69]),'Bm':(47,[62,66,71]),'G':(43,[62,67,71]),'F#m':(42,[61,66,69]),'Em':(40,[64,67,71]),'D/F#':(42,[62,66,69]),'Asus':(45,[62,64,69])}
prog='D G D A | D A Bm G | D/F# G Em A | G D A | D A G | Bm G D A Em A | G A | D A G | Bm F#m G | D A Em | D/F# A | Bm G A | D A Bm G A | G Asus A | D G D D'.replace('|','').split()
assert len(prog)==52,len(prog)
# energy per bar follows the scenes
E=[.55,.6,.65]+[.5]*9+[.85,.9,.9]+[.8,.85,.8]+[.6]*6+[.7,.75]+[.9]*3+[.65]*3+[.75]*3+[.65]*2+[.5]*3+[.85,.9,.95,1,.9]+[.7,.8,.9]+[1,.8,.6,.35]
assert len(E)==52
mel={0:[(0,69),(2,66)],1:[(0,67),(2,71)],2:[(0,69)],12:[(0,74),(2,71)],13:[(0,69),(2,74)],14:[(0,73),(2,76)],15:[(0,78),(2,74)],16:[(0,76)],17:[(0,74),(2,71)],
 26:[(0,74),(1,76),(2,78)],27:[(0,76),(2,73)],28:[(0,74),(2,71)],29:[(0,74)],30:[(0,73)],31:[(0,71),(2,74)],32:[(0,78),(2,76)],33:[(0,76),(2,73)],34:[(0,71)],
 40:[(0,74),(2,78)],41:[(0,76),(2,73)],42:[(0,78),(1,76),(2,74)],43:[(0,71),(2,74)],44:[(0,76)],45:[(0,74),(2,79)],46:[(0,78),(2,76)],47:[(0,76),(2,73)],48:[(0,74)],49:[(0,71),(2,74)],50:[(0,78)],51:[(0,74)]}
for b,(c,e) in enumerate(zip(prog,E)):
    t=b*BAR; bass,ch=C[c]; last=b==51
    strings(bass,t,BAR,e*.9); [strings(n-(12 if e<.6 else 0),t,BAR,e*.62) for n in ch]
    if e>.8: strings(ch[2]+12,t,BAR,e*.35)
    piano(bass,t,e,4); 
    if e>.7: piano(bass-12,t,e*.8,4)
    if not last:
        q=BAR/8
        for i,k in enumerate([0,1,2,1,0,2,1,2]):
            piano(ch[k]+(12 if e>.8 and i%2 else 0),t+i*q+rng.normal(0,.004),(.34+.22*e)*(1 if i%4==0 else .8)*(1+rng.normal(0,.05)))
    else: [piano(n,t+i*.06,.4,5) for i,n in enumerate([50,57,62,66,69,74])]
    for beat,m in mel.get(b,[]): piano(m+(12 if m<72 else 0),t+beat*BAR/4,.75*e+.15,3.5); strings(m,t+beat*BAR/4,BAR*.55,e*.7)
# air swell into every scene opening
for t in (30,37.5,60,65,92.5,100,120):
    n=int(1.5*SR); z=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*np.exp(-((np.fft.rfftfreq(n,1/SR)-900)/700)**2),n); z/=abs(z).max()
    x=np.linspace(0,1,n); add(z*x**2.5*np.minimum(1,(1-x)/.25),t-.9,.5,.09)
# hall reverb
n=int(2.6*SR); x=np.arange(n)/SR; out=[]
for ch in (L,Rr):
    ir=rng.normal(size=n)*np.exp(-x*2.6)*np.minimum(1,x/.02); M=2**int(np.ceil(np.log2(len(ch)+n)))
    fr=np.fft.rfftfreq(M,1/SR); w=np.fft.irfft(np.fft.rfft(ch,M)*np.fft.rfft(ir,M)/(1+(fr/3200)**2)*(fr>140),M)[:len(ch)]
    out.append(ch+w/np.sqrt((w**2).mean())*np.sqrt((ch**2).mean())*.42)
y=np.stack(out,1)[:N]; y=np.tanh(y/abs(y).max()*1.5); y*=.84/abs(y).max(); y[-int(2.2*SR):]*=np.linspace(1,0,int(2.2*SR))[:,None]**1.3
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y*32767).astype('<i2').tobytes())
