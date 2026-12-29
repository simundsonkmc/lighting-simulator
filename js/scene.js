// The two places to shoot in, plus the gear models. Metres; the subject stands at 0,0 and the background is towards -z.
const rng=s=>()=>(s=Math.imul(s^s>>>15,2246822519)+0x6D2B79F5|0,((s^s>>>13)>>>0)/4294967296);
const lin=h=>[1,3,5].map(i=>Math.pow(parseInt(h.substr(i,2),16)/255,2.2));
class Geo{
  constructor(){this.p=[];this.n=[];this.c=[]}
  tri(a,b,c,n,col,m){for(const v of[a,b,c])this.p.push(...v);for(let i=0;i<3;i++){this.n.push(...(Array.isArray(n[0])?n[i]:n));this.c.push(...col,m)}return this}
  quad(a,b,c,d,col,m=0,n){n=n||V3.norm(V3.cross(V3.sub(b,a),V3.sub(d,a)));this.tri(a,b,c,n,col,m);return this.tri(a,c,d,n,col,m)}
  box(c,s,col,m=0,ry=0){const C=Math.cos(ry),S=Math.sin(ry),v=(x,y,z)=>{x*=s[0]/2;y*=s[1]/2;z*=s[2]/2;return[c[0]+x*C+z*S,c[1]+y,c[2]-x*S+z*C]};
    this.quad(v(-1,-1,1),v(1,-1,1),v(1,1,1),v(-1,1,1),col,m);this.quad(v(1,-1,-1),v(-1,-1,-1),v(-1,1,-1),v(1,1,-1),col,m);this.quad(v(1,-1,1),v(1,-1,-1),v(1,1,-1),v(1,1,1),col,m);this.quad(v(-1,-1,-1),v(-1,-1,1),v(-1,1,1),v(-1,1,-1),col,m);this.quad(v(-1,1,1),v(1,1,1),v(1,1,-1),v(-1,1,-1),col,m);return this.quad(v(-1,-1,-1),v(1,-1,-1),v(1,-1,1),v(-1,-1,1),col,m)}
  cyl(a,b,r0,r1,col,m=0,k=12,cap=true){const f=V3.norm(V3.sub(b,a)),[r,u]=V3.basis(f),at=(q,R,t)=>V3.mad(V3.mad(q,r,Math.cos(t)*R),u,Math.sin(t)*R),nn=t=>V3.add(V3.mul(r,Math.cos(t)),V3.mul(u,Math.sin(t)));
    for(let i=0;i<k;i++){const s=i/k*6.28319,t=(i+1)/k*6.28319,A=at(a,r0,s),B=at(a,r0,t),C=at(b,r1,t),D=at(b,r1,s);this.tri(A,B,C,[nn(s),nn(t),nn(t)],col,m);this.tri(A,C,D,[nn(s),nn(t),nn(s)],col,m);if(cap){if(r1>.001)this.tri(b,D,C,f,col,m);if(r0>.001)this.tri(a,B,A,V3.mul(f,-1),col,m)}}return this}
  disc(c,n,R,col,m=0,k=40,r=0){n=V3.norm(n);const[a,b]=V3.basis(n),at=(q,t)=>V3.mad(V3.mad(c,a,Math.cos(t)*q),b,Math.sin(t)*q);for(let i=0;i<k;i++){const s=i/k*6.28319,t=(i+1)/k*6.28319;if(r)this.quad(at(r,s),at(R,s),at(R,t),at(r,t),col,m,n);else this.tri(c,at(R,s),at(R,t),n,col,m)}return this}
  vao(gx){const o=gx.vao([{i:0,n:3,d:new Float32Array(this.p)},{i:1,n:3,d:new Float32Array(this.n)},{i:2,n:4,d:new Float32Array(this.c)}]);o.count=this.p.length/3;return o}
}
const SEASON={
  summer:{g1:lin('#3f5a26'),g2:lin('#6c8440'),leaf:['#4c7a2a','#5f8f35','#3e6a26','#7a9d3f'],tr:.95,snow:0,alb:.16},
  fall:{g1:lin('#7a5a2c'),g2:lin('#b07a35'),leaf:['#d08a1f','#c25a1c','#e0b040','#a8431a','#d9a02c'],tr:.95,snow:0,alb:.2},
  winter:{g1:lin('#dfe4ea'),g2:lin('#f3f5f8'),leaf:['#24402f','#2b4a36','#1e3829'],tr:.12,snow:1,alb:.8}};
