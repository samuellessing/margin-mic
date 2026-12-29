// A made-up paper with footnotes and three marks, for the tests
const {PDFDocument,StandardFonts}=PDFLib;
const PAPER=[['h','The Factory Bell and the Making of Time'],
['p','Before the factory, most working people did not need to know the hour. The day was measured by tasks, and a task took as long as it took. When the mills arrived, this older sense of time was replaced by the bell. This paper argues that the bell did more than call people to work; it taught them to think of time as something that could be spent, saved, and stolen.'],
['p','The bell was rung before dawn. Gates were locked a few minutes later, and those who came late were fined. It is obvious that everybody hated this system. Workers complained that the clocks were moved forward in the morning and back at night, and few of them owned a watch that could prove it. In this way the ownership of a clock became a kind of power.'],
['p','E. P. Thompson made the best known version of this argument in 1967.^1 He described a shift from work ordered by tasks to work ordered by the clock. Thompson was interested in discipline, but he was also interested in what people did with the lesson. The first generation was taught the importance of time; the next formed committees to shorten the working day.'],
['p','Not every historian accepts so clean a break. Church bells had divided the day for centuries before any mill was built.^2 Farm households also kept strict hours when the harvest was at risk. Therefore the factory did not invent time discipline, although it did invent time discipline.'],
['p','Schools extended the lesson to children. A pupil who learned to line up at the sound of a bell had already learned the first rule of the mill. Sunday schools rewarded punctual children with small prizes. The habit was formed long before the wage was paid.'],
['p','The bell has mostly gone, but the idea it carried has not. We still speak of saving an hour, wasting a morning, and buying time. The factory bell matters because it shows that even the most natural things, like the length of a day, have a history.']];
const FN=[['1  E. P. Thompson, “Time, Work-Discipline, and Industrial Capitalism,” Past & Present 38','(1967): 56–97. This footnote is here to show that notes are skipped when the paper is read.'],['2  A sample footnote. It should never be read aloud, and neither should its number.']];
async function paper(){const d=await PDFDocument.create(),R=await d.embedFont(StandardFonts.TimesRoman),B=await d.embedFont(StandardFonts.TimesRomanBold);let pg,y,n=0,due=[];
  const foot=()=>{let f=60+due.flat().length*13;if(due.length)pg.drawLine({start:{x:81,y:f+14},end:{x:225,y:f+14},thickness:.6});due.flat().forEach(t=>{pg.drawText(t,{x:81,y:f,size:10,font:R});f-=13});due=[]};
  const np=()=>{if(pg)foot();pg=d.addPage([612,792]);n++;y=700;pg.drawText('Sample paper  '+n,{x:460,y:748,size:11,font:R})};np();
  const bare=w=>w.replace(/\^\d/,'');
  for(const[k,t]of PAPER){const f=k==='h'?B:R,z=k==='h'?18:13,L=[[]];let w=k==='h'?0:36;const sp=f.widthOfTextAtSize(' ',z);
    for(const q of t.split(' ')){const x=f.widthOfTextAtSize(bare(q),z)+(q===bare(q)?0:5);if(w+x>450){L.push([]);w=0}L[L.length-1].push(q);w+=x+sp}
    L.forEach((ws,j)=>{if(y<130)np();let x=81+(k!=='h'&&!j?36:0),buf='';const flush=()=>{if(buf){pg.drawText(buf,{x,y,size:z,font:f});x+=f.widthOfTextAtSize(buf,z);buf=''}};
      for(const q of ws){const m=q.match(/\^(\d)/);buf+=bare(q);if(m){flush();pg.drawText(m[1],{x,y:y+5,size:8,font:f});x+=5;due.push(FN[m[1]-1])}buf+=' '}flush();y-=k==='h'?40:25})}
  foot();return(await d.save()).buffer}
function seed(){const D=__mm.D,st=__mm.st,uid=()=>Math.random().toString(36).slice(2,9);const at=s=>D.S.findIndex(q=>q.t.includes(s)),t=Date.now()-6e5,mk=(k,s,x,said,j)=>{const i=at(s);if(i>=0)st.ev.push({id:uid(),t:t+j*9e4,i,said,loose:'',marks:[{id:uid(),type:k,from:i,to:i,text:x}]})};
  mk('underline','This paper argues','','underline that sentence',0);mk('note','It is obvious','Says who? Needs a source.','annotate says who needs a source',1);mk('note','Therefore the factory','This contradicts itself.','annotate this contradicts itself',2);st.cur=Math.max(0,at('The bell was rung'))}
await __mm.open(await paper(),'Sample paper.pdf');if(!__mm.st.ev.length)seed();__mm.refresh();
