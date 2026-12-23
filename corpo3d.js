/* Manichino 3D: scheletro, pelle e disegno in WebGL2. Nessuna libreria esterna.
   Il modello sta in corpo.bin (creato da tools/corpo.py). Unita' e pose sono quelle del motore 2D dell'app. */
(()=>{
const D=Math.PI/180,A=Math.abs;
const V={add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],mad:(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],
  dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len:a=>Math.hypot(a[0],a[1],a[2]),
  norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},mix:(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k],
  rot:(v,k,a)=>{const c=Math.cos(a),s=Math.sin(a),x=V.cross(k,v),d=V.dot(k,v)*(1-c);return[v[0]*c+x[0]*s+k[0]*d,v[1]*c+x[1]*s+k[1]*d,v[2]*c+x[2]*s+k[2]*d]}};
const {add,sub,mul,mad,dot,cross,len,norm,mix,rot}=V;
/* rotazioni: tre colonne */
const col=(a,b,c)=>[a,b,c],app=(R,v)=>[R[0][0]*v[0]+R[1][0]*v[1]+R[2][0]*v[2],R[0][1]*v[0]+R[1][1]*v[1]+R[2][1]*v[2],R[0][2]*v[0]+R[1][2]*v[1]+R[2][2]*v[2]];
const trn=R=>[[R[0][0],R[1][0],R[2][0]],[R[0][1],R[1][1],R[2][1]],[R[0][2],R[1][2],R[2][2]]],mm=(P,Q)=>[app(P,Q[0]),app(P,Q[1]),app(P,Q[2])];
const I3=[[1,0,0],[0,1,0],[0,0,1]];
function half(P,Q,k=.5){ // rotazione intermedia tra due orientamenti
  const R=mm(Q,trn(P)),tr=R[0][0]+R[1][1]+R[2][2],a=Math.acos(Math.max(-1,Math.min(1,(tr-1)/2)));if(a<1e-4)return P;
  let ax=[R[1][2]-R[2][1],R[2][0]-R[0][2],R[0][1]-R[1][0]];if(len(ax)<1e-5)return P;ax=norm(ax);return[rot(P[0],ax,a*k),rot(P[1],ax,a*k),rot(P[2],ax,a*k)]}
/* terna di un segmento: asse lungo d, avanti f, laterale l */
function fr(d,h){d=norm(d);const l=norm(mad(h,d,-dot(h,d)));return[d,cross(mul(d,-1),l),l]}
const LEN={ua:40,fa:38,th:54,sh:52};
/* posa a riposo (come in tools/corpo.py) */
const Z=[0,0,1],ad=norm([0,-1,1]),ld=norm([0,-54,7]),S0=[0,68,26],E0=mad(S0,ad,40),W0=mad(E0,ad,38),H0=[0,0,12.5],K0=mad(H0,ld,54),N0=mad(K0,ld,52);
const mir=v=>[v[0],v[1],-v[2]];
const REST=[0,1].map(i=>{const m=i?mir:(v=>v),a=m(ad),l=m(ld);return{S:m(S0),E:m(E0),W:m(W0),H:m(H0),K:m(K0),N:m(N0),A:fr(a,Z),L:fr(l,Z),ad:a,ld:l}});
const NB=45;
/* mano, dal polso: [lungo le dita, verso il pollice, verso il palmo]. Nocche, falangi e pollice come in tools/corpo.py */
const MN={m:[11.9,0,1.1],l:[4.6,3.4,3.1],t:1.25,p:2.2,tb:[4.15,6.7,3.4],q:[[.617,.607,.5],[.772,.30,.56]],tl:[5.05,3.8]};
/* centro di una maniglia di raggio r tenuta in mano, e angoli delle falangi che la avvolgono */
const presa=r=>[MN.m[0]-.86*(r+MN.t),0,MN.p+r];
function falangi(r){const g=presa(r),R=r+MN.t,o=[];let x=MN.m[0],z=MN.m[2],a0=0;MN.l.forEach((l,i)=>{const dx=g[0]-x,dz=g[2]-z,d=Math.hypot(dx,dz);let a=Math.atan2(dz,dx)-(d>R?Math.asin(R/d):Math.PI/2);if(a<a0-1)a+=2*Math.PI;a=Math.max(a0,Math.min(a,a0+[1.6,1.9,1.25][i]));o.push(a);a0=a;x+=l*Math.cos(a);z+=l*Math.sin(a)});return o}
function ik(a,t,l1,l2,hint){let v=sub(t,a),d=len(v)||1e-3;const n=mul(v,1/d);d=Math.min(Math.max(d,A(l1-l2)+.05),l1+l2-.02);
  const x=(l1*l1+d*d-l2*l2)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x));let p=sub(hint,a);p=mad(p,n,-dot(p,n));p=len(p)<1e-3?[0,0,0]:norm(p);
  return{m:add(mad(a,n,x),mul(p,h)),e:mad(a,n,d)}}

