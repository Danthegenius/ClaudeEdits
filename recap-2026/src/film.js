import {geoMercator,geoPath,geoInterpolate} from 'd3-geo';
import geo from '../assets/geo.json';

const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const io=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;      // in-out
const out=t=>1-Math.pow(1-t,4);                       // settle
const prog=(t,a,d,e=out)=>e(clamp((t-a)/d));
const PX=1330,PY=540;                                 // the light always sits here

const SEA='#0B2239',LAND='#17395A',HOME='#24557F',LIGHT='#FFC531';

/* ---------- route: every stop is dated in SOURCES.md ---------- */
const stops=[
 {at:7.5, end:15,  city:'Uyo',           ll:[7.93,5.04], k:8200, date:'28 January to 1 February', theme:'Fresh Anointing for a New Beginning'},
 {at:15,  end:20,  city:'Port Harcourt', ll:[7.03,4.86], k:9000, date:'25 February to 1 March',   theme:'Turning Point'},
 {at:20,  end:25,  city:'Ahoada',        ll:[6.65,5.08], k:9800, date:'March',                    theme:'The All-Sufficient Jesus'},
 {at:25,  end:30,  city:'Ondo City',     ll:[4.84,7.10], k:7600, date:'25 to 29 March',           theme:'Total Dominion through Christ'},
 {at:45,  end:50,  city:'Abuja',         ll:[7.49,9.06], k:6400, date:'24 to 29 June',            theme:'Christ’s Wonder-Working Power'},
 {at:50,  end:55,  city:'Gboko',         ll:[9.00,7.32], k:8200, date:'30 June to 2 July',        theme:'Breaking the Yoke through Christ'},
 {at:55,  end:60,  city:'Otukpo',        ll:[8.13,7.19], k:9000, date:'3 to 6 July',              theme:'Glorious Freedom through Christ'},
 {at:72.5,end:80,  city:'Ota',           ll:[3.23,6.69], k:8200, date:'26 to 30 August',          theme:'Total Transformation through Christ', note:'Bishop David Oyedepo ministered as a guest, alongside free medical outreach for residents.'},
 {at:80,  end:87.5,city:'Lahore',        ll:[74.34,31.55],k:2300,date:'September',                theme:'The crusade returns to Pakistan', note:'At the Badshahi Mosque, Pastor Kumuyi and Imam Abdul Khabeer Azad spoke of love and peace.'},
 {at:87.5,end:92.5,city:'Sékou',         ll:[2.23,6.63], k:7600, date:'25 to 29 September, Benin Republic', theme:'Divine Visitation from the God of All Possibilities'},
];
const FLY=1.5;                     // flight begins this long before `at`, unless the map is hidden
const wide={ll:[41,17],k:640};

const cv=$('#map'),ctx=cv.getContext('2d');
const pj=geoMercator().precision(.3);
const gp=geoPath(pj,ctx);
const legs=stops.map((s,i)=>i?geoInterpolate(stops[i-1].ll,s.ll):null);
const mapVisible=t=>(t>=5.5&&t<31.2)||(t>=43&&t<61.2)||(t>=70.5&&t<93.7)||(t>=110.5&&t<121.5);

function camera(t){
  if(t>=106){ // pull back from Sékou until the whole route is in frame
    const p=prog(t,112.1,5,io),k0=7900,k=Math.exp(lerp(Math.log(k0),Math.log(wide.k),p)),m=(1/k-1/k0)/(1/wide.k-1/k0),b=stops[9].ll;
    return{ll:[lerp(b[0],wide.ll[0],m),lerp(b[1],wide.ll[1],m)],k,wide:1,p,m,leg:9,lp:1};}
  let i=0;while(i<stops.length-1&&t>=stops[i+1].at-FLY)i++;
  const s=stops[i];
  const drift=1+.012*(t-s.at);
  if(i===0)return{ll:s.ll,k:s.k*.62*Math.pow(1/.62,prog(t,6,4,io))*drift,leg:0,lp:1};
  const a=stops[i-1],far=i===8||i===9,dur=far?3.1:2.3;
  const start=s.at-FLY, p=prog(t,start,dur,io);
  const hop=far?1.5:.28;
  const from=a.k*(1+.012*(start-a.at>10?0:start-a.at));
  const k=Math.exp(lerp(Math.log(from),Math.log(s.k),p)-Math.sin(Math.PI*p)*hop)*(p>=1?1+.012*(t-start-dur):1);
  return{ll:legs[i](p),k,leg:i,lp:p};
}

function dot(xy,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(xy[0],xy[1],r,0,7);ctx.fill();}

