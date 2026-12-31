import {geoMercator,geoPath,geoInterpolate} from 'd3-geo';
import geo from '../assets/geo.json';
import timeline from './timeline.json';
import tall from './tall-paths.json';

const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const io=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;      // in-out
const out=t=>1-Math.pow(1-t,4);                       // settle
const prog=(t,a,d,e=out)=>e(clamp((t-a)/d));
const V=innerHeight>innerWidth,VW=V?1080:1920,VH=V?1920:1080; // V: the vertical film, laid out in tall.css
const PX=V?540:1330,PY=V?560:540;                     // the light always sits here
if(V){document.body.classList.add('tall');
  const set=(q,h)=>$(q).innerHTML=h;set('#open .yr','20<br>26');set('#ask h3','So what<br>does?'.replace(' ','<br>'));set('#answer h3','Jesus<br>does.');
  set('#faith h3','The Faithful<br>God');set('#dec h3','Fresh Focus<br>on Jesus Our<br>Redeemer');
  $$('.scene>svg').forEach(s=>s.setAttribute('viewBox','790 -20 1080 1920')); // same drawings, centred on the light
  $('#easter svg>path').setAttribute('d','M600 1900V1080C830 760 1080 410 1340 410S1800 640 2060 1080V1900Z');}

const SEA='#0B2239',LAND='#17395A',HOME='#24557F',LIGHT='#FFC531';

/* ---------- order and timing live in timeline.json; every fact is sourced in SOURCES.md ---------- */
const places={
 uyo:    {city:'Uyo',           ll:[7.93,5.04], k:8200, date:'28 January to 1 February', theme:'Fresh Anointing for a New Beginning'},
 ph:     {city:'Port Harcourt', ll:[7.03,4.86], k:9000, date:'25 February to 1 March',   theme:'Turning Point'},
 bori:   {city:'Bori',          ll:[7.37,4.67], k:11000,date:'3 to 5 March',             theme:'Jesus the Life Changer'},
 ahoada: {city:'Ahoada',        ll:[6.65,5.08], k:9800, date:'6 to 8 March',             theme:'The All-Sufficient Jesus'},
 thai:   {city:'Maha Sarakham', ll:[103.30,16.18],k:2300,far:1,date:'13 to 15 March, Thailand', theme:'Nights of Wonders'},
 ondo:   {city:'Ondo City',     ll:[4.84,7.10], k:7600, far:1,date:'25 to 29 March',     theme:'Total Dominion through Christ'},
 abuja:  {city:'Abuja',         ll:[7.49,9.06], k:6400, date:'24 to 29 June',            theme:'Christ’s Wonder-Working Power'},
 gboko:  {city:'Gboko',         ll:[9.00,7.32], k:8200, date:'30 June to 2 July',        theme:'Breaking the Yoke through Christ'},
 otukpo: {city:'Otukpo',        ll:[8.13,7.19], k:9000, date:'3 to 6 July',              theme:'Glorious Freedom through Christ'},
 ota:    {city:'Ota',           ll:[3.23,6.69], k:8200, date:'26 to 30 August',          theme:'Total Transformation through Christ', note:'Bishop David Oyedepo ministered as a guest, alongside free medical outreach for residents.'},
 lahore: {city:'Lahore',        ll:[74.34,31.55],k:2300,far:1,date:'September',          theme:'The crusade returns to Pakistan', note:'At the Badshahi Mosque, Pastor Kumuyi and Imam Abdul Khabeer Azad spoke of love and peace.'},
 sekou:  {city:'Sékou',         ll:[2.23,6.63], k:7600, far:1,date:'25 to 29 September, Benin Republic', theme:'Divine Visitation from the God of All Possibilities'},
};
const stops=[],scenes=[];let clock=0;
timeline.forEach((e,i)=>{const at=clock,end=clock+=e.d,nx=timeline[i+1],full=!nx||nx.kind!=='stop'&&nx.kind!=='stats';
  if(e.kind==='stop')stops.push({...places[e.id],at,end,stay:full});
  else if(e.kind==='stats')stops.wide=at;
  else scenes.push({...e,id:e.kind==='clip'?'clip-'+e.id:e.kind,src:e.id,a:at,b:end,next:full?1:0});});
