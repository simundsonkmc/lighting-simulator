{
const $=i=>document.getElementById(i),KEY='light-sim-1',IDN=['A','B','C'],IDCOL=['#e7c71f','#0aa0c4','#d0579f'],clone=o=>JSON.parse(JSON.stringify(o));
const merge=s=>{const b=clone(BASE),o={...b,...clone(s||{})};o.nat={...b.nat,...o.nat};o.lights=b.lights.map((l,i)=>({...l,...(o.lights[i]||{})}));return o};
const setupState=s=>{const o=merge({...clone(s.s),setup:s.id});if(!s.s.camD)o.camD=fitDist(o);return o};
const fitDist=s=>s.focal/1000*FRAME[s.frame].h/((s.vert?.036:.024)/s.crop);
const STOPS=[1.2,1.4,1.8,2,2.8,3.5,4,5.6,7.1,8,11,16],SHUT=[30,60,80,100,125,160,200,250,320,500,640,800,1000,1250,1600,2000,3200,4000,8000],ISOS=[100,200,400,800,1600,3200,6400,12800],FOC=[24,35,50,70,85,105,135,200];
let S=setupState(SETUPS[0]),sel=0,tab='setups',hist=[],saved=[];
const ok=s=>s&&s.lights&&s.nat&&s.lights.length===3&&POSES[s.pose]&&PEOPLE[s.person]&&(s.env==='out'?OUTN:INN)[s.nat.kind];
try{const d=JSON.parse(localStorage.getItem(KEY));if(ok(d.S))S=merge(d.S);tab=d.tab||tab;sel=d.sel|0}catch{}try{saved=JSON.parse(localStorage.getItem(KEY+'-saved'))||[]}catch{}
{const h=self.claude?.hot?.data;if(h&&ok(h.S)){S=merge(h.S);tab=h.tab;sel=h.sel|0}}self.claude?.hot?.snapshot?.(()=>({S,tab,sel}));
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({S,tab,sel}))}catch{}};

/* ---------- engine loop ---------- */
const orbit={a:-38,e:24,d:0},people={};let E=null,who=null,scene=null,prop=null,gear=null,D=null,dirty={scene:1,pose:1,light:1},want=0,raf=0,last=0,budget=5,photoCtx,setCtx,soloCtx=[],loading=null,scKey='',propKey='';
const toneOf=s=>s.tone??PEOPLE[s.person].t;
const touch=(...k)=>{for(const x of k.length?k:['light'])dirty[x]=1;kick()},kick=()=>{if(!raf&&E)raf=requestAnimationFrame(tick)};
const DPR=()=>Math.min(devicePixelRatio||1,2);
function size(){const b=$('photobox');b.classList.toggle('h',!S.vert);const cs=getComputedStyle(b),w=b.clientWidth-2*parseFloat(cs.paddingLeft),h=b.clientHeight-2*parseFloat(cs.paddingTop),r=S.vert?2/3:3/2,W=Math.min(w,h*r),H=W/r,c=$('photo');c.style.width=W+'px';c.style.height=H+'px';
  const mx=self.SIMMAX||1100,k=Math.min(DPR(),mx/Math.max(W,H)),pw=Math.round(W*k),ph=Math.round(H*k);if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph}
  const s=$('set'),q=Math.min(DPR(),1.5)*(self.SIMMAX?.7:1),sw=Math.round(s.clientWidth*q),sh=Math.round(s.clientHeight*q);if(s.width!==sw||s.height!==sh){s.width=sw;s.height=sh}}
function setCam(){const s=$('set'),out=S.env==='out',R=orbit.d||Math.max(3.9,S.camD*1.05+1.9),a=orbit.a*DEG,e=orbit.e*DEG,c=[0,.95,Math.min(1.6,S.camD*.35)];let eye=[c[0]+Math.sin(a)*Math.cos(e)*R,c[1]+Math.sin(e)*R,c[2]+Math.cos(a)*Math.cos(e)*R];
  if(!out&&scene&&scene.L!=null){let t=1;const cl=(v,o,lo,hi)=>{if(v>hi)t=Math.min(t,(hi-o)/(v-o));if(v<lo)t=Math.min(t,(lo-o)/(v-o))};cl(eye[0],c[0],scene.L+.15,scene.R-.15);cl(eye[2],c[2],scene.B+.15,scene.F-.12);cl(eye[1],c[1],.2,2.9);eye=V3.lerp(c,eye,t)}
  const f=V3.norm(V3.sub(c,eye)),[r,u]=V3.basis(f),asp=s.width/s.height,fy=out?1.95:1.3;return{eye,f,r,u,fx:fy/asp,fy,s:5}}
function rebuild(){
  if(dirty.scene){const k=[S.env,S.season,S.bg.toFixed(2),S.paper,S.nat.kind==='x',S.env==='in'?[S.nat.az|0,S.nat.dist.toFixed(2),Math.max(4.6,S.camD+1).toFixed(1)]:''].join();if(k!==scKey){scKey=k;if(scene)for(const n of['far','near','leaf','spark'])E.gx.drop(scene[n]);scene=buildScene(E.gx,S,S.camD)}dirty.pose=1}
  if(dirty.pose){const po=POSES[S.pose],eye0=who.eyeMid||[0,1.55,.1],a=S.camAz*DEG;for(let i=0;i<2;i++){const L=S.look?[Math.sin(a)*S.camD,S.camH??(S.frame==='full'?1.05:S.frame==='three'?1.25:who.eyeMid?who.eyeMid[1]:1.55),Math.cos(a)*S.camD]:null;who.pose({pose:po,turn:S.turn,face:S.face,tilt:S.tilt,chin:S.chin,look:L})}
    const pk=[po.prop,S.turn,who.D.name].join();if(pk!==propKey){propKey=pk;E.gx.drop(prop);prop=po.prop?buildProp(E.gx,po.prop,who.k,S.turn):null}dirty.light=1}
  if(dirty.light){who.tone(toneOf(S),S.under);D=derive(S,who,scene.L!=null?scene:null);E.focus=[0,S.frame==='full'?who.top*.5:Math.max(who.top-FRAME[S.frame].h*.52,who.top*.5),0];if(S.frame!=='full'){E.focus[0]=who.eyeMid[0]*.6;E.focus[2]=who.eyeMid[2]*.6}E.rad=S.frame==='full'||S.frame==='three'?Math.max(1.0,who.top*.6):S.frame==='half'?.78:.58;
    if(pickView)bestOrbit();E.gx.drop(gear);gear=buildGear(E.gx,D.ls,D.cam,sel);ui()}
  dirty={}}
