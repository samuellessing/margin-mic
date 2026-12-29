import {spawn} from 'child_process';import http from 'http';import fs from 'fs';
const out=process.env.OUT||'/tmp';const [,,label,W,H,mobile,full]=process.argv,dir=import.meta.dirname,w=+W,h=+H;
const srv=http.createServer((q,s)=>{if(q.url==='/config.js'){s.setHeader('content-type','text/javascript');return s.end("window.MM_RELAY='"+(process.env.RELAY||'')+"'")}s.setHeader('content-type','text/html');s.end(fs.readFileSync(dir+'/../index.html'))}).listen(8841,'127.0.0.1');await new Promise(r=>srv.on('listening',r));
const prof=`${out}/prof-gh-${label}`,ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--autoplay-policy=user-gesture-required','--mute-audio','--remote-debugging-port=0','--no-first-run','--user-data-dir='+prof,'about:blank'],{stdio:['ignore','ignore','pipe']});
const url=await new Promise(r=>ch.stderr.on('data',d=>{const m=String(d).match(/ws:\S+/);m&&r(m[0])}));
const port=new URL(url).port,tab=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==='page');
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const pend={};
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id)pend[d.id](d.result||d);else if(d.method==='Runtime.exceptionThrown')console.log(label,'EXC',d.params.exceptionDetails.exception?.description);else if(d.method==='Runtime.consoleAPICalled')console.log(label,'LOG',d.params.args.map(a=>a.value||a.description).join(' '))};
const cmd=(method,params={})=>new Promise(r=>{pend[++id]=r;ws.send(JSON.stringify({id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)console.log(label,'EVAL',r.exceptionDetails.exception?.description);return r.result?.value};
const wait=ms=>new Promise(r=>setTimeout(r,ms));const shot=async n=>fs.writeFileSync(`${out}/gh-${label}-${n}.png`,Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).data,'base64'));
await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:mobile==='1'?2:1,mobile:mobile==='1'});
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.spoken=[];const OA=window.Audio;window.Audio=function(){return window.A=new OA()};const syn={getVoices:()=>[],cancel(){clearTimeout(this.t)},resume(){},speak(u){spoken.push(u.text);this.t=setTimeout(()=>u.onend&&u.onend({}),/^(Noted|Underlined|Highlighted|Removed)/.test(u.text)?150:4000)},addEventListener(){}};
 Object.defineProperty(window,'speechSynthesis',{value:syn});window.SpeechSynthesisUtterance=function(t){this.text=t};
 window.webkitSpeechRecognition=window.SpeechRecognition=function(){this.start=()=>{window.R=this;this.res=[];setTimeout(()=>this.onstart(),10)};this.abort=()=>setTimeout(()=>this.onend(),10)};
 window.hear=(t,fin=true,same=false)=>{const r=[{transcript:t,confidence:.9}];r.isFinal=fin;if(same)R.res[R.res.length-1]=r;else R.res.push(r);R.onresult({resultIndex:R.res.length-1,results:R.res})};`});
await cmd('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});await cmd('Page.navigate',{url:`http://127.0.0.1:${srv.address().port}/`});
for(let k=0;k<60&&!(await ev('!!window.__mm'));k++)await wait(100);await wait(300);if(!(await ev('!!__mm.D'))){await shot('empty');console.log(label,'empty page',await ev(`JSON.stringify([document.body.className,document.getElementById('empty').offsetHeight>0,document.getElementById('go').offsetHeight,document.documentElement.scrollWidth-innerWidth])`))}
if(!process.env.REAL)await ev('(async()=>{'+fs.readFileSync(dir+'/sample.js','utf8')+'})()');
for(let k=0;k<60&&!(await ev('!!window.__mm?.D'));k++)await wait(250);await wait(900);
console.log(label,'overflowX',await ev('document.documentElement.scrollWidth-innerWidth'),'sentences',await ev('__mm.D.S.length'));
if(process.env.REAL){const b=fs.readFileSync(process.env.REAL).toString('base64');await ev(`(async()=>{const u=Uint8Array.from(atob('${b}'),c=>c.charCodeAt(0));await __mm.open(u.buffer,'real.pdf')})()`);await wait(1500);console.log(label,'REAL',await ev('JSON.stringify({pages:__mm.D?.pages.length,n:__mm.D?.S.length,msg:document.getElementById("msg").textContent,s:__mm.D?.S.slice(0,14).map(s=>s.t)},null,1)'));await shot('real');ws.close();ch.kill();srv.close();process.exit()}
const S=()=>ev(`JSON.stringify([__mm.mode,document.getElementById('st').textContent,document.getElementById('msg').textContent,'line '+__mm.st.cur,'device-voice '+spoken.length,window.A?[A.paused?'silent':'sounding',+A.currentTime.toFixed(1),+(A.duration||0).toFixed(1),A.playbackRate]:0])`);
const go=()=>cmd('Runtime.evaluate',{expression:`document.getElementById('go').click()`,userGesture:true});
await cmd('Network.enable');console.log(label,'voice',await ev(`document.getElementById('voice').selectedOptions[0].textContent`));
await go();const t0=Date.now();for(let k=0;k<60&&!(await ev(`!!window.A&&!A.paused&&A.duration>.3`));k++)await wait(100);console.log(label,'first sound after',Date.now()-t0,'ms',await S());await shot('natural');
await wait(4500);console.log(label,'+4.5s',await S());
await ev(`document.getElementById('rate').value=1.5;document.getElementById('rate').dispatchEvent(new Event('input'));document.getElementById('rate').dispatchEvent(new Event('change'))`);await wait(300);console.log(label,'faster',await S());
await ev(`hear('pause')`);await wait(200);console.log(label,'pause',await S());
await ev(`hear('annotate check this claim')`);await ev(`hear('resume')`);await wait(3500);console.log(label,'resume',await S());console.log(label,'note',await ev(`JSON.stringify(__mm.st.ev.at(-1).marks.map(m=>[m.type,m.text]))`));
await wait(2500);await cmd('Network.setBlockedURLs',{urls:['*8842*']});await ev(`document.getElementById('skip').click()`);await wait(900);console.log(label,'no signal, fetched line',await S());
await ev(`__mm.st.cur=__mm.D.S.length-3;document.getElementById('skip').click()`);await wait(1200);console.log(label,'no signal, new line',await S());
await cmd('Network.setBlockedURLs',{urls:[]});await wait(15500);await ev(`if(__mm.mode==='reading')document.getElementById('go').click();__mm.st.cur=11;document.getElementById('go').click()`);await wait(3500);console.log(label,'signal back',await S());
ws.close();ch.kill();srv.close();process.exit()