const PAPER={none:null,white:lin('#f4f4f2'),grey:lin('#8f9092'),black:lin('#2a2a2b'),blue:lin('#54718c'),olive:lin('#77785a'),rose:lin('#b98a80')};

function buildScene(gx,S,camD){
  const R=rng(S.env==='out'?7:11),far=new Geo,near=new Geo,leaves={p:[],n:[],c:[]},sp={p:[],c:[]},bg=S.bg,out=S.env==='out';
  const leaf=(p,n,s,col,ao)=>{leaves.p.push(...p);leaves.n.push(...n,s);leaves.c.push(...col,ao)},spark=(p,c,j,k)=>{sp.p.push(...p);sp.c.push(...V3.mul(c,j),k)};
  const pick=a=>a[R()*a.length|0],rn=(a,b)=>a+(b-a)*R(),dirR=()=>{const z=R()*2-1,t=R()*6.283,q=Math.sqrt(1-z*z);return[q*Math.cos(t),z,q*Math.sin(t)]};
  const o={};
  if(out){const sn=SEASON[S.season],cols=sn.leaf.map(lin),bark=lin(S.season==='winter'?'#4a4038':'#5a4a3a');
    far.disc([0,0,0],[0,1,0],170,[1,1,1],1,48);near.disc([0,0,0],[0,1,0],7,[1,1,1],1,48);
    const tree=(x,z,h,n)=>{far.cyl([x,0,z],[x+rn(-.15,.15),h*.55,z],.05*h**.7,.03*h**.7,bark,0,8,false);
      if(sn.snow){for(let i=0;i<n;i++){const t=Math.pow(R(),1.5),y=h*(.06+.92*t),r=(1-t)*h*.27*(.55+.45*Math.sqrt(R()))*(.8+.3*Math.sin(t*38)),a=R()*6.283,nn=V3.norm([Math.cos(a),rn(-.1,1),Math.sin(a)]),w=nn[1]>.52&&R()<.6;leaf([x+Math.cos(a)*r,y,z+Math.sin(a)*r],nn,h*.045*rn(.7,1.4),w?[.75,.78,.82]:pick(cols),.45+.55*r/((1-t)*h*.27+.01))}return}
      const cl=[];for(let i=0;i<13;i++){const d=dirR();cl.push([x+d[0]*h*.24,h*.66+d[1]*h*.25,z+d[2]*h*.24,h*rn(.09,.17)])}
      for(let i=0;i<n;i++){const c=cl[i%13],d=dirR(),r=c[3]*(.6+.4*R()),p=[c[0]+d[0]*r,c[1]+d[1]*r,c[2]+d[2]*r],k=(V3.len([p[0]-x,p[1]-h*.66,p[2]-z])/(h*.4));leaf(p,V3.norm(V3.add(V3.add(d,dirR()),[0,.35,0])),h*.022*rn(.7,1.5),V3.mul(pick(cols),rn(.7,1.25)),Math.min(1,.3+.8*k*k));if(R()<.035)spark(p,[1,.86,.55],rn(.2,1)**3*2.2,1)}};
    const bush=(x,z,h,n)=>{for(let i=0;i<n;i++){const d=dirR();d[1]=Math.abs(d[1]);leaf([x+d[0]*h*.9,d[1]*h,z+d[2]*h*.6],V3.norm(V3.add(d,V3.mul(dirR(),.7))),h*.075*rn(.7,1.5),sn.snow&&d[1]>.55?[.78,.81,.85]:V3.mul(pick(cols),rn(.55,1)),.35+.65*d[1]);if(R()<.02)spark([x+d[0]*h*.9,d[1]*h,z+d[2]*h*.6],[1,.9,.6],rn(.2,1)**3,1)}};
    for(let i=0;i<7;i++){let x=(i-3)*3.6+rn(-1,1);if(Math.abs(x)<1.7)x+=x<0?-1.8:1.8;tree(x,-bg-rn(.3,4),rn(4.6,7),760)}
    for(let i=0;i<9;i++)tree((i-4)*6+rn(-2,2),-bg-rn(9,20),rn(7,10),420);
    for(let i=0;i<9;i++){const x=(i-4)*2.7+rn(-.6,.6);if(Math.abs(x)>1.5)bush(x,-bg-rn(-.2,1.6),rn(.6,1.15),300)}
    for(let i=0;i<14;i++)bush((i-6.5)*5,-bg-24,rn(2,3.4),110);
    for(const s of[-1,1])for(let i=0;i<3;i++)tree(s*rn(7.5,10),3-i*Math.max(3.4,bg/3)-rn(0,1),rn(4.5,6.5),340);
    for(let i=0;i<16;i++){const w=rn(9,16),h=rn(9,34);far.box([(i-7.5)*13+rn(-3,3),h/2,-bg-60-rn(0,30)],[w,h,10],V3.mul(pick(['#8d8a86','#9b8f82','#6f7780','#a39a90'].map(lin)),.8),10)}
    // lamps along the path and strings of bulbs between the trees
    for(let i=0;i<4;i++)for(const s of[-1,1]){const z=-bg*.75-i*7,x=s*2.1-Math.sin(z*.22)*.6;far.cyl([x,0,z],[x,3.1,z],.05,.04,lin('#23272b'),0,8);far.cyl([x,3.1,z],[x,3.42,z],.13,.1,[1,.72,.38],4,10);spark([x,3.27,z],[1,.62,.28],20,0)}
    for(let k=0;k<5;k++){const z=-bg-.4-k*1.7,x0=-6+rn(-1,1),x1=6+rn(-1,1),y0=rn(2.5,3.7),y1=rn(2.5,3.7);for(let i=0;i<=26;i++){const t=i/26;spark([x0+(x1-x0)*t,y0+(y1-y0)*t-1.1*4*t*(1-t)*.7,z+Math.sin(t*3)*.4],[1,.6,.26],.6,0)}}
    for(let i=0;i<110;i++){const c=pick([[1,.66,.34],[1,.75,.45],[.8,.88,1],[1,.6,.25],[1,.2,.1],[.3,1,.55]]);spark([rn(-60,60),rn(1.2,22)*(R()<.5?.35:1),-bg-rn(40,56)],c,rn(7,48),0)}
    o.dirSnow=sn.snow;o.G=sn}
  else{const nat=S.nat,side=o.side=winSide(S),L=side==='L'?-nat.dist:-(7.2-(side==='R'?nat.dist:3.6)),Rr=L+7.2,paper=PAPER[S.paper],B=-(paper?bg+1.1:bg),F=Math.max(4.6,camD+1),H=3;Object.assign(o,{L,R:Rr,B,F,H});
    const wall=lin('#cfc6ba'),trim=lin('#ece8e1'),wood=lin('#9a744c');
    near.quad([-3.2,0,3.2],[3.2,0,3.2],[3.2,0,-3.2],[-3.2,0,-3.2],wood,2,[0,1,0]);
    far.quad([L,0,F],[Rr,0,F],[Rr,0,B],[L,0,B],wood,2,[0,1,0]);far.quad([L,H,B],[Rr,H,B],[Rr,H,F],[L,H,F],lin('#e6e2db'),0,[0,-1,0]);
    const W=o.win=winRect(S,o),holes={[side]:W};
    const wallq=(k,a,b)=>{const w=holes[k],n=V3.norm(V3.cross(V3.sub(b,a),[0,1,0])),ln=V3.len(V3.sub(b,a)),d=V3.mul(V3.sub(b,a),1/ln),P=(s,y)=>[a[0]+d[0]*s,y,a[2]+d[2]*s],q=(s0,s1,y0,y1,c=wall,m=0,off=0)=>{const f=p=>V3.mad(p,n,off);far.quad(f(P(s0,y0)),f(P(s1,y0)),f(P(s1,y1)),f(P(s0,y1)),c,m,n)};
      if(w){const s=V3.dot(V3.sub(w.c,a),d),s0=s-w.hw,s1=s+w.hw,y0=w.c[1]-w.hh,y1=w.c[1]+w.hh;q(0,s0,0,H);q(s1,ln,0,H);q(s0,s1,0,y0);q(s0,s1,y1,H);q(s0,s1,y0,y1,lin('#dfe8ee'),5,-.06);
        for(const[c0,c1,e0,e1]of[[s0-.07,s0,y0-.07,y1+.07],[s1,s1+.07,y0-.07,y1+.07],[s0,s1,y1,y1+.07],[s0-.1,s1+.1,y0-.09,y0],[s-.025,s+.025,y0,y1],[s0,s1,w.c[1]+w.hh*.1-.02,w.c[1]+w.hh*.1+.02]])q(c0,c1,e0,e1,trim,0,.02)}
      else q(0,ln,0,H);q(0,ln,0,.12,trim,0,.012)};
    wallq('B',[L,0,B],[Rr,0,B]);wallq('F',[Rr,0,F],[L,0,F]);wallq('L',[L,0,F],[L,0,B]);wallq('R',[Rr,0,B],[Rr,0,F]);
    const mid=(L+Rr)/2,lx=side==='B'?.6:0; // furniture along the back wall
    const sofa=lin('#5e7274'),sx=mid-1.15;far.box([sx,.24,B+.55],[1.9,.3,.85],sofa);far.box([sx,.58,B+.2],[1.9,.6,.22],sofa);for(const s of[-1,1])far.box([sx+s*.98,.36,B+.55],[.2,.52,.85],sofa);far.box([sx-.5,.55,B+.42],[.42,.4,.14],lin('#c98f4e'),0,.2);far.box([sx+.52,.54,B+.42],[.4,.38,.14],lin('#d8d0c2'),0,-.2);
    const bx=mid+1.75;for(const y of[.05,.5,.95,1.4,1.85])far.box([bx,y,B+.17],[1.2,.035,.32],wood);for(const s of[-1,1])far.box([bx+s*.6,.95,B+.17],[.035,1.86,.32],wood);
    const bk=['#8a3b2e','#2f4d63','#c7a55a','#4c5b3a','#d9d2c4','#5b3a4f','#b7643b','#33393d'].map(lin);for(const y of[.07,.52,.97,1.42])for(let x=-.55;x<.5;){const w=rn(.025,.06);if(R()<.82)far.box([bx+x,y+.15,B+.15],[w*.92,rn(.22,.32),.2],pick(bk));x+=w+(R()<.08?.12:0)}
    if(side!=='B'){far.box([sx-.38,1.75,B+.03],[.6,.8,.03],lin('#2c2a28'));far.box([sx-.38,1.75,B+.047],[.52,.72,.01],lin('#b8a88c'));far.box([sx+.42,1.85,B+.03],[.5,.5,.03],lin('#ddd5c6'));far.box([sx+.42,1.85,B+.047],[.4,.4,.01],lin('#5f7c86'))}
    const fx=mid+.55;far.cyl([fx,0,B+.4],[fx,.03,B+.4],.15,.15,lin('#2a2826'));far.cyl([fx,0,B+.4],[fx,1.5,B+.4],.012,.012,lin('#2a2826'),0,6);far.cyl([fx,1.42,B+.4],[fx,1.72,B+.4],.2,.14,[1,.74,.44],4,20,false);spark([fx,1.57,B+.4],[1,.66,.34],16,3);o.lamp=[fx,1.57,B+.4];
    const px=mid-2.75;far.cyl([px,0,B+.45],[px,.36,B+.45],.15,.19,lin('#b46a48'),0,14);for(let i=0;i<150;i++){const d=dirR();leaf([px+d[0]*.42,.95+d[1]*.55,B+.5+d[2]*.34],V3.norm(V3.add(d,dirR())),rn(.06,.13),V3.mul(lin('#3f6b35'),rn(.7,1.3)),.5+.4*R())}
    for(let i=0;i<20;i++)for(let j=0;j<13;j++)spark([mid-2.9+i*.3+rn(-.05,.05),2.85-j*.2+rn(-.05,.05),B+.09],[1,.62,.3],.3,2);
    if(paper){const w=2,z=-bg,r=.55,q=[[0,1.7],[0,z+r]];for(let i=1;i<=10;i++){const t=i/10*1.5708;q.push([r-r*Math.cos(t),z+r-r*Math.sin(t)])}q.push([2.85,z]);for(let i=0;i<q.length-1;i++){const[a,b]=q[i],[c,d]=q[i+1],nn=(k)=>{const p=q[Math.max(0,k-1)],s=q[Math.min(q.length-1,k+1)];const dy=s[0]-p[0],dz=s[1]-p[1];return V3.norm([0,-dz,dy])};const n0=i<1?[0,1,0]:nn(i),n1=nn(i+1);
        near.tri([-w,a+.004,b],[w,a+.004,b],[w,c+.004,d],[n0,n0,n1],paper,3);near.tri([-w,a+.004,b],[w,c+.004,d],[-w,c+.004,d],[n0,n1,n1],paper,3)}
      near.cyl([-w-.1,2.88,z],[w+.1,2.88,z],.05,.05,lin('#c9c2b5'))}}
  o.far=far.vao(gx);o.near=near.vao(gx);const f=a=>new Float32Array(a),Q=new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),Q2=new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]);
  o.leaf=gx.vao([{i:0,n:2,d:Q},{i:1,n:3,d:f(leaves.p),div:1},{i:2,n:4,d:f(leaves.n),div:1},{i:3,n:4,d:f(leaves.c),div:1}]);o.leafN=leaves.p.length/3;
  o.spark=gx.vao([{i:0,n:2,d:Q2},{i:1,n:3,d:f(sp.p),div:1},{i:2,n:4,d:f(sp.c),div:1}]);o.sparkN=sp.p.length/3;return o}