function tick(t){raf=0;if(!E||!who||E.gl.isContextLost())return;size();const pc=$('photo'),sc=$('set');
  const changed=dirty.scene||dirty.pose||dirty.light;if(changed)rebuild();
  const main=E.view('main',pc.width,pc.height),set=E.view('set',sc.width,sc.height,{set:1}),solo=[0,1,2,3].map(m=>E.view('solo'+m,160,200,{mask:m}));
  if(changed||main.fresh!==1){main.fresh=1;E.reset(main);E.reset(set);solo.forEach(v=>{v.stale=1;v.n=0});E.background(main,D,S,scene)}
  if(dirty.set){dirty.set=0;E.reset(set)}if(set.fresh!==1){set.fresh=1;E.reset(set)}
  const dt=t-last;last=t;if(dt>5&&dt<500){if(dt>45&&budget>2)budget--;else if(dt<22&&budget<9)budget+=.25}
  const T=self.SIMN||{main:144,set:20,solo:28};const c=setCam();let did={};
  for(let k=0;k<(budget|0);k++){const job=main.n<8?0:set.n<2?1:main.n<36?0:solo[0].n<10?2:set.n<8?1:main.n<T.main?0:set.n<T.set?1:solo[0].n<T.solo?2:-1;if(job<0)break;did[job]=1;
    if(job===0){const L=E.sample(D,S,main.n);E.shadows(who,prop,main.n);E.near(main,L,D,S,scene,who,prop,main.n)}
    else if(job===1){const L=E.sample(D,S,set.n);E.shadows(who,prop,set.n);E.setView(set,L,D,S,scene,who,prop,gear,c,set.n)}
    else{const i=solo[0].n,L=E.sample(D,S,i);let sh=0;for(const v of solo){if(v.stale){v.stale=0;const cam=D.cam;E.reset(v);soloCam(v,()=>E.background(v,D,S,scene))}if(!sh){E.shadows(who,prop,i);sh=1}soloCam(v,()=>E.near(v,L,D,S,scene,who,prop,i,false))}}}
  if(did[0]||changed)E.show(main,photoCtx,S,D,{grain:S.iso>=0?Math.max(0,.0016*Math.sqrt(D.iso/100)-.0012):0,zeb:S.zeb});
  if(did[1])E.show(set,setCtx,S,D);if(did[2])solo.forEach((v,i)=>E.show(v,soloCtx[i],S,D));
  if(changed)drawTop();
  if(Object.keys(did).length)kick();else{self.SIMDONE=1}}
// the small pictures are a 4:5 crop of the same frame
function soloCam(v,f){const c=D.cam,x=c.fx,y=c.fy,a=v.w/v.h;if(S.vert){if(S.frame==='head')c.fy=c.fx*a;else c.fx=c.fy/a}else c.fx=c.fy/a;f();c.fx=x;c.fy=y}
async function loadPerson(id){if(people[id])return people[id];const L=$('load');L.hidden=false;$('loadt').textContent=who?'Bringing in the next person':'Setting up the studio';$('loadb').style.width='8%';
  people[id]=await Person.load(E.gx,id,'people/',p=>$('loadb').style.width=(8+92*p)+'%');L.hidden=true;return people[id]}
async function person(){const id=S.person,p=await loadPerson(id).catch(()=>{$('loadt').textContent='A file did not load. Reload the page to try again.';$('load').hidden=false;$('loadb').parentNode.hidden=true;return null});if(p&&S.person===id){who=p;touch('scene','pose')}}

/* ---------- state changes ---------- */
let hold=null;const snap=()=>{hist.push(JSON.stringify(S));if(hist.length>60)hist.shift();$('undo').disabled=false};
const act=(f,...k)=>{snap();f();after(k)},after=k=>{store();touch(...(k.length?k:['scene','pose','light']))};
// look at the set from an angle that no light blocks
let pickView=1;function bestOrbit(){pickView=0;orbit.d=0;let best=-9,win=[-38,24];for(const e of[24,42])for(const a of[-38,38,-62,62,-15,15,-85,85,-110,110,0]){orbit.a=a;orbit.e=e;const c=setCam(),T=[0,1.1,0],v=V3.sub(T,c.eye),q=V3.dot(v,v);let m=1.2;for(const l of D.ls)if(l){const t=clamp(V3.dot(V3.sub(l.P,c.eye),v)/q,0,1);m=Math.min(m,V3.len(V3.sub(l.P,V3.mad(c.eye,v,t)))-Math.max(l.hw,l.hh))}
  const k=Math.min(m,.7)*2+Math.min(1,Math.sqrt(q)/4)-(e>30?.25:0)-Math.abs(Math.abs(a)-38)*.006;if(k>best){best=k;win=[a,e]}}[orbit.a,orbit.e]=win}
function apply(s){const p=S.person,n=s.setup!==S.setup;S=s;if(n)pickView=1;if(S.person!==p)person();render();after([])}
$('undo').onclick=()=>{if(!hist.length)return;apply(merge(JSON.parse(hist.pop())));$('undo').disabled=!hist.length};
// back to the first setup, as on a first visit. Saved looks stay, and Undo brings the old state back
$('reset').onclick=()=>{const s=setupState(SETUPS[0]);if(JSON.stringify(s)!==JSON.stringify(S))snap();sel=0;pickView=1;apply(s)};
const reframe=()=>{if(S.keep){S.camD=+fitDist(S).toFixed(2)}};

/* ---------- overhead diagram ---------- */
const TV={s:60,x:0,y:0};let drag=null;
const lightName=i=>{const l=S.lights[i];return l.kind==='flash'?FLASH[l.type].n:l.kind==='led'?LED[l.type].n:REFL[l.type].n};
const natName=()=>S.env==='out'?OUTN[S.nat.kind].n:INN[S.nat.kind].n;
function topFit(w,h){let x=1.6,z0=-1.5,z1=S.camD+.55;S.lights.forEach(l=>{if(!l.on)return;const a=l.az*DEG,X=Math.abs(Math.sin(a)*l.d),Z=Math.cos(a)*l.d;x=Math.max(x,X+.6);z0=Math.min(z0,Z-.5);z1=Math.max(z1,Z+.5)});x=Math.max(x,Math.abs(Math.sin(S.camAz*DEG)*S.camD)+.4);if(S.bg<4.5)z0=Math.min(z0,-S.bg-.35);if(S.env==='in'&&scene&&scene.win){x=Math.max(x,Math.min(4.4,Math.abs(scene.win.c[0])+.3))}
  const pad=22,s=Math.min((w-pad)/(2*x),(h-pad*2)/(z1-z0));return{s,x:w/2,y:pad+(-z0)*s+((h-pad*2)-(z1-z0)*s)/2}}