/* Scheletro. q: {hip,sh,RP,RC,RM,mid,head,RH,arm:[dx,sx],leg:[dx,sx]}
   arm: {el,wr,tw,grip,curl,hand:{d,n},dS,h}  leg: {kn,an,foot,toe,tw} */
function skeleton(q){
  const B=new Float32Array(NB*12),set=(i,R,p,r0)=>{const t=sub(p,app(R,r0));B.set([R[0][0],R[1][0],R[2][0],t[0],R[0][1],R[1][1],R[2][1],t[1],R[0][2],R[1][2],R[2][2],t[2]],i*12)};
  const out={hip:q.hip,sh:q.sh,head:q.head,mid:q.mid,S:[],E:[],W:[],H:[],K:[],N:[],T:[],G:[],GX:[],GD:[],GN:[],RC:q.RC,RP:q.RP};
  const RC=q.RC,RP=q.RP,lat=RC[2],latP=RP[2];
  set(0,RP,q.hip,[0,0,0]);set(1,q.RM,q.mid,[0,35,0]);set(2,RC,q.sh,[0,70,0]);
  const nk0=[-.5,82,0],Rn=half(RC,q.RH),nk=mix(add(q.sh,app(RC,sub(nk0,[0,70,0]))),add(q.head,app(q.RH,sub(nk0,[0,98.5,0]))),.5);
  set(3,Rn,nk,nk0);set(4,q.RH,q.head,[0,98.5,0]);
  for(const i of [0,1]){const r=REST[i],sd=i?-1:1,b=5+i*20,a=q.arm[i],g=q.leg[i];
    /* scapola: segue il braccio che sale e le spinte della spalla */
    let S=add(q.sh,app(RC,sub(r.S,[0,70,0])));const Sb=S,down=mul(RC[1],-1);
    const up0=Math.acos(Math.max(-1,Math.min(1,dot(norm(sub(a.el,S)),down))))/D,lift=Math.max(0,Math.min(1,(up0-45)/120)),li=lift*lift*(3-2*lift);
    S=mad(mad(mad(S,RC[1],5.2*li+(a.dS?.[1]||0)),RC[0],(a.dS?.[0]||0)+1.6*li),lat,-sd*3.2*li);
    /* mano su una maniglia ferma (gr) o appoggiata a una superficie (pl): il polso si ricava dal punto di contatto */
    let HO=a.hand;
    /* il polso si inclina di lato al massimo di 18 gradi: il resto lo prende la mano, messa un po' di traverso */
    const storta=(hd,n,hf,df,mx)=>{const dv=Math.asin(Math.max(-1,Math.min(1,dot(df,hf))))/D,ex=Math.sign(dv)*Math.min(mx,Math.max(0,A(dv)-18))*D;return ex?norm(add(mul(hd,Math.cos(ex)),mul(hf,Math.sin(ex)))):hd};
    if(a.gr){const u=norm(a.gr.ax),c=presa(a.gr.r||1.6),e=(a.gr.we??12)*D;let df=norm(sub(a.gr.p,S)),w=a.gr.p;
      for(let n=0;n<10;n++){const h0=norm(mad(df,u,-dot(df,u))),p0=mul(cross(h0,u),-sd),h1=sub(mul(h0,Math.cos(e)),mul(p0,Math.sin(e))),pl=mul(cross(h1,u),-sd),hd=storta(h1,pl,u,df,a.gr.st||24);w=mad(mad(a.gr.p,hd,-c[0]),pl,-c[2]);HO={d:hd,n:pl};const k=ik(S,w,LEN.ua,LEN.fa,a.el);df=norm(sub(k.e,k.m))}
      a.wr=w;a.fk=0;a.grip=0;a.r=a.gr.r||1.6}
    else if(a.pl){const d=norm(a.pl.d),n=norm(mad(a.pl.n,d,-dot(a.pl.n,d))),hf=cross(mul(d,-1),mul(n,-sd));let w=a.pl.p,df=norm(sub(w,S)),hd=d;
      for(let m=0;m<8;m++){hd=storta(d,n,hf,df,60);w=mad(mad(a.pl.p,hd,-9),n,-(a.pl.o??2.7));const k=ik(S,w,LEN.ua,LEN.fa,a.el);df=norm(sub(k.e,k.m))}HO={d:hd,n};a.wr=w;a.fk=0;a.grip=0}
    let E,W;const l2=a.grip?LEN.fa+8:LEN.fa;
    if(a.fk){E=mad(S,a.du||norm(sub(a.el,S)),LEN.ua);W=mad(E,a.df||norm(sub(a.wr,E)),LEN.fa)}
    else{const k=ik(S,a.wr,LEN.ua,l2,a.el);E=k.m;W=a.grip?mad(E,norm(sub(k.e,E)),LEN.fa):k.e}
    const du=norm(sub(E,S)),df=norm(sub(W,E)),cx=cross(du,df),hh=a.h||lat,hg=norm(add(mul(hh,.12),mul(cx,a.inv?-1:1)));
    const Fu=fr(du,hg),Ff=fr(df,hg),R0=trn(col(...r.A)),Ru=mm(col(...Fu),R0);
    /* mezza spalla: a meta' strada passando davanti */
    const d0=app(RC,r.ad),dh=norm(add(add(d0,du),mul(RC[0],.5*Math.max(0,.2-dot(d0,du))))),Rs=half(mm(col(...fr(dh,norm(add(mul(lat,1.2),hh)))),R0),half(RC,Ru),.35);
    const cl0=[0,68,sd*5],cp=add(q.sh,app(RC,sub(cl0,[0,70,0]))),v0=norm(sub(Sb,cp)),v1=norm(sub(S,cp)),axc=cross(v0,v1),an=Math.asin(Math.min(1,len(axc)));
    const Rcl=an<1e-3?RC:RC.map(c=>rot(c,norm(axc),an));
    set(b,Rcl,mix(cp,add(cp,sub(S,Sb)),.3),cl0);set(b+1,Rs,S,r.S);set(b+2,Ru,S,r.S);
    const Rf=mm(col(...Ff),R0);set(b+3,half(Ru,Rf),E,r.E);
    /* mano e torsione dell'avambraccio */
    let hd,hf,hl;if(HO){hd=norm(HO.d);const n=norm(mad(HO.n,hd,-dot(HO.n,hd)));hl=mul(n,-sd);hf=cross(mul(hd,-1),hl)}
    else{const t=(a.tw||0)*D*sd;hd=df;hf=rot(Ff[1],df,t);hl=rot(Ff[2],df,t);if(a.wf){const w=a.wf*D,pl=mul(hl,-sd);const d2=add(mul(hd,Math.cos(w)),mul(pl,Math.sin(w)));hd=d2;hl=cross(hf,mul(hd,-1))}}
    let fe=mad(hf,df,-dot(hf,df));fe=len(fe)<.05?Ff[1]:norm(fe);const ta=Math.atan2(dot(cross(Ff[1],fe),df),dot(Ff[1],fe));
    const Rt=k=>mm(col(df,rot(Ff[1],df,ta*k),rot(Ff[2],df,ta*k)),R0),p0=mad(r.E,r.ad,19);
    set(b+4,Rt(.12),E,r.E);set(b+5,Rt(.52),mad(E,df,19),p0);set(b+6,Rt(.92),W,r.W);
    const Rh=mm(col(hd,hf,hl),R0),palm=mul(hl,-sd),hp=(d,f=0)=>add(mad(W,hd,d),mul(hf,f)),rp=(d,f=0)=>add(mad(r.W,r.ad,d),mul(r.A[1],f));
    set(b+7,Rh,W,r.W);
    const c=a.r?1:a.curl??.35,hv=(x,y,z)=>add(add(mul(hd,x),mul(hf,y)),mul(palm,z)),rv=(x,y,z)=>add(add(mul(r.ad,x),mul(r.A[1],y)),mul(r.A[2],-sd*z)),ax=norm(cross(hd,palm));
    /* dita: aperte, socchiuse, chiuse a pugno o avvolte intorno alla maniglia */
    const R_=a.r||.7,fa=falangi(R_).map((x,n)=>x*c+[.04,.10,.16][n]*(1-c));let p=add(W,hv(...MN.m)),q0=add(r.W,rv(...MN.m));
    fa.forEach((an,n)=>{set(b+8+n,Rh.map(v=>rot(v,ax,an)),p,q0);p=add(p,rot(mul(hd,MN.l[n]),ax,an));q0=mad(q0,r.ad,MN.l[n])});
    /* pollice: due segmenti, si oppone alle dita e chiude la presa */
    const gp=presa(R_),tk=Math.min(1,c*1.05),lm=(a,b)=>a.map((x,n)=>x+(b[n]-x)*tk),b1=[5.6,5.5,4.0],i1=[gp[0]-.55*(R_+1.2),4.2,gp[2]+.85*(R_+1.3)],i2=[gp[0]+2.4,2.2,gp[2]+R_+2.2],
      tb=lm(MN.tb,b1),d1=norm(lm(MN.q[0],norm(sub(i1,b1)))),ip=mad(b1,norm(sub(i1,b1)),MN.tl[0]),d2=norm(lm(MN.q[1],norm(sub(i2,ip)))),ip0=mad(MN.tb,norm(MN.q[0]),MN.tl[0]);
    const mira=(f,t)=>{f=norm(hv(...norm(f)));t=norm(hv(...t));const x=cross(f,t),l=len(x);return l<1e-4?Rh:Rh.map(v=>rot(v,mul(x,1/l),Math.atan2(l,dot(f,t))))};
    set(b+11,mira(MN.q[0],d1),add(W,hv(...tb)),add(r.W,rv(...MN.tb)));set(b+12,mira(MN.q[1],d2),add(W,hv(...mad(tb,d1,MN.tl[0]))),add(r.W,rv(...ip0)));
    out.dist=out.dist||[];out.dist[i]=a.gr?len(sub(add(W,add(mul(hd,presa(a.r)[0]),mul(palm,presa(a.r)[2]))),a.gr.p)):a.pl?len(sub(W,a.wr)):0;out.S[i]=S;out.E[i]=E;out.W[i]=W;{const g=presa(a.r||1.6);out.G[i]=mad(mad(W,hd,g[0]),palm,g[2])}out.GX[i]=hf;out.GD[i]=hd;out.GN[i]=palm;
    /* gamba */
    const H=add(q.hip,app(RP,r.H)),k=ik(H,g.an,LEN.th,LEN.sh,g.kn),K=k.m,N=k.e,dt=norm(sub(K,H)),ds=norm(sub(N,K));
    const lh=g.h||latP,cz=mul(cross(dt,ds),-1),hz=norm(add(mul(lh,.16),cz)),Ft=fr(dt,hz),Fs=fr(ds,hz),L0=trn(col(...r.L)),Rth=mm(col(...Ft),L0),Rsh=mm(col(...Fs),L0);
    set(b+13,half(RP,Rth),H,r.H);set(b+14,Rth,H,r.H);set(b+15,half(Rth,Rsh),K,r.K);set(b+16,Rsh,K,r.K);
    const ff=norm(g.foot),fl=norm(mad(g.fl||Fs[2],ff,-dot(g.fl||Fs[2],ff))),Rfo=col(ff,cross(fl,ff),fl);
    set(b+17,half(Rsh,Rfo),N,r.N);set(b+18,Rfo,N,r.N);
    const t0=[13.4,-2.6,1],tq=g.toe||0;set(b+19,tq?Rfo.map(v=>rot(v,fl,tq*D)):Rfo,add(N,app(Rfo,t0)),add(r.N,t0));
    out.H[i]=H;out.K[i]=K;out.N[i]=N;out.T[i]=mad(N,ff,18)}
  out.B=B;return out}

