"""Scolpisce il manichino 3D dell'app (campo di distanza -> mesh) e salva ../corpo.bin.
Uso: python3 tools/corpo.py   (servono numpy e scikit-image)
Unita' come nel motore 2D: 1 u = 0,78 cm circa. Origine al centro del bacino, x avanti, y su, z verso destra.
Si salva solo la meta' destra (z>=0): l'app la specchia."""
import numpy as np, struct, os, sys
from skimage.measure import marching_cubes
V=np.array
def nz(a): a=np.asarray(a,float); return a/np.linalg.norm(a)
VOX=float(os.environ.get('VOX','0.95'))

# ---- articolazioni a riposo
S=V([-1.,69.,22.]); ad=nz([0,-1,1.]); EL=S+ad*40; WR=EL+ad*38
H=V([0.,0.,11.5]); ld=nz([0,-54,7.]); KN=H+ld*54; AN=KN+ld*52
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

def L(t,f=0,l=0): return at(H,54,LF,t,f,l)
def K(t,f=0,l=0): return at(KN,52,LF,t,f,l)
def U(t,f=0,l=0): return at(S,40,AF,t,f,l)
def F_(t,f=0,l=0): return at(EL,38,AF,t,f,l)

def muscles(p):
    m={}
    e=lambda c,r,R=None:ell(p,V(c),V(r,dtype=float),R)
    def rot(ax,ay,az):
        a,b,c=np.radians([ax,ay,az]);X=V([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]);Y=V([[np.cos(b),0,np.sin(b)],[0,1,0],[-np.sin(b),0,np.cos(b)]]);Z=V([[np.cos(c),-np.sin(c),0],[np.sin(c),np.cos(c),0],[0,0,1]]);return (X@Y@Z).T
    mn=lambda *a:np.minimum.reduce(a)
    # busto
    m['pec']=mn(e([7.6,57,8.8],[5.2,10.6,11.4],rot(8,18,0)), spin(p,[9.0,60,4],[2.2,65,24],4.6,7.2,(None,None,V([0,1.,0]))))
    m['abs']=mn(*[e([a,y,4.0],[2.7,h,4.5]) for y,a,h in [(41.5,10.9,5.0),(33,10.7,5.0),(24.4,10.4,5.0)]],e([9.6,12.5,3.7],[2.8,9.4,4.4]))
    m['obl']=mn(e([3.2,22,11.9],[7.6,14,4.6],rot(0,0,14)),e([4.0,35,13.2],[5.6,8,4.0],rot(0,0,14)))
    m['serr']=mn(*[e([a,y,z],[4.2,2.7,2.5],rot(0,-20,24)) for a,y,z in [(6.4,49.4,16.2),(6.2,44.4,16.2),(6.0,39.4,15.4)]])
    m['lat']=mn(spin(p,[-8.6,22,7],[-4.2,60,19.4],4.6,8.2,(None,None,V([0,0,1.]))),e([-7,50,14.6],[5.6,11,6.6]))
    m['low']=spin(p,[-9.4,0,4.6],[-10.6,46,4.4],3.2,3.6,(None,None,V([0,0,1.])))
    m['romb']=e([-11.6,57,6.4],[3.2,9.5,5.4],rot(24,0,0))
    m['trap']=mn(spin(p,[-3.6,87,3.4],[-2.6,71.0,20.5],4.8,5.0,(None,None,V([0,0,1.])),1.06),spin(p,[-6,86,3],[-11.4,44,2.2],3.0,4.8,(None,None,V([0,0,1.]))))
    m['cuff']=e([-8.6,59.5,14],[3.4,6.4,7.6],rot(-24,-16,0))
    m['tva']=e([9,20,0],[5,14,13])
    # spalla
    m['delt']=spin(p,S+V([5.2,3.2,-3]),U(.46,3.0,2.6),4.2,5.2,AF,1.08)
    m['deltm']=spin(p,S+V([0,5.4,1.2]),U(.5,0,4.2),5.2,4.4,AF,1.08)
    m['rear']=spin(p,S+V([-5.6,2.4,-3]),U(.46,-3.0,2.6),4.2,5.0,AF,1.08)
    # braccio
    m['bic']=mn(spin(p,U(.22,3.0,-1.7),U(.98,2.2,-.9),4.1,3.6,AF),spin(p,U(.22,3.0,1.1),U(.98,2.2,.5),4.2,3.4,AF))
    m['brach']=spin(p,U(.5,.9,3.1),U(1.02,1.2,2.4),3.0,2.8,AF)
    m['tri']=mn(spin(p,U(.1,-3.0,-2.4),U(.86,-2.8,-1.6),3.9,3.3,AF),spin(p,U(.2,-3.0,2.0),U(.8,-2.6,2.2),3.7,3.2,AF),spin(p,U(.5,-2.6,0),U(1.0,-2.6,0),2.6,3.4,AF))
    m['fore']=mn(spin(p,U(.82,1.2,2.4),F_(.6,1.5,1.4),3.5,3.4,AF),spin(p,F_(-.05,.9,-2.4),F_(.72,.7,-1.2),3.6,3.4,AF),spin(p,F_(-.04,-2.0,.6),F_(.72,-1.3,.5),3.4,3.5,AF))
    # anca e coscia
    m['glute']=mn(e([-5.4,-2.2,10.2],[9.9,11.8,10.2],rot(0,0,-8)),e([-4.6,7.5,12.4],[7.8,9.5,8],rot(-14,0,0)))
    m['abd']=mn(e([.6,8,15.2],[7.6,9.6,5.4],rot(12,0,0)),spin(p,[4.8,7,17.4],L(.42,1.6,8.6),5.2,3.4,LF))
    m['hipf']=spin(p,[6.6,9,14.6],L(.14,7.6,.5),3.6,4.6,LF,1.1)
    m['quad']=mn(spin(p,L(.04,5.4,1.2),L(.97,4.2,.2),5.6,5.6,LF,1.04),spin(p,L(.08,1.8,6.2),L(.99,2.6,3.8),6.9,4.9,LF),spin(p,L(.42,2.8,-4.2),L(1.02,2.9,-3.9),5.2,4.5,LF,1.05))
    m['ham']=mn(spin(p,L(.08,-5.4,2.9),L(1.06,-3.6,4.0),5.8,4.7,LF),spin(p,L(.08,-5.4,-2.6),L(1.06,-3.6,-3.6),5.8,4.6,LF))
    m['add']=mn(spin(p,[1.5,-3,2.6],L(.7,-.6,-5.2),6.2,4.4,LF),spin(p,[3.4,-3,3],L(.5,2.0,-4.6),4.0,3.6,LF))
    # polpaccio
    m['calf']=mn(spin(p,K(-.03,-3.6,-3.1),K(.56,-3.4,-2.9),5.2,4.6,LF),spin(p,K(-.03,-3.6,3.0),K(.5,-3.2,3.0),5.0,4.4,LF),spin(p,K(.16,-2.2,0),K(.88,-2.4,0),4.4,5.8,LF))
    return m