function drawMap(t){
  const c=camera(t);
  const tx=c.wide?lerp(PX,1385,c.m):PX, ty=PY;
  pj.scale(c.k).center(c.ll).translate([tx,ty]).clipExtent([[-40,-40],[1960,1120]]);
  ctx.fillStyle=SEA;ctx.fillRect(0,0,1920,1080);
  ctx.lineJoin='round';
  const near=c.k>2600;
  ctx.beginPath();geo.far.forEach(f=>{if(f.geometry&&!(near&&geo.near.some(n=>n.properties.n===f.properties.n)))gp(f)});
  ctx.fillStyle=LAND;ctx.fill();ctx.strokeStyle=SEA;ctx.lineWidth=near?2:1;ctx.stroke();
  if(near){ctx.beginPath();geo.near.forEach(f=>gp(f));ctx.fill();ctx.lineWidth=3;ctx.stroke();}
  // countries on the route sit brighter
  const lit=c.wide?['Nigeria','Benin','Pakistan']:c.leg===8?['Nigeria','Pakistan']:c.leg===9?['Nigeria','Benin','Pakistan']:['Nigeria'];
  const src=near?geo.near:geo.far;
  ctx.beginPath();src.forEach(f=>lit.includes(f.properties.n)&&gp(f));ctx.fillStyle=HOME;ctx.fill();ctx.strokeStyle=SEA;ctx.lineWidth=near?3:1;ctx.stroke();
  if(near){
    const a=clamp((c.k-2600)/1800);
    ctx.globalAlpha=a*.55;ctx.beginPath();gp({type:'MultiLineString',coordinates:geo.states});ctx.strokeStyle=LAND;ctx.lineWidth=2;ctx.stroke();
    ctx.globalAlpha=a;ctx.beginPath();gp({type:'MultiLineString',coordinates:geo.rivers});ctx.strokeStyle='#0F2F4D';ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke();
    ctx.globalAlpha=1;
  }
  // travelled line
  ctx.lineCap='round';
  for(let i=1;i<stops.length;i++){
    let p=i<c.leg?1:i===c.leg?c.lp:0; if(p<=0)continue;
    const n=60,pts=[];for(let j=0;j<=n;j++)pts.push(legs[i](p*j/n));
    ctx.beginPath();gp({type:'LineString',coordinates:pts});
    ctx.strokeStyle=LIGHT;ctx.globalAlpha=c.wide||i===c.leg?1:.5;ctx.lineWidth=c.wide?lerp(5,3,c.p):5;ctx.stroke();ctx.globalAlpha=1;
  }
  // places
  stops.forEach((s,i)=>{
    const on=i<c.leg||(i===c.leg&&c.lp>.98); if(!on)return;
    const xy=pj(s.ll);const cur=!c.wide&&i===c.leg;
    if(c.wide&&i===9)dot(xy,lerp(20,6,c.p),LIGHT);
    else if(!cur){dot(xy,c.wide?lerp(9,6,c.p):9,LIGHT);
      if(!c.wide&&xy[0]>860&&xy[0]<1800&&Math.hypot(xy[0]-PX,xy[1]-PY)>95){ctx.globalAlpha=clamp((c.k-4200)/1200);ctx.font="600 26px Archivo";ctx.fillStyle='#BFD3E6';ctx.fillText(s.city,xy[0]+18,xy[1]+(s.city==='Port Harcourt'?32:s.city==='Ahoada'?-6:9));ctx.globalAlpha=1;}
    }
  });
  if(!c.wide){
    const s=stops[c.leg],age=t-(s.at+.6);
    if(c.lp>.9&&age>0)for(let k=0;k<2;k++){const q=((age+k*1.25)%2.5)/2.5;ctx.strokeStyle=LIGHT;ctx.globalAlpha=(1-q)*.8*clamp(age);ctx.lineWidth=4;ctx.beginPath();ctx.arc(PX,PY,20+q*150,0,7);ctx.stroke();ctx.globalAlpha=1;}
    dot([PX,PY],20,LIGHT);
  }
}

/* ---------- stop captions ---------- */
const caps=$('#caps');
stops.forEach(s=>{const d=document.createElement('div');d.className='cap';
  d.innerHTML=`<p class="date">${s.date}</p><h2>${s.city}</h2><p class="theme">${s.theme}</p>${s.note?`<p class="note">${s.note}</p>`:''}`;
  caps.append(d);s.el=d;
  // fit long city names to the text column
  s.size=s.city.length>10?142:s.city.length>7?172:216; $('h2',d).style.fontSize=s.size+'px';});

const rise=(el,p,q=0,dy=46)=>{el.style.opacity=p*(1-q);el.style.transform=`translateY(${(1-p)*dy-q*30}px)`};