const X=p=>TV.x+p[0]*TV.s,Y=p=>TV.y+p[2]*TV.s;
function drawTop(){const cv=$('top'),d=DPR(),w=cv.clientWidth,h=cv.clientHeight;if(!w)return;if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);const st=getComputedStyle(document.body),ink=st.color,card=getComputedStyle(cv).backgroundColor,soft=getComputedStyle($('panel').parentNode.querySelector('figcaption')).color;c.clearRect(0,0,w,h);
  if(!drag||drag.t==='turn')Object.assign(TV,topFit(w,h));const s=TV.s,cx=TV.x,cy=TV.y,font=(z=13,b=500)=>c.font=`${b} ${z}px Barlow,system-ui,sans-serif`;
  const text=(t,x,y,al='center',b=500)=>{font(13,b);c.textAlign=al;const m=c.measureText(t).width,x0=al==='center'?x-m/2:al==='right'?x-m:x;x+=Math.max(0,6-x0)-Math.max(0,x0+m-w+6);y=Math.max(14,Math.min(h-6,y));c.lineWidth=4;c.lineJoin='round';c.strokeStyle=card;c.strokeText(t,x,y);c.fillStyle=ink;c.fillText(t,x,y)};
  // distance rings
  c.lineWidth=1;c.strokeStyle=soft;c.globalAlpha=.28;for(let r=1;r<9;r++){c.beginPath();c.arc(cx,cy,r*s,0,7);c.stroke()}c.globalAlpha=1;font(13);c.fillStyle=soft;c.textAlign='center';for(let r=1;r<5;r++){const free=[.62,-.62,1.1,-1.1,1.57,-1.57].find(a=>{const x=cx+Math.sin(a)*r*s,y=cy+Math.cos(a)*r*s;return x>16&&x<w-16&&y>14&&y<h-10&&D.ls.every(l=>!l||Math.hypot(X(l.P)-x,Y(l.P)-y)>46)&&Math.hypot(X(D.cam.eye)-x,Y(D.cam.eye)+16-y)>56});if(free!=null)c.fillText(r+' m',cx+Math.sin(free)*r*s,cy+Math.cos(free)*r*s+4)}
  // background
  const bz=cy-S.bg*s,paper=S.env==='in'&&S.paper!=='none';if(bz>4){c.strokeStyle=ink;c.lineWidth=paper?5:3;c.beginPath();const bw=paper?2*s:w;c.moveTo(cx-bw,bz);c.lineTo(cx+bw,bz);c.stroke();text(paper?'Paper backdrop':S.env==='in'?'Back wall':'Trees',cx,bz<20?bz+18:bz-7)}else text(`${S.env==='in'?'Back wall':'Trees'} ${S.bg.toFixed(S.bg<10?1:0)} m behind`,10,17,'left');
  // camera view wedge
  const cam=D.cam,ce=cam.eye,ca=Math.atan2(-ce[0],-ce[2]),hf=Math.atan(1/cam.fx);c.fillStyle=ink;c.globalAlpha=.09;c.beginPath();c.moveTo(X(ce),Y(ce));for(const k of[-1,1])c.lineTo(X(ce)+Math.sin(ca+k*hf)*20*s,Y(ce)+Math.cos(ca+k*hf)*20*s);c.fill();c.globalAlpha=1;
  // light beams
  D.ls.forEach((l,i)=>{if(!l)return;const a=Math.atan2(l.N[0],l.N[2]),k=l.m>8?.3:l.m>2?.55:.85;c.save();const g=c.createRadialGradient(X(l.P),Y(l.P),0,X(l.P),Y(l.P),2.6*s);g.addColorStop(0,IDCOL[i]+'99');g.addColorStop(1,IDCOL[i]+'00');c.fillStyle=g;const U=[Math.cos(a)*l.hw,0,-Math.sin(a)*l.hw];c.beginPath();c.moveTo(X(V3.add(l.P,U)),Y(V3.add(l.P,U)));c.lineTo(X(V3.sub(l.P,U)),Y(V3.sub(l.P,U)));c.lineTo(X(l.P)+Math.sin(a-k)*3*s,Y(l.P)+Math.cos(a-k)*3*s);c.lineTo(X(l.P)+Math.sin(a+k)*3*s,Y(l.P)+Math.cos(a+k)*3*s);c.fill();c.restore()});
  // subject from above
  const T=S.turn*DEG,F=Math.atan2(who.faceF[0],who.faceF[2]),R=(p,a)=>[p[0]*Math.cos(a)+p[1]*Math.sin(a),0,-p[0]*Math.sin(a)+p[1]*Math.cos(a)],sh=['L','R'].map(k=>who.p[who.B['upperarm01.'+k]]),hd=who.p[who.B.head];c.lineCap='round';c.strokeStyle=ink;c.lineWidth=Math.max(9,.24*s);c.beginPath();c.moveTo(X(sh[0]),Y(sh[0]));c.lineTo(X(sh[1]),Y(sh[1]));c.stroke();
  const hx=X(hd)+Math.sin(F)*.05*s,hy=Y(hd)+Math.cos(F)*.05*s,hr=Math.max(7,.12*s);c.fillStyle=card;c.strokeStyle=ink;c.lineWidth=2;c.beginPath();c.arc(hx,hy,hr,0,7);c.fill();c.stroke();c.fillStyle=ink;c.beginPath();c.moveTo(hx+Math.sin(F)*(hr+7),hy+Math.cos(F)*(hr+7));c.lineTo(hx+Math.sin(F-.55)*hr,hy+Math.cos(F-.55)*hr);c.lineTo(hx+Math.sin(F+.55)*hr,hy+Math.cos(F+.55)*hr);c.fill();
  // natural light
  const np=natPos(w,h);if(np){if(np.win){const v=D.nat.win,a=V3.mad(v.c,v.u,-v.hw),b=V3.mad(v.c,v.u,v.hw);c.strokeStyle='#e88b1a';c.lineCap='butt';c.lineWidth=8;c.beginPath();c.moveTo(X(a),Y(a));c.lineTo(X(b),Y(b));c.stroke();c.strokeStyle=ink;c.lineWidth=1.5;c.stroke();text('Window',np.x,np.y+(np.y>h-40?-14:22))}
    else{c.strokeStyle=c.fillStyle='#e88b1a';c.lineWidth=2.5;c.beginPath();c.arc(np.x,np.y,9,0,7);c.fill();for(let i=0;i<8;i++){const a=i*.785;c.beginPath();c.moveTo(np.x+Math.cos(a)*12,np.y+Math.sin(a)*12);c.lineTo(np.x+Math.cos(a)*16,np.y+Math.sin(a)*16);c.stroke()}text(S.nat.kind==='shade'?'Open sky':'Sun',np.x,np.y+(np.y>h-44?-20:30))}}
  // camera
  c.save();c.translate(X(ce),Y(ce));c.rotate(-ca+Math.PI);c.fillStyle=ink;c.beginPath();c.roundRect(-13,0,26,15,3);c.fill();c.fillRect(-6,-8,12,9);c.restore();{const nr=D.ls.filter(l=>l&&Math.abs(X(l.P)-X(ce))<120&&Math.abs(Y(l.P)-Y(ce)-14)<44).reduce((q,l)=>q+Math.sign(X(l.P)-X(ce)),0),yy=Y(ce)+30>h-4?Y(ce)-14:Y(ce)+30;text(`${S.focal} mm, ${S.camD.toFixed(1)} m`,X(ce)+(nr>0?12:nr<0?-12:0),yy,nr>0?'right':nr<0?'left':'center')}
  // lights
  D.ls.forEach((l,i)=>{if(!l)return;const a=Math.atan2(l.N[0],l.N[2]),x=X(l.P),y=Y(l.P),hw=Math.max(8,l.hw*s),dp=Math.max(6,Math.min(.3,l.depth)*s);c.save();c.translate(x,y);c.rotate(-a);c.fillStyle=IDCOL[i];c.strokeStyle=ink;c.lineWidth=sel===i?3:1.5;c.beginPath();if(l.kind==='refl')c.rect(-hw,-3,hw*2,6);else if(l.shape===1||l.shape===3){c.moveTo(-hw,0);c.quadraticCurveTo(-hw*.8,-dp,-6,-dp-3);c.lineTo(6,-dp-3);c.quadraticCurveTo(hw*.8,-dp,hw,0);c.closePath()}else{c.moveTo(-hw,0);c.lineTo(-6,-dp-3);c.lineTo(6,-dp-3);c.lineTo(hw,0);c.closePath()}c.fill();c.stroke();c.restore();
    const o=Math.atan2(x-cx,y-cy),bx=x+Math.sin(o)*(dp+17),by=y+Math.cos(o)*(dp+17);c.fillStyle=IDCOL[i];c.beginPath();c.arc(bx,by,11,0,7);c.fill();c.strokeStyle=ink;c.lineWidth=sel===i?3:1;c.stroke();font(14,600);c.fillStyle='#111';c.textAlign='center';c.fillText(IDN[i],bx,by+5);if(sel===i)text(`${S.lights[i].d.toFixed(1)} m, ${S.lights[i].h.toFixed(1)} m high`,bx,by+(by>h/2?27:-18))});
}
function natPos(w,h){const k=S.nat.kind;if(S.env==='in')return D.nat.win&&lum(D.nat.winX)>0&&!(S.paper!=='none'&&scene.side==='B')&&(k==='window'||k==='winsun')?{win:1,x:Math.max(26,Math.min(w-26,X(D.nat.win.c))),y:Math.max(12,Math.min(h-12,Y(D.nat.win.c)))}:null;if(!['noon','golden','shade','cloud'].includes(k)||k==='cloud')return null;const a=S.nat.az*DEG,q=Math.min((w/2-24)/Math.max(.01,Math.abs(Math.sin(a))),(Math.cos(a)>0?h-TV.y-24:TV.y-24)/Math.max(.01,Math.abs(Math.cos(a))));return{x:TV.x+Math.sin(a)*q,y:TV.y+Math.cos(a)*q}}
const pt=(e,c)=>{const r=c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
{const cv=$('top');const hit=(x,y)=>{let b=null,bd=34;D.ls.forEach((l,i)=>{if(!l)return;const px=X(l.P),py=Y(l.P),o=Math.atan2(px-TV.x,py-TV.y);for(const k of[0,24]){const q=Math.hypot(px+Math.sin(o)*k-x,py+Math.cos(o)*k-y);if(q<bd){bd=q;b={t:'light',i}}}});const n=natPos(cv.clientWidth,cv.clientHeight);if(n&&Math.hypot(n.x-x,n.y-y)<bd)return{t:'nat'};if(b)return b;if(Math.hypot(X(D.cam.eye)-x,Y(D.cam.eye)-y)<34)return{t:'cam'};if(Math.hypot(TV.x-x,TV.y-y)<Math.max(34,.4*TV.s))return{t:'turn'};return null};
 cv.addEventListener('touchstart',e=>{if(D&&e.touches.length===1&&hit(...pt(e.touches[0],cv)))e.preventDefault()},{passive:false}); // elsewhere a finger scrolls the page
 cv.onpointerdown=e=>{if(!D)return;const[x,y]=pt(e,cv);drag=hit(x,y);if(!drag)return;try{cv.setPointerCapture(e.pointerId)}catch{}snap();if(drag.t==='light'){sel=drag.i;drag.o=[X(D.ls[sel].P)-x,Y(D.ls[sel].P)-y];if(tab!=='lights')tab='lights';render();touch('light')}if(drag.t==='turn'){drag.a=Math.atan2(x-TV.x,y-TV.y)/DEG;drag.s=S.turn;drag.x=x}};
 cv.onpointermove=e=>{if(!D)return;const[x,y]=pt(e,cv);if(!drag){cv.style.cursor=hit(x,y)?'grab':'default';return}cv.style.cursor='grabbing';const w=(a,b)=>[(x+a-TV.x)/TV.s,(y+b-TV.y)/TV.s],wrap=v=>((v+540)%360)-180;
  if(drag.t==='light'){const[a,b]=w(...drag.o),l=S.lights[drag.i];l.az=Math.round(Math.atan2(a,b)/DEG);l.d=+clamp(Math.hypot(a,b),.45,6).toFixed(2);touch('light');sync()}
  else if(drag.t==='cam'){const[a,b]=w(0,0);S.camAz=Math.round(clamp(Math.atan2(a,b)/DEG,-75,75));S.camD=+clamp(Math.hypot(a,b),.6,16).toFixed(2);touch('scene','pose');sync()}
  else if(drag.t==='nat'){const[a,b]=w(0,0);S.nat.az=Math.round(Math.atan2(a,b)/DEG);if(S.env==='in'){const q=winSide(S);if(q==='L'||q==='R')S.nat.dist=+clamp(Math.abs(a),1,4).toFixed(1)}touch('scene','light');sync()}
  else{S.turn=Math.round(wrap(drag.s+(x-drag.x)*.9));touch('pose');sync()}};
 cv.onpointerup=cv.onpointercancel=()=>{if(!drag)return;drag=null;cv.style.cursor='grab';store();drawTop()};
 cv.onkeydown=e=>{const l=S.lights[sel],k=e.key,m={ArrowLeft:()=>l.az-=5,ArrowRight:()=>l.az+=5,ArrowUp:()=>l.d=+clamp(l.d-.1,.45,6).toFixed(2),ArrowDown:()=>l.d=+clamp(l.d+.1,.45,6).toFixed(2),PageUp:()=>l.h=+clamp(l.h+.1,.2,3.2).toFixed(2),PageDown:()=>l.h=+clamp(l.h-.1,.2,3.2).toFixed(2)}[k];if(m){e.preventDefault();act(()=>{m();l.az=((l.az+540)%360)-180},'light');sync()}}}

/* ---------- 3D set ---------- */
{const cv=$('set');let g=null;const proj=p=>{const c=setCam(),d=V3.sub(p,c.eye),z=V3.dot(d,c.f);return z<.1?null:[(V3.dot(d,c.r)*c.fx/z*.5+.5)*cv.clientWidth,(.5-V3.dot(d,c.u)*c.fy/z*.5)*cv.clientHeight,z,c.fy/z*.5*cv.clientHeight]};
 const hit=(x,y)=>{let b=-1,bd=38;D&&D.ls.forEach((l,i)=>{const p=l&&proj(l.P);if(p){const q=Math.hypot(p[0]-x,p[1]-y);if(q<bd){bd=q;b=i}}});return b};
 cv.addEventListener('touchstart',e=>{if(D&&e.touches.length===1&&hit(...pt(e.touches[0],cv))>=0)e.preventDefault()},{passive:false});
 cv.onpointerdown=e=>{if(!D)return;const[x,y]=pt(e,cv),i=hit(x,y);try{cv.setPointerCapture(e.pointerId)}catch{}g={x,y,i,a:orbit.a,e:orbit.e};if(i>=0){snap();sel=i;tab='lights';g.h=S.lights[i].h;g.k=proj(D.ls[i].P)[3];render();touch('light')}};
 cv.onpointermove=e=>{const[x,y]=pt(e,cv);if(!g){cv.style.cursor=hit(x,y)>=0?'ns-resize':'grab';return}if(g.i>=0){S.lights[g.i].h=+clamp(g.h-(y-g.y)/g.k,.2,3.2).toFixed(2);touch('light');sync()}else{orbit.a=g.a-(x-g.x)*.45;orbit.e=clamp(g.e+(y-g.y)*.3,2,80);dirty.set=1;kick()}};
 cv.onpointerup=cv.onpointercancel=()=>{if(g&&g.i>=0)store();g=null};
 cv.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.shiftKey)return;e.preventDefault();orbit.d=clamp((orbit.d||6)*(1+e.deltaY*.001),2.5,14);dirty.set=1;kick()},{passive:false})}

