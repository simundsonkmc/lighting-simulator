// Takes the README pictures from the simulator itself. node tools/readme_shots.js <url> menus|page|lights|place|camera|person
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const[,,url,job]=process.argv;
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:job==='menus'?2:1.5});
await p.addInitScript(j=>{if(j!=='page')self.SIMMAX=j==='menus'?160:480;self.SIMN=j==='menus'?{main:2,set:1,solo:1}:j==='page'?{main:48,set:14,solo:16}:{main:22,set:0,solo:0}},job);
const ready=()=>p.waitForFunction(()=>self.sim&&sim.who&&sim.D&&self.SIMDONE&&sim.who.D.name===sim.S.person,null,{timeout:100000});await p.goto(url);await ready();
if(job==='menus'){for(const[tab,setup]of[['setups','golden'],['lights','three'],['natural','golden'],['camera','city'],['subject','clamshell']]){await p.evaluate(([t,s])=>{sim.setup(s);sim.tab(t)},[tab,setup]);await ready();
  await p.evaluate(()=>Promise.all([...document.querySelectorAll('#panel img')].map(i=>{i.loading='eager';return i.decode().catch(()=>{})})));await p.setViewportSize({width:1440,height:2200});await ready();
  const r=await p.evaluate(()=>{const a=document.querySelector('#tabs').getBoundingClientRect(),c=document.querySelector('#panel'),e=c.lastElementChild.getBoundingClientRect();return{x:a.x-16,y:a.y+scrollY-12,width:a.width+32,height:e.bottom-a.y+28}});
  const n={natural:'place',subject:'person'}[tab]||tab;await p.screenshot({path:`docs/menu-${n}.jpg`,type:'jpeg',quality:86,clip:r})}}
else if(job==='page'){await p.evaluate(()=>sim.setup('city'));await ready();const h=await p.evaluate(()=>document.querySelector('#tabs').getBoundingClientRect().top-10);await p.screenshot({path:'docs/page.jpg',type:'jpeg',quality:88,clip:{x:0,y:0,width:1440,height:h}})}
else{const d=await p.evaluate(async job=>{const get=(id,o={})=>{const s=JSON.parse(JSON.stringify(SETUPS.find(s=>s.id===id).s));return{...s,...o}},one=(az,h,mod)=>{const s=get('loop',{person:'man2',paper:'black'});s.lights=[{...s.lights[0],az,h,mod},{...s.lights[1],on:false},s.lights[2]];return s};
  const L={lights:[one(0,2.25,'dish'),one(46,2.2,'octa'),one(92,1.75,'soft'),(()=>{const s=get('rim',{person:'man2'});return s})()],
    place:[get('shade',{person:'woman3'}),get('golden',{person:'woman3',pose:'quarter',turn:-25,frame:'head'}),get('window',{person:'woman3'}),get('evening',{person:'woman3',pose:'quarter'})],
    camera:[[1.4,85],[2.8,85],[5.6,85],[1.4,35]].map(([f,focal])=>get('city',{person:'person2',vert:true,f,focal,camD:null})),
    person:[['woman1',2],['man3',5],['person1',6],['woman3',8],['man1',9.5]].map(([person,tone])=>get('loop',{person,tone}))}[job];
  return L.map(s=>{s={...BASE,...s};if(!s.camD)s.camD=+(s.focal/1000*FRAME[s.frame].h/((s.vert?.036:.024)/s.crop)).toFixed(2);return s})},job);
  await p.evaluate(()=>{self.T=[]});
  for(const s of d){const t=Date.now();await p.evaluate(s=>sim.apply(s),s);await p.waitForFunction(()=>self.SIMDONE&&sim.who.D.name===sim.S.person,null,{timeout:40000,polling:100});
    // a new person loads after the first frames, so check that it stays finished
    await p.waitForTimeout(400);await ready();
    await p.evaluate(()=>{const q=document.querySelector('#photo'),k=document.createElement('canvas');k.width=q.width;k.height=q.height;k.getContext('2d').drawImage(q,0,0);T.push(k)});console.log(job,s.person,((Date.now()-t)/1000).toFixed(1)+' s')}
  const out=await p.evaluate(()=>{const g=12,w=T[0].width,h=T[0].height,c=document.createElement('canvas');c.width=T.length*w+(T.length-1)*g;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,h);T.forEach((k,i)=>x.drawImage(k,i*(w+g),0));return c.toDataURL('image/jpeg',.88)});
  fs.writeFileSync(`docs/result-${job}.jpg`,Buffer.from(out.split(',')[1],'base64'))}
await b.close()})().catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})
