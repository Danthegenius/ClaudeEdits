import cv2,numpy as np,json,sys,os
from PIL import Image,ImageOps,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter1d
cv2.setNumThreads(1)
W,H,FPS=1080,1920,30
S=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
hd=json.load(open(S+'/work/hands.json'))
# ---------- hand tracks
A,B=51,80
L=[];R=[];LL={};RL={}
for i in range(A,B+1):
    hs=[np.array(h) for h in hd[str(i)]]
    hs.sort(key=lambda h:h[:,0].mean())
    if len(hs)==2: LL[i],RL[i]=hs
def track(d):
    k=sorted(d);P=np.array([d[i][[0,5,9,13,17]].mean(0) for i in k])
    f=np.arange(A,B+1);X=np.stack([np.interp(f,k,P[:,j]) for j in (0,1)],1)
    return gaussian_filter1d(X,1.2,axis=0,mode='nearest')
TL,TR=track(LL),track(RL)
def at(T,f):
    f=np.clip(f,A,B)-A;i=int(min(f,len(T)-2));a=f-i;return T[i]*(1-a)+T[i+1]*a
ease=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
eo=lambda x,p=3:1-(1-np.clip(x,0,1))**p
# ---------- timeline (frames)
T_PART,T_BURST,T_WORLD=57,118,128
CUT=16
SAINT=T_WORLD+42; INT=SAINT+3*CUT; END=INT+3*18; TOTAL=END+72
def srcf(n):
    if n<T_PART: return 3+n*0.83
    s0=3+T_PART*0.83; x=(n-T_PART)/(T_BURST-T_PART)
    if x<=1: return s0+(79-s0)*(0.75*eo(x,1.7)+0.25*x)
    return 79.0
_c={}
def src(i):
    i=int(np.clip(i,1,99))
    if i not in _c:
        if len(_c)>4:_c.pop(next(iter(_c)))
        _c[i]=cv2.imread(f'{S}/f83/{i:03d}.jpg')
    return _c[i]
gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
DIS=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
def interp(f):
    i=int(f);a=f-i;a0=src(i)
    if a<.06:return a0
    a1=src(i+1)
    if a>.94:return a1
    g=[cv2.cvtColor(cv2.resize(x,None,fx=.5,fy=.5),cv2.COLOR_BGR2GRAY) for x in(a0,a1)]
    fl=lambda p,q:cv2.resize(DIS.calc(p,q,None),(W,H))*2
    F,Bk=fl(*g),fl(*g[::-1])
    w0=cv2.remap(a0,gx-a*F[...,0],gy-a*F[...,1],1,borderMode=cv2.BORDER_REPLICATE)
    w1=cv2.remap(a1,gx-(1-a)*Bk[...,0],gy-(1-a)*Bk[...,1],1,borderMode=cv2.BORDER_REPLICATE)
    return cv2.addWeighted(w0,1-a,w1,a,0)
