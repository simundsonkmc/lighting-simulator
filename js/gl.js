// Small WebGL2 toolkit and every shader the simulator uses.
const M4={
  mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
  // off-centre projection: the lens offset (dx,dy) keeps everything at the focus distance still
  persp(fx,fy,n,f,dx=0,dy=0,jx=0,jy=0){return new Float32Array([fx,0,0,0,0,fy,0,0,-dx*fx+jx,-dy*fy+jy,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])},
  ortho(r,n,f){return new Float32Array([1/r,0,0,0,0,1/r,0,0,0,0,2/(n-f),0,0,0,(f+n)/(n-f),1])},
  view(e,r,u,f){return new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-V3.dot(r,e),-V3.dot(u,e),V3.dot(f,e),1])}
};
const V3={
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
  mad:(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2]),
  norm(a){const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},lerp:(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),
  basis(f){const u=Math.abs(f[1])>.99?[0,0,-1]:[0,1,0],r=V3.norm(V3.cross(f,u));return[r,V3.cross(r,f)]}
};

const NOISE=`
float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*vn(p);p=p*2.03+17.;w*=.5;}return a;}
`;
// Five lights: A, B, C, sun, window. Layer 5 of the shadow map belongs to this sample's piece of sky.
const LIGHTS=`
uniform vec3 uLP[5],uLN[5],uLC[5],uLO[5],uLU[5],uLV[5];uniform vec4 uLK[5];uniform mat4 uLM[6];
uniform mediump sampler2DArrayShadow uSh;
uniform vec3 uSkyD,uSkyC,uAmb,uGnd,uEye,uWinP,uWinN;uniform float uGate,uBias,uUseSh;uniform vec3 uBand;
float shadow(int i,vec3 p,vec3 n){if(uUseSh<.5)return 1.;vec4 q=uLM[i]*vec4(p+n*uBias,1.);if(q.w<=0.)return 1.;q.xyz=q.xyz/q.w*.5+.5;
 if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>.9995||q.z<0.)return 1.;return texture(uSh,vec4(q.xy,float(i),q.z-.0004));}
float pane(vec2 q){vec2 a=abs(q);return step(a.x,1.)*step(a.y,1.)*step(.035,abs(abs(q.x)-.0))*step(.03,abs(q.y-.1));}
bool light(int i,vec3 P,out vec3 L,out vec3 e){vec4 k=uLK[i];if(k.x<.5)return false;
 if(k.x>1.5){L=uLP[i];e=uLC[i];if(uGate>.5){float dn=dot(L,uWinN);if(abs(dn)<1e-4)return false;float t=dot(uWinP-P,uWinN)/dn;if(t<0.)return false;vec3 h=P+L*t-uWinP;e*=pane(vec2(dot(h,uLU[4]),dot(h,uLV[4])));}}
 else{vec3 d=uLP[i]-P;float d2=dot(d,d);L=d/sqrt(d2);float c=dot(-L,uLN[i]);if(c<=0.)return false;e=uLC[i]*pow(c,k.y)/max(d2,.01);}
 if(k.w>.5&&uBand.z>0.){float b=(uBand.x>.5?gl_FragCoord.x:gl_FragCoord.y)/uBand.y;e*=ss(uBand.z-.03,uBand.z+.03,b);}
 return e.r+e.g+e.b>1e-5;}
`;
const SH={
depth:[`uniform mat4 uM;layout(location=0)in vec3 aP;layout(location=2)in vec2 aT;out vec2 vT;void main(){vT=aT;gl_Position=uM*vec4(aP,1.);}`,
`uniform sampler2D uT;uniform float uCut,uSeed;in vec2 vT;void main(){if(uCut>.5){float a=texture(uT,vT).a;if(a<fract(h21(floor(vT*1400.))+uSeed)*.92+.04)discard;}}`],

person:[`uniform mat4 uM;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aT;out vec3 vP,vN;out vec2 vT;
void main(){vP=aP;vN=aN;vT=aT;gl_Position=uM*vec4(aP,1.);}`,
LIGHTS+`uniform sampler2D uT,uT2;uniform float uMix;uniform vec3 uGain;uniform int uKind;uniform float uSeed;uniform vec3 uTint,uEC[2],uEF[2];in vec3 vP,vN;in vec2 vT;out vec4 o;
float ggx(vec3 N,vec3 V,vec3 L,float r,float nl){vec3 H=normalize(V+L);float a=r*r,a2=a*a,nh=max(dot(N,H),0.),nv=max(dot(N,V),.05),d=nh*nh*(a2-1.)+1.,k=a*.5;
 float vis=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));float f=pow(1.-max(dot(V,H),0.),5.);return a2/(d*d)*vis*nl*(.03+.97*f*(1.-r*.75));}
void main(){vec4 t=texture(uT,vT);vec3 V=normalize(uEye-vP),N=normalize(vN);
 if(uKind>=2){float th=fract(h21(floor(vT*1400.))+uSeed);if(t.a<th*.92+.04)discard;}
 vec3 A=pow(t.rgb,vec3(2.2))*uTint,c=vec3(0);if(uKind==0)A=min(mix(A,pow(texture(uT2,vT).rgb,vec3(2.2)),uMix)*uGain,vec3(.92));if(uKind!=0&&uKind!=4&&dot(N,V)<0.)N=-N;
 vec3 T=vec3(0),n2=N,F=vec3(0),R=vec3(0);float cor=0.;
 if(uKind==2){vec3 g=vec3(0.,-1.,.12);T=normalize(g-N*dot(N,g)+1e-5);T=normalize(T+N*(vn(vec2(vT.x*420.,vT.y*9.))-.5)*.22);A*=1.25;}
 if(uKind==4){int e=distance(vP,uEC[0])<distance(vP,uEC[1])?0:1;vec3 f=uEF[e],d=normalize(vP-uEC[e]);cor=ss(.80,.86,dot(d,f));n2=normalize(vP+f*.0008-uEC[e]-f*.0052*cor);R=reflect(-V,n2);N=normalize(mix(d,N,.3));A*=mix(.72,1.15,cor);}
 for(int i=0;i<6;i++){vec3 L,e;
  if(i==5){L=uSkyD;e=uSkyC;if(e.r+e.g+e.b<1e-5)continue;}else if(!light(i,vP,L,e))continue;
  float nl=dot(N,L);
  if(uKind==0){vec3 W=vec3(.20,.075,.04);vec3 d=max((nl+W)/(1.+W),0.);d*=d*(1.-W*2.)+W*2.;if(nl<-.2)continue;float s=shadow(i,vP,N);
   c+=e*s*A*mix(vec3(max(nl,0.)),d,.85);if(nl>0.)c+=e*s*(ggx(N,V,L,.52,nl)*.8+ggx(N,V,L,.33,nl)*.22);}
  else if(uKind==1||uKind==3){if(nl<=0.)continue;float s=shadow(i,vP,N);c+=e*s*nl*A;c+=e*s*ggx(N,V,L,.75,nl)*.5;}
  else if(uKind==2){float s=shadow(i,vP,N*1.6+L);if(s<=0.)continue;float tl=dot(T,L),sl=sqrt(max(0.,1.-tl*tl)),w=clamp(nl*.6+.4,0.,1.);vec3 H=normalize(L+V);float th=dot(T,H),sh=sqrt(max(0.,1.-th*th));float g=ss(-.35,.25,nl);
   c+=e*s*(A*sl*w*.9+(pow(sh,140.)*(.010+A*.35)+pow(sh,24.)*(A*.75+.002))*g);
   float back=pow(clamp(dot(-V,L)*.5+.5,0.,1.),3.);c+=e*s*back*(A*1.1+.012)*sl;}
  else{float s=shadow(i,vP,N*2.);c+=e*s*max(nl,0.)*A;
   if(i<5){float g=0.;if(uLK[i].x>1.5)g=ss(.9965,.9985,dot(R,L))*40.;
    else{float dn=dot(R,uLN[i]);if(dn<0.){float d=dot(uLO[i]-vP,uLN[i])/dn;if(d>0.){vec3 h=vP+R*d-uLO[i];vec2 q=vec2(dot(h,uLU[i]),dot(h,uLV[i]));float r=length(q),z=uLK[i].z;
      float in_=z<.5?step(max(abs(q.x),abs(q.y)),1.):z<1.5?step(r,1.):z<2.5?step(r,1.)*step(.68,r):z<3.5?step(r,1.)*step(.24,r):pane(q);
      float area=4./max(length(uLU[i])*length(uLV[i]),1e-4);g=in_/area*pow(max(-dn,0.),.5);}}
      e=uLC[i]*step(.5,uLK[i].x);}
    c+=min(e*s*g*mix(.05,.11,cor),vec3(5.));}}
 }
 float ao=uUseSh>.5?1.:.8;c+=A*(uAmb*(.55+.45*N.y)+uGnd*(.5-.5*N.y))*ao;
 if(uKind==4)c+=(uAmb+uSkyC*.5)*ss(-.1,.7,R.y)*.05*cor*(uUseSh>.5?shadow(5,vP,N):1.);
 o=vec4(c,1.);}`],

set:[`uniform mat4 uM;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;out vec3 vP,vN;out vec4 vC;
void main(){vP=aP;vN=aN;vC=aC;gl_Position=uM*vec4(aP,1.);}`,
LIGHTS+`uniform int uOut;uniform vec2 uFade;uniform vec3 uFwd,uEmis,uPane,uG1,uG2,uFace[3],uSunB,uSkyB;uniform float uSnow,uFarZ,uTime;in vec3 vP,vN;in vec4 vC;out vec4 o;
void main(){int m=int(vC.a+.5);vec3 A=vC.rgb,N=normalize(vN),V=normalize(uEye-vP),c=vec3(0);if(dot(N,V)<0.)N=-N;float al=1.,z=dot(vP-uEye,uFwd),gloss=0.;
 if(m==1){vec2 p=vP.xz;float n=fbm(p*1.3),k=fbm(p*9.+n*3.),b=vn(p*90.)*.6+vn(p*43.)*.4;float far=ss(25.,6.,z);A=mix(uG1,uG2,ss(.3,.7,n*.6+k*.4));A*=mix(1.,.55+.9*b,far*(1.-uSnow*.86));
  float path=ss(1.15,.95,abs(p.x+sin(p.y*.22)*.6));vec3 pc=mix(vec3(.30,.27,.235)*(.8+.4*b),uG1*(.93+.07*b),uSnow);A=mix(A,pc,path);
  float r=length(p);al=1.-ss(uFade.x,uFade.y,r);}
 else if(m==2){vec2 p=vP.xz;float r=floor(p.x/.14),q=p.y+h21(vec2(r,3.))*1.7,i=floor(q/1.5);float s=ss(0.,.004,abs(fract(p.x/.14)-.5)*-.14+.07)*ss(0.,.003,abs(fract(q/1.5)-.5)*-1.5+.75);A*=(.75+.4*h21(vec2(r,i)))*(.85+.3*fbm(vec2(p.x*60.,q*3.)))*(.55+.45*s);gloss=.35;
  al=1.-ss(uFade.x,uFade.y,length(p));}
 else if(m==4){o=vec4(A*uEmis,uOut==1?z:1.);return;}
 else if(m==5){o=vec4(uPane*mix(vec3(1),A,.6)*(.8+.35*ss(.9,2.4,vP.y)),uOut==1?z:1.);return;}
 else if(m>=7&&m<=9){o=vec4(uFace[m-7]+A*.25,1.);return;}
 else if(m==10){vec2 g=vec2(dot(vP.xz,vec2(N.z,-N.x))/1.7,vP.y/3.1);vec2 f=fract(g);float w=step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.8),h=h21(floor(g)+floor(vP.xz*.013));A=mix(A,vec3(.05,.07,.09),w*.8);c+=w*step(.55,h)*uEmis*mix(vec3(1.,.62,.28),vec3(.85,.9,1.),step(.86,h))*.035;}
 else if(m==11){gloss=1.;}
 for(int i=0;i<6;i++){vec3 L,e;if(i==5){L=uSkyD;e=uSkyC;if(e.r+e.g+e.b<1e-5)continue;}else if(!light(i,vP,L,e))continue;
  if(i==3&&uOut==1&&uGate<.5)e=uSunB;float nl=dot(N,L);if(nl<=0.)continue;float s=shadow(i,vP,N);c+=e*s*nl*A;if(gloss>0.){vec3 H=normalize(L+V);c+=e*s*nl*gloss*.35*pow(max(dot(N,H),0.),gloss>.5?160.:60.);}}
 vec3 am=uOut==1?uSkyB:uAmb;c+=A*(am*(.6+.4*N.y)+uGnd*(.5-.5*N.y));
 o=uOut==0?vec4(c*al,al):vec4(c,uOut==1?z:1.);}`],

leaf:[`uniform mat4 uM;layout(location=0)in vec2 aQ;layout(location=1)in vec3 iP;layout(location=2)in vec4 iN;layout(location=3)in vec4 iC;
uniform vec3 uLP[5],uLN[5],uLC[5],uSunD,uSunB,uSkyB,uEye,uFwd;uniform vec4 uLK[5];uniform float uTr;out vec3 vC;out vec2 vQ;out float vZ;
void main(){vec3 n=normalize(iN.xyz),r=normalize(cross(n,vec3(.3,1.,.2))),u=cross(r,n);vec3 P=iP+(r*aQ.x*.62+u*aQ.y)*iN.w;vQ=aQ;vZ=dot(P-uEye,uFwd);
 float s=dot(n,uSunD);vec3 A=iC.rgb,c=A*uSkyB*(.55+.45*abs(n.y))*iC.a;vec3 V=normalize(uEye-P),H=normalize(V+uSunD);
 c+=uSunB*(A*max(s,0.)+A*vec3(1.15,1.2,.55)*uTr*max(-s,0.))*mix(iC.a*iC.a,1.,.25);c+=uSunB*pow(abs(dot(n,H)),60.)*.5*iC.a*uTr;
 for(int i=0;i<3;i++)if(uLK[i].x>.5){vec3 d=uLP[i]-P;float d2=dot(d,d);d/=sqrt(d2);float k=max(dot(-d,uLN[i]),0.);if(k>0.)c+=uLC[i]*pow(k,uLK[i].y)/d2*A*(abs(dot(n,d))*.8+.1);}
 vC=c;gl_Position=uM*vec4(P,1.);}`,
`in vec3 vC;in vec2 vQ;in float vZ;uniform int uOut;out vec4 o;void main(){float w=1.-abs(vQ.y);if(abs(vQ.x)>w*1.3*(1.-.3*vQ.y)+.05)discard;o=vec4(vC*(.88+.24*step(0.,vQ.x)),uOut==1?vZ:1.);}`],

sky:[`out vec2 vS;void main(){vS=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(vS,1.,1.);}`,
`in vec2 vS;uniform vec3 uR,uU,uFwd,uZen,uHor,uSunD,uGlow;uniform vec2 uTan;uniform float uCloud;out vec4 o;void main(){vec3 d=normalize(uFwd+uR*vS.x*uTan.x+uU*vS.y*uTan.y);float y=max(d.y,0.);
 vec3 c=mix(uHor,uZen,pow(min(y*1.6,1.),.55));float s=max(dot(d,uSunD),0.);c+=uGlow*(pow(s,9.)*.35+pow(s,90.)*1.4+ss(.9994,.9998,s)*30.);
 vec2 p=d.xz/(d.y+.12)*1.4;float k=ss(.42,.75,fbm(p))*uCloud*ss(0.,.14,d.y);c=mix(c,(uHor*1.05+uGlow*.12)*1.15,k*.65);o=vec4(c,900.);}`],

// Gather blur: a background pixel spreads over its own blur circle, clipped by the aperture blades and by the lens barrel near the corners
blur:[0,`in vec2 vS;uniform sampler2D uT;uniform vec4 uCoc;uniform vec2 uPx;uniform vec4 uIris;out vec4 o;
float coc(float z){return min(abs(uCoc.x*(z-uCoc.y)/max(z,.05)),uCoc.z);}
void main(){vec2 uv=vS*.5+.5;float mx=uCoc.x>0.?uCoc.z:0.;vec4 c0=texture(uT,uv);mx=max(mx,.75);float sp=mx*1.6/sqrt(TAPS),lod=max(0.,log2(sp));vec4 s=vec4(0);vec2 cat=vS*uIris.w;
 for(float i=.5;i<TAPS;i++){float q=sqrt(i/TAPS),a=i*2.399963;float k=q;if(uIris.x>0.){float w=6.283185/uIris.x,b=mod(a+uIris.z,w)-w*.5;k*=mix(1.,cos(w*.5)/cos(b),uIris.y);}
  vec2 d=vec2(cos(a),sin(a))*k;if(length(d+cat)>1.03)continue;vec4 t=textureLod(uT,uv+d*mx*uPx,lod);float r=max(coc(t.a),.75);float w=ss(r+sp*.5,r-sp*.5,q*mx)/(r*r+sp*sp*.4);s+=vec4(min(t.rgb,vec3(60.)),1.)*w;}
 vec3 c=s.a>1e-9?s.rgb/s.a:c0.rgb;o=vec4(c,coc(c0.a));}`],

mixbg:[0,`in vec2 vS;uniform sampler2D uT,uB;out vec4 o;void main(){vec2 u=vS*.5+.5;vec4 b=texture(uB,u);vec3 a=textureLod(uT,u,0.).rgb;o=vec4(mix(a,b.rgb,ss(.6,1.6,b.a)),1.);}`],

spark:[`layout(location=0)in vec2 aQ;layout(location=1)in vec3 iP;layout(location=2)in vec4 iC;uniform mat4 uM;uniform vec3 uEye,uFwd;uniform vec4 uCoc;uniform vec2 uRes;uniform float uFpx,uK;uniform vec4 uIris,uKinds;out vec2 vQ;out vec3 vC;out vec2 vS;out float vR;
void main(){vec4 q=uM*vec4(iP,1.);float z=dot(iP-uEye,uFwd);float r=max(min(abs(uCoc.x*(z-uCoc.y)/max(z,.05)),uCoc.z),1.1);float g=iC.a<.5?uKinds.x:iC.a<1.5?uKinds.y:uKinds.z;
 vec3 e=iC.rgb*g*uK*uFpx*uFpx/(z*z*r*r);vC=min(e,vec3(30.));vQ=aQ;vR=r;vS=q.xy/q.w;if(z<.3||max(vC.r,max(vC.g,vC.b))<.003){gl_Position=vec4(3.,3.,3.,1.);return;}
 gl_Position=vec4(q.xy/q.w+aQ*(r+1.5)*2./uRes,0.,1.);}`,
`in vec2 vQ,vS;in vec3 vC;in float vR;uniform vec4 uIris;out vec4 o;void main(){float s=(vR+1.5)/vR;vec2 d=vQ*s;float r=length(d);if(uIris.x>0.){float w=6.283185/uIris.x,b=mod(atan(d.y,d.x)+uIris.z,w)-w*.5;r/=mix(1.,cos(w*.5)/cos(b),uIris.y);}
 float e=1.5/vR,a=ss(1.+e,1.-e,r)*ss(1.+e,1.-e,length(d+vS*uIris.w));o=vec4(vC*a*(.86+.3*ss(.72,.97,r)),0.);}`],

copy:[0,`in vec2 vS;uniform sampler2D uT;uniform float uG;out vec4 o;void main(){o=texture(uT,vS*.5+.5)*uG;}`],

final:[0,`in vec2 vS;uniform sampler2D uT,uB;uniform float uG,uGrain,uZeb,uUseB,uSeed;uniform vec2 uRes;out vec4 o;
vec3 curve(vec3 x){vec3 h=.6+.4*(1.-exp(-(x-.6)/.4));return mix(x,h,step(.6,x));}
void main(){vec2 u=vS*.5+.5;vec4 p=texture(uT,u)*uG;vec3 c=p.rgb;if(uUseB>.5)c+=texture(uB,u).rgb*max(0.,1.-p.a);
 if(uGrain>0.){vec2 q=floor(gl_FragCoord.xy/uRes*vec2(1000.));vec3 n=vec3(h21(q+uSeed),h21(q+31.7),h21(q+77.1))+vec3(h21(q+5.3),h21(q+11.9),h21(q+53.))-1.;c=max(c+mix(vec3(n.x),n,.35)*uGrain*sqrt(c+.004),0.);}
 vec3 d=curve(c);d=mix(d*12.92,1.055*pow(max(d,1e-5),vec3(1./2.4))-.055,step(.0031308,d));
 if(uZeb>.5&&min(c.r,min(c.g,c.b))>1.55)d=mod(gl_FragCoord.x+gl_FragCoord.y,10.)<5.?vec3(.05):vec3(1.);o=vec4(d,1.);}`],

line:[`uniform mat4 uM;layout(location=0)in vec3 aP;layout(location=1)in vec4 aC;out vec4 vC;void main(){vC=aC;gl_Position=uM*vec4(aP,1.);}`,`in vec4 vC;out vec4 o;void main(){o=vec4(vC.rgb*vC.a,vC.a);}`]
};