function captions(t){stops.forEach(s=>{
  const inT=s.at+(s===stops[0]?.6:.35), q=prog(t,s.end-1.35,.45,io), vis=t>inT-.1&&t<s.end+.1;
  s.el.style.display=vis?'':'none'; if(!vis)return;
  const stay=[30,60,92.5].includes(s.end); const Q=stay?0:q; // a colour scene covers the caption at these times
  const h=$('h2',s.el),p=prog(t,inT+.1,1.1);
  h.style.fontVariationSettings=`"wdth" ${lerp(62,100,p)}, "wght" 800`; rise(h,clamp(p*1.6),Q,30);
  rise($('.date',s.el),prog(t,inT,.7),Q); rise($('.theme',s.el),prog(t,inT+.45,.8),Q);
  const n=$('.note',s.el); if(n)rise(n,prog(t,inT+1.7,.8),Q);
});}

/* ---------- colour scenes: the light opens, then gathers back to a point ---------- */
const scenes=[
 {id:'open',  a:-2,  b:7.5},
 {id:'easter',a:30,  b:37.5, next:1},
 {id:'faith', a:37.5,b:45},
 {id:'turn',  a:60,  b:65, next:1},
 {id:'youth', a:65,  b:72.5},
 {id:'week',  a:92.5,b:100, next:1},
 {id:'dec',   a:100, b:112.5},
 {id:'close', a:120, b:131, next:1},
];
const R=1500;
function wipes(t){scenes.forEach((s,i)=>{
  const el=$('#'+s.id); const inn=prog(t,s.a,1.15,io), ex=s.next?0:prog(t,s.b-1.25,1.25,io);
  const vis=t>=s.a&&(s.next?t<s.b+1.2:t<s.b); el.style.display=vis?'':'none'; if(!vis)return;
  const r=Math.max(20,R*inn*(1-ex)); el.style.zIndex=10+i;
  el.style.setProperty('--lit',s.next?0:clamp((420-r)/360)*(ex>0?1:0)); // the scene becomes light again as it closes
  el.style.clipPath=`circle(${r}px at ${PX}px ${PY}px)`;
  acts[s.id](t-s.a,el,s);
});}

const words=(el,t,start,step=.09)=>$$('.w',el).forEach((w,i)=>{const p=prog(t,start+i*step,.9);w.style.opacity=clamp(p*1.8);w.style.transform=`translateY(${(1-p)*70}px)`;});
$$('[data-w]').forEach(e=>{e.innerHTML=e.innerHTML.split('<br>').map(l=>l.trim().split(' ').map(w=>`<span class="w">${w}</span>`).join(' ')).join('<br>');});

const RAYS=$('#rays');for(let i=0;i<36;i++){const l=document.createElementNS('http://www.w3.org/2000/svg','path');const a=i*10*Math.PI/180,b=.045;l.setAttribute('d',`M0 0L${2400*Math.cos(a-b)} ${2400*Math.sin(a-b)}L${2400*Math.cos(a+b)} ${2400*Math.sin(a+b)}Z`);RAYS.append(l);}

