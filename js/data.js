// Gear, natural light, poses and templates. Outputs are typical published figures, rounded.
const FLASH={speedlight:{n:'Speedlight',gn:36},s200:{n:'200 Ws strobe',gn:56},s400:{n:'400 Ws strobe',gn:76}};
const LED={l60:{n:'60 W LED',cd:6000},l150:{n:'150 W LED',cd:20000},l300:{n:'300 W LED',cd:42000}};
const REFL={white:{n:'White reflector',r:.85,m:1},silver:{n:'Silver reflector',r:1.7,m:2.6}};
// w,h in metres; loss in stops against a bare standard reflector; m = how tightly the beam falls off
const MOD={
  bare:{n:'Bare head, 18 cm',w:.18,h:.18,s:1,loss:0,m:2.5,d:.12},
  dish:{n:'Beauty dish, 55 cm',w:.55,h:.55,s:3,loss:1.2,m:2.4,d:.16},
  umb:{n:'Shoot-through umbrella, 100 cm',w:1,h:1,s:1,loss:1.9,m:.7,d:.25},
  soft:{n:'Softbox, 60 × 90 cm',w:.6,h:.9,s:0,loss:1.7,m:1.5,d:.35},
  octa:{n:'Octabox, 120 cm',w:1.2,h:1.2,s:1,loss:2,m:1.5,d:.45},
  bigocta:{n:'Octabox, 180 cm',w:1.8,h:1.8,s:1,loss:2.5,m:1.4,d:.6},
  strip:{n:'Strip box, 30 × 120 cm',w:.3,h:1.2,s:0,loss:2,m:1.6,d:.3},
  ring:{n:'Ring light, 45 cm',w:.45,h:.45,s:2,loss:1.3,m:1.6,d:.06},
  panel:{n:'LED panel, 30 × 60 cm',w:.3,h:.6,s:0,loss:1,m:1.2,d:.05}};
const GEL={none:{n:'No gel'},cto4:{n:'¼ CTO, slightly warm',k:4500},cto2:{n:'½ CTO, warm',k:3800},cto:{n:'Full CTO, tungsten',k:3200},ctb:{n:'½ CTB, cool',k:8500},red:{n:'Red',c:[1.9,.08,.06]},teal:{n:'Teal',c:[.05,1.1,1.25]},mag:{n:'Magenta',c:[1.5,.12,1.05]}};
const OUTN={noon:{n:'Midday sun',sun:90000,k:5400,sky:16000,sk:7600,el:58},golden:{n:'Golden hour',sun:7500,k:3000,sky:3600,sk:6900,el:9},cloud:{n:'Overcast',sun:0,k:6500,sky:11000,sk:6600,el:50},shade:{n:'Open shade',sun:0,k:5400,sky:4200,sk:7400,el:50},blue:{n:'Blue hour',sun:0,k:5000,sky:38,sk:9800,el:-4},night:{n:'Night',sun:0,k:4000,sky:2.2,sk:4600,el:-20}};
const INN={window:{n:'Window, cloudy sky',lum:1500,k:6300,room:70,rk:5600},winsun:{n:'Window, direct sun',lum:2600,k:6800,room:850,rk:4900,sun:26000},evening:{n:'Evening, room lamps',lum:.4,k:9000,room:45,rk:2900},dark:{n:'Blackout studio',lum:0,k:5500,room:.25,rk:4500}};
const FRAME={head:{n:'Headshot',h:.5},half:{n:'Waist up',h:1.0},three:{n:'Knees up',h:1.42},full:{n:'Full body',h:2.12}};
// lay = extra height for hands resting on thick trousers. t = the skin tone each person starts with, on the ten-step Monk scale. Any person can take any tone.
const PEOPLE={woman1:{n:'Woman, long hair',t:3},woman2:{n:'Woman, ponytail',t:4.4},woman3:{n:'Woman, afro',t:7.6},man1:{n:'Man, denim shirt',t:8},man2:{n:'Man, dark suit',t:3.6,lay:.012},man3:{n:'Man, field jacket',t:4.8,lay:.036},person1:{n:'Androgynous, short hair',t:4,lay:.036},person2:{n:'Androgynous, braid',t:6.6,lay:.036}};
// Monk Skin Tone Scale by Dr. Ellis Monk, CC BY 4.0
const MONK=['#f6ede4','#f3e7db','#f7ead0','#eadaba','#d7bd96','#a07e56','#825c43','#604134','#3a312a','#292420'];
const LUM=c=>.2126*c[0]+.7152*c[1]+.0722*c[2],MONKL=MONK.map(h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**2.2));
// a tone between two swatches, blended evenly to the eye
const monk=t=>{const i=Math.min(8,Math.max(0,Math.floor(t-1))),f=t-1-i;return MONKL[i].map((v,j)=>Math.exp(Math.log(v)*(1-f)+Math.log(MONKL[i+1][j])*f))};
const css=c=>'rgb('+c.map(v=>Math.round(255*Math.min(1,v)**(1/2.2)))+')';
// how much light the skin itself returns: the swatches run from paper white to black, real skin covers less
const reflect=t=>.622*LUM(monk(t))**.755;

