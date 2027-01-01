/* LOGO 700 vliegnatuurkunde.
   Assen: x rechts, y omhoog, z achteruit (neus = -z). SI-eenheden, hoeken in radialen.
   Hoofdrotor: bladelementen (12 richtingen x 7 stations) + dynamische inductie, wervelring, grondeffect,
   overtrek en klappende rotorschijf. Aandrijving: XNOVA 4525-530, 12S, 136/14, vrijloop. */
(function(root){
'use strict';
const RHO=1.209,G=9.81,PI=Math.PI,clamp=(x,a,b)=>x<a?a:x>b?b:x;
const P={m:5.53,Ix:.330,Iy:.285,Iz:.053,           // nick, gier, rol
 R:.789,r0:.16,c:.0575,hub:[0,.1926,0],gam:3.3,Irot:.145,K0:45,K1:112,
 Rt:.139,rt0:.05,ct:.030,tail:[.0736,.0247,.922],Gt:5.273,
 Gm:136/14,kv:530,Kt:.018,Rm:.0095,Rb:.014,I0:5.6,Imax:200,cap:5500,
 collMax:12*PI/180,cycMax:13*PI/180,tailMin:-28*PI/180,tailMax:34*PI/180,
 CdA:[.15,.106,.036],fin:.0048};
// profiel: NACA 0012 bij Re ~0.5M, hele hoekbereik
function foil(a,o){
 while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;
 const s=Math.abs(a),as=.275,w=clamp((s-as)/.10,0,1),f=Math.sin(2*a)*1.08,l=5.5*a*(1-1.1*Math.max(0,s-.16));
 o.l=l*(1-w)+f*w;const sn=Math.sin(a);o.d=(.0125+.9*a*a*a*a*6+.12*a*a)*(1-w)+(.06+1.85*sn*sn)*w;o.st=w;return o}
// geinduceerde snelheid / vh bij axiale snelheid x=V/vh (klimmen +)
function ind(x){if(x>=0)return -x/2+Math.sqrt(x*x/4+1);if(x>-2)return 1.0-1.125*x-1.372*x*x-1.718*x*x*x-.655*x*x*x*x;return -x/2-Math.sqrt(x*x/4-1)}
let PL=.06;const GX=[30,230],GZ=[20,600];
const NA=12,NR=7,sA=[],cA=[];for(let i=0;i<NA;i++){sA.push(Math.sin(2*PI*i/NA));cA.push(Math.cos(2*PI*i/NA))}
class Heli{
 constructor(){this.cfg=CFG.normaal;this.groundAt=()=>0;this.wind=[0,0,0];this.reset()}
 reset(pos=[0,.175,-6],yaw=0){
  this.p=[...pos];this.v=[0,0,0];this.w=[0,0,0];this.q=[0,Math.sin(yaw/2),0,Math.cos(yaw/2)];
  this.om=0;this.psi=0;this.bx=0;this.bz=0;this.vi=0;this.vt=0;
  this.cx=0;this.cz=0;this.col=0;this.tp=0;this.iX=0;this.iZ=0;this.iY=0;this.rf=[0,0,0];this.ra=[0,0,0];this.rm=[0,0,0];this.ei=[0,0,0];this.Tf=54;this.bbx=0;this.bbz=0;this.sm={p:0,r:0,y:0,c:null};
  this.gi=0;this.tgt=0;this.mah=0;this.I=0;this.Vb=50;this.T=0;this.Q=0;this.Tt=0;this.stall=0;this.vrs=0;this.grounded=pos[1]<.3;this.crash=null;this.g=1;this.hold=null;
  this.rpm=1900;this.motor=false;this.mode=0;this.rescue=false;this.st={p:0,r:0,y:0,c:-1};this.cr=0;this.tm=0;this.n1=this.n2=0;this.acc=[0,0,0];this.R=mat(this.q)}
 full(){this.om=this.rpm*PI/30;this.tgt=this.om;this.motor=true;this.Q=3}
 step(dt){
  if(this.crash)return;const o=this,R=o.R=mat(o.q);o.tm+=dt;
  const gnd=o.groundAt(o.p[0],o.p[2]),agl=o.p[1]-gnd;
  // wind tov romp, in rompassen
  const wf=clamp(.35+agl/12,0,1),vw=[o.v[0]-o.wind[0]*wf,o.v[1]-o.wind[1]*wf,o.v[2]-o.wind[2]*wf],V=tr(R,vw),w=o.w;
  o.control(dt,R,agl);
  let F=[0,0,0],M=[0,0,0];
  // ---- hoofdrotor
  const hb=P.hub,om=o.om,nb=norm([-o.bz,1,o.bx]);
  const Vh=[V[0]+w[1]*hb[2]-w[2]*hb[1],V[1]+w[2]*hb[0]-w[0]*hb[2],V[2]+w[0]*hb[1]-w[1]*hb[0]];
  const Vn=dot(Vh,nb),Vx=Vh[0]-Vn*nb[0],Vz=Vh[2]-Vn*nb[2],Vp=Math.hypot(Vx,Vz);
  let T=0,Q=0,Hx=0,Hz=0,st=0;const B=2,dr=(P.R*.972-P.r0)/NR,af=Heli._a;
  for(let i=0;i<NA;i++){const s=sA[i],c=cA[i],vt=-Vx*c+Vz*s;
   for(let j=0;j<NR;j++){const r=P.r0+dr*(j+.5),ut=om*r+vt,up=Vn+o.vi*(.55+.67*r/P.R),U2=ut*ut+up*up;if(U2<.01)continue;
    const ph=Math.atan2(up,ut);foil(o.col-ph,af);const k=.5*RHO*U2*P.c*dr,U=Math.sqrt(U2),sp=up/U,cp=ut/U,dT=k*(af.l*cp-af.d*sp),dH=k*(af.l*sp+af.d*cp);
    T+=dT;Q+=dH*r;Hx+=dH*c;Hz-=dH*s;st+=af.st*k}}
  const q=B/NA;T*=q;Q*=q;Hx*=q;Hz*=q;o.stall=clamp(st*q*2/(Math.abs(T)+8),0,1);
  // inductie
  {const A=PI*P.R*P.R,sg=T>=0?1:-1,vh=Math.sqrt(Math.abs(T)/(2*RHO*A))+.02,x=Vn*sg/vh,mu=Vp/vh;let v1=ind(x),v2=v1;
   for(let i=0;i<4;i++)v2=.5*v2+.5/Math.sqrt(mu*mu+(x+v2)*(x+v2)+.02);
   const f=clamp((mu-.5)/1,0,1);let vi=(v1*(1-f)+v2*f)*vh*sg;
   const up=R[4];if(up*sg>.3){const z=Math.max(agl+.19,.45*P.R);vi*=1-clamp(P.R*P.R/(16*z*z)*(up*sg),0,.55)*(1-clamp(mu/2.5,0,1))}
   o.vrs=clamp((-x-.35)/.4,0,1)*clamp((1.75+x)/.4,0,1)*clamp(1-mu/1.1,0,1);
   o.vi+=(vi-o.vi)*Math.min(1,dt/.055)}
  if(o.vrs>.05){const a=Math.exp(-dt/.09);o.n1=o.n1*a+(Math.random()-.5)*(1-a)*9;o.n2=o.n2*a+(Math.random()-.5)*(1-a)*9;T*=1+o.vrs*.16*o.n1}else{o.n1*=.99;o.n2*=.99}
  // schijf klapt: volgt cyclisch, dempt met draaisnelheid, blaast weg bij snelheid
  const tf=clamp(16/(P.gam*Math.max(om,20)),.02,.2),bb=om>20?clamp(Vp/(om*P.R),0,.5)*(2.4*o.col-1.6*(Vn+o.vi)/(om*P.R)):0,ux=Vp>.1?Vx/Vp:0,uz=Vp>.1?Vz/Vp:0;
  const au=clamp(om/90,0,1),tx=(o.cx-tf*w[0]-uz*bb+o.vrs*o.n1*.035)*au,tz=(o.cz-tf*w[2]+ux*bb+o.vrs*o.n2*.035)*au,kf=1-Math.exp(-dt/tf);
  {const px=-w[1]*o.bz*dt,pz=w[1]*o.bx*dt;o.bx+=(tx-o.bx)*kf+px;o.bz+=(tz-o.bz)*kf+pz}o.bbx=-uz*bb*au;o.bbz=ux*bb*au;o.Tf+=(T-o.Tf)*Math.min(1,dt/.02);
  const Kb=P.K0+P.K1*(om/200)*(om/200);
  const Fr=[T*nb[0]+Hx,T*nb[1],T*nb[2]+Hz];add(F,Fr);add(M,cross(hb,Fr));M[0]+=Kb*o.bx;M[2]+=Kb*o.bz;
  // ---- staartrotor (stuwkracht naar links = -x)
  const tl=P.tail,ot=om*P.Gt,vx=V[0]+w[1]*tl[2]-w[2]*tl[1],Vtn=-vx,inpl=Math.hypot(V[2],V[1]);let Tt=0,Qt=0;const d2=(P.Rt-P.rt0)/4;
  for(let j=0;j<4;j++){const r=P.rt0+d2*(j+.5),ut=ot*r+.0001,u=Vtn+o.vt,U2=ut*ut+u*u+inpl*inpl*.5;foil(o.tp-Math.atan2(u,ut),af);const k=.5*RHO*U2*P.ct*d2*2;Tt+=k*af.l;Qt+=k*(af.d+af.l*u/Math.sqrt(U2))*r}
  {const A=PI*P.Rt*P.Rt,sg=Tt>=0?1:-1,vh=Math.sqrt(Math.abs(Tt)/(2*RHO*A))+.05,x=Vtn*sg/vh,mu=inpl/vh;let v=ind(x);for(let i=0;i<3;i++)v=.5*v+.5/Math.sqrt(mu*mu+(x+v)*(x+v)+.05);o.vt+=(v*vh*sg-o.vt)*Math.min(1,dt/.02)}
  const Ft=[-Tt,0,0];F[0]-=Tt*(o.mode===2?.45:1);add(M,cross(tl,Ft));o.Tt=Tt;
  // ---- aandrijving
  const wm=om*P.Gm,Eb=wm/(P.kv*PI/30),soc=clamp(1-o.mah/P.cap,0,1),ocv=12*(3.45+.72*Math.pow(soc,.75)-.35*Math.exp(-soc*22));let I=0;
  const goal=(o.motor&&!o.rescueCut)?o.rpm*PI/30:0;
  if(goal>0){if(o.tgt<om)o.tgt=Math.min(om,goal);o.tgt+=clamp(goal-o.tgt,-60*dt,(o.fast?52:30)*dt);const e=o.tgt-om,Im=clamp((ocv-Eb)/(P.Rm+P.Rb),0,o.stil<1&&e>12?52:P.Imax);
   const ff=Math.max(0,Q+Qt*P.Gt)/(P.Gm*.95)/P.Kt;if(Math.abs(e)<9)o.gi=clamp(o.gi+e*dt*75,-70,80);else o.gi*=1-3*dt;I=clamp(ff*.72+e*11+o.gi+P.I0,0,Im)}
  else{o.gi=0;o.tgt=om}
  o.I+=(I-o.I)*Math.min(1,dt/.012);const Tm=Math.max(0,o.I-P.I0)*P.Kt*P.Gm*.95;o.Vb=ocv-o.I*P.Rb;o.mah+=o.I*dt/3.6;
  o.Q=Q;o.T=T;o.om=Math.max(0,om+(Tm-Q-Qt*P.Gt-.06-(goal?0:.05))/P.Irot*dt);o.psi=(o.psi+o.om*dt)%(2*PI*1000);
  M[1]+=Tm;                                       // reactie van de motor draait de neus naar links
  // ---- romp, vin
  const sp=Math.hypot(V[0],V[1],V[2]),D=P.CdA,dw=clamp(o.vi,-12,12)*.55;
  F[0]-=.5*RHO*sp*V[0]*D[0];F[2]-=.5*RHO*sp*V[2]*D[2];const vy=V[1]+dw;F[1]-=.5*RHO*Math.abs(vy)*vy*D[1]*.6;
  const fs=-.5*RHO*Math.hypot(V[2],vx)*vx*P.fin*2.6;F[0]+=fs;M[1]+=fs*.93;M[1]-=.5*RHO*Math.abs(vx)*vx*.021*.55;
  M[0]-=.10*w[0];M[1]-=.05*w[1];M[2]-=.03*w[2];
  // ---- grond
  o.grounded=false;let hit=0;
  for(const c of SK){const r=rot(R,c),h=o.p[1]+r[1]-o.groundAt(o.p[0]+r[0],o.p[2]+r[2]);if(h<0){o.grounded=true;const wv=cross(w,c),vv=rot(R,[wv[0],wv[1],wv[2]]);const u=[o.v[0]+vv[0],o.v[1]+vv[1],o.v[2]+vv[2]];if(-u[1]>hit)hit=-u[1];
    const N=clamp(-h*3600-u[1]*75,0,900),vt=Math.hypot(u[0],u[2]),fr=.62*N/(vt+.06),f=[-fr*u[0],N,-fr*u[2]],fb=tr(R,f);add(F,fb);add(M,cross(c,fb))}}
  if(o.grounded&&T<.72*P.m*G&&Math.hypot(o.v[0],o.v[2])<.6){const k=Math.exp(-dt*70);o.v[0]*=k;o.v[2]*=k;o.stil=Math.exp(-dt*900)}else o.stil=1;
  if(hit>3.4)o.fail('te harde landing');
  if(!o.crash)for(const c of BD){const r=rot(R,c),h=o.p[1]+r[1]-gnd;if(h<0){o.fail(c[2]>.5?'staart raakte de grond':'romp raakte de grond');break}}
  const nw=rot(R,nb),hw=rot(R,hb),low=o.p[1]+hw[1]-P.R*Math.sqrt(Math.max(0,1-nw[1]*nw[1]))-gnd;if(om>25&&low<0)o.fail('rotor raakte de grond');
  // ---- integreren
  const a=rot(R,F),im=1/P.m;a[0]*=im;a[1]=a[1]*im-G;a[2]*=im;o.g=Math.hypot(a[0],a[1]+G,a[2])/G;o.acc=a;
  const Lx=P.Ix*w[0],Ly=P.Iy*w[1],Lz=P.Iz*w[2],gy=cross(w,[Lx,Ly,Lz]);
  w[0]+=(M[0]-gy[0])/P.Ix*dt;w[1]+=(M[1]-gy[1])/P.Iy*dt;w[2]+=(M[2]-gy[2])/P.Iz*dt;w[1]*=o.stil;for(let i=0;i<3;i++){w[i]=clamp(w[i],-25,25);o.v[i]+=a[i]*dt;o.p[i]+=o.v[i]*dt}
  const Q_=o.q,hx=w[0]*dt/2,hy=w[1]*dt/2,hz=w[2]*dt/2,[x,y,z,s]=Q_;
  Q_[0]=x+s*hx+y*hz-z*hy;Q_[1]=y+s*hy+z*hx-x*hz;Q_[2]=z+s*hz+x*hy-y*hx;Q_[3]=s-x*hx-y*hy-z*hz;const l=1/Math.hypot(...Q_);for(let i=0;i<4;i++)Q_[i]*=l;
  if(!isFinite(o.p[1]+w[0]+o.om))o.fail('rekenfout')
 }
 // sticks tussen de beelden door vloeiend maken
 glad(dt){const a=this.sm,b=this.st,k=1-Math.exp(-dt/.011);if(a.c===null)Object.assign(a,b);for(const n of['p','r','y','c'])a[n]+=(b[n]-a[n])*k;return a}
 fail(r){if(!this.crash)this.crash={why:r,v:[...this.v]}}
 // VBar: sticks -> bladhoeken. mode 0 = rustig (snelheid sturen), 1 = sport (zelf waterpas), 2 = 3D
 control(dt,R,agl){
  const o=this,c_=o.cfg,w=o.w,s=o.glad(dt),ex=(x,e)=>x*(1-e+e*x*x);let wx,wz,wy,col;
  const hv=clamp(o.hov||.062,.03,.12);o.rescueCut=false;
  if(o.rescue){const e=level([0,1,0],R,7,7.0);wx=e[0];wz=e[1];wy=-ex(s.y,.3)*3;const u=R[4];col=u>.35?clamp(hv+.05+(3-o.v[1])*.03,.02,.2):u<-.35?-clamp(hv+.03,0,.2):.0}
  else if(o.mode===0){const yw=Math.atan2(R[2],R[8]),sy=Math.sin(yw),cy=Math.cos(yw);
   const wr=ex(s.r,.35)*7,wf=ex(s.p,.35)*9,tx=wr*cy-wf*sy,tz=-wr*sy-wf*cy;
   let hx=s.r,ax=(tx-o.v[0])*.85,az=(tz-o.v[2])*.85;
   if(Math.abs(s.r)<.04&&Math.abs(s.p)<.04&&agl>.25){if(!o.hold&&Math.hypot(o.v[0],o.v[2])<1.2)o.hold=[o.p[0],o.p[2]];if(o.hold){ax+=clamp(o.hold[0]-o.p[0],-2,2)*.9+(o.ix=clamp((o.ix||0)+(o.hold[0]-o.p[0])*dt*.4,-2,2));az+=clamp(o.hold[1]-o.p[2],-2,2)*.9+(o.iz2=clamp((o.iz2||0)+(o.hold[1]-o.p[2])*dt*.4,-2,2))}}else{o.hold=null;o.ix=o.iz2=0}
   const am=Math.hypot(ax,az),lim=4.6;if(am>lim){ax*=lim/am;az*=lim/am}if(o.grounded){ax*=.1;az*=.1}
   const e=level(norm([ax,G,az]),R,5.5,3.2);wx=e[0];wz=e[1];wy=-ex(s.y,.3)*2.6;
   const vz=s.c>0?ex(s.c,.3)*4:ex(s.c,.3)*Math.min(3,.45+Math.max(0,agl-.2)*1.1);o.cr+=(vz-o.cr)*Math.min(1,dt/.12);
   if(o.grounded&&s.c<.12){col=-.02-.03*Math.max(0,-s.c);o.iC=0}else{o.iC=clamp((o.iC||0)+(o.cr-o.v[1])*dt*.03,-.06,.06);col=clamp((hv+(o.cr-o.v[1])*.035+o.iC)/Math.max(.6,R[4]),-.08,.2)}}
  else if(o.mode===1){const yw=Math.atan2(R[2],R[8]),a=ex(s.r,.3)*.85,b=ex(s.p,.3)*.85,sy=Math.sin(yw),cy=Math.cos(yw),f=Math.sin(b),r=Math.sin(a);
   const e=level(norm([r*cy-f*sy,Math.sqrt(Math.max(.1,1-f*f-r*r)),-r*sy-f*cy]),R,7,5);wx=e[0];wz=e[1];wy=-ex(s.y,.35)*4.4;col=s.c>=0?hv*.9+s.c*(P.collMax-hv*.9):hv*.9+s.c*(hv*.9+.075)}
  else{wx=-ex(s.p,c_.ex)*c_.rn;wz=-ex(s.r,c_.ex)*c_.rr;wy=-ex(s.y,c_.ex)*c_.ry;col=s.c*(.86+.14*s.c*s.c)*P.collMax}
  if(o.grounded&&o.mode>0&&!o.rescue){wx*=.25;wz*=.25}
  // ---- VBar: gewenste draaisnelheid -> vloeiend versnellen -> vooruitsturing + correctie in een vast gyrostelsel
  const lk=o.grounded||o.om<70,tf=clamp(16/(P.gam*Math.max(o.om,40)),.02,.1),Kh=Math.max(70,P.K0+P.K1*(o.om/200)*(o.om/200)+o.Tf*P.hub[1]),rf=o.rf,ra=o.ra,rm=o.rm,ei=o.ei;
  const ref=(i,t,tr_,am,tj,td)=>{const a=clamp((t-rf[i])/tr_,-am,am);ra[i]+=(a-ra[i])*Math.min(1,dt/tj);rf[i]+=ra[i]*dt;rm[i]+=(rf[i]-rm[i])*Math.min(1,dt/td)};
  if(o.mode===2&&!o.rescue){const a=clamp(w[1]*PL,-.9,.9),c=Math.cos(a),q=Math.sin(a),x=wx;wx=c*x-q*wz;wz=c*wz+q*x}   // piro-optimalisatie
  ref(0,wx,c_.tn,c_.an,.012,.026);ref(2,wz,c_.tr,c_.ar,.010,.020);ref(1,wy,.026,c_.ay,.010,.018);
  const e0=rm[0]-w[0],e1=rm[1]-w[1],e2=rm[2]-w[2];
  if(lk){for(let i=0;i<3;i+=2)ei[i]*=1-5*dt;if(o.om>70)ei[1]=clamp(ei[1]+e1*dt,-.5,.5);else ei[1]*=1-2*dt}
  else{const x=ei[0],z=ei[2];ei[0]=clamp(x+(e0-w[1]*z)*dt,-.35,.35);ei[2]=clamp(z+(e2+w[1]*x)*dt,-.35,.35);ei[1]=clamp(ei[1]+e1*dt,-.6,.6)}
  let ux=tf*rf[0]+P.Ix*ra[0]/Kh+(P.Ix/Kh)*(GX[0]*e0+GX[1]*ei[0])-.75*o.bbx,uz=tf*rf[2]+P.Iz*ra[2]/Kh+(P.Iz/Kh)*(GZ[0]*e2+GZ[1]*ei[2])-.75*o.bbz;
  {const a=w[1]*(tf+.012),c=Math.cos(a),q=Math.sin(a),x=ux;ux=c*x+q*uz;uz=c*uz-q*x}          // pirouettecompensatie: loopt voor op de traagheid van de schijf
  const cm=Math.hypot(ux,uz);if(cm>P.cycMax){ux*=P.cycMax/cm;uz*=P.cycMax/cm}
  if(lk&&o.om<70)ux=uz=0;
  const sv=(a,b,t,m)=>a+clamp((b-a)*Math.min(1,dt/t),-m*dt,m*dt);
  o.cx=sv(o.cx,ux,.009,5.5);o.cz=sv(o.cz,uz,.009,5.5);o.col=sv(o.col,clamp(col,-P.collMax,P.collMax),.011,5.2);
  // staart: benodigde stuwkracht uit motorkoppel en gewenste versnelling, dan naar bladhoek
  const ot=Math.max(o.om,80)*P.Gt,kT=.5*RHO*P.ct*2*4.6*(Math.pow(P.Rt,3)-Math.pow(P.rt0,3))/3*ot*ot,Tm=Math.max(0,o.I-P.I0)*P.Kt*P.Gm*.95;
  const My=Tm-P.Iy*(ra[1]+26*e1+190*ei[1]),Fn=clamp(My/P.tail[2],-95,125),vi=Math.sign(Fn)*Math.sqrt(Math.abs(Fn)/(2*RHO*PI*P.Rt*P.Rt)),vx=-(tr(R,o.v)[0]+w[1]*P.tail[2]);
  o.tp=sv(o.tp,clamp(Fn/kT+(vi+.85*vx)/(ot*.105),P.tailMin,P.tailMax),.008,14);
  if(!o.grounded&&o.mode===0||o.hov===undefined){if(Math.abs(o.v[1])<.4&&R[4]>.97&&!o.grounded&&Math.abs(o.acc[1])<1)o.hov=(o.hov||.062)+((o.col)-(o.hov||.062))*dt*.5}
 }}
Heli._a={l:0,d:0,st:0};
const CFG={soepel:{rn:5.6,rr:6.0,ry:7.2,ex:.42,an:55,ar:120,ay:95,tn:.046,tr:.044},normaal:{rn:7.2,rr:7.6,ry:9.2,ex:.36,an:85,ar:170,ay:150,tn:.028,tr:.034},hard:{rn:8.1,rr:8.9,ry:10.8,ex:.30,an:95,ar:200,ay:190,tn:.026,tr:.032}};
const SK=[[-.096,-.172,-.17],[.096,-.172,-.17],[-.096,-.172,.10],[.096,-.172,.10],[-.096,-.172,-.03],[.096,-.172,-.03]],BD=[[0,-.10,-.345],[0,.10,-.15],[0,-.08,.96],[0,.08,.9],[0,.2,0]];
function level(u,R,k,mx){const b=tr(R,u);let x=b[2],z=-b[0];const s=Math.hypot(x,z);if(b[1]<0){if(s<.02){z=.3;x=0}const f=1/Math.max(.02,Math.hypot(x,z));x*=f;z*=f}else if(s>1e-6){const a=Math.atan2(s,b[1])/s;x*=a;z*=a}x*=k;z*=k;return[clamp(x,-mx,mx),clamp(z,-mx,mx)]}
function mat(q){const[x,y,z,w]=q;return[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]}
function rot(R,v){return[R[0]*v[0]+R[1]*v[1]+R[2]*v[2],R[3]*v[0]+R[4]*v[1]+R[5]*v[2],R[6]*v[0]+R[7]*v[1]+R[8]*v[2]]}
function tr(R,v){return[R[0]*v[0]+R[3]*v[1]+R[6]*v[2],R[1]*v[0]+R[4]*v[1]+R[7]*v[2],R[2]*v[0]+R[5]*v[1]+R[8]*v[2]]}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function add(a,b){a[0]+=b[0];a[1]+=b[1];a[2]+=b[2]}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function norm(a){const l=1/Math.hypot(a[0],a[1],a[2]);return[a[0]*l,a[1]*l,a[2]*l]}
root.PHYS={set PL(x){PL=x},CFG,GX,GZ,Heli,P,mat,rot,tr};
})(typeof window!=='undefined'?window:globalThis);
