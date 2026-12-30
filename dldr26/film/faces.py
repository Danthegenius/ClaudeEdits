import cv2,glob,os,json,mediapipe as mp
F=mp.solutions.face_detection.FaceDetection(model_selection=1,min_detection_confidence=.35);o={}
for f in sorted(glob.glob('../ph/*/*')):
    k=os.path.basename(f)[:-4]
    if not k.startswith(('IMG','DLDR')):continue
    i=cv2.imread(f,cv2.IMREAD_REDUCED_COLOR_4);r=F.process(i[:,:,::-1].copy()).detections or []
    b=[(d.location_data.relative_bounding_box) for d in r];o[k]=[round(i.shape[1]/i.shape[0],2)]+sorted([[round(x.xmin+x.width/2,3),round(x.ymin+x.height/2,3),round(x.width,3)] for x in b],key=lambda q:-q[2])[:4]
json.dump(o,open('faces.json','w'))
