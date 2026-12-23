"""Prepara il manichino 3D dell'app e salva ../corpo.bin.
Uso: python3 tools/corpo.py   (servono numpy e scipy; la prima volta scarica i file di base)
Il corpo parte dalla mesh di base di MakeHuman, rilasciata con licenza CC0 (pubblico dominio):
https://github.com/makehumancommunity/makehuman . Qui viene adattata allo scheletro dell'app,
riceve una testa liscia, i solchi dei muscoli, i pantaloncini, i pesi delle ossa e le zone dei muscoli.
Unita' come nel motore 2D: 1 u = 0,78 cm circa. Origine al centro del bacino, x avanti, y su, z verso destra.
Si salva solo la meta' destra (z>=0): l'app la specchia."""
import numpy as np, struct, os, json, urllib.request
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator as pchip
V=np.array
QUI=os.path.dirname(os.path.abspath(__file__)); BASE=os.environ.get('MH_DIR',os.path.join(QUI,'.base'))
URL='https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/'
def nz(a): a=np.asarray(a,float); return a/np.linalg.norm(a)

# ---- articolazioni a riposo (uguali in corpo3d.js)
S=V([0.,68.,26.]); ad=nz([0,-1,1.]); EL=S+ad*40; WR=EL+ad*38
H=V([0.,0.,12.5]); ld=nz([0,-54,7.]); KN=H+ld*54; AN=KN+ld*52
MUS=['quad','ham','glute','calf','abd','add','bic','brach','fore','tri','pec','delt','rear','deltm','lat','trap','low','abs','obl','hipf','tva','serr','romb','cuff']

def frame(d):               # asse lungo, avanti, laterale
    d=nz(d); z=V([0,0,1.]); z=nz(z-d*(z@d)); f=nz(np.cross(-d,z)); return d,f,z
AF=frame(ad); LF=frame(ld)
def at(o,L,F,t,f=0,l=0): return o+F[0]*L*t+F[1]*f+F[2]*l

def ell(p,c,r,R=None):
    q=p-c
    if R is not None: q=q@np.asarray(R).T
    k0=np.sqrt((( q/r)**2).sum(-1)); k1=np.sqrt(((q/(np.asarray(r)**2))**2).sum(-1))+1e-9
    return k0*(k0-1)/k1
def spin(p,A,B,rf,rl,F,ext=1.0):   # muscolo a fuso tra A e B
    A=V(A);B=V(B);d=nz(B-A); l=F[2]-d*(F[2]@d); l=nz(l); f=np.cross(-d,l)
    return ell(p,(A+B)/2,V([rf,np.linalg.norm(B-A)/2*ext,rl]),V([f,d,l]))
def cone(p,a,b,r1,r2):
    a=V(a,dtype=float);b=V(b,dtype=float);ab=b-a;t=np.clip(((p-a)@ab)/(ab@ab),0,1)
    return np.linalg.norm(p-a-t[...,None]*ab,axis=-1)-(r1+(r2-r1)*t)
def sm(a,b,k):
    h=np.clip(k-np.abs(a-b),0,None)/k; return np.minimum(a,b)-h*h*k*.25
def smx(a,b,k): return -sm(-a,-b,k)


FORMA={'macrodetails/caucasian-male-young':1,'macrodetails/universal-male-young-maxmuscle-averageweight':.75,'macrodetails/universal-male-young-averagemuscle-averageweight':.25,
 'macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions':1,'torso/torso-muscle-pectoral-incr':.55,'torso/torso-muscle-dorsi-incr':.3,'stomach/stomach-tone-incr':1,
 'torso/torso-vshape-incr':.55,'armslegs/r-upperarm-shoulder-muscle-incr':.5,'armslegs/r-upperarm-muscle-incr':.35,'armslegs/r-lowerarm-muscle-incr':.3,'armslegs/r-upperleg-muscle-incr':.3,'armslegs/r-lowerleg-muscle-incr':.35}
def file(p):
    f=os.path.join(BASE,p)
    if not os.path.exists(f): os.makedirs(os.path.dirname(f),exist_ok=True); urllib.request.urlretrieve(URL+p,f)
    return open(f)