/* ---------- controls ---------- */
const TABS=[['setups','Setups'],['lights','Lights'],['natural','Place and daylight'],['camera','Camera'],['subject','Person and pose']];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let C={};// live controls: id -> {get, fmt}
const rng_=(id,label,min,max,step,get,set,fmt,k)=>{C[id]={get,set,fmt,k,t:'r'};return`<label class="f"><span>${label}<b id="${id}-v">${esc(fmt(get()))}</b></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${get()}"></label>`};
const list=(id,label,arr,get,set,fmt,k)=>rng_(id,label,0,arr.length-1,1,()=>{const v=get();return arr.reduce((b,a,i)=>Math.abs(Math.log(a/v))<Math.abs(Math.log(arr[b]/v))?i:b,0)},i=>set(arr[i]),i=>fmt(arr[i]),k);
const pick=(id,label,opts,get,set,k,re)=>{C[id]={get,set,k,re,t:'s'};return`<label class="f"><span>${label}</span><select id="${id}">${Object.entries(opts).map(([v,n])=>`<option value="${v}"${v==get()?' selected':''}>${esc(n.n||n)}</option>`).join('')}</select></label>`};
const chk=(id,label,get,set,k,re)=>{C[id]={get,set,k,re,t:'c'};return`<label class="c"><input type="checkbox" id="${id}"${get()?' checked':''}>${label}</label>`};
const seg=(id,label,opts,get,set,k)=>{C[id]={get,set,k,re:1,t:'b'};return`<div>${label?`<div class="lab">${label}</div>`:''}<div class="seg" id="${id}" role="group" aria-label="${label||id}">${Object.entries(opts).map(([v,n])=>`<button data-v="${v}" aria-pressed="${v==get()}">${n.n||n}</button>`).join('')}</div></div>`};
const signed=v=>(v>0?'+':v<0?'−':'')+Math.abs(v),powN=p=>p>=-.05?'Full':'1/'+[1,1.3,1.6,2,2.5,3.2,4,5,6.4,8,10,13,16,20,25,32,40,50,64,80,100,128,160,200,256][Math.round(-p*3)],lr=(v,a,b)=>v?Math.abs(v)+'° '+(v>0?a:b):'0°';
let fil='all';
// what a reflected-light meter would get wrong on this skin; the page itself meters the light falling on the face
const spot=()=>{const v=Math.log2(reflect(toneOf(S))/.18),n=Math.abs(v).toFixed(1);return'Meter the light falling on the face and the exposure is right for every skin tone. '+(Math.abs(v)<.15?'A spot reading off this skin would also be about right.':`A spot reading off this skin would come out about ${n} ${n==='1.0'?'stop':'stops'} too ${v>0?'dark, so open up':'bright, so close down'} by that much.`)};
const swatches=()=>{const t=toneOf(S);document.querySelectorAll('[data-tone]').forEach(b=>b.setAttribute('aria-pressed',Math.abs(t-b.dataset.tone)<.05));if($('spot'))$('spot').textContent=spot()};
const P={
 setups(){const m=s=>fil==='all'||(fil==='head'?s.c==='head':fil==='full'?s.c==='full':fil==='out'?s.s.env==='out':fil==='nat'?s.natural:1);
  return seg('fil','',{all:'All',head:'Headshot',full:'Full body',out:'Outdoors',nat:'Natural light only'},()=>fil,v=>fil=v,['none'])+`<div class="cards" id="cards">${SETUPS.filter(m).map(s=>`<button data-s="${s.id}" aria-pressed="${S.setup===s.id}"><img src="thumbs/${s.id}.jpg" alt="" loading="lazy"><span>${s.n}</span></button>`).join('')}</div>
  <div class="row" style="justify-content:space-between"><h2 style="font-size:22px">Your looks</h2><button id="keep">Save this look</button></div>${saved.length?`<div class="cards" id="mine">${saved.map((s,i)=>`<div class="mine"><button data-m="${i}"><img alt="" src="${/^data:image\/jpeg;base64,[\w+/=]+$/.test(s.img)?s.img:''}"><span>${esc(s.n)}</span></button><button data-x="${i}" aria-label="Delete ${esc(s.n)}">×</button></div>`).join('')}</div>`:'<p class="soft">Saved looks stay in this browser only.</p>'}`},
 lights(){const l=S.lights[sel],f=l.kind==='flash',r=l.kind==='refl',x=touch=>['light'];const set=k=>v=>{l[k]=v};
  return`<div class="row"><div class="seg" id="which" role="group" aria-label="Light">${IDN.map((n,i)=>`<button data-v="${i}" aria-pressed="${sel===i}"><i class="dot" style="--k:${IDCOL[i]}"></i>Light ${n}${S.lights[i].on?'':', off'}</button>`).join('')}</div>${chk('l-on','Switched on',()=>l.on,v=>l.on=v,x(),1)}</div>
  <div class="grid">${seg('l-kind','Kind',{flash:'Flash',led:'LED',refl:'Reflector'},()=>l.kind,v=>{l.kind=v;l.type={flash:'s200',led:'l150',refl:'white'}[v];if(v!=='refl'&&!MOD[l.mod])l.mod='octa'},x())}
  ${pick('l-type',f?'Flash unit':r?'Surface':'LED unit',f?FLASH:r?REFL:LED,()=>l.type,set('type'),x())}
  ${r?'':pick('l-mod','Modifier',MOD,()=>l.mod,set('mod'),x())}
  ${f?rng_('l-pow','Power',-8,0,.333,()=>l.pow,v=>l.pow=v,powN,x()):r?'':rng_('l-pct','Power',0,100,1,()=>Math.round(Math.sqrt(l.pct/100)*100),v=>l.pct=Math.max(.2,v*v/100),v=>{const p=v*v/100;return(p<10?p.toFixed(1):Math.round(p))+'%'},x())}
  ${l.kind==='led'?rng_('l-k','Colour temperature',2700,6500,100,()=>l.k,set('k'),v=>v+' K',x()):''}
  ${rng_('l-az','Direction',-180,180,1,()=>l.az,set('az'),v=>v===0?'At the camera':Math.abs(v)>=178?'Behind':lr(v,'right','left'),x())}
  ${rng_('l-d','Distance',.45,6,.05,()=>l.d,set('d'),v=>(+v).toFixed(2)+' m',x())}
  ${rng_('l-h','Height',.2,3.2,.05,()=>l.h,set('h'),v=>(+v).toFixed(2)+' m',x())}
  ${r?'':pick('l-gel','Gel',GEL,()=>l.gel,set('gel'),x())}
  ${pick('l-aim','Points at',{face:'Face',body:'Middle of the body',bg:'Background'},()=>l.aim,set('aim'),x())}
  ${r?'':chk('l-grid','Grid, to keep light off the background',()=>l.grid,set('grid'),x())}</div>
  ${r?'<p class="soft">A reflector makes no light of its own. It returns what falls on it, so place it where another light, the sun or the window can reach it.</p>':''}`},
 natural(){const o=S.env==='out',n=S.nat;return seg('env','Where',{out:'Outdoors',in:'Indoors'},()=>S.env,v=>{S.env=v;S.nat=v==='out'?{kind:'golden',az:150,el:null,dist:2}:{kind:'window',az:-68,el:null,dist:1.6};S.bg=v==='out'?9:3;if(v==='out'){S.paper='grey';S.wb=5400}else{S.paper='none';S.wb=5800}},[])+`<div class="grid">
  ${pick('n-kind',o?'Daylight':'Room light',o?OUTN:INN,()=>n.kind,v=>{n.kind=v;n.el=null;if(o){S.wb={noon:5400,golden:5200,cloud:6200,shade:7000,blue:4800,night:3900}[v]}else S.wb={window:5900,winsun:5400,evening:3600,dark:5600}[v]},[],1)}
  ${o&&(n.kind==='noon'||n.kind==='golden')?rng_('n-az','Sun direction',-180,180,1,()=>n.az,v=>n.az=v,v=>v===0?'Behind the camera':Math.abs(v)>=178?'Behind the subject':lr(v,'right','left'),['light'])+rng_('n-el','Sun height',2,75,1,()=>n.el??OUTN[n.kind].el,v=>n.el=v,v=>v+'°',['light']):''}
  ${o&&n.kind==='shade'?rng_('n-az','Open sky direction',-180,180,1,()=>n.az,v=>n.az=v,v=>v===0?'Behind the camera':lr(v,'right','left'),['light']):''}
  ${!o&&(n.kind==='window'||n.kind==='winsun')?rng_('n-az','Window direction',-180,180,1,()=>n.az,v=>n.az=v,v=>v===0?'Behind the camera':Math.abs(v)>=178?'Behind the subject':lr(v,'right','left'),['scene','light'])+rng_('n-dist','Subject to window wall',1,4,.1,()=>n.dist,v=>n.dist=v,v=>(+v).toFixed(1)+' m',['scene','light']):''}
  ${o?pick('season','Season',{summer:'Summer',fall:'Fall',winter:'Winter, snow'},()=>S.season,v=>S.season=v,['scene','light']):pick('paper','Backdrop',{none:'None, show the room',white:'White paper',grey:'Grey paper',black:'Black paper',blue:'Slate blue paper',olive:'Olive paper',rose:'Rose paper'},()=>S.paper,v=>S.paper=v,['scene','light'])}
  ${rng_('bg',o?'Trees behind the subject':'Background distance',o?2:.5,o?30:6,o?.5:.1,()=>S.bg,v=>S.bg=v,v=>(+v).toFixed(1)+' m',['scene','light'])}
  ${o||S.paper==='none'?chk('strings',o?'Lamps and string lights on':'Fairy lights on the back wall',()=>S.strings,v=>S.strings=v,['light']):''}</div>`},
 camera(){return`<div class="grid">${pick('frame','Framing',FRAME,()=>S.frame,v=>{S.frame=v;S.camD=+fitDist(S).toFixed(2);S.camH=null},['scene','pose'])}
  ${seg('vert','Hold the camera',{1:'Vertical',0:'Horizontal'},()=>S.vert?1:0,v=>{S.vert=v==1;reframe()},['scene','pose'])}
  ${list('focal','Lens',FOC,()=>S.focal,v=>{S.focal=v;reframe()},v=>v+' mm',['scene','pose'])}
  ${list('f','Aperture',STOPS,()=>S.f,v=>{S.f=v;S.fmax=Math.min(1.4,v)},v=>'f/'+v,['light'])}
  ${list('shutter','Shutter',SHUT,()=>S.shutter,v=>S.shutter=v,v=>'1/'+v,['light'])}
  ${S.auto?rng_('ev','Exposure compensation',-3,3,.333,()=>S.ev,v=>S.ev=+(+v).toFixed(2),v=>signed(Math.round(v*3)/3===0?0:+(+v).toFixed(1))+' EV',['light']):list('iso','ISO',ISOS,()=>S.iso,v=>S.iso=v,v=>v,['light'])}
  ${rng_('wb','White balance',2500,9000,100,()=>S.wb,v=>S.wb=v,v=>v+' K',['light'])}
  ${rng_('camD','Camera distance',.6,16,.05,()=>S.camD,v=>S.camD=v,v=>(+v).toFixed(2)+' m',['scene','pose'])}
  ${rng_('camH','Camera height',.2,2.4,.05,()=>S.camH??D?.cam.eye[1]??1.5,v=>S.camH=v,v=>(+v).toFixed(2)+' m',['pose'])}
  ${pick('blades','Aperture blades',{0:'Round',9:'9 blades',7:'7 blades',5:'5 blades'},()=>S.blades,v=>S.blades=+v,['light'])}
  ${pick('crop','Sensor',{1:'Full frame',1.5:'APS-C',2:'Micro Four Thirds'},()=>S.crop,v=>{S.crop=+v;reframe()},['scene','pose'])}
  ${pick('nd','ND filter',{0:'None',3:'3 stops',6:'6 stops'},()=>S.nd,v=>S.nd=+v,['light'])}</div>
  <div class="grid">${chk('auto','Auto ISO keeps the brightness steady',()=>S.auto,v=>{if(!v&&D)S.iso=ISOS.reduce((a,b)=>Math.abs(Math.log(b/D.iso))<Math.abs(Math.log(a/D.iso))?b:a);S.auto=v},['light'],1)}${chk('keep','Move the camera to keep the framing when the lens changes',()=>S.keep,v=>S.keep=v,['light'])}${chk('hss','High-speed sync',()=>S.hss,v=>S.hss=v,['light'])}${chk('zeb','Stripes on blown highlights',()=>S.zeb,v=>S.zeb=v,['light'])}</div>`},
 subject(){const ps=k=>`<div class="poses" data-k="${k}">${Object.entries(POSES).filter(([,p])=>p.for===k||p.for==='both').map(([id,p])=>`<button data-p="${id}" aria-pressed="${S.pose===id}">${p.n}</button>`).join('')}</div>`;
  return`<div><div class="lab" id="whol">Person</div><div class="cards who" role="group" aria-labelledby="whol">${Object.entries(PEOPLE).map(([id,p])=>`<button data-who="${id}" aria-pressed="${S.person===id}"><img src="thumbs/p-${id}.jpg" alt="" loading="lazy"><span>${p.n}</span></button>`).join('')}</div></div>
  <div><div class="lab" id="tonel">Skin tone, for any person</div><div class="tones" role="group" aria-labelledby="tonel">${MONK.map((h,i)=>`<button data-tone="${i+1}" style="--t:${h}" aria-label="Skin tone ${i+1} of 10" aria-pressed="${Math.abs(toneOf(S)-i-1)<.05}"></button>`).join('')}</div></div>
  <div class="grid">${rng_('tone','Fine-tune',1,10,.1,()=>toneOf(S),v=>{S.tone=v;S.own=true},v=>(+v).toFixed(1),['light'])}${rng_('under','Undertone',-1,1,.1,()=>S.under,v=>{S.under=v;S.own=true},v=>Math.abs(v)<.05?'Neutral':(v<0?'Rosy ':'Golden ')+Math.round(Math.abs(v)*100)+'%',['light'])}</div>
  <p class="note" id="spot">${spot()}</p>
  ${chk('own','Keep this person and skin tone when I pick another setup',()=>S.own,v=>S.own=v,['light'])}<div><div class="lab">Headshot poses</div>${ps('head')}</div><div><div class="lab">Full body poses</div>${ps('full')}</div><p class="note">${POSES[S.pose].tip}</p>
  <div class="grid">${rng_('turn','Body turn',-180,180,1,()=>S.turn,v=>S.turn=v,v=>lr(v,'to camera right','to camera left'),['pose'])}${rng_('face','Face turn',-90,90,1,()=>S.face,v=>S.face=v,v=>v?lr(v,'right','left'):'To the camera',['pose'])}${rng_('tilt','Head tilt',-20,20,1,()=>S.tilt,v=>S.tilt=v,v=>lr(v,'right','left'),['pose'])}${rng_('chin','Chin',-20,20,1,()=>S.chin,v=>S.chin=v,v=>v?Math.abs(v)+'° '+(v>0?'down':'up'):'Level',['pose'])}${chk('look','Eyes on the camera',()=>S.look,v=>S.look=v,['pose'])}</div>`}
};
function render(){C={};$('tabs').innerHTML=TABS.map(([k,n])=>`<button role="tab" id="t-${k}" data-t="${k}" aria-selected="${tab===k}">${n}</button>`).join('');$('panel').setAttribute('aria-labelledby','t-'+tab);$('panel').innerHTML=(P[tab]||P.setups)();}
function sync(){for(const id in C){const c=C[id],e=$(id);if(c.t==='r'&&e){const v=c.get();if(document.activeElement!==e||+e.value!==+v)e.value=v;$(id+'-v').textContent=c.fmt(v)}}}
{let live=null;const pn=$('panel');
 pn.addEventListener('input',e=>{const c=C[e.target.id];if(!c||c.t!=='r')return;if(live!==e.target.id){live=e.target.id;snap()}const skin=e.target.id==='tone'||e.target.id==='under';if(!skin)delete S.setup;c.set(+e.target.value);$(e.target.id+'-v').textContent=c.fmt(+e.target.value);touch(...(c.k&&c.k.length?c.k:['light']));if(e.target.id==='focal')sync();if(skin){swatches();$('own').checked=S.own}});
 pn.addEventListener('change',e=>{const c=C[e.target.id];if(!c)return;live=null;if(c.t==='r'){store();return}snap();c.set(c.t==='c'?e.target.checked:e.target.value);if(c.re||c.t==='s'){const id=e.target.id;render();$(id)?.focus({preventScroll:true})}after(c.k||[])});
 pn.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.s){const s=SETUPS.find(x=>x.id===d.s);snap();const st=setupState(s);if(S.own)for(const k of['person','tone','under','own'])st[k]=S[k];apply(st);$('panel').querySelector(`[data-s="${d.s}"]`)?.focus({preventScroll:true});return}
  if(d.who){if(d.who===S.person)return;snap();S.person=d.who;S.own=true;person();render();$('panel').querySelector(`[data-who="${d.who}"]`)?.focus({preventScroll:true});after(['light']);return}
  if(d.tone){snap();S.tone=+d.tone;S.own=true;sync();swatches();$('own').checked=true;after(['light']);return}
  if(d.p){snap();const p=POSES[d.p];S.pose=d.p;S.turn=p.turn;if(p.for==='full'&&S.frame==='head'){S.frame='full';S.camD=+fitDist(S).toFixed(2);S.camH=null}if(p.for==='head'&&S.frame==='full'){S.frame='head';S.camD=+fitDist(S).toFixed(2);S.camH=null}render();$('panel').querySelector(`[data-p="${d.p}"]`)?.focus({preventScroll:true});after([]);return}
  if(d.m!=null){snap();const s=saved[+d.m];if(ok(s.S))apply(merge(s.S));return}
  if(d.x!=null){saved.splice(+d.x,1);keepSaved();render();return}
  if(b.id==='keep'){const t=document.createElement('canvas'),p=$('photo');t.width=224;t.height=280;const k=Math.max(224/p.width,280/p.height);t.getContext('2d').drawImage(p,(224-p.width*k)/2,(280-p.height*k)/2,p.width*k,p.height*k);const s=SETUPS.find(x=>x.id===S.setup);saved.unshift({n:`${s?s.n:D.key?D.key.name:'Look'}, ${S.focal} mm f/${S.f}`,img:t.toDataURL('image/jpeg',.8),S:clone(S)});saved=saved.slice(0,24);keepSaved();render();return}
  const g=b.closest('.seg');if(!g)return;if(g.id==='which'){sel=+d.v;if(!S.lights[sel].on)act(()=>S.lights[sel].on=true,'light');render();store();touch('light');return}
  const c=C[g.id];if(c){if(c.k&&c.k[0]==='none'){c.set(d.v);render();return}snap();c.set(d.v);render();$('panel').querySelector(`#${g.id} [data-v="${d.v}"]`)?.focus();after(c.k||[])}});}