// Poses. Arm targets are where the wrist goes, measured from a body part; e = which way the elbow points; hd/pn = fingers and palm.
const hang=(x,o={})=>({at:'root',w:[x*.27,-.05,.04],e:[x*.6,0,-1],hd:[x*.06,-1,.12],pn:[-x,0,-.15],c:26,...o});
const pocket=x=>({at:'pelvis.'+(x>0?'L':'R'),w:[x*.17,.025,.055],e:[x*1,.1,-1],hd:[-x*.10,-1,.12],pn:[-x,0,-.1],c:8});
const stand={legL:{p:[.105,.02],yaw:14},legR:{p:[-.105,0],yaw:-12}};
const weight={hip:[-.045,-.012,-.02],hipR:[0,0,-5],spine:[0,0,9],legR:{p:[-.075,-.03],yaw:-16,k:[-.1,0,1]},legL:{p:[.17,.12],yaw:24,k:[.35,0,1]}};
const cross={armR:{at:'spine01',w:[.075,-.225,.20],e:[-1,-.75,.1],hd:[.86,.22,-.5],pn:[-.4,-.2,-1],c:18},armL:{at:'spine01',w:[-.085,-.165,.245],e:[1,-.8,.15],hd:[-.9,.12,-.42],pn:[.35,-.1,-1],c:24}};
const POSES={
  straight:{n:'Square to camera',for:'head',tip:'Direct and symmetrical. Push the forehead slightly forward and down to define the jaw.',turn:0,...stand,armL:hang(1),armR:hang(-1),jut:5,chin:3},
  quarter:{n:'Three-quarter turn',for:'head',tip:'The default headshot: body turned 30 to 45°, face back to the lens, shoulders dropped.',turn:35,...stand,armL:hang(1,{sh:-11}),armR:hang(-1,{sh:-11}),jut:5,chin:2,tilt:3},
  crossed:{n:'Crossed arms',for:'both',tip:'Turn the body so it does not look like a barrier, and keep the fingers in view.',turn:20,...weight,spine:[0,0,5],...cross,jut:4,chin:2},
  lean:{n:'Lean in',for:'head',tip:'Hinge a little from the hips towards the lens. It reads as engaged and lengthens the neck.',turn:22,hip:[0,-.02,-.06],hipR:[9,0,0],spine:[13,0,0],...stand,armL:hang(1,{w:[.24,-.02,.17]}),armR:hang(-1,{w:[-.24,-.02,.17]}),jut:6,chin:-2,tilt:4},
  shoulder:{n:'Over the shoulder',for:'both',tip:'Body turned well away, face back over the near shoulder. Watch for neck creases.',turn:84,hip:[0,-.01,0],spine:[0,-14,-3],legL:{p:[.09,.1],yaw:10},legR:{p:[-.1,-.04],yaw:-12},armL:hang(1,{sh:-10}),armR:hang(-1),jut:2,chin:1,tilt:-3},
  chin:{n:'Hand to chin',for:'head',tip:'Keep the hand light, with its edge to the lens rather than the back of it.',turn:18,...stand,spine:[5,0,2],armR:{at:'head',w:[-.045,-.182,.105],e:[-.45,-1,.25],hd:[.3,1,.05],pn:[.5,.1,-1],c:66,th:.1},armL:{at:'spine01',w:[-.09,-.29,.225],e:[1,-.9,.1],hd:[-1,.05,-.1],pn:[0,.1,-1],c:26},jut:5,chin:0,tilt:-5},
  weight:{n:'Weight on the back leg',for:'full',tip:'One hip drops, the front knee stays soft, and the shoulders tilt the other way.',turn:22,...weight,armL:hang(1,{w:[.30,-.03,.05]}),armR:hang(-1,{w:[-.29,-.02,.0]}),jut:3},
  pockets:{n:'Hands in pockets',for:'full',tip:'Leave the thumbs out and the elbows loose, so there is a gap at the waist.',turn:16,...weight,armL:pocket(1),armR:pocket(-1),jut:3,chin:1},
  hip:{n:'Hand on hip',for:'full',tip:'The bent arm opens a gap at the waist. Turn that side slightly away from the lens.',turn:-24,...weight,armR:{at:'root',w:[-.185,.075,.035],e:[-1,0,-.35],hd:[.62,-.35,.55],pn:[.65,-.1,-.6],c:18},armL:hang(1,{w:[.29,-.04,.06]}),jut:3,tilt:3},
  walk:{n:'Walking',for:'full',tip:'Ask for a slow walk and shoot as the front foot lands. Focus tracking helps.',turn:8,hip:[0,-.035,0],hipR:[2,-7,0],spine:[1,15,0],legL:{p:[.06,.33],yaw:3,pitch:-12},legR:{p:[-.07,-.34,.06],yaw:-4,pitch:34},armR:{at:'root',w:[-.25,.0,.22],e:[-.5,0,-1],hd:[.08,-.9,.45],pn:[1,0,0],c:28},armL:{at:'root',w:[.27,.0,-.19],e:[.5,0,-1],hd:[-.05,-1,-.2],pn:[-1,0,0],c:28},jut:2},
  wall:{n:'Leaning on a wall',for:'full',prop:'wall',tip:'Shoulder on the wall, hips away from it, and the outside leg crossed in front.',turn:14,hip:[-.02,-.02,0],hipR:[0,0,7],spine:[0,0,6],legL:{p:[.13,.02],yaw:10},legR:{p:[.2,.17],yaw:-6,k:[-.4,0,1]},armR:pocket(-1),armL:hang(1,{w:[.27,-.03,.06]}),jut:3,tilt:-3},
  stool:{n:'Seated, upright',for:'both',prop:'stool',tip:'Sit on the front edge with a long back. Hands rest in the lap or on the thighs.',turn:28,hip:[0,-.235,-.02],hipR:[2,0,0],spine:[2,0,0],legL:{p:[.17,.36],yaw:14,k:[.3,.5,1]},legR:{p:[-.13,.24],yaw:-10,k:[-.2,.5,1]},armL:{at:'lowerleg01.L',w:[-.02,.112,-.13],e:[1,-.3,-.6],world:1,hd:[-.25,-.35,1],pn:[0,-1,-.3],c:20},armR:{at:'lowerleg01.R',w:[.02,.112,-.13],e:[-1,-.3,-.6],hd:[.25,-.35,1],pn:[0,-1,-.3],c:20},jut:4,tilt:2},
  elbows:{n:'Seated, elbows on knees',for:'both',prop:'box',tip:'Leaning in brings the face towards the lens and puts the hands in the frame.',turn:16,hip:[0,-.42,-.08],hipR:[16,0,0],spine:[22,0,0],legL:{p:[.23,.34],yaw:18,k:[.4,.6,1]},legR:{p:[-.23,.32],yaw:-18,k:[-.4,.6,1]},armL:{at:'root',w:[.05,.17,.50],e:[.9,-1,.0],hd:[-.75,-.35,.5],pn:[-.4,-.1,-1],c:34},armR:{at:'root',w:[-.05,.14,.49],e:[-.9,-1,.0],hd:[.75,-.3,.55],pn:[.3,-.1,-1],c:34},jut:6,chin:-8}
};