const TOTAL=clock,FLY=1.5;         // a flight begins this long before its stop, unless the map is hidden
const wide={ll:[54,17],k:V?500:490};
const covered=t=>scenes.some(s=>t>=s.a+1.2&&(s.next?t<=s.b:t<s.b-1.25));

const cv=$('#map'),ctx=cv.getContext('2d');cv.width=VW;cv.height=VH;
const pj=geoMercator().precision(.3);
const gp=geoPath(pj,ctx);
const legs=stops.map((s,i)=>i?geoInterpolate(stops[i-1].ll,s.ll):null);

function camera(t){
  if(t>=stops.wide-6.5){ // pull back from Sékou until the whole route is in frame
    const last=stops.length-1,p=prog(t,stops.wide-.4,5,io),k0=7900,k=Math.exp(lerp(Math.log(k0),Math.log(wide.k),p)),m=(1/k-1/k0)/(1/wide.k-1/k0),b=stops[last].ll;
    return{ll:[lerp(b[0],wide.ll[0],m),lerp(b[1],wide.ll[1],m)],k,wide:1,p,m,leg:last,lp:1};}
  let i=0;while(i<stops.length-1&&t>=stops[i+1].at-FLY)i++;
  const s=stops[i];
  const drift=1+.012*(t-s.at);
  if(i===0)return{ll:s.ll,k:s.k*.62*Math.pow(1/.62,prog(t,s.at-1.5,4,io))*drift,leg:0,lp:1};
  const a=stops[i-1],far=s.far,dur=far?3.1:2.3;
  const start=s.at-FLY, p=prog(t,start,dur,io);
  const hop=far?1.5:.28;
  const from=a.k*(1+.012*(start-a.at>10?0:start-a.at));
  const k=Math.exp(lerp(Math.log(from),Math.log(s.k),p)-Math.sin(Math.PI*p)*hop)*(p>=1?1+.012*(t-start-dur):1);
  return{ll:legs[i](p),k,leg:i,lp:p};
}

function dot(xy,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(xy[0],xy[1],r,0,7);ctx.fill();}

function drawMap(t){
  const c=camera(t);
  const tx=PX, ty=PY;
  pj.scale(c.k).center(c.ll).translate([tx,ty]).clipExtent([[-40,-40],[VW+40,VH+40]]);
  ctx.fillStyle=SEA;ctx.fillRect(0,0,VW,VH);
  ctx.lineJoin='round';
  const near=c.k>2600;
  ctx.beginPath();geo.far.forEach(f=>{if(f.geometry&&!(near&&geo.near.some(n=>n.properties.n===f.properties.n)))gp(f)});
  ctx.fillStyle=LAND;ctx.fill();ctx.strokeStyle=SEA;ctx.lineWidth=near?2:1;ctx.stroke();
  if(near){ctx.beginPath();geo.near.forEach(f=>gp(f));ctx.fill();ctx.lineWidth=3;ctx.stroke();}
  // countries on the route sit brighter
  const lit=['Nigeria',...(c.wide||c.leg===stops.length-1?['Benin']:[]),...(c.leg>=4?['Thailand']:[]),...(c.leg>=stops.length-2?['Pakistan']:[])];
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
    if(c.wide&&i===stops.length-1)dot(xy,lerp(20,6,c.p),LIGHT);
    else if(!cur){dot(xy,c.wide?lerp(9,6,c.p):9,LIGHT);
      if(!c.wide&&(s.city!=='Bori'||c.leg===3)&&xy[0]>(V?20:860)&&xy[0]<VW-(V?180:120)&&xy[1]<VH-(V?960:0)&&Math.hypot(xy[0]-PX,xy[1]-PY)>95){ctx.globalAlpha=clamp((c.k-4200)/1200);ctx.font="600 26px Archivo";ctx.fillStyle='#BFD3E6';ctx.fillText(s.city,xy[0]+18,xy[1]+(s.city==='Port Harcourt'?32:s.city==='Ahoada'?-6:s.city==='Bori'?22:9));ctx.globalAlpha=1;}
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
  s.size=s.city==='Maha Sarakham'?114:s.city.length>10?142:s.city.length>7?172:216; $('h2',d).style.fontSize=s.size+'px';});

const rise=(el,p,q=0,dy=46)=>{el.style.opacity=p*(1-q);el.style.transform=`translateY(${(1-p)*dy-q*30}px)`};

