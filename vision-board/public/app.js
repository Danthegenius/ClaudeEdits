{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const AREAS=[{id:'academic',name:'Academic'},{id:'career',name:'Career'},{id:'health',name:'Health'},{id:'finance',name:'Finance'},{id:'growth',name:'Personal development',key:'Personal'}];
const MONTHS=['No date yet','January','February','March','April','May','June','July','August','September','October','November','December'];


let goals=[],weeks={},days={},jamb={},plan=null,conf={},db=null,assets=null,loaded=false,note='Opening…',editing=null,trash=null,tt=0,BANK=null,bankErr=false;
const steps=g=>Array.isArray(g.steps)?g.steps:[],of=a=>goals.filter(g=>g.area===a).sort((x,y)=>(x.order||0)-(y.order||0));
const write=fn=>fn();
/* redraw a block only when it changed, and keep the keyboard focus where it was */
const last={};
function paint(id,h){if(last[id]===h)return;last[id]=h;const box=$(id),f=box.contains(document.activeElement)&&document.activeElement.id;box.innerHTML=h;if(f)$(f)?.focus({preventScroll:true})}

/* dates are local calendar days, written YYYY-MM-DD */
const pad=n=>String(n).padStart(2,'0'),key=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,date=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>key(new Date()),add=(k,n)=>{const d=date(k);d.setDate(d.getDate()+n);return key(d)},gap=(a,b)=>Math.round((date(b)-date(a))/864e5);
const monday=k=>add(k,-((date(k).getDay()+6)%7)),fmt=(k,o)=>date(k).toLocaleDateString('en-GB',o),nice=k=>fmt(k,{day:'numeric',month:'long'});
const fail=er=>toast(why(er));

/* ---------- goals ---------- */
$('f-area').innerHTML=AREAS.map(a=>`<option value="${a.id}">${a.name}</option>`).join('');
$('f-by').innerHTML=MONTHS.map((m,i)=>`<option value="${i}">${m}</option>`).join('');
$('areas').innerHTML=AREAS.map(a=>`<section class="row" id="${a.id}"><header><h2>${a.name}</h2><button data-add="${a.id}" aria-label="Add a goal to ${a.name}">Add goal</button></header><div class="grid" id="g-${a.id}"></div></section>`).join('');

/* five strips of thread; each finished step is a solid band, packed from the top as cloth grows on a loom */
function weave(){
 const H=400;let s='';
 AREAS.forEach((a,i)=>{
  const st=of(a.id).flatMap(steps),h=st.length?(H-40)/st.length:0,d=st.filter(x=>x.d).length;
  s+=`<g transform="translate(${i*100})">`;
  for(let w=0;w<=72;w+=8)s+=`<path d="M${w+.5} 0V${H-(w*5%23)}" stroke="var(--ink)" stroke-opacity=".45" vector-effect="non-scaling-stroke"/>`;
  for(let n=0;n<d;n++)s+=`<rect y="${n*h}" width="73" height="${Math.max(h-3,2)}" fill="var(--ink)"/>`;
  s+='</g>'});
 return`<svg class="weave" viewBox="0 0 500 ${H}" preserveAspectRatio="none" role="img" aria-label="Five strips of weaving, one for each area">${s}</svg><div class="keys">${AREAS.map(a=>{const t=of(a.id).flatMap(steps);return`<a href="#${a.id}">${a.key||a.name}<span>${t.filter(x=>x.d).length} of ${t.length}</span></a>`}).join('')}</div>`}
const sig={};
function tile(g){return`<article data-id="${esc(g.id)}">${g.photo?`<div class="pic"><img src="/api/photos/${esc(encodeURIComponent(g.photo))}" alt=""></div>`:''}
<h3>${esc(g.title)}</h3>${g.why?`<p class="why">${esc(g.why)}</p>`:''}
<ul class="steps">${steps(g).map((x,i)=>`<li><label><input type="checkbox" id="s-${esc(g.id)}-${i}" data-i="${i}" ${x.d?'checked':''}><span>${esc(x.t)}</span></label></li>`).join('')}</ul>
<div class="foot"><span class="by">${g.by>0&&g.by<13?'By '+MONTHS[g.by]:'No date yet'}${g.suggested?' (suggested)':''}</span><button data-edit="${esc(g.id)}" aria-label="Edit ${esc(g.title)}">Edit</button></div></article>`}
function showGoals(){
 paint('gweave',weave());
 for(const a of AREAS){const l=of(a.id),box=$('g-'+a.id),h=l.length?l.map(tile).join(''):`<p class="note">${esc(loaded?'Nothing here yet.':note)}</p>`;
  if(sig[a.id]===h)continue;sig[a.id]=h;const f=box.contains(document.activeElement)&&document.activeElement.id;box.innerHTML=h;if(f)$(f)?.focus({preventScroll:true})}}

const why=e=>e?.code==='quota_exceeded'?'Your board is full. Delete a few things and try again.':"That didn't save. Check your connection and try again.";
function toast(m,undo){clearTimeout(tt);if(trash&&!undo)empty();$('tmsg').textContent=m;$('undo').hidden=!undo;$('toast').hidden=false;tt=setTimeout(()=>{$('toast').hidden=true;empty()},8000)}
function empty(){if(trash?.photo&&assets)assets.delete(trash.photo).catch(()=>{});trash=null}
const body=g=>{const{id,...b}=g;return JSON.parse(JSON.stringify(b))};

$('areas').addEventListener('change',e=>{
 const c=e.target.closest('[data-i]');if(!c)return;const g=goals.find(x=>x.id===c.closest('article').dataset.id);if(!g)return;
 const now=steps(g).map((x,i)=>i==c.dataset.i?{t:x.t,d:c.checked}:x);write(()=>db.doc('goals/'+g.id).update({steps:now})).catch(er=>toast(why(er)))});
document.addEventListener('click',e=>{const t=e.target.closest('[data-add],[data-edit]');if(t)open(t.dataset.edit?goals.find(g=>g.id===t.dataset.edit):null,t.dataset.add)});
$('add').onclick=()=>open(null,'academic');

function open(g,area){
 if(!loaded){toast(note);return}
 editing=g?.id||null;$('dh').textContent=g?'Edit goal':'Add a goal';
 $('f-title').value=g?.title||'';$('f-why').value=g?.why||'';$('f-area').value=g?.area||area||'academic';$('f-by').value=g?.by||0;
 $('f-steps').value=g?steps(g).map(x=>x.t).join('\n'):'';$('f-photo').value='';$('f-rm').checked=false;
 $('phl').hidden=!assets;$('rmw').hidden=!(g?.photo&&assets);$('del').hidden=!g;$('err').hidden=true;$('dlg').showModal()}
$('cancel').onclick=()=>$('dlg').close();
async function shrink(file){
 const u=URL.createObjectURL(file);
 try{const im=new Image();im.src=u;await im.decode();const k=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
  return await new Promise((r,j)=>c.toBlob(b=>b?r(b):j(Error()),'image/jpeg',.8))}
 catch{throw{say:"This browser can't read that photo. Try a JPEG or PNG."}}finally{URL.revokeObjectURL(u)}}
let busy=false;
$('f').onsubmit=async e=>{
 e.preventDefault();if(busy)return;const title=$('f-title').value.trim();if(!title){$('f-title').focus();return}
 busy=true;$('save').textContent='Saving…';$('err').hidden=true;
 try{
  const old=goals.find(g=>g.id===editing),had=[...(old?steps(old):[])],area=$('f-area').value;
  const st=$('f-steps').value.split('\n').map(t=>t.trim()).filter(Boolean).slice(0,30).map(t=>{const i=had.findIndex(x=>x.t===t);return{t,d:i<0?false:!!had.splice(i,1)[0].d}});
  let photo=old?.photo||'';const file=$('f-photo').files[0];
  if($('f-rm').checked)photo='';
  if(file&&assets){const b=await shrink(file);photo=(await assets.upload(b)).id}
  const g={...(old?body(old):{}),title,why:$('f-why').value.trim(),area,by:+$('f-by').value,steps:st,photo,suggested:false,
   order:old&&old.area===area?old.order||0:Math.max(0,...of(area).map(x=>x.order||0))+1};
  const ref=editing?db.doc('goals/'+editing):db.collection('goals').doc();
  await write(()=>ref.set(g));
  if(old?.photo&&old.photo!==photo&&assets)assets.delete(old.photo).catch(()=>{});
  $('dlg').close()
 }catch(er){$('err').textContent=er?.say||(er?.code==='unsupported_type'&&er.message)||why(er);$('err').hidden=false}
 busy=false;$('save').textContent='Save goal'};
$('del').onclick=async()=>{const g=goals.find(x=>x.id===editing);if(!g)return;const c={...g};
 try{await write(()=>db.doc('goals/'+c.id).delete());$('dlg').close();empty();trash=c;toast('Goal deleted.',true)}catch(er){$('err').textContent=why(er);$('err').hidden=false}};
$('undo').onclick=()=>{const g=trash;trash=null;$('toast').hidden=true;if(g)write(()=>db.doc('goals/'+g.id).set(body(g))).catch(er=>toast(why(er)))};


/* ---------- daily list ---------- */
const habits=()=>conf.habits?.items||[],jambDone=k=>{const j=jamb[k];return!!j&&(!!j.note||!!j.q?.length&&j.q.every(x=>x.a!=null))};
const did=(h,k)=>!!days[k]?.done?.[h.id]||h.id==='jamb'&&jambDone(k);
function mark(id,k,on){const done={...days[k]?.done};on?done[id]=true:delete done[id];db.doc('days/'+k).set({...days[k],done}).catch(fail)}
/* today counts once it is ticked; one missed day is forgiven, two in a row end the streak */
function streak(h){let n=0,miss=0,k=today();if(!did(h,k))k=add(k,-1);for(let i=0;i<800;i++,k=add(k,-1)){if(did(h,k)){n++;miss=0}else if(++miss>1)break}return n}
const list=p=>habits().map(h=>{const on=did(h,today()),auto=h.id==='jamb'&&jambDone(today());return`<li><label><input type="checkbox" id="${p}-${esc(h.id)}" data-habit="${esc(h.id)}" ${on?'checked':''} ${auto?'disabled':''}><span>${esc(h.name)}</span></label></li>`}).join('')||'<li class="soft">Your daily list is empty.</li>';
function showToday(){
 paint('tlist',list('t'));const ks=[...Array(7)].map((_,i)=>add(today(),i-6));
 paint('week7',`<div class="habit"><span></span><div class="days">${ks.map(k=>`<span>${fmt(k,{weekday:'short'})}</span>`).join('')}</div></div>`+habits().map(h=>{const s=streak(h);return`<div class="habit"><div>${esc(h.name)}<p class="by">${s?`${s} day${s>1?'s':''} in this streak`:'No streak yet'}</p></div><div class="days">${ks.map(k=>{const on=did(h,k);return`<button id="g-${esc(h.id)}-${k}" class="${on?'on':''}" data-day="${k}" data-h="${esc(h.id)}" aria-pressed="${on}" aria-label="${esc(h.name)}, ${nice(k)}" ${h.id==='jamb'&&jambDone(k)?'disabled':''}><i></i></button>`}).join('')}</div></div>`}).join(''))}
document.addEventListener('change',e=>{const h=e.target.dataset?.habit;if(h)mark(h,today(),e.target.checked)});
$('week7').onclick=e=>{const b=e.target.closest('[data-day]');if(b)mark(b.dataset.h,b.dataset.day,b.getAttribute('aria-pressed')!=='true')};
$('edith').onclick=()=>{$('h-list').value=habits().map(h=>h.name).join('\n');$('herr').textContent='';$('hdlg').showModal()};
$('hcancel').onclick=()=>$('hdlg').close();
$('hf').onsubmit=async e=>{e.preventDefault();const had=habits(),names=[...new Set($('h-list').value.split('\n').map(t=>t.trim()).filter(Boolean))].slice(0,20);
 /* same wording keeps its history; a JAMB line stays linked to practice even if reworded */
 const items=names.map(name=>({id:had.find(h=>h.name===name)?.id||(/jamb/i.test(name)&&!names.some(n=>had.find(h=>h.id==='jamb')?.name===n)?'jamb':'h'+crypto.randomUUID().slice(0,8)),name})),seen=new Set();
 for(const x of items){if(seen.has(x.id))x.id='h'+crypto.randomUUID().slice(0,8);seen.add(x.id)}
 try{await db.doc('settings/habits').set({items});$('hdlg').close()}catch(er){$('herr').textContent=why(er)}};

/* ---------- study plan ---------- */
const RHYTHM=['Learn the unit','Learn the unit','Learn the unit','Write model answers','One answer, closed book and timed','Recall every earlier unit','Rest and weekly review'];
const plans=()=>plan?.weeks||[],nowWeek=()=>plans().findIndex(w=>w.start<=today()&&today()<=add(w.start,6));
function until(c){const k=conf.dates?.[c];if(k){const n=gap(today(),k);return n>1?`${n} days`:n===1?'Tomorrow':n===0?'Today':'Written'}const n=gap(today(),'2027-03-01');return n>0?`About ${Math.round(n/7)||1} week${Math.round(n/7)>1?'s':''}`:'Set the date'}
const go=c=>/day|week/.test(until(c))&&!/Today/.test(until(c))?' to go':'';
const topic=(w,i,c,p)=>`<ul class="steps"><li><label><input type="checkbox" id="${p}-${i}-${c}" data-topic="${i}-${c}" ${plan.done?.[i+'-'+c]?'checked':''}><span>${esc(w[c])}</span></label></li></ul>`;
function showStudy(){
 const n=nowWeek(),d=(date(today()).getDay()+6)%7;$('sday').textContent=n<0?'':`${fmt(today(),{weekday:'long'})}: ${RHYTHM[d].toLowerCase()}`;
 $('cb').textContent=until('bch');$('cm').textContent=until('mob');for(const c of['bch','mob'])if(document.activeElement!==$('d-'+c))$('d-'+c).value=conf.dates?.[c]||'';
 paint('weeks',plans().map((w,i)=>`<div class="wk ${i===n?'now':''}"><div><h3>Week ${i+1}${i===n?', this week':''}</h3><p class="by">${nice(w.start)} to ${nice(add(w.start,6))}</p></div><div><p class="by">BCH 401</p>${topic(w,i,'bch','w')}</div><div><p class="by">MOB 401</p>${topic(w,i,'mob','w')}</div></div>`).join('')||'<p class="soft">No study plan saved.</p>')}
document.addEventListener('change',e=>{const t=e.target.dataset?.topic;if(!t||!plan)return;const done={...plan.done};e.target.checked?done[t]=true:delete done[t];db.doc('plan/main').update({done}).catch(fail)});
for(const c of['bch','mob'])$('d-'+c).onchange=e=>{const v={...conf.dates};e.target.value?v[c]=e.target.value:delete v[c];db.doc('settings/dates').set(v).catch(fail)};

/* ---------- JAMB ---------- */
const SUB={e:'English',b:'Biology',p:'Physics',c:'Chemistry'},mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
let at=null;
const right=x=>BANK[x.s][x.i]?.[3]===x.a;
function history(){const h={};for(const k of Object.keys(jamb).sort())for(const x of jamb[k].q||[])if(x.a!=null&&BANK[x.s]?.[x.i])h[x.s+x.i]={ok:right(x),k};return h}
/* up to a third are ones last answered wrong, then unseen ones, then the longest unseen */
function pickSet(per){const h=history(),out=[];for(const s in SUB){const n=per/4,all=BANK[s].map((_,i)=>i),w=mix(all.filter(i=>h[s+i]&&!h[s+i].ok)).slice(0,Math.ceil(n/3)),fresh=mix(all.filter(i=>!h[s+i])),old=all.filter(i=>h[s+i]&&!w.includes(i)).sort((a,b)=>h[s+a].k<h[s+b].k?-1:1);
 const ch=[...w,...fresh,...old].slice(0,n);ch.sort((a,b)=>BANK[s][a][0]<BANK[s][b][0]?-1:1);for(const i of ch)out.push({s,i,p:mix(BANK[s][i][2].map((_,k)=>k)),a:null})}return out}
function showJamb(){
 const k=today(),j=jamb[k],q=j?.q;$('jday').textContent=fmt(k,{weekday:'long',day:'numeric',month:'long'});if(document.activeElement!==$('jper'))$('jper').value=conf.jamb?.per||12;
 if(document.activeElement!==$('jnote')&&!$('jnote').dataset.dirty)$('jnote').value=j?.note||'';
 if(!BANK){paint('quiz',`<p class="soft">${bankErr?"The questions didn't load. Reload the page to try again.":'Loading questions…'}</p>`);return}
 let h;
 if(!q?.length)h=`<div class="box"><p class="q">${conf.jamb?.per||12} questions: English, Biology, Physics and Chemistry. Ones you missed before come back.</p><button class="main" id="jstart">Start today's set</button></div>`;
 else{if(at==null||at>q.length)at=q.findIndex(x=>x.a==null);if(at<0)at=q.length;
  if(at>=q.length){const ok=q.filter(right).length;h=`<div class="box"><p class="big">${ok} of ${q.length}</p><p class="soft">Done for today.</p></div>`+q.map((x,n)=>{const d=BANK[x.s][x.i];return right(x)?'':`<div class="box"><p class="by">${SUB[x.s]}, ${esc(d[0])}</p><p>${esc(d[1])}</p><p><strong>${esc(d[2][d[3]])}</strong></p><p class="soft">${esc(d[4])}</p></div>`}).join('')}
  else{const x=q[at],d=BANK[x.s][x.i],psg=PASS[d[0]],done=x.a!=null;
   h=`<div class="box"><p class="by">Question ${at+1} of ${q.length}. ${SUB[x.s]}, ${esc(d[0])}</p>${psg?`<div class="psg" tabindex="0">${esc(psg)}</div>`:''}<p class="q">${esc(d[1])}</p><div class="opts">${x.p.map((o,n)=>`<button id="o${n}" data-o="${o}" ${done?'disabled':''} class="${done?o===d[3]?'right':o===x.a?'wrong':'':''}">${esc(d[2][o])}</button>`).join('')}</div>${done?`<p><strong>${right(x)?'Correct.':'Not this time.'}</strong> ${esc(d[4])}</p><button class="main" id="jnext">${q.some((y,n)=>n>at)?'Next question':'See result'}</button>`:''}</div>`}}
 paint('quiz',h);
 const by={},tp={};for(const key in jamb)for(const x of jamb[key].q||[]){const d=BANK[x.s]?.[x.i];if(x.a==null||!d)continue;const ok=+right(x);(by[x.s]??=[0,0])[0]+=ok;by[x.s][1]++;const t=SUB[x.s]+', '+d[0];(tp[t]??=[0,0])[0]+=ok;tp[t][1]++}
 const weak=Object.entries(tp).filter(([,v])=>v[1]>1&&v[0]/v[1]<.7).sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).slice(0,3);
 paint('jstats',Object.keys(by).length?Object.keys(SUB).map(s=>{const v=by[s]||[0,0];return`<div style="margin-bottom:12px">${SUB[s]} <span class="soft">${v[0]} of ${v[1]} right</span><div class="bar"><i style="width:${v[1]?v[0]/v[1]*100:0}%"></i></div></div>`}).join('')+(weak.length?`<p>Revise next: ${weak.map(w=>esc(w[0])).join('; ')}</p>`:''):'<p class="soft">Your scores by subject will show here after your first set.</p>')}