// youth: one flame lights the next
const yg=$('#flames'),FL='M0 -34C6 -20 22 -12 22 8C22 22 12 32 0 32C-12 32 -22 22 -22 8C-22 -2 -14 -6 -11 -16C-7 -12 -5 -8 -4 -4C0 -12 2 -22 0 -34Z';
const flames=[];for(let y=0;y<11;y++)for(let x=0;x<9;x++){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',FL);const X=1056+x*100,Y=42+y*100;yg.append(p);flames.push({p,X,Y,d:Math.hypot(X-1356,Y-542),j:Math.sin(x*12.9+y*78.2)*.5+.5});}
const ticks=$('#ticks');for(let i=0;i<52;i++){const d=document.createElement('i');ticks.append(d);}
const turnPath=$('#uturn'),TL=turnPath.getTotalLength();turnPath.style.strokeDasharray=TL;

// twelve months close into a crown
const crown=[...Array(12)].map(()=>{const c=document.createElementNS('http://www.w3.org/2000/svg','circle');$('#crown').append(c);return c;});
const acts={
 open(t,el){const T=t-2; // digits are already on screen in the first frame
   const p=prog(T,-.6,2.2),ex=prog(T,6.1,.6,io);
   const y=$('.yr',el);y.style.fontVariationSettings=`"wdth" ${lerp(62,125,p)}, "wght" ${lerp(500,860,p)}`;y.style.opacity=1-ex;
   words($('.l1',el),T,.5);$('.l1',el).style.opacity=1-ex;const l=$('.l2',el);rise(l,prog(T,1.5,.9),ex);},
 easter(t,el){const roll=prog(t,1.0,2.6,io);
   $('#stone').setAttribute('transform',`translate(${lerp(1330,1712,roll)} 650) rotate(${roll*130})`);
   RAYS.style.opacity=.55*prog(t,1.7,1.6);RAYS.setAttribute('transform',`translate(1330 650) rotate(${t*2.2})`);
   $('#glow').setAttribute('r',lerp(180,470,prog(t,1.4,2.4)));
   rise($('.date',el),prog(t,.8,.7));words($('h3',el),t,1.0);rise($('.theme',el),prog(t,2.0,.8));},
 faith(t,el){$$('#rings circle').forEach((c,i)=>{const p=prog(t,.9+i*.42,1.1);c.setAttribute('r',Math.max(.1,(90+i*92)*p));c.style.opacity=p;});
   $$('#rings text').forEach((c,i)=>{c.style.opacity=prog(t,1.4+i*.42,.6)*(1-prog(t,6,.5));});
   $$('#rings circle').forEach(c=>c.style.opacity*=1-prog(t,6,.5));
   rise($('.date',el),prog(t,.8,.7));words($('h3',el),t,1.0);rise($('.theme',el),prog(t,1.9,.8));},
 turn(t,el){const p=prog(t,.6,2,io);turnPath.style.strokeDashoffset=TL*(1-p);$('#arrow').style.opacity=prog(t,2.35,.3);
   rise($('.date',el),prog(t,.6,.6));words($('h3',el),t,.8);rise($('.theme',el),prog(t,1.7,.7));},
 youth(t,el){flames.forEach(f=>{const s=prog(t,.9+f.d/260+f.j*.25,.7);const fl=1+.07*Math.sin(t*7+f.j*20)*s;
     f.p.setAttribute('transform',`translate(${f.X} ${f.Y}) scale(${lerp(.28,1,s)*(2-fl)} ${lerp(.28,1.08,s)*fl})`);f.p.style.fill=s>.02?`rgb(${lerp(168,255,s)},${lerp(36,206,s)},${lerp(16,64,s)})`:'#A82410';});
   rise($('.date',el),prog(t,.7,.7));words($('h3',el),t,.9);rise($('.theme',el),prog(t,2.0,.8));},
 week(t,el){rise($('.date',el),prog(t,.7,.7));$$('.row',el).forEach((r,i)=>rise(r,prog(t,1.0+i*.45,.8)));
   const n=prog(t,1.6,4.2,x=>x)*52;$$('#ticks i').forEach((d,i)=>{const p=clamp(n-i);d.style.transform=`scaleY(${lerp(.25,1,out(p))})`;d.style.opacity=lerp(.35,1,p);});
   rise($('.theme',el),prog(t,2.6,.8));},
 dec(t,el){rise($('.date',el),prog(t,.8,.7));words($('h3',el),t,1.0);rise($('.theme',el),prog(t,2.0,.8));
   $$('.day',el).forEach((d,i)=>{const p=prog(t,3.2+i*.6,.9);d.style.opacity=clamp(p*1.4);d.style.transform=`translateY(${(1-p)*60}px)`;});
   const x=prog(t,11.1,.45,io);$('.inner',el).style.opacity=1-x;},
 close(t,el){crown.forEach((c,i)=>{const p=prog(t,.9+i*.2,.9);c.setAttribute('r',26*p);const a=(i*30-90)*Math.PI/180,q=lerp(330,250,p);c.setAttribute('cx',1540+q*Math.cos(a));c.setAttribute('cy',540+q*Math.sin(a));});
   words($('h3',el),t,.9,.13);rise($('.theme',el),prog(t,2.6,.8));rise($('.sig',el),prog(t,4.0,1));},
};

const stats=$('#stats');
window.DURATION=130;
window.seek=t=>{
  if(mapVisible(t)){cv.style.display='';drawMap(t);}else cv.style.display='none';
  $('#scrim').style.display=mapVisible(t)?'':'none';
  captions(t);
  const sv=t>111&&t<121.4;stats.style.display=sv?'':'none';
  if(sv){rise($('.n',stats),prog(t,113,.9));$('.n',stats).textContent=Math.round(lerp(1,83,prog(t,113,4.3,io)));rise($('.a',stats),prog(t,113.3,.8));rise($('.b',stats),prog(t,115.6,.8));}
  wipes(t);
};
document.fonts.load('800 40px Archivo').then(()=>document.fonts.ready).then(()=>{window.seek(0);window.READY=1;
  if(location.hash==='#play'){const s=performance.now();const f=()=>{window.seek(((performance.now()-s)/1000)%130);requestAnimationFrame(f)};f();}});
