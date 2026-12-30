const {chromium}=require('playwright'),fs=require('fs');const F=f=>'data:font/woff2;base64,'+fs.readFileSync(__dirname+'/../node_modules/@fontsource/'+f+'/files/'+f+'-latin-400-normal.woff2').toString('base64');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:2220,height:330}});
const css=`<style>@font-face{font-family:H;src:url(${F('covered-by-your-grace')})}@font-face{font-family:V;src:url(${F('vt323')})}*{margin:0}body{overflow:hidden}</style>`;
const shot=async(n,w,h,html)=>{await p.setViewportSize({width:w,height:h});await p.setContent(css+html);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`${__dirname}/${n}.png`})};
await shot('label',2220,330,`<div style="width:2220px;height:330px;background:#efe3c4;position:relative;font-family:H;color:#17151c;line-height:1">
<div style="position:absolute;left:0;right:0;top:0;height:16px;background:#d9482b"></div><div style="position:absolute;left:0;right:0;top:16px;height:10px;background:#f0a33a"></div>
<div style="position:absolute;left:60px;right:60px;top:196px;height:3px;background:#b9a983"></div><div style="position:absolute;left:60px;right:60px;top:306px;height:3px;background:#b9a983"></div>
<div style="position:absolute;left:0;right:0;text-align:center;top:34px;font-size:178px;letter-spacing:7px;-webkit-text-stroke:5px #17151c;transform:rotate(-.5deg)">My Pastor W.F. Kumuyi</div>
<div style="position:absolute;left:0;right:0;text-align:center;top:204px;font-size:116px;letter-spacing:7px;-webkit-text-stroke:3px #a32217;color:#a32217;transform:rotate(-.3deg)">2026 DLBC messages recap</div></div>`);
const disp=(a,c)=>`<div style="width:1500px;height:260px;background:#020403;font:210px/250px V;color:#7dffc4;display:flex;justify-content:space-between;padding:0 70px;box-sizing:border-box;text-shadow:0 0 18px #2bff9d88"><span>${a}</span><span>${c}</span></div>`;
await shot('d0',1500,260,disp('VCR','--:--'));await shot('d1',1500,260,disp('LOAD','--:--'));await shot('d2',1500,260,disp('▶ PLAY','0:00:26'));
await b.close()})()