class GLX{
  constructor(cv){
    const gl=this.gl=cv.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
    if(!gl)throw Error('webgl2');
    this.hf=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');if(!this.hf)throw Error('float');
    this.f32=!!gl.getExtension('EXT_color_buffer_float')&&!!gl.getExtension('EXT_float_blend');gl.getExtension('OES_texture_float_linear');
    this.P={};for(const k in SH)this.P[k]=this.prog(k,...SH[k]);
    this.empty=gl.createVertexArray();
  }
  prog(name,vs,fs){const gl=this.gl,H='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n#define TAPS '+(self.TAPS||150)+'.\n',p=gl.createProgram();
    if(!vs)vs=SH.sky[0];
    for(const[t,s]of[[gl.VERTEX_SHADER,H+vs],[gl.FRAGMENT_SHADER,H+NOISE+fs]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(name+': '+gl.getShaderInfoLog(h));gl.attachShader(p,h)}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(name+': '+gl.getProgramInfoLog(p));
    const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name.replace('[0]','')]=[gl.getUniformLocation(p,a.name),a.type]}
    return{p,u}}
  use(k,v){const gl=this.gl,P=this.P[k];gl.useProgram(P.p);this.set(P,v);return P}
  set(P,v){const gl=this.gl;for(const k in v){const u=P.u[k],x=v[k];if(!u||x==null)continue;const[l,t]=u;
    if(t===gl.FLOAT)x.length?gl.uniform1fv(l,x):gl.uniform1f(l,x);else if(t===gl.FLOAT_VEC2)gl.uniform2fv(l,x);else if(t===gl.FLOAT_VEC3)gl.uniform3fv(l,x);else if(t===gl.FLOAT_VEC4)gl.uniform4fv(l,x);else if(t===gl.FLOAT_MAT4)gl.uniformMatrix4fv(l,false,x);else gl.uniform1i(l,x)}}
  tex(w,h,fmt,o={}){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);const F={h:[gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT],f:[gl.RGBA32F,gl.RGBA,gl.FLOAT]}[fmt];
    if(o.mip)gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,F[0],w,h);else gl.texImage2D(gl.TEXTURE_2D,0,F[0],w,h,0,F[1],F[2],null);
    const lin=fmt==='h'?gl.LINEAR:gl.NEAREST;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mip?gl.LINEAR_MIPMAP_LINEAR:lin);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,lin);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
  target(w,h,fmt='h',depth=false,o){const gl=this.gl,T={w,h,t:this.tex(w,h,fmt,o),f:gl.createFramebuffer()};gl.bindFramebuffer(gl.FRAMEBUFFER,T.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,T.t,0);
    if(depth){T.d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,T.d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,T.d)}return T}
  free(T){if(!T)return;const gl=this.gl;gl.deleteTexture(T.t);gl.deleteFramebuffer(T.f);if(T.d)gl.deleteRenderbuffer(T.d)}
  to(T,clear){const gl=this.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,T?T.f:null);if(T)gl.viewport(0,0,T.w,T.h);if(clear){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|(T&&T.d?gl.DEPTH_BUFFER_BIT:0))}}
  bind(u,t,k=this.gl.TEXTURE_2D){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(k,t)}
  quad(){const gl=this.gl;gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(this.empty);gl.drawArrays(gl.TRIANGLES,0,3)}
  vao(list,idx){const gl=this.gl,o={v:gl.createVertexArray(),b:[]};gl.bindVertexArray(o.v);for(const a of list){const b=gl.createBuffer();o.b.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a.d,a.dyn?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);gl.enableVertexAttribArray(a.i);gl.vertexAttribPointer(a.i,a.n,a.t||gl.FLOAT,!!a.nz,0,0);if(a.div)gl.vertexAttribDivisor(a.i,a.div)}
    if(idx){const b=gl.createBuffer();o.b.push(b);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW)}gl.bindVertexArray(null);return o}
  drop(o){if(!o)return;const gl=this.gl;o.b.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(o.v)}
  image(img){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);const e=gl.getExtension('EXT_texture_filter_anisotropic');if(e)gl.texParameterf(gl.TEXTURE_2D,e.TEXTURE_MAX_ANISOTROPY_EXT,4);return t}
}