function captions(t){stops.forEach(s=>{
  const inT=s.at+(s===stops[0]?.6:.35), q=prog(t,s.end-1.35,.45,io), vis=t>inT-.1&&t<s.end+.1;
  s.el.style.display=vis?'':'none'; if(!vis)return;
  const Q=s.stay?0:q; // a colour scene covers the caption at these times
  const h=$('h2',s.el),p=prog(t,inT+.1,1.1);
  h.style.fontVariationSettings=`"wdth" ${lerp(62,100,p)}, "wght" 800`; rise(h,clamp(p*1.6),Q,30);
  rise($('.date',s.el),prog(t,inT,.7),Q); rise($('.theme',s.el),prog(t,inT+.45,.8),Q);
  const n=$('.note',s.el); if(n)rise(n,prog(t,inT+1.7,.8),Q);
});}

/* ---------- colour scenes: the light opens, then gathers back to a point ---------- */
const R=1500;
function wipes(t){scenes.forEach((s,i)=>{
  const el=$('#'+s.id); const inn=s.cut?1:prog(t,s.a,1.15,io), ex=s.next?0:prog(t,s.b-1.25,1.25,io);
  const vis=t>=s.a&&(s.next?t<s.b+1.2:t<s.b); el.style.display=vis?'':'none'; if(!vis)return;
  const r=Math.max(20,R*inn*(1-ex)); el.style.zIndex=10+i;
  if(s.cut&&s.next){el.style.clipPath='none';if(t>=s.b){el.style.display='none';return}acts[s.kind](t-s.a,el,s);return}
  el.style.setProperty('--lit',s.next?0:clamp((420-r)/360)*(ex>0?1:0)); // the scene becomes light again as it closes
  el.style.clipPath=`circle(${r}px at ${PX}px ${PY}px)`;
  acts[s.kind](t-s.a,el,s);
});}

const words=(el,t,start,step=.09)=>$$('.w',el).forEach((w,i)=>{const p=prog(t,start+i*step,.9);w.style.opacity=clamp(p*1.8);w.style.transform=`translateY(${(1-p)*70}px)`;});
$$('[data-w]').forEach(e=>{e.innerHTML=e.innerHTML.split('<br>').map(l=>l.trim().split(' ').map(w=>`<span class="w">${w}</span>`).join(' ')).join('<br>');});

const RAYS=$('#rays');for(let i=0;i<36;i++){const l=document.createElementNS('http://www.w3.org/2000/svg','path');const a=i*10*Math.PI/180,b=.045;l.setAttribute('d',`M0 0L${2400*Math.cos(a-b)} ${2400*Math.sin(a-b)}L${2400*Math.cos(a+b)} ${2400*Math.sin(a+b)}Z`);RAYS.append(l);}

