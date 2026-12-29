"""Builds people/<person>.json + textures from MakeHuman's CC0 assets.
usage: python3 build_people.py <makehuman data dir> <system assets dir> <out dir> [ids]   with ids, only those people are rebuilt and the shared skins are left alone"""
import sys,os,re,json,base64,glob
import numpy as np
from PIL import Image
D,SYS,OUT=sys.argv[1:4];ONLY=sys.argv[4:]
def lines(p):
    with open(p,encoding='utf8',errors='replace') as f:
        for l in f:
            l=l.strip()
            if l and l[0]!='#': yield l
def obj(p):
    v,vt,F=[],[],[];g=''
    for l in lines(p):
        t=l.split()
        if t[0]=='v': v.append([float(x) for x in t[1:4]])
        elif t[0]=='vt': vt.append([float(x) for x in t[1:3]])
        elif t[0] in('g','o'): g=t[1] if len(t)>1 else ''
        elif t[0]=='f':
            q=[(int(a.split('/')[0])-1,int(a.split('/')[1])-1 if '/' in a and a.split('/')[1] else 0) for a in t[1:]]
            F.append((g,q))
    return np.array(v),np.array(vt) if vt else np.zeros((1,2)),F
V0,VT,F0=obj(D+'/3dobjs/base.obj')
def target(V,name,w):
    p=D+'/targets/'+name+'.target'
    for l in lines(p):
        i,x,y,z=l.split();V[int(i)]+=w*np.array([float(x),float(y),float(z)])
def mhclo(p):
    m=dict(map=[],dele=set(),scale={},mat=None,obj=None,name='',z=0);sec=''
    for l in lines(p):
        t=l.split();k=t[0]
        if k in('x_scale','y_scale','z_scale'): m['scale'][k[0]]=(int(t[1]),int(t[2]),float(t[3]))
        elif k=='obj_file': m['obj']=' '.join(t[1:])
        elif k=='material': m['mat']=' '.join(t[1:])
        elif k=='z_depth': m['z']=int(t[1])
        elif k=='verts': sec='v'
        elif k=='delete_verts': sec='d'
        elif k=='weights': sec='w'
        elif sec=='v' and re.match(r'^-?\d+$',k):
            if len(t)==1: m['map'].append(((int(k),)*3,(1,0,0),(0,0,0)))
            else: m['map'].append((tuple(map(int,t[:3])),tuple(map(float,t[3:6])),tuple(map(float,t[6:9])) if len(t)>=9 else (0,0,0)))
        elif sec=='d':
            i=0
            while i<len(t):
                if i+2<len(t) and t[i+1]=='-': m['dele']|=set(range(int(t[i]),int(t[i+2])+1));i+=3
                else: m['dele'].add(int(t[i]));i+=1
    return m
def mat(p):
    o={}
    for l in lines(p):
        t=l.split(None,1)
        if len(t)>1:o[t[0]]=t[1]
    return o
# ---- skeleton, reduced to the bones a pose needs
R=json.load(open(D+'/rigs/default.mhskel'));W=json.load(open(D+'/rigs/default_weights.mhw'))['weights']
B=R['bones']
def keep(b):
    return bool(re.match(r'^(root|spine|clavicle|upperarm|lowerarm|wrist|finger|neck|head$|eye\.|pelvis|upperleg|lowerleg|foot|shoulder)',b))
bones=[];
def add(b):
    if b in bones:return
    p=B[b]['parent']
    while p and not keep(p):p=B[p]['parent']
    if p:add(p)
    bones.append(b)
for b in B:
    if keep(b):add(b)
par=[]
for b in bones:
    p=B[b]['parent']
    while p and not keep(p):p=B[p]['parent']
    par.append(bones.index(p) if p else -1)
WM=np.zeros((len(V0),len(bones)))
for b,l in W.items():
    k=b
    while not keep(k):k=B[k]['parent']
    j=bones.index(k)
    for i,w in l: WM[i,j]+=w
s=WM.sum(1);WM[s==0,0]=1;WM/=WM.sum(1,keepdims=True)
def find(name,sub):
    r=[p for p in glob.glob(f'{SYS}/**/{sub}/**/*.mhclo',recursive=True) if os.path.basename(p)[:-6].lower()==name.lower()]
    if not r: raise SystemExit('no '+sub+' '+name)
    return r[0]
