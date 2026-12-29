// Loads a person, bends the skeleton into a pose, and skins the mesh on the CPU.
const M3={ // row-major 3x3
  I:[1,0,0,0,1,0,0,0,1],
  mul:(a,b)=>{const o=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++)o.push(a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c]);return o},
  t:a=>[a[0],a[3],a[6],a[1],a[4],a[7],a[2],a[5],a[8]],
  v:(a,p)=>[a[0]*p[0]+a[1]*p[1]+a[2]*p[2],a[3]*p[0]+a[4]*p[1]+a[5]*p[2],a[6]*p[0]+a[7]*p[1]+a[8]*p[2]],
  axis(k,a){const s=Math.sin(a),c=Math.cos(a),t=1-c,[x,y,z]=V3.norm(k);return[t*x*x+c,t*x*y-s*z,t*x*z+s*y,t*x*y+s*z,t*y*y+c,t*y*z-s*x,t*x*z-s*y,t*y*z+s*x,t*z*z+c]},
  // pitch (nod down +), yaw (turn to own left +), roll (tilt to own left +), in degrees
  euler([p=0,y=0,r=0]){const d=Math.PI/180;return M3.mul(M3.axis([0,1,0],y*d),M3.mul(M3.axis([1,0,0],p*d),M3.axis([0,0,1],-r*d)))},
  frame(d,n){d=V3.norm(d);n=V3.norm(V3.mad(n,d,-V3.dot(n,d)));const b=V3.cross(d,n);return[d[0],n[0],b[0],d[1],n[1],b[1],d[2],n[2],b[2]]}
};
const u8=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
class Person{
  static async load(gx,id,base='people/',prog=()=>{}){
    const D=await fetch(base+id+'.json').then(r=>{if(!r.ok)throw Error(id);return r.json()});prog(.4);
    const T={};let k=0;const names=[...new Set([D.skin.light,D.skin.deep,...D.parts.map(p=>p.tex).filter(Boolean)])];
    await Promise.all(names.map(n=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>{T[n]=i;prog(.4+.6*++k/names.length);ok()};i.onerror=()=>no(Error(n));i.src=base+n})));
    return new Person(gx,D,T)}
  constructor(gx,D,img){this.gx=gx;const gl=gx.gl,n=this.n=D.verts,q=new Uint16Array(u8(D.pos).buffer),nr=new Int8Array(u8(D.nrm).buffer);this.D=D;
    this.P0=new Float32Array(n*3);for(let i=0;i<n*3;i++)this.P0[i]=D.lo[i%3]+q[i]/65535*(D.hi[i%3]-D.lo[i%3]);
    this.N0=new Float32Array(n*3);for(let i=0;i<n*3;i++)this.N0[i]=nr[i]/127;this.bi=u8(D.bi);this.bw=u8(D.bw);
    this.P=new Float32Array(n*3);this.N=new Float32Array(n*3);
    this.m=gx.vao([{i:0,n:3,d:this.P,dyn:1},{i:1,n:3,d:this.N,dyn:1},{i:2,n:2,d:new Uint16Array(u8(D.uv).buffer),t:gl.UNSIGNED_SHORT,nz:1}],new Uint16Array(u8(D.idx).buffer));
    this.mix=0;this.gain=[1,1,1];this.tex={};for(const k in img)this.tex[k]=gx.image(img[k]);
    this.parts=D.parts.map(p=>({...p,k:{skin:0,cloth:1,hair:2,brow:3,lash:3,eye:4}[p.kind]}));const op=this.parts.filter(p=>p.k<2);this.opaque=op.reduce((a,p)=>a+p.count,0);
    this.B={};D.bones.forEach((b,i)=>this.B[b]=i);this.H=D.hi[1];this.k=this.H/1.72;this.R=[];this.p=[]}
  // Skin colour: blend the light and deep skin textures, then scale so the cheeks land on the chosen tone. u = undertone, -1 rosy to +1 golden
  tone(t,u=0){const{lm,dm}=this.D.skin,Y=reflect(t),yl=LUM(lm),yd=LUM(dm),m=this.mix=Math.min(1,Math.max(0,Math.log(Y/yl)/Math.log(yd/yl)))**1.4,b=lm.map((v,i)=>v*(1-m)+dm[i]*m),yb=LUM(b),k=monk(t),yk=LUM(k);
    let c=b.map((v,i)=>(v/yb)**.3*(k[i]/yk)**.7*[1+.02*u,1+.035*u,1-.2*u][i]);const yc=LUM(c);this.gain=c.map((v,i)=>v/yc*Y/b[i])}
  // ---- posing
  rest(b){return this.D.head[this.B[b]]}
  prep(){const c=this;if(c.rf)return c.rf;const o={};for(const s of['L','R']){const x=s==='L'?1:-1,sh=c.rest('upperarm01.'+s),el=c.rest('lowerarm01.'+s),wr=c.rest('wrist.'+s),k=c.rest('finger3-1.'+s),i=c.rest('finger2-1.'+s),l=c.rest('finger5-1.'+s);
      const u=V3.sub(el,sh),f=V3.sub(wr,el),h=V3.sub(k,wr);let pn=V3.norm(V3.cross(V3.sub(i,l),h));if(V3.dot(pn,[-x,-1,0])<0)pn=V3.mul(pn,-1);
      const n=V3.cross(u,[0,0,1]);o['arm'+s]={u:M3.frame(u,n),f:M3.frame(f,n),h:M3.frame(h,pn),lu:V3.len(u),lf:V3.len(f),pn,fd:V3.norm(f)};
      const hp=c.rest('upperleg01.'+s),kn=c.rest('lowerleg01.'+s),an=c.rest('foot.'+s),t=V3.sub(kn,hp),g=V3.sub(an,kn),m=V3.cross(t,[0,0,-1]);o['leg'+s]={u:M3.frame(t,m),f:M3.frame(g,m),lu:V3.len(t),lf:V3.len(g),an}}
    return c.rf=o}
  fk(b,Rl){const i=this.B[b],q=this.D.parent[i],h=this.D.head[i];if(q<0){this.R[i]=Rl;return}
    this.p[i]=V3.add(this.p[q],M3.v(this.R[q],V3.sub(h,this.D.head[q])));this.R[i]=Rl?M3.mul(this.R[q],Rl):this.R[q]}
  setR(b,R){const i=this.B[b],q=this.D.parent[i],h=this.D.head[i];this.p[i]=V3.add(this.p[q],M3.v(this.R[q],V3.sub(h,this.D.head[q])));this.R[i]=R}
  ik(a,b,c,L1,L2,pole){let d=V3.sub(c,a),D=V3.len(d);const mx=(L1+L2)*.992;if(D>mx){d=V3.mul(d,mx/D);D=mx;c=V3.add(a,d)}D=Math.max(D,Math.abs(L1-L2)+.02);const u=V3.norm(d);let p=V3.norm(V3.mad(pole,u,-V3.dot(pole,u)));
    const x=(L1*L1-L2*L2+D*D)/(2*D),h=Math.sqrt(Math.max(0,L1*L1-x*x)),e=V3.add(V3.mad(a,u,x),V3.mul(p,h));return[e,c]}
  pose(S){const c=this,B=c.B,rf=c.prep(),k=c.k,turn=M3.euler([0,S.turn||0,0]),W=c.W=v=>M3.v(turn,v),po=S.pose;
    const hip=po.hip||[0,0,0],r0=c.rest('root');c.p[B.root]=W([hip[0]*k,r0[1]+hip[1]*k,hip[2]*k]);c.R[B.root]=M3.mul(turn,M3.euler(po.hipR||[]));
    const sp=M3.euler((po.spine||[0,0,0]).map(v=>v/5));for(const b of['spine05','spine04','spine03','spine02','spine01'])c.fk(b,sp);
    // face: turned relative to the set, shared between neck and head
    const chest=c.R[B.spine01],fw=M3.v(chest,[0,0,1]),cy=Math.atan2(fw[0],fw[2]);let dy=(S.face||0)*Math.PI/180-cy;dy=Math.atan2(Math.sin(dy),Math.cos(dy));dy=Math.max(-1.25,Math.min(1.25,dy));
    const want=M3.euler([(S.chin||0)+(po.chin||0),(cy+dy)*180/Math.PI,(S.tilt||0)+(po.tilt||0)]),rel=M3.mul(M3.t(chest),want);
    let an=Math.acos(Math.max(-1,Math.min(1,(rel[0]+rel[4]+rel[8]-1)/2))),ax=an>1e-4?[rel[7]-rel[5],rel[2]-rel[6],rel[3]-rel[1]]:[0,1,0];
    const jut=M3.euler([(po.jut||0)+4,0,0]);['neck01','neck02','neck03'].forEach((b,i)=>c.fk(b,M3.mul(M3.axis(ax,an*.17),i?M3.I:jut)));c.setR('head',want);
    // eyes
    const eye=['L','R'].map(s=>{c.fk('eye.'+s);return c.p[B['eye.'+s]]}),mid=V3.lerp(eye[0],eye[1],.5);c.eyeMid=mid;c.eyeF=[];
    ['L','R'].forEach((s,i)=>{let d=M3.v(want,[0,0,1]);if(S.look){const t=V3.norm(V3.sub(S.look,eye[i])),l=M3.v(M3.t(want),t),y=Math.atan2(l[0],l[2]),p=Math.asin(l[1]);if(Math.abs(y)<1.3){const Y=Math.max(-.55,Math.min(.55,y)),Q=Math.max(-.3,Math.min(.3,p));d=M3.v(want,[Math.sin(Y)*Math.cos(Q),Math.sin(Q),Math.cos(Y)*Math.cos(Q)])}}
      const f0=M3.frame([0,0,1],[0,1,0]),f1=M3.frame(d,M3.v(want,[0,1,0]));c.setR('eye.'+s,M3.mul(f1,M3.t(f0)));c.eyeF.push(d)});c.eyeC=eye;
    // legs: plant the feet, let the knees follow
    for(const s of['L','R']){const x=s==='L'?1:-1,l=po['leg'+s]||{},g=rf['leg'+s];c.fk('pelvis.'+s);c.fk('upperleg01.'+s);
      const hp=c.p[B['upperleg01.'+s]],ft=l.p||[x*.1,0,0],an=W([ft[0]*k,g.an[1]+(ft[2]||0)*k,ft[1]*k]),yaw=l.yaw??x*12,pole=W(l.k||[x*.12,0,1]);
      const[kn,a2]=c.ik(hp,0,an,g.lu,g.lf,pole),t=V3.sub(kn,hp),h=V3.sub(a2,kn),n=V3.cross(t,h);
      const Ru=M3.mul(M3.frame(t,n),M3.t(g.u)),Rf=M3.mul(M3.frame(h,n),M3.t(g.f));c.R[B['upperleg01.'+s]]=Ru;c.fk('upperleg02.'+s);c.setR('lowerleg01.'+s,Rf);c.fk('lowerleg02.'+s);c.setR('foot.'+s,M3.mul(turn,M3.euler([l.pitch||0,yaw,0])))}
    // arms
    for(const s of['L','R']){const x=s==='L'?1:-1,a=po['arm'+s]||{},g=rf['arm'+s];c.fk('clavicle.'+s,M3.axis([0,0,1],x*(a.sh??-9)*Math.PI/180));c.fk('shoulder01.'+s);c.fk('upperarm01.'+s);
      const A=a.at||'root',ai=B[A],AR=A==='world'?turn:c.R[ai],AP=A==='world'?[0,0,0]:c.p[ai],loc=v=>M3.v(AR,v);
      const tg=V3.add(AP,loc((a.w||[x*.27,-.02,.02]).map((v,i)=>(v+(i===1&&A.startsWith('lowerleg')?PEOPLE[c.D.name]?.lay||0:0))*k))),sh=c.p[B['upperarm01.'+s]],[el,wr]=c.ik(sh,0,tg,g.lu,g.lf,loc(a.e||[x*.5,-.1,-1])),t=V3.sub(el,sh),h=V3.sub(wr,el),n=V3.cross(t,h);
      const Ru=M3.mul(M3.frame(t,n),M3.t(g.u)),Rf=M3.mul(M3.frame(h,n),M3.t(g.f));
      // hand: fingers point along hd, palm faces pn
      const hd=a.hd?loc(a.hd):V3.norm(h),pn=loc(a.pn||[-x,0,0]),Rh=M3.mul(M3.frame(hd,pn),M3.t(g.h));
      const f=V3.norm(h),p0=M3.v(Rf,g.pn),p1=M3.v(Rh,g.pn),flat=v=>V3.norm(V3.mad(v,f,-V3.dot(v,f)));let tw=Math.atan2(V3.dot(V3.cross(flat(p0),flat(p1)),f),V3.dot(flat(p0),flat(p1)));if(Math.abs(tw)>2.6)tw*=.8;
      {const q=B['shoulder01.'+s],o=c.R[q],m=M3.mul(M3.t(o),Ru),w=Math.acos(Math.max(-1,Math.min(1,(m[0]+m[4]+m[8]-1)/2)));if(w>.01&&w<3)c.R[q]=M3.mul(o,M3.axis([m[7]-m[5],m[2]-m[6],m[3]-m[1]],w*.3));}
      { // share the roll of the upper arm along its length so sleeves do not crease
        const P=c.R[B['shoulder01.'+s]],d0=V3.norm(M3.v(P,V3.sub(c.rest('lowerarm01.'+s),c.rest('upperarm01.'+s)))),d1=V3.norm(t),q=Math.acos(Math.max(-1,Math.min(1,V3.dot(d0,d1)))),sw=q>.001?M3.mul(M3.axis(V3.cross(d0,d1),q),P):P,m=M3.mul(Ru,M3.t(sw));
        let ro=Math.atan2(V3.dot([m[7]-m[5],m[2]-m[6],m[3]-m[1]],d1)/2,(m[0]+m[4]+m[8]-1)/2);c.R[B['upperarm01.'+s]]=M3.mul(M3.axis(d1,ro*.4),sw);c.setR('upperarm02.'+s,M3.mul(M3.axis(d1,ro*.85+tw*.1),sw))}c.setR('lowerarm01.'+s,M3.mul(M3.axis(f,tw*.3),Rf));c.setR('lowerarm02.'+s,M3.mul(M3.axis(f,tw*.68),Rf));c.setR('wrist.'+s,Rh);
      const kn=c.rest('finger3-1.'+s),fd=V3.norm(V3.sub(c.rest('finger3-2.'+s),kn)),axf=V3.cross(fd,g.pn),cu=(a.c??22)*Math.PI/180,sp=a.sp||0;
      for(let q=1;q<6;q++){const mc=`metacarpal${q-1}.`+s;if(mc in B)c.fk(mc);for(let j=1;j<4;j++){const b=`finger${q}-${j}.`+s;if(q===1){const td=V3.norm(V3.sub(c.rest('finger1-3.'+s),c.rest('finger1-1.'+s)));c.fk(b,M3.axis(V3.cross(td,V3.norm(V3.add(g.pn,V3.mul(fd,.5)))),(a.th??cu*.5)*(j===1?.5:.8)));continue}
        c.fk(b,M3.axis(axf,cu*[.8,1.15,.75][j-1]*(1+(q-3)*.12)))}}}
    // anything not set yet follows its parent
    c.D.bones.forEach((b,i)=>{if(!c.R[i])c.fk(b)});c.skin();return c}
  skin(){const{P0,N0,P,N,bi,bw,n,D}=this,nb=D.bones.length,M=new Float32Array(nb*12);for(let b=0;b<nb;b++){const R=this.R[b],h=D.head[b],p=this.p[b],q=M3.v(R,h);for(let r=0;r<3;r++){M[b*12+r*4]=R[r*3];M[b*12+r*4+1]=R[r*3+1];M[b*12+r*4+2]=R[r*3+2];M[b*12+r*4+3]=p[r]-q[r]}}
    const m=new Float32Array(12);let lo=9;for(let i=0,j=0;i<n;i++,j+=3){m.fill(0);for(let k=0;k<4;k++){const w=bw[i*4+k];if(!w)continue;const o=bi[i*4+k]*12,f=w/255;for(let q=0;q<12;q++)m[q]+=M[o+q]*f}
      const x=P0[j],y=P0[j+1],z=P0[j+2],a=N0[j],b=N0[j+1],c=N0[j+2];P[j]=m[0]*x+m[1]*y+m[2]*z+m[3];P[j+1]=m[4]*x+m[5]*y+m[6]*z+m[7];P[j+2]=m[8]*x+m[9]*y+m[10]*z+m[11];N[j]=m[0]*a+m[1]*b+m[2]*c;N[j+1]=m[4]*a+m[5]*b+m[6]*c;N[j+2]=m[8]*a+m[9]*b+m[10]*c;if(P[j+1]<lo)lo=P[j+1]}
    const gl=this.gx.gl;gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,this.m.b[0]);gl.bufferSubData(gl.ARRAY_BUFFER,0,P);gl.bindBuffer(gl.ARRAY_BUFFER,this.m.b[1]);gl.bufferSubData(gl.ARRAY_BUFFER,0,N);this.low=lo;
    const h=this.p[this.B.head],R=this.R[this.B.head];this.faceF=M3.v(R,[0,0,1]);this.faceU=M3.v(R,[0,1,0]);this.faceP=V3.mad(V3.mad(this.eyeMid,this.faceU,-.035),this.faceF,.0);this.top=this.eyeMid[1]+.12*this.k}
  draw(kindFilter){const gl=this.gx.gl;gl.bindVertexArray(this.m.v)}
}