const winSide=S=>{const a=((S.nat.az%360)+540)%360-180;return Math.abs(a)<45?'F':a>=45&&a<=135?'R':a<=-45&&a>=-135?'L':'B'};
function winRect(S,o){const a=S.nat.az*Math.PI/180,s=winSide(S),hw=.75,hh=.95,y=1.6,cl=(v,a,b)=>Math.max(a,Math.min(b,v));let c,n;
  if(s==='L'||s==='R'){const x=s==='L'?o.L:o.R,z=cl(Math.abs(x)/Math.max(.2,Math.tan(Math.abs(a)>Math.PI/2?Math.PI-Math.abs(a):Math.abs(a)))*(Math.cos(a)<0?-1:1),o.B+1,o.F-1);c=[x,y,z];n=[s==='L'?1:-1,0,0]}
  else{const z=s==='F'?o.F:o.B;c=[cl(Math.tan(a)*z,o.L+1,o.R-1),y,z];n=[0,0,s==='F'?-1:1]}
  return{c,n,hw,hh,u:V3.norm(V3.cross([0,1,0],n)),v:[0,1,0]}}

// stool, wall and other things a pose leans on
function buildProp(gx,kind,k,turn){const g=new Geo,wood=lin('#8a6440');const T=v=>M3.v(M3.euler([0,turn,0]),v);
  if(kind==='stool'){const h=.62*k,z=-.075*k,o=(x,y,q)=>T([x,y,q+z]);g.cyl(o(0,h-.04,0),o(0,h,0),.155,.155,wood,0,28);for(let i=0;i<4;i++){const a=i*1.5708+.78,c=Math.cos(a),s=Math.sin(a);g.cyl(o(c*.19,0,s*.19),o(c*.11,h-.04,s*.11),.014,.016,lin('#2b2b2c'),0,8)}g.cyl(o(0,.2,0),o(0,.215,0),.18,.18,lin('#2b2b2c'),0,24)}
  if(kind==='box'){g.box([0,.21*k,0],[.5,.42*k,.4],wood,0,turn*Math.PI/180)}
  if(kind==='wall'){const c=T([-.36*k,1.2,-.05]);g.box(c,[.18,2.4,.5],lin('#a59a8c'),0,turn*Math.PI/180)}
  if(!g.p.length)return null;return g.vao(gx)}