/* attrezzi: solidi costruiti a ogni fotogramma */
const MAT={mach:[.105,.12,.14,.55],edge:[.27,.30,.34,.8],pad:[.16,.18,.21,.12],lime:[.62,.72,.10,.15],cab:[.62,.66,.70,.7],iron:[.10,.11,.125,.9],steel:[.60,.64,.69,1],wall:[.10,.112,.13,.05],mat:[.13,.15,.185,.05],soft:[.36,.41,.47,.05],rope:[.55,.47,.36,.05]};
class Kit{
  constructor(){this.a=[]}
  tri(p,n,q,m,r,o){for(const x of [[p,n],[q,m],[r,o]])this.a.push(x[0][0],x[0][1],x[0][2],x[1][0],x[1][1],x[1][2],this.c[0],this.c[1],this.c[2],this.c[3])}
  quad(a,na,b,nb,c,nc,d,nd){this.tri(a,na,b,nb,c,nc);this.tri(a,na,c,nc,d,nd)}
  /* scatola arrotondata: centro, semilati, raggio, assi */
  box(c,h,m='mach',r=1.5,R=I3){this.c=MAT[m];r=Math.min(r,h[0],h[1],h[2]);const n=3,g=[];
    for(let f=0;f<6;f++){const ax=f>>1,s=f&1?1:-1,u=(ax+1)%3,v=(ax+2)%3,P=[];const steps=[];for(let i=0;i<=n;i++)steps.push([-1,-(1-i/n)]);for(let i=0;i<=n;i++)steps.push([1,i/n]);
      const N=steps.length,pt=(i,j)=>{const q=[0,0,0],e=[0,0,0];q[ax]=s;q[u]=Math.tan(steps[i][1]*Math.PI/4);q[v]=Math.tan(steps[j][1]*Math.PI/4);const nn=norm(q);
        e[ax]=s*(h[ax]-r);e[u]=steps[i][0]*(h[u]-r);e[v]=steps[j][0]*(h[v]-r);return[add(c,app(R,mad(e,nn,r))),app(R,nn)]};
      for(let i=0;i<N-1;i++)for(let j=0;j<N-1;j++){const a=pt(i,j),b=pt(i+1,j),d=pt(i+1,j+1),e=pt(i,j+1);if(s>0)this.quad(...a,...b,...d,...e);else this.quad(...a,...e,...d,...b)}}
    return this}
  /* cilindro da a a b con bordo smussato */
  cyl(a,b,r,m='mach',bv=.6,seg=16){this.c=MAT[m];const d=norm(sub(b,a)),h=A(d[1])<.9?[0,1,0]:[1,0,0],u=norm(cross(d,h)),w=cross(d,u),L=len(sub(b,a));bv=Math.min(bv,r*.95,L/2);
    const pr=[[0,0,-1,0],[0,r-bv,-1,0],[bv*.3,r-bv*.3,-.7,.7],[bv,r,0,1],[L-bv,r,0,1],[L-bv*.3,r-bv*.3,.7,.7],[L,r-bv,1,0],[L,0,1,0]];
    const P=(k,i)=>{const t=i/seg*2*Math.PI,o=add(mul(u,Math.cos(t)),mul(w,Math.sin(t))),q=pr[k];return[add(mad(a,d,q[0]),mul(o,q[1])),norm(add(mul(d,q[2]),mul(o,q[3])))]};
    for(let k=0;k<pr.length-1;k++)for(let i=0;i<seg;i++)this.quad(...P(k,i),...P(k,i+1),...P(k+1,i+1),...P(k+1,i));return this}
  cap(a,b,r,m){return this.cyl(a,b,r,m,r*.9)}
  /* anello (pedana, volano) */
  ring(c,ax,R1,r,m,seg=36){this.c=MAT[m];const h=A(ax[1])<.9?[0,1,0]:[1,0,0],u=norm(cross(ax,h)),w=cross(ax,u),n=8,P=(i,j)=>{const t=i/seg*2*Math.PI,s=j/n*2*Math.PI,o=add(mul(u,Math.cos(t)),mul(w,Math.sin(t))),nn=add(mul(o,Math.cos(s)),mul(ax,Math.sin(s)));return[add(mad(c,o,R1),mul(nn,r)),nn]};
    for(let i=0;i<seg;i++)for(let j=0;j<n;j++)this.quad(...P(i,j),...P(i+1,j),...P(i+1,j+1),...P(i,j+1));return this}
}