const keepSaved=()=>{try{localStorage.setItem(KEY+'-saved',JSON.stringify(saved))}catch{}};
$('tabs').onclick=e=>{const b=e.target.closest('[data-t]');if(b){tab=b.dataset.t;render();store();$('t-'+tab).focus()}};
$('tabs').onkeydown=e=>{const i=TABS.findIndex(t=>t[0]===tab),n={ArrowRight:i+1,ArrowLeft:i-1}[e.key];if(n!=null){tab=TABS[(n+TABS.length)%TABS.length][0];render();$('t-'+tab).focus();store()}};

/* ---------- readouts ---------- */
const ratioN=r=>r>=15.5?'over 16:1':(r<9.5?r.toFixed(r<3?1:0):Math.round(r))+':1',cm=m=>m===Infinity?'to infinity':m<1?(m*100).toFixed(m<.1?1:0)+' cm':m.toFixed(1)+' m';
const WHY={Butterfly:'The key is over the lens, so the shadow falls straight under the nose.',Loop:'The nose shadow points down to one side without touching the cheek shadow.',Rembrandt:'The far cheek falls into shadow, leaving a small lit triangle under the eye.',Split:'The key is level with the ear, so half the face goes dark.','Flat, on axis':'The key is at the camera, so there is little shadow to shape the face. Raise it for butterfly.','Low side light':'The key is to the side but not above the eyes. Raise it to bring the nose shadow down.','Lit from below':'The key is below the face and throws shadows upwards. Raise it unless you want that.',Backlit:'The strongest light is behind the subject. Expect a dark face unless something fills it from the front.'};
function ui(){const c=D.cam,k=D.key,on=D.ls.map((l,i)=>l?i:-1).filter(i=>i>=0);
  $('exif').textContent=`${S.focal} mm, f/${S.f}, 1/${S.shutter} s, ISO ${D.isoN}`;const m=clamp(D.meter,-3.3,3.3);$('needle').setAttribute('transform',`translate(${110+m*32} 0)`);$('metert').textContent=Math.abs(D.meter)<.17?'On meter':(D.meter>0?'+':'−')+Math.abs(D.meter).toFixed(1)+' stops';$('meter').setAttribute('aria-label','Light meter: '+$('metert').textContent);
  const sl=D.lv,tot=sl.reduce((a,b)=>a+b,0),share=v=>{const p=v/Math.max(tot,1e-9);return p<.01?'under 1%':Math.round(p*100)+'% of face light'};
  document.querySelectorAll('#solo button').forEach((b,i)=>{const o=i<3?S.lights[i].on:true;b.classList.toggle('off',!o);b.querySelector('b').innerHTML=i<3?`<i class="dot" style="--k:${IDCOL[i]}"></i>Light ${IDN[i]}`:`<i class="dot" style="--k:#e88b1a"></i>${S.env==='out'?'Daylight':'Room'}`;b.querySelector('small').textContent=o?share(sl[i]):'Off'});
  const out=[];const say=(t)=>{if(out.length<2)out.push(t)};
  D.ls.forEach((l,i)=>{if(!l||l.shape===2&&Math.abs(S.lights[i].az-S.camAz)<14)return;const d=V3.sub(l.P,c.eye),z=V3.dot(d,c.f);if(z>.1&&Math.abs(V3.dot(d,c.r)*c.fx/z)<1+l.hw*c.fx/z*.7&&Math.abs(V3.dot(d,c.u)*c.fy/z)<1+l.hh*c.fy/z*.7)say(`Light ${IDN[i]} is inside your frame. The picture leaves it out, but on a real shoot you would have to move it or retouch it.`)});
  if(D.band&&D.ls.some(l=>l&&l.flash))say('The shutter is faster than the flash sync speed of 1/250, so part of the frame misses the flash. Turn on high-speed sync or slow down.');
  else if(D.hss&&D.ls.some(l=>l&&l.flash))say(`High-speed sync at 1/${S.shutter} costs about ${Math.log2(1/(.42*250/S.shutter)).toFixed(1)} stops of flash power.`);
  if(S.auto&&D.iso<=100&&D.meter>S.ev+.4)say(`Even at ISO 100 this is ${(D.meter-S.ev).toFixed(1)} stops too bright. Use a faster shutter, a smaller aperture or an ND filter.`);
  if(S.auto&&D.iso>=12800&&D.meter<S.ev-.4)say('There is not enough light here, even at ISO 12800. Add a light, open the aperture or slow the shutter.');
  const dof=D.farD-D.near;if(S.frame==='head'&&dof<.035)say(`Only ${cm(dof)} is in focus. If the face is turned, one eye will be soft, so focus on the near one.`);
  $('facts').innerHTML=`<div><b>${k?k.name:'Even light'}</b>${k&&k.bs?k.bs+' lighting':'lighting pattern'}</div><div><b>${ratioN(D.ratio)}</b>bright cheek to dark cheek, ${Math.log2(D.ratio).toFixed(1)} stops</div><div><b>${cm(dof)}</b>in focus, front to back</div><div><b>${Math.round(D.disc*100)}%</b>of frame height, blur disc of a light at the background</div><p>${k?WHY[k.name]:'No single light leads, so the face has soft, even light with little direction.'} ${out.join(' ')}</p>`}
