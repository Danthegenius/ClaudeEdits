import sys;sys.argv=['x']
from film import SH
o=[];c=None
for a,b,k,*_ in SH:
    if k=='c':
        n=(b-a)//4+1
        if c:o.append(c);c=None
        o+=[(x,min(b,x+n)) for x in range(a,b,n)]
    elif c is None:c=(a,b)
    elif b-c[0]>150:o.append(c);c=(a,b)
    else:c=(c[0],b)
if c:o.append(c)
assert all(x[1]==y[0] for x,y in zip(o,o[1:])),o
for i,(a,b) in enumerate(o):print(i,a,b)
