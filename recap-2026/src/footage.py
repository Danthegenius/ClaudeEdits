"""Edit decision list. python footage.py writes timeline.json; python footage.py x also fetches the clips and cuts them into ../work"""
import json,subprocess,os,sys
from concurrent.futures import ThreadPoolExecutor
R=os.path.dirname(os.path.abspath(__file__))+'/'; S=R+'../'
# official recordings: key -> (url, start in the recording in seconds, length)
SRC={
 "uyo2": ["https://media.dclm.org/2026/Crusades/1.Fresh%20Anointing%20for%20a%20New%20Beginning%2C%20Uyo%20Akwa%20Ibom/Crusade/FA280126%28Akwa-Ibom%29A_New_Heart_through_Christ_the_Anointed_Med.mp4", 1976.4, 5],
 "uyo": [
  "https://media.dclm.org/2026/Crusades/1.Fresh%20Anointing%20for%20a%20New%20Beginning%2C%20Uyo%20Akwa%20Ibom/Crusade/FA280126%28Akwa-Ibom%29A_New_Heart_through_Christ_the_Anointed_Med.mp4",
  1910.4,
  60
 ],
 "ph": [
  "https://media.dclm.org/2026/Crusades/2.Turning%20Point%2C%20Port%20Harcourt%20Rivers%20State/Crusade/TP250226%28PortHarcourt%29A_Turning_Point_Decision_that_Determines_Destiny_Med.mp4",
  1574.73,
  26
 ],
 "ondo": [
  "https://media.dclm.org/2026/Crusades/3.%20Total%20Dominion%20through%20Christ%20%28Delta%20state%2C%20Asaba%29/Crusade/TD270326%28Asaba%29Unshakable_Assurance_of_Wonders_in_Gods_Word_Med.mp4",
  1883.15,
  26
 ],
 "easter": [
  "https://media.dclm.org/2026/Retreats/Easter/Messages/DLER_BT030426%28DLICC%29The_Glorious_Salvation_from_our_Perfect_Substitute_Med.mp4",
  1393.19,
  26
 ],
 "ahoada": [
  "https://media.dclm.org/2026/Crusades/2.2%20The%20All%20Sufficient%20Jesus/Crusade/TASJ060326%28Ahoada%29Jesus_the_Compassionate_Christ_with_Complete_cure_Med.mp4",
  2043.78,
  26
 ],
 "abuja": [
  "https://media.dclm.org/2026/Crusades/5.%20Christs%20Wonder%20Working%20Power%20%28Abuja%29/Crusade/CWWP240626%28Abuja%29The_Unshakable_Assurance_of_Gods_Wonder_Working_Power_Med.mp4",
  657.9,
  26
 ],
 "gboko": [
  "https://media.dclm.org/2026/Crusades/6.%20Breaking%20the%20Yoke%20through%20Christ%20%28Gboko%2C%20Benue%20State%29/Crusade/BTYTC010726%28Gboko%2CBenue%29Total_Freedom_from_all_Yoke_Through_Christ_Med.mp4",
  1581.82,
  26
 ],
 "otukpo": [
  "https://media.dclm.org/2026/Crusades/7.%20Glorious%20Freedom%20through%20Christ%20%28Otukpo%2C%20Benue%20State%29/Crusade/GFTC030726%28Otukpo%2C%20Benue%29Glorious_Freedom_by_Grace_Through_Faith_in_Christ_Med.mp4",
  1657.89,
  26
 ],
 "december": [
  "https://media.dclm.org/2026/Retreats/December/Messages/DLDR_FC281226%28DLICC%29The_Crucifixion_and_Resurrection_Coronation_and_Reign_of_Christ_the_King_Med.mp4",
  1679.98,
  90
 ],
 "bori": [
  "https://media.dclm.org/2026/Crusades/2.1%20Jesus%3A%20The%20Life-Changer%20/Crusade/JTLC030326%28Bori%29Jesus_The_Merciful_Mediator_for_All_Men_Med.mp4",
  1803.83,
  26
 ],
 "ota": [
  "https://media.dclm.org/2026/Crusades/9.Total%20Trasformation%20Through%20Christ%20%28Ota%2C%20Ogun%20West%29/Crusade/TTtC_SWS300826%28Ota%2C%20Ogun%29The_Divinely_Planned_Transformation_by_Grace_for_Glory_Med.mp4",
  1207.42,
  26
 ],
 "faithful": [
  "https://media.dclm.org/2026/Crusades/4.%20The%20Faithful%20God/Crusade/TFG280526%28HQ%29Revived_Faith_in_Gods_Redemptive_Faithfulness_Med.mp4",
  1343.58,
  26
 ],
 "turn": [
  "https://media.dclm.org/2026/Crusades/8.%20The%20Season%20of%20Divine%20Turn%20Around/Crusade/TSoDTA290726%28HQ%29Personal_Response_to_the_Perfect_Redeemer_Med.mp4",
  1849.99,
  36
 ],
 "sekou": [
  "https://media.dclm.org/2026/Crusades/10.Divine%20Visitation%20From%20the%20God%20of%20All%20Possiblities%28Sekou%20Allada%2CBenin%20Rep%29/Crusade/DVGP250926%28Sekou%20Allada%2C%20Benin%20Rep%29The_Great_Possibilities_of_Turning_Your_Bleeding_To_Blessing_Med.mp4",
  1281.01,
  46
 ]
}
# id: file, [(start,len)...] picture segments, audio end, chip, panel width/height, captions
C={
'uyo':('uyo',[(30.7,12.5)],11.7,'Uyo, January',1330,380,[[.9,'Calendar does not change life.'],[5,'December 31st, January 1st does not change life.']]),
'ph':('ph',[(2.3,15)],14.0,'Port Harcourt, February',0,0,[[.9,'Ruth made a personal decision.'],[5.8,'Paul made a personal decision.'],[12.1,'Who will be the next?']]),
'bori':('bori',[(11.4,10)],8.7,'Bori, March',0,0,[[.9,'You give Him your hand.'],[2.5,'He has the might and the majesty. He has the power.'],[6.4,'He will lift you up.']]),
'ahoada':('ahoada',[(9.0,7.5)],6.9,'Ahoada, March',1500,310,[[.8,'How can you lean upon somebody who is looking for another person to lean on?']]),
'thai':('turn',[(2.4,10)],9.3,'Maha Sarakham, Thailand, March',0,0,[[.9,'He says,'],[3.4,'‘I made you.'],[4.5,'‘I made you. I can remake you.’']]),
'ondo':('ondo',[(1.8,12.5)],12.2,'Ondo City, March',1330,380,[[.9,'The grass withereth, and the flower fadeth,'],[5.7,'but the word of our God shall stand for ever.']]),
'easter':('easter',[(2.3,10)],9.6,'Easter Retreat, April',0,0,[[.9,'The salvation that transforms hearts.'],[5.6,'The salvation that changes lives.']]),
'faithful':('faithful',[(4.3,15)],14.7,'The Faithful God, May',0,0,[[.9,'I need to exercise that dormant faith.'],[2.8,'Take the bandage away.'],[4.9,'Pull the hand out of the bandage.'],[10.1,'Stretch it forth.'],[12.3,'Power will come in your life.']]),
'abuja':('abuja',[(8.2,12.5)],10.5,'‘Call unto me’, Abuja, June',0,0,[[.9,'Did you hear that?'],[2.8,'‘I may answer you if I am in a good mood’?'],[8.4,'No. It said, ‘I will.’']]),
'gboko':('gboko',[(2.9,3.72),(11.9,8.78)],9.35,'Gboko, July',0,0,[[.8,'Resolution is not redemption.'],[4.5,'Resolution is weak.'],[7.2,'It’s redemption that is strong.']]),
'otukpo':('otukpo',[(4.0,7.5)],6.2,'Otukpo, July',0,0,[[.8,'Forgiveness gives you courage.'],[4,'Forgiveness sets you free.']]),
'ota':('ota',[(5.8,10)],8.7,'Ota, August',0,0,[[.8,'When you know Christ, there are things you used to do,'],[5.2,'and they do not follow you into new life.']]),
'sekou':('sekou',[(7.6,15)],14.2,'Sékou, September',0,0,[[.9,'Lord, I come.'],[4.9,'Poor in spirit, I come.'],[9.4,'Penniless. I cannot pay for the kingdom of heaven.']]),
'december':('december', [[28.9, 22.5]], 21.1, 'December Retreat', 1500, 310, [[0.9, 'He didn’t stop at the beginning of the story: death.'], [6.5, 'He didn’t stop at the middle of the story: burial.'], [12.1, 'He went through to the end, until resurrection.'], [18.8, 'And we too shall be like Him.']]),
}
T=[]
def stop(i,d=5): T.append(dict(kind='stop',id=i,d=d))
def clip(i):
    f,seg,ae,ti,w,h,l=C[i]; T.append(dict(kind='clip',id=i,d=round(sum(s[1] for s in seg),2),title=ti,w=w,h=h,lines=l,aend=ae))