$('copy').onclick=async()=>{const s=SETUPS.find(x=>x.id===S.setup),b=$('copy');const t=[`Portrait lighting setup${s?': '+s.n:''}`,`Place: ${S.env==='out'?'outdoors':'indoors'}, ${natName().toLowerCase()}. Background ${S.bg.toFixed(1)} m behind the subject.`,`Camera: ${$('exif').textContent}, white balance ${S.wb} K, ${S.camD.toFixed(1)} m from the subject, ${D.cam.eye[1].toFixed(1)} m high${S.hss?', high-speed sync':''}${S.nd?`, ${S.nd}-stop ND`:''}.`,...S.lights.map((l,i)=>l.on?`Light ${IDN[i]}: ${lightName(i)}${l.kind==='refl'?'':', '+MOD[l.mod].n+(l.grid?' with grid':'')+', '+(l.kind==='flash'?powN(l.pow)+' power':l.pct.toFixed(1)+'% at '+l.k+' K')+(l.gel!=='none'?', '+GEL[l.gel].n:'')}. ${l.az===0?'In line with the camera':Math.abs(l.az)+'° to camera '+(l.az>0?'right':'left')}, ${l.d.toFixed(1)} m away, ${l.h.toFixed(1)} m high.`:'').filter(Boolean),`Subject: ${PEOPLE[S.person].n.toLowerCase()}, skin tone ${toneOf(S).toFixed(1)} of 10 on the Monk scale.`,`Pose: ${POSES[S.pose].n}. ${POSES[S.pose].tip}`,`Pattern: ${D.key?D.key.name+(D.key.bs?', '+D.key.bs:''):'even light'}, ratio ${ratioN(D.ratio)}.`].join('\n');
  try{await navigator.clipboard.writeText(t);b.textContent='Copied'}catch{b.textContent='Copying was blocked'}setTimeout(()=>b.textContent='Copy setup notes',1800)};