/* ---------- WebGL ---------- */
const SKIN=`uniform vec4 uB[${NB*3}];uniform vec4 uAct[6];uniform float uBel;uniform float uSide;uniform float uOne;
 layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in uvec4 aI;layout(location=3) in vec4 aW;layout(location=4) in uvec4 aM;layout(location=5) in vec4 aMW;
 void skin(out vec3 p,out vec3 n){vec3 q=aP*vec3(1.,1.,uSide),m=normalize(aN.xyz)*vec3(1.,1.,uSide);
  float bw=smoothstep(2.,20.,q.y)*(1.-smoothstep(28.,46.,q.y))*smoothstep(1.,8.,q.x)*(1.-smoothstep(9.,17.,abs(q.z)));q.x-=uBel*bw;
  vec4 r0=vec4(0),r1=vec4(0),r2=vec4(0);for(int k=0;k<4;k++){int b=int(aI[k]);if(uSide<0.&&b>4)b+=20;b*=3;r0+=uB[b]*aW[k];r1+=uB[b+1]*aW[k];r2+=uB[b+2]*aW[k];}
  vec4 h=vec4(q,1.);p=vec3(dot(r0,h),dot(r1,h),dot(r2,h));n=normalize(vec3(dot(r0.xyz,m),dot(r1.xyz,m),dot(r2.xyz,m)));}
`;
const SHD=`uniform highp sampler2DShadow uS;in vec4 vL;
 float shade(float nl){vec3 c=vL.xyz*.5+.5;if(c.x<0.||c.y<0.||c.x>1.||c.y>1.)return 1.;float b=.0016+.0035*(1.-nl),s=0.;
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831;
  for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),t=float(i)*2.39996+a;s+=texture(uS,vec3(c.xy+vec2(cos(t),sin(t))*r*uR,c.z-b));}return s/12.;}
`;
const LIT=`uniform vec3 uEye;const vec3 KEY=normalize(vec3(-.42,.80,.62));uniform mat3 uView;uniform float uR;`;
const SRC={
 body:[SKIN+`uniform mat4 uVP,uLP;uniform vec3 uKey;out vec3 vN,vP,vR;out vec4 vL;out vec3 vA;
 float act(uint i){return uAct[i/4u][i%4u];}
 void main(){vec3 p,n;skin(p,n);vN=n;vP=p;vR=aP;float a=0.,e=0.;for(int k=0;k<4;k++){float w=aMW[k],x=act(aM[k]);a+=w*smoothstep(0.,.08,x);e+=x*w;}float si=uOne==0.||uOne==uSide?1.:.22;
  vA=vec3(aN.w,a,e*si);vL=uLP*vec4(p+n*.35,1.);gl_Position=uVP*vec4(p,1.);}`,
 `in vec3 vN,vP,vR,vA;uniform vec3 uKey,uEye,uFill,uRim;uniform float uR,uGhost;out vec4 o;`+SHD+`
 const vec3 LD=normalize(vec3(0.,-54.,7.));
 void main(){vec3 n=normalize(vN),v=normalize(uEye-vP);float ao=vA.x,sh=shade(max(dot(n,uKey),0.));
  float leg=22.-dot(vR-vec3(0.,0.,12.5),LD),sd=min(min(15.-vR.y,leg),34.-vR.z),fw=max(fwidth(sd),.02),st=smoothstep(-fw,fw,sd);
  float cav=mix(.16,1.,pow(ao,1.3))*mix(mix(.42,1.,smoothstep(0.,1.8,-sd)),1.,st);
  float nl=dot(n,uKey),k=clamp(nl*.9+.1,0.,1.)*mix(.10,1.,sh);
  float e=min(vA.z/max(vA.y,.001),1.),m=smoothstep(.40,.60,vA.y)*smoothstep(.02,.2,e);
  vec3 skin=vec3(.41,.418,.445),cloth=vec3(.020,.021,.025);
  float band=smoothstep(11.9-fw,11.9+fw,vR.y),cu=smoothstep(.35+fw,.35,abs(vR.y-11.9))+smoothstep(.22+fw,.22,abs(leg-1.5));cloth=cloth*(1.+band*.7)*(1.-.6*min(cu,1.));
  vec3 mus=mix(vec3(.62,.13,.03),vec3(.92,.20,.018),smoothstep(.15,.95,e));
  vec3 base=mix(skin,cloth,st);base=mix(base,mus,m*mix(.55,1.,smoothstep(.1,.8,e))*mix(1.,.72,st));
  vec3 amb=mix(vec3(.04,.043,.06),vec3(.27,.295,.36),n.y*.5+.5);float fl=max(dot(n,uFill),0.);
  vec3 c=base*(amb*cav+vec3(1.62,1.58,1.52)*k*mix(.45,1.,cav)+vec3(.20,.23,.32)*fl*cav);
  vec3 h=normalize(uKey+v);float sp=pow(max(dot(n,h),0.),26.)*.13*sh*cav*mix(1.,.25,st*(1.-m));c+=sp;
  float f=1.-max(dot(n,v),0.),fr=pow(f,3.2);c+=vec3(.30,.33,1.15)*fr*(.45+1.7*max(dot(n,uRim),0.)+.45*max(n.y,0.))*mix(.35,1.,ao)*mix(1.,.45,st);
  c+=vec3(1.,.24,.02)*m*e*.10;
  c=c/(1.+c*.22);c=pow(c,vec3(1./1.95));o=vec4(c*uGhost,uGhost);}`],
 eq:[`uniform mat4 uVP,uLP;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;out vec3 vN,vP;out vec4 vC,vL;void main(){vN=aN;vP=aP;vC=aC;vL=uLP*vec4(aP+aN*.4,1.);gl_Position=uVP*vec4(aP,1.);}`,
 `in vec3 vN,vP;in vec4 vC;uniform vec3 uKey,uEye,uFill,uRim;uniform float uR;out vec4 o;`+SHD+`
 void main(){vec3 n=normalize(vN),v=normalize(uEye-vP);float nl=max(dot(n,uKey),0.),sh=shade(nl);vec3 amb=mix(vec3(.22),vec3(.52,.56,.64),n.y*.5+.5);
  vec3 c=vC.rgb*(amb+vec3(1.1,1.06,1.)*nl*sh+vec3(.3,.36,.46)*max(dot(n,uFill),0.));vec3 h=normalize(uKey+v),h2=normalize(uFill+v);
  c+=vC.a*(pow(max(dot(n,h),0.),40.)*.32*sh+pow(max(dot(n,h2),0.),24.)*.07);c+=vec3(.24,.34,.52)*pow(1.-max(dot(n,v),0.),4.)*.45;c=pow(c,vec3(1./2.));o=vec4(c,1.);}`],
 floor:[`uniform mat4 uVP,uLP;uniform vec3 uC;out vec3 vP;out vec4 vL;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=uC+vec3(q.x*230.,0.,q.y*230.);vL=uLP*vec4(vP,1.);gl_Position=uVP*vec4(vP,1.);}`,
 `in vec3 vP;uniform vec3 uC,uKey,uEye;uniform float uR,uFl;out vec4 o;`+SHD+`
 void main(){float r=length(vP.xz-uC.xz),f=1.-smoothstep(40.,175.,r);if(f<=0.)discard;float s=shade(1.);
  vec2 g=abs(fract(vP.xz/26.)-.5),w=fwidth(vP.xz/26.);float ln=max(1.-smoothstep(0.,1.4,(.5-g.x)/w.x),1.-smoothstep(0.,1.4,(.5-g.y)/w.y));
  vec3 c=vec3(.070,.080,.096)*(.55+.75*s)+vec3(.05,.06,.075)*ln*.55;float a=f*.92;o=vec4(c*a,a);}`],
 dbody:[SKIN+`uniform mat4 uLP;void main(){vec3 p,n;skin(p,n);gl_Position=uLP*vec4(p,1.);}`,`void main(){}`],
 deq:[`uniform mat4 uLP;layout(location=0) in vec3 aP;void main(){gl_Position=uLP*vec4(aP,1.);}`,`void main(){}`]};
