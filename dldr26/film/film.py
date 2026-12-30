import sys,os,json,glob,subprocess,cv2,numpy as np
sys.path.insert(0,'../work');_a=sys.argv;sys.argv=['x','none','0','1','0','0']
import intro as I
sys.argv=_a
from plan import *
cv2.setNumThreads(1);W,H=1080,1920;ease=I.ease;eo=I.eo
FC=json.load(open('faces.json'));P={os.path.basename(f)[:-4]:f for f in glob.glob('../ph/*/*')}
# manual focus (x,y) where the subject is not a face
FX={'IMG_4491':(.5,.45),'IMG_4497':(.35,.5),'IMG_4513':(.45,.5),'IMG_4578':(.55,.5),'IMG_4850':(.30,.5),'IMG_5023':(.30,.5),'IMG_5054':(.68,.45),'IMG_5082':(.50,.40),'IMG_5099':(.55,.4),
 'IMG_5100':(.50,.4),'IMG_5102':(.72,.4),'IMG_5105':(.42,.6),'IMG_5116':(.45,.5),'IMG_5120':(.62,.5),'IMG_4535':(.45,.4),'IMG_4541':(.52,.4),'IMG_4505':(.6,.6),'IMG_5799':(.60,.5),'IMG_5860':(.55,.5),'IMG_5856':(.49,.5),
 'DLDR_1_of_9':(.52,.5),'DLDR_2_of_9':(.55,.5),'DLDR_3_of_9':(.5,.5),'DLDR_4_of_9':(.5,.5),'DLDR_7_of_9':(.5,.5),'DLDR_8_of_9':(.55,.5),'DLDR_9_of_9':(.3,.5),'IMG_4604':(.5,.4),'IMG_4555':(.72,.4),'IMG_4549':(.36,.4)}
FX.update(json.load(open('fx.json')) if os.path.exists('fx.json') else {})
# exposure, saturation, contrast, warmth(+)/cool(-), vignette
LOOK=dict(built=(.98,.62,1.12,.07,.55),waited=(.92,.60,1.14,-.05,.75),came=(1.0,.88,1.12,.05,.5),question=(.92,.85,1.12,.0,.6),sang=(1.0,1.10,1.15,.04,.45),preached=(.97,1.08,1.18,.0,.55),
 listened=(1.0,1.05,1.14,.03,.5),served=(1.0,1.10,1.12,.06,.45),prayed=(.82,.70,1.16,-.05,.85),answers=(.95,.92,1.12,.02,.6),praise=(1.08,1.12,1.16,-.03,.45),faces=(1.04,1.08,1.10,.07,.35),close=(1,1,1,0,.2))
def lookim(x,s):
    e,sa,c,w,v=LOOK[s];x=x.astype(np.float32)/255;g=x@np.array([.114,.587,.299],np.float32);x=g[...,None]+(x-g[...,None])*sa
    x=((x-.42)*c+.42)*np.array([1-w,1.,1+w],np.float32)*e;return (np.clip(x,0,1)**1.0*255).astype(np.uint8)
_v={}
def vig(s):
    v=LOOK[s][4]
    if s not in _v:
        yy=(I.gy/H-.5);xx=(I.gx/W-.5);_v[s]=np.repeat((1-v+v*np.clip(1-1.5*(xx**2+yy**2),0,1))[...,None],3,2).astype(np.float32)
    return _v[s]
_im={}
def load(k,s):
    if (k,s) in _im:return _im[k,s]
    i=cv2.imread(P[k]);h=i.shape[0]
    if not k.startswith('DLDR'):i=i[:int(h*.885)]                 # drop the small corner logo strip
    r=i.shape[1]/i.shape[0];f=FC[k][1:];hh=max(2200,W*1.18/r)
    if k in FX:fx,fy=FX[k]
    elif f:
        big=[q for q in f if q[2]>f[0][2]*.55];fx=(min(q[0] for q in big)+max(q[0] for q in big))/2;fy=np.mean([q[1] for q in big])
        if (max(q[0] for q in big)-min(q[0] for q in big))*r>.42:fx,fy=f[0][:2]
        fy=min(fy/.885,1)
    else:fx,fy=.5,.4
    i=lookim(cv2.resize(i,(int(hh*r),int(hh)),interpolation=cv2.INTER_AREA),s)
    if len(_im)>3:_im.pop(next(iter(_im)))
    _im[k,s]=(i,fx,fy);return _im[k,s]