def base():
    """mesh di base gia' in forma, nei nostri assi e in unita' dell'app: vertici, facce, giunti, pesi"""
    P=[];F=[];J={};g=''
    for l in file('3dobjs/base.obj'):
        a=l.split()
        if l[:2]=='v ':P.append([float(x) for x in a[1:4]])
        elif l[:2]=='g ':g=a[1]
        elif l[:2]=='f ':
            q=[int(x.split('/')[0])-1 for x in a[1:]]
            if g=='body':F.append(q)
            elif g.startswith('joint-'):J.setdefault(g[6:],set()).update(q)
    P=V(P); P0=P.copy(); F=V(F)
    for n,k in FORMA.items():
        for l in file('targets/'+n+'.target'):
            if l[0]!='#' and l.strip(): a=l.split(); P[int(a[0])]+=k*V([float(x) for x in a[1:4]])
    W={k:v for k,v in json.load(file('rigs/default_weights.mhw'))['weights'].items()}
    q=lambda p:np.stack([p[...,2],p[...,1],-p[...,0]],-1)*12.87
    P=q(P); P0=q(P0); h=P[sorted(J['r-upper-leg'])].mean(0); o=V([h[0],h[1],0]); P=P-o; P0=P0-o
    return P,P0,F,{k:P[sorted(v)].mean(0) for k,v in J.items()},W

def cc(P,F):
    """una suddivisione di Catmull-Clark; P puo' portare con se' altri attributi"""
    n,m=P.shape; fp=P[F].mean(1); e=np.sort(np.stack([F,np.roll(F,-1,1)],-1).reshape(-1,2),1); u,inv=np.unique(e,axis=0,return_inverse=True); inv=inv.reshape(-1)
    cnt=np.bincount(inv); fs=np.zeros((len(u),m)); np.add.at(fs,inv,np.repeat(fp,4,0)); mid=P[u].mean(1); b=cnt==1
    ep=np.where(b[:,None],mid,(P[u].sum(1)+fs)/4); val=np.maximum(np.bincount(u.reshape(-1),minlength=n),1)[:,None]; fc=np.maximum(np.bincount(F.reshape(-1),minlength=n),1)[:,None]
    Q=np.zeros((n,m)); np.add.at(Q,F.reshape(-1),np.repeat(fp,4,0)); Q/=fc; R=np.zeros((n,m)); np.add.at(R,u[:,0],mid); np.add.at(R,u[:,1],mid); R/=val
    out=(Q+2*R+(val-3)*P)/val; bu=u[b]
    if len(bu): T=np.zeros((n,m)); np.add.at(T,bu[:,0],P[bu[:,1]]); np.add.at(T,bu[:,1],P[bu[:,0]]); bv=np.unique(bu); out[bv]=.75*P[bv]+.125*T[bv]
    I=inv.reshape(-1,4)+n; c=np.arange(len(F))+n+len(u)
    return np.concatenate([out,ep,fp]),np.stack([np.stack([F[:,k],I[:,k],c,I[:,k-1]],1) for k in range(4)],1).reshape(-1,4)
def normals(P,F):
    """normali della meta' destra, continue sul piano di simmetria"""
    t=np.cross(P[F[:,2]]-P[F[:,0]],P[F[:,3]]-P[F[:,1]]) if F.shape[1]==4 else np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    N=np.zeros_like(P)
    for k in range(F.shape[1]): np.add.at(N,F[:,k],t)
    N[P[:,2]<1e-3,2]=0; return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
def vicini(F,n):
    from scipy.sparse import coo_matrix
    a=np.concatenate([F[:,k] for k in range(F.shape[1])]); b=np.concatenate([F[:,(k+1)%F.shape[1]] for k in range(F.shape[1])])
    A=coo_matrix((np.ones(len(a)*2),(np.r_[a,b],np.r_[b,a])),(n,n)).tocsr(); A.data[:]=1; return A.multiply(1/np.maximum(A.sum(1),1)).tocsr()
ss=lambda x:(lambda t:t*t*(3-2*t))(np.clip(x,0,1))

def L(t,f=0,l=0): return at(H,54,LF,t,f,l)
def K(t,f=0,l=0): return at(KN,52,LF,t,f,l)
def U(t,f=0,l=0): return at(S,40,AF,t,f,l)
def F_(t,f=0,l=0): return at(EL,38,AF,t,f,l)

