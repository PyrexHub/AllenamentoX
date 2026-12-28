/* Esercizi in 3D: dalle pose 2D dell'app a scheletro, attrezzi, inquadratura e linee guida.
   Coordinate degli attrezzi: x,y come nel disegno 2D (0-300, y verso il basso), z = profondita' (+ verso chi guarda). */
window.Esercizi3D=api=>{
const {EX,joints,lerpP,ph,T0}=api,C3=window.Corpo3D,{V,Kit,rot3,app}=C3,{add,sub,mul,mad,dot,cross,len,norm,mix,rot}=V,D=Math.PI/180;
const MUS=['quad','ham','glute','calf','abd','add','bic','brach','fore','tri','pec','delt','rear','deltm','lat','trap','low','abs','obl','hipf','tva','serr','romb','cuff'];
const v=(x,y,z=0)=>[x-150,268-y,z],w2=(p,z=0)=>[p[0]-150,268-p[1],z],d3=a=>[Math.cos(a*D),-Math.sin(a*D),0],cl=(x,a,b)=>Math.max(a,Math.min(b,x)),sm=x=>{x=cl(x,0,1);return x*x*(3-2*x)};
const I=[[1,0,0],[0,1,0],[0,0,1]],Zp=[0,0,1];

/* ---- mattoncini per gli attrezzi ---- */
const bx=(K,x1,y1,x2,y2,z1,z2,m,r=1.5)=>K.box(v((x1+x2)/2,(y1+y2)/2,(z1+z2)/2),[Math.abs(x2-x1)/2,Math.abs(y2-y1)/2,Math.abs(z2-z1)/2],m,r);
const tb=(K,a,b,r=2.6,m='mach')=>K.cap(v(...a),v(...b),r,m);
const tb2=(K,a,b,z,r=2.6,m='mach')=>{for(const s of[1,-1])K.cap(v(a[0],a[1],z*s),v(b[0],b[1],z*s),r,m)};
const roll=(K,c,z1,z2,r=5.5,m='pad')=>{K.cyl([c[0],c[1],z1],[c[0],c[1],z2],r,m,1.4);K.cyl([c[0],c[1],z1-1.5],[c[0],c[1],z2+1.5],1.6,'steel')};
const bench=(K,x1,x2,top,hz=14)=>{bx(K,x1,top,x2,top+8,-hz,hz,'pad',3);bx(K,x1+6,top+8,x2-6,top+11,-hz*.5,hz*.5,'edge');for(const x of[x1+13,x2-13]){tb(K,[x,top+10,0],[x,263,0],2.8);tb(K,[x,265,-hz-3],[x,265,hz+3],2.6)}};
/* cuscino dello schienale: segue il busto (angolo 2D) */
const back=(K,hip,tor,from,to,hz=14,off=15,th=3)=>{const u=d3(tor),f=cross(u,Zp);K.box(mad(mad(w2(hip),u,(from+to)/2),f,-off-th),[th,Math.abs(to-from)/2,hz],'pad',2.8,[f,u,Zp]);return mad(mad(w2(hip),u,(from+to)/2),f,-off-2*th)};
const seat=(K,x1,x2,top,hz=16)=>{bx(K,x1,top,x2,top+8,-hz,hz,'pad',3);bx(K,x1+5,top+8,x2-5,top+11,-hz*.6,hz*.6,'edge')};
const mach=(K,x1,x2,z=17,xs=[(x1+x2)/2],top=190)=>{for(const x of xs)bx(K,x-3.5,top,x+3.5,262,-3.5,3.5,'mach');bx(K,x1,261,x2,266,-3,3,'mach');for(const x of[x1+3,x2-3])bx(K,x-3,261.5,x+3,266.5,-z,z,'mach')};
const db=(K,c,ax,r=5.4,h=7)=>{ax=norm(ax);K.cyl(mad(c,ax,-h),mad(c,ax,h),1.35,'steel',.2,10);for(const s of[1,-1]){K.cyl(mad(c,ax,s*(h-1.2)),mad(c,ax,s*(h+5.6)),r,'iron',1.3,6);K.cyl(mad(c,ax,s*(h-2)),mad(c,ax,s*(h-1)),2.4,'steel',.3,12)}};
const dbs=(K,s,w=[0,1])=>w.forEach(i=>db(K,s.G[i],s.GX[i]));
const hnd=(K,s,w=[0,1],l=6.5,m='edge')=>w.forEach(i=>K.cap(mad(s.G[i],s.GX[i],-l),mad(s.G[i],s.GX[i],l),1.6,m));
/* maniglia ferma: tubo nella mano e gambo che parte dalla sua estremita' (e = -1 lato mignolo, 1 lato pollice) */
const mano=(K,s,to,e=-1,l=7,r=1.6)=>{for(const i of[0,1]){const g=s.G[i],u=s.GX[i];K.cap(mad(g,u,-l),mad(g,u,l),r,'edge');const a=mad(g,u,l*e);let p=a;for(const q of to(i,i?-1:1,g)){K.cap(p,q,r*.95,'edge');p=q}}};
const sedile=(K,s)=>{for(const i of[0,1]){const z=i?-1:1,g=s.G[i],u=s.GX[i];K.cap(mad(g,u,-7),mad(g,u,7),1.6,'edge');for(const e of[-7,7]){const a=mad(g,u,e);K.cap(a,[a[0],78,a[2]],1.5,'edge');K.cap([a[0],78,a[2]],[a[0],78,z*8],1.5,'edge')}}};
const wire=(K,a,b,r=.55)=>K.cyl(a,b,r,'cab',.1,6);
const tower=(K,x,z=0,y0=22,hw=8)=>{for(const s of[1,-1])bx(K,x-4,y0,x+4,264,z+s*(hw+8)-3,z+s*(hw+8)+3,'mach');bx(K,x-4,y0-3,x+4,y0+4,z-hw-11,z+hw+11,'mach');bx(K,x-7,262,x+7,267,z-hw-14,z+hw+14,'mach');for(let i=0;i<12;i++)bx(K,x-5,168+i*7.6,x+5,174.8+i*7.6,z-hw,z+hw,i<4?'steel':'edge',.8)};
const pulley=(K,c)=>{K.cyl([c[0],c[1],-1.6],[c[0],c[1],1.6],5.5,'edge',.5,20);K.cyl([c[0],c[1],-2.6],[c[0],c[1],2.6],1.6,'steel',.2,10)};
const rope=(K,s,from)=>{const m=mix(s.G[0],s.G[1],.5),j=mad(m,norm(sub(from,m)),13);wire(K,from,j);K.cyl(mad(j,norm(sub(from,m)),-1),mad(j,norm(sub(from,m)),3),1.5,'steel');for(const i of[0,1]){const ax=dot(s.GX[i],sub(j,s.G[i]))<0?mul(s.GX[i],-1):s.GX[i];K.cap(j,mad(s.G[i],ax,4),1.05,'rope');K.cap(mad(s.G[i],ax,4),mad(s.G[i],ax,-7),1.15,'rope');K.cyl(mad(s.G[i],ax,-6),mad(s.G[i],ax,-10),2.1,'edge',.7,12)}};
const matt=K=>bx(K,26,266.4,274,268,-36,36,'mat',.8);
const sofa=K=>{bx(K,14,190,112,202,-52,52,'soft',5);bx(K,14,203,110,258,-50,50,'pad',4);bx(K,-6,146,16,258,-56,56,'pad',7);for(const x of[24,100])for(const z of[-42,42])tb(K,[x,256,z],[x,266,z],2.4,'edge')};
const chair=(K,top,x1=96,x2=160)=>{bx(K,x1,top,x2,top+5,-19,19,'pad',2);for(const x of[x1+4,x2-4])for(const z of[-16,16])tb(K,[x,top+4,z],[x,266,z],1.9,'edge');for(const z of[-16,16])tb(K,[x1+3,top+3,z],[x1-6,top-72,z],1.9,'edge');bx(K,x1-9,top-74,x1-3,top-44,-18,18,'pad',2)};
const wall=(K,x1,x2,hz=60)=>bx(K,x1,30,x2,267,-hz,hz,'wall',1);
const lever=(K,a,b,z)=>K.cap([a[0],a[1],z],[b[0],b[1],z],2.4,'edge');
/* pressa: pedana fissa sulla slitta */
const press=(K,j,ball)=>{const f=-97,n=d3(f+90),u=d3(f),c=ball?mad(add(w2(j.L1.an),mul(d3(j.L1.fa),14.5)),n,3.4):mad(w2(add2(j.L1.an,j.L1.fa,8)),n,4.4);const p=mad(c,n,2);
  K.box([p[0],p[1],0],[2,23,30],'edge',1.4,[n,u,Zp]);const e=mad(p,n,7);K.box([e[0],e[1],0],[5,8,33],'mach',1.5,[n,u,Zp]);for(const s of[1,-1]){K.cyl([e[0],e[1],s*33],[e[0],e[1],s*46],1.8,'steel');for(let i=0;i<3;i++)K.cyl([e[0],e[1],s*(35+i*3.6)],[e[0],e[1],s*(38.2+i*3.6)],15-i*1.5,'iron',.8,26)}
  const q=d3(-36.3);for(const s of[1,-1]){const o=mad([e[0],e[1],s*28],q,0);const g=[-6,58,s*28],b=mad(g,q,12),t=mad(g,q,118);K.cap(b,t,2.4,'steel');K.cap(t,[t[0],2,s*28],2.8,'mach');K.cap(b,[b[0],2,s*28],2.8,'mach');K.cap([b[0]-30,2,s*28],[t[0],2,s*28],2.8,'mach')}
  back(K,[118,205],-155,-10,72,15,15.5,3.5);bx(K,60,212,72,264,-4,4,'mach');bx(K,106,224,114,264,-4,4,'mach');bx(K,40,262,130,266.5,-28,28,'mach')};
const add2=(p,a,l)=>[p[0]+Math.cos(a*D)*l,p[1]+Math.sin(a*D)*l];
const ankPad=(j,front,r=6)=>{const n=front?d3(j.L1.sa-90):d3(j.L1.sa+90);return mad(mad(w2(j.L1.an),n,front?9.4:10.4),d3(j.L1.sa),-6)};

/* ---- scheda 3D di ogni esercizio ----
   cam [giro,altezza] · az z di gomito e polso · lz z di ginocchio e caviglia · tw rotazione dell'avambraccio
   grip: la mano impugna nel punto dato · curl chiusura delle dita · toe: punte appoggiate */
const legx={cam:[38,9],az:[30,25],lz:[12,12],curl:.95};
const std={cam:[32,7],az:[29,30],lz:[13,14],curl:.35};
const LE=(K,s,j,one)=>{seat(K,92,176,183);back(K,[120,172],-98,2,78);mach(K,98,186,20,[134]);const p=ankPad(j,1);roll(K,p,one?3:-21,21);const kz=-27;lever(K,w2(j.L1.knee),p,one?0:kz);if(!one)K.cyl([p[0],p[1],kz-2],[p[0],p[1],-20],1.7,'steel');K.cyl([w2(j.L1.knee)[0],w2(j.L1.knee)[1],kz-3],[w2(j.L1.knee)[0],w2(j.L1.knee)[1],kz+3],6,'mach');tb(K,[w2(j.L1.knee)[0]+150,268-w2(j.L1.knee)[1],kz],[168,262,kz*.6],2.8);sedile(K,s)};
const st2=(o)=>({hip:[145,158],tor:-90,th:89,shn:91,ua:92,fa:86,...o});
const arm=(el,wr,o)=>({el,wr,...o});
const X={
 legext:{...legx,eq:(K,s,j)=>LE(K,s,j,0)},legext1:{...legx,eq:(K,s,j)=>LE(K,s,j,1)},
 legpress:{cam:[34,14],az:[27,28],lz:[21,19],splay:.22,curl:.95,eq:(K,s,j)=>{press(K,j);mano(K,s,(i,z,g)=>[[g[0]-12,56,z*20],[g[0]-12,56,z*9]])}},
 legpress2:{cam:[34,14],az:[27,28],lz:[10,8],curl:.95,eq:(K,s,j)=>{press(K,j);mano(K,s,(i,z,g)=>[[g[0]-12,56,z*20],[g[0]-12,56,z*9]])}},
 calfpress:{cam:[34,14],az:[27,28],lz:[12,11],curl:.95,flat:-97,eq:(K,s,j)=>{press(K,j,1);mano(K,s,(i,z,g)=>[[g[0]-12,56,z*20],[g[0]-12,56,z*9]])}},
 legcurl:{cam:[-28,16],az:[31,27],lz:[11,11],curl:.95,eq:(K,s,j)=>{bench(K,76,214,194.5,15);const p=ankPad(j,0);roll(K,p,-20,20);lever(K,w2(j.L1.knee),p,-27);K.cyl([p[0],p[1],-29],[p[0],p[1],-19],1.7,'steel');const k=w2(j.L1.knee);K.cyl([k[0],k[1],-31],[k[0],k[1],-24],6,'mach');tb(K,[k[0]+150,268-k[1],-28],[212,264,-15],2.8);mano(K,s,(i,z,g)=>[v(60,232,z*20),v(90,222,z*4)])}},
 legcurlsit:{...legx,eq:(K,s,j)=>{seat(K,92,166,183);back(K,[120,172],-102,2,78);mach(K,98,186,20,[134]);const p=ankPad(j,0);roll(K,p,-21,21);const k=w2(j.L1.knee);lever(K,k,p,-27);K.cyl([k[0],k[1],-30],[k[0],k[1],-24],6,'mach');tb(K,[k[0]+150,268-k[1],-28],[168,262,-16],2.8);K.cyl([p[0],p[1],-29],[p[0],p[1],-20],1.7,'steel');roll(K,v(158,156),-20,20,5);tb(K,[158,156,-22],[166,186,-22],2,'edge');sedile(K,s)}},
 hyper:{cam:[36,8],lz:[11,11],hug:1,eq:(K,s,j)=>{const f=d3(45),h=mad(w2(j.hip),f,20),a=mad(mad(w2(j.L1.an),f,-11),d3(135),-8);for(const z of[-10,10])K.box([h[0],h[1],z],[4,9,8.5],'pad',3,[f,d3(-45),Zp]);roll(K,a,-20,20);const fp=mad(w2(j.L1.an),d3(135),5.2);K.box([fp[0]+4,fp[1]-4,0],[12,1.6,22],'edge',1,[d3(45),d3(-45),Zp]);const b=mad(h,f,4);{const m=mix(b,[fp[0]+4,fp[1]-6,0],.42);tb(K,[m[0]+150,268-m[1],0],[m[0]+158,262,0],3.4)}{const e=[fp[0]+4,fp[1]-6,0];K.cap(mix(mad(b,d3(135),8),e,.1),e,3,'mach')};K.cap([a[0],a[1],-22],[a[0],a[1],22],1.6,'steel');tb(K,[a[0]+150,268-a[1],-22],[fp[0]+152,272-fp[1],-20],2.2,'edge');bx(K,52,262,160,266.5,-3.5,3.5,'mach');bx(K,54,262,60,267,-22,22,'mach');bx(K,154,262,160,267,-22,22,'mach');tb(K,[70,262,0],[fp[0]+152,272-fp[1],0],3)}},
 abd:{cam:[30,22],pose:(k,t,E)=>legsOut(4+k*30),gd:[['H0','K0','N0'],['H1','K1','N1']],eq:(K,s)=>abdEq(K,s,1)},
 add:{cam:[66,24],pose:(k,t,E)=>legsOut(34-k*30),gd:[['H0','K0','N0'],['H1','K1','N1']],eq:(K,s)=>abdEq(K,s,-1)},
 calfsit:{cam:[-30,9],az:[27,15],lz:[11,11],flat:0,curl:.8,wrOn:1,eq:(K,s,j)=>{seat(K,96,150,192.5);mach(K,100,222,18,[128],200);bx(K,195,244,222,267,-22,22,'edge',2);const k=w2(j.L1.knee);const c=[k[0]-3,k[1]+12.4,0];K.box(c,[8,4,21],'pad',3);tb(K,[c[0]+150,268-c[1]-4,0],[232,268-c[1]-10,0],2.8,'edge');tb(K,[232,268-c[1]-10,0],[214,262,0],3);K.cyl([82,c[1]+10,-14],[82,c[1]+10,14],2,'steel');for(const s2 of[1,-1])K.cyl([82,c[1]+10,s2*6],[82,c[1]+10,s2*11],15,'iron',.9,26)}},
 hipthrust:{cam:[34,9],az:[31,30],lz:[14,14],tuck:22,curl:.5,eq:(K,s,j)=>{bench(K,34,100,197,30);const p=mad(w2(j.hip),d3(j.tor+90),19.5);roll(K,p,-20,20,5.5);for(const z of[-34,34]){K.cap([p[0],p[1],z],v(232,176,z),2.2,'edge');tb(K,[232,176,z],[232,264,z],3)}K.cap([p[0],p[1],-34],[p[0],p[1],34],1.6,'steel');K.cap(v(232,176,-34),v(232,176,34),2.4,'mach');for(const z of[-42,42])K.cyl(v(232,176,z-4),v(232,176,z+4),14,'iron',.9,26);bx(K,226,262,238,267,-40,40,'mach')}},
 curlez:{...std,az:[27.5,23],tw:72,curl:1,eq:(K,s)=>{const a=s.G[0],b=s.G[1],f=s.GD[0],y=(z,o)=>{const m=mix(a,b,(a[2]-z)/(a[2]-b[2]));return mad(m,f,o)};const P=[[48,0],[27,0],[a[2]-3,1.4],[8,-1.6],[0,1.2],[-8,-1.6],[-a[2]+3,1.4],[-27,0],[-48,0]].map(q=>{const p=y(q[0],q[1]);return[p[0],p[1],q[0]]});for(let i=0;i<P.length-1;i++)K.cap(P[i],P[i+1],1.35,'steel');for(const z of[38,-38]){const c=y(z,0);K.cyl([c[0],c[1],z-2.6],[c[0],c[1],z+2.6],14,'iron',.9,28);K.cyl([c[0],c[1],z-4],[c[0],c[1],z+4],2.8,'steel',.4,14)}}},
 hammer:{...std,az:[27,11],curl:1,eq:(K,s)=>{tower(K,262);const p=v(248,250);pulley(K,p);tb(K,[248,250,-4],[258,250,-4],2);rope(K,s,p)}},
 push:{...std,az:[26.5,k=>9+7*k],curl:1,eq:(K,s)=>{tower(K,262);const p=v(244,36);pulley(K,p);tb(K,[244,36,-4],[258,30,-4],2);rope(K,s,p)}},
 revpush:{...std,az:[26.5,24],az2:[29,30],tw:86,tw2:0,curl:1,curl2:.35,eq:(K,s)=>{tower(K,262,16);const p=v(244,36,18);K.cyl([p[0],p[1],16.4],[p[0],p[1],19.6],5.5,'edge',.5,20);tb(K,[244,36,14],[258,30,14],2);const g=s.G[0],a=mad(g,s.GX[0],6.5),b=mad(g,s.GX[0],-6.5),d=norm(sub(p,g)),j=mad(g,d,11);K.cap(a,b,1.6,'edge');K.cap(a,j,.9,'steel');K.cap(b,j,.9,'steel');wire(K,j,p)}},
 conc:{cam:[52,8],az:[17,9],az2:[27,24],lz:[29,27],splay:.4,tw:78,curl:1,knee2:1,eq:(K,s)=>{bench(K,54,148,227,17);dbs(K,s,[0])}},
 chest:{cam:[36,10],az:[31,24],lz:[18,19],curl:1,eq:(K,s)=>{seat(K,84,150,201.5);back(K,[110,190],-95,4,92,15);mach(K,82,152,20,[112],210);tb(K,[88,200,0],[80,96,0],3.4);tb(K,[80,96,0],[104,34,0],3.4);hnd(K,s,[0,1],8);tb(K,[104,34,-40],[104,34,40],3);for(const i of[0,1]){const z=(i?-1:1)*38,g=s.G[i],o=[g[0],g[1],z];K.cap([g[0],g[1]+8,g[2]],[g[0],g[1]+8,z],1.7,'edge');K.cap([g[0],g[1]-8,g[2]],[g[0],g[1]-8,z],1.7,'edge');K.cap([g[0],g[1]-9,z],[g[0],g[1]+9,z],2.2,'edge');K.cap([g[0],g[1]+9,z],v(104,34,z),2.4,'edge')}}},
 row:{cam:[-36,10],az:[29,20],lz:[17,17],curl:1,eq:(K,s)=>{seat(K,84,142,206.5);mach(K,86,240,20,[110],214);K.box(v(130.5,142),[4,21,12],'pad',3);tb(K,[136,146,0],[164,190,0],3);tb(K,[164,190,0],[164,264,0],3.2);for(const z of[-20,20])K.box(v(199,240,z*.9),[2,12,7],'edge',1,[d3(-14),d3(-104),Zp]);tb(K,[200,244,-24],[200,244,24],2.4);tb(K,[202,244,0],[210,264,0],2.8);tower(K,250,0,40);hnd(K,s,[0,1],8);for(const i of[0,1]){const g=s.G[i];const t=mad(g,[1,0,0],13);for(const e of[-8,8])K.cap(mad(g,s.GX[i],e),t,1,'steel');wire(K,t,v(246,130,g[2]*.3));}pulley(K,v(245,130))}},
 lat:{cam:[-40,8],az:[24,7],lz:[15,15],curl:1,grip:1,eq:(K,s)=>{seat(K,104,152,217);mach(K,104,236,18,[126],224);roll(K,v(166,188.5),-20,20,5.5);tb(K,[166,188,0],[182,206,0],2.6);tb(K,[182,206,0],[182,264,0],3);tower(K,244,0,8);bx(K,126,4,244,11,-3.5,3.5,'mach');const p=v(134,18);pulley(K,p);const g=mix(s.G[0],s.G[1],.5),j=[g[0],g[1]+12,0];wire(K,j,[p[0]+Math.min(6,Math.max(-6,g[0]-p[0])),p[1],0]);for(const i of[0,1]){K.cap(j,mad(s.G[i],s.GX[i],-6.5),1,'steel');K.cap(j,mad(s.G[i],s.GX[i],6.5),1,'steel')}hnd(K,s)}},
 leglift:{cam:[30,14],az:[27,28],lz:[8,7],palmD:1,eq:matt},
 crunch:{cam:[32,12],lz:[12,12],head2:1,tuck:.5,eq:matt},
 twist:{cam:[52,14],pose:(k,t,E)=>twistP(t,E),gd:[['S0','S1']],eq:K=>matt(K)},
 vacuum:{cam:[48,5],hips:1,lz:[13,14]},
 bike:{cam:[34,9],az:[26,20],lz:[11,10],curl:.95,tw:-84,tw2:-84,eq:(K,s,j)=>{const c=v(180,226);bx(K,96,261,256,266.5,-4,4,'mach');for(const x of[104,248])bx(K,x-4,261,x+4,267,-22,22,'mach');tb(K,[130,170,0],[160,240,0],3.4);K.box(v(132,165.5),[14,3.4,10],'pad',3);tb(K,[150,240,0],[214,236,0],3.6);K.cyl([74,42,-5],[74,42,5],25,'edge',2,36);K.cyl([74,42,-6],[74,42,6],8,'steel',1,24);tb(K,[200,240,0],[214,126,0],3.4);{const a=s.G[0],b=s.G[1];K.cap(mad(a,[0,0,1],7),mad(b,[0,0,1],-7),1.7,'pad');K.cap([(a[0]+b[0])/2,a[1],0],[64,142,0],2.4,'edge')}K.box(v(208,112),[2,9,11],'edge',1.5,[d3(-20),d3(-110),Zp]);K.cyl([c[0],c[1],-7],[c[0],c[1],7],9,'mach',1,24);for(const i of[0,1]){const z=i?-1:1,a=s.N[i],f=norm(sub(s.T[i],s.N[i])),p=mad(a,f,9);p[1]-=5;K.cap([c[0],c[1],z*8],[p[0],p[1],z*8],1.8,'steel');K.box([p[0],p[1],s.N[i][2]+z],[5.5,1.3,5],'mach',1,[f,cross(Zp,f),Zp])}}},
 walk:{cam:[36,9],az:[28,28],lz:[11,9],curl:.6,eq:K=>{bx(K,52,263,248,269.5,-24,24,'mat',1.5);for(const z of[-27,27]){bx(K,50,260,250,268,z-3,z+3,'mach');const y=z*1.42;tb(K,[232,262,z],[232,262,y],2.6);tb(K,[232,262,y],[222,150,y],2.8);tb(K,[222,150,y],[180,152,y],2,'edge');tb(K,[222,146,y],[222,146,z*.9],2)}K.box(v(221,136),[2.5,15,26],'mach',2,[d3(-14),d3(-104),Zp])}},
 pend:{cam:[40,8],az:[24,(k,t,E)=>25+(E?22:7)*Math.cos(t*2*Math.PI/(E?.9:2.4))],az2:[28,20],lz:[14,14],flatH:[1],straight:1,eq:K=>bench(K,180,256,216,15)},
 scapret:{cam:[-148,9],az:[27,26],lz:[13,14],curl:.9,squeeze:1},
 extrot:{cam:[62,14],pose:(k,t,E)=>{const e=E?k:0,a=(-18+72*k)*D;return stand(i=>{const z=i?-1:1;const el=[2,143+9*e,z*(29+15*e)];return arm(el,add(el,[38*Math.cos(a),2,z*38*Math.sin(a)]),{fk:1,curl:1,r:1.1,tw:78,h:[-z*Math.sin(a),0,Math.cos(a)]})},E?[0,4*k]:null)},gd:[['S0','E0','W0'],['S1','E1','W1']],eq:(K,s)=>band(K,s)},
 pullap:{cam:[-142,12],pose:(k,t,E)=>{const a=(4+66*k)*D,y=E?20*k:0;return stand(i=>{const z=i?-1:1,d=norm([Math.cos(a),-.09+y/70,z*Math.sin(a)]);const S=[-1,179,z*(22+3*k)];return arm(add(S,mul(d,40)),add(S,mul(d,79)),{fk:1,du:d,df:d,curl:1,r:1.1,tw:-86,h:[-Math.sin(a)*z,0,Math.cos(a)]})},E?[0,7*k]:[-3*k,0])},gd:[['S0','E0','W0'],['S1','E1','W1']],eq:(K,s)=>band(K,s)},
 wallpush:{cam:[-34,8],az:[33,23],lz:[12,12],flat:0,wallH:1,eq:K=>wall(K,247.5,256)},
 cablefly:{cam:[56,12],pose:(k,t,E)=>{const a=((E?98:60)*(1-k)-11*k)*D;return stand(i=>{const z=i?-1:1,p=add([-3,179,z*22],mul(norm([Math.cos(a),-.16,z*Math.sin(a)]),84));return arm(mix([-3,179,z*22],p,.5),p,{gr:{p,ax:[0,1,0]},el:[10-30*(E?1-k:0),160,z*(66-10*k)]})},[4*k,0])},gd:[['S0','E0','W0'],['S1','E1','W1']],
  eq:(K,s)=>{hnd(K,s,[0,1],6);for(const i of[0,1]){const z=i?-1:1,g=s.G[i],u=s.GX[i],c=[-40,176,z*84],d=norm(sub(c,g)),j=mad(g,d,10);tower(K,102,z*96);K.cyl([c[0]-1.6,c[1],c[2]],[c[0]+1.6,c[1],c[2]],5.5,'edge',.5,20);tb(K,[106,92,z*84],[104,92,z*96],2);for(const e of[-6,6])K.cap(mad(g,u,e),j,.8,'steel');wire(K,j,c)}}},
 armcirc:{cam:[-150,10],pose:(k,t,E)=>{const a=t*2*Math.PI/1.6,rc=E?20:8,dn=E?.18:-.30;return stand(i=>{const z=i?-1:1,S=[-1,179,z*22],c=norm([.12,dn,z]),p=add(S,add(mul(c,78),[Math.cos(a)*rc,Math.sin(a)*rc,0]));const u=norm(sub(p,S));return arm(mix(S,p,.5),p,{fk:1,du:u,df:u,curl:.05,tw:-80,h:[-z,0,.15]})})},gd:[['S0','E0','W0'],['S1','E1','W1']]},
 legswing:{cam:[30,7],az:[29,30],az2:[27,25],lz:[13,13],eq:K=>{tb(K,[217,60,-25],[217,264,-25],2.8,'edge');K.cyl(v(217,264,-25),v(217,268,-25),13,'mach',1,24)}},
 kneehug:{cam:[36,7],az:[30,21],az2:[24,-4],lz:[13,13],curl:.75},
 squat:{cam:[36,8],az:[24,18],lz:[19,17],splay:.25,curl:.15},
 bridge:{lie:1,cam:[32,11],az:[27,28],lz:[13,13],palmD:1,tuck:22,eq:matt},
 calfst:{cam:[-140,6],az:[28,28],lz:[12,12],flat:0},
 catcow:{cam:[-32,12],az:[24,22],lz:[12,12],flatH:[0,1],flat:0,eq:matt},
 deadbug:{cam:[32,13],az:[21,20],lz:[12,12],curl:.2,eq:matt},
 birddog:{cam:[-32,12],az:[24,22],lz:[12,12],flatH:[0,1],flat2:0,eq:matt},
 gsquat:{cam:[38,8],az:[23,6],lz:[21,18],splay:.3,curl:.55,goblet:1,eq:(K,s,j)=>{const u=s.RC[1];db(K,gobl(s.sh,s.RC),u)}},
 bulg:{cam:[34,8],az:[37,35],lz:[12,12],curl:1,rear:210,eq:(K,s)=>{bx(K,24,210,90,219,-26,26,'pad',3);bx(K,28,219,86,226,-22,22,'edge');for(const x of[33,81])for(const z of[-18,18])tb(K,[x,224,z],[x,266,z],2.4);dbs(K,s)}},
 wallsit:{lap:1,cam:[40,8],az:[25,k=>26-9*k],lz:[14,14],curl:.15,eq:K=>wall(K,88,98)},
 calf1:{cam:[-128,8],az:[29,29],az2:[28,22],lz:[11,10],lz2:[12,12],flat:0,only:1,curl:1,wallH:2,eq:(K,s)=>{bx(K,157.5,248.5,200,268,-30,30,'edge',1.5);wall(K,213,222,46);dbs(K,s,[0])}},
 sidelegs:{cam:[14,16],pose:(k,t,E)=>sideP(k,E),gd:[['H1','K1','N1']],one:-1,eq:matt},
 rdl:{cam:[42,8],az:[25,17],lz:[13,13],tw:-78,curl:1,eq:(K,s)=>dbs(K,s)},
 hipthr1:{cam:[34,10],az:[29,16],lz:[14,14],tuck:22,curl:.7,wr:1,eq:(K,s,j)=>{sofa(K);const c=mad(w2(j.hip),d3(j.tor+90),20.5);db(K,c,Zp)}},
 slcurl:{lie:1,cam:[32,11],az:[27,28],lz:[9,9],palmD:1,eq:(K,s)=>{for(const i of[0,1]);const a=mix(s.N[0],s.N[1],.5);K.box([a[0]+1,.9,0],[11,.9,18],'soft',.8)}},
 squeezebr:{lie:1,cam:[40,11],az:[27,28],lz:[11.5,11],palmD:1,tuck:22,eq:(K,s)=>{matt(K);const c=mix(s.K[0],s.K[1],.5);K.box([c[0]-3,c[1]-1,0],[9,6,5.6],'soft',4.5,[d3(20),d3(-70),Zp])}},
 calfsit5:{cam:[-30,9],az:[27,13],lz:[10.5,10.5],flat:0,curl:.7,wrOn:2,eq:(K,s,j)=>{chair(K,192.5);bx(K,195,244,222,268,-24,24,'edge',2);const k=w2(j.L1.knee);db(K,[k[0]-10,k[1]+12.6,0],Zp)}},
 curl5:{...std,az:[27.5,27],tw:k=>84*sm(k*1.4),curl:1,eq:(K,s)=>dbs(K,s)},
 hammer5:{...std,az:[27.5,27],curl:1,eq:(K,s)=>dbs(K,s)},
 kick:{cam:[36,8],az:[29,31],az2:[25,18],lz:[13,13],curl:1,flatH:[1],eq:(K,s)=>{bench(K,172,246,207,15);dbs(K,s,[0])}},
 skull:{cam:[32,12],az:[20,5],lz:[13,13],curl:.45,eq:(K,s,j)=>{matt(K);db(K,...frp(j))}},
 pushbar:{cam:[34,9],az:[31,27],lz:[8,8],flat:0,curl:1,grip:1,eq:(K,s)=>{for(const z of[1,-1]){const g=s.G[z>0?0:1][2];K.cap(v(178,167,g),v(246,167,g),2.1,'edge');K.cap(v(188,167,g),v(230,167,g),2.2,'pad');for(const x of[184,240])tb(K,[x,167,g],[x,265,g],2.3);tb(K,[176,266,g],[248,266,g],2.6)}tb(K,[240,232,-24],[240,232,24],2)}},
 pushinc:{cam:[34,11],az:[31,27],lz:[8,8],flat:0,eq:(K,s)=>{bx(K,196,207,238,216,-46,46,'pad',3);bx(K,200,216,234,222,-42,42,'edge');for(const x of[205,229])for(const z of[-36,36])tb(K,[x,220,z],[x,266,z],2.4)}},
 floorpress:{cam:[34,16],az:[40,40],lz:[13,13],curl:1,eq:(K,s)=>{matt(K);dbs(K,s)}},
 row1:{cam:[-30,10],az:[k=>26+7*k,k=>26+9*k],az2:[24,20],lz:[17,19],lz2:[10,10],curl:1,flatH:[1],eq:(K,s)=>{bx(K,96,216,240,224,-28,3,'pad',3);bx(K,104,224,232,227,-20,-5,'edge');for(const x of[112,224]){tb(K,[x,226,-12.5],[x,263,-12.5],2.8);tb(K,[x,265,-28],[x,265,3],2.5)}dbs(K,s,[0])}},
 pullup:{cam:[-38,3],up:k=>9*k-1,bar:8,az:[22,16],lz:[8,7],curl:1,grip:1,eq:(K,s)=>{for(const i of[0,1]){const g=s.G[i];K.cap([-9,264,g[2]],[34,264,g[2]],1.7,'edge')}tb(K,[184,4,-38],[184,4,38],2.2,'edge');for(const z of[-34,34])tb(K,[184,4,z],[192,-12,z],2.2)}}
};
/* manubrio tenuto a due mani: centro nel goblet, centro e asse nel french press */
const gobl=(sh,R)=>add(sh,app(R,[23,-20,0]));
const frp=j=>{const d=d3(j.A1.fa);return[mad(w2(j.A1.el),d,38.5),d]};
/* mano sotto il disco di un manubrio verticale: centro c, asse u, di fianco l, in avanti f */
const coppa=(c,u,l,f,z)=>({p:add(mad(c,u,6),mul(l,z*5.6)),d:add(add(mul(u,.8),mul(l,z*.38)),mul(f,.25)),n:sub(mul(u,.42),mul(l,z*.85))});
/* ---- dove vanno le mani: prima l'attrezzo, poi il braccio lo raggiunge ----
   gr: maniglia ferma {p centro, ax asse verso il pollice, r raggio, we polso esteso} · pl: palmo su una superficie {p, d dita, n verso la superficie} · el: verso del gomito
   z: +1 / -1 lato vicino / lontano · c: {q, j, k, L busto, LP bacino, HD testa, a braccio di partenza, sd} */
const lat3=z=>[0,0,z],lerpA=(a,b,f)=>{const g=(x,y)=>norm(mix(norm(x),norm(y),f));return{p:mix(a.p,b.p,f),d:g(a.d,b.d),n:g(a.n,b.n)}};
const giu=(c,z,x=4,w=31)=>{const p=c.L(x,70,z*w);return{p:[p[0],Math.max(p[1]-82,2),p[2]],d:[.08,-1,0],n:[0,0,-z]}}; // mano lungo il fianco
const sed=(z)=>({gr:{p:v(127,178,z*27),ax:[1,0,0]},el:v(96,142,z*44)});
const prs=(z)=>({gr:{p:v(114,212,z*27),ax:[.45,.9,0]},el:v(70,215,z*50)});
const terra=(x,y,z,w=28)=>({pl:{p:[x,y,z*w],d:[1,0,z*.12],n:[0,-1,0]},el:[x-45,y+14,z*(w+12)],curl:.04});
const M={
 legext:(z)=>sed(z),legext1:(z)=>sed(z),legcurlsit:(z)=>sed(z),legpress:(z)=>prs(z),legpress2:(z)=>prs(z),calfpress:(z)=>prs(z),
 legcurl:(z)=>({gr:{p:v(38,214,z*25),ax:[0,1,0]},el:v(74,222,z*46)}),
 chest:(z,c)=>({gr:{p:[c.A.wr[0]-141-12*c.k,268-c.A.wr[1],z*(25-3*c.k)],ax:[0,1,0]},el:add(w2(c.A.el),[0,-4,z*(38-4*c.k)])}),
 row:(z,c)=>({gr:{p:[c.A.wr[0]-146-6+14*c.k,268-c.A.wr[1],z*19],ax:[0,1,0]},el:w2(c.A.el,z*30)}),
 lat:(z,c)=>({gr:{p:[c.A.wr[0]-150+4,268-c.A.wr[1]+6,z*6.5],ax:[-1,0,0]},el:w2(c.A.el,z*38)}),
 pullup:(z,c)=>({gr:{p:[6,264,z*17],ax:[-1,0,0],r:1.7},el:add(c.q.sh,[16+6*c.k,-10,z*(34+8*c.k)])}),
 pushbar:(z,c)=>({gr:{p:[56,101,z*29],ax:[1,0,0],r:2.2,we:36,st:36},el:c.L(-22,34,z*42)}),
 pushinc:(z)=>({pl:{p:[56,61,z*30],d:[1,0,z*.1],n:[0,-1,0]},el:[24,84,z*52],curl:.05}),
 floorpress:(z,c)=>{const S=c.q.sh,k=sm(c.k),f=c.P.fl||0,x=S[0]+(1-k)*(27-25*f)+3*k;return{gr:{p:[x,54+46*k,z*((48+13*f)*(1-k)+(20+4*f)*k)],ax:[-1,0,-z*.35*(1-f*.6)]},el:[S[0]+27-25*f,4+30*k,z*(52+10*f)]}},
 bike:(z)=>({gr:{p:v(224,122,z*20),ax:[0,0,-z],r:1.7},el:v(176,150,z*40)}),
 hipthrust:(z,c)=>{const p=mad(w2(c.j.hip),d3(c.j.tor+90),19.5);return{gr:{p:[p[0],p[1],z*25],ax:[0,0,-z]},el:c.L(-6,34,z*50)}},
 hipthr1:(z,c)=>{const p=mad(w2(c.j.hip),d3(c.j.tor+90),20.5);return{pl:{p:[p[0],p[1],z*13],d:mad(d3(c.j.tor+180),d3(c.j.tor+90),-.1),n:[0,0,-z]},el:c.L(-6,34,z*50),curl:.3}},
 calfsit5:(z,c)=>{const k=w2(c.j.L1.knee);return{pl:{p:[k[0]-10,k[1]+13,z*13],d:[1,-.25,0],n:[0,0,-z]},el:c.L(-14,30,z*46),curl:.3}},
 calfsit:(z,c)=>{const k=w2(c.j.L1.knee);return{pl:{p:[k[0]-7,k[1]+16.4,z*13],d:[1,-.05,-z*.15],n:[0,-1,0]},el:c.L(-14,30,z*46),curl:.06}},
 gsquat:(z,c)=>({pl:coppa(add(c.q.sh,app(c.q.RC,[23,-20,0])),c.q.RC[1],lat3(1),c.q.RC[0],z),el:c.L(14,20,z*22),curl:.4}),
 skull:(z,c)=>{const[p,d]=frp(c.j);return{pl:coppa(p,d,lat3(1),d3(c.j.A1.fa-90),z),el:w2(c.j.A1.el,z*21),curl:.4}},
 wallpush:(z)=>({pl:{p:[97.5,182,z*24],d:[0,1,-z*.08],n:[1,0,0]},el:[40,140,z*44],curl:.05}),
 calf1:(z)=>z>0?null:{pl:{p:[63,208,-24],d:[0,1,.05],n:[1,0,0]},el:[28,160,-42],curl:.05},
 kneehug:(z,c)=>{const K=w2(c.j.L1.knee,13),N=w2(c.j.L1.an,13),s=norm(sub(N,K)),f=norm(cross([0,0,1],s)),y=sm(c.k*2.5-1.45),b={p:add(mad(mad(K,s,z>0?10:15),f,7.5),[0,0,z*2.5]),d:mad([0,0,-z*.75],s,.6),n:mul(f,-1)};return{pl:lerpA(giu(c,z),b,y),el:c.L(-10+14*y,32,z*(44+4*y)),curl:.2+.15*y}},
 conc:(z,c)=>{if(z>0)return null;const H=w2(c.j.hip,-12.5),K=w2(c.j.L2.knee,-29),d=norm(sub(K,H));return{pl:{p:add(mad(mix(H,K,.80),[0,1,0],8.6),[0,0,-1]),d:add(d,[0,0,.45]),n:[0,-1,0]},el:c.L(10,34,-60),curl:.12}},
 kick:(z)=>z>0?null:terra(58,61,z,20),pend:(z)=>z>0?null:terra(50,52,z,20),row1:(z)=>z>0?null:terra(42,52,z,20),
 catcow:(z,c)=>quadr(z,c),birddog:(z,c)=>quadr(z,c),
 leglift:(z,c)=>terra(c.A.wr[0]-140,1.8,z),bridge:(z,c)=>terra(c.A.wr[0]-140,1.8,z),slcurl:(z,c)=>terra(c.A.wr[0]-140,.2,z),squeezebr:(z,c)=>terra(c.A.wr[0]-140,1.8,z),
 legswing:(z,c)=>z>0?{pl:giu(c,z,2,33),el:c.L(-10,32,46)}:{gr:{p:v(217,116,-25),ax:[0,1,0],r:2.8},el:[30,128,-44]},
 hyper:(z,c)=>({pl:{p:c.L(z>0?17.5:14.6,57,-z*13),d:app(c.q.RC,[-.12,.62,-z]),n:app(c.q.RC,[-1,-.1,z*.15])},el:c.L(16,30,z*34),curl:.12}),
 crunch:(z,c)=>({pl:{p:c.HD(-10.5,97,z*4.5),d:app(c.q.RH,[-.25,.35,-z]),n:app(c.q.RH,[1,0,-z*.25])},el:c.HD(6,97,z*52),curl:.22}),
 vacuum:(z,c)=>({pl:{p:c.LP(1,13,z*20.5),d:app(c.q.RP,[.8,-.5,-z*.05]),n:app(c.q.RP,[-.1,-.1,-z])},el:c.L(-14,30,z*54),curl:.16}),
 hammer:(z,c)=>({wr:add(c.a.wr,[9*(1-c.k),3*(1-c.k),z*2]),fk:0}),push:(z,c)=>({wr:add(c.a.wr,[8*c.k,2*c.k,z*1]),fk:0}),
 rdl:(z,c)=>({wr:add(c.a.wr,[19-12*c.k,3,0]),el:add(c.a.el,[2,0,z*4]),fk:0}),
 squat:(z,c)=>({wr:[c.a.wr[0],c.a.wr[1],z*(31-13*sm(c.k*1.4))],el:[c.a.el[0],c.a.el[1],z*(31-6*c.k)]})
};
const quadr=(z,c)=>({pl:{p:[c.A.wr[0]-150-10,1.7,z*22],d:[-1,0,z*.14],n:[0,-1,0]},el:add(c.q.sh,[14,-38,z*36]),curl:.04});
const band=(K,s)=>{const m=mix(s.G[0],s.G[1],.5),q=[0,1].map(i=>{const g=s.G[i],u=dot(s.GX[i],sub(m,g))<0?mul(s.GX[i],-1):s.GX[i];K.cap(mad(g,u,-5.5),mad(g,u,5.5),.95,'lime');return mad(g,u,5.5)});K.cap(q[0],q[1],.95,'lime')};

/* pose scritte direttamente in 3D */
const base=()=>({RP:I,RM:I,RC:I,RH:I});
function stand(armF,dS){const q={...base(),hip:[-3,110,0],sh:[-3,180,0],mid:[-3,145,0],head:[-3,208.5,0]};
  q.arm=[0,1].map(i=>{const a=armF(i);a.el[0]-=3;a.wr[0]-=3;if(dS)a.dS=dS;return a});q.leg=[0,1].map(i=>{const z=i?-1:1;return{kn:[0,57,z*13],an:[-4,4,z*14],foot:[1,0,z*.12]}});return q}
function legsOut(a){const q=trunk([120,172],-98,-98,1);a=a*D;q.arm=[0,1].map(i=>{const z=i?-1:1;return arm(v(96,142,z*44),v(127,178,z*27),sed(z))});
  q.leg=[0,1].map(i=>{const z=i?-1:1,H=add(q.hip,[0,0,z*11.5]),kn=add(H,[54*Math.cos(a),1,z*54*Math.sin(a)]),an=add(kn,[-2,-52,z*3]);return{kn,an,foot:[Math.cos(a*.8),0,z*Math.sin(a*.8)],h:[-Math.sin(a)*z,0,Math.cos(a)],fl:[-Math.sin(a*.8)*z,0,Math.cos(a*.8)]}});return q}
function abdEq(K,s,out){seat(K,92,150,183);back(K,[120,172],-98,2,82);mach(K,96,180,24,[126]);for(const i of[0,1]){const z=i?-1:1,k=s.K[i],h=s.H[i],d=norm(sub(k,h)),n=[-d[2]*z,0,d[0]*z],o=mad(mad(k,d,-7),n,out*z*z*11.5);const N=mul(n,1);const c=mad(mad(k,d,-8),N,out*11.6);
    K.box(c,[8,8.5,2.6],'pad',2.4,[d,[0,1,0],cross(d,[0,1,0])]);const e=mad(c,N,out*3.5),lo=[e[0],58,e[2]];K.cap(e,lo,2.1,'edge');K.cap(lo,[-6,58,z*9],2.3,'edge');}sedile(K,s);
  K.cyl([-6,54,0],[-6,62,0],7,'mach')}
function trunk(hip,tor,pel,s,hd=0){const u=d3(tor),L=[0,0,s],R=[cross(u,L),u,L],h=w2(hip),dl=((pel-tor+540)%360-180)*s,sag=35*Math.tan(cl(dl,-70,70)*D/2),sh=mad(h,u,70);
  const RP=rot3(R,L,-dl),RC=rot3(R,L,dl),RH=rot3(RC,Zp,-hd);return{hip:h,sh,mid:mad(mix(h,sh,.5),R[0],sag),RP,RM:R,RC,RH,head:mad(sh,RH[1],28.5)}}
function twistP(t,E){const s=Math.sin(t*2*Math.PI/2.6),q=trunk([122,251],-122,-108,1,-14),tw=E?0:-42*s;q.RC=rot3(q.RC,q.RC[1],tw);q.RM=rot3(q.RM,q.RM[1],tw*.5);q.RH=rot3(q.RH,q.RH[1],E?-22*s:tw*.75);
  const L=(x,y,z)=>add(q.sh,app(q.RC,[x,y-70,z])),ez=E?26*s:0;q.arm=[0,1].map(i=>{const z=i?-1:1;return arm(L(4,36,z*36+ez*.4),L(20,33,z*3),{curl:.04,pl:{p:L(27,40,ez),d:app(q.RC,[.35,.9,0]),n:app(q.RC,[0,0,-z])}})});
  q.leg=[0,1].map(i=>{const z=i?-1:1;return{kn:v(166,220,z*10),an:v(208,243,z*8),foot:[.94,.34,0]}});q._k=E?.15:Math.abs(s);return q}
function sideP(k,E){const u=[-1,0,0],L=[0,-1,0],R=[cross(u,L),u,L],roll=E?-16*k:0,RP=rot3(R,u,roll),h=[12,21,0],sh=add(h,mul(u,70)),a=(E?62:36)*k*D;
  const q={hip:h,sh,mid:mix(h,sh,.5),RP,RM:rot3(R,u,roll*.6),RC:rot3(R,u,roll*.3),RH:rot3(R,[0,0,1],0),head:add(sh,[-28.5,-1,0])};
  q.arm=[arm([-84,6,13],[-120,6,16],{curl:.1,hand:{d:[-1,0,.1],n:[0,1,0]}}),arm([-26,36,28],[-34,7,36],{curl:.1,hand:{d:[-.8,0,.6],n:[0,-1,0]}})];
  const H1=add(h,app(RP,[0,0,-11.5]));q.leg=[{kn:[60,9.5,4],an:[116,8,0],foot:[.2,0,1],h:[0,-1,0],fl:[0,-1,0]},{kn:add(H1,[54*Math.cos(a),54*Math.sin(a),2]),an:add(H1,[105.8*Math.cos(a),105.8*Math.sin(a),0]),foot:[-.15*Math.cos(a)+.3,.0+.2*Math.sin(a),1],h:[Math.sin(a),-Math.cos(a),0],fl:[Math.sin(a),-Math.cos(a),0]}];return q}

/* limiti del corpo umano: schiena e anche non vanno oltre, il bacino ruota per compensare */
function umano(q){const L=q.RP[2];const be=()=>Math.atan2(dot(q.RC[1],q.RP[0]),dot(q.RC[1],q.RP[1]))/D,gira=(n,a)=>{q[n]=rot3(q[n],q.RP[2],a)};
  const b=be();if(b<-32){const e=(-32-b)/2;gira('RC',-e);gira('RP',e)}
  let mx=-999,mn=999;for(const i of[0,1]){const d=norm(sub(q.leg[i].kn,add(q.hip,app(q.RP,[0,0,i?-12.5:12.5])))),a=Math.atan2(dot(d,q.RP[0]),-dot(d,q.RP[1]))/D,h=a<-100?a+360:a;mx=Math.max(mx,h);mn=Math.min(mn,h)}
  if(mx>124)gira('RP',Math.min(22,mx-124));else if(mn<-24)gira('RP',-Math.min(14,-24-mn));return q}

/* ---- dalla posa 2D allo scheletro ---- */
const val=(f,...a)=>typeof f==='function'?f(...a):f;
function from2D(j,P,o,k,t,E,key){const s=j.s,n0=s>0?0:1;
  let pel=j.tor-s*2*Math.atan(2*j.cv/70)/D*-1;if(o.tuck){if(o.tuck<1)pel=-180+(j.tor+180)*o.tuck;}
  const q=trunk([0,0],j.tor,pel,s,j.hdir-j.tor);const h=w2(j.hip),dh=sub(h,q.hip);for(const n of['hip','sh','mid','head'])q[n]=add(q[n],dh);
  const L=(x,y,z)=>add(q.sh,app(q.RC,[x,y-70,z])),LP=(x,y,z)=>add(q.hip,app(q.RP,[x,y,z])),HD=(x,y,z)=>add(q.head,app(q.RH,[x,y-98.5,z]));
  if(o.lie){const y=11;q.head=[q.sh[0]-27.6,y,0];const f=norm([.12+.012*Math.max(0,q.hip[1]-q.sh[1]),1,0]),u=[-f[1],f[0],0];q.RH=[f,u,[0,0,1]]}
  const uy=o.up?o.up(k):0;if(uy)for(const n of['hip','sh','mid','head'])q[n]=add(q[n],[0,uy,0]);
  q.arm=[];q.leg=[];const dS=[P.pro||0,P.shr||0];
  for(const near of[1,0]){const i=near?n0:1-n0,z=near?1:-1,sd=i?-1:1,az=!near&&o.az2||o.az||[28,28],A=near?j.A1:j.A2,ze=val(az[0],k,t,E)*z,zw=val(az[1],k,t,E)*z,wt=near?P.wt:(P.wt2??P.wt);
    let a={el:w2(A.el,ze),wr:w2(A.wr,zw),dS,tw:val(near?o.tw:o.tw2??o.tw,k)||0,curl:near?o.curl:o.curl2??o.curl,fk:!wt&&!o.grip,grip:o.grip};
    if(o.grip&&!wt)a.wr=add(a.wr,mul(d3(A.fa),8));
    if(o.bar)a.wr=add(a.wr,[0,o.bar,0]);
    if(o.hug)a={el:L(20,45,sd*27),wr:L(16.5+(i?2.5:0),57,-sd*9),curl:.15,hand:{d:app(q.RC,[-.1,.35,-sd]),n:app(q.RC,[-1,0,0])}};
    if(o.head2)a={el:HD(12,94,sd*44),wr:HD(1,95,sd*13.5),curl:.3,hand:{d:app(q.RH,[-.75,.35,-sd*.55]),n:app(q.RH,[.2,0,-sd])}};
    if(o.hips)a={el:L(-11,34,sd*47),wr:LP(4,15,sd*22),curl:.25,hand:{d:app(q.RP,[.75,-.3,-sd*.55]),n:app(q.RP,[0,-.35,-sd])}};
    if(o.goblet)a={el:L(12,34,sd*27),wr:L(17,57,sd*6),curl:.45,hand:{d:app(q.RC,[.35,.75,-sd*.1]),n:app(q.RC,[.3,.0,-sd])}};
    if(o.straight&&near){const S=[q.sh[0],q.sh[1],22*z];a={el:mix(S,a.wr,.5),wr:a.wr,fk:1,curl:.3};a.du=a.df=norm(sub([a.wr[0],a.wr[1]-6,a.wr[2]],S))}
    if(o.knee2&&!near){const n=w2(j.L2.knee);a={el:a.el,wr:[n[0]-19,n[1]+14,z*27],curl:.45,hand:{d:[1,-.18,0],n:[-.18,-1,0]}}}
    if(o.lap){const f=sm(k*1.25),kn=w2(j.L1.knee),hp=q.hip,t=[hp[0]+(kn[0]-hp[0])*.66,hp[1]+(kn[1]-hp[1])*.66+10.5,z*18];
      a={el:L(-6,36,sd*32),wr:mix(a.wr,t,f),curl:.15,hand:{d:norm([.25+f*.75,-1+f*.88,-z*.12]),n:norm([f*-.12,-f,-z*(1-f)])}}}
    if(o.palmD)a.tw=-80,a.curl=.05;
    if(o.flatH&&o.flatH.includes(near?0:1)){a.fk=0;a.grip=0;a.curl=.02;a.wr[1]=wt?268-wt[1]+(key==='catcow'||key==='birddog'?3.2:3.4):a.wr[1];a.hand={d:s<0?[-1,0,z*.12]:[1,0,z*-.12],n:[0,-1,0]}}
    if(o.wallH===1||(o.wallH===2&&!near)){a.fk=0;a.curl=.02;a.wr[0]=(o.wallH===1?247.5:213)-150-3.2;a.hand={d:[0,1,0],n:[1,0,0]}}
    if(o.wrOn){const kk=w2(j.L1.knee);a={el:a.el,wr:[kk[0]-(o.wrOn>1?21:17),kk[1]+(o.wrOn>1?12:16),z*(o.wrOn>1?13:15)],curl:.55,hand:{d:[1,-.1,-z*.15],n:[0,-1,0]}}}
    a.near=z;q.arm[i]=a;
    if(M[key]){const m=M[key](z,{q,j,k,L,LP,HD,a,A,sd,P});if(m){Object.assign(a,m);if(m.gr||m.pl){a.dS=dS}}}
    if(!a.pl&&!a.gr&&a.curl>=.95&&key!=='scapret')a.r=1.5;
    const lz=!near&&o.lz2||o.lz||[13,14],G=near?j.L1:j.L2,fa=G.fa,sp=(o.splay??.1)*z,ff=norm(add(d3(fa),mul(Zp,sp*(Math.abs(Math.cos(fa*D))+.15))));
    const g={kn:w2(G.knee,z*val(lz[0],k)),an:w2(G.an,z*val(lz[1],k)),foot:ff};
    if(uy){g.kn[1]+=uy;g.an[1]+=uy}
    const fl=near?o.flat:o.only?null:o.flat2??o.flat;if(fl!=null){let d=((fa-fl+540)%360-180)*(key==='catcow'||key==='birddog'?0:1);if(s<0)d=62;g.toe=cl(d,0,62)}
    if(o.rear&&!near)g.toe=cl(((fa-180+540)%360-180)*-1,0,58)*0+44;
    if(s<0&&near&&key==='birddog')g.toe=62*(1-sm(k*2));
    q.leg[i]=g}
  return q}
const NAMES={k1:['K',1],a1:['N',1],t1:['T',1],e1:['E',1],w1:['W',1],k2:['K',0],a2:['N',0],e2:['E',0],w2:['W',0]};
function pt(s,n,n0){if(n==='head')return s.head;if(n==='hip')return s.H[n0];if(n==='sh')return s.S[n0];if(n==='sp')return mad(s.mid,norm(sub(s.mid,mix(s.hip,s.sh,.5))),0);
  if(n==='low')return add(s.hip,app(s.RP,[-15.5,18,0]));if(n==='neck')return mix(s.S[n0],s.head,.45);const N=NAMES[n];if(N)return s[N[0]][N[1]?n0:1-n0];return s[n[0]][+n[1]]}

function pose(key,t,fixed,mode){
  const x=EX[key],o=X[key]||{},E=mode==='e'&&x.err?x.err:null,T=(E&&E.T)||x.T||T0;let k=fixed!=null?fixed:ph(t,T);if(fixed!=null)t=1.7;
  let q,j=null,P=null;const sd=x.s||1,k0=k;
  if(o.pose){q=o.pose(k,t,E);if(q._k!=null)k=q._k}
  else{const A=E&&E.A?{...x.A,...E.A}:x.A,B=E&&E.B?{...x.B,...E.B}:x.B;P=x.P?x.P(k,t,E):lerpP(A,B,k);if(P._k!=null)k=P._k;j=joints(P,sd);q=from2D(j,P,o,k,t,E,key)}
  const s=C3.skeleton(umano(q));return{x,o,E,T,k,k0,j,P,s,t,n0:sd>0?0:1,bel:P&&P.bel!=null?(11-P.bel)*.95:0}}
function acts(m,m2,k){const a=new Float32Array(24);for(const n of m2||[])a[MUS.indexOf(n)]=.26+.22*k;for(const n of m||[])a[MUS.indexOf(n)]=.6+.4*k;return a}

/* inquadratura: contiene il corpo in tutto il movimento e il pezzo di attrezzo vicino */
const FIT=new Map;
function frameOf(key){let f=FIT.get(key);if(f)return f;const pts=[];
  for(const md of EX[key].err?['c','e']:['c'])for(const kk of[0,.5,1]){const p=pose(key,1.7*kk,EX[key].per&&!EX[key].A?null:kk,md),s=p.s;for(const n of'SEWGKNTH')pts.push(...s[n]);pts.push(add(s.head,mul(norm(sub(s.head,s.sh)),14)),add(s.hip,mul(s.RP[0],-14)),add(s.head,[0,12,0]),add(s.head,[0,0,8]),add(s.head,[0,0,-8]))}
  const b=[[1e9,-1e9],[1e9,-1e9],[1e9,-1e9]];for(const p of pts)for(let i=0;i<3;i++){b[i][0]=Math.min(b[i][0],p[i]);b[i][1]=Math.max(b[i][1],p[i])}
  b[1][0]=Math.min(b[1][0],0);const c=b.map(q=>(q[0]+q[1])/2),near=[];
  const o=X[key]||{};if(o.eq){const K=new Kit,p=pose(key,0,0,'c');o.eq(K,p.s,p.j);for(let i=0;i<K.a.length;i+=310){const g=[K.a[i],K.a[i+1],K.a[i+2]];near.push([cl(g[0],b[0][0]-22,b[0][1]+22),cl(g[1],0,b[1][1]+16),cl(g[2],b[2][0]-14,b[2][1]+14)])}}
  const all=pts.concat(near);let y1=0;for(const p of all)y1=Math.max(y1,p[1]);c[1]=(y1-5)/2;f={c,pts:all,hy:(y1+5)/2+7};FIT.set(key,f);return f}
function camera(key,yaw,pitch,asp){const f=frameOf(key),y=yaw*D,r=[Math.cos(y),0,-Math.sin(y)],fw=[Math.sin(y),0,Math.cos(y)];let up=f.hy,a=1e9,b=-1e9;
  for(const p of f.pts){const d=sub(p,f.c),q=1+dot(d,fw)/560,x=dot(d,r)*q;a=Math.min(a,x);b=Math.max(b,x);up=Math.max(up,Math.abs(d[1])*q+6)}
  const hw=(b-a)/2+8,c=mad(f.c,r,(a+b)/2);return{c,yaw,pitch,size:Math.max(62,up*(1+Math.abs(pitch)*.0035),hw/asp)}}
const defCam=key=>(X[key]&&X[key].cam)||[32,8];

/* disegno completo in un canvas 2D */
const TR=new Map;
function draw(ctx,key,w,h,{t=0,fixed=null,mode='c',yaw,pitch,guides=true,dpr=1}={}){
  const p=pose(key,t,fixed,mode),K=new Kit,{o,s,x,E}=p;if(o.eq)o.eq(K,s,p.j);
  const cam=camera(key,yaw,pitch,w/h),one=o.one||(x.one?(p.n0?-1:1):0),pr=C3.render({sk:s,act:acts(x.m,x.m2,p.k),kit:K,bel:p.bel,one},cam,w,h);
  ctx.clearRect(0,0,w,h);ctx.drawImage(C3.canvas,0,0,w,h,0,0,w,h);if(!guides||fixed!=null)return;
  const gd=o.gd||x.gd,col=E?'#ff3b54':'#46ff8a',hi=E?'#ffd6dc':'#d4ffe2',u=h/300*Math.min(1.35,125/cam.size+.2);ctx.lineCap=ctx.lineJoin='round';
  if(gd){const id=key+(E?'e':'c');let tr=TR.get(id);
    if(!tr){const n=gd[0][gd[0].length-1],T=p.T,per=(E&&E.per)||x.per||(o.pose&&key==='twist'?2.6:key==='armcirc'?1.6:0),N=per?28:12;tr=[];
      for(let i=0;i<=N;i++){const g=per?pose(key,i/N*per,null,mode):pose(key,0,i/N,mode);tr.push(pt(g.s,n,g.n0))}TR.set(id,tr)}
    ctx.beginPath();tr.forEach((q,i)=>{const a=pr(q);i?ctx.lineTo(...a):ctx.moveTo(...a)});ctx.setLineDash([2*u,4.5*u]);ctx.lineWidth=1.5*u;ctx.strokeStyle=col;ctx.globalAlpha=.65;ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
    for(const c of gd){const q=c.map(n=>pr(pt(s,n,p.n0)));for(const[lw,cc,al]of[[9,col,.12],[4.6,col,.34],[1.9,hi,.95]]){ctx.beginPath();q.forEach((a,i)=>i?ctx.lineTo(...a):ctx.moveTo(...a));ctx.lineWidth=lw*u;ctx.strokeStyle=cc;ctx.globalAlpha=al;ctx.stroke()}ctx.globalAlpha=1;ctx.fillStyle=col;for(const a of q){ctx.beginPath();ctx.arc(a[0],a[1],2.9*u,0,7);ctx.fill()}}}
  if(E&&E.st){const a=pr(pt(s,E.st===1?(Math.sin(t*2*Math.PI/2.6)>0?'S1':'S0'):E.st,p.n0)),r=(6.5+2.2*Math.sin(t*7))*u;ctx.fillStyle=ctx.strokeStyle='#ff3b54';ctx.globalAlpha=.2;ctx.beginPath();ctx.arc(a[0],a[1],r+6*u,0,7);ctx.fill();ctx.globalAlpha=1;ctx.lineWidth=2*u;ctx.beginPath();ctx.arc(a[0],a[1],r,0,7);ctx.stroke();ctx.fillStyle='#ffd6dc';ctx.beginPath();ctx.arc(a[0],a[1],2.4*u,0,7);ctx.fill()}}
/* corpo in piedi con i muscoli colorati (mappa della settimana) */
function drawBody(ctx,w,h,act,yaw,pitch=4){const q=stand(i=>{const z=i?-1:1;return arm([-4,143,z*36],[2,107,z*44],{fk:1,curl:.3})}),s=C3.skeleton(q);C3.render({sk:s,act,kit:null},{c:[0,109,0],yaw,pitch,size:Math.max(119,60/(w/h))},w,h);ctx.clearRect(0,0,w,h);ctx.drawImage(C3.canvas,0,0,w,h,0,0,w,h)}
return{draw,drawBody,defCam,pose,X,MUS,has:k=>!!EX[k]}};
