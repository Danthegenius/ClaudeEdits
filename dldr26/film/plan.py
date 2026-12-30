B=.46875; F0=353
SEC={} ; o=0
for k,bars in (('built',7),('waited',3),('came',5),('question',2),('sang',4),('preached',4),('listened',4),('served',2),('prayed',7),('answers',12),('praise',2),('faces',6),('close',5)):
    SEC[k]=(o,o+bars);o+=bars
BARS=o
fr=lambda beat:int(round(F0+beat*B*30))
TOTAL=fr(BARS*4)
if __name__=='__main__':
    for k,(a,b) in SEC.items():print(k,round(fr(a*4)/30,2),round(fr(b*4)/30,2))
    print(TOTAL,TOTAL/30)
