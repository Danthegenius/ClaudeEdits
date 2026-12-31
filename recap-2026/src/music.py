"""Original score (choir, organ, soft strings and slow piano, D major) cut to timeline.json, ducked under the preaching,
plus the tape-deck sound effects. usage: python music.py out.wav work_folder"""
import numpy as np, wave, sys, json, os
REEL=len(sys.argv)>3  # a third argument names another timeline, one with no tape intro
TL=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),sys.argv[3] if REEL else 'timeline.json'))); T=0
for e in TL: e['at']=T; T+=e['d']
START=0 if REEL else next(e['at'] for e in TL if e['kind']=='open')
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
def choir(m,t,d,v):  # wordless "ah": three slightly detuned singers per note, shaped by vowel formants
    a,rl=1.3,1.8; n=int((d+rl)*SR); x=np.arange(n)/SR; F=f(m); env=np.minimum(1,x/a)**1.6*np.clip((d+rl-x)/rl,0,1)**1.6
    for k,pan in((-1,.12),(0,.5),(1,.88)):
        ph=2*np.pi*F*(1+k*.0031)*x+.006*F*np.sin(2*np.pi*(4.7+.35*k)*x+2*k)/4.7*np.minimum(1,x/1.5); y=0
        for h in range(1,13):
            q=F*h
            if q<4200: y=y+np.sin(h*ph+rng.random()*6)/h**.9*(1.0*np.exp(-((q-560)/260)**2)+.5*np.exp(-((q-1050)/280)**2)+.12*np.exp(-((q-2650)/420)**2)+.06)
        add(y*env,t,pan,.075*v)
def organ(m,t,d,v):  # quiet flute stops
    a,rl=.5,1.0; n=int((d+rl)*SR); x=np.arange(n)/SR; F=f(m); env=np.minimum(1,x/a)*np.clip((d+rl-x)/rl,0,1); y=0
    for h,g in((1,1),(2,.42),(3,.12),(4,.16)): y=y+g*np.sin(2*np.pi*F*h*x+rng.random()*6)
    add(y*env,t,.5,.05*v)
# bass, chord tones
C={'D':(38,[62,66,69]),'A':(45,[61,64,69]),'Bm':(47,[62,66,71]),'G':(43,[62,67,71]),'F#m':(42,[61,66,69]),'Em':(40,[64,67,71]),'D/F#':(42,[62,66,69]),'Asus':(45,[62,64,69])}
LEV=dict(open=.75,stop=.62,clip=.42,ask=0,easter=.9,faith=.88,turn=.9,youth=.95,week=.8,dec=.85,stats=.75,answer=1,close=.9,sign=.6)
CY='D D/F# G D | Bm G Asus A | D A/C# Bm F#m | G D/F# Em A'.replace('|','').split()
C['A/C#']=(49,[61,64,69])
MEL={'D':[(0,78),(3,76)],'D/F#':[(0,74),(2,78)],'G':[(0,79),(3,78)],'Bm':[(0,74),(2,73)],'Asus':[(0,74)],'A':[(0,73),(2,76)],'A/C#':[(0,76)],'F#m':[(0,73),(2,69)],'Em':[(0,71),(2,74)]}
def at(t): return next(e for e in TL if e['at']<=t+1e-6<e['at']+e['d'])
nb=int(round((T-START)/BAR))
for b in range(nb):
    t=START+b*BAR; s=at(t); k=s['kind']; e=.42+.4*LEV[k]; c=CY[b%16]; last=b==nb-1; r=int((t-s['at'])/BAR+.01)
    if k=='ask':
        if r==0: piano(50,t+.1,.4,5); piano(57,t+.18,.3,5)
        continue
    if k=='answer': c=['G','A','D'][r]; e=[.5,.8,.95][r]
    if k=='close': c=['Bm','G','D','D'][r]; e=[.75,.7,.6,.55][r]
    if k=='sign': c=['G','A','D'][r]; e=[.55,.55,.35][r]
    if k=='open': c=['D','G'][r]
    bass,ch=C[c]
    organ(bass-12,t,BAR,e*.8); organ(bass,t,BAR,e*.6); strings(bass,t,BAR,e*.5)
    for n in ch: choir(n,t,BAR,e); organ(n-12,t,BAR,e*.45); strings(n-12,t,BAR,e*.3)
    if e>.72: choir(ch[0]+12,t,BAR,e*.55)
    if last: [piano(n,t+i*.12,.3,5) for i,n in enumerate([50,57,62,66,69,74])]; continue
    # slow open chord, two notes a bar at most, then the tune
    piano(bass,t,.42*e+.1,5); piano(ch[1]-12,t+BAR/4,.3*e+.05,4); piano(ch[2]-12,t+BAR/2,.3*e+.05,4)
    if k!='clip':
        for beat,n in MEL[c]: piano(n,t+beat*BAR/4+rng.normal(0,.006),.45*e+.12,5)
    if k=='answer' and r==2: [piano(n,t+i*.09,.5,5) for i,n in enumerate([62,69,74,78,81])]
