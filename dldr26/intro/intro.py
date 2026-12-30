import cv2,numpy as np,json,sys,os
from PIL import Image,ImageOps,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter1d
cv2.setNumThreads(1)
W,H,FPS=1080,1920,30
S=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
hd=json.load(open(S+'/work/hands.json'))
# ---------- hand tracks
A,B=42,80
_h2=json.load(open(S+'/work/hands2.json'))
def dense(j):
    k=sorted(int(i) for i in _h2);P=np.array([_h2[str(i)][j] for i in k]);f=np.arange(A,B+1)
    X=np.stack([[np.interp(f,k,P[:,p,c]) for c in(0,1)] for p in range(21)]).transpose(2,0,1)
    return gaussian_filter1d(X,1.3,axis=0,mode='nearest')
HL,HR=dense(0),dense(1)
def at(T,f):
    f=np.clip(f,A,B)-A;i=int(min(f,len(T)-2));a=f-i;return T[i]*(1-a)+T[i+1]*a
ease=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
eo=lambda x,p=3:1-(1-np.clip(x,0,1))**p
# ---------- timeline (frames)
T_PART,T_BURST,T_WORLD=57,113,128
CUT=16
BT=14.0625
BE=lambda k:int(round(T_WORLD+k*BT))
STAND,SAINT,INT,END,TOTAL=BE(2),BE(4),BE(7),BE(11),BE(16)
OFW=174                                               # spoken 'of' (5.83s)
_v=np.interp(np.arange(0,T_WORLD+2),[0,46,60,80,118,T_WORLD],[.88,.88,.55,.28,.12,.10]);_v=gaussian_filter1d(_v,5,mode='nearest')
_cs=np.concatenate([[0],np.cumsum(_v)]);_cs=3+_cs*(70.3-3)/_cs[T_WORLD]
def srcf(n):return float(_cs[int(n)])
_c={}
def src(i):
    i=int(np.clip(i,1,99))
    if i not in _c:
        if len(_c)>4:_c.pop(next(iter(_c)))
        _c[i]=cv2.imread(f'{S}/f83/{i:03d}.jpg')
    return _c[i]
gx,gy=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
DIS=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
_mc={}
def smask(i):
    if i not in _mc:
        if len(_mc)>4:_mc.pop(next(iter(_mc)))
        _mc[i]=handmask(src(i),i) if i>=A else np.zeros((H,W),np.float32)
    return _mc[i]
DISR=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM);DISR.setFinestScale(0);DISR.setUseSpatialPropagation(True)
def interp(f):
    i=int(f);a=f-i;a0=src(i);a1=src(i+1);m0,m1=smask(i),smask(i+1)
    if a<.04:return a0,m0
    if a>.96:return a1,m1
    g=[cv2.cvtColor(cv2.resize(x,None,fx=.5,fy=.5),cv2.COLOR_BGR2GRAY) for x in(a0,a1)]
    def fl(p,q,i0,i1):
        """flow seeded with each hand's tracked motion, so fast fingers are matched to themselves"""
        ini=DIS.calc(p,q,None)
        if min(i0,i1)>=A:
            for T in(HL,HR):
                P,Q=at(T,i0),at(T,i1);Mx,_=cv2.estimateAffinePartial2D(P.astype(np.float32),Q.astype(np.float32),ransacReprojThreshold=12)
                if Mx is None:continue
                hx,hy=gx[::2,::2],gy[::2,::2];d=np.stack([Mx[0,0]*hx+Mx[0,1]*hy+Mx[0,2]-hx,Mx[1,0]*hx+Mx[1,1]*hy+Mx[1,2]-hy],2)/2
                h=np.zeros(p.shape,np.uint8);cv2.fillConvexPoly(h,cv2.convexHull((P/2).astype(np.int32)),255)
                h=cv2.GaussianBlur(cv2.dilate(h,np.ones((31,31),np.uint8)),(0,0),7)[...,None]/255.
                ini=(ini*(1-h)+d*h).astype(np.float32)
        return cv2.resize(DISR.calc(p,q,ini.copy()),(W,H))*2
    F,Bk=fl(*g,i,i+1),fl(*g[::-1],i+1,i)
    def wp(im,f,k):return cv2.remap(im,gx-k*f[...,0],gy-k*f[...,1],1,borderMode=cv2.BORDER_REPLICATE)
    w0,w1,n0,n1=wp(a0,F,a),wp(a1,Bk,1-a),wp(m0,F,a),wp(m1,Bk,1-a)
    # where the two warps disagree use only the nearer frame: no see-through double fingers
    df=cv2.GaussianBlur(np.abs(w0.astype(np.float32)-w1).max(2),(0,0),5);k=np.clip((df-10)/14,0,1)
    t=a*(1-k)+k*np.clip((a-.5)*9+.5,0,1)
    return np.clip(w0*(1-t[...,None])+w1*t[...,None],0,255).astype(np.uint8),n0*(1-t)+n1*t