const PASS={};
$('quiz').onclick=e=>{const k=today(),j=jamb[k],b=e.target.closest('button');if(!b)return;
 if(b.id==='jstart'){if(j?.q?.length)return;at=0;db.doc('jamb/'+k).set({...j,q:pickSet(conf.jamb?.per||12)}).catch(fail)}
 else if(b.id==='jnext'){const n=j.q.findIndex((x,i)=>i>at&&x.a==null);at=n<0?j.q.length:n;showJamb();$('quiz').scrollIntoView();$('o0')?.focus({preventScroll:true})}
 else if(b.dataset.o!=null&&j.q[at]?.a==null){const c=at;db.doc('jamb/'+k).set({...j,q:j.q.map((x,i)=>i===c?{...x,a:+b.dataset.o}:x)}).catch(fail);$('jnext')?.focus({preventScroll:true})}};
$('jnote').oninput=()=>{$('jnote').dataset.dirty='1';$('jstate').textContent=''};
$('jsave').onclick=()=>{const k=today(),note=$('jnote').value.trim();delete $('jnote').dataset.dirty;db.doc('jamb/'+k).set({...jamb[k],note}).then(()=>$('jstate').textContent=note?'Saved. JAMB is ticked for today.':'Cleared.',er=>$('jstate').textContent=why(er))};
$('jper').onchange=e=>db.doc('settings/jamb').set({...conf.jamb,per:+e.target.value}).catch(fail);