# air swell into every full-colour scene and clip
for s in TL:
    if s['kind'] in ('vcr','tape','ask','stop','stats'): continue
    n=int(1.5*SR); z=np.fft.irfft(np.fft.rfft(rng.normal(size=n))*np.exp(-((np.fft.rfftfreq(n,1/SR)-900)/700)**2),n); z/=abs(z).max()
    x=np.linspace(0,1,n); add(z*x**2.5*np.minimum(1,(1-x)/.25),max(0,s['at']-.9),.5,.03)
# hall reverb
n=int(4.6*SR); x=np.arange(n)/SR; out=[]
for ch in (L,Rr):
    ir=rng.normal(size=n)*np.exp(-x*1.45)*np.minimum(1,x/.02); M=2**int(np.ceil(np.log2(len(ch)+n)))
    fr=np.fft.rfftfreq(M,1/SR); w=np.fft.irfft(np.fft.rfft(ch,M)*np.fft.rfft(ir,M)/(1+(fr/3200)**2)*(fr>140),M)[:len(ch)]
    out.append(ch+w/np.sqrt((w**2).mean())*np.sqrt((ch**2).mean())*.62)
y=np.stack(out,1)[:N]; y[:max(0,int((START-.9)*SR))]=0; y=np.tanh(y/abs(y).max()*1.1); y*=.8/abs(y).max(); y[-int(2.2*SR):]*=np.linspace(1,0,int(2.2*SR))[:,None]**1.3
# duck the score under every quote, silence it on the question
g=np.ones(N); tt=np.arange(N)/SR; W=sys.argv[2]
def dip(a,b,v,r=.6): 
    global g; g=np.minimum(g,1-(1-v)*np.clip((tt-a+r)/r,0,1)*np.clip((b+r-tt)/r,0,1))
def load(p):
    w=wave.open(p); return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768
for s in TL:
    if s['kind']=='clip': dip(s['at']+.3,s['at']+s['aend']-.2,.42)
    if s['kind']=='ask': dip(s['at']+.5,s['at']+s['d']-.8,.5)
y*=g[:,None]*.78
def mix(x,t,v):
    i=int(t*SR); x=x[:N-i]; y[i:i+len(x)]+=(x if x.ndim==2 else x[:,None])*v
for s in TL:
    if s['kind']=='clip':
        o=int(s.get('src',0)*SR); x=load(f"{W}/{s['id']}.wav")[o:]
        if REEL: x=x[:int(s['d']*SR)]; q=np.arange(len(x))/SR; x=x*(np.minimum(1,q/.05)*np.clip((s['aend']+.25-q)/.25,0,1))[:,None]
        mix(x,s['at'],1.55)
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
if not REEL:
    tp=next(s for s in TL if s['kind']=='tape')['at']
    x=np.arange(int(tp*SR))/SR; mix((np.sin(2*np.pi*50*x)*.5+np.sin(2*np.pi*100*x)*.3)*.02+noise(tp,200,3000)*.012,0,1)          # room and mains hum
    mix(noise(1.2,900,3800)*np.sin(np.pi*np.linspace(0,1,int(1.2*SR)))**2,2.9,.05)                                                 # tape sliding in
    hit(4.0,150,.25,.5); hit(4.12,95,.3,.6); hit(4.32,210,.2,.3)                                                                      # carriage and flap
    x=np.arange(int(1.7*SR))/SR; mix((np.sin(2*np.pi*(170+90*np.minimum(1,x))*x)*.4+noise(1.7,300,1800)*.6)*np.minimum(1,x/.3)*np.minimum(1,(1.7-x)/.2),4.4,.05) # motor
    b=noise(.5,150,9000); mix(b*np.minimum(1,np.linspace(0,8,len(b)))*np.linspace(1,.3,len(b)),tp-.5,.22)                               # static into picture
    mix(noise(START-tp,2500,9000),tp,.03)
y=np.where(abs(y)>.6,np.sign(y)*(.6+.3*np.tanh((abs(y)-.6)/.3)),y)
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y*32767).astype('<i2').tobytes())
