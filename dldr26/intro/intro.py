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
T_PART,T_BURST,T_WORLD=57,118,128
CUT=16
BT=14.0625
BE=lambda k:int(round(T_WORLD+k*BT))
STAND,SAINT,INT,END,TOTAL=BE(2),BE(4),BE(7),BE(11),BE(16)
_v=np.interp(np.arange(0,T_WORLD+2),[0,44,58,76,T_WORLD],[.83,.83,.66,.40,.17]);_v=gaussian_filter1d(_v,5,mode='nearest')
_cs=np.concatenate([[0],np.cumsum(_v)]);_cs=3+_cs*(79.6-3)/_cs[T_WORLD]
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
BON=[(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(7,8),(5,9),(9,10),(10,11),(11,12),(9,13),(13,14),(14,15),(15,16),(13,17),(17,18),(18,19),(19,20),(0,17)]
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
# ---------- portal: a ribbon of light pinned to both hands
def quad(f):
    l,r=at(HL,f),at(HR,f);tip=lambda h:h[[8,12]].mean(0);heel=lambda h:h[0]
    return np.float32([tip(l),tip(r),heel(r),heel(l)])        # TL TR BR BL
FULL=np.float32([[0,0],[W,0],[W,H],[0,H]])
def aa(q,line=0):
    m=np.zeros((H,W),np.uint8);p=np.round(q*16).astype(np.int32)
    if line:cv2.polylines(m,[p],True,255,line,cv2.LINE_AA,4)
    else:cv2.fillConvexPoly(m,p,255,cv2.LINE_AA,4)
    return m.astype(np.float32)/255
def portal(q,slic,b):
    """world seen upright through the ribbon; outer edges never leave the hands"""
    x0,y0=q.min(0);x1,y1=q.max(0);k=max((x1-x0),(y1-y0)*.75,120)
    ww,hh=max(x1-x0,k),max(y1-y0,k);ww,hh=ww*(1-b)+W*b if b else ww,hh*(1-b)+H*b if b else hh
    ww,hh=int(min(ww,W*1.25)),int(min(hh,H*1.2));cx,cy=(x0+x1)/2,(y0+y1)/2
    if b:cx,cy=cx*(1-b)+W/2*b,cy*(1-b)+H/2*b
    c=np.clip(grade(cv2.resize(crop('world',ww,hh,1.03),(W,H)),1.12+.25*(1-b),1.12,1.10,.2,0),0,1.4) 
    c=cv2.warpAffine(c,np.float32([[ww/W,0,cx-ww/2],[0,hh/H,cy-hh/2]]),(W,H),borderMode=cv2.BORDER_REFLECT)
    out=np.zeros((H,W,3),np.float32);ma=np.zeros((H,W),np.float32);ed=ma.copy();N=4
    lp=lambda a,c,u:a*(1-u)+c*u
    ax=(q[1]-q[0]+q[2]-q[3]);nrm=np.float32([-ax[1],ax[0]])/(np.linalg.norm(ax)+1e-3);if_=np.linalg.norm(q[3]-q[0])
    for i in range(N):
        u0,u1=i/N,(i+1)/N;off=nrm*slic*[0,.10,-.10,0][i]*if_
        g=np.float32([lp(q[0],q[1],u0),lp(q[0],q[1],u1),lp(q[3],q[2],u1),lp(q[3],q[2],u0)])+off
        d=np.float32([[1,0,[0,16,-14,0][i]*slic],[0,1,[0,-22,20,0][i]*slic]])
        s=cv2.warpAffine(c,d,(W,H),borderMode=cv2.BORDER_REFLECT)*(1+slic*[.10,-.06,.14,-.02][i])
        m=aa(g);out=out*(1-m[...,None])+s*m[...,None];ma=np.maximum(ma,m);ed=np.maximum(ed,aa(g,2)*(.3+.7*min(1,slic*3)))
    return out,ma,ed
blur4=lambda m,s:cv2.resize(cv2.GaussianBlur(cv2.resize(m,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),s),(W,H))
BORN=46.0                                             # source frame where the palms start to part
NB=next(n for n in range(T_WORLD) if srcf(n)>=BORN)   # output frame of the same moment
_pc=np.array([np.mean(hd[str(j)][0],0) if hd[str(j)] else [540,1000] for j in range(1,A)])
_pc=np.concatenate([gaussian_filter1d(np.where(np.abs(_pc-np.median(_pc,0))>400,np.median(_pc,0),_pc),3,axis=0),[(HL[i].mean(0)+HR[i].mean(0))/2 for i in range(B-A+1)]])
_pc=gaussian_filter1d(_pc,3,axis=0)
def centre(f):
    i=int(np.clip(f-1,0,len(_pc)-2));a=np.clip(f-1-i,0,1);return _pc[i]*(1-a)+_pc[i+1]*a
def hands_part(n):
    f=srcf(n);raw=interp(f);c=centre(f);op=ease((f-BORN)/9);b=np.clip((n-T_BURST)/(T_WORLD-T_BURST),0,1);e=b**2.4
    ch=ease(n/NB)                                     # charge-up
    # one continuous grade for the whole move
    pm=person(raw)[...,None];o3=ease((n-NB+16)/40)
    bg=grade(raw,.70-.34*o3,.82-.35*o3,1.2,.6+.2*o3,.92);fgd=grade(raw,.74+.06*ch,.95,1.10,.3,.75-.25*o3)
    x=bg*(1-pm)+fgd*pm
    g=np.exp(-(((gx-c[0])/340)**2+((gy-c[1])/400)**2))
    x=x*(1+.55*ch*(1-.75*op)*g[...,None])+(.07*ch*(1-op)*g)[...,None]*np.array([.6,.85,1.],np.float32)
    tx=1-ease((n-NB-6)/14)                            # title leaves once, smoothly
    x=x*(1-.5*tx*ease((gy-1150)/450))[...,None]
    if f>A+1:
        q=quad(f);hm=handmask(raw,f);lit=grade(raw,.98,.96,1.10,.18,.35)
        s=1+2.6*e;qz=c+(q-c)*s;tgt=FULL+np.float32([[-70,-100],[70,-100],[70,100],[-70,100]]);q2=(qz*(1-e)+tgt*e).astype(np.float32)
        vis=ease((f-A-1)/5)
        if b>0:
            M=np.float32([[s,0,c[0]*(1-s)],[0,s,c[1]*(1-s)]])
            x,lit=[cv2.warpAffine(v,M,(W,H),borderMode=cv2.BORDER_REPLICATE) for v in(x,lit)];hm=cv2.warpAffine(hm,M,(W,H))
        wl,ma,ed=portal(q2,ease((f-BORN-3)/12)*(1-ease(b*1.2)),b)
        # newborn ribbon is pure light, then the world resolves inside it
        lg=1-ease((f-BORN-1)/7);wl=wl*(1-lg)+np.array([1.,.97,.90],np.float32)*1.05*lg
        gl=blur4(ma,20);ge=blur4(ed,3.5)
        x=x+(gl*(.30+.25*lg)*vis)[...,None]*np.array([1.,.78,.60],np.float32)*(.3+x*2)
        mv=(ma*vis)[...,None];x=x*(1-mv)+wl*mv+((ed*.8+ge*1.3)*vis)[...,None]*np.array([1.,.95,.88],np.float32)
        hv=(hm*ease((f-A-1)/4))[...,None]             # fingers stay in front, rim-lit by the portal
        x=x*(1-hv)+(lit*(1+.25*gl[...,None])+gl[...,None]*.05)*hv
    pin=particles(n,c,True,.25+.75*ch)*(1-op) if op<1 else 0
    x=x+pin+(particles(n,c,False,.7*op*(1-b)) if op>0 else 0)
    # soft pulse of light as the palms part (swells and fades, no hard flash)
    d=n-NB;pl=np.exp(-((d-4)/5.)**2);x=x+(pl*.34*np.exp(-(((gx-c[0])/420)**2+((gy-c[1])/420)**2)))[...,None]*np.array([.85,.95,1.],np.float32)
    if 2<d<24:
        t=(d-2)/22;R0=60+1100*eo(t,1.6);rr=np.sqrt((gx-c[0])**2+(gy-c[1])**2);rg=np.exp(-((rr-R0)/(30+70*t))**2)*np.sin(np.pi*min(1,t*1.05+.02))*(1-t)
        ux,uy=(gx-c[0])/(rr+1),(gy-c[1])/(rr+1);am=26*np.clip((rr-190)/160,0,1)
        x=cv2.remap(x,gx-ux*rg*am,gy-uy*rg*am,1,borderMode=cv2.BORDER_REFLECT)+rg[...,None]*.13
    z=1+.035*ease(n/70.)                              # one slow push, never resets
    if z>1:x=cv2.warpAffine(x,np.float32([[z,0,W/2*(1-z)],[0,z,H*.45*(1-z)]]),(W,H),borderMode=cv2.BORDER_REPLICATE)
    if b>0:x=rgbsplit(x,24*b*(1-b));x=shake(x,9*b,n);x=zoomblur(x,.2*b*(1-b),c)
    x=x*min(1,(n+1)/10.)
    if n<NB+22:x=title_domain(x,n,tx)
    return bloom(x,.32,.78)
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
        if n>=STAND:x=slam(x,'OF',n-STAND,190,1660,GOLD)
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