/* ---------- weekly review: one document per week, named by its Monday ---------- */
const TXT=['intention','grace','well','hard','focus'];let wk=monday(today()),dirty=false,wt=0;
function showReview(force){
 const w=weeks[wk]||{};$('wkh').textContent=wk===monday(today())?'This week':'Week of '+nice(wk);$('wkrange').textContent=`${nice(wk)} to ${nice(add(wk,6))}`;$('wnext').disabled=wk>=monday(today());$('wnext').style.visibility=$('wnext').disabled?'hidden':'';
 if(!dirty||force){for(const k of TXT)if(force||document.activeElement!==$(k))$(k).value=w[k]||'';$('r-kept').checked=w.rules==='kept';$('r-broke').checked=w.rules==='broke'}
 $('rulenote').textContent=$('r-broke').checked?conf.rules?.broke||'':''}
function saveWk(){clearTimeout(wt);if(!dirty||!loaded)return;dirty=false;const v={...weeks[wk]};for(const k of TXT)v[k]=$(k).value;v.rules=$('r-kept').checked?'kept':$('r-broke').checked?'broke':'';
 db.doc('weeks/'+wk).set(v).then(()=>{if(!dirty)$('wkstate').textContent='Saved'},er=>{dirty=true;$('wkstate').textContent=why(er)})}
