"""Original score (piano and strings, 96 bpm, D major) cut to timeline.json, ducked under the preaching,
plus the tape-deck sound effects. usage: python music.py out.wav work_folder"""
import numpy as np, wave, sys, json, os
TL=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'timeline.json'))); T=0
for e in TL: e['at']=T; T+=e['d']
START=next(e['at'] for e in TL if e['kind']=='open')
SR=48000; BAR=2.5; N=int(T*SR); L=np.zeros(N+SR*4); Rr=np.zeros(N+SR*4); rng=np.random.default_rng(7)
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
LEV=dict(open=.75,stop=.62,clip=.42,ask=0,easter=.9,faith=.88,turn=.9,youth=.95,week=.8,dec=.85,stats=.75,answer=1,close=.9)
CY='D A Bm G | D/F# G Em A | Bm F#m G D | G D Em A'.replace('|','').split()
MEL={'D':[(0,74),(2,78)],'A':[(0,76),(2,73)],'Bm':[(0,74),(2,71)],'G':[(0,71),(2,74)],'D/F#':[(0,78),(2,76)],'Em':[(0,76),(2,71)],'F#m':[(0,73),(2,69)]}
def at(t): return next(e for e in TL if e['at']<=t+1e-6<e['at']+e['d'])
nb=int(round((T-START)/BAR)); prev=None
for b in range(nb):
    t=START+b*BAR; s=at(t); k=s['kind']; e=LEV[k]*(.8+.2*min(1,t/200)); c=CY[b%16]; last=b==nb-1
    if k=='ask':
        if t<s['at']+.1: piano(50,t+.1,.5,5)
        continue
    if k=='answer': c=['G','A','D'][int((t-s['at'])/BAR)]; e=[.55,1,1][int((t-s['at'])/BAR)]
    if k=='close': c=['Bm','G','D','D'][int((t-s['at'])/BAR)]; e=[.8,.75,.7,.35][int((t-s['at'])/BAR)]
    if k=='open': c=['D','G'][int((t-s['at'])/BAR)]
    bass,ch=C[c]
    strings(bass,t,BAR,e*.9); [strings(n-(12 if e<.6 else 0),t,BAR,e*.62) for n in ch]
    if e>.8: strings(ch[2]+12,t,BAR,e*.35)
    piano(bass,t,e*.9,4)
    if e>.7: piano(bass-12,t,e*.8,4)
    if last: [piano(n,t+i*.06,.4,5) for i,n in enumerate([50,57,62,66,69,74])]; continue
    q=BAR/8
    for i,n in enumerate([0,1,2,1,0,2,1,2]):
        if k=='clip' and i%2: continue
        piano(ch[n]+(12 if e>.8 and i%2 else 0),t+i*q+rng.normal(0,.004),(.34+.22*e)*(1 if i%4==0 else .8)*(1+rng.normal(0,.05)))
    if e>.7:
        for beat,n in MEL[c]: piano(n+12,t+beat*BAR/4,.75*e+.1,3.5); strings(n,t+beat*BAR/4,BAR*.55,e*.7)
# air swell into every full-colour scene and clip
for s in TL:
    if s['kind'] in ('vcr','tape','ask','stop','stats'): continue
    n=int(1.5*SR); z=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*np.exp(-((np.fft.rfftfreq(n,1/SR)-900)/700)**2),n); z/=abs(z).max()
    x=np.linspace(0,1,n); add(z*x**2.5*np.minimum(1,(1-x)/.25),max(0,s['at']-.9),.5,.06)
# hall reverb
n=int(2.6*SR); x=np.arange(n)/SR; out=[]
for ch in (L,Rr):
    ir=rng.normal(size=n)*np.exp(-x*2.6)*np.minimum(1,x/.02); M=2**int(np.ceil(np.log2(len(ch)+n)))
    fr=np.fft.rfftfreq(M,1/SR); w=np.fft.irfft(np.fft.rfft(ch,M)*np.fft.rfft(ir,M)/(1+(fr/3200)**2)*(fr>140),M)[:len(ch)]
    out.append(ch+w/np.sqrt((w**2).mean())*np.sqrt((ch**2).mean())*.42)
