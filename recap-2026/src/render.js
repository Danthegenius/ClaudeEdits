// node render.js stills 3,10,...   |   node render.js film out.mp4
const {chromium}=require('playwright'),{spawn,execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
const [,,mode,arg,tmp='/tmp/recap']=process.argv,FPS=25;fs.mkdirSync(tmp,{recursive:true});
const [VW,VH]=(process.env.SIZE||'1920x1080').split('x').map(Number);const http=require('http'),root=path.join(__dirname,'..');
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURI(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.jpg':'image/jpeg'}[path.extname(f)]||'text/plain'});r.end(d)})});
(async()=>{await new Promise(r=>srv.listen(0,r));const url=`http://localhost:${srv.address().port}/src/${process.env.PAGE||'index.html'}`;
const open=async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:VW,height:VH}});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(url);await p.waitForFunction('window.READY');return[b,p]};
if(mode==='stills'){const[b,p]=await open();for(const t of arg.split(',')){await p.evaluate(t=>seek(t),+t);await p.screenshot({path:`${tmp}/s_${String(t).padStart(6,'0')}.png`})}await b.close();srv.close();return}
const FROM=+(process.env.FROM||0)*FPS,N=+(process.env.SECS||265)*FPS,W=+process.env.WORKERS||4,seg=Math.ceil(N/W);
await Promise.all([...Array(W).keys()].map(async w=>{const[b,p]=await open();const f=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r',FPS,'-i','-','-c:v','libx264','-preset','medium','-crf','17','-maxrate','14M','-bufsize','28M','-pix_fmt','yuv420p','-vf','scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,noise=c0s=3:c0f=t','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',`${tmp}/seg${w}.mp4`],{stdio:['pipe','inherit','inherit']});
for(let i=w*seg;i<Math.min(N,(w+1)*seg);i++){await p.evaluate(t=>seek(t),(FROM+i)/FPS);const s=await p.screenshot({type:'jpeg',quality:100});if(!f.stdin.write(s))await new Promise(r=>f.stdin.once('drain',r));if(i%300===0)console.log(i)}
f.stdin.end();await new Promise(r=>f.on('close',r));await b.close()}));
fs.writeFileSync(`${tmp}/l.txt`,[...Array(W).keys()].map(w=>`file '${tmp}/seg${w}.mp4'`).join('\n'));
execFileSync('ffmpeg',['-y','-loglevel','error','-f','concat','-safe','0','-i',`${tmp}/l.txt`,'-c','copy',arg]);srv.close();})();