TESTE=[]
def muscles(p):
    m={}; TESTE.clear()
    e=lambda c,r,R=None:ell(p,V(c),V(r,dtype=float),R)
    def rot(ax,ay,az):
        a,b,c=np.radians([ax,ay,az]);X=V([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]);Y=V([[np.cos(b),0,np.sin(b)],[0,1,0],[-np.sin(b),0,np.cos(b)]]);Z=V([[np.cos(c),-np.sin(c),0],[np.sin(c),np.cos(c),0],[0,0,1]]);return (X@Y@Z).T
    mn=lambda *a:np.minimum.reduce(a)
    def tm(*a): TESTE.extend(a); return mn(*a)      # muscolo con piu' teste, separate da un solco
    # busto
    m['pec']=mn(e([10.6,57,9.2],[7.2,11.6,12.4],rot(8,14,0)), spin(p,[9.0,60,4],[2.2,65,24],4.6,7.2,(None,None,V([0,1.,0]))))
    m['abs']=tm(*[e([12.4,y,4.2],[4.,h,5.4]) for y,h in [(43.4,4.6),(35.4,4.6),(27.4,4.8)]],e([11.6,12.8,3.6],[4.,11.4,5.0]))
    m['obl']=mn(e([3.2,22,11.9],[7.6,14,4.6],rot(0,0,14)),e([4.0,35,13.2],[5.6,8,4.0],rot(0,0,14)))
    m['serr']=tm(*[e([a,y,z],[4.2,2.7,2.5],rot(0,-20,24)) for a,y,z in [(6.4,49.4,16.2),(6.2,44.4,16.2),(6.0,39.4,15.4)]])
    m['lat']=mn(spin(p,[-8.6,22,7],[-4.2,60,19.4],4.6,8.2,(None,None,V([0,0,1.]))),e([-7,50,14.6],[5.6,11,6.6]))
    m['low']=spin(p,[-9.4,0,4.6],[-10.6,46,4.4],3.2,3.6,(None,None,V([0,0,1.])))
    m['romb']=e([-11.6,57,6.4],[3.2,9.5,5.4],rot(24,0,0))
    m['trap']=mn(spin(p,[-3.6,87,3.4],[-2.6,71.0,20.5],4.8,5.0,(None,None,V([0,0,1.])),1.06),spin(p,[-6,86,3],[-11.4,44,2.2],3.0,4.8,(None,None,V([0,0,1.]))))
    m['cuff']=e([-8.6,59.5,14],[3.4,6.4,7.6],rot(-24,-16,0))
    # spalla
    m['delt']=spin(p,S+V([5.2,3.2,-3]),U(.46,3.0,2.6),4.2,5.2,AF,1.08)
    m['deltm']=spin(p,S+V([0,5.4,1.2]),U(.5,0,4.2),5.2,4.4,AF,1.08)
    m['rear']=spin(p,S+V([-5.6,2.4,-3]),U(.46,-3.0,2.6),4.2,5.0,AF,1.08)
    # braccio
    m['bic']=mn(spin(p,U(.22,3.0,-1.7),U(.98,2.2,-.9),4.1,3.6,AF),spin(p,U(.22,3.0,1.1),U(.98,2.2,.5),4.2,3.4,AF))
    m['brach']=spin(p,U(.5,.9,3.1),U(1.02,1.2,2.4),3.0,2.8,AF)
    m['tri']=tm(spin(p,U(.1,-3.0,-2.4),U(.86,-2.8,-1.6),3.9,3.3,AF),spin(p,U(.2,-3.0,2.0),U(.8,-2.6,2.2),3.7,3.2,AF),spin(p,U(.5,-2.6,0),U(1.0,-2.6,0),2.6,3.4,AF))
    m['fore']=mn(spin(p,U(.82,1.2,2.4),F_(.6,1.5,1.4),3.5,3.4,AF),spin(p,F_(-.05,.9,-2.4),F_(.72,.7,-1.2),3.6,3.4,AF),spin(p,F_(-.04,-2.0,.6),F_(.72,-1.3,.5),3.4,3.5,AF))
    # anca e coscia
    m['glute']=mn(e([-5.4,-2.2,10.2],[9.9,11.8,10.2],rot(0,0,-8)),e([-4.6,7.5,12.4],[7.8,9.5,8],rot(-14,0,0)))
    m['abd']=mn(e([1.4,5,16.5],[9.6,13.0,7.4],rot(8,0,0)),spin(p,[3.6,6,18.4],L(.46,1.6,9.4),6.4,4.6,LF))
    m['hipf']=spin(p,[6.6,9,14.6],L(.14,7.6,.5),3.6,4.6,LF,1.1)
    m['quad']=tm(spin(p,L(.04,5.4,1.2),L(.97,4.2,.2),5.6,5.6,LF,1.04),spin(p,L(.08,1.8,6.2),L(.99,2.6,3.8),6.9,4.9,LF),spin(p,L(.42,2.8,-4.2),L(1.02,2.9,-3.9),5.2,4.5,LF,1.05))
    m['ham']=tm(spin(p,L(.08,-5.4,2.9),L(1.06,-3.6,4.0),5.8,4.7,LF),spin(p,L(.08,-5.4,-2.6),L(1.06,-3.6,-3.6),5.8,4.6,LF))
    m['add']=mn(spin(p,[1.5,-3,2.6],L(.7,-.6,-5.2),6.2,4.4,LF),spin(p,[3.4,-3,3],L(.5,2.0,-4.6),4.0,3.6,LF))
    # polpaccio
    m['calf']=tm(spin(p,K(-.03,-3.6,-3.1),K(.56,-3.4,-2.9),5.2,4.6,LF),spin(p,K(-.03,-3.6,3.0),K(.5,-3.2,3.0),5.0,4.4,LF),spin(p,K(.16,-2.2,0),K(.88,-2.4,0),4.4,5.8,LF))
    return m