// youth: one flame lights the next
const yg=$('#flames'),FL='M0 -34C6 -20 22 -12 22 8C22 22 12 32 0 32C-12 32 -22 22 -22 8C-22 -2 -14 -6 -11 -16C-7 -12 -5 -8 -4 -4C0 -12 2 -22 0 -34Z';
const flames=[];for(let y=0;y<11;y++)for(let x=0;x<9;x++){if(V&&y>9)continue;const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',FL);const X=(V?930:1056)+x*100,Y=42+y*100;yg.append(p);flames.push({p,X,Y,d:Math.hypot(X-(V?1330:1356),Y-542),j:Math.sin(x*12.9+y*78.2)*.5+.5});}
const ticks=$('#ticks');for(let i=0;i<52;i++){const d=document.createElement('i');ticks.append(d);}
const turnPath=$('#uturn'),TL=turnPath.getTotalLength();turnPath.style.strokeDasharray=TL;

// twelve months close into a crown
const crown=[...Array(12)].map(()=>{const c=document.createElementNS('http://www.w3.org/2000/svg','circle');$('#crown').append(c);return c;});
/* ---------- footage: frames are read from work/<folder>/0001.jpg at 25 fps (see README) ---------- */
const jobs=[],FPS=25;
const frame=async(dir,n)=>{const r=await fetch(`../work/${dir}/${String(n).padStart(4,'0')}.jpg`);if(!r.ok)throw Error(`missing ${dir} ${n}`);return createImageBitmap(await r.blob());};
const PANEL={uyo:SEA,ph:'#D6321A',bori:'#7A0F2B',ahoada:'#0A7F70',thai:'#1F5EFF',ondo:SEA,easter:'#B4430F',faithful:'#1F5EFF',abuja:SEA,gboko:'#D6321A',otukpo:'#0A7F70',ota:'#1F5EFF',sekou:'#B4430F',december:'#7A0F2B'};
const FACE=[1008,870,745,1060,720]; // where to look in each tape flash
scenes.filter(s=>['clip','vcr','tape'].includes(s.kind)).forEach(s=>{const e=document.createElement('section');e.className='scene film '+(s.kind==='clip'?'words':'pic');e.id=s.id;
  e.innerHTML=`<canvas width="${VW}" height="${V&&s.kind==='clip'?1130:VH}"></canvas>`+(s.kind==='clip'?`<div class="sub"><p class="msg">${s.title}</p><p class="say"></p></div>`:s.kind==='tape'?'<p class="osd play">▶ PLAY</p><p class="osd day"></p><p class="osd sp">SP</p>':'');
  document.body.insertBefore(e,$('#open'));s.g=$('canvas',e).getContext('2d');
  if(V&&s.kind==='clip'){e.style.background=PANEL[s.src];s.g.imageSmoothingQuality='high';}
  if(s.w)Object.assign($('.sub',e).style,{width:s.w+'px',minHeight:s.h+'px'});if(s.h)$('.say',e).style.fontSize=(s.h>350?84:70)+'px';});
scenes.forEach((s,i)=>$('#'+s.id).style.zIndex=i+1);
const TW=V?360:640,TH=V?640:360,tiny=new OffscreenCanvas(TW,TH),tg=tiny.getContext('2d',{willReadFrequently:true});
const rnd=n=>{const x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x)};
function vhs(g,bmp,t,rough,zoom=1.32,face=0){ // soft picture, colour bleed, head-switching noise and a rolling tracking band
  if(bmp&&V){const q=bmp.width/1920;tg.drawImage(bmp,(face-247)*q,20*q,495*q,880*q,0,0,TW,TH);}else if(bmp){const w=640*zoom,h=360*zoom;tg.drawImage(bmp,(640-w)/2,(360-h)/2,w,h);}else{tg.fillStyle='#1420c8';tg.fillRect(0,0,TW,TH);}
  const im=tg.getImageData(0,0,TW,TH),d=im.data,o=new Uint8ClampedArray(d),f=Math.round(t*FPS),band=(f*9)%(TH+160)-60;
  for(let y=0;y<TH;y++){const inb=Math.abs(y-band)<16,foot=y>TH-11,sh=Math.round(Math.sin(y*.05+f*.7)*.8+(rnd(y*3+f)-.5)*(rough*26+(inb?14:0)+(foot?34:1)));
    for(let x=0;x<TW;x++){const i=(y*TW+x)*4,c=k=>(y*TW+Math.min(TW-1,Math.max(0,x+sh+k)))*4;
      const n=(rnd(x*1.7+y*911+f*37)-.5)*(18+rough*150+(inb?60:0)),line=y%2?.93:1.03,sn=(inb||foot||rough>.5)&&rnd((x>>3)+y*57+f*13)>.965-rough*.15?150:0;
      d[i]=(o[c(-3)]*1.06+n+sn+6)*line;d[i+1]=(o[c(0)+1]+n+sn+4)*line;d[i+2]=(o[c(4)+2]*1.02+n+sn+12)*line;}}
  tg.putImageData(im,0,0);g.imageSmoothingEnabled=true;g.drawImage(tiny,0,0,VW,VH);}