const m4=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)o[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3];return o};
const look=(e,c)=>{const z=norm(sub(e,c)),x=norm(cross(A(z[1])>.99?[0,0,-1]:[0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1])};
const persp=(f,n,r)=>{const t=1/Math.tan(f/2);return new Float32Array([t,0,0,0,0,t,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0])};
const ortho=(s,n,r)=>new Float32Array([1/s,0,0,0,0,1/s,0,0,0,0,-2/(r-n),0,0,0,-(r+n)/(r-n),1]);

let gl,cv,P={},ni=0,vaoB,vaoE,bufE,fbo,SM=1024,ok=false,onlost=null,bin=null;
/* gli shader si compilano tutti insieme in sottofondo: mai aspettarli bloccando la pagina */
function avvia(n){const[v,f]=SRC[n],p=gl.createProgram(),hs=[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].map(([t,s])=>{const h=gl.createShader(t);gl.shaderSource(h,'#version 300 es\nprecision highp float;precision highp int;\n'+s);gl.compileShader(h);gl.attachShader(p,h);return h});gl.linkProgram(p);return{n,p,hs}}
function prog({n,p,hs}){
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(n+': '+gl.getProgramInfoLog(p)+hs.map(h=>gl.getShaderInfoLog(h)||'').join(' '));
  const u={p};for(let i=0,c=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<c;i++){const a=gl.getActiveUniform(p,i),k=a.name.replace(/\[0\]$/,'');u[k]=gl.getUniformLocation(p,a.name)}return u}
async function setup(){
  cv=document.createElement('canvas');cv.width=cv.height=16;gl=cv.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'});if(!gl)throw Error('niente webgl2');
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();ok=false;onlost&&onlost(false)});cv.addEventListener('webglcontextrestored',()=>build().then(()=>{ok=true;onlost&&onlost(true)}).catch(()=>{}));await build()}
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
async function build(){
  const at=Object.keys(SRC).map(avvia),x=gl.getExtension('KHR_parallel_shader_compile'),t0=performance.now();P={};
  if(x)while(performance.now()-t0<6000&&!at.every(a=>gl.getProgramParameter(a.p,x.COMPLETION_STATUS_KHR)))await pausa(8);
  for(const a of at){P[a.n]=prog(a);if(!x)await pausa(0)}
  const h=new Uint32Array(bin.slice(0,8)),n=h[0];ni=h[1];let o=8;const sl=b=>{const r=bin.slice(o,o+b);o+=b;return r},pos=sl(n*6),nor=new Uint8Array(sl(n*3)),ao=new Uint8Array(sl(n)),bi=sl(n*4),bw=sl(n*4),mi=sl(n*4),mw=sl(n*4),ix=sl(ni*2);
  const pf=new Float32Array(n*3),pi=new Int16Array(pos);for(let i=0;i<n*3;i++)pf[i]=pi[i]/200;
  vaoB=gl.createVertexArray();gl.bindVertexArray(vaoB);const vb=(d,l,s,t,nm,int)=>{gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);gl.enableVertexAttribArray(l);int?gl.vertexAttribIPointer(l,s,t,0,0):gl.vertexAttribPointer(l,s,t,nm,0,0)};
  vb(pf,0,3,gl.FLOAT,false);const nf=new Float32Array(n*4),nb=new Int8Array(nor.buffer);for(let i=0;i<n;i++){for(let k=0;k<3;k++)nf[i*4+k]=nb[i*3+k]/127;nf[i*4+3]=ao[i]/255}
  vb(nf,1,4,gl.FLOAT,false);vb(bi,2,4,gl.UNSIGNED_BYTE,false,1);vb(bw,3,4,gl.UNSIGNED_BYTE,true);vb(mi,4,4,gl.UNSIGNED_BYTE,false,1);vb(mw,5,4,gl.UNSIGNED_BYTE,true);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
  vaoE=gl.createVertexArray();gl.bindVertexArray(vaoE);bufE=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bufE);[[0,3,0],[1,3,12],[2,4,24]].forEach(([l,s,f])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,40,f)});gl.bindVertexArray(null);
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SM,SM);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}