def parts(p):
    """ritorna distanza totale, distanza del busto e del braccio (per i pesi)"""
    p=p.copy(); p[...,2]=np.abs(p[...,2]); m=muscles(p)
    e=lambda c,r:ell(p,V(c),V(r,dtype=float))
    # busto
    t=e([.4,51,0],[12.6,24,17.6]); t=sm(t,e([1.0,24,0],[10.6,26,15.0]),8); t=sm(t,e([-.6,2,0],[11.4,14.5,17.4]),7)
    t=sm(t,cone(p,[-2,68,0],[-1.6,69.5,17],7.2,5.8),6)
    t=smx(t,-cone(p,[-15.4,8,0],[-15.6,62,0],1.7,1.5),3)       # solco della colonna
    for n,k in [('low',3.4),('romb',3.4),('lat',3.2),('cuff',3.2),('trap',4.2),('obl',4.4),('serr',2.4),('abs',2.0),('pec',2.8)]: t=sm(t,m[n],k)
    t=sm(t,cone(p,[4,73.2,3],[1.4,72.6,17],1.7,1.5),2.2)       # clavicole
    # collo e testa
    n=cone(p,[-2.2,70,0],[.6,91,0],7.8,6.5); n=sm(n,cone(p,[5.0,74,2.4],[-1.6,92,6.0],1.8,1.8),3); t=sm(t,n,3.6)
    hd=e([-.6,101.2,0],[10.4,10.4,8.2]); hd=sm(hd,e([4.0,92.6,0],[6.4,7.2,5.7]),5)
    hd=sm(hd,e([8.2,96.8,0],[2.6,3.0,3.8]),3); hd=sm(hd,cone(p,[9.0,100.4,0],[10.5,96.2,0],1.0,1.3),2.6)   # viso, naso
    hd=sm(hd,cone(p,[8.4,102.4,0],[7.2,102.2,5],1.2,1.1),4)       # arcata
    hd=smx(hd,-e([10.9,99.2,3.6],[2.3,1.9,2.4]),3.4)          # orbite
    hd=sm(hd,e([-.6,98.4,8.0],[1.9,3.0,1.0]),1.6)              # orecchie
    t=sm(t,hd,2.4)
    # gamba
    g=cone(p,H+V([0,2,0]),KN,10.4,6.3)
    for q,k in [('add',3.6),('ham',2.8),('quad',2.4)]: g=sm(g,m[q],k)
    g=sm(g,ell(p,L(1.0,5.0,0),V([2.3,4.2,3.5]),V([LF[1],LF[0],LF[2]])),2.2)    # rotula
    g=sm(g,cone(p,L(1.0,.6,-2.2),L(1.0,.6,2.2),5.0,5.0),4)
    s=cone(p,KN,K(.9),6.2,3.7); s=sm(s,spin(p,K(.02,2.4,1.8),K(.74,1.4,.4),3.6,3.6,LF),3.0); s=sm(s,m['calf'],2.8)
    s=sm(s,cone(p,K(.84,-3.4,0),K(1.0,-4.6,0),1.6,2.0),2.0)     # tendine d'Achille
    s=sm(s,cone(p,K(.885,0,-3.0),K(.885,-.6,3.0),2.2,2.2),2.2)     # malleoli
    fo=AN
    foot=ell(p,fo+V([-3.6,.4,0]),V([4.4,4.8,3.9])); foot=sm(foot,cone(p,fo+V([-1,3.6,0]),fo+V([11.5,-.6,1.0]),4.3,3.2),3)
    foot=sm(foot,ell(p,fo+V([12.5,-1.2,1.2]),V([6.2,3.2,5.4])),2.6)
    for i,(x,z,r) in enumerate([(20.4,-2.4,1.9),(20.4,.6,1.45),(19.4,2.8,1.4),(18.2,4.7,1.3),(16.6,6.3,1.25)]): foot=sm(foot,cone(p,fo+V([12.5,-1.6,z*.8]),fo+V([x,-2.4,z]),r+.5,r),.9)
    foot=smx(foot,-(p[...,1]-(fo[1]-4.0)),1.2)
    leg=sm(sm(g,s,2.4),foot,2.6)
    # braccio
    a=cone(p,S,EL,5.8,4.4)
    dl=sm(sm(m['delt'],m['deltm'],2.4),m['rear'],2.4)
    for q,k in [('tri',2.2),('brach',2.2),('bic',2.2)]: a=sm(a,m[q],k)
    a=sm(a,cone(p,U(1.0,-.6,-2.0),U(1.0,-.6,2.0),3.6,3.6),3); a=sm(a,U_d(p,U(1.02,-2.9,0),1.9),2.2)
    f=cone(p,EL,F_(.96),4.0,2.6); f=sm(f,m['fore'],2.6); a=sm(a,f,2.0)
    w=cone(p,F_(.96,-1.2,0),F_(.96,1.2,0),2.4,2.4); a=sm(a,w,2)
    # mano: palmo verso il corpo; larghezza lungo l'asse avanti
    Hn=lambda d,f=0,l=0: WR+ad*d+AF[1]*f+AF[2]*l
    pm=ell(p,Hn(5.6,0,.2),V([4.6,5.6,2.5]),V([AF[1],AF[0],AF[2]]))
    h=pm
    for x,l,r in [(3.3,7.2,1.25),(1.15,8.0,1.3),(-1.05,7.5,1.25),(-3.1,6.1,1.12)]: h=sm(h,cone(p,Hn(8.6,x*.95,0),Hn(10+l,x*1.08,-.3),r+.2,r-.1),.7)
    h=sm(h,cone(p,Hn(2.6,3.2,-.8),Hn(8.4,6.9,-1.8),1.9,1.25),1.6)
    a=sm(a,h,2.4)
    arm=sm(a,dl,1.8)
    leg_all=sm(sm(leg,m['hipf'],2.4),m['abd'],2.6)
    body=sm(sm(t,m['glute'],3.0),leg_all,3.4); d=sm(body,arm,2.6)
    return d,t,arm,m
