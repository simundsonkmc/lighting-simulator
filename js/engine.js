// Turns the state into light levels, then renders by averaging many samples of every light's surface and of the lens opening.
const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],DEG=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),fr=v=>v-Math.floor(v);
function kelvin(K){const t=K/100,L=Math.log,c=v=>Math.pow(clamp(v,0,255)/255,2.2);const r=t<=66?255:329.7*Math.pow(t-60,-.1332),g=t<=66?99.47*L(t)-161.12:288.12*Math.pow(t-60,-.0755),b=t>=66?255:t<=19?0:138.52*L(t-10)-305.04;return[c(r),c(g),Math.max(.004,c(b))]}
const tint=(K,wb)=>{const a=kelvin(K),b=kelvin(wb),c=a.map((v,i)=>v/b[i]),l=lum(c);return c.map(v=>v/l)};
const SYNC=1/250,FEET=[0,0,0];

function derive(S,who,room){
  const D={room},vert=S.vert,sh=(vert?.036:.024)/S.crop,sw=(vert?.024:.036)/S.crop,F=S.focal/1000,N=S.f,t=1/S.shutter;
  const seat=who?who.top/ (who.H||1.7):1,hf=FRAME[S.frame].h*(who?who.k:1);
  // aim: eyes sit on the upper third for close framing; whole figure centred for full body
  const ey=who?who.eyeMid:[0,1.6,0],top=who?who.top:1.72;
  let aimY=S.frame==='full'?Math.max(top/2+.02,.6):S.frame==='head'?ey[1]-hf*.10:S.frame==='half'?ey[1]-hf*.23:ey[1]-hf*.30;
  const ax=S.frame==='full'?0:ey[0],az=S.frame==='full'?0:ey[2],aim=[ax,aimY,az];
  const dist=S.camD,a=S.camAz*DEG,eye=[Math.sin(a)*dist,Math.max(.15,S.camH==null?(S.frame==='full'?1.05:S.frame==='three'?1.25:ey[1]):S.camH),Math.cos(a)*dist],f=V3.norm(V3.sub(aim,eye)),[r,u]=V3.basis(f);
  const cam=D.cam={eye,f,r,u,fx:2*F/sw,fy:2*F/sh,vert,s:Math.max(.3,V3.dot(V3.sub(ey,eye),f)),A:F/N,F,sh,sw,aim,hf};
  // light levels: 1.0 is a correct incident reading
  const E=S.env==='out'?OUTN[S.nat.kind]:INN[S.nat.kind];let iso=S.iso;const wb=S.wb,ls=D.ls=[null,null,null],face=who?who.faceP:[0,1.55,.1];D.face=face;
  const flashK=t<SYNC*.98?(S.hss?.42*t/SYNC:1):1;D.band=t<SYNC*.98&&!S.hss?clamp(1-t/SYNC,0,1):0;D.hss=t<SYNC*.98&&S.hss;
  const cont=t/200/(N*N)*2**-S.nd,fl=flashK/200/(N*N)*2**-S.nd; // times ISO
  D.nat={k:E};const nat=D.nat;
  if(S.env==='out'){const el=(S.nat.el??E.el)*DEG,az=S.nat.az*DEG,fade=E.sun?clamp((S.nat.el??E.el)/E.el,.15,1.3):1;nat.dir=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)];nat.sun=V3.mul(tint(E.k,wb),E.sun*cont*fade);nat.sky=V3.mul(tint(E.sk,wb),E.sky*cont);
    const g=SEASON[S.season],eh=V3.add(V3.mul(nat.sun,Math.max(0,nat.dir[1])),nat.sky);nat.gnd=eh.map((v,i)=>v*(g.snow?.78:(g.g1[i]+g.g2[i])*.5));
    if(S.nat.kind==='shade'){nat.sunB=V3.mul(tint(5400,wb),26000*cont);nat.skyB=V3.mul(tint(6500,wb),14000*cont)}else{nat.sunB=nat.sun;nat.skyB=nat.sky}}
  else{nat.win=null;nat.sky=V3.mul(tint(E.rk,wb),E.room*cont);nat.gnd=V3.mul(nat.sky,.0);nat.sun=[0,0,0];nat.dir=[0,1,0];nat.sunB=[0,0,0];nat.skyB=nat.sky}
  // our three lights
  let bounce=[0,0,0];
  S.lights.forEach((l,i)=>{if(!l.on)return;const az=l.az*DEG,P=[Math.sin(az)*l.d,l.h,Math.cos(az)*l.d];
    if(S.env==='in'&&D.room){P[0]=clamp(P[0],D.room.L+.2,D.room.R-.2);P[2]=clamp(P[2],D.room.B+.2,D.room.F-.2)}
    const tgt=l.aim==='body'?[0,top*.6,0]:l.aim==='bg'?[0,1.3,-S.bg]:face,Nn=V3.norm(V3.sub(tgt,P)),[U,V]=V3.basis(Nn),o=ls[i]={P,N:Nn,kind:l.kind,mod:l.mod,i};
    if(l.kind==='refl'){Object.assign(o,{U:V3.mul(U,-1),V,hw:.4,hh:.6,shape:0,depth:.03,m:REFL[l.type].m,flash:0,refl:REFL[l.type].r,X:[0,0,0]});return}
    const M=MOD[l.mod];Object.assign(o,{U,V,hw:M.w/2,hh:M.h/2,shape:M.s,depth:M.d,m:l.grid?11:M.m,flash:l.kind==='flash'?1:0});
    let I;if(l.kind==='flash'){const g=FLASH[l.type].gn;I=2.5*g*g*2**(l.pow-M.loss)*fl}else I=LED[l.type].cd*l.pct/100*2**-M.loss*cont;if(l.grid)I*=.8;
    const G=GEL[l.gel];let c=G.c?G.c.map((v,j)=>v*(l.kind==='flash'?1:1)):tint(l.kind==='flash'?(G.k||5600):(G.k?1/(1/l.k+1/G.k-1/5600):l.k),wb);if(G.k)I*=.8;if(G.c)I*=.45;
    o.X=V3.mul(c,I);if(S.env==='in')bounce=V3.mad(bounce,o.X,(S.nat.kind==='dark'?.004:.05)/(o.m+1))});
  if(S.env==='in'&&D.room){const w=D.room.win;nat.win=w;const L=E.lum*w.hw*w.hh*4*(S.paper!=='none'&&D.room.side==='B'?0:1);nat.winX=V3.mul(tint(E.k,wb),L*cont);
    if(E.sun&&L){const q=V3.norm(V3.add(V3.add(V3.mul(w.n,-1),[0,.40,0]),V3.mul(w.u,.14)));nat.dir=q;nat.sun=V3.mul(tint(5200,wb),E.sun*cont)}
    nat.sky=V3.add(nat.sky,bounce);nat.skyB=nat.sky;nat.gnd=V3.mul(nat.sky,.12)}
  // irradiance from every source at a point, facing n (or a dome facing n)
  const src=D.src=(p,n,dome,skip)=>{const out=[];const q=(c,w=.04)=>dome?.5+.5*c:Math.max(0,(c+w)/(1+w));
    ls.forEach((o,i)=>{if(!o||i===skip){out.push([0,0,0]);return}const d=V3.sub(o.P,p),d2=V3.dot(d,d)+o.hw*o.hh*.6,L=V3.norm(d),c=Math.max(0,-V3.dot(L,o.N));out.push(V3.mul(o.X,Math.pow(c,o.m)/d2*q(V3.dot(L,n),Math.min(.6,.04+Math.sqrt(o.hw*o.hh)/Math.sqrt(d2)*.7))))});
    let s=nat.sun;if(S.env==='in'&&lum(s)>0){const w=nat.win,dn=V3.dot(nat.dir,w.n),k=dn?V3.dot(V3.sub(w.c,p),w.n)/dn:-1,h=V3.sub(V3.mad(p,nat.dir,k),w.c);if(k<0||Math.abs(V3.dot(h,w.u))>w.hw||Math.abs(h[1])>w.hh)s=[0,0,0]}
    let nn=V3.mul(s,q(V3.dot(nat.dir,n)));if(nat.win){const w=nat.win,d=V3.sub(w.c,p),d2=V3.dot(d,d)+1,L=V3.norm(d);nn=V3.add(nn,V3.mul(nat.winX,Math.max(0,-V3.dot(L,w.n))/d2*q(V3.dot(L,n),.3)))}
    if(S.env==='out'&&S.nat.kind==='shade'){const fz=[Math.sin(S.nat.az*DEG)*.8,.6,Math.cos(S.nat.az*DEG)*.8];nn=V3.add(nn,V3.mul(nat.sky,.25+.95*q(V3.dot(V3.norm(fz),n))))}else nn=V3.add(nn,V3.mul(nat.sky,S.env==='in'?1:.55+.45*n[1]));
    nn=V3.add(nn,V3.mul(nat.gnd,.5-.5*n[1]));out.push(nn);return out};
  // reflectors only return what falls on them
  ls.forEach((o,i)=>{if(!o||!o.refl)return;const e=src(o.P,o.N,false,i).map((v,j)=>ls[j]&&ls[j].refl?[0,0,0]:v).reduce(V3.add,[0,0,0]),A=o.hw*o.hh*4;o.X=V3.mul(e,o.refl*A/Math.PI)});
  const n=V3.norm(V3.sub(eye,face)),lv=src(face,n,true),tot=lum(lv.reduce(V3.add,[0,0,0]));
  if(S.auto){iso=clamp(2**S.ev/Math.max(tot,1e-12),50,25600);iso=100*2**(Math.round(Math.log2(iso/100)*3)/3);iso=clamp(iso,100,12800)}
  D.isoN=[100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400,8000,10000,12800].reduce((a,b)=>Math.abs(Math.log(b/iso))<Math.abs(Math.log(a/iso))?b:a);
  D.iso=iso;const g=v=>V3.mul(v,iso);ls.forEach(o=>{if(o)o.X=g(o.X)});for(const k of['sun','sky','gnd','sunB','skyB','winX'])if(nat[k])nat[k]=g(nat[k]);
  D.meter=Math.log2(Math.max(1e-6,tot*iso));D.lv=lv.map(v=>lum(v)*iso);D.kE=cont*iso;D.S=S;
  // facial pattern
  if(who){const F0=who.faceF,U0=who.faceU,R0=V3.cross(U0,F0),side=a=>{const v=V3.add(V3.add(V3.mul(F0,Math.cos(a)),V3.mul(R0,Math.sin(a))),V3.mul(U0,.12));return V3.norm(v)};
    const chk=a=>lum(src(face,side(a),false).reduce(V3.add,[0,0,0]));const l=chk(.7),rr=chk(-.7);D.ratio=Math.max(l,rr)/Math.max(1e-6,Math.min(l,rr));
    let best=-1,bk=null;const wn=nat.win&&lum(nat.winX)>0?(()=>{const d=V3.sub(nat.win.c,face),q=V3.dot(d,d);return lum(nat.winX)*Math.max(0,-V3.dot(V3.norm(d),nat.win.n))/(q+1)})():0;
    D.lv.forEach((v,i)=>{let d=null;if(i===3)v=S.env==='out'?lum(nat.sun)*.7:Math.max(wn,0);if(i<3){if(!ls[i]||ls[i].refl)return;d=V3.sub(ls[i].P,face)}else{if(lum(nat.sun)>lum(nat.sky)*.4&&S.env==='out')d=nat.dir;else if(nat.win&&lum(nat.winX)>0)d=V3.sub(nat.win.c,face)}if(d&&v>best){best=v;bk={i,d:V3.norm(d)}}});
    if(bk){const x=V3.dot(bk.d,R0),y=V3.dot(bk.d,U0),z=V3.dot(bk.d,F0);bk.az=Math.atan2(x,z)/DEG;bk.el=Math.asin(clamp(y,-1,1))/DEG;const c=V3.sub(eye,face),caz=Math.atan2(V3.dot(c,R0),V3.dot(c,F0))/DEG;bk.caz=caz;const A=Math.abs(bk.az);
      bk.name=bk.el<-8?'Lit from below':A<13?(bk.el>17?'Butterfly':'Flat, on axis'):A<42?'Loop':A<67?(bk.el>12?'Rembrandt':'Low side light'):A<108?'Split':'Backlit';bk.bs=A<108&&Math.abs(caz)>9?(Math.sign(bk.az)===Math.sign(caz)?'broad':'short'):''}
    D.key=bk}
  // depth of field, on the full sensor the picture uses
  const c=.03/1000/S.crop,Hh=F*F/(N*c)+F,s=cam.s;D.near=s*(Hh-F)/(Hh+s-2*F);D.farD=Hh>s?s*(Hh-F)/(Hh-s):Infinity;const zb=s+S.bg;D.disc=cam.A*F/(s-F)*(zb-s)/zb/sh;
  return D}