def sc(k,d,**x): T.append(dict(kind=k,d=d,**x))
SH=[('uyo2',1.5,'JAN 2026'),('ph',9.5,'FEB 2026'),('bori',12.4,'MAR 2026'),('otukpo',.3,'JUL 2026'),('sekou',20.5,'SEP 2026')]
sc('vcr',6.25,cut=1); sc('tape',6.25,cut=1,shots=[dict(day=s[2],d=1.25) for s in SH]); sc('open',5)
stop('uyo'); clip('uyo'); sc('ask',5)
stop('ph'); clip('ph'); stop('bori'); clip('bori'); stop('ahoada'); clip('ahoada'); stop('thai'); clip('thai'); stop('ondo'); clip('ondo')
sc('easter',5); clip('easter'); sc('faith',5); clip('faithful')
stop('abuja'); clip('abuja'); stop('gboko'); clip('gboko'); stop('otukpo'); clip('otukpo'); sc('turn',5); sc('youth',5)
stop('ota'); clip('ota'); stop('lahore',7.5); stop('sekou'); clip('sekou'); sc('week',5); sc('dec',7.5)
if 'december' in C: clip('december')
T.append(dict(kind='stats',d=7.5)); sc('answer',7.5); sc('close',10); sc('sign',7.5)
json.dump(T,open(R+'timeline.json','w'),ensure_ascii=False,indent=1)
print('total',sum(e['d'] for e in T))
def run(a): subprocess.run(['ffmpeg','-y','-loglevel','error']+a,check=True)
def ex(i):
    f,seg,ae,*_=C[i]; o=S+'work/'+i; os.makedirs(o,exist_ok=True); n=1
    for a,l in seg: run(['-ss',str(a),'-i',S+f'clips/{f}.mp4','-frames:v',str(round(l*25)+3),'-r','25','-q:v','2','-start_number',str(n),o+'/%04d.jpg']); n+=round(l*25)
    fl=';'.join(f'[0:a]atrim={a}:{a+l},asetpts=PTS-STARTPTS[a{k}]' for k,(a,l) in enumerate(seg))+';'+''.join(f'[a{k}]' for k in range(len(seg)))+f'concat=n={len(seg)}:v=0:a=1,atrim=0:{ae},highpass=f=80,loudnorm=I=-17:TP=-2:LRA=9,aresample=48000,afade=t=in:d=0.12,afade=t=out:st={ae-.35}:d=0.35[o]'
    run(['-i',S+f'clips/{f}.mp4','-filter_complex',fl,'-map','[o]','-ac','2',o+'.wav'])
def tp(k):
    f,a,_=SH[k]; o=S+f'work/tape{k+1}'; os.makedirs(o,exist_ok=True)
    run(['-ss',str(a),'-i',S+f'clips/{f}.mp4','-frames:v','36','-r','25','-vf','scale=960:540','-q:v','3',o+'/%04d.jpg']); run(['-ss',str(a),'-i',S+f'clips/{f}.mp4','-t','1.25','-vn','-ac','2','-ar','48000',o+'.wav'])
if 'x' in sys.argv:
    os.makedirs(S+'clips',exist_ok=True)
    for k,(u,a,l) in SRC.items():
        if not os.path.exists(S+f'clips/{k}.mp4'): run(['-ss',str(a),'-i',u,'-t',str(l),'-c:v','libx264','-preset','veryfast','-crf','14','-c:a','aac','-b:a','192k',S+f'clips/{k}.mp4'])
    with ThreadPoolExecutor(4) as p: list(p.map(ex,C)); list(p.map(tp,range(5)))