/* sc: {sk,act,kit,bel}  cam: {c,size,yaw,pitch}  -> disegna in cv (w x h pixel) e ritorna la proiezione */
function render(sc,cam,w,h,fl=true){
  if(cv.width<w||cv.height<h){cv.width=Math.max(w,cv.width);cv.height=Math.max(h,cv.height)}
  const fov=22*D,ds=cam.size/Math.tan(fov/2),y=cam.yaw*D,p=cam.pitch*D,e=add(cam.c,[Math.sin(y)*Math.cos(p)*ds,Math.sin(p)*ds,Math.cos(y)*Math.cos(p)*ds]);
  const vw=look(e,cam.c),pj=persp(fov,ds*.4,ds*1.9);pj[0]*=h/w;const VP=m4(pj,vw);
  const cy=Math.cos(y),sy=Math.sin(y),wd=(x,Y,z)=>norm([x*cy+z*sy,Y,-x*sy+z*cy]),key=wd(-.45,.86,.62),fill=wd(.9,.25,.5),rim=wd(.35,.45,-.9);
  const ls=Math.max(120,cam.size*1.25),LP=m4(ortho(ls,10,700),look(mad(cam.c,key,340),cam.c)),n=sc.kit?sc.kit.a.length/10:0;
  gl.bindVertexArray(vaoE);gl.bindBuffer(gl.ARRAY_BUFFER,bufE);if(n)gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(sc.kit.a),gl.DYNAMIC_DRAW);
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  const body=u=>{gl.uniform4fv(u.uB,sc.sk.B);gl.uniform1f(u.uBel,sc.bel||0);if(u.uAct)gl.uniform4fv(u.uAct,sc.act);if(u.uOne)gl.uniform1f(u.uOne,sc.one||0);gl.bindVertexArray(vaoB);for(const s of[1,-1]){gl.uniform1f(u.uSide,s);gl.drawElements(gl.TRIANGLES,ni,gl.UNSIGNED_SHORT,0)}};
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,SM,SM);gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(P.dbody.p);gl.uniformMatrix4fv(P.dbody.uLP,false,LP);body(P.dbody);
  if(n){gl.useProgram(P.deq.p);gl.uniformMatrix4fv(P.deq.uLP,false,LP);gl.bindVertexArray(vaoE);gl.drawArrays(gl.TRIANGLES,0,n)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,cv.height-h,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const com=u=>{gl.useProgram(u.p);gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniformMatrix4fv(u.uLP,false,LP);gl.uniform3fv(u.uKey,key);if(u.uEye)gl.uniform3fv(u.uEye,e);if(u.uFill)gl.uniform3fv(u.uFill,fill);if(u.uRim)gl.uniform3fv(u.uRim,rim);gl.uniform1f(u.uR,2.4/ls);gl.uniform1i(u.uS,0)};
  if(n){com(P.eq);gl.bindVertexArray(vaoE);gl.drawArrays(gl.TRIANGLES,0,n)}
  com(P.body);gl.uniform1f(P.body.uGhost,1);body(P.body);
  if(fl){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);com(P.floor);gl.uniform3fv(P.floor.uC,[cam.c[0],0,cam.c[2]]);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  return q=>{const x=VP[0]*q[0]+VP[4]*q[1]+VP[8]*q[2]+VP[12],Y=VP[1]*q[0]+VP[5]*q[1]+VP[9]*q[2]+VP[13],W=VP[3]*q[0]+VP[7]*q[1]+VP[11]*q[2]+VP[15];return[(x/W*.5+.5)*w,(.5-Y/W*.5)*h]}}
window.Corpo3D={V,fr,half,app,rot3:(R,k,a)=>R.map(c=>rot(c,k,a*D)),skeleton,Kit,render,LEN,presa,get ready(){return ok},get canvas(){return cv},
  async init(url,lost){onlost=lost;const r=await(typeof url==='string'?fetch(url):url);if(!r.ok)throw Error('corpo.bin '+r.status);bin=await r.arrayBuffer();await setup();ok=true}};
})();