y=np.stack(out,1)[:N]; y[:int((START-.9)*SR)]=0; y=np.tanh(y/abs(y).max()*1.5); y*=.84/abs(y).max(); y[-int(2.2*SR):]*=np.linspace(1,0,int(2.2*SR))[:,None]**1.3
# duck the score under every quote, silence it on the question
g=np.ones(N); tt=np.arange(N)/SR; W=sys.argv[2]
def dip(a,b,v,r=.6): 
    global g; g=np.minimum(g,1-(1-v)*np.clip((tt-a+r)/r,0,1)*np.clip((b+r-tt)/r,0,1))
def load(p):
    w=wave.open(p); return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768
for s in TL:
    if s['kind']=='clip': dip(s['at']+.3,s['at']+s['aend']-.2,.3)
    if s['kind']=='ask': dip(s['at']+.5,s['at']+s['d']-.8,.5)
y*=g[:,None]*.78
def mix(x,t,v):
    i=int(t*SR); x=x[:N-i]; y[i:i+len(x)]+=(x if x.ndim==2 else x[:,None])*v
for s in TL:
    if s['kind']=='clip': mix(load(f"{W}/{s['id']}.wav"),s['at'],1.55)
    if s['kind']=='tape':
        u=s['at']
        for k,h in enumerate(s['shots']):
            x=load(f"{W}/tape{k+1}.wav").copy(); x*=.09/np.sqrt((x**2).mean()+1e-9)
            f=np.fft.rfftfreq(len(x),1/SR); x=np.stack([np.fft.irfft(np.fft.rfft(x[:,0])/(1+(f/2600)**4)*(f>300),len(x))]*2,1)
            r=np.minimum(1,np.arange(len(x))/600)*np.minimum(1,np.arange(len(x))[::-1]/600); mix(x*r[:,None],u,1.1); u+=h['d']
def noise(d,lo,hi):
    n=int(d*SR); f=np.fft.rfftfreq(n,1/SR); z=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*(f>lo)*(f<hi),n); return z/abs(z).max()
def hit(t,F,d,v):  # plastic clunk: short noise burst over a damped knock
    x=np.arange(int(d*SR))/SR; mix(np.sin(2*np.pi*F*x)*np.exp(-x*38)*v+noise(d,600,5000)*np.exp(-x*70)*v*.7,t,1)
tp=next(s for s in TL if s['kind']=='tape')['at']
x=np.arange(int(tp*SR))/SR; mix((np.sin(2*np.pi*50*x)*.5+np.sin(2*np.pi*100*x)*.3)*.02+noise(tp,200,3000)*.012,0,1)          # room and mains hum
mix(noise(1.2,900,3800)*np.sin(np.pi*np.linspace(0,1,int(1.2*SR)))**2,2.9,.05)                                                 # tape sliding in
hit(4.0,150,.25,.5); hit(4.12,95,.3,.6); hit(4.32,210,.2,.3)                                                                      # carriage and flap
x=np.arange(int(1.7*SR))/SR; mix((np.sin(2*np.pi*(170+90*np.minimum(1,x))*x)*.4+noise(1.7,300,1800)*.6)*np.minimum(1,x/.3)*np.minimum(1,(1.7-x)/.2),4.4,.05) # motor
b=noise(.5,150,9000); mix(b*np.minimum(1,np.linspace(0,8,len(b)))*np.linspace(1,.3,len(b)),tp-.5,.22)                               # static into picture
mix(noise(START-tp,2500,9000),tp,.03)
y=np.where(abs(y)>.6,np.sign(y)*(.6+.3*np.tanh((abs(y)-.6)/.3)),y)
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y*32767).astype('<i2').tobytes())