NOCCA=16.4      # distanza dal polso della seconda nocca (uguale in corpo3d.js)
def adatta(P,J,g):
    """porta la mesh di base nella posa e nelle misure del nostro scheletro. g: pesi per zona"""
    j=lambda n:J['r-'+n]
    # busto: piu' lungo, con la spina dritta sotto il collo
    ky=[-140,-30,-1,22,45,60,72,84,120]; Y=pchip(ky,[-139,-29,0,25,51,68,80.5,92,128]); Xs=pchip(ky,[0,0,0,.6,2.2,3.4,4.2,6.6,6.6]); Xk=pchip(ky,[1,1,1,1,1.0,1.0,1.0,1,1]); Zk=pchip(ky,[.9,.9,.93,.96,.97,.93,1,1,1])
    y=P[:,1]; T=np.stack([(P[:,0]-Xs(y))*Xk(y),Y(y),P[:,2]*Zk(y)],1)
    def mappa(a,Fa,b,Fb,la,c,c2=None):
        q=P-a; return b+np.outer(q@Fa[0],Fb[0])*la+np.outer(q@Fa[1],Fb[1])*c+np.outer(q@Fa[2],Fb[2])*(c2 or c)
    out=T*g['busto'][:,None]
    # braccio
    s=j('shoulder')+V([0,1.5,-.8]); e=j('elbow'); w=j('hand'); du=nz(e-s); df=nz(w-e); l=nz(np.cross(du,df)); l=l if l[2]>0 else -l
    lu=np.linalg.norm(e-s); lf=np.linalg.norm(w-e); hd=nz((j('finger-3-1')+j('finger-4-1'))/2-w); w2=w+hd*2.0; lf=np.linalg.norm(w2-e); df=nz(w2-e)
    fu=np.cross(-du,l); ff=np.cross(-df,l); out+=mappa(s,(du,fu,l),S,AF,40/lu,1.04)*g['ua'][:,None]
    wd=j('finger-2-1')-j('finger-5-1'); wd=nz(wd-hd*(wd@hd)); lh=np.cross(wd,-hd); lh=lh if (np.cross(-hd,lh)@wd)>0 else -lh
    tw=np.arctan2(np.cross(ff,wd)@df,ff@wd)      # rotazione dell'avambraccio, distribuita verso il polso
    def giro(v,a): return v*np.cos(a)+np.cross(df,v)*np.sin(a)+df*(df@v)*(1-np.cos(a))
    for n,k in [('fa1',.18),('fa2',.72)]: out+=mappa(e,(df,giro(ff,tw*k),giro(l,tw*k)),EL,AF,38/lf,1.03)*g[n][:,None]
    kh=.97; Fh=(hd,wd,lh); out+=mappa(w2,Fh,WR,AF,kh,kh)*g['mano'][:,None]
    m=lambda p:WR+ad*((p-w2)@hd)*kh+AF[1]*((p-w2)@wd)*kh+AF[2]*((p-w2)@lh)*kh
    for i in range(2,6):    # dita distese e quasi parallele
        q=[j(f'finger-{i}-{k}') for k in range(1,5)]; b=m(q[0]); d2=nz(ad+AF[1]*[.05,.015,-.02,-.06][i-2]-AF[2]*.06); kk=[(NOCCA-(b-WR)@ad)/np.linalg.norm(q[1]-q[0]),kh*.95,kh*.95]      # seconde nocche in linea
        for k in range(3):
            a0=nz(q[k+1]-q[k]); wx=nz(wd-a0*(wd@a0)); l0=np.cross(wx,-a0); l0=l0 if l0@lh>0 else -l0; w1=nz(AF[1]-d2*(AF[1]@d2)); l1=np.cross(w1,-d2); l1=l1 if l1@AF[2]>0 else -l1
            out+=mappa(q[k],(a0,wx,l0),b,(d2,w1,l1),kk[k],kh)*g[f'f{i}{k+1}'][:,None]; b=b+d2*np.linalg.norm(q[k+1]-q[k])*kk[k]
    # gamba e piede
    h=j('upper-leg')+V([0,-1.,0]); k=j('knee')+V([-.6,-2.0,0]); a=j('ankle').copy(); a[1]=J['ground'][1]+4.9; a[0]-=.3
    z=V([0,0,1.]); fm=lambda d:frame(d); t=nz(k-h); c=nz(a-k)
    out+=mappa(h,fm(t),H,LF,54/np.linalg.norm(k-h),.98,.95)*g['coscia'][:,None]+mappa(k,fm(c),KN,LF,52/np.linalg.norm(a-k),.95)*g['stinco'][:,None]
    out+=(AN+(P-a)*V([.84,.86,.88]))*g['piede'][:,None]
    return out