// stands, modifiers and the camera, for the set view
const IDC=['#e7c71f','#0aa0c4','#d0579f'].map(lin);
function buildGear(gx,Ls,cam,sel){const g=new Geo,blk=lin('#1d1e20'),met=lin('#8b9096');
  Ls.forEach((l,i)=>{if(!l)return;const{P,N,U,V,hw,hh,shape,kind}=l,id=IDC[i],bk=V3.mad(P,N,-(kind==='refl'?.03:l.depth+.1));
    g.disc([P[0],.012,P[2]],[0,1,0],sel===i?.34:.24,id,4,36,sel===i?.24:.19);
    const top=Math.max(.15,bk[1]);g.cyl([bk[0],.12,bk[2]],[bk[0],top,bk[2]],.017,.012,met,0,8);for(let k=0;k<3;k++){const a=k*2.094+.5;g.cyl([bk[0],.45,bk[2]],[bk[0]+Math.cos(a)*.42,.01,bk[2]+Math.sin(a)*.42],.012,.01,met,0,6)}
    const at=(u,v,d)=>V3.mad(V3.mad(V3.mad(P,U,u*hw),V,v*hh),N,d);
    if(kind==='refl'){g.quad(at(-1,-1,0),at(1,-1,0),at(1,1,0),at(-1,1,0),[.9,.9,.9],7+i,N);g.quad(at(1,-1,-.012),at(-1,-1,-.012),at(-1,1,-.012),at(1,1,-.012),id,0);return}
    g.cyl(V3.mad(P,N,-l.depth-.24),V3.mad(P,N,-l.depth),.065,.065,blk,0,16);
    if(shape===0||shape===4){const q=[[-1,-1],[1,-1],[1,1],[-1,1]],b=(u,v)=>V3.mad(V3.mad(V3.mad(P,U,u*.07),V,v*.07),N,-l.depth);for(let k=0;k<4;k++){const[a,c]=q[k],[d,e]=q[(k+1)%4];g.quad(b(a,c),b(d,e),at(d,e,0),at(a,c,0),blk)}g.quad(at(-1,-1,0),at(1,-1,0),at(1,1,0),at(-1,1,0),[1,1,1],7+i,N)}
    else if(shape===2){g.disc(P,N,hw,[1,1,1],7+i,48,hw*.68);g.cyl(V3.mad(P,N,-.05),P,hw*1.02,hw*1.02,blk,0,40,false)}
    else{g.cyl(V3.mad(P,N,-l.depth),P,Math.min(.07,hw),hw,blk,0,shape===1&&l.mod==='octa'?8:28,false);g.disc(P,N,hw*.985,[1,1,1],7+i,40)}});
  const{eye,f,r,u}=cam,at=(a,b,c)=>V3.mad(V3.mad(V3.mad(eye,r,a),u,b),f,c),bx=(x0,x1,y0,y1,z0,z1,c)=>{const v=(x,y,z)=>at(x,y,z);g.quad(v(x0,y0,z1),v(x1,y0,z1),v(x1,y1,z1),v(x0,y1,z1),c);g.quad(v(x1,y0,z0),v(x0,y0,z0),v(x0,y1,z0),v(x1,y1,z0),c);g.quad(v(x1,y0,z1),v(x1,y0,z0),v(x1,y1,z0),v(x1,y1,z1),c);g.quad(v(x0,y0,z0),v(x0,y0,z1),v(x0,y1,z1),v(x0,y1,z0),c);g.quad(v(x0,y1,z1),v(x1,y1,z1),v(x1,y1,z0),v(x0,y1,z0),c)};
  const w=cam.vert?.05:.075,h=cam.vert?.075:.05;bx(-w,w,-h,h,-.09,-.03,blk);g.cyl(at(0,0,-.03),at(0,0,.09),.038,.044,lin('#2b2c2e'),0,18);g.disc(at(0,0,.091),f,.036,lin('#2a3f58'),11,18);
  const b=at(0,-h,-.06),base=[b[0],0,b[2]];for(let k=0;k<3;k++){const a=k*2.094+.3;g.cyl([b[0],b[1],b[2]],[base[0]+Math.cos(a)*.38,0,base[2]+Math.sin(a)*.38],.014,.012,met,0,6)}
  return g.vao(gx)}