const NL=5;
class Engine{
  constructor(cv){this.cv=cv;const gx=this.gx=new GLX(cv),gl=this.gl=gx.gl;this.SM=1024;
    this.sm=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.sm);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.DEPTH_COMPONENT24,this.SM,this.SM,6);const q=(k,v)=>gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,v);
    q(gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);q(gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);q(gl.TEXTURE_MIN_FILTER,gl.LINEAR);q(gl.TEXTURE_MAG_FILTER,gl.LINEAR);q(gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);q(gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    this.smf=[...Array(6)].map((_,i)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,this.sm,0,i);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);return f});
    this.views={};gl.enable(gl.CULL_FACE);gl.disable(gl.CULL_FACE)}
  view(k,w,h,o={}){let v=this.views[k];if(v&&v.w===w&&v.h===h)return v;const gx=this.gx;if(v)['tmp','acc','bg','bl','mix'].forEach(n=>gx.free(v[n]));v=this.views[k]={w,h,n:0,mask:o.mask,o};v.tmp=gx.target(w,h,'h',true);v.acc=gx.target(w,h,gx.f32?'f':'h');if(!o.set){v.bg=gx.target(w,h,'h',true,{mip:1});v.bl=gx.target(Math.ceil(w*.6),Math.ceil(h*.6));v.mix=gx.target(w,h)}v.bgOk=false;return v}
  // everything the shaders need for sample i
  sample(D,S,i){const L={uLP:new Float32Array(15),uLN:new Float32Array(15),uLC:new Float32Array(15),uLO:new Float32Array(15),uLU:new Float32Array(15),uLV:new Float32Array(15),uLK:new Float32Array(20),uLM:new Float32Array(96)},n=D.nat;
    const a=fr(.5+i*.7548776662),b=fr(.5+i*.569840291),put=(k,j,v)=>L[k].set(v,j*3),c=this.focus,R=this.rad;this.lit=[];
    const area=(j,o,X,m,shape)=>{let x=a*2-1,y=b*2-1;if(shape&&shape<4){const t=(shape===2?Math.sqrt(.46+.54*a):shape===3?Math.sqrt(.05+.95*a):Math.sqrt(a)),q=b*6.28319;x=t*Math.cos(q);y=t*Math.sin(q)}const P=V3.mad(V3.mad(o.P,o.U,x*o.hw),o.V,y*o.hh);
      put('uLP',j,P);put('uLO',j,o.P);put('uLN',j,o.N);put('uLC',j,X);put('uLU',j,V3.mul(o.U,1/o.hw));put('uLV',j,V3.mul(o.V,1/o.hh));L.uLK.set([1,m,shape,o.flash||0],j*4);
      const d=V3.sub(c,P),D0=Math.max(.2,V3.len(d)),f=V3.norm(d),[r,u]=V3.basis(f),h=Math.min(1.25,Math.asin(Math.min(.95,R/D0))),k=1/Math.tan(h);this.lit.push([j,M4.mul(M4.persp(k,k,Math.max(.04,D0-R*2.2),D0+R*1.6),M4.view(P,r,u,f))])};
    const dir=(j,d,sz)=>{const[r,u]=V3.basis(V3.mul(d,-1)),q=Math.sqrt(a)*sz,t=b*6.28319;const e=V3.norm(V3.mad(V3.mad(d,r,q*Math.cos(t)),u,q*Math.sin(t))),f=V3.mul(e,-1),[r2,u2]=V3.basis(f);return[e,M4.mul(M4.ortho(R*1.02,.1,R*8),M4.view(V3.mad(c,e,R*4),r2,u2,f))]};
    D.ls.forEach((o,j)=>{if(o)area(j,o,o.X,o.m,o.shape)});
    if(lum(n.sun)>1e-6){const[e,M]=dir(3,n.dir,.0047);put('uLP',3,e);put('uLC',3,n.sun);L.uLK.set([2,0,0,0],12);this.lit.push([3,M])}
    if(n.win&&lum(n.winX)>1e-6){const w=n.win;area(4,{P:w.c,N:w.n,U:w.u,V:w.v,hw:w.hw,hh:w.hh},n.winX,1,4)}else if(n.win){put('uLU',4,V3.mul(n.win.u,1/n.win.hw));put('uLV',4,V3.mul(n.win.v,1/n.win.hh))}
    if(n.win){L.uWinP=n.win.c;L.uWinN=n.win.n}L.uGate=S.env==='in'?1:0;
    // one direction of sky (outdoors) or room (indoors)
    const p=fr(.5+i*.8191725134),q=fr(.5+i*.6710436067),out=S.env==='out',y=out?.02+.98*p:p*2-1,rr=Math.sqrt(1-y*y),t=q*6.28319,d=[rr*Math.cos(t),y,rr*Math.sin(t)];let w=out?2:4;
    if(out){const k=S.nat.kind,az=S.nat.az*DEG,h=d[0]*Math.sin(az)+d[2]*Math.cos(az);if(k==='cloud')w*=(1+2*y)/3*1.28;else if(k==='shade')w*=clamp(.12+1.9*h*(1-y*.3),.05,2);else if(k==='golden'||k==='blue')w*=.75+.6*Math.max(0,h)*(1-y)}
    L.uSkyD=d;L.uSkyC=V3.mul(n.sky,w);const[r3,u3]=V3.basis(V3.mul(d,-1));this.lit.push([5,M4.mul(M4.ortho(R*1.02,.1,R*8),M4.view(V3.mad(c,d,R*4),r3,u3,V3.mul(d,-1)))]);
    for(const[j,M]of this.lit)L.uLM.set(M,j*16);L.uAmb=[0,0,0];L.uGnd=n.gnd;L.uBias=R*.0042;L.uUseSh=1;L.uBand=[0,1,0];return L}
  shadows(who,prop,i){const gl=this.gl,gx=this.gx;gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.2,2);gl.viewport(0,0,this.SM,this.SM);const P=gx.use('depth',{uT:0,uSeed:fr(i*.61803)});
    for(const[j,M]of this.lit){gl.bindFramebuffer(gl.FRAMEBUFFER,this.smf[j]);gl.clear(gl.DEPTH_BUFFER_BIT);gx.set(P,{uM:M,uCut:0});gl.bindVertexArray(who.m.v);gl.drawElements(gl.TRIANGLES,who.opaque,gl.UNSIGNED_SHORT,0);
      gx.set(P,{uCut:1});for(const p of who.parts)if(p.k===2){gx.bind(0,who.tex[p.tex]);gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,p.first*2)}
      if(prop){gx.set(P,{uCut:0});gl.bindVertexArray(prop.v);gl.drawArrays(gl.TRIANGLES,0,prop.count)}}
    gl.disable(gl.POLYGON_OFFSET_FILL)}
  camM(c,v,lens=[0,0],j=[0,0]){const e=V3.mad(V3.mad(c.eye,c.r,lens[0]),c.u,lens[1]);return M4.mul(M4.persp(c.fx,c.fy,.12,1200,lens[0]/c.s,lens[1]/c.s,j[0],j[1]),M4.view(e,c.r,c.u,c.f))}
  mask(L,D,m){if(m==null)return L;const o={...L},c=new Float32Array(L.uLC);for(let j=0;j<5;j++){const on=m===3?j>=3:j===m;if(!on)c.set([0,0,0],j*3)}o.uLC=c;if(m!==3){o.uSkyC=[0,0,0];o.uGnd=[0,0,0];o.uSkyB=[0,0,0];o.uSunB=[0,0,0];o.uPane=[0,0,0];o.uEmis=[0,0,0]}return o}
  common(D,S){const n=D.nat,dusk=S.env==='out'&&(S.nat.kind==='blue'||S.nat.kind==='night'),on=S.strings,k=D.kE,lamp=S.env==='in'&&(S.nat.kind==='evening');const g=S.env==='out'?SEASON[S.season]:null;
    return{uSkyB:n.skyB,uSunB:n.sunB,uSunD:n.dir,uG1:g?g.g1:[0,0,0],uG2:g?g.g2:[0,0,0],uSnow:g?g.snow:0,uTr:g?g.tr:.6,uPane:n.win&&n.winX?V3.mul(n.winX,Math.PI*1.0/(n.win.hw*n.win.hh*4)):[0,0,0],uEmis:V3.mul([1,1,1],S.env==='in'?(lamp?k*900:.12*lum(n.sky)):(dusk||on?k*1500:.4*lum(n.skyB))),
      uKinds:S.env==='out'?[on||dusk?1:0,lum(n.sunB)>0?lum(n.sunB)/Math.max(k,1e-9)*3.2e-4:0,0,0]:[0,0,on?1:0,0],uWarm:lamp?1:0}}
  drawSet(D,C,cam,M,G,o){const gl=this.gl,gx=this.gx,P=gx.use('set',{...G,uM:M,uEye:cam.eye,uFwd:cam.f,uSh:7,uOut:o.out,uFade:o.fade||[90,100],uFace:o.face||[0,0,0,0,0,0,0,0,0]});for(const m of o.m)if(m){gl.bindVertexArray(m.v);gl.drawArrays(gl.TRIANGLES,0,m.count)}}
  drawLeaves(sc,D,cam,M,G,out){const gl=this.gl;if(!sc.leafN)return;this.gx.use('leaf',{...G,uM:M,uEye:cam.eye,uFwd:cam.f,uOut:out});gl.bindVertexArray(sc.leaf.v);gl.drawArraysInstanced(gl.TRIANGLES,0,6,sc.leafN)}
  drawSky(D,S,cam){const gl=this.gl,n=D.nat,d=S.nat.kind,X=n.skyB;const hz={noon:[1.05,1.12,1.2],golden:[2.3,1.45,.85],cloud:[1.15,1.15,1.16],shade:[1.15,1.15,1.15],blue:[1.7,1.05,.85],night:[2.4,1.7,1.2]}[d],zn={noon:[.42,.66,1.05],golden:[.5,.62,.85],cloud:[.95,.97,1],shade:[.6,.8,1.1],blue:[.32,.5,.95],night:[.25,.3,.5]}[d];
    this.gx.use('sky',{uR:cam.r,uU:cam.u,uFwd:cam.f,uTan:[1/cam.fx,1/cam.fy],uZen:X.map((v,i)=>v*zn[i]),uHor:X.map((v,i)=>v*hz[i]),uSunD:d==='blue'?V3.norm([n.dir[0],.02,n.dir[2]]):n.dir,uGlow:d==='golden'?n.sun.map(v=>v*.9):d==='noon'?n.sun.map(v=>v*.12):d==='blue'?[X[0]*2.6,X[1]*1.2,X[2]*.5]:[0,0,0],uCloud:{noon:.7,golden:.55,cloud:.25,shade:.4,blue:.5,night:.1}[d]});this.gx.quad();gl.enable(gl.DEPTH_TEST)}
  drawPerson(who,cam,M,G,i){const gl=this.gl,gx=this.gx,P=gx.use('person',{...G,uM:M,uEye:cam.eye,uSh:7,uT:0,uT2:1,uMix:who.mix,uGain:who.gain,uSeed:fr(i*.61803),uEC:[...who.eyeC[0],...who.eyeC[1]],uEF:[...who.eyeF[0],...who.eyeF[1]]});gl.bindVertexArray(who.m.v);
    for(const p of who.parts){if(p.k===0){gx.bind(1,who.tex[who.D.skin.deep]);gx.bind(0,who.tex[who.D.skin.light])}else gx.bind(0,who.tex[p.tex]);gx.set(P,{uKind:p.k,uTint:p.k===3?[.5,.5,.5]:p.k===1?[.9,.9,.9]:[1,1,1]});gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,p.first*2)}}
  coc(D,h){const c=D.cam;const x=.5*c.A*c.F/(c.s-c.F)*h/c.sh;return[x,c.s,Math.min(h*.24,x),0]}
  iris(S){const wide=clamp(1-Math.log2(S.f/S.fmax)/1.3,0,1);return[S.blades,S.blades?1-wide:0,.3,.34*wide]}
  background(v,D,S,sc){const gl=this.gl,gx=this.gx,c=D.cam,M=this.camM(c,v),C=this.common(D,S);let G=this.mask({...this.sample(D,S,0),...C},D,v.mask);G.uUseSh=0;G.uSkyC=[0,0,0];if(v.mask!=null&&v.mask!==3)G.uKinds=[0,0,0,0];
    G.uBand=[S.vert?1:0,S.vert?v.w:v.h,D.band];
    gx.to(v.bg,true);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(true);
    if(S.env==='out'&&(v.mask==null||v.mask===3)){this.drawSky(D,S,c)}else{gl.clearColor(0,0,0,900);gl.clear(gl.COLOR_BUFFER_BIT)}
    this.drawSet(D,C,c,M,{...G,uAmb:G.uSkyB},{out:1,m:[sc.far]});this.drawLeaves(sc,D,c,M,G,1);
    gx.bind(0,v.bg.t);gl.generateMipmap(gl.TEXTURE_2D);const K=this.coc(D,v.h),I=this.iris(S);gx.to(v.bl);gx.use('blur',{uT:0,uCoc:K,uPx:[1/v.w,1/v.h],uIris:I});gx.quad();
    gx.to(v.mix);gx.bind(0,v.bg.t);gx.bind(1,v.bl.t);gx.use('mixbg',{uT:0,uB:1});gx.quad();
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gx.use('spark',{uM:M,uEye:c.eye,uFwd:c.f,uCoc:K,uRes:[v.w,v.h],uFpx:c.fy*v.h/2,uK:D.kE,uIris:I,uKinds:G.uKinds});gl.bindVertexArray(sc.spark.v);gl.drawArraysInstanced(gl.TRIANGLES,0,6,sc.sparkN);gl.disable(gl.BLEND);v.bgOk=true}
  reset(v){this.gx.to(v.acc,true);v.n=0}
  add(v){const gl=this.gl,gx=this.gx;gx.to(v.acc);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gx.bind(0,v.tmp.t);gx.use('copy',{uT:0,uG:1});gx.quad();gl.disable(gl.BLEND);v.n++}
  near(v,L,D,S,sc,who,prop,i,lens=true){const gl=this.gl,gx=this.gx,c=D.cam,h=(b,n)=>{let f=1,r=0;while(n){f/=b;r+=f*(n%b);n=n/b|0}return r},a=h(2,i+1),b=h(3,i+1),r=Math.sqrt(a)*c.A/2,t=b*6.28319;
    const M=this.camM(c,v,lens?[r*Math.cos(t),r*Math.sin(t)]:[0,0],[(h(5,i+1)*2-1)/v.w,(h(7,i+1)*2-1)/v.h]);const G=this.mask({...L,...this.common(D,S)},D,v.mask);G.uBand=[S.vert?1:0,S.vert?v.w:v.h,D.band];
    gx.to(v.tmp,true);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gx.bind(7,this.sm,gl.TEXTURE_2D_ARRAY);
    this.drawPerson(who,c,M,G,i);this.drawSet(D,0,c,M,G,{out:0,m:[sc.near,prop],fade:S.env==='out'?[1.6,4.6]:[2.2,3.1]});this.add(v)}
  setView(v,L,D,S,sc,who,prop,gear,cam,i){const gl=this.gl,gx=this.gx,tot=D.lv.reduce((a,b)=>a+b,0),k=.8/Math.max(tot,1e-5),C=this.common(D,S),am=S.env==='in'?.26:.2;const sc3=a=>V3.mul(a,k),o={...L,...C};
    o.uLC=new Float32Array(L.uLC).map(x=>x*k);o.uSkyC=V3.add(sc3(L.uSkyC),V3.mul([1,1,1],(S.env==='in'?4:2)*am*.5));o.uGnd=V3.add(sc3(L.uGnd),[.05,.05,.05]);o.uAmb=[am*.5,am*.5,am*.5];o.uSkyB=V3.add(sc3(D.nat.skyB),[am*.6,am*.6,am*.62]);o.uSunB=sc3(D.nat.sunB);o.uPane=V3.mul(C.uPane,Math.min(k,.9/Math.max(1e-6,lum(C.uPane))));o.uEmis=[.9,.9,.9];
    const face=[];D.ls.forEach(l=>{const c=l?V3.mul(l.X,1/Math.max(1e-9,Math.max(...l.X))):[0,0,0];face.push(...V3.mul(c,l&&l.refl?.35:1.5))});
    const M=this.camM(cam,v,[0,0],[(fr(.5+i*.7549)*2-1)/v.w,(fr(.5+i*.5698)*2-1)/v.h]);gx.to(v.tmp,true);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gx.bind(7,this.sm,gl.TEXTURE_2D_ARRAY);
    if(S.env==='out'){const D2={...D,nat:{...D.nat,skyB:o.uSkyB,sun:sc3(D.nat.sun)}};this.drawSky(D2,S,cam)}
    this.drawPerson(who,cam,M,o,i);this.drawSet(D,C,cam,M,o,{out:2,face,m:[sc.far,S.env==='in'?sc.near:null,prop,gear]});this.drawLeaves(sc,D,cam,M,o,0);this.add(v)}
  // finished picture into a 2D canvas
  show(v,ctx,S,D,o={}){const gl=this.gl,gx=this.gx,cv=this.cv;if(cv.width<v.w||cv.height<v.h){cv.width=Math.max(cv.width,v.w);cv.height=Math.max(cv.height,v.h)}gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,v.w,v.h);gl.disable(gl.BLEND);gx.bind(0,v.acc.t);if(v.mix)gx.bind(1,v.mix.t);
    gx.use('final',{uT:0,uB:1,uG:1/Math.max(1,v.n),uUseB:v.mix?1:0,uGrain:o.grain||0,uZeb:o.zeb?1:0,uSeed:3,uRes:[v.h,v.h]});gx.quad();ctx.drawImage(cv,0,cv.height-v.h,v.w,v.h,0,0,ctx.canvas.width,ctx.canvas.height)}
}