def testa(n=46):
    """uovo liscio, meta' destra: vertici e facce (triangoli) chiusi sul piano di simmetria"""
    a=np.linspace(0,np.pi,n+1); b=np.linspace(0,np.pi,n+1); A,B=np.meshgrid(a,b,indexing='ij')      # a: dall'alto in basso, b: da davanti a dietro
    u=np.stack([np.sin(A)*np.cos(B),np.cos(A),np.sin(A)*np.sin(B)],-1).reshape(-1,3); y=u[:,1]; giu=np.clip(-y,0,1)
    x=u[:,0]*(11.3-1.7*giu**1.5)+.6-1.5*y+1.0*giu*giu; z=u[:,2]*(9.9+.35*y-1.7*giu**1.4)
    v=np.stack([x,98.0+15.0*y,z],1); v[z<1e-6,2]=0; i=np.arange((n+1)**2).reshape(n+1,n+1); q=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
    return v,q
def dist_testa(p):
    y=np.clip((p[:,1]-98.0)/15.0,-1,1); giu=np.clip(-y,0,1); cx=.6-1.5*y+1.0*giu*giu; rx=11.3-1.7*giu**1.5; rz=9.9+.35*y-1.7*giu**1.4
    q=np.stack([(p[:,0]-cx)/rx,(p[:,1]-98.0)/15.0,p[:,2]/rz],1); k=np.linalg.norm(q,axis=1); return (k-1)*np.minimum(rx,rz)

def gruppi(W,n):
    g={k:np.zeros(n) for k in ['busto','ua','fa1','fa2','mano','coscia','stinco','piede','testa','pol1','pol2','spalla']+[f'f{i}{k}' for i in range(2,6) for k in (1,2,3)]}
    for k,l in W.items():
        i=V([a for a,_ in l]); x=V([b for _,b in l]); b,_,lato=k.partition('.'); d='busto'
        if lato=='R':
            if b.startswith('upperarm'): d='ua'
            elif b=='shoulder01': np.add.at(g['spalla'],i,x); np.add.at(g['ua'],i,x*.4); x=x*.6
            elif b=='lowerarm01': d='fa1'
            elif b=='lowerarm02': d='fa2'
            elif b=='wrist' or b.startswith('metac'): d='mano'
            elif b.startswith('finger1'): d='mano'; np.add.at(g['pol2' if b=='finger1-3' else 'pol1'],i,x*(1 if b!='finger1-1' else .4))
            elif b.startswith('finger'): d='f'+b[6]+b[8]
            elif b.startswith('upperleg'): d='coscia'
            elif b.startswith('lowerleg'): d='stinco'
            elif b.startswith('foot') or b.startswith('toe'): d='piede'
        if True:
            if not any(b.startswith(q) for q in ('spine','root','neck','breast','clav','pelvis','should','upper','lower','finger','toe','foot','metac','wrist')): np.add.at(g['testa'],i,x)
        np.add.at(g[d],i,x)
    t=sum(g[k] for k in g if k not in('testa','pol1','pol2','spalla'))
    return {k:v/np.maximum(t,1e-6) for k,v in g.items()}