def U_d(p,c,r): return np.linalg.norm(p-c,axis=-1)-r

def main():
    lo=V([-22.,-113.,-VOX*16]); hi=V([30.,116.,100.]); n=np.ceil((hi-lo)/VOX).astype(int)+1
    ax=[lo[i]+np.arange(n[i])*VOX for i in range(3)]
    vol=np.empty(n,np.float32)
    for i in range(0,n[1],24):
        g=np.stack(np.meshgrid(ax[0],ax[1][i:i+24],ax[2],indexing='ij'),-1); vol[:,i:i+24]=parts(g)[0]
    from scipy.ndimage import gaussian_filter,map_coordinates
    fine=np.clip((ax[2]-62)/16,0,1)[None,None,:]*(ax[1]<40)[None,:,None]; testa=np.clip((ax[1]-84)/5,0,1)[None,:,None]
    sm1=gaussian_filter(vol,float(os.environ.get('SIG','.95'))/VOX); sm0=gaussian_filter(vol,.45/VOX); kk=np.maximum(fine,testa*.45); vol=sm1*(1-kk)+sm0*kk
    v,f,_,_=marching_cubes(vol[:,:,16:],0,spacing=(VOX,)*3); v=v+V([lo[0],lo[1],0])
    def d(q):
        c=np.stack([q[...,0]-lo[0],q[...,1]-lo[1],np.abs(q[...,2])-lo[2]])/VOX
        return map_coordinates(vol,c.reshape(3,-1),order=1,mode='nearest').reshape(q.shape[:-1])
    def grad(q,e=.35):
        o=np.stack([(d(q+V(x)*e)-d(q-V(x)*e)) for x in np.eye(3)],-1); return o/np.maximum(np.linalg.norm(o,axis=-1,keepdims=True),1e-9)
    edge=v[:,2]<VOX*.02
    for _ in range(3):
        g=grad(v); dd=np.clip(d(v),-VOX,VOX)[:,None]; st=g*dd*.8; st[edge,2]=0; v=v-st
        # leggera distensione tangenziale: triangoli piu' regolari
        acc=np.zeros_like(v);cnt=np.zeros(len(v))
        for a,b in [(0,1),(1,2),(2,0)]:
            np.add.at(acc,f[:,a],v[f[:,b]]);np.add.at(cnt,f[:,a],1);np.add.at(acc,f[:,b],v[f[:,a]]);np.add.at(cnt,f[:,b],1)
        lap=acc/cnt[:,None]-v; lap-=g*(lap*g).sum(-1,keepdims=True); lap[edge]=0; v=v+lap*.5; v[:,2]=np.maximum(v[:,2],0)
    v[edge,2]=0; N=grad(v); N[edge,2]=0; N/=np.linalg.norm(N,axis=-1,keepdims=True)
    # orientamento facce
    fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    if (fn*N[f[:,0]]).sum()<0: f=f[:,::-1]
    # occlusione ambientale: corta (solchi tra i muscoli) e media
    rng=np.random.default_rng(3); ao=np.zeros(len(v)); tot=0
    for h,w in [(1.2,1.5),(2.6,1.3),(5.,1.),(9.,.8)]:
        for q in range(5):
            r=rng.normal(size=v.shape); r/=np.linalg.norm(r,axis=-1,keepdims=True); dr=N if q==0 else N+r*.8; dr=dr/np.linalg.norm(dr,axis=-1,keepdims=True)
            ao+=w*np.clip((h-d(v+dr*h)/np.maximum((dr*N).sum(-1),.3))/h,0,1); tot+=w
    ao=np.clip(1-1.55*ao/tot,0,1)
    _,dt,da,m=parts(v)
    # muscoli: i due piu' presenti in ogni vertice
    M=np.stack([np.clip((1.15-m[q])/1.0,0,1) for q in MUS],-1)
    armv=da<dt; bustoset=['pec','abs','obl','serr','lat','low','romb','trap','cuff','tva']
    gate=np.clip((da-dt)/1.6+.5,0,1)
    for q in bustoset: M[:,MUS.index(q)]*=gate if q not in('trap',) else np.clip((da-dt)/1.6+1,0,1)
    for q in ['bic','tri','brach','fore']: M[:,MUS.index(q)]*=1-gate
    # precedenze: chi sta sopra copre chi sta sotto
    raw=np.stack([m[q] for q in MUS],-1)
    over=[('delt','pec'),('trap','romb'),('delt','bic'),('deltm','bic'),('rear','tri'),('deltm','tri'),('quad','add'),('ham','add'),('glute','ham'),('hipf','quad'),('abd','glute'),('abd','quad'),('trap','lat'),('romb','lat'),('lat','low'),('pec','serr'),('lat','serr'),('serr','obl'),('abs','obl'),('trap','low'),('bic','brach'),('rear','cuff'),('lat','cuff')]
    keep=M.copy()
    for a,b in over:
        if a in('trap','lat','romb') : continue
        M[:,MUS.index(b)]*=1-keep[:,MUS.index(a)]*np.clip((raw[:,MUS.index(b)]-raw[:,MUS.index(a)])/1.2+.5,0,1)
    o=np.argsort(-M,1)[:,:3]; mw=np.take_along_axis(M,o,1)
    # ossa
    y=v[:,1]; B=41; W=np.zeros((len(v),23))
    ss=lambda x:(lambda t:t*t*(3-2*t))(np.clip(x,0,1))
    def hat(s,w):  # genitore, mezzo, figlio
        t=np.clip(s/w*.5+.5,0,1); a=ss(1-2*t); c=ss(2*t-1); return a,1-a-c,c
    # colonna: bacino, meta', torace, collo, testa
    a=ss((y-4)/26); b=ss((y-28)/28); sp=[1-a,a*(1-b),a*b]
    cn=ss((y-70)/9); ch=ss((y-84)/8); 
    T=np.zeros((len(v),23)); T[:,0]=sp[0];T[:,1]=sp[1];T[:,2]=sp[2]*(1-cn);T[:,3]=sp[2]*cn*(1-ch);T[:,4]=sp[2]*cn*ch
    cl=ss((v[:,2]-7)/11)*ss((y-44)/18)*(1-ss((y-80)/6)); q=T[:,2]*cl; T[:,2]-=q; T[:,5]+=q
    # gamba
    s=((H-v)@nz([0,1,-.62]))+1.0; p_,hf,c_=hat(s,13)
    sk=(v-KN)@ld; kp,kh,kc=hat(sk,8.5); sa=(v-AN)@ld+3.5; ap,ah,ac=hat(sa,5.5); toe=ss((v[:,0]-11)/5)
    lg=np.zeros_like(T); lg[:,16]=hf; th=c_
    lg[:,17]=th*kp; lg[:,18]=th*kh; lg[:,19]=th*kc*ap; lg[:,20]=th*kc*ah; lg[:,21]=th*kc*ac*(1-toe); lg[:,22]=th*kc*ac*toe
    W=T*p_[:,None]+lg
    # braccio
    rel=v-S; s=np.minimum(rel@nz([0,-.35,.93])+1.5,(dt-da)*1.6+1.0); p_,hf,c_=hat(s,10.5)
    ta=(v-EL)@ad; ep,eh,ec=hat(ta,6.5); fw=np.clip(ta/38,0,1); wt=(v-WR)@ad; wa=ss((wt+1.6)/3.4)
    f1=np.clip(1-(fw-.12)/.4,0,1); f3=np.clip((fw-.52)/.4,0,1); f2=1-f1-f3
    fing=ss((wt-8.0)/2.0); fin2=ss((wt-12.6)/2.2); fx=(v-WR)@AF[1]; thumb=ss((fx-(3.9+.12*np.clip(wt,0,20)-ss((wt-8.6)/1)*(-1.2)))/1.0)*ss((wt-2.5)/2.5)*(1-ss((wt-10.2)/1))
    ar=np.zeros_like(T); ar[:,6]=hf; ar[:,7]=c_*ep; ar[:,8]=c_*eh; e_=c_*ec
    ar[:,9]=e_*(1-wa)*f1; ar[:,10]=e_*(1-wa)*f2; ar[:,11]=e_*(1-wa)*f3; hh=e_*wa
    ar[:,15]=hh*thumb; hh=hh*(1-thumb); ar[:,12]=hh*(1-fing); ar[:,13]=hh*fing*(1-fin2); ar[:,14]=hh*fing*fin2
    W=W*p_[:,None]+ar
    bi=np.argsort(-W,1)[:,:4]; bw=np.take_along_axis(W,bi,1); bw/=bw.sum(1,keepdims=True)
    bq=np.round(bw*255).astype(int); bq[:,0]+=255-bq.sum(1)
    print('vertici',len(v),'facce',len(f)); assert len(v)<65536
    out=struct.pack('<II',len(v),len(f)*3)
    out+=np.round(v*200).astype('<i2').tobytes()+np.round(N*127).astype('i1').tobytes()+np.round(ao*255).astype('u1').tobytes()
    out+=bi.astype('u1').tobytes()+bq.astype('u1').tobytes()+o.astype('u1').tobytes()+np.round(mw*255).astype('u1').tobytes()+f.astype('<u2').tobytes()
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','corpo.bin'),'wb').write(out); print(len(out)//1024,'KB')
main()
