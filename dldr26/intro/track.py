import cv2,mediapipe as mp,numpy as np,json
H=mp.solutions.hands.Hands(static_image_mode=True,max_num_hands=2,min_detection_confidence=.3)
out={}
for i in range(1,100):
    im=cv2.imread(f'f83/{i:03d}.jpg');r=H.process(im[:,:,::-1]);h=[]
    for lm in (r.multi_hand_landmarks or []):
        h.append([[p.x*1080,p.y*1920] for p in lm.landmark])
    out[i]=h
json.dump(out,open('work/hands.json','w'))
for i in range(1,100,2):
    print(i,[tuple(int(v) for v in np.mean(np.array(h)[[0,5,9,13,17]],0)) for h in out[i]])