def corpo():
    P,P0,F,J,W=base(); g=gruppi(W,len(P)); Q=adatta(P,J,g)
    F=F[(P0[F][:,:,2]>-1e-3).all(1)]                                   # meta' destra
    F=F[(g['testa'][F]<.6).all(1)]; Q[np.abs(P0[:,2])<1e-3,2]=0
    nomi=list(g); u,inv=np.unique(F,return_inverse=True); X=np.concatenate([Q[u],np.stack([g[k][u] for k in nomi],1)],1); F=inv.reshape(-1,4)
    X,F=cc(X,F); c=np.abs(X[:,2])<2e-2; v=X[:,:3]; g={k:X[:,3+i] for i,k in enumerate(nomi)}
    # collo: niente resti della mandibola
    y=v[:,1]; ax=-1.2+0*y; a=np.arctan2(v[:,2],v[:,0]-ax); q=np.hypot(v[:,0]-ax,v[:,2]); lim=1/np.sqrt((np.cos(a)/9.0)**2+(np.sin(a)/9.6)**2)+np.clip(81-y,0,10)**1.5*.24
    lim=np.where(np.cos(a)>0,lim,lim+3*ss((82-y)/8)); f=np.minimum(1,lim/np.maximum(q,.1)); f=1-(1-f)*ss((y-73.5)/4)*(g['ua']<.05)*(v[:,2]<16); v[:,0]=ax+(v[:,0]-ax)*f; v[:,2]*=f
    A=vicini(F,len(v)); k=np.exp(-((v[:,1]-75)/4.5)**2)*(v[:,2]<13)*(v[:,0]>-6)
    for _ in range(30): v=v+(A@v-v)*k[:,None]*.8
    v[c,2]=0
    # trapezio piu' pieno tra collo e spalla
    N=normals(v,F); v=v+N*(2.6*np.exp(-((v[:,2]-10.5)/5.5)**2-((v[:,1]-75)/5.5)**2)*ss((N[:,1]+.1)/.6))[:,None]; v[c,2]=0
    # l'orlo del collo entra nell'uovo
    k=ss((g['testa']-.12)/.3)*(v[:,1]>78); asse=np.stack([.3-.06*(v[:,1]-90),np.maximum(v[:,1],89.5),0*v[:,0]],1); lo=np.zeros(len(v)); hi=np.ones(len(v))
    for _ in range(18): m=(lo+hi)/2; d=dist_testa(asse+(v-asse)*m[:,None]); lo=np.where(d<-1.6,m,lo); hi=np.where(d<-1.6,hi,m)
    v=v+(asse+(v-asse)*lo[:,None]-v)*k[:,None]
    A=vicini(F,len(v)); z=ss((v[:,1]-76)/5)[:,None]
    for _ in range(6): v=v+(A@v-v)*z*.6; v[c,2]=0
    return v,F,g

def solchi(v,F,g,N):
    """scava i solchi tra i muscoli e ritorna la mesh con i campi per le zone"""
    m=muscles(v); t=(v-KN)@ld; f=(v-KN)@LF[1]
    tib=np.where((t>4)&(t<50),spin(v,K(.02,3.2,2.2),K(.8,2.0,.6),4.2,3.8,LF),99)          # tibia: non si accende
    capi=[m[q] for q in MUS if q not in('tva','quad','ham','calf','tri','serr','abs')]+list(TESTE)+[tib]; R=np.sort(np.stack(capi,-1),1)
    mano=g['mano']+g['piede']+sum(g[k] for k in g if k[0]=='f' and k[1] in '2345'); y=v[:,1]; z=v[:,2]
    ok=(1-ss(mano*3))*(1-ss((R[:,0]-3)/4))*(1-ss((y-70)/6)); d=R[:,1]-R[:,0]
    giu=.80*np.exp(-(d/2.0)**2)*ok
    ad=ss((v[:,0]-5)/3)*ss((y-6)/6)*(1-ss((y-47)/4)); giu+=.75*np.exp(-(z/1.25)**2)*ad                              # linea alba
    st=ss((v[:,0]-6)/3)*ss((y-47)/4)*(1-ss((y-67)/4)); giu+=.7*np.exp(-(z/1.5)**2)*st                             # sterno
    sc=(v[:,0]<-4)*ss((y-14)/8)*(1-ss((y-70)/8)); giu+=.7*np.exp(-(z/1.7)**2)*sc                                  # colonna
    giu-=.35*ss((d-1.5)/4)*ok
    A=vicini(F,len(v)); v2=v-N*giu[:,None]
    v2=v2+(A@v2-v2)*.25; v2[v[:,2]<1e-3,2]=0; return v2,m,tib