const acts={
 ask(){},
 sign(t,el){if(V)$$('.wv',el).forEach((w,i)=>{const p=prog(t,[.9,1.5,3.5][i],[.6,1.4,1.5][i],x=>x);w.style.cssText=`display:inline-block;padding:0 20px;clip-path:inset(-30% ${100-p*104}% -30% -4%)`;});
   $$('.wr',el).forEach((w,i)=>{const p=prog(t,[1.3,3.5][i],[1.7,1.5][i],x=>x);w.style.clipPath=`inset(-30% ${100-p*104}% -30% -4%)`;});},
 answer(t,el){rise($('.b',el),prog(t,2.6,.8),0,60);},
 vcr(t,el,s){jobs.push(frame(V?'vcr-tall':'vcr',Math.min(156,1+Math.floor(t*FPS+.01))).then(b=>{const g=s.g,x=clamp((t-(s.d-.5))/.5);
   if(x>0)vhs(g,null,t,.9);g.globalAlpha=1-x;g.drawImage(b,0,0,VW,VH);g.globalAlpha=1;}));},
 tape(t,el,s){let u=t,i=0;while(i<s.shots.length-1&&u>=s.shots[i].d-.001){u-=s.shots[i].d;i++;}const q=s.shots[i];u=Math.max(0,u);
   const rough=Math.max(0,1-u/.16)*.75+(t<.35?.9:0);$('.day',el).textContent=q.day;
   jobs.push(frame('tape'+(i+1),1+Math.floor(u*FPS+.01)).then(b=>vhs(s.g,b,t,Math.min(1,rough),1.32,FACE[i])));},
 clip(t,el,s){if(V){const T=tall[s.src],k=Math.min(Math.round(s.d*FPS),1+Math.floor(t*FPS+.01)),q=T.shots.filter(q=>q[0]<=k).pop(),w=q[2]*1080/1130;
     jobs.push(frame(s.src,k).then(b=>s.g.drawImage(b,T.x[k-1],q[1],w,q[2],0,0,1080,1130)));
     const say=$('.say',el),l=s.lines.filter(l=>t>=l[0]-.3).pop(),h=l?l[1]:'';
     if(say.dataset.h!==h){say.dataset.h=h;say.innerHTML=h.split(' ').map(w=>`<span class="w">${w}</span>`).join(' ');}
     if(l)$$('.w',say).forEach((w,i)=>rise(w,prog(t,l[0]-.3+i*.05,.5),0,46));return;}
   jobs.push(frame(s.src,Math.min(Math.round(s.d*FPS),1+Math.floor(t*FPS+.01))).then(b=>{const z=1+.035*t/s.d;s.g.drawImage(b,960-960*z,400-400*z,1920*z,1080*z);}));
   const sub=$('.sub',el),say=$('.say',el);let i=-1;s.lines.forEach((l,j)=>{if(t>=l[0])i=j;});
   const ex=prog(t,s.d-1.5,.3,io);rise(sub,prog(t,.9,.6),ex,30);const h=i<0?'':s.lines[i][1];if(say.innerHTML!==h)say.innerHTML=h;
   say.style.display=h?'':'none';},
 open(t,el){const T=t; // digits are already on screen in the first frame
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
   $$('.day',el).forEach((d,i)=>{const p=prog(t,2.6+i*.5,.9);d.style.opacity=clamp(p*1.4);d.style.transform=`translateY(${(1-p)*60}px)`;});
   const x=prog(t,s_dec.d-1.4,.45,io);$('.inner',el).style.opacity=1-x;},
 close(t,el){crown.forEach((c,i)=>{const p=prog(t,.9+i*.2,.9);c.setAttribute('r',26*p);const a=(i*30-90)*Math.PI/180,q=lerp(330,250,p);c.setAttribute('cx',(V?1330:1540)+q*Math.cos(a));c.setAttribute('cy',540+q*Math.sin(a));});
   words($('h3',el),t,.9,.13);rise($('.theme',el),prog(t,2.6,.8));rise($('.sig',el),prog(t,4.0,1));},
};

const s_dec=timeline.find(e=>e.kind==='dec');
const stats=$('#stats'),W=stops.wide;
window.DURATION=TOTAL;
window.seek=async t=>{
  const vis=t>10&&!covered(t);
  if(vis){cv.style.display='';drawMap(t);}else cv.style.display='none';
  $('#scrim').style.display=vis?'':'none';
  captions(t);
  const sv=t>W-1.5&&t<W+8.9;stats.style.display=sv?'':'none';
  if(sv){rise($('.n',stats),prog(t,W+.5,.9));$('.n',stats).textContent=Math.round(lerp(1,83,prog(t,W+.5,4,io)));rise($('.a',stats),prog(t,W+.8,.8));rise($('.b',stats),prog(t,W+2.6,.8));}
  wipes(t);
  await Promise.all(jobs.splice(0));
};
document.fonts.load('800 40px Archivo').then(()=>document.fonts.ready).then(()=>{window.seek(0);window.READY=1;
  if(location.hash==='#play'){const s=performance.now();const f=()=>{window.seek(((performance.now()-s)/1000)%TOTAL);requestAnimationFrame(f)};f();}});
