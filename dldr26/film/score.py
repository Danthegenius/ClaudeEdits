import mido,subprocess,numpy as np,random
from plan import *
random.seed(3);TPB=480;ev={}
PROG=dict(pno=(0,0),str=(1,48),slow=(2,49),cho=(3,52),pizz=(4,45),cello=(5,42),brass=(6,61),tim=(7,47),harp=(8,46),dr=(9,0),spic=(10,48),bass=(11,43))
def n(tr,note,beat,dur,vel,h=.008):
    if beat<0:beat=0
    b=max(0,beat+random.uniform(-h,h)/B);ev.setdefault(tr,[]).append((b,note,dur,int(max(1,min(127,vel+random.uniform(-4,4))))))
# D minor for the search, D major once the answer comes
CH={'Dm':(38,[62,65,69]),'Bb':(34,[58,62,65]),'F':(41,[60,65,69]),'C':(36,[60,64,67]),'Gm':(43,[58,62,67]),'A':(33,[57,61,64]),
    'D':(38,[62,66,69]),'G':(43,[59,62,67]),'Bm':(35,[59,62,66]),'Asus':(33,[57,62,64]),'Em':(40,[59,64,67])}
MIN=['Dm','Bb','F','C'];MAJ=['D','A','Bm','G']
def chord(bar):
    if bar>=SEC['answers'][0]:
        if bar>=SEC['close'][0]:return ['G','D','G','Asus','Dm'][bar-SEC['close'][0]]
        return MAJ[((bar-SEC['answers'][0])//2)%4] if bar<SEC['praise'][0] else MAJ[(bar-SEC['praise'][0])%4]
    if bar>=SEC['prayed'][0]:return ['Bb','Bb','F','F','Gm','Gm','A'][bar-SEC['prayed'][0]]
    if bar in(15,16):return ['Gm','A'][bar-15]
    return MIN[(bar//2)%4] if bar<17 else MIN[(bar-17)%4]
def sec(b):return next(k for k,(x,y) in SEC.items() if x<=b<y)
MOT=[(0,74,1.5),(1.5,72,.5),(2,69,2),(4,70,1.5),(5.5,69,.5),(6,65,2)]            # the little tune that returns
for bar in range(BARS):
    s=sec(bar);p=bar-SEC[s][0];L=SEC[s][1]-SEC[s][0];b=bar*4;bs,tri=CH[chord(bar)];q=p/max(1,L-1)
    if s=='built':
        n('slow',bs+12,b,4.1,34+p*4);n('slow',bs+19,b,4.1,28+p*4)
        for i,m in enumerate([tri[0],tri[2],tri[1]+12]):n('pno',m,b+[0,1.5,3][i],2.4,46+3*p)
        if p>=2:n('cello',bs+12,b,4,46+3*p)
        if p>=2:n('dr',41,b,1,40+5*p);n('dr',41,b+2.5,1,30+4*p)
        if p>=4:[n('pizz',tri[i%3]-12,b+i,.4,48+4*p) for i in range(4)]
    elif s=='waited':
        if p<2:n('pno',[81,77][p],b,3.8,40);n('slow',74,b,4.2,22)
        else:n('pno',69,b,3.5,34);n('tim',38,b+2,2,26)
    elif s=='came':
        for i in range(8):n('spic',tri[[0,1,2,1][i%4]],b+i*.5,.3,48+p*7+(8 if i%4==0 else 0))
        n('cello',bs+12,b,4,56+6*p);n('bass',bs,b,4,50+6*p);n('slow',tri[1],b,4.1,40+6*p)
        for i in range(4):n('dr',41,b+i,1,44+9*p+(14 if i==0 else 0))
        if p>=2:[n('pno',x+12,b+i*.75,1.2,58+4*p) for i,x in enumerate([tri[0],tri[1],tri[2],tri[1]])]
        if p==4:[n('dr',38,b+2+i*.25,.2,34+9*i) for i in range(8)]
    elif s=='question':
        n('slow',81,b,4.2,24)
        if p==0:n('pno',50,b,6,40)
        if p==1:n('tim',38,b+2,2,46);n('pno',62,b+2,3,40)
    elif s in('sang','preached','listened','served'):
        k=dict(sang=0,preached=1,listened=2,served=3)[s];base=bar-SEC['sang'][0];lift=min(1,base/13)
        for i in range(8):n('spic',tri[[0,1,2,1][i%4]],b+i*.5,.3,62+24*lift+(9 if i%4==0 else 0))
        n('bass',bs,b,4,72+16*lift);n('cello',bs+12,b,2,74+12*lift);n('cello',bs+19,b+2,2,70+12*lift)
        for v in tri:n('str',v+12,b,4.1,50+26*lift)
        n('dr',36,b,1,96);n('dr',36,b+2.5,1,78);n('dr',39,b+2,1,58+18*lift);n('dr',41,b+3.5,1,64);n('dr',41,b+1.5,1,48)
        if k>=1:[n('dr',42,b+i*.5,.2,34+(10 if i%2 else 0)) for i in range(8)]
        for (t,m,d) in MOT:
            if int(t//4)==base%2 and k in(0,2,3):n('pno' if k==0 else 'str',m+(0 if k==0 else 0),b+t%4,d,72+16*lift);n('pno',m-12,b+t%4,d,62+14*lift)
        if k>=2:[n('cho',v,b,4.1,52+26*lift) for v in tri]
        if k==1:n('brass',tri[0]-12,b,3,56);n('brass',tri[2]-12,b,3,52)
        if k==3 and p==1:[n('dr',38,b+2+i*.125,.1,40+4*i) for i in range(16)]
        if p==0:n('dr',49,b,3,74+10*lift)
    elif s=='prayed':
        if p==0:n('tim',38,b,4,80);n('dr',49,b,4,40)
        if p>=1:[n('dr',36,b+x,.5,v) for x,v in((0,34),(.45,26))]               # heartbeat
        n('slow',bs+12,b,4.2,30+3*p);n('slow',tri[2],b,4.2,26+3*p)
        if p>=1:
            for (t,m,d) in MOT:
                if int(t//4)==(p-1)%2 and p<6:n('pno',m,b+t%4,d*1.4,40+2*p)
        if p>=4:n('cho',tri[1],b,4.2,24+7*(p-3))
        if p==6:n('slow',57,b,4.2,46);n('slow',61,b,4.2,46)
    elif s=='answers':
        for v in tri:n('slow',v,b,4.2,30+30*q)
        n('slow',bs+12,b,4.2,36+28*q)
        [n('harp',x,b+i,1.6,34+18*q) for i,x in enumerate([tri[0],tri[2],tri[1]+12,tri[2]])]
        if p%2==0:n('pno',tri[2]+12,b,3,44+14*q);n('pno',tri[1]+12,b+3,1,38+14*q)
        if p>=6:n('cello',bs+12,b,4,42+26*q)
        if p>=8:[n('cho',v,b,4.2,26+34*q) for v in tri];n('dr',41,b,1,36+30*q)
        if p==11:[n('tim',38,b+i*.125,.2,28+2.6*i) for i in range(32)];n('dr',49,b+3,1,40)
    elif s in('praise','faces'):
        big=1 if s=='praise' else .84
        for v in tri:n('str',v+12,b,4.1,96*big);n('cho',v,b,4.1,104*big);n('cho',v+12,b,4.1,84*big);n('brass',v-12,b,3.6,(84 if s=='praise' else 58)*big)
        n('bass',bs,b,4,100*big);n('cello',bs+12,b,4,94*big)
        for i in range(8):n('spic',tri[[0,1,2,1][i%4]]+12,b+i*.5,.3,78*big)
        n('dr',36,b,1,112*big);n('dr',36,b+2.5,1,92*big);n('dr',39,b+2,1,92*big);[n('dr',41,b+x,1,82*big) for x in(1.5,3,3.5)]
        [n('dr',42,b+i*.5,.2,46) for i in range(8)]
        g=SEC['praise'][0];TUNE=[(0,78,1.5),(1.5,76,.5),(2,74,2),(4,76,1.5),(5.5,74,.5),(6,73,2),(8,74,1.5),(9.5,73,.5),(10,71,2),(12,74,2),(14,71,2)]
        for (t,m,d) in TUNE:
            if int(t//4)==(bar-g)%4:n('str',m,b+t%4,d,108*big);n('pno',m+12,b+t%4,d,86*big);n('pno',m,b+t%4,d,84*big)
        if (bar-g)%2==0:n('dr',49,b,3,92*big)
    elif s=='close':
        fade=[.8,.7,.5,.36,.26][p]
        for v in tri[:3 if p<3 else 2]:n('slow',v,b,4.2,80*fade)
        n('slow',bs+12,b,4.2,80*fade)
        if p<3:n('cho',tri[1],b,4.2,72*fade)
        for (t,m,d) in [(0,78,1.5),(1.5,76,.5),(2,74,2),(4,78,1.5),(5.5,76,.5),(6,69,2)]:
            if p<2 and int(t//4)==p:n('pno',m,b+t%4,d*1.5,74*fade+8)
        if p==2:n('pno',74,b,3,44);n('pno',71,b+2,3,38)
        if p==3:n('pno',69,b,4,34)
        if p==0:n('dr',49,b,3,60);n('tim',38,b,3,70)
def render(names,out):
    m=mido.MidiFile(ticks_per_beat=TPB);t0=mido.MidiTrack();m.tracks.append(t0);t0.append(mido.MetaMessage('set_tempo',tempo=int(B*1e6)))
    for k in names:
        c,pr=PROG[k];t=mido.MidiTrack();m.tracks.append(t);t.append(mido.Message('program_change',channel=c,program=pr))
        t.append(mido.Message('control_change',channel=c,control=91,value=78 if k in('slow','cho','pno','str') else 45))
        t.append(mido.Message('control_change',channel=c,control=10,value=dict(pno=58,str=48,slow=74,cho=64,pizz=84,cello=82,brass=88,harp=40,spic=44).get(k,64)))
        L=[]
        for b,nt,d,v in ev.get(k,[]):L+=[(b,1,nt,v),(b+d,0,nt,0)]
        last=0
        for b,on,nt,v in sorted(L,key=lambda a:(a[0],a[1])):
            tk=int(b*TPB);t.append(mido.Message('note_on' if on else 'note_off',channel=c,note=int(nt),velocity=int(v),time=tk-last));last=tk
    m.save(out+'.mid');subprocess.run(['fluidsynth','-ni','-q','-g','0.55','-r','48000','-F',out+'.wav','/usr/share/sounds/sf2/FluidR3_GM.sf2',out+'.mid'],check=True,capture_output=True)
render([k for k in PROG if k!='dr'],'a/tonal');render(['dr'],'a/drums')