def main():
    v,F,g=corpo(); A=vicini(F,len(v)); c=v[:,2]<1e-3
    # via i capezzoli
    q=v-V([13,51.5,13.5]); k=np.exp(-((q[:,1]/4.)**2+(q[:,2]/4.)**2))*(v[:,0]>5)
    for _ in range(14): v=v+(A@v-v)*k[:,None]*.9
    v[c,2]=0; N=normals(v,F)
    sh=np.minimum(VITA-v[:,1],GAMBA-(v-H)@ld); sh=np.where(g['ua']+g['mano']+g['fa1']+g['fa2']+sum(g[k] for k in g if k[0]=='f' and k[1] in '2345')>.2,-9,sh)
    v0=v; v,m,tib=solchi(v,F,g,N); v=np.where((sh>0)[:,None],v0,v)
    st=ss(sh/2.5)[:,None]                                                   # stoffa: liscia e un po' staccata
    for _ in range(26): v=v+(A@v-v)*st*.7; v[c,2]=0
    v=v+normals(v,F)*(1.15*ss((sh+.35)/1.3))[:,None]; v[c,2]=0
    N=normals(v,F)
    hv,hf=testa(); hn=normals(hv,hf); hn=np.where((np.abs(hn).sum(1)<.1)[:,None],V([0,1,0]),hn); hn[(hv[:,1]<90)&(np.abs(hn).sum(1)<.1)]=[0,-1,0]
    nb=len(v); v=np.concatenate([v,hv]); N=np.concatenate([N,hn]); F=np.concatenate([F,hf+nb]); z0=lambda a,x=0.:np.concatenate([a,np.full(len(hv),x)])
    g={k:z0(x) for k,x in g.items()}
    # occlusione ambientale con la distanza dalla superficie
    al=np.concatenate([v,v*[1,1,-1]]); an=np.concatenate([N,N*[1,1,-1]]); tr=cKDTree(al)
    def d(q): _,i=tr.query(q,workers=-1); w=q-al[i]; return np.sign((w*an[i]).sum(1))*np.linalg.norm(w,axis=1)
    rng=np.random.default_rng(3); ao=np.zeros(len(v)); tot=0
    for h,w in [(1.4,1.1),(3.,1.2),(6.,1.1),(11.,.9)]:
        for q in range(6):
            r=rng.normal(size=v.shape); r/=np.linalg.norm(r,axis=1,keepdims=True); dr=N if q==0 else N+r*.8; dr=dr/np.linalg.norm(dr,axis=1,keepdims=True)
            ao+=w*np.clip((h-d(v+dr*h)/np.maximum((dr*N).sum(1),.3))/h,0,1); tot+=w
    ao=np.clip(1-1.35*ao/tot,0,1); ao[:nb]=ao[:nb]*.5+(A@ao[:nb])*.5
    # zone dei muscoli: ogni punto va al muscolo piu' vicino, con bordo morbido verso i due successivi
    ks=[q for q in MUS if q!='tva']; R=np.stack([m[q] for q in ks]+[tib],-1); R=liscia(np.clip(R,-20,20),A,8); o=np.argsort(R,1)[:,:4]; d1=np.take_along_axis(R,o,1); w=np.clip(1-(d1[:,:3]-d1[:,:1])/np.clip(d1[:,3:]-d1[:,:1],1e-3,5),0,1); w/=w.sum(1,keepdims=True); o=o[:,:3]
    via=g['mano'][:nb]+g['piede'][:nb]+sum(g[k][:nb] for k in g if k[0]=='f' and k[1] in '2345')
    ok=np.clip((7.5-d1[:,0])/3,0,1)*np.clip(1-via*2,0,1)*np.clip((80-v0[:,1])/4,0,1)
    idx=V([MUS.index(q) for q in ks]+[MUS.index('tva')])                      # la tibia occupa il posto di tva con peso zero
    mi=np.zeros((nb,4),int); mw=np.zeros((nb,4)); mi[:,:3]=idx[o]; mw[:,:3]=w*ok[:,None]*(o<len(ks))
    mi[:,3]=MUS.index('tva'); mw[:,3]=ss((v0[:,0]-4)/4)*np.clip(1.5-np.hypot(v0[:,2]/10.5,(v0[:,1]-18)/15),0,1)
    mi=np.concatenate([mi,np.zeros((len(hv),4),int)]); mw=np.concatenate([mw,np.zeros((len(hv),4))])
    W=pesi(np.concatenate([v0,hv]),g,nb); W[:nb]=liscia(W[:nb],A,4); W[:nb][c,0]+=W[:nb][c,5:].sum(1); W[:nb][c,5:]=0
    bi=np.argsort(-W,1)[:,:4]; bw=np.take_along_axis(W,bi,1); bw/=bw.sum(1,keepdims=True); bq=np.round(bw*255).astype(int); bq[:,0]+=255-bq.sum(1)
    f=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
    print('vertici',len(v),'facce',len(f)); assert len(v)<65536
    out=struct.pack('<II',len(v),len(f)*3)+np.round(v*200).astype('<i2').tobytes()+np.round(N*127).astype('i1').tobytes()+np.round(ao*255).astype('u1').tobytes()
    out+=bi.astype('u1').tobytes()+bq.astype('u1').tobytes()+mi.astype('u1').tobytes()+np.round(mw*255).astype('u1').tobytes()+f.astype('<u2').tobytes()
    open(os.path.join(QUI,'..','corpo.bin'),'wb').write(out); print(len(out)//1024,'KB')
VITA,GAMBA=15.,22.      # pantaloncini: altezza della vita e lunghezza sulla coscia (uguali in corpo3d.js)
def liscia(W,A,n):
    for _ in range(n): W=W+(A@W-W)*.5
    return W
def pesi(v,g,nb):
    """25 ossa per lato: 5 del tronco, 13 del braccio, 7 della gamba"""
    def hat(s,w): t=np.clip(s/w*.5+.5,0,1); a=ss(1-2*t); c=ss(2*t-1); return a,1-a-c,c
    y=v[:,1]; a=ss((y-4)/26); b=ss((y-28)/28); sp=[1-a,a*(1-b),a*b]; cn=ss((y-70)/9); ch=ss((y-84)/8); ch[nb:]=1; cn[nb:]=1
    T=np.zeros((len(v),25)); T[:,0]=sp[0];T[:,1]=sp[1];T[:,2]=sp[2]*(1-cn);T[:,3]=sp[2]*cn*(1-ch);T[:,4]=sp[2]*cn*ch
    cl=ss((v[:,2]-7)/11)*ss((y-44)/18)*(1-ss((y-80)/6)); q=T[:,2]*cl; T[:,2]-=q; T[:,5]+=q
    dita=sum(g[k] for k in g if k[0]=='f' and k[1] in '2345'); dita2=sum(g[k] for k in g if k[0]=='f' and k[1] in '2345' and k[2] in '23'); dita3=sum(g[k] for k in g if k[0]=='f' and k[1] in '2345' and k[2]=='3')
    br=g['ua']+g['fa1']+g['fa2']+g['mano']+dita
    # gamba
    s=((H-v)@nz([0,1,-.62]))+1.0; s=np.where(br>.3,-20,s); p_,hf,c_=hat(s,13)
    kp,kh,kc=hat((v-KN)@ld,8.5); ap,ah,ac=hat((v-AN)@ld+3.5,5.5); toe=ss((v[:,0]-11)/5); L=np.zeros_like(T); L[:,18]=hf
    L[:,19]=c_*kp; L[:,20]=c_*kh; L[:,21]=c_*kc*ap; L[:,22]=c_*kc*ah; L[:,23]=c_*kc*ac*(1-toe); L[:,24]=c_*kc*ac*toe; W=T*p_[:,None]+L
    # braccio
    s=np.minimum((v-S)@nz([0,-.35,.93])+1.5,(br-.42)*30); p_,hf,c_=hat(s,10.5); ta=(v-EL)@ad; ep,eh,ec=hat(ta,6.5); fw=np.clip(ta/38,0,1); wa=ss(((v-WR)@ad+1.6)/3.4)
    f1=np.clip(1-(fw-.12)/.4,0,1); f3=np.clip((fw-.52)/.4,0,1); f2=1-f1-f3; B=np.zeros_like(T); B[:,6]=hf; B[:,7]=c_*ep; B[:,8]=c_*eh; e=c_*ec
    B[:,9]=e*(1-wa)*f1; B[:,10]=e*(1-wa)*f2; B[:,11]=e*(1-wa)*f3; h=e*wa; p2=np.clip(g['pol2'],0,1); p1=np.clip(g['pol1'],0,1-p2); B[:,16]=h*p1; B[:,17]=h*p2; h=h*(1-p1-p2); di=np.clip(dita,0,1); d2=np.clip(dita2,0,1); d3=np.clip(dita3,0,1)
    B[:,12]=h*(1-di); B[:,13]=h*np.clip(di-d2,0,1); B[:,14]=h*np.clip(d2-d3,0,1); B[:,15]=h*d3
    return W*p_[:,None]+B
if __name__=='__main__': main()
