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
for(let k=0;k<60&&!(await ev('!!window.__mm'));k++)await wait(100);await wait(300);if(!(await ev('!!__mm.D'))){await shot('empty');console.log(label,'empty page',await ev(`JSON.stringify([document.body.className,document.getElementById('empty').offsetHeight>0,document.getElementById('go').offsetHeight,document.documentElement.scrollWidth-innerWidth])`))}
if(!process.env.REAL)await ev('(async()=>{'+fs.readFileSync(dir+'/sample.js','utf8')+'})()');
for(let k=0;k<60&&!(await ev('!!window.__mm?.D'));k++)await wait(250);await wait(900);
console.log(label,'overflowX',await ev('document.documentElement.scrollWidth-innerWidth'),'sentences',await ev('__mm.D.S.length'));
if(process.env.REAL){const b=fs.readFileSync(process.env.REAL).toString('base64');await ev(`(async()=>{const u=Uint8Array.from(atob('${b}'),c=>c.charCodeAt(0));await __mm.open(u.buffer,'real.pdf')})()`);await wait(1500);console.log(label,'REAL',await ev('JSON.stringify({pages:__mm.D?.pages.length,n:__mm.D?.S.length,msg:document.getElementById("msg").textContent,s:__mm.D?.S.slice(0,14).map(s=>s.t)},null,1)'));await shot('real');ws.close();ch.kill();srv.close();process.exit()}
await shot('open');
await ev(`document.getElementById('go').click()`);await wait(400);await shot('reading');
const cur=await ev('__mm.D.S[__mm.st.cur].t');console.log(label,'reading:',cur);
await ev(`hear('gates were rung before dawn pause',false)`);await wait(100);console.log(label,'mode after pause',await ev('__mm.mode'));
await ev(`hear('gates were rung before dawn pause',true,true);hear('annotate this is passive who rang the bell');hear('and then underline the sentence about church bells')`);await wait(200);await shot('paused');
await ev(`hear('resume',false)`);await wait(1500);console.log(label,'after resume',await ev('JSON.stringify({m:__mm.mode,sp:spoken.slice(-2),last:__mm.st.ev.at(-1).marks.map(m=>[m.type,m.text,__mm.D.S[m.from]?.t])})'));
await ev(`hear('underline that')`);await wait(80);await ev(`hear('resume')`);await wait(500);console.log(label,'barge',await ev('JSON.stringify([__mm.mode,__mm.st.ev.length,__mm.st.ev.at(-1).marks.map(m=>[m.type,__mm.D.S[m.from]?.t])])'));
await ev(`document.getElementById('go').click()`);await wait(100);
await ev(`document.getElementById('ty').value='too vague';document.getElementById('typed').requestSubmit()`);await wait(100);await shot('typed');await ev(`document.getElementById('go').click()`);await wait(400);console.log(label,'typed note',await ev('JSON.stringify(__mm.st.ev.at(-1).marks.map(m=>[m.type,m.text]))'));await ev(`document.querySelector('details').open=true`);await wait(150);await shot('settings');await ev(`document.querySelector('details').open=false;document.getElementById('go').click()`);await wait(100);
if(mobile==='1')await ev(`document.getElementById('tabs').click()`);await wait(200);await ev(`document.getElementById('go').click()`);await wait(200);await shot('notes');
if(full){for(const m of [true,false]){const b=await ev(`__mm.annotated(${m}).then(u=>{let s='';u.forEach(c=>s+=String.fromCharCode(c));return btoa(s)})`);fs.writeFileSync(`${out}/gh-out-${m?'margin':'comments'}.pdf`,Buffer.from(b,'base64'))}
 const b=await ev(`__mm.wordFile().then(async b=>{let s='';new Uint8Array(await b.arrayBuffer()).forEach(c=>s+=String.fromCharCode(c));return btoa(s)})`);fs.writeFileSync(out+'/gh-out.docx',Buffer.from(b,'base64'));
 await ev('location.reload()');await wait(3500);console.log(label,'after reload events',await ev('__mm.st.ev.length'));}
ws.close();ch.kill();srv.close();process.exit()