def place(i,fx,fy,z,dx=0,dy=0,ty=.40):
    ih,iw=i.shape[:2];s=max(W/iw,H/ih)*z;hw,hh=W/2/s,H/2/s
    cx=np.clip(fx*iw+dx*iw,hw,iw-hw);cy=np.clip(fy*ih+(.5-ty)*H/s+dy*ih,hh,ih-hh)
    return cv2.warpAffine(i,np.float32([[s,0,W/2-cx*s],[0,s,H/2-cy*s]]),(W,H),flags=1)
MV=[(1.03,1.10,0),(1.11,1.04,0),(1.07,1.09,-.012),(1.09,1.07,.012)]
def pshot(k,s,t,dur,j,o):
    """t = seconds into shot"""
    i,fx,fy=load(k,s);p=t/max(dur,.01);a,b,d=MV[j%4]
    if 'z' in o:a,b=o['z']
    z=a+(b-a)*p;hit=o.get('hit',0)*np.exp(-t*9);x=place(i,fx,fy,z+hit,dx=d*(p-.5))
    if o.get('focus'):
        sg=26*(1-ease(t/o['focus']))
        if sg>.6:
            q=cv2.GaussianBlur(cv2.resize(x,(W//3,H//3),interpolation=cv2.INTER_AREA),(0,0),max(sg/3,.4));x=cv2.addWeighted(cv2.resize(q,(W,H)),min(1,sg/4),x,1-min(1,sg/4),0)
    return x
_cap={}
def vread(f,t):
    """sequential, time-accurate frame reader"""
    c=_cap.get(f)
    if c is None or t<c['t']-.001 or t>c['t']+1.2:
        if c:c['p'].kill()
        w,h=map(int,subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip().strip(',').split(',')[:2])
        if f.endswith(('5476.mov','5479.mov','5480.mov')) and w>h:w,h=h,w
        st=max(0,t);p=subprocess.Popen(['ffmpeg','-v','error','-ss',f'{st:.3f}','-i',f,'-vf','fps=60','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE)
        c=_cap[f]=dict(p=p,w=w,h=h,t0=st,n=-1,t=st,im=None)
    want=int(round((t-c['t0'])*60))
    while c['n']<want:
        b=c['p'].stdout.read(c['w']*c['h']*3)
        if len(b)<c['w']*c['h']*3:break
        c['im']=np.frombuffer(b,np.uint8).reshape(c['h'],c['w'],3);c['n']+=1
    c['t']=c['t0']+max(c['n'],0)/60;return c['im']
def vshot(f,s,t,dur,o):
    x=vread('../dl/'+f,o['at']+t*o.get('sp',1.));fx,fy=o.get('f',(.5,.5));a,b=o.get('z',(1.0,1.04))
    return lookim(place(x,fx,fy,a+(b-a)*t/dur,ty=.5),s)
def stack(f,s,t,dur,o):
    out=np.zeros((H,W,3),np.uint8);h=634;p=1.0
    for q,a in enumerate(o['at']):
        g=ease((t-q*.18)/.35)
        if g<=0:continue
        x=vread('../dl/'+f+'#%d'%q if 0 else '../dl/'+f,a) if 0 else o['src'][q](t)
        i=cv2.resize(x,(int(h*16/9),h))[:, (int(h*16/9)-W)//2:][:,:W];off=int((1-g)*W*(1 if q%2 else -1));M=np.float32([[1,0,off],[0,1,0]])
        out[q*(h+9):q*(h+9)+h]=cv2.warpAffine(lookim(i,s),M,(W,h))
    return out
# ---------- shot list: (kind, source, beats, options)
def ph(ids,beats,**o):return [('p',('IMG_'+k if k[0].isdigit() else k),b,o) for k,b in zip(ids.split(),beats)]
V=lambda src_,b_,at_,**o:('v',src_,b_,dict(at=at_,**o))
SHOTS=dict(
 built=[V('prep.mp4',8,.3,f=(.62,.5),z=(1.0,1.07)),('s','prep.mp4',5,dict(at=(12.2,21.3,33.2))),V('prep.mp4',3,17.6,f=(.55,.45),z=(1.02,1.05))]
  +ph('DLDR_8_of_9 DLDR_4_of_9 DLDR_7_of_9 DLDR_9_of_9 DLDR_2_of_9 DLDR_3_of_9 DLDR_6_of_9 DLDR_5_of_9 DLDR_1_of_9',[1]*7+[.5,1.5])[:0]
  +ph('DLDR_8_of_9 DLDR_9_of_9 DLDR_4_of_9 DLDR_2_of_9 DLDR_3_of_9 DLDR_7_of_9 DLDR_6_of_9 DLDR_5_of_9 DLDR_1_of_9',[1,1,.5,.5,.5,.5,1,.5,2.5],hit=.03)
  +[V('prep.mp4',2,57,f=(.55,.4),z=(1.0,1.04)),V('prep.mp4',2,69.3,f=(.42,.5),z=(1.0,1.04))],
 waited=[V('prep.mp4',4,79,f=(.45,.5),z=(1.0,1.03))]+ph('5023',[5],z=(1.0,1.05))+ph('5054 5028',[1.5,1.5]),
 came=[V('arrival.mov',3,3.6),V('arrival.mov',2,6.3),V('arrival.mov',2,10.2,sp=1.6),V('arrival.mov',2,31.6),V('arrival.mov',5,38.3,sp=1.0),V('arrival.mov',3,43.6)]+ph('4497 4513 4578',[1]*3,hit=.03),
 question=[V('day3.mp4',6,0,f=(.70,.62),z=(1.36,1.42)),('b','',2,{})],
 sang=ph('4541 4535',[2,2])+ph('4459 5120 4555 5121 4536 4464 5116 4828 4537 4538 4543 4550',[1]*12,hit=.05),
 preached=ph('4421 5063 4448 5057 4843 5130',[2]*6,hit=.03)+ph('4418 5032 4566 5045',[1]*4,hit=.05),
 listened=ph('4588 5148 4604 4598 4587 4612 4848 4610 4596 5147 5143 4480',[1]*12,hit=.04)+ph('5078 4477 4481 4473 4501 4503 5106 4505',[.5]*8,hit=.05),
 served=ph('5099 5100 5103 5102 5101 5105 5082',[1]*7,hit=.04)+ph('5165 5163',[.5]*2,hit=.04),
 prayed=ph('4426 4437 5035 4432 5072 4572',[3,2,2,2,2,3],focus=1.0,xf=1,z=(1.02,1.07))+ph('4429 5073 5085 5154 5159 5074',[3,2,2,2,2,3],focus=.7,xf=1,z=(1.02,1.07)),
 answers=[V('day3.mp4',11,3.80,f=(.30,.62),z=(1.36,1.46)),V('day3.mp4',7,14.55,f=(.36,.60),z=(1.36,1.42)),V('day3.mp4',7,18.52,f=(.33,.60),z=(1.36,1.42)),V('day3.mp4',8,28.75,f=(.32,.58),z=(1.36,1.43)),V('day3.mp4',7,35.75,f=(.70,.62),z=(1.36,1.42)),V('day3.mp4',8,46.9,f=(.36,.62),z=(1.36,1.46))],
 praise=ph('5860 5856 5817 5850',[2,2,1,1],hit=.08)+ph('5799',[2],hit=.05),
 faces=ph('6312 6317 6360 6313 6352 6333',[1]*6,hit=.05)+[V('v5480.mov',2,1.15,z=(1.0,1.05))]+ph('6404 6408 6412 6391',[1]*4,hit=.05)+[V('v5479.mov',2,1.2,f=(.45,.36),z=(1.5,1.56))]
  +ph('6310 6328 6365 6373',[.5]*4,hit=.05)+[V('v5476.mov',2,1.2,f=(.62,.40),z=(2.3,2.4))]+ph('6403 6428',[1]*2,hit=.05)+ph('6439 6396',[.5]*2,hit=.05)+ph('6456',[1],hit=.05)+ph('6303',[2],z=(1.02,1.09)),
 close=[('c','',20,{})])
SH=[]
for s,(a,b) in SEC.items():
    q=a*4
    for n,(k,src,d,o) in enumerate(SHOTS[s]):SH.append((fr(q),fr(q+d),k,src,s,o,n));q+=d
    assert abs(q-b*4)<1e-6,(s,q,b*4)
used={x[3] for x in SH if x[2]=='p'}|{'IMG_'+k for k in '5860 4460 5856 4549 4592 4601 4850 4491 5799'.split()}
assert used=={k for k in P if k.startswith(('IMG','DLDR'))},set(k for k in P if k.startswith(('IMG','DLDR')))-used
# ---------- words on screen: (start beat, beats, small, big)
bt=lambda s,o=0:SEC[s][0]*4+o
TX=[(bt('built',2),5.4,None,'WHO ARE THEY?'),(bt('built',8.5),6,'THE ONES WHO','BUILT'),(bt('waited',4.5),4.5,'THE ONES WHO','WAITED'),(bt('came',9),6,'THE ONES WHO','CAME'),
 (bt('question',5.6),2.4,None,'WHO IS JESUS TO YOU?'),(bt('sang',3),6,'THE ONES WHO','SANG'),(bt('preached',2),6,'THE ONES WHO','PREACHED'),(bt('listened',2),6,'THE ONES WHO','LISTENED'),
 (bt('served',1),6,'THE ONES WHO','SERVED'),(bt('prayed',8),8,'THE ONES WHO','PRAYED'),(bt('praise',.5),7,'THE ONES WHO','ROSE'),(bt('faces',1),7,'THESE ARE THE','SAINTLY'),(bt('faces',8),9,'THESE ARE THE','INTELLECTUALS')]
SZ={'WHO ARE THEY?':(900,960),'WHO IS JESUS TO YOU?':(960,960),'SAINTLY':(720,1500),'INTELLECTUALS':(960,1500),'PREACHED':(760,1500),'LISTENED':(760,1500)}
def text(x,n):
    for a,d,sm,bg in TX:
        f0,f1=fr(a),fr(a+d)
        if f0<=n<f1:
            t=(n-f0)/30;op=min(1,(f1-n)/10.);w,cy=SZ.get(bg,(560,1500));x=x.astype(np.float32)/255
            l,ps=I.word(bg,w,track=.03);col=I.WHITE if sm is None else I.GOLD
            y0=cy-260;y1=cy+230;yy=np.clip(1-np.abs(I.gy[y0:y1]-cy)/240,0,1)[...,None]
            if bg!='WHO IS JESUS TO YOU?':x[y0:y1]*=1-.42*op*ease(t/.3)*yy
            x=I.put(x,I.reveal(l,ps,t/.75),W/2,cy,col,op,1+.012*t,.8,.2)
            if sm:q,_=I.word(sm,430,track=.10);x=I.put(x,q,W/2,cy-l.shape[0]/2-52,I.WHITE,op*ease(t/.35),1,.9)
            x=(np.clip(x,0,1)*255).astype(np.uint8)
    return x
# ---------- the close: the intro run backwards, holding the retreat picture
def flyer():
    f=cv2.imread('../ref/flyer.png')[:,118:1796];h=int(f.shape[0]*1200/f.shape[1]);f=cv2.resize(f,(1200,h),interpolation=cv2.INTER_AREA)
    bg=cv2.GaussianBlur(cv2.resize(f,(1200,2100)),(0,0),60)*.45;y=(2100-h)//2-60;m=np.zeros((2100,1200,1),np.float32);m[y:y+h]=1
    o=bg*(1-m);o[y:y+h]=f;return np.clip(o,0,255).astype(np.uint8),.5
_init=[0]
def close(n,a,b):
    if not _init[0]:
        I._p['world']=flyer();I.title_domain=lambda x,n,tx:x;_init[0]=1;g0=I.srcf;I.srcf=lambda v:float(I._cs[int(v)]*(1-(v%1))+I._cs[int(v)+1]*(v%1))
        c0=I.crop
        def crop(k,w,h,zoom=1.,dx=0,dy=0,rot=0):
            if k!='world':return c0(k,w,h,zoom,dx,dy,rot)
            im=I._p['world'][0];ih,iw=im.shape[:2];s=max(w/iw,h/ih)*zoom if h>1500 else max(w/iw,h/1100)*1.0;M=np.float32([[s,0,w/2-iw/2*s],[0,s,h/2-(ih/2-60)*s]]);return cv2.warpAffine(im,M,(w,h),flags=1,borderMode=cv2.BORDER_REFLECT)
        I.crop=crop
    t=n-a;L=b-a;hold=fr(bt('close',6))-a;cap=None
    if t<hold:
        z=1.05-.05*ease(t/hold);x=I.grade(I.crop('world',W,H,z),1.12,1.12,1.10,.2,0);x=I.bloom(np.clip(x,0,1.4),.24,.82)
        if t<8:x=x+.7*(1-t/8)**2
    else:
        u=(t-hold)/(L-hold);v=128*(1-(.30*u+.70*(1-(1-u)**1.35)))                 # 128 -> 0
        v=max(0,min(127.0,v));x=I.hands_part(v if v>.02 else 0)
        s0,s1=fr(bt('close',9)),fr(bt('close',18))
        if s0<=n<s1:
            q=(n-s0)/30;op=min(1,(s1-n)/14.);w1,p1=I.word('IT ALL STARTED WITH',700,track=.08);w2,p2=I.word('TWO HANDS',780,track=.03)
            x=I.put(x,w1,W/2,1390,I.WHITE,op*ease(q/.5),1,.9);x=I.put(x,I.reveal(w2,p2,(q-.5)/.9),W/2,1500,I.GOLD,op,1,.85,.2)
    g=np.random.RandomState(n).normal(0,.016,(H//2,W//2)).astype(np.float32);x=x+cv2.resize(g,(W,H))[...,None]
    return (np.clip(x,0,1)*255).astype(np.uint8)
GR=[cv2.resize(np.random.RandomState(i).normal(0,3.0,(H//2,W//2)).astype(np.float32),(W,H)) for i in range(5)]
def base(q,n):
    a,b,k,src,s,o,j=SH[q];t=(n-a)/30;d=(b-a)/30
    if k=='c':return close(n,a,b)
    if k=='b':return np.zeros((H,W,3),np.uint8)
    if k=='p':x=pshot(src,s,t,d,j,o)
    elif k=='v':x=vshot(src,s,t,d,o)
    else:
        if 'cap' not in o:
            o['cap']=[[cv2.imread(f) for f in sorted(glob.glob(f'stk/{int(at*10)}_*.jpg'))] for at in o['at']]
        o['src']=[(lambda L:(lambda t:L[min(int(t*30),len(L)-1)]))(L) for L in o['cap']];x=stack(src,s,t,d,o)
    x=cv2.multiply(x,vig(s),dtype=cv2.CV_32F)
    return np.clip(x,0,255).astype(np.uint8)
def frame(n):
    q=next(i for i,z in enumerate(SH) if z[0]<=n<z[1]);x=base(q,n);a,b,k,src,s,o,j=SH[q]
    if o.get('xf') and n-a<9 and SH[q-1][2]=='p':
        w=ease((n-a+1)/10);pa=SH[q-1];prev=pshot(pa[3],pa[4],(n-pa[0])/30,(pa[1]-pa[0])/30,pa[6],{**pa[5],'focus':0});prev=np.clip(cv2.multiply(prev,vig(pa[4]),dtype=cv2.CV_32F),0,255).astype(np.uint8);x=cv2.addWeighted(x,w,prev,1-w,0)
    if s=='built' and n-F0<20:x=(x*ease((n-F0)/20)).astype(np.uint8)
    if s=='question' and k=='v' and b-n<=5:x=(x*((b-n)/6)).astype(np.uint8)
    if s=='praise' and j==0 and n-a<9:x=cv2.add(x,np.full_like(x,int(210*(1-(n-a)/9)**2)))
    if s=='prayed' and j==0 and n-a<4:x=(x*(.25+.25*(n-a))).astype(np.uint8)
    x=text(x,n)
    if k!='c':x=np.clip(x+GR[n%5][...,None],0,255).astype(np.uint8)
    return x
if __name__=='__main__':
    m=sys.argv[1]
    if m=='test':
        for n in map(int,sys.argv[2:]):cv2.imwrite(f't/{n:04d}.jpg',frame(n))
    elif m=='mid':
        w,of=int(sys.argv[2]),int(sys.argv[3])
        for q in range(w,len(SH),of):
            a,b=SH[q][:2]
            if SH[q][2]!='c':cv2.imwrite(f't/m{q:03d}.jpg',cv2.resize(frame(a+int((b-a)*.7)),(216,384),interpolation=3))
    elif m=='seg':
        i,a,b=int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
        p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1080x1920','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','12','-pix_fmt','yuv420p','-threads','1',f'seg/{i:03d}.mp4'],stdin=subprocess.PIPE)
        for n in range(a,b):p.stdin.write(frame(n).tobytes())
        p.stdin.close();p.wait()