def person(im):
    m=np.clip((seg(None,None,cv2.resize(im,(W//2,H//2)))-.3)*2.2,0,1)
    return cv2.GaussianBlur(cv2.resize(m,(W,H)),(0,0),7)
def lm(d,f):
    k=[j for j in sorted(d)];f=np.clip(f,k[0],k[-1])
    lo=max(j for j in k if j<=f);hi=min(j for j in k if j>=f)
    a=0 if lo==hi else (f-lo)/(hi-lo);return d[lo]*(1-a)+d[hi]*a
BON=[(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(5,9),(9,10),(10,11),(11,12),(9,13),(13,14),(14,15),(15,16),(13,17),(17,18),(18,19),(19,20),(0,17)]
def handmask(im,f):
    M=np.zeros((H,W),np.uint8)
    for d in(LL,RL):
        p=lm(d,f);x0,y0=np.maximum(p.min(0)-70,0).astype(int);x1,y1=np.minimum(p.max(0)+70,[W-1,H-1]).astype(int)
        size=np.linalg.norm(p[5]-p[17]);t=max(int(size*.28),6)
        fg=np.zeros((H,W),np.uint8)
        for a,b in BON:cv2.line(fg,tuple(map(int,p[a])),tuple(map(int,p[b])),255,t)
        cv2.fillPoly(fg,[p[[0,1,5,9,13,17]].astype(np.int32)],255)
        near=cv2.dilate(fg,np.ones((int(size*.30)|1,)*2,np.uint8))
        g=np.where(near>0,cv2.GC_PR_FGD,cv2.GC_BGD).astype(np.uint8);g[fg>0]=cv2.GC_FGD
        c=(slice(y0,y1,2),slice(x0,x1,2));sub=im[c].copy();gs=g[c].copy()
        try:cv2.grabCut(sub,gs,None,np.zeros((1,65)),np.zeros((1,65)),3,cv2.GC_INIT_WITH_MASK)
        except cv2.error:pass
        m=((gs==1)|(gs==3)).astype(np.uint8)*255
        lab=cv2.cvtColor(sub,cv2.COLOR_BGR2LAB).astype(np.float32);k0=fg[c]>0
        if k0.sum()>50:
            mu=np.median(lab[k0],0);dd=np.sqrt((((lab-mu)/np.array([75,13,15]))**2).sum(2));m[(dd>1.7)&~k0]=0
        m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
        m=cv2.resize(m,(x1-x0,y1-y0));M[y0:y1,x0:x1]=np.maximum(M[y0:y1,x0:x1],m)
    M=cv2.morphologyEx(M,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
    return cv2.GaussianBlur(M,(0,0),2.2).astype(np.float32)/255
# ---------- photos
def photo(name,cx=.5,top=1.0):
    im=ImageOps.exif_transpose(Image.open(f'{S}/ph/{name}.jpg')).convert('RGB')
    im=im.crop((0,0,im.width,int(im.height*top)))
    if 'IMG_5860' in name:
        a=np.array(im.resize((im.width//2,im.height//2)));p=int(a.shape[0]*.14)
        row=cv2.GaussianBlur(a[:40].mean(0,keepdims=True).astype(np.float32),(301,1),90)
        fade=np.linspace(.55,1,p)[:,None,None];pad=np.repeat(row,p,0)*fade
        full=np.concatenate([pad,a.astype(np.float32)],0);w=np.clip((np.arange(full.shape[0])-p)/220,0,1)[:,None,None]
        full[p:]=full[p:]*w[p:]+row*(1-w[p:]);im=Image.fromarray(np.clip(full,0,255).astype(np.uint8))
    s=2100/im.height
    return np.array(im.resize((int(im.width*s),2100),Image.LANCZOS))[:,:,::-1].copy(),cx
_p={}
SH={'world':('d3/IMG_5860',.56,.86),'viol':('d2/IMG_4460',.42,.87),'pink':('d3/IMG_5856',.49,.87),'choir':('d2/IMG_4549',.36,.87),
 'think':('d2/IMG_4592',.5,.89),'write':('d2/IMG_4601',.5,.89),'bible':('d2/IMG_4850',.27,.87),'stand':('d2/IMG_4491',.50,.86),'crowd':('d3/IMG_5799',.60,.88)}
def ph(k):
    if k not in _p:_p[k]=photo(*SH[k])
    return _p[k]
def crop(k,w,h,zoom=1.,dx=0,dy=0,rot=0):
    """cover-crop for a w x h window"""
    im,cx=ph(k);ih,iw=im.shape[:2];s=max(w/iw,h/ih)*zoom
    ccx=np.clip(cx*iw,w/2/s,iw-w/2/s);ccy=ih/2 if h/s>ih*.7 else ih*(.56 if k=='world' else .40)
    M=cv2.getRotationMatrix2D((ccx,ccy),rot,s);M[0,2]+=w/2-ccx+dx;M[1,2]+=h/2-ccy+dy
    return cv2.warpAffine(im,M,(w,h),flags=cv2.INTER_AREA if s<.6 else 1,borderMode=cv2.BORDER_REFLECT)
# ---------- grading / fx
yy=(gy/H-.5);xx=(gx/W-.5);VIG=np.clip(1-1.5*(xx**2+yy**2),0,1)[...,None]
def grade(im,exp=1.,sat=1.,con=1.12,cool=0.,vig=.8):
    x=im.astype(np.float32)/255;g=x@np.array([.114,.587,.299],np.float32);x=g[...,None]+(x-g[...,None])*sat
    x=(x-.42)*con+.42;x*=np.array([1+.16*cool,1.,1-.14*cool],np.float32)
    return np.clip(x*exp*(1-vig+vig*VIG),0,1.5)
def bloom(x,amt=.35,th=.7):
    s=cv2.resize(np.clip(x-th,0,1),None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA);s=cv2.GaussianBlur(s,(0,0),14)
    return x+amt*3*cv2.resize(s,(x.shape[1],x.shape[0]))
def rgbsplit(x,d):
    if abs(d)<1:return x
    y=x.copy();d=int(d);y[...,2]=np.roll(x[...,2],d,1);y[...,0]=np.roll(x[...,0],-d,1);return y
def zoomblur(x,amt,c=(W/2,H*.45),n=7):
    if amt<.004:return x
    o=np.zeros_like(x)
    for i in range(n):
        s=1+amt*i/(n-1);o+=cv2.warpAffine(x,np.float32([[s,0,c[0]*(1-s)],[0,s,c[1]*(1-s)]]),(W,H),borderMode=cv2.BORDER_REFLECT)
    return o/n
def dirblur(x,k):
    k=int(abs(k))
    return x if k<3 else cv2.blur(x,(k,1),borderType=cv2.BORDER_REFLECT)
def shake(x,a,n):
    if a<.5:return x
    r=np.random.RandomState(n);dx,dy=r.uniform(-a,a,2);return cv2.warpAffine(x,np.float32([[1.03,0,-.015*W+dx],[0,1.03,-.015*H+dy]]),(W,H),borderMode=cv2.BORDER_REFLECT)
rng=np.random.RandomState(4);PN=130
PA=rng.uniform(0,2*np.pi,PN);PR=rng.uniform(250,1100,PN);PS=rng.uniform(.5,1.4,PN);PZ=rng.uniform(1.5,4.5,PN);P0=rng.uniform(0,1,PN)
def particles(n,c,inward=True,amt=1.):
    l=np.zeros((H//2,W//2,3),np.float32)
    for a,r,s,z,p in zip(PA,PR,PS,PZ,P0):
        q=(p+n*.011*s)%1;rr=r*(1-q)**1.4 if inward else r*q*1.7
        a2=a+q*1.3;x,y=c[0]+rr*np.cos(a2),c[1]+rr*np.sin(a2);v=np.sin(np.pi*q)*amt
        cv2.circle(l,(int(x/2),int(y/2)),max(1,int(z/2)),(.62*v,.86*v,1.*v),-1,cv2.LINE_AA)
    l=l+2.2*cv2.GaussianBlur(l,(0,0),5);return cv2.resize(l,(W,H))
# ---------- type
FT=lambda s,f='bod.ttf':ImageFont.truetype(f'{S}/work/{f}',s)
_t={}
def word(txt,maxw,f='bod.ttf',track=0):
    k=(txt,maxw,f,track)
    if k in _t:return _t[k]
    s=300
    def wid(s):
        ft=FT(s,f);return sum(ft.getlength(c) for c in txt)+track*s*(len(txt)-1)
    s=int(s*maxw/wid(s));ft=FT(s,f);im=Image.new('L',(int(wid(s))+40,int(s*1.35)));d=ImageDraw.Draw(im);x=20;pos=[]
    for c in txt:d.text((x,0),c,font=ft,fill=255);pos.append(x);x+=ft.getlength(c)+track*s
    a=np.array(im);ys=np.where(a.max(1)>0)[0];a=a[max(ys[0]-4,0):ys[-1]+5].astype(np.float32)/255
    _t[k]=(a,pos+[a.shape[1]]);return _t[k]
def put(x,a,cx,cy,col=(1,1,1),op=1.,scale=1.,shadow=.75,glow=.0,dx=0):
    if op<=0:return x
    if scale!=1:a=cv2.resize(a,None,fx=scale,fy=scale)
    lay=np.zeros((H,W),np.float32);h,w=a.shape;X=int(cx-w/2+dx);Y=int(cy-h/2)
    x0,y0,x1,y1=max(X,0),max(Y,0),min(X+w,W),min(Y+h,H)
    if x1<=x0 or y1<=y0:return x
    lay[y0:y1,x0:x1]=a[y0-Y:y1-Y,x0-X:x1-X]
    if shadow:
        sm=cv2.resize(lay,(W//4,H//4),interpolation=cv2.INTER_AREA);sh=cv2.resize(cv2.GaussianBlur(sm,(0,0),7),(W,H))
        x=x*(1-np.clip(sh*1.3,0,1)*shadow*op)[...,None]
        if glow:x=x+(sh*glow*op)[...,None]*np.array(col,np.float32)
    m=(lay*op)[...,None];return x*(1-m)+np.array(col,np.float32)*m
GOLD=(.50,.80,1.0);WHITE=(1,1,1)
def reveal(a,pos,p,soft=1.):
    """letters rise in one after another"""
    n=len(pos)-1;o=np.zeros_like(a)
    for i in range(n):
        q=eo(p*(n+4)/4-i/4.,3)
        if q<=0:continue
        x0,x1=int(pos[i])-2,int(pos[i+1])-2 if i<n-1 else a.shape[1]
        seg=a[:,max(x0,0):x1];sh=int((1-q)*a.shape[0]*.9)
        s=np.zeros_like(seg)
        if sh<seg.shape[0]:s[sh:]=seg[:seg.shape[0]-sh]
        o[:,max(x0,0):x1]=np.maximum(o[:,max(x0,0):x1],s*q)
    return o
def title_domain(x,n,op=1.):
    a,p=word('DOMAIN',760,track=.03);b,q=word('EXPANSION',900,track=.03)
    x=put(x,reveal(a,p,(n-10)/16),W/2,1395,WHITE,op,glow=.25);x=put(x,reveal(b,q,(n-22)/18),W/2,1395+170,GOLD,op,glow=.3);return x
# ---------- portal
def quad(f):
    l,r=at(TL,f),at(TR,f);w,h=r[0]-l[0],l[1]-r[1];k=.13*h;s=.02*w
    return np.float32([[l[0]+s,r[1]+k],[r[0],r[1]],[r[0]-s,l[1]-k],[l[0],l[1]]])
FULL=np.float32([[0,0],[W,0],[W,H],[0,H]])
def portal(q,slic,n,wz=1.):
    """returns world layer + mask + edge"""
    w=int(max(np.linalg.norm(q[1]-q[0]),np.linalg.norm(q[2]-q[3])));h=int(max(np.linalg.norm(q[3]-q[0]),np.linalg.norm(q[2]-q[1])))
    w,h=max(w,8),max(h,8);k=min(1.,1500/max(w,h));w2,h2=max(8,int(w*k)),max(8,int(h*k))
    c=grade(crop('world',w2,h2,wz),1.18,1.12,1.1,.25,0) if (w2,h2)==(W,H) else np.clip(crop('world',w2,h2,wz).astype(np.float32)/255*1.25,0,1.4)
    out=np.zeros((H,W,3),np.float32);ma=np.zeros((H,W),np.float32);ed=np.zeros((H,W),np.float32);N=4
    for i in range(N):
        u0,u1=i/N,(i+1)/N;off=slic*[-.5,.75,-.7,.45][i]*h*.16
        lerp=lambda a,b,u:a*(1-u)+b*u
        gq=np.float32([lerp(q[0],q[1],u0),lerp(q[0],q[1],u1),lerp(q[3],q[2],u1),lerp(q[3],q[2],u0)]);gq[:,1]+=off
        sx=[.0,.03,-.03,.02][i]*slic*w2
        sq=np.float32([[u0*w2+sx,0],[u1*w2+sx,0],[u1*w2+sx,h2],[u0*w2+sx,h2]])
        M=cv2.getPerspectiveTransform(sq,gq);s=cv2.warpPerspective(c,M,(W,H),borderMode=cv2.BORDER_REFLECT)
        m=np.zeros((H,W),np.uint8);cv2.fillConvexPoly(m,np.round(gq*16).astype(np.int32),255,cv2.LINE_AA,4);m=m.astype(np.float32)/255
        s*=1+slic*[.10,-.08,.16,-.04][i]
        out=out*(1-m[...,None])+s*m[...,None];ma=np.maximum(ma,m)
        e=np.zeros((H,W),np.uint8);cv2.polylines(e,[np.round(gq*16).astype(np.int32)],True,255,2,cv2.LINE_AA,4)
        inner=1. if slic>.05 else 0.
        if inner or True:ed=np.maximum(ed,e.astype(np.float32)/255*(.35+.65*min(1,slic*3)))
    return out,ma,ed
def hands_part(n):
    f=srcf(n);raw=interp(f);seal=(540,1000-(n*2.0))
    if n<T_PART:
        t=n/T_PART;x=grade(raw,.62+.12*t,.82,1.25,.5,.95)
        pc=np.mean([np.mean(np.array(hd[str(int(np.clip(j,1,99)))][0]),0) for j in range(int(max(1,f-2)),int(f)+3)],0)
        pu=.5+.5*np.sin(n*.42);g=np.exp(-(((gx-pc[0])/330)**2+((gy-pc[1])/400)**2))
        x=x*(1+(.55+.35*pu)*t*g[...,None])+(.05+.06*pu)*t*g[...,None]*np.array([.6,.85,1.],np.float32)
        x=x+particles(n,pc,True,.25+.75*t)
        s=1+.035*t;x=cv2.warpAffine(x,np.float32([[s,0,pc[0]*(1-s)],[0,s,pc[1]*(1-s)]]),(W,H))
        if n>T_PART-10:x=zoomblur(x,.05*((n-T_PART+10)/10)**2,pc)
        x=x*min(1,(n+1)/10.);x=x*(1-.55*ease((gy-1150)/450))[...,None]
        x=bloom(x);return title_domain(x,n)
    k=(n-T_PART)/(T_BURST-T_PART);b=np.clip((n-T_BURST)/(T_WORLD-T_BURST),0,1)
    f2=max(f,A);q0=quad(f2);grow=eo((n-T_PART)/7,3)
    c=q0.mean(0);q0=c+(q0-c)*np.float32([1,.15+.85*grow])
    dark=.62-.30*eo(k*1.6)
    pm=person(raw)[...,None];base=grade(raw,dark,.65-.2*k,1.2,.8,.9)*(1-pm)+grade(raw,.86-.10*eo(k*1.6),.95,1.06,.25,.45)*pm;hm=handmask(raw,f2);lit=grade(raw,1.02,.95,1.12,.15,.35)
    e=b**2.6;tgt=c*0+FULL+np.float32([[-60,-90],[60,-90],[60,90],[-60,90]]);q=q0*(1-e)+tgt*e
    slic=(1-.35*eo(k))*(1-ease(b*1.15));wob=np.sin(n*.35)*2*(1-b);q=q+np.float32([[0,wob],[0,-wob],[0,wob],[0,-wob]])
    if b>0:
        M=cv2.getPerspectiveTransform(q0.astype(np.float32),q.astype(np.float32))
        base,lit=[cv2.warpPerspective(v,M,(W,H),borderMode=cv2.BORDER_REPLICATE) for v in(base,lit)];hm=cv2.warpPerspective(hm,M,(W,H))
    wl,ma,ed=portal(q.astype(np.float32),max(slic,0),n)
    sm=cv2.resize(ma,(W//8,H//8),interpolation=cv2.INTER_AREA);gl=cv2.resize(cv2.GaussianBlur(sm,(0,0),12),(W,H));gl2=cv2.resize(cv2.GaussianBlur(cv2.resize(ed,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),4),(W,H))
    x=base+(gl*.32)[...,None]*np.array([1.,.72,.5],np.float32)*(.35+base*2)
    x=x*(1-ma[...,None])+wl*ma[...,None]
    x=x+(ed*.9+gl2*1.5)[...,None]*np.array([1.,.95,.88],np.float32)
    x=x*(1-hm[...,None])+(lit+gl[...,None]*.06)*hm[...,None]
    x=x+particles(n,c,False,.8*(1-b))
    # shockwave at the moment the hands part
    d=n-T_PART
    if d<14:
        r=np.sqrt((gx-c[0])**2+(gy-c[1])**2);R0=90*d+20;rg=np.exp(-((r-R0)/(24+d*3))**2)*(1-d/14)
        ux,uy=(gx-c[0])/(r+1),(gy-c[1])/(r+1)
        x=cv2.remap(x,gx-ux*rg*46,gy-uy*rg*46,1,borderMode=cv2.BORDER_REFLECT);x=x+rg[...,None]*.30
        x=x+max(0,.5-d*.16)
    x=rgbsplit(x,10*max(0,1-d/7)+16*b*(1-b)*2);x=shake(x,13*max(0,1-d/9)+10*b,n);x=zoomblur(x,.10*b*(1-b)*4*.5,c)
    if d<9:x=title_domain(x,99,1-d/9)
    return bloom(x,.3,.8)
_seg=None
def seg(k,z,img):
    global _seg
    if _seg is None:
        import mediapipe as mp;_seg=mp.solutions.selfie_segmentation.SelfieSegmentation(model_selection=0)
    return _seg.process(img[:,:,::-1].copy()).segmentation_mask
def still(k,t,dur,n,style='in',cut='flash',exp=1.,sat=1.08):
    """t = frames since cut"""
    p=t/dur;z={'in':1.03+.09*p,'out':1.16-.10*p}[style]+.22*(1-eo(t/6,3));rot=(1-eo(t/7,3))*(3 if style=='in' else -3)+.5*p
    im=crop(k,W,H,z,0,0,rot);x=grade(im,exp,sat,1.14,.12,.55)
    if cut=='whip':x=dirblur(x,260*(1-eo(t/6,2)))
    x=zoomblur(x,.12*max(0,1-t/5))
    if cut=='cut' and t<4:
        gr=cv2.GaussianBlur(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),(0,0),2).astype(np.float32);bl=cv2.GaussianBlur(gr,(0,0),12)
        sk=np.clip((gr+6)/(bl+6),0,1);sk=np.clip((sk-.55)/.4,0,1)[...,None];w=[1,1,.8,.35][t]
        x=x*(1-w)+w*(sk*np.array([1,1,1.])+(1-sk)*np.array([.25,.12,.35]))
    if cut=='flash':x=x+max(0,.9-t*.24)
    if cut=='burn' and t<9:
        a=1-t/9;g=np.clip(1.5*a-np.abs(gx/W-(t/9*1.3))*1.5+.25*np.sin(gy/260+t),0,1.4)[...,None];x=x+g*np.array([.10,.42,1.],np.float32)
    x=rgbsplit(x,12*max(0,1-t/5));x=shake(x,9*max(0,1-t/6),n)
    return bloom(x,.22,.8)
def slam(x,txt,t,maxw,cy,col=WHITE,track=.02,op=1.):
    a,_=word(txt,maxw,track=track);s=1+(.55 if maxw<940 else .22)*(1-eo(t/7,3))
    s*=1+.0009*t
    return put(x,a,W/2,cy,col,min(1,(t+1)/3.)*op,s,.8,.18)
def frame(n):
    if n<T_WORLD:x=hands_part(n)
    elif n<SAINT:
        t=n-T_WORLD;p=t/(SAINT-T_WORLD);im=crop('world',W,H,1.03+.10*eo(p,1.5))
        x=grade(im,1.12,1.12,1.12,.2,.5);x=x+max(0,.85-t*.16);x=zoomblur(x,.10*max(0,1-t/6));x=shake(x,16*max(0,1-t/9),n)
        x=x+particles(n,(W/2,H*.45),False,.5)*np.clip(np.abs(gx/W-.5)*3.2-.25,0,1)[...,None];x=x*(1-.5*ease((gy-1050)/450))[...,None];x=bloom(x,.25)
        if t>=18:
            x=still('stand',t-18,SAINT-T_WORLD-18,n,'in','flash',.95,1.1);x=x*(1-.55*ease((gy-1100)/400))[...,None]
        if t>=8:x=slam(x,'GATHERING',t-8,920,1480);
        if t>=18:x=slam(x,'OF',t-18,190,1660,GOLD)
    elif n<INT:
        t=n-SAINT;i=t//CUT;k,s,c=[('viol','in','whip'),('pink','out','flash'),('choir','in','burn')][i]
        x=still(k,t%CUT,CUT,n,s,c);x=x*(1-.5*ease((gy-1050)/450))[...,None];x=slam(x,'SAINTLY',t,900,1480)
    elif n<END:
        t=n-INT;i=t//18;k,s,c=[('think','in','cut'),('write','out','cut'),('bible','in','whip')][i]
        x=still(k,t%18,18,n,s,c);x=x*(1-.5*ease((gy-1050)/450))[...,None];x=slam(x,'INTELLECTUALS',t,980,1500,GOLD)
    else:
        t=n-END;p=t/(TOTAL-END);x=still('crowd',t,TOTAL-END,n,'in','flash',.95,1.05)
        x=x*(1-.60*ease((gy-800)/420))[...,None]+particles(n,(W/2,H*.4),False,.45)
        a,_=word('DOMAIN EXPANSION',800,track=.10);x=put(x,a,W/2,1075,GOLD,ease((t-14)/12),1,.9)
        x=slam(x,'GATHERING OF',t-4 if t>=4 else 0,800,1200) if t>=4 else x
        x=slam(x,'SAINTLY',t-9,900,1370) if t>=9 else x
        x=slam(x,'INTELLECTUALS',t-14,960,1545,GOLD) if t>=14 else x
        if t>TOTAL-END-8:x=x*max(0,(TOTAL-1-n)/8)
    g=np.random.RandomState(n).normal(0,.016,(H//2,W//2)).astype(np.float32);x=x+cv2.resize(g,(W,H))[...,None]
    return (np.clip(x,0,1)*255).astype(np.uint8)
if __name__=='__main__':
    os.makedirs(S+'/out',exist_ok=True)
    if sys.argv[1]=='info':print(T_PART,T_BURST,T_WORLD,SAINT,INT,END,TOTAL)
    elif sys.argv[1]=='test':
        for n in map(int,sys.argv[2:]):cv2.imwrite(f'{S}/out/t{n:03d}.jpg',frame(n))
    else:
        w,of=int(sys.argv[2]),int(sys.argv[3])
        for n in [m for m in range(TOTAL) if len(sys.argv)<5 or T_WORLD<=m<SAINT or m>=END][w::of]:cv2.imwrite(f'{S}/out/f{n:04d}.jpg',frame(n),[1,96])