def normals(V,T):
    N=np.zeros_like(V);n=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3):np.add.at(N,T[:,k],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
def b64(a):return base64.b64encode(a.tobytes()).decode()
SEEN={}
def build(P):
    V=V0.copy()
    for t,w in P['targets']:target(V,t,w)
    parts=[]
    def emit(kind,verts,wm,vt,faces,tex=None,**kw):
        T=[];
        for q in faces:
            for k in range(1,len(q)-1):T.append((q[0],q[k],q[k+1]))
        tri=np.array([[c[0] for c in t] for t in T]);N=normals(verts,tri)
        idx={};pos=[];uv=[];nn=[];ww=[];I=[]
        for t in T:
            for c in t:
                if c not in idx:idx[c]=len(pos);pos.append(verts[c[0]]);uv.append(vt[c[1]]);nn.append(N[c[0]]);ww.append(wm[c[0]])
                I.append(idx[c])
        ww=np.array(ww);o=np.argsort(-ww,axis=1)[:,:4];w4=np.take_along_axis(ww,o,1);w4/=w4.sum(1,keepdims=True)
        q=np.round(w4*255).astype(int);q[:,0]+=255-q.sum(1)
        parts.append(dict(kind=kind,tex=tex,n=len(pos),**kw,pos=(np.array(pos)-ORG)*.1,uv=np.array(uv),nrm=np.array(nn),bi=o,bw=q,idx=np.array(I)))
    ground=V[[i for g,q in F0 if g=='body' for i,_ in q],1].min()
    clothes=[(c,mhclo(find(c,'clothes'))) for c in P['clothes']]
    dele=set()
    def fit(m):
        vv=[];wm=[]
        sc=[]
        for ax,k in enumerate('xyz'):
            if k in m['scale']:
                a,b,d=m['scale'][k];sc.append(abs(V[a][ax]-V[b][ax])/d)
            else:sc.append(1)
        for i,w,d in m['map']:
            vv.append(sum(w[k]*V[i[k]] for k in range(3))+np.array(d)*sc)
            x=sum(max(w[k],0)*WM[i[k]] for k in range(3));wm.append(x/max(x.sum(),1e-9))
        return np.array(vv),np.array(wm)
    fitted=[]
    for c,m in clothes:
        p=find(c,'clothes');v,vt,f=obj(os.path.join(os.path.dirname(p),m['obj']));vv,wm=fit(m);fitted.append((c,p,m,vv,wm,vt,f));dele|=m['dele']
    floor=min([ground]+[x[3][:,1].min() for x in fitted])
    ORG=np.array([0,floor,0])
    globals()['ORG']=ORG
    if P.get('skirt'):
        # thighs well above the hem never show, and would poke through when the person sits
        leg=WM[:,[i for i,b in enumerate(bones) if b.startswith(('upperleg','pelvis'))]].sum(1);hem=next(x[3] for x in fitted if x[0]==P['skirt'])[:,1].min();dele|=set(np.nonzero((leg>.5)&(V[:,1]>hem+.7))[0].tolist())
    body=[q for g,q in F0 if g=='body' and not all(i in dele for i,_ in q)]
    CV=np.concatenate([x[3] for x in fitted]);VS=V.copy();T=np.array([[q[0][0],q[k][0],q[k+1][0]] for q in body for k in range(1,len(q)-1)]);NN=normals(V,T);u=np.unique(T);hands=WM[:,[i for i,b in enumerate(bones) if b.startswith(('finger','wrist'))]].sum(1)
    for i in u:
        if hands[i]>.3:continue
        d=CV-V[i];r=np.einsum('ij,ij->i',d,d);j=r.argmin()
        if r[j]<.15**2 and d[j]@NN[i]<.06:VS[i]-=NN[i]*.07
    emit('skin',VS,WM,VT,body);LIT,DEEP=P['skin'];
    for k in(LIT,DEEP):SEEN.setdefault(k,[]).extend(body)
    def proxy(name,sub,kind,size,fmt,**kw):
        p=find(name,sub);m=mhclo(p);v,vt,f=obj(os.path.join(os.path.dirname(p),m['obj']));vv,wm=fit(m)
        mt=mat(os.path.join(os.path.dirname(p),m['mat']));t=mt.get('diffuseTexture');im=Image.open(os.path.join(os.path.dirname(os.path.join(os.path.dirname(p),m['mat'])),t))
        out=f"{P['id']}-{kind}{len(parts)}.{fmt}"
        im=im.convert('RGBA' if fmt=='webp' else 'RGB');k=size/max(im.size);im=im.resize((round(im.size[0]*k),round(im.size[1]*k)),Image.LANCZOS) if k<1 else im
        if kind=='hair' and P.get('hairtint'):
            a=np.array(im).astype(float);l=a[...,:3].mean(2,keepdims=True);l=l/max(1,l[a[...,3]>128].mean());a[...,:3]=np.clip(l*np.array(P['hairtint']),0,255)*.85+a[...,:3]*.15;im=Image.fromarray(a.astype('u1'))
        if name in FIX:im=FIX[name](im)
        im.save(f'{OUT}/{out}',**({'quality':86} if fmt=='jpg' else {'quality':90,'method':6}))
        emit(kind,vv,wm,vt,[q for _,q in f if not(name=='shoes02' and 'female_casualsuit02' not in P['clothes'] and min(vv[i][1] for i,_ in q)-ORG[1]>1.0)],tex=out,name=name,**kw)
    for c,p,m,vv,wm,vt,f in fitted:proxy(c,'clothes','cloth',1024,'jpg',tint=P.get('tint',{}).get(c))
    proxy(P['hair'],'hair','hair',1024,'webp',tint=P.get('hairtint'))
    proxy(P['brows'],'eyebrows','brow',256,'webp',tint=P.get('hairtint'))
    proxy(P['lashes'],'eyelashes','lash',256,'webp')
    # eyes
    p=D+'/eyes/high-poly/high-poly.mhclo';m=mhclo(p);v,vt,f=obj(D+'/eyes/high-poly/high-poly.obj');vv,wm=fit(m)
    emit('eye',vv,wm,vt,[q for _,q in f],tex='eye.png')
    J=R['joints'];head=[((V[J[B[b]['head']]].mean(0))-ORG)*.1 for b in bones];tail=[((V[J[B[b]['tail']]].mean(0))-ORG)*.1 for b in bones]
    allv=np.concatenate([x['pos'] for x in parts]);lo,hi=allv.min(0),allv.max(0)
    st=dict(pos=[],uv=[],nrm=[],bi=[],bw=[],idx=[]);meta=[];vo=io=0
    for x in parts:
        st['pos'].append(np.round((x['pos']-lo)/(hi-lo)*65535).astype('<u2'))
        st['uv'].append(np.round(np.clip(x['uv'],0,1)*65535).astype('<u2'));st['nrm'].append(np.round(x['nrm']*127).astype('i1'))
        st['bi'].append(x['bi'].astype('u1'));st['bw'].append(x['bw'].astype('u1'));st['idx'].append((x['idx']+vo).astype('<u2'))
        meta.append({k:x[k] for k in('kind','tex','name','tint') if x.get(k)}|dict(first=io,count=len(x['idx']),v0=vo,vn=x['n']));vo+=x['n'];io+=len(x['idx'])
    assert vo<65536
    o=dict(license='MakeHuman system assets, CC0 1.0',name=P['id'],skin=dict(light=f'skin-{LIT}.jpg',deep=f'skin-{DEEP}.jpg',lm=MEAN(LIT),dm=MEAN(DEEP)),verts=vo,lo=lo.round(5).tolist(),hi=hi.round(5).tolist(),bones=bones,parent=par,head=np.round(head,5).tolist(),tail=np.round(tail,5).tolist(),parts=meta,**{k:b64(np.concatenate(v)) for k,v in st.items()})
    json.dump(o,open(f"{OUT}/{P['id']}.json",'w'),separators=(',',':'))
    print(P['id'],vo,'verts',io//3,'tris',os.path.getsize(f"{OUT}/{P['id']}.json")//1024,'KB','height',round(hi[1],2))
def find_skin(n):
    r=[p for p in glob.glob(f'{SYS}/skins/{n}/*.png')]
    if not r:raise SystemExit('no skin '+n)
    return sorted(r,key=len)[0]
def MEAN(n):
    # typical colour of the cheeks and forehead, in linear light
    a=np.array(Image.open(find_skin(n)).convert('RGB').resize((512,512),Image.BOX)).astype(float)/255;c=a[int(.41*512):int(.65*512),int(.80*512):int(.94*512)].reshape(-1,3)
    return np.median(c**2.2,0).round(4).tolist()
def skinmap(im,vt,faces):
    # keep only the texels that visible skin uses, so nothing under the clothes ships
    from PIL import ImageDraw,ImageFilter
    w,h=im.size;m=Image.new('L',im.size,0);d=ImageDraw.Draw(m)
    for q in faces:d.polygon([(vt[t][0]*w,(1-vt[t][1])*h) for _,t in q],fill=255)
    m=m.filter(ImageFilter.MaxFilter(9));a=np.array(im);c=a[np.array(m)>0].mean(0).astype(int)
    return Image.composite(im,Image.new('RGB',im.size,tuple(int(x) for x in c)),m)
def shorts(im):
    # plain tee, no logo or trim
    a=np.array(im).astype(float);h,w=a.shape[:2];y,x=np.mgrid[0:h,0:w]
    k=np.clip((.095-np.hypot(x/w-.787,y/h-.232))/.012,0,1)[...,None];a=a*(1-k)+np.roll(a,int(.48*w),1)*k
    top=((y/h<.405)|((x/w>.725)&(y/h<.86)&(y/h>.565)))&(a.max(2)-a.min(2)>30)
    v=np.where(a[...,2]>a[...,0],a[...,2]/150,a[...,0]/235);v=np.clip(.5+.5*v,0,1.12)[...,None]
    return Image.fromarray(np.clip(np.where(top[...,None],v*np.array([176,122,44]),a),0,255).astype('u1'))
def plain(im):
    a=np.array(im).astype(float);h,w=a.shape[:2];y,x=np.mgrid[0:h,0:w];top=(y/h<.42)&((a.max(2)-a.min(2)>10)|(a.mean(2)<188))
    from PIL import ImageFilter
    m=np.array(Image.fromarray((top*255).astype('u1')).filter(ImageFilter.MaxFilter(9)))>0;a[m]=[207,207,207]
    t=(y/h<.42)[...,None];return Image.fromarray(np.clip(np.where(t,a*np.array([.50,.62,.60]),a),0,255).astype('u1'))
def tee(im):
    a=np.array(im).astype(float);h,w=a.shape[:2];y,x=np.mgrid[0:h,0:w]
    r=np.hypot(x/w-.785,y/h-.235);k=np.clip((.098-r)/.012,0,1)[...,None]
    a=a*(1-k)+np.roll(a,int(.49*w),1)*k
    sat=a.max(2)-a.min(2);top=((y/h<.45)|((x/w>.71)&(y/h<.86)&(y/h>.55)))&(sat>45)
    v=np.where(a[...,2]>a[...,0],a[...,2]/160,a[...,0]/225);v=np.clip(.55+.45*v,0,1.15)[...,None]
    a=np.where(top[...,None],v*np.array([214,203,184]),a)
    return Image.fromarray(np.clip(a,0,255).astype('u1'))
def blouse(im):
    from PIL import ImageFilter
    a=np.array(im).astype(float);b=np.array(im.filter(ImageFilter.GaussianBlur(14))).astype(float);h,w=a.shape[:2];y,x=np.mgrid[0:h,0:w]
    top=(y/h>.515)|(x/w>.76);v=np.clip(b.mean(2)/60,.88,1.05)[...,None]
    return Image.fromarray(np.clip(np.where(top[...,None],v*np.array([122,38,48]),a*1.15),0,255).astype('u1'))
def lift(im):
    a=np.array(im).astype(float);return Image.fromarray(np.clip(26+a*.95,0,255).astype('u1'))
FIX={'female_casualsuit02':shorts,'male_casualsuit06':plain,'female_casualsuit01':tee,'female_elegantsuit01':blouse,'shoes03':lift,'male_elegantsuit01':lambda i:Image.fromarray(np.clip(np.array(i)*np.array([1.05,1.15,1.45])+4,0,255).astype('u1'))}
def body(races,fem,extra=()):
    # races and the female/male mix are weights over MakeHuman's own body shapes
    o=[]
    for sex,w in(('female',fem),('male',1-fem)):
        if w:o+=[(f'macrodetails/{r}-{sex}-young',w*k) for r,k in races.items()]+[(f'macrodetails/universal-{sex}-young-averagemuscle-averageweight',w),(f'macrodetails/proportions/{sex}-young-averagemuscle-averageweight-idealproportions',.5*w)]
    return o+[(f'expression/units/{r}/mouth-corner-puller',.35*k) for r,k in races.items()]+list(extra)
PEOPLE=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'people.json')))
if __name__=='__main__':
    e=Image.open(D+'/eyes/materials/brown_eye.png').convert('RGBA').resize((512,512),Image.LANCZOS);a=np.array(e).astype(float);r,g,b=a[...,0],a[...,1],a[...,2]
    k=np.clip((r-g-28)/40,0,1)[...,None]*np.clip((190-g)/40,0,1)[...,None];l=(r*.6+g*.4)[...,None]
    a[...,:3]=a[...,:3]*(1-k)+k*np.clip(l*np.array([1.25,.86,.50])+6,0,255);Image.fromarray(a.astype('u1')).save(OUT+'/eye.png',optimize=True)
    for P in PEOPLE:
        if ONLY and P['id'] not in ONLY:continue
        P['targets']=body(P['faces'],P['female'],P.get('extra',[]));build(P)
    for k,f in ({} if ONLY else SEEN).items():skinmap(Image.open(find_skin(k)).convert('RGB').resize((1536,1536),Image.LANCZOS),VT,f).save(f'{OUT}/skin-{k}.jpg',quality=88)
