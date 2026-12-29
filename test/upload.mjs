import {spawn} from 'child_process';import http from 'http';import fs from 'fs';
const out=process.env.OUT||'/tmp';const [,,label,W,H,mobile,full]=process.argv,dir=import.meta.dirname,w=+W,h=+H;
const srv=http.createServer((q,s)=>{if(q.url==='/config.js'){s.setHeader('content-type','text/javascript');return s.end("window.MM_RELAY='"+(process.env.RELAY||'')+"'")}s.setHeader('content-type','text/html');s.end(fs.readFileSync(dir+'/../index.html'))}).listen(0);await new Promise(r=>srv.on('listening',r));
const prof=`${out}/prof-gh-${label}`,ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=0','--no-first-run','--user-data-dir='+prof,'about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>ch.stderr.on('data',d=>{const m=String(d).match(/ws:\S+/);m&&r(m[0])}));
const port=new URL(url).port,tab=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==='page');
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const pend={};
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id)pend[d.id](d.result||d);else if(d.method==='Runtime.exceptionThrown')console.log(label,'EXC',d.params.exceptionDetails.exception?.description);else if(d.method==='Runtime.consoleAPICalled')console.log(label,'LOG',d.params.args.map(a=>a.value||a.description).join(' '))};
const cmd=(method,params={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)console.log(label,'EVAL',r.exceptionDetails.exception?.description);return r.result?.value};
const wait=ms=>new Promise(r=>setTimeout(r,ms));const shot=async n=>fs.writeFileSync(`${out}/gh-${label}-${n}.png`,Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).data,'base64'));
await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:mobile==='1'?2:1,mobile:mobile==='1'});
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.spoken=[];const syn={getVoices:()=>[],cancel(){clearTimeout(this.t)},resume(){},speak(u){spoken.push(u.text);this.t=setTimeout(()=>u.onend&&u.onend({}),/^(Noted|Underlined|Highlighted|Removed)/.test(u.text)?150:4000)},addEventListener(){}};
 Object.defineProperty(window,'speechSynthesis',{value:syn});window.SpeechSynthesisUtterance=function(t){this.text=t};
 window.webkitSpeechRecognition=window.SpeechRecognition=function(){this.start=()=>{window.R=this;this.res=[];setTimeout(()=>this.onstart(),10)};this.abort=()=>setTimeout(()=>this.onend(),10)};
 window.hear=(t,fin=true,same=false)=>{const r=[{transcript:t,confidence:.9}];r.isFinal=fin;if(same)R.res[R.res.length-1]=r;else R.res.push(r);R.onresult({resultIndex:R.res.length-1,results:R.res})};`});
await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});await cmd('Page.navigate',{url:`http://127.0.0.1:${srv.address().port}/`});
for(let k=0;k<60&&!(await ev('!!window.__mm'));k++)await wait(100);await wait(300);
const S=()=>ev(`JSON.stringify([document.body.className,document.getElementById('msg').textContent,document.getElementById('empty').offsetHeight>0,__mm.D?.S.length||0,document.getElementById('go').disabled])`);
let chooser=null;const om=ws.onmessage;ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.method==='Page.fileChooserOpened')chooser=d.params;om(m)};
await cmd('Page.setInterceptFileChooserDialog',{enabled:true});await cmd('DOM.enable');
for(const f of process.env.FILES.split(',')){chooser=null;const b=JSON.parse(await ev(`(()=>{const r=[...document.querySelectorAll('.file')].filter(e=>e.offsetHeight&&getComputedStyle(e).opacity==='1')[0].getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2])})()`));
for(const type of ['mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,x:b[0],y:b[1],button:'left',clickCount:1});await wait(500);
console.log(label,'chooser opened',!!chooser);if(chooser)await cmd('DOM.setFileInputFiles',{files:[f],backendNodeId:chooser.backendNodeId});await wait(2500);console.log(label,f.split('/').pop(),await S());await shot('up')}
await ev('location.reload()');await wait(3000);console.log(label,'reopened',await S());ws.close();ch.kill();srv.close();process.exit()