/* ---------- start ---------- */
$('ticks').innerHTML=[...Array(19)].map((_,i)=>`<path d="M${14+i*10.667} ${i%3?6:0}V12" stroke-width="${i===9?3:1.4}"/>`).join('');
$('solo').innerHTML=[0,1,2,3].map(i=>`<button id="solo${i}"><canvas width="160" height="200"></canvas><span><b></b><small style="font-size:inherit"></small></span></button>`).join('');
$('solo').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=+b.id.slice(4);if(i<3){sel=i;if(!S.lights[i].on)act(()=>S.lights[i].on=true,'light');tab='lights'}else tab='natural';render();store();touch('light')};
photoCtx=$('photo').getContext('2d',{alpha:false});setCtx=$('set').getContext('2d',{alpha:false});soloCtx=[0,1,2,3].map(i=>$('solo'+i).querySelector('canvas').getContext('2d',{alpha:false}));
render();
const boot=()=>{const cv=document.createElement('canvas');cv.width=cv.height=64;cv.addEventListener('webglcontextlost',e=>{e.preventDefault();E=null;for(const k in people)delete people[k];who=scene=prop=gear=null;scKey=propKey='';setTimeout(start,600)});return new Engine(cv)};
function start(){try{E=boot()}catch(e){console.error(e);$('load').hidden=false;$('loadt').textContent='This browser cannot run the 3D view. Try a current version of Chrome, Safari, Edge or Firefox with hardware acceleration on.';$('loadb').parentNode.hidden=true;return}person()}
new ResizeObserver(()=>{if(D&&E){size();dirty.light=1;kick()}}).observe($('photobox'));new ResizeObserver(()=>{if(D&&E){dirty.light=1;kick()}}).observe($('top'));
new MutationObserver(()=>{if(D&&who)drawTop()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>D&&who&&drawTop());document.fonts?.ready.then(()=>D&&who&&drawTop());
self.sim={get S(){return S},get D(){return D},get who(){return who},get E(){return E},apply:s=>{self.SIMDONE=0;apply(merge(s))},setup:id=>{self.SIMDONE=0;apply(setupState(SETUPS.find(s=>s.id===id)))},tab:t=>{tab=t;render()},orbit};
start();
}