def person(im):
    m=np.clip((seg(None,None,cv2.resize(im,(W//2,H//2)))-.3)*2.2,0,1)
    return cv2.GaussianBlur(cv2.resize(m,(W,H)),(0,0),7)
BON=[(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(5,9),(9,10),(10,11),(11,12),(9,13),(13,14),(14,15),(15,16),(13,17),(17,18),(18,19),(19,20),(0,17)]
TH=2.3
def handmask(im,f):
    M=np.zeros((H,W),np.uint8)
    for d in(HL,HR):
        p=at(d,f);x0,y0=np.maximum(p.min(0)-70,0).astype(int);x1,y1=np.minimum(p.max(0)+70,[W-1,H-1]).astype(int)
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
            lb=cv2.GaussianBlur(lab,(0,0),1.2);px=lab[k0];mu=np.median(px,0)
            sd=np.maximum(np.percentile(np.abs(px-mu),80,axis=0),[22,4,5]);dd=np.sqrt((((lb-mu)/sd)**2).sum(2));m[(dd>TH)&~k0]=0
            n_,lbk,st,_=cv2.connectedComponentsWithStats((m>0).astype(np.uint8));keep=np.unique(lbk[k0&(m>0)])
            m[~np.isin(lbk,keep[keep>0])]=0
        m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
        m=cv2.resize(m,(x1-x0,y1-y0));M[y0:y1,x0:x1]=np.maximum(M[y0:y1,x0:x1],m)
    M=cv2.morphologyEx(M,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))
    M=((cv2.GaussianBlur(M,(0,0),4)>140)*255).astype(np.uint8)          # smooth outline
    M=cv2.erode(M,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))    # pull inside the finger edge
    return cv2.GaussianBlur(M,(0,0),1.8).astype(np.float32)/255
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
    x=put(x,reveal(a,p,(n-10)/16),W/2,1395,WHITE,op,glow=.25);x=put(x,reveal(b,q,(n-31)/16),W/2,1395+170,GOLD,op,glow=.3);return x
# ---------- portal: a ribbon of light pinned to both hands
def quad(f):
    """one panel, two corners in each hand: index fingertip and heel of the thumb side"""
    l,r=at(HL,f),at(HR,f);tip=lambda h:h[8]*.92+h[7]*.08;heel=lambda h:h[0]*.55+h[1]*.45
    return np.float32([tip(l),tip(r),heel(r),heel(l)])        # TL TR BR BL
FULL=np.float32([[0,0],[W,0],[W,H],[0,H]])
def aa(q,line=0):
    m=np.zeros((H,W),np.uint8);p=np.round(q*16).astype(np.int32)
    if line:cv2.polylines(m,[p],True,255,line,cv2.LINE_AA,4)
    else:cv2.fillConvexPoly(m,p,255,cv2.LINE_AA,4)
    return m.astype(np.float32)/255
def portal(q,b):
    x0,y0=q.min(0);x1,y1=q.max(0)
    ww,hh=max(x1-x0,(y1-y0)*.6,120),max(y1-y0,(x1-x0)*.8,120)
    e=ease(b);ww,hh=ww*(1-e)+W*e,hh*(1-e)+H*e;ww,hh=int(min(ww,W)),int(min(hh,H))
    cx,cy=((x0+x1)/2)*(1-e)+W/2*e,((y0+y1)/2)*(1-e)+H/2*e
    c=np.clip(grade(cv2.resize(crop('world',ww,hh,1.03),(W,H)),1.12+.2*(1-b),1.12,1.10,.2,0),0,1.4)
    c=cv2.warpAffine(c,np.float32([[ww/W,0,cx-ww/2],[0,hh/H,cy-hh/2]]),(W,H),borderMode=cv2.BORDER_REFLECT)
    return c,aa(q),aa(q,2)
blur4=lambda m,s:cv2.resize(cv2.GaussianBlur(cv2.resize(m,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),s),(W,H))
BORN=46.0                                             # source frame where the palms start to part
NB=next(n for n in range(T_WORLD) if srcf(n)>=BORN)   # output frame of the same moment
_pc=np.array([np.mean(hd[str(j)][0],0) if hd[str(j)] else [540,1000] for j in range(1,A)])
_pc=np.concatenate([gaussian_filter1d(np.where(np.abs(_pc-np.median(_pc,0))>400,np.median(_pc,0),_pc),3,axis=0),[(HL[i].mean(0)+HR[i].mean(0))/2 for i in range(B-A+1)]])
_pc=gaussian_filter1d(_pc,3,axis=0)
def centre(f):
    i=int(np.clip(f-1,0,len(_pc)-2));a=np.clip(f-1-i,0,1);return _pc[i]*(1-a)+_pc[i+1]*a
def hands_part(n):
    f=srcf(n);raw,hm=interp(f);c=centre(f);op=ease((f-BORN)/9);b=np.clip((n-T_BURST)/(T_WORLD-T_BURST),0,1)
    ch=ease(n/NB);pm=np.maximum(person(raw),cv2.GaussianBlur(hm,(0,0),6))[...,None];o3=ease((n-NB+16)/40)
    x=grade(raw,.70-.30*o3,.82-.30*o3,1.2,.6+.2*o3,.92)*(1-pm)+grade(raw,.74+.10*ch,.95,1.10,.3,.75-.25*o3)*pm
    g=np.exp(-(((gx-c[0])/340)**2+((gy-c[1])/400)**2));x=x*(1+.30*ch*(1-.7*op)*g[...,None])
    tx=1-ease((n-NB-12)/14);x=x*(1-.5*tx*ease((gy-1150)/450))[...,None]
    if f>A+1:
        q=quad(f);s=1+3.4*b**1.7;e=ease((b-.42)/.58);z0=q.mean(0)
        q2=((z0+(q-z0)*s)*(1-e)+(FULL+np.float32([[-70,-100],[70,-100],[70,100],[-70,100]]))*e).astype(np.float32)
        if b>0:                                       # camera pushes in; hands and corners travel together
            M=np.float32([[s,0,z0[0]*(1-s)],[0,s,z0[1]*(1-s)]])
            x=cv2.warpAffine(x,M,(W,H),borderMode=cv2.BORDER_REPLICATE);hm=cv2.warpAffine(hm,M,(W,H))
        front=x;vis=ease((f-A-1)/3);wl,ma,ed=portal(q2,b)
        x=x*(1-.35*vis*blur4(ma,9))[...,None]         # soft contact shadow on her dress
        mv=(ma*vis)[...,None];x=x*(1-mv)+wl*mv+(ed*.28*vis*(1-b))[...,None]
        hv=(hm*(1-e))[...,None];x=x*(1-hv)+front*hv   # her own hand, same grade, holds the panel
    x=x+particles(n,c,True,.2+.5*ch)*(1-op)
    z=1+.035*ease(n/70.);x=cv2.warpAffine(x,np.float32([[z,0,W/2*(1-z)],[0,z,H*.45*(1-z)]]),(W,H),borderMode=cv2.BORDER_REPLICATE)
    if b>0:x=zoomblur(x,.10*b*(1-b),c)
    x=x*min(1,(n+1)/10.)
    if n<NB+28:x=title_domain(x,n,tx)
    return bloom(x,.24,.82)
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
        if n>=STAND:
            x=still('stand',n-STAND,SAINT-STAND,n,'in','flash',.95,1.1);x=x*(1-.55*ease((gy-1100)/400))[...,None]
        if t>=2:x=slam(x,'GATHERING',t-2,920,1480);
        if n>=OFW:x=slam(x,'OF',n-OFW,190,1660,GOLD)
    elif n<INT:
        t=n-SAINT;i=2 if n>=BE(6) else 1 if n>=BE(5) else 0;t0=n-BE(4+i);k,s,c=[('viol','in','whip'),('pink','out','flash'),('choir','in','burn')][i]
        x=still(k,t0,CUT,n,s,c);x=x*(1-.5*ease((gy-1050)/450))[...,None];x=slam(x,'SAINTLY',t,900,1480)
    elif n<END:
        t=n-INT;i=2 if n>=BE(9) else 1 if n>=BE(8) else 0;t0=n-BE(7+i);k,s,c=[('think','in','cut'),('write','out','cut'),('bible','in','whip')][i]
        x=still(k,t0,28 if i==2 else CUT,n,s,c);x=x*(1-.5*ease((gy-1050)/450))[...,None];x=slam(x,'INTELLECTUALS',t,980,1500,GOLD)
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
    if sys.argv[1]=='info':print(NB,STAND,T_PART,T_BURST,T_WORLD,SAINT,INT,END,TOTAL)
    elif sys.argv[1]=='test':
        for n in map(int,sys.argv[2:]):cv2.imwrite(f'{S}/out/t{n:03d}.jpg',frame(n))
    else:
        w,of=int(sys.argv[2]),int(sys.argv[3])
        for n in list(range(*(map(int,sys.argv[4:6]) if len(sys.argv)>4 else (0,TOTAL))))[w::of]:cv2.imwrite(f'{S}/out/f{n:04d}.jpg',frame(n),[1,96])