$('review').addEventListener('input',()=>{dirty=true;$('wkstate').textContent='Saving…';clearTimeout(wt);wt=setTimeout(saveWk,900)});
$('review').addEventListener('change',saveWk);
const turn=n=>{saveWk();wk=add(wk,n*7);$('wkstate').textContent='';showReview(true)};$('wprev').onclick=()=>turn(-1);$('wnext').onclick=()=>turn(1);

/* ---------- overview ---------- */
function showOverview(){
 const k=today(),m=monday(k),n=nowWeek(),w=weeks[m]||{},prev=weeks[add(m,-7)]||{},hs=habits(),ok=hs.filter(h=>did(h,k)).length,j=jamb[k],q=j?.q||[],left=q.filter(x=>x.a==null).length;
 $('date').textContent=fmt(k,{weekday:'long',day:'numeric',month:'long',year:'numeric'});$('tdate').textContent=fmt(k,{weekday:'long',day:'numeric',month:'long'});
 const box=(t,id,x,h)=>`<div class="box"><h2>${t}<a href="#${id}">${x}</a></h2>${h}</div>`;
 const first=plans()[0],end=plans().at(-1),late=date(k).getDay()===0||date(k).getDay()===6;
 paint('ov',box('Today','today',`${ok} of ${hs.length} done`,`<ul class="steps">${list('o')}</ul>`)
 +box('Study','study','All weeks',n<0?`<p class="soft">${!first?'No study plan saved.':k<first.start?'Your plan starts '+nice(first.start)+'.':'Your 11 weeks are finished.'}</p>`:`<p class="soft">Week ${n+1} of ${plans().length}. ${RHYTHM[(date(k).getDay()+6)%7]}.</p><div><p class="by">BCH 401, ${until('bch').toLowerCase()}${go('bch')}</p>${topic(plans()[n],n,'bch','v')}</div><div><p class="by">MOB 401, ${until('mob').toLowerCase()}${go('mob')}</p>${topic(plans()[n],n,'mob','v')}</div>`)
 +box('JAMB','jamb','Practice',jambDone(k)?q.length&&!left&&BANK?`<p class="big">${q.filter(right).length} of ${q.length}</p><p class="soft">Done for today.</p>`:`<p>${esc(j.note||'Done for today.')}</p>`:`<p class="soft">${q.length?`${left} question${left>1?'s':''} left today.`:`${conf.jamb?.per||12} questions waiting.`}</p><a class="btn" href="#jamb">${q.length?'Carry on':"Start today's set"}</a>`)
 +box('This week','review',late&&!w.well?'Do the review':'Open review',(w.intention?`<p style="white-space:pre-wrap">${esc(w.intention)}</p>`:`<p class="soft">What are you choosing on purpose this week?</p>`)+(prev.focus?`<p class="soft">Focus set last week: ${esc(prev.focus)}</p>`:''))
 +`<div class="box" style="grid-column:1/-1"><h2>Goals<a href="#goals">All goals</a></h2>${weave()}</div>`)}

