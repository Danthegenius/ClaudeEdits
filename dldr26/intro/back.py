import cv2,numpy as np,json
hd=json.load(open('hands.json'));A=51;ST=42
k=[i for i in range(A,81) if len(hd[str(i)])==2]
T={i:[np.array(h) for h in sorted(hd[str(i)],key=lambda h:np.mean(np.array(h)[:,0]))] for i in k}
g=lambda i:cv2.cvtColor(cv2.imread(f'../f83/{i:03d}.jpg'),cv2.COLOR_BGR2GRAY)
cur=[t.copy() for t in T[A]];prev=g(A)
for i in range(A-1,ST-1,-1):
    im=g(i);new=[]
    for h in cur:
        # dense seeds along the hand, robust similarity fit
        s=np.concatenate([h]+[h[a]*(1-u)+h[b]*u for a,b in((0,5),(0,9),(0,13),(0,17),(5,8),(9,12),(13,16),(17,20),(1,4)) for u in(.25,.5,.75)]).reshape(-1,21 if False else 2) if False else np.vstack([h]+[(h[a]*(1-u)+h[b]*u)[None] for a,b in((0,5),(0,9),(0,13),(0,17),(5,8),(9,12),(13,16),(17,20),(1,4)) for u in(.25,.5,.75)])
        p=s.astype(np.float32)[:,None];q,st,_=cv2.calcOpticalFlowPyrLK(prev,im,p,None,winSize=(41,41),maxLevel=4)
        b,_,e=cv2.calcOpticalFlowPyrLK(im,prev,q,None,winSize=(41,41),maxLevel=4);ok=(np.abs(b-p).max((1,2))<3)&(st[:,0]>0)
        M,_=cv2.estimateAffinePartial2D(p[ok],q[ok],ransacReprojThreshold=6) if ok.sum()>5 else (None,0)
        new.append(h if M is None else h@M[:,:2].T+M[:,2]);print(i,ok.sum(),end=' ')
    cur=new;T[i]=[c.copy() for c in cur];prev=im
json.dump({str(i):[h.tolist() for h in T[i]] for i in sorted(T)},open('hands2.json','w'))
o=[]
for i in (43,45,47,49,51,54,58,64,70,78):
    if i not in T: i+=1
    im=cv2.imread(f'../f83/{i:03d}.jpg')
    for h,c in zip(T[i],((0,255,0),(255,255,0))):
        t=h[[8,12]].mean(0);cv2.line(im,tuple(map(int,t)),tuple(map(int,h[0])),c,10)
        for p in h:cv2.circle(im,tuple(map(int,p)),8,c,-1)
    o.append(cv2.resize(im[200:1300],None,fx=.37,fy=.37))
cv2.imwrite('../ref/lk.jpg',np.vstack([np.hstack(o[:5]),np.hstack(o[5:])]))