/* ---------- tabs ---------- */
const VIEWS={overview:'Overview',today:'Today',study:'Study',jamb:'JAMB',goals:'Goals',review:'Review'};
$('tabs').innerHTML=Object.entries(VIEWS).map(([k,v])=>`<a href="#${k}" id="tab-${k}">${v}</a>`).join('');
function route(){const h=location.hash.slice(1),a=AREAS.some(x=>x.id===h),v=a?'goals':VIEWS[h]?h:'overview';
 for(const k in VIEWS){$(k).hidden=k!==v;k===v?$('tab-'+k).setAttribute('aria-current','page'):$('tab-'+k).removeAttribute('aria-current')}
 const t=$('tab-'+v);t.parentNode.scrollLeft=t.offsetLeft-80;a?$(h).scrollIntoView():scrollTo(0,0);if(v==='jamb')at=null,loaded&&showJamb()}
addEventListener('hashchange',()=>{saveWk();route()});
const all=()=>{if(!loaded)return;showOverview();showToday();showStudy();showJamb();showGoals();showReview()};
let day=today();
document.addEventListener('visibilitychange',()=>{if(document.hidden)return saveWk();if(today()!==day){if(wk===monday(day)&&!dirty)wk=monday(today());day=today();at=null;all()}});
setInterval(()=>{if(today()!==day){day=today();at=null;all()}},60000);

route();
fetch('jamb.json').then(r=>r.ok?r.json():Promise.reject()).then(d=>{BANK=d.BANK;Object.assign(PASS,d.PASSAGES);all()}).catch(()=>{bankErr=true;all()});
(async()=>{
 db=await claude.use('db');assets=await claude.use('assets');
 const got=new Set(),on=(c,f)=>db.collection(c).onSnapshot(s=>{const o={};for(const d of s.docs)o[d.id]=d.data();f(o);got.add(c);if(got.size===6)loaded=true;all()});
 on('goals',o=>goals=Object.entries(o).map(([id,g])=>({...g,id})));on('weeks',o=>weeks=o);on('days',o=>days=o);on('jamb',o=>jamb=o);on('plan',o=>plan=o.main||null);on('settings',o=>conf=o);
})();
}
