import * as T from 'three';
const {Heli,P,rot,CFG}=window.PHYS,$=i=>document.getElementById(i),clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},rr=(a,b)=>a+(b-a)*rnd();
// ---------- opslag
const ST={oef:'vrij',niv:0,stick:'2',licht:'dag',wind:2,toer:'1900',zend:'aetr',stijl:'normaal',gas3:'blijft',om:'c',best:{}};
try{Object.assign(ST,JSON.parse(localStorage.getItem('logo700sim')||'{}'))}catch(e){}
const bewaar=()=>{try{localStorage.setItem('logo700sim',JSON.stringify(ST))}catch(e){}};
// ---------- renderer
const cv=$('c'),R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=.8;
let pr=Math.min(devicePixelRatio||1,2);
const S=new T.Scene(),cam=new T.PerspectiveCamera(40,1,.05,4000),oog=V(0,1.72,8.8);
let pauze=true,dwars=false,gedraaid=false;const VW=()=>gedraaid?innerHeight:innerWidth,VH=()=>gedraaid?innerWidth:innerHeight;
const maat=()=>{gedraaid=dwars&&!pauze&&innerHeight>innerWidth;$('w').classList.toggle('draai',gedraaid);R.setPixelRatio(pr);R.setSize(VW(),VH(),false);cam.aspect=VW()/VH();cam.updateProjectionMatrix()};addEventListener('resize',maat);
// ---------- laden
let klaar=0,tot=1;const tel=p=>{tot++;return p.then(x=>{klaar++;$('go').textContent='Laden… '+Math.round(klaar/tot*100)+'%';return x})};
const tex=(u,srgb,rep)=>tel(new T.TextureLoader().loadAsync(u)).then(t=>{t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t});
const fout=e=>{$('uitleg').textContent='De sim kon niet starten: '+(e&&e.message||e)+'. Herlaad de pagina.';console.error(e)};
addEventListener('unhandledrejection',e=>fout(e.reason));
const [tA,tDag,tAv,tBoom,tGras,tPol]=await Promise.all([tex('logo700.webp',1),tex('sky_dag.webp'),tex('sky_avond.webp'),tex('bomen.webp',1),tex('gras.webp',1,1),tex('pol.webp',1)]);
// ---------- lucht
const LICHT={dag:{t:tDag,d:V(-.5668,.6947,.4429),c:0xfff0d8,i:3.6,h:[0xc8dcf5,0x7a8350,1.5],boom:[1,1,1],ex:.80,gr:[1,1,1]},avond:{t:tAv,d:V(-.9494,.1564,-.2722).normalize(),c:0xffb066,i:3.6,h:[0xb9c4e0,0x8a7448,1.7],boom:[1.25,.93,.58],ex:.92,gr:[2.35,2.15,1.45]}};
for(const k in LICHT){const t=LICHT[k].t;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.wrapS=T.RepeatWrapping;
 const c=document.createElement('canvas');c.width=64;c.height=64;const x=c.getContext('2d');x.drawImage(t.image,0,0,64,64);const p=x.getImageData(0,61,64,2).data;let s=[0,0,0];for(let i=0;i<p.length;i+=4)for(let j=0;j<3;j++)s[j]+=(p[i+j]/255)**2*4;LICHT[k].fog=new T.Color(...s.map(q=>q/(p.length/4)))}
const lMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{t:{value:tDag},f:{value:new T.Color()},env:{value:0}},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
 fragmentShader:`uniform sampler2D t;uniform vec3 f;uniform float env;varying vec3 d;void main(){vec3 n=normalize(d);float e=asin(clamp(n.y,-1.,1.))/1.5707963;vec2 u=vec2(atan(n.x,-n.z)/6.2831853+.5,clamp(e,.002,.999));vec3 c=texture2D(t,u).rgb;c=c*c*4.;if(env>.5)c=mix(vec3(.10,.13,.05)*(f.r+f.g)*.8,c,smoothstep(-.03,.01,e));else c=mix(f,c,smoothstep(.0,.025,e));gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
const lucht=new T.Mesh(new T.SphereGeometry(10,48,32),lMat);lucht.frustumCulled=false;lucht.renderOrder=-1;S.add(lucht);
const zon=new T.DirectionalLight(0xffffff,3),hemi=new T.HemisphereLight(0xffffff,0x556633,1);S.add(zon,zon.target,hemi);zon.castShadow=true;zon.shadow.mapSize.set(1024,1024);zon.shadow.radius=2.2;zon.shadow.bias=-.0006;zon.shadow.normalBias=.004;
{const c=zon.shadow.camera;c.left=c.bottom=-1.15;c.right=c.top=1.15;c.near=.5;c.far=90}
S.fog=new T.FogExp2(0xffffff,.00125);const pm=new T.PMREMGenerator(R);let L;
const uT={value:0},uWind={value:new T.Vector3()},uSpoel={value:new T.Vector4(0,0,0,0)},uBoom={value:new T.Color()},uZon={value:V()},uGr={value:V(1,1,1)};
function licht(k){L=LICHT[k];lMat.uniforms.t.value=L.t;lMat.uniforms.f.value.copy(L.fog);S.fog.color.copy(L.fog);zon.color.set(L.c);zon.intensity=L.i;hemi.color.set(L.h[0]);hemi.groundColor.set(L.h[1]);hemi.intensity=L.h[2];uBoom.value.setRGB(...L.boom);uZon.value.copy(L.d);uGr.value.set(...L.gr);R.toneMappingExposure=L.ex;
 const s=new T.Scene(),m=lMat.clone();m.uniforms.t.value=L.t;m.uniforms.f.value.copy(L.fog);m.uniforms.env.value=1;m.toneMapped=false;s.add(new T.Mesh(lucht.geometry,m));const tm=R.toneMapping;R.toneMapping=T.NoToneMapping;S.environment=pm.fromScene(s,.012,.1,50).texture;R.toneMapping=tm;S.environmentIntensity=.95}
// ---------- grond
const gMat=new T.MeshLambertMaterial({map:tGras});gMat.onBeforeCompile=s=>{s.uniforms.uGr=uGr;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
 varying vec3 wp;uniform vec3 uGr;
 float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
 .replace('#include <map_fragment>',`vec2 p=wp.xz;float ds=distance(cameraPosition,wp);
 vec3 a=texture2D(map,p/2.2).rgb,b=texture2D(map,mat2(.8,.6,-.6,.8)*p/9.7).rgb,g=mix(a,b,smoothstep(5.,38.,ds)*.75);
 float n=vn(p*.055)*.55+vn(p*.21)*.3+vn(p*.9)*.15;g*=.72+.6*n;g=mix(vec3(dot(g,vec3(.35,.5,.15))),g,.86)*vec3(1.62,1.42,1.5);g=mix(g,g*vec3(1.22,1.07,.72),smoothstep(.45,.8,vn(p*.03+7.)));
 vec2 q=p-vec2(0.,-16.);float e=vn(p*1.7)*.5;                                  // gemaaide baan
 float baan=smoothstep(.4,-.4,abs(q.x)-46.+e)*smoothstep(.4,-.4,abs(q.y)-9.+e);
 float veld=smoothstep(.8,-.8,abs(p.x)-58.+e*2.)*smoothstep(.8,-.8,abs(p.y+14.)-29.+e*2.);
 float st=smoothstep(-.08,.08,sin(p.y*3.14159/1.5)),st2=smoothstep(-.06,.06,sin(p.x*3.14159/2.4));
 vec3 m=g*mix(vec3(1.02,1.10,.92),vec3(1.30,1.36,1.12),st),m2=g*mix(vec3(.98,1.02,.90),vec3(1.14,1.18,1.0),st2);
 g=mix(g*vec3(.98,.95,.82),m2,veld);g=mix(g,m,baan);
 float pad=smoothstep(.25,-.25,abs(p.y-15.5+sin(p.x*.05)*1.2)-1.25+e*.5);vec3 z=vec3(.42,.36,.27)*(.7+.5*vn(p*6.)+.25*vn(p*19.));g=mix(g,z,pad*.9);
 vec2 c=floor(vec2(p.x/95.+.3,p.y/130.));float far=smoothstep(95.,112.,max(abs(p.x)*.82,abs(p.y+25.)));float k=h2(c+3.);   // akkers verderop
 vec3 ak=k<.3?vec3(.42,.34,.10):k<.5?vec3(.16,.24,.05):k<.7?vec3(.10,.19,.04):vec3(.24,.27,.07);ak*=.8+.35*vn(p*.12)+.12*sin(p.x*1.6)*smoothstep(260.,90.,ds);g=mix(g,ak,far*.85);
 diffuseColor.rgb*=g*uGr;`)};
const grond=new T.Mesh(new T.PlaneGeometry(3600,3600),gMat);grond.rotation.x=-Math.PI/2;grond.receiveShadow=true;S.add(grond);
const cvTex=(w,h,f,srgb=1)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const lam=(o)=>new T.MeshLambertMaterial(o),doos=(w,h,d,m,x,y,z,p=S)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
// ---------- graspollen
{const g=new T.BufferGeometry(),q=[],uv=[],ix=[];for(let k=0;k<2;k++){const a=k*Math.PI/2+.3,c=Math.cos(a)*.5,s=Math.sin(a)*.5,b=q.length/3;q.push(-c,0,-s,c,0,s,c,1,s,-c,1,-s);uv.push(0,0,1,0,1,1,0,1);ix.push(b,b+1,b+2,b,b+2,b+3)}g.setAttribute('position',new T.Float32BufferAttribute(q,3));g.setAttribute('normal',new T.Float32BufferAttribute(q.map((_,i)=>i%3==1?1:0),3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
 const m=lam({map:tPol,alphaTest:.42,side:T.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.uT=uT;s.uniforms.uW=uWind;s.uniforms.uS=uSpoel;s.uniforms.uGr=uGr;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;uniform vec3 uW;uniform vec4 uS;').replace('#include <project_vertex>',`vec4 wq=instanceMatrix*vec4(transformed,1.);float hh=transformed.y*length(instanceMatrix[1].xyz);float fw=length(uW.xz);wq.xz+=uW.xz*hh*.05*(1.+.8*sin(uT*3.1+wq.x*.7+wq.z*.5))+vec2(sin(uT*2.+wq.x*3.),cos(uT*1.7+wq.z*2.))*hh*.03;
 vec2 dr=wq.xz-uS.xy;float dd=length(dr);wq.xz+=dr/max(dd,.2)*hh*uS.w*exp(-dd/uS.z)*(.8+.5*sin(uT*31.+wq.x*9.+wq.z*7.));vec4 mvPosition=modelViewMatrix*wq;gl_Position=projectionMatrix*mvPosition;`);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <common>','#include <common>\nuniform vec3 uGr;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=uGr*1.5;')};
 const N=9000,I=new T.InstancedMesh(g,m,N),M=new T.Matrix4(),Q=new T.Quaternion(),C=new T.Color();let n=0;
 while(n<N){let x,z,h;if(n<3000){x=rr(-58,58);z=rr(-43,15);h=rr(.045,.10);if(Math.abs(x)<46.5&&Math.abs(z+16)<9.5)continue;if(Math.hypot(x,z-8.8)<1.8||Math.hypot(x,z)<1.75)continue}else{const a=rr(0,6.283),d=Math.pow(rnd(),.6)*130;x=Math.cos(a)*d;z=Math.sin(a)*d-8;if(Math.abs(x)<58&&Math.abs(z+14)<29)continue;if(Math.abs(z-15.5+Math.sin(x*.05)*1.2)<1.5)continue;h=rr(.16,.52)}
  Q.setFromAxisAngle(V(0,1,0),rr(0,6.28));M.compose(V(x,-.01,z),Q,V(h*rr(1.5,2.8),h,h*rr(1.5,2.8)));I.setMatrixAt(n,M);const b=rr(.75,1.2);C.setRGB(b*rr(.95,1.2),b,b*rr(.7,1));I.setColorAt(n,C);n++}
 I.receiveShadow=false;I.frustumCulled=false;S.add(I)}
// ---------- bomen (gerenderde kaarten die naar de camera draaien)
const BM=[["eik",12.34,10.18,.00391,.00595,.37842,.47619],["eik",11.68,10.06,.38623,.00595,.36279,.47619],["es",10.21,13.19,.75293,.00595,.2417,.47619],["populier",3.72,19.02,.00391,.4881,.06104,.47619],["berk",9.37,11.22,.06885,.4881,.26074,.47619],["struik",4.99,2.3,.3335,.4881,.33936,.2381],["struik",4.13,2.28,.67676,.4881,.2832,.2381]];
const bomen=[];const boom=(k,x,z,s=1,b=1)=>bomen.push([k,x,z,s,b,rnd()<.5?-1:1]);
for(let x=-230;x<230;x+=rr(4.5,8))boom([0,1,2,4,1,0][rnd()*6|0],x,-118-rr(0,10)+Math.abs(x)*.10,rr(.8,1.35),rr(.82,1.08));
for(let x=-240;x<240;x+=rr(5,9))boom([0,1,2][rnd()*3|0],x,-136-rr(0,10)+Math.abs(x)*.08,rr(1,1.5),rr(.7,.9));
for(let x=-230;x<230;x+=rr(2.6,4.5))boom(5+(rnd()*2|0),x,-113-rr(0,5)+Math.abs(x)*.10,rr(.9,1.8),rr(.75,1.05));
for(let z=-96;z<60;z+=7.5)boom(3,104+rr(-.8,.8),z,rr(.85,1.12),rr(.9,1.1));                         // populierenrij
for(let z=-90;z<75;z+=rr(7,13)){boom([0,1,4][rnd()*3|0],-106-rr(0,16),z,rr(.75,1.25),rr(.85,1.1));if(rnd()<.7)boom(5,-100-rr(0,8),z+3,rr(1,1.7),.95)}
for(let i=0;i<46;i++){const x=rr(-130,130);boom([0,1,2,4][rnd()*4|0],x,rr(62,95),rr(.8,1.3),rr(.85,1.1));boom(5,x+4,rr(56,70),rr(1,1.8),.95)}
boom(4,-31,22,.8);boom(4,-37,26,.95);boom(1,34,27,.9);boom(6,-26,20,.9);boom(5,27,23,.9);
for(let i=0;i<520;i++){const a=rr(0,6.283),d=rr(420,950);boom([0,1,2,3,0,1][rnd()*6|0],Math.cos(a)*d,Math.sin(a)*d,rr(.9,1.6),rr(.7,1))}
{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
 bomen.sort((a,b)=>Math.hypot(a[1],a[2])-Math.hypot(b[1],b[2]));const a=[],b=[],c=[];for(const[k,x,z,s,h,f]of bomen){const q=BM[k];a.push(x,z,q[1]*s*f,q[2]*s);b.push(q[3],1-q[4]-q[6],q[5],q[6]);c.push(h)}
 g.setAttribute('a',new T.InstancedBufferAttribute(new Float32Array(a),4));g.setAttribute('b',new T.InstancedBufferAttribute(new Float32Array(b),4));g.setAttribute('c',new T.InstancedBufferAttribute(new Float32Array(c),1));g.instanceCount=bomen.length;tBoom.generateMipmaps=true;tBoom.anisotropy=4;
 const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{t:{value:tBoom},uB:uBoom,uT,uW:uWind,fc:{value:S.fog.color},fd:{value:S.fog.density}},vertexShader:`attribute vec4 a,b;attribute float c;varying vec2 u;varying float l,d;uniform float uT;uniform vec3 uW;void main(){vec3 o=vec3(a.x,0.,a.y);vec2 q=normalize(cameraPosition.xz-o.xz);vec3 r=vec3(q.y,0.,-q.x);float y=position.y;vec3 p=o+r*position.x*a.z+vec3(0.,y*a.w-.15,0.);p.xz+=uW.xz*y*y*.035*(1.+.6*sin(uT*1.3+a.x));p.x+=sin(uT*1.9+a.x*2.+y*3.)*y*.05;u=b.xy+uv*b.zw;l=c*(.62+.5*y);vec4 v=viewMatrix*vec4(p,1.);d=-v.z;gl_Position=projectionMatrix*v;}`,
 fragmentShader:`uniform sampler2D t;uniform vec3 uB,fc;uniform float fd;varying vec2 u;varying float l,d;void main(){vec4 c=texture2D(t,u);if(c.a<.45)discard;vec3 k=c.rgb*uB*l*vec3(1.95,1.9,1.35);float f=1.-exp(-fd*fd*d*d*1.6);gl_FragColor=vec4(mix(k,fc*.92,f),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const o=new T.Mesh(g,m);o.frustumCulled=false;S.add(o);
 // schaduwvlek onder nabije bomen
 const sg=new T.PlaneGeometry(1,1);sg.rotateX(-Math.PI/2);const sm=new T.MeshBasicMaterial({map:cvTex(64,64,(x)=>{const k=x.createRadialGradient(32,32,4,32,32,32);k.addColorStop(0,'rgba(8,14,4,.62)');k.addColorStop(.6,'rgba(8,14,4,.4)');k.addColorStop(1,'rgba(8,14,4,0)');x.fillStyle=k;x.fillRect(0,0,64,64)}),transparent:true,depthWrite:false});
 const nb=bomen.filter(b=>Math.hypot(b[1],b[2])<260),I=new T.InstancedMesh(sg,sm,nb.length),M=new T.Matrix4();nb.forEach((b,i)=>{const w=BM[b[0]][1]*b[3];M.makeScale(w*1.35,1,w*1.1);M.setPosition(b[1]+w*.2,.02+i*.00004,b[2]-w*.15);I.setMatrixAt(i,M)});I.frustumCulled=false;S.add(I)}
// ---------- clubhuis, hek, windzak, molen, kerk
const hout=cvTex(512,256,(x,w,h)=>{x.fillStyle='#4b3a2a';x.fillRect(0,0,w,h);for(let i=0;i<16;i++){const c=70+rnd()*30;x.fillStyle=`rgb(${c+28},${c+6},${c-18})`;x.fillRect(0,i*16,w,15);for(let k=0;k<26;k++){x.fillStyle=`rgba(30,18,8,${rnd()*.22})`;x.fillRect(rnd()*w,i*16+rnd()*14,60+rnd()*160,1)}}});hout.wrapS=hout.wrapT=T.RepeatWrapping;
const obst=[];
{const g=new T.Group();g.position.set(-25,0,9);g.rotation.y=.55;S.add(g);const w=lam({map:hout}),wit=lam({color:0xe9e6da}),dak=lam({color:0x4a2b22}),glas=new T.MeshStandardMaterial({color:0x1b2a38,roughness:.08,metalness:.2});
 doos(9,2.6,4.6,w,0,1.3,0,g);for(const s of[-1,1]){const d=doos(9.8,.12,3.2,dak,0,3.12,s*1.32,g);d.rotation.x=s*.44}const tr=new T.Shape([new T.Vector2(-2.3,0),new T.Vector2(2.3,0),new T.Vector2(0,1.1)]);for(const s of[-1,1]){const m=new T.Mesh(new T.ShapeGeometry(tr),lam({map:hout,side:T.DoubleSide}));m.rotation.y=Math.PI/2;m.position.set(s*4.5,2.6,0);g.add(m)}
 for(const x of[-2.9,2.9]){doos(1.7,1.15,.08,wit,x,1.55,2.32,g);doos(1.5,.95,.1,glas,x,1.55,2.33,g)}doos(1.15,2.1,.08,wit,0,1.05,2.32,g);doos(.98,1.98,.1,lam({color:0x1c3f6e}),0,1,2.33,g);
 const bd=new T.Mesh(new T.PlaneGeometry(4.6,.62),new T.MeshLambertMaterial({map:cvTex(1024,138,(x)=>{x.fillStyle='#f6e11f';x.fillRect(0,0,1024,138);x.fillStyle='#1c2280';x.font='800 92px "Saira Semi Condensed",sans-serif';x.textAlign='center';x.fillText('HELICLUB DE MERWEDE',512,102)})}));bd.position.set(0,2.42,2.36);g.add(bd);
 doos(10,.14,2.6,lam({map:hout}),0,.07,3.5,g);doos(1.8,.07,.8,w,-2.4,.76,4,g);for(const s of[-1,1]){doos(1.8,.06,.28,w,-2.4,.46,4+s*.62,g);doos(.08,.74,1.3,w,-2.4+s*.7,.38,4,g)}obst.push([-25,9,5.6,3.9])}
{const pm_=lam({color:0xf2f2ee}),n=9;for(let i=0;i<n;i++){const x=-16+i*4;if(Math.abs(x)<3)continue;doos(.08,1.05,.08,pm_,x,.52,7.4)}
 const net=new T.MeshLambertMaterial({color:0xff6a1c,transparent:true,opacity:.85,side:T.DoubleSide,alphaMap:cvTex(64,64,(x)=>{x.fillStyle='#000';x.fillRect(0,0,64,64);x.strokeStyle='#fff';x.lineWidth=7;x.strokeRect(4,4,56,56)},0)});net.alphaMap.wrapS=net.alphaMap.wrapT=T.RepeatWrapping;net.alphaMap.repeat.set(120/2,8);for(const s of[-1,1]){const m=new T.Mesh(new T.PlaneGeometry(12,.8),net);m.position.set(s*10,.62,7.4);S.add(m)}
 // startmat met H, kegels
 const mat=new T.Mesh(new T.CircleGeometry(1.5,64),lam({map:cvTex(512,512,(x)=>{x.fillStyle='#2d2f33';x.fillRect(0,0,512,512);for(let i=0;i<5000;i++){x.fillStyle=`rgba(255,255,255,${rnd()*.05})`;x.fillRect(rnd()*512,rnd()*512,3,2)}x.strokeStyle='#f2f2ea';x.lineWidth=16;x.beginPath();x.arc(256,256,212,0,7);x.stroke();x.fillStyle='#f2f2ea';x.fillRect(158,140,42,232);x.fillRect(312,140,42,232);x.fillRect(190,236,130,40)})}));mat.rotation.x=-Math.PI/2;mat.position.set(0,.022,0);mat.receiveShadow=true;S.add(mat);
 const kg=new T.ConeGeometry(.13,.42,20),km=lam({color:0xff5a14}),kw=lam({color:0xffffff});for(const x of[-45,-30,-15,15,30,45])for(const z of[-7.3,-24.7]){const k=new T.Group(),a=new T.Mesh(kg,km),r=new T.Mesh(new T.CylinderGeometry(.062,.085,.08,20),kw);a.position.y=.23;r.position.y=.22;k.add(a,r);a.castShadow=true;k.position.set(x,0,z);S.add(k);doos(.3,.03,.3,km,x,.02,z)}}
const zak=new T.Group(),zakS=[];{const pl=lam({color:0xe8e8e4});const p=new T.Mesh(new T.CylinderGeometry(.04,.06,5,12),pl);p.position.set(17,2.5,-5);S.add(p);zak.position.set(17,4.9,-5);S.add(zak);let pr_=zak;for(let i=0;i<6;i++){const a=.27-i*.028,b=.27-(i+1)*.028,g=new T.CylinderGeometry(a,b,.36,20,1,true);g.rotateZ(Math.PI/2);g.translate(.18,0,0);const m=new T.Mesh(g,lam({color:i%2?0xffffff:0xf4491c,side:T.DoubleSide})),j=new T.Group();j.position.x=i?.355:.05;j.add(m);pr_.add(j);zakS.push(j);pr_=j}obst.push([17,-5,.35,5])}
const wiek=new T.Group();{const g=new T.Group();g.position.set(150,0,-330);g.rotation.y=-.45;S.add(g);const st=lam({color:0x8b4a36}),rt=lam({color:0x5c4a35}),wt=lam({color:0xf0ede2});const c=(a,b,h,y,m)=>{const o=new T.Mesh(new T.CylinderGeometry(a,b,h,8),m);o.position.y=y;g.add(o)};c(5,6.4,9,4.5,st);c(8.2,8.2,.4,9.2,wt);c(3.1,4.7,10.5,14.5,rt);const k=new T.Mesh(new T.SphereGeometry(3.3,14,8,0,7,0,1.7),rt);k.position.y=19.6;g.add(k);wiek.position.set(0,20.2,4.2);g.add(wiek);
 const wm=new T.MeshLambertMaterial({color:0xe9e3d2,side:T.DoubleSide,alphaMap:cvTex(64,256,(x)=>{x.fillStyle='#000';x.fillRect(0,0,64,256);x.strokeStyle='#fff';x.lineWidth=5;for(let i=0;i<=16;i++){x.beginPath();x.moveTo(0,i*16);x.lineTo(64,i*16);x.stroke()}for(let i=0;i<4;i++){x.beginPath();x.moveTo(i*21,0);x.lineTo(i*21,256);x.stroke()}},0),alphaTest:.3});
 for(let i=0;i<4;i++){const a=new T.Group();a.rotation.z=i*Math.PI/2;const r=new T.Mesh(new T.BoxGeometry(.35,13,.35),rt);r.position.y=6.5;const w=new T.Mesh(new T.PlaneGeometry(2.3,10.6),wm);w.position.set(1.3,7.5,0);a.add(r,w);wiek.add(a)}
 const kk=new T.Group();kk.position.set(-260,0,-520);S.add(kk);const bs=lam({color:0x9a6650}),lei=lam({color:0x4c5560});doos(8,26,8,bs,0,13,0,kk);const sp=new T.Mesh(new T.ConeGeometry(5.6,17,4),lei);sp.position.y=34.5;sp.rotation.y=Math.PI/4;kk.add(sp);doos(13,11,26,bs,-15,5.5,0,kk).rotation.y=Math.PI/2;const dk=new T.Mesh(new T.CylinderGeometry(0.1,9.4,8,4,1),lei);dk.rotation.y=Math.PI/4;dk.scale.set(1.9,1,1);dk.position.set(-17,15,0);kk.add(dk);
 const huis=(x,z,r)=>{const h=new T.Group();h.position.set(x,0,z);h.rotation.y=r;S.add(h);doos(16,4,9,bs,0,2,0,h);const d=new T.Mesh(new T.CylinderGeometry(.1,6.9,5.5,4,1),lam({color:0x8a4631}));d.rotation.y=Math.PI/4;d.scale.set(1.7,1,1);d.position.y=6.7;h.add(d)};huis(-60,-300,.3);huis(-20,-340,-.5);huis(250,-250,.9);huis(-320,-180,1.3);for(let i=0;i<14;i++)huis(-290+rr(-70,90),-500+rr(-50,50),rr(0,3))}
// ---------- heli
const D=window.MODEL,bin=Uint8Array.from(atob(D.data),c=>c.charCodeAt(0)).buffer;tA.anisotropy=R.capabilities.getMaxAnisotropy();
const mB=new T.MeshStandardMaterial({map:tA,roughness:.42,metalness:.12,envMapIntensity:1}),mK=new T.MeshPhysicalMaterial({map:tA,roughness:.34,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:1.05}),mBl=new T.MeshStandardMaterial({map:tA,roughness:.28,metalness:.1,transparent:true});
const geo={},piv={};for(const q of D.parts){const g=new T.BufferGeometry(),p=new Uint16Array(bin,q.p,q.nv*3),f=new Float32Array(q.nv*3);for(let i=0;i<f.length;i++)f[i]=p[i]/65535*q.sc+q.mn[i%3];g.setAttribute('position',new T.BufferAttribute(f,3));g.setAttribute('normal',new T.BufferAttribute(new Int8Array(bin,q.no,q.nv*3),3,true));g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(bin,q.uv,q.nv*2),2,true));g.setIndex(new T.BufferAttribute(new Uint16Array(bin,q.ix,q.ni),1));geo[q.n]=g;piv[q.n]=V(...q.piv)}
const H=new T.Group();H.rotation.order='YXZ';S.add(H);const O={},zet=(n,par,pp,m)=>{const o=new T.Mesh(geo[n],m||mB);o.position.copy(piv[n]).sub(pp||V());o.castShadow=true;par.add(o);return O[n]=o};
const hub=new T.Group(),hubP=piv.hub.clone(),thub=new T.Group(),tP=piv.thub.clone();
for(const n of['body','gear','motor','pulley','skid','accu','boom','fin','swash'])zet(n,H);zet('canopy',H,null,mK);hub.position.copy(hubP);H.add(hub);zet('hub',hub,hubP);zet('swashup',hub,hubP);
const gA=new T.Group(),gB=new T.Group();hub.add(gA,gB);zet('gripA',gA,hubP);zet('gripB',gB,hubP);zet('bladeA',gA,hubP,mBl);zet('bladeB',gB,hubP,mBl);thub.position.copy(tP);H.add(thub);const mTB=mBl.clone();zet('thub',thub,tP);zet('tblades',thub,tP,mTB);O.body.receiveShadow=O.boom.receiveShadow=true;
// onscherpe rotorschijf: kleurringen als op de echte bladen
const schijf=(r0,R_,staart)=>{const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{k:{value:0},w:{value:0},zon:uZon,lc:{value:new T.Color(1,1,1)}},vertexShader:'varying vec2 p;varying vec3 n,v;void main(){p=position.xy;n=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-q.xyz);gl_Position=projectionMatrix*viewMatrix*q;}',
 fragmentShader:`varying vec2 p;varying vec3 n,v;uniform float k,w;uniform vec3 zon,lc;void main(){float r=length(p)/${R_.toFixed(3)},a=atan(p.y,p.x);if(r>1.)discard;vec3 c=vec3(.035);float al=mix(.40,.20,smoothstep(${(r0/R_).toFixed(3)},1.,r));
 ${staart?'c=mix(c,vec3(.55,.06,.07),smoothstep(.45,.6,r));c=mix(c,vec3(.8,.78,.72),smoothstep(.72,.84,r));':'c=mix(c,vec3(.42,.40,.36),smoothstep(.20,.27,r)*(1.-smoothstep(.34,.42,r))*.8);c=mix(c,vec3(.55,.36,.08),smoothstep(.36,.42,r)*(1.-smoothstep(.5,.62,r))*.35);c=mix(c,vec3(.78,.76,.72),smoothstep(.90,.925,r));'}
 al*=smoothstep(${(r0/R_*.5).toFixed(3)},${(r0/R_).toFixed(3)},r)*smoothstep(1.,.985,r);float s=cos(2.*(a-w));al*=.72+.62*pow(max(s*.5+.5,0.),5.);vec3 N=normalize(n);float g=pow(max(1.-abs(dot(N,normalize(zon+v)))*0.-abs(1.-abs(dot(N,normalize(zon+v)))),0.),26.);
 float fr=pow(1.-abs(dot(N,v)),3.);gl_FragColor=vec4(c*lc*1.3+g*lc*1.5+fr*lc*.10,clamp(al*k*(1.+fr*1.2)+g*k*.35,0.,.9));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const o=new T.Mesh(new T.CircleGeometry(R_,96),m);return o};
const sH=schijf(.07,.789,0),sT=schijf(.03,.139,1),kant=new T.Group();sH.rotation.x=-Math.PI/2;kant.position.copy(hubP);kant.position.y+=.004;kant.add(sH);H.add(kant);sT.rotation.y=Math.PI/2;sT.position.copy(tP);H.add(sT);
const rs=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:cvTex(128,128,(x)=>{const k=x.createRadialGradient(64,64,6,64,64,64);k.addColorStop(0,'rgba(6,10,3,.42)');k.addColorStop(.85,'rgba(6,10,3,.27)');k.addColorStop(1,'rgba(6,10,3,0)');x.fillStyle=k;x.fillRect(0,0,128,128)})}));S.add(rs);rs.matrixAutoUpdate=false;
// ---------- deeltjes
const stof=[];{const t=cvTex(64,64,(x)=>{const k=x.createRadialGradient(32,32,2,32,32,32);k.addColorStop(0,'rgba(255,255,255,.9)');k.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=k;x.fillRect(0,0,64,64)});for(let i=0;i<70;i++){const s=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthWrite:false,opacity:0}));s.visible=false;S.add(s);stof.push({s,l:0})}}let si=0;
const puf=(p,v,c,g,l,o=.5,z=0)=>{const q=stof[si++%stof.length];q.s.position.copy(p);q.v=v;q.g=g;q.t=q.l=l;q.o=o;q.z=z;q.s.material.color.set(c).multiplyScalar(L===LICHT.avond?.75:1);q.s.visible=true};
// ---------- geluid (zelf opgewekt)
let AC=null,G={};
function geluid(){if(AC){AC.resume();return}try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return}const sr=AC.sampleRate,n=Math.round(sr*3),fr=2000/60,q=f=>Math.round(f*3)/3,buf=f=>{const b=AC.createBuffer(1,n,sr),d=b.getChannelData(0);let m=0;for(let i=0;i<n;i++){d[i]=f(i/sr,i);m=Math.max(m,Math.abs(d[i]))}for(let i=0;i<n;i++)d[i]/=m;return b},TP=6.283185;
 const nz=new Float32Array(n);{let a=0,b=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;a+=.16*(w-a);b+=.02*(w-b);nz[i]=(a-b)*3}for(let i=0;i<2000;i++)nz[i]=nz[i]*(i/2000)+nz[n-2000+i]*(1-i/2000)*0}
 const har=(f,A)=>t=>{let s=0;for(let k=0;k<A.length;k++)s+=A[k]*Math.sin(TP*q(f*(k+1))*t+(k+1)*(k+1)*.7);return s};
 const bl=har(2*fr,[.5,.46,.34,.24,.17,.12,.09,.06,.04]),st=har(2*fr*5.273,[.5,.33,.2,.12,.07]),z=q(fr*136),m5=q(fr*136/14*5),m1=har(fr*136/14,[.5,.3,.2]);
 const out=AC.createGain();out.gain.value=0;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=9000;const cp=AC.createDynamicsCompressor();out.connect(lp);lp.connect(cp);cp.connect(AC.destination);
 const lus=b=>{const s=AC.createBufferSource(),g=AC.createGain();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(g);g.connect(out);s.start();return{s,g}};
 G={out,lp,cp,bl:lus(buf((t,i)=>bl(t)+nz[i]*.35*(1+.8*Math.cos(TP*q(2*fr)*t)))),st:lus(buf((t,i)=>st(t)+nz[i]*.1)),mo:lus(buf(t=>.5*Math.sin(TP*z*t+.8*Math.sin(TP*q(fr)*t))+.16*Math.sin(2*TP*z*t)+.35*Math.sin(TP*m5*t)+.25*m1(t))),ru:lus(buf((t,i)=>nz[i])),kl:lus(buf(t=>{const p=(t*q(2*fr))%1;return Math.exp(-p*16)*Math.sin(TP*p*3.2)}))};
 G.nz=AC.createBuffer(1,sr,sr);const d=G.nz.getChannelData(0);for(let i=0;i<sr;i++)d[i]=Math.random()*2-1}
const knal=(f,l,v,ty='lowpass')=>{if(!AC)return;const s=AC.createBufferSource(),g=AC.createGain(),b=AC.createBiquadFilter();s.buffer=G.nz;b.type=ty;b.frequency.value=f;g.gain.setValueAtTime(v,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+l);s.connect(b);b.connect(g);g.connect(G.cp);s.start(0,Math.random()*.4,l)};
const toon=(f,l,v=.15)=>{if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.setValueAtTime(v,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+l);o.connect(g);g.connect(G.cp);o.start();o.stop(AC.currentTime+l)};
let dVr=0;function klank(dt){if(!AC)return;const k=h.om/209.4,t=AC.currentTime,d=Math.max(1,cam.position.distanceTo(H.position)),s=(x,v,c=.04)=>x.setTargetAtTime(v,t,c);const a=V(...h.p).sub(cam.position).normalize(),vr=h.v[0]*a.x+h.v[1]*a.y+h.v[2]*a.z;dVr=mix(dVr,vr,.15);const dop=clamp(343/(343+dVr),.8,1.25),ld=clamp(Math.abs(h.T)/54,0,5),on=speelt&&!pauze?1:0;
 s(G.out.gain,on*Math.min(1.1,5.2/(d+2.2)));s(G.lp.frequency,clamp(16000/(1+d*.05),1400,12000));const r=Math.max(.02,k*dop);for(const n of['bl','st','mo','kl'])s(G[n].s.playbackRate,r,.02);
 s(G.bl.g.gain,k>.03?clamp(k*k*(.28+.30*ld),0,1.3):0);s(G.st.g.gain,clamp(k*k*(.10+Math.abs(h.Tt)*.006),0,.35));s(G.mo.g.gain,clamp(k*(.05+h.I*.0019),0,.34));s(G.ru.g.gain,clamp(k*.10+Math.hypot(...h.v)*.006+h.vrs*.35+h.stall*.5,0,.9));s(G.ru.s.playbackRate,.7+k*.6);s(G.kl.g.gain,clamp((ld-1.7)*.42,0,1)*k+h.stall*.6)}
// ---------- spelstand
const h=new Heli();h.groundAt=(x,z)=>Math.hypot(x,z)<1.5?.022:0;let speelt=false,tijd=0,camM=0,klapt=null,tk=null,spin=0;
const rommel=[];const ruim=()=>{for(const r of rommel)S.remove(r.g);rommel.length=0;for(const n in O)O[n].visible=true};
function klaarzet(lucht_){ruim();klapt=null;$('crash').hidden=true;h.reset([0,.20,0],0);h.mode=ST.oef==='auto'?Math.max(1,+ST.niv):+ST.niv;h.rpm=+ST.toer;h.fast=true;h.cfg=CFG[ST.stijl]||CFG.normaal;h.hov=undefined;h.st={p:0,r:0,y:0,c:h.mode==0?-1:0};Ss.sl.reset();Ss.sr.reset();h.motor=true;if(lucht_){h.reset(lucht_,0);h.mode=ST.oef==='auto'?Math.max(1,+ST.niv):+ST.niv;h.rpm=+ST.toer;h.full();h.hov=.062;h.col=.06}taakStart();mot()}
const mot=()=>{$('mot').textContent=h.motor?'Motor uit':'Motor aan'};
// ---------- crash
function breek(){const why=h.crash.why,bv=V(...h.v),sp=bv.length();klapt={t:0,why};knal(700,1.1,.9);knal(3200,.35,.7,'bandpass');setTimeout(()=>knal(240,.6,.8),70);
 const los=(ns,c,vx)=>{const g=new T.Group();H.updateMatrixWorld(true);const m=new T.Vector3(...c).applyMatrix4(H.matrixWorld);g.position.copy(m);g.quaternion.copy(H.quaternion);S.add(g);for(const n of ns){const o=O[n],k=new T.Mesh(o.geometry,o.material===mBl||o.material===mTB?mB:o.material);o.updateMatrixWorld(true);S.updateMatrixWorld();g.updateMatrixWorld(true);k.applyMatrix4(g.matrixWorld.clone().invert().multiply(o.matrixWorld));k.castShadow=true;g.add(k);o.visible=false}
  const w=clamp(h.om/190,0,1);rommel.push({g,v:bv.clone().multiplyScalar(.55).add(V(vx[0],vx[1],vx[2]).applyQuaternion(H.quaternion).multiplyScalar(.5+.5*w)).add(V((Math.random()-.5)*2,Math.random()*1.5,(Math.random()-.5)*2)),w:V(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(vx[3]||9),r:vx[4]||.05,pl:vx[5]})};
 const k=clamp(h.om/190,0,1)*9+2;los(['body','gear','motor','pulley','hub','gripA','gripB','swash','swashup'],[0,0,0],[0,.4,0,3,.10]);los(['canopy'],[0,0,-.1],[-.8,2.4,-3.2,7,.085]);los(['accu'],[0,-.08,-.1],[.6,1.4,-4.6,6,.035]);los(['skid'],[0,-.15,0],[1.2,1.6,.4,8,.03,1]);los(['boom','fin','thub','tblades'],[0,.03,.55],[1.4,1.8,1.5,5,.04,1]);los(['bladeA'],[.45,.19,0],[k,3.2,-k*.5,22,.012,1]);los(['bladeB'],[-.45,.19,0],[-k*.8,4.2,k*.6,22,.012,1]);
 sH.visible=sT.visible=rs.visible=false;const c=V(...h.p);c.y=Math.max(.1,c.y);for(let i=0;i<26;i++)puf(c.clone().add(V((Math.random()-.5)*.8,Math.random()*.3,(Math.random()-.5)*.8)),V((Math.random()-.5)*4+bv.x*.15,Math.random()*2.4,(Math.random()-.5)*4+bv.z*.15),i%3?0x8a7a58:0x5c6a38,rr(.5,1.1),rr(1,2.2),.45,-.6);h.om=0;h.I=0;taakCrash()}
function stappen(dt){for(const r of rommel){const g=r.g;if(r.stil)continue;r.v.y-=9.81*dt;g.position.addScaledVector(r.v,dt);const a=r.w.length();if(a>.01){const q=new T.Quaternion().setFromAxisAngle(r.w.clone().normalize(),a*dt);g.quaternion.premultiply(q)}
  if(g.position.y<r.r){g.position.y=r.r;if(r.v.y<-.7){r.v.y*=-.34;r.w.multiplyScalar(.6);if(Math.abs(r.v.y)>1)knal(900,.12,.18)}else{r.v.y=0;const f=Math.exp(-dt*5);r.v.x*=f;r.v.z*=f;r.w.multiplyScalar(Math.exp(-dt*9));if(r.pl!==undefined||1){const up=V(0,1,0).applyQuaternion(g.quaternion),doel=V(0,up.y<0?-1:1,0),q=new T.Quaternion().setFromUnitVectors(up,doel);const s=new T.Quaternion().slerp(q,1-Math.exp(-dt*(r.pl?10:3)));g.quaternion.premultiply(s)}}if(r.v.length()<.03&&r.w.length()<.05)r.stil=true}}}
// ---------- oefeningen
const OEF={vrij:['Vrij vliegen','Hele veld'],hover:['Hover','Vier kanten, 8 s elk'],ballon:['Ballonnen','12 stuks op tijd'],auto:['Autorotatie','Motor uit, land op de H']},NIV=[['Rustig','Heli houdt zelf plek en hoogte'],['Sport','Zelf waterpas, pitch zelf'],['3D','Volledig zelf: flips en rugvlucht']];
const taak=(a,b,v)=>{const e=$('taak');e.hidden=!a;if(a){e.children[0].textContent=a;e.children[1].textContent=b||'';e.children[2].hidden=v===undefined;if(v!==undefined)e.children[2].style.setProperty('--v',Math.round(v*100)+'%')}};
const ring=new T.Group();{const m=new T.MeshBasicMaterial({color:0xf6e11f,transparent:true,opacity:.75});for(const y of[-.75,.75]){const r=new T.Mesh(new T.TorusGeometry(1.25,.018,8,72),m);r.rotation.x=Math.PI/2;r.position.y=y;ring.add(r)}const s=new T.Shape([new T.Vector2(0,.5),new T.Vector2(.26,0),new T.Vector2(.09,0),new T.Vector2(.09,-.4),new T.Vector2(-.09,-.4),new T.Vector2(-.09,0),new T.Vector2(-.26,0)]);const p=new T.Mesh(new T.ShapeGeometry(s),new T.MeshBasicMaterial({color:0xf4491c,side:T.DoubleSide,transparent:true,opacity:.9}));p.rotation.x=-Math.PI/2;p.position.y=-.75;ring.add(p);ring.visible=false;ring.userData.m=m;S.add(ring)}
const ball=[];{const g=new T.SphereGeometry(.24,28,20);g.scale(1,1.18,1);const cl=[0xf4491c,0xf6e11f,0x2c37c8,0xffffff];for(let i=0;i<12;i++){const o=new T.Mesh(g,new T.MeshPhysicalMaterial({color:cl[i%4],roughness:.25,clearcoat:1,clearcoatRoughness:.08}));o.castShadow=false;const l=new T.Mesh(new T.CylinderGeometry(.004,.004,1,4),new T.MeshBasicMaterial({color:0xeeeeee}));o.add(l);o.visible=false;S.add(o);ball.push(o)}}
const HV=[['Staart naar je toe',0],['Linkerkant naar je toe',Math.PI/2],['Rechterkant naar je toe',-Math.PI/2],['Neus naar je toe',Math.PI]];
const rec=(k,v,laag)=>{const o=ST.best[k];const n=o===undefined||(laag?v<o:v>o);if(n){ST.best[k]=v;bewaar()}return n};
function taakStart(){tk={t:0,f:0,n:0,s:0,loopt:false};ring.visible=false;for(const b of ball)b.visible=false;taak();
 if(ST.oef=='hover'){ring.visible=true;ring.position.set(0,2,0)}
 if(ST.oef=='ballon')ball.forEach((b,i)=>{const a=(i/11-.5)*2.2;b.position.set(Math.sin(a)*(13+i%3*4),1.5+((i*7)%5)*1.25,-4-Math.cos(a)*(7+((i*5)%4)*3.5));b.visible=true;b.children[0].scale.y=b.position.y-.25;b.children[0].position.y=-(b.position.y-.25)/2-.27});
 if(ST.oef=='auto'){tk.start=true}}
const klaarT=(a,b)=>{const c=$('crash');c.hidden=false;c.className='goed';c.children[0].textContent=a;c.children[1].textContent=b;tk.af=true;toon(660,.25);setTimeout(()=>toon(880,.5),140)};
function taakCrash(){setTimeout(()=>{if(!klapt)return;const c=$('crash');c.hidden=false;c.className='';c.children[0].textContent='Crash';c.children[1].textContent=klapt.why[0].toUpperCase()+klapt.why.slice(1)+'.'},1300)}
function taakStap(dt){if(!tk||tk.af||klapt)return;const p=V(...h.p),vl=!h.grounded&&h.p[1]>.35;if(vl)tk.loopt=true;if(tk.loopt)tk.t+=dt;
 if(ST.oef=='vrij'){if(!tk.loopt&&h.mode==0)taak('Geef gas om op te stijgen',(ST.stick%2==0?'Linker stick ':'Rechter stick ')+(ST.om.includes('c')?'omlaag':'omhoog'));else if(!tk.loopt)taak('Geef pitch om op te stijgen',h.mode==2&&ST.gas3!=='veert'?'In 3D blijft de gasstick staan waar je hem loslaat':'');else taak();return}
 if(ST.oef=='hover'){const q=HV[tk.f],yw=Math.atan2(h.R[2],h.R[8]),dy=Math.abs(Math.atan2(Math.sin(yw-q[1]),Math.cos(yw-q[1])));ring.rotation.y=q[1];const d=Math.hypot(p.x-ring.position.x,p.z-ring.position.z),ok=d<1.25&&Math.abs(p.y-2)<.75&&dy<.6;ring.userData.m.color.set(ok?0x6dff6a:0xf6e11f);if(ok){tk.s+=dt}else tk.s=Math.max(0,tk.s-dt*.5);
  taak(q[0],ok?'Houd vast':dy>=.6&&d<1.6?'Draai de neus naar de pijl':'Vlieg in de ring op 2 meter',tk.s/8);if(tk.s>=8){tk.s=0;tk.f++;toon(760,.3);if(tk.f>3){const n=rec('hover'+ST.niv,+tk.t.toFixed(1),1);ring.visible=false;taak();klaarT('Alle vier de kanten',`Tijd ${tk.t.toFixed(1)} s${n?', nieuw record':', record '+ST.best['hover'+ST.niv]+' s'}.`)}}return}
 if(ST.oef=='ballon'){const c=V(...h.p).add(V(0,.19,0).applyQuaternion(H.quaternion)),up=V(0,1,0).applyQuaternion(H.quaternion);for(const b of ball)if(b.visible){const e=b.position.clone().sub(c),y=e.dot(up),r=Math.sqrt(Math.max(0,e.lengthSq()-y*y));if((r<.98&&Math.abs(y)<.24)||e.length()<.42){b.visible=false;tk.n++;knal(2600,.16,.9,'bandpass');for(let i=0;i<7;i++)puf(b.position.clone(),V((Math.random()-.5)*5,(Math.random()-.5)*5,(Math.random()-.5)*5),b.material.color.getHex(),.10,.4,.9,0)}}
  taak(`${tk.n} van 12 ballonnen`,tk.t.toFixed(1)+' s',tk.n/12);if(tk.n==12){const n=rec('ballon'+ST.niv,+tk.t.toFixed(1),1);taak();klaarT('Alles geknald',`Tijd ${tk.t.toFixed(1)} s${n?', nieuw record':', record '+ST.best['ballon'+ST.niv]+' s'}.`)}return}
 if(ST.oef=='auto'){if(tk.f==0){taak('Motor valt uit over '+Math.max(0,Math.ceil(3-tk.t))+' s','Pitch iets negatief houden, vlak voor de grond afvangen');if(tk.t>3){h.motor=false;mot();tk.f=1;toon(300,.5,.2)}}
  else{taak(`${(h.om*9.549).toFixed(0)} tpm`,h.v[1]<-12?'Te snel, iets meer pitch':h.om<125?'Toeren zakken: minder pitch':h.p[1]<4?'Afvangen':'Goed zo',clamp(h.om/200,0,1));if(h.grounded){tk.s+=dt;if(tk.s>.6){const d=Math.hypot(p.x,p.z),pt=Math.round(clamp(100-d*7,5,100)*clamp(1.25-tk.hit*.3,.3,1)),n=rec('auto'+ST.niv,pt);taak();klaarT(pt+' punten',`${d.toFixed(1)} m van de H, neergezet met ${tk.hit.toFixed(1)} m/s${n?'. Nieuw record':'. Record '+ST.best['auto'+ST.niv]}.`)}}else tk.hit=Math.max(0,-h.v[1])}}}
// ---------- bediening
const pt=e=>gedraaid?[e.clientY,innerWidth-e.clientX]:[e.clientX,e.clientY];
class Stick{constructor(el){this.el=el;this.k=el.querySelector('i');this.x=this.y=0;this.id=null;el.style.pointerEvents='auto'}
 reset(){this.x=0;this.y=this.gas()?(h.mode==0?0:0):0;this.teken()}gas(){return gasKant()===this.el.id}
 blijft(){return this.gas()&&h.mode==2&&ST.gas3!=='veert'}
 zet(e){const b=this.el.getBoundingClientRect(),r=b.width*.38;const[X,Y]=pt(e);this.x=clamp((X-this.ox)/r,-1,1);this.y=clamp(-(Y-this.oy)/r,-1,1);this.teken()}
 teken(){const b=this.el.clientWidth*.38;this.k.style.transform=`translate(${this.x*b}px,${-this.y*b}px)`}
 neer(e){if(this.id!==null)return;this.id=e.pointerId;const b=this.el.getBoundingClientRect(),r=b.width*.38,[X,Y]=pt(e);this.ox=X;this.oy=Y;if(this.blijft())this.oy+=this.y*r;const[bx,by]=pt({clientX:b.left+b.width/2,clientY:b.top+b.height/2});if(Math.hypot(X-bx,Y-by)>r*.45&&!this.blijft()){this.ox=mix(X,bx,.75);this.oy=mix(Y,by,.75)}this.zet(e)}
 los(){this.id=null;this.x=0;if(!this.blijft())this.y=0;this.teken()}}
const gasKant=()=>(+ST.stick===2||+ST.stick===4)?'sl':'sr',Ss={sl:new Stick($('sl')),sr:new Stick($('sr'))};
const hud=$('hud');cv.addEventListener('pointerdown',e=>{if(pauze)return;const[X,Y]=pt(e),s=X<VW()/2?Ss.sl:Ss.sr;if(Y>VH()*.35)s.neer(e)});for(const k in Ss)$(k).addEventListener('pointerdown',e=>{e.preventDefault();Ss[k].neer(e)});
addEventListener('pointermove',e=>{for(const k in Ss)if(Ss[k].id===e.pointerId)Ss[k].zet(e)});for(const t of['pointerup','pointercancel'])addEventListener(t,e=>{for(const k in Ss)if(Ss[k].id===e.pointerId)Ss[k].los()});
document.addEventListener('touchmove',e=>{if(!pauze)e.preventDefault()},{passive:false});document.addEventListener('contextmenu',e=>e.preventDefault());
const toets={};addEventListener('keydown',e=>{if(pauze)return;toets[e.code]=1;if(e.code==='KeyR')klaarzetO();if(e.code==='KeyC')wissel();if(e.code==='KeyM')$('mot').click();if(e.code==='Escape')menu(true);if(/Arrow|Space/.test(e.code))e.preventDefault()});addEventListener('keyup',e=>{toets[e.code]=0});
const MD={1:{sl:['y','p'],sr:['r','c']},2:{sl:['y','c'],sr:['r','p']},3:{sl:['r','p'],sr:['y','c']},4:{sl:['r','c'],sr:['y','p']}},NM={y:'draaien',p:'nick',r:'rol',c:'gas'};
const label=()=>{for(const k in Ss){const m=MD[ST.stick][k];$(k).querySelector('em').textContent=m[1]==='c'?'Gas en draaien'.replace('draaien',NM[m[0]]):'Nick en '+NM[m[0]]}};
const isZ=x=>x&&x.connected&&x.axes.length>=4&&(x.mapping==='standard'||/frsky|opentx|edgetx|ethos|radiomaster|jumper|spektrum|futaba|jeti|vbar|taranis|horus|tandem|twin|1209|0483/i.test(x.id));   // joysticks voor vliegtuigsims tellen niet mee
const kz={p:0,r:0,y:0,c:0};function invoer(dt){const s=h.st,m=MD[ST.stick];for(const k in Ss){s[m[k][0]]=Ss[k].x;s[m[k][1]]=Ss[k].y}
 const a=(n,p,q)=>{const d=(toets[p]?1:0)-(toets[q]?1:0);kz[n]=n==='c'&&h.mode===2&&ST.gas3!=='veert'?clamp(kz[n]+d*dt*1.6,-1,1):kz[n]+clamp(d-kz[n],-dt*5,dt*5);if(kz[n])s[n]=clamp(s[n]+kz[n],-1,1)};a('p','ArrowUp','ArrowDown');a('r','ArrowRight','ArrowLeft');a('y','KeyD','KeyA');a('c','KeyW','KeyS');
 try{const g=[...(navigator.getGamepads?navigator.getGamepads():[])].find(isZ);if(g){const q=g.axes;if(g.mapping!=='standard'&&ST.zend==='aetr'){s.r=q[0];s.p=q[1];s.c=q[2];s.y=q[3]}else{s.y=q[0];s.c=-q[1];s.r=q[2];s.p=-q[3]}hud.classList.add('pad')}}catch(e){}
 if(ST.om.includes('c'))s.c=-s.c;if(ST.om.includes('p'))s.p=-s.p;
 h.rescue=redt||!!toets.Space}
let redt=false;{const b=$('red'),a=x=>e=>{e.preventDefault();e.stopPropagation();redt=x;b.classList.toggle('aan',x)};b.addEventListener('pointerdown',a(true));for(const t of['pointerup','pointercancel','pointerleave'])b.addEventListener(t,a(false))}
$('mot').onclick=()=>{h.motor=!h.motor;mot()};
const wissel=()=>{camM=(camM+1)%3;cam.up.set(0,1,0);cs=null};$('bC').onclick=wissel;const startP=()=>ST.oef==='auto'?[2,38,-14]:null,klaarzetO=()=>{klaarzet(startP());if(ST.oef==='auto'){tk.loopt=true}};$('bR').onclick=klaarzetO;$('bM').onclick=()=>menu(true);$('crash').querySelector('button').onclick=klaarzetO;
// ---------- menu
const keus=(el,L_,k)=>{el.innerHTML=L_.map(([v,a,b])=>`<button data-v="${v}" aria-pressed="${String(ST[k])===String(v)}"><b>${a}</b><small>${b}</small></button>`).join('');for(const b of el.children)b.onclick=()=>{ST[k]=k==='niv'?+b.dataset.v:b.dataset.v;bewaar();keus(el,L_,k);toon3()}};const toon3=()=>{$('lS').hidden=$('lP').hidden=+ST.niv!==2};
keus($('rt'),Object.entries(OEF).map(([k,a])=>[k,...a]),'oef');keus($('rn'),NIV.map((a,i)=>[i,...a]),'niv');
const sel=(i,k,f)=>{const e=$(i);e.value=ST[k];e.onchange=()=>{ST[k]=e.value;bewaar();f&&f()}};sel('oS','stick',label);sel('oL','licht',()=>licht(ST.licht));sel('oT','toer');sel('oG','zend');sel('oD','stijl');sel('oO','om');sel('oP','gas3');toon3();addEventListener('gamepadconnected',e=>{if(isZ(e.gamepad))$('lZ').hidden=false});{const e=$('oW');e.value=ST.wind;const f=()=>{ST.wind=+e.value;$('oWt').textContent=e.value+' m/s';bewaar()};e.oninput=f;f()}
function menu(o){pauze=o;$('menu').hidden=!o;hud.hidden=o;if(o)cs=null;maat()}
// volledig scherm: echt waar het kan, anders het beeld zelf dwars over het hele scherm
const isVol=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);let volAan=false;
async function vol(aan){volAan=aan;dwars=aan;maat();const e=document.documentElement;try{if(aan){if(!isVol())await(e.requestFullscreen?e.requestFullscreen({navigationUI:'hide'}):e.webkitRequestFullscreen&&e.webkitRequestFullscreen());if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape')}else if(isVol())await(document.exitFullscreen?document.exitFullscreen():document.webkitExitFullscreen())}catch(x){}maat();for(const k in Ss)Ss[k].teken()}
$('bF').onclick=()=>vol(!volAan);for(const t of['fullscreenchange','webkitfullscreenchange'])document.addEventListener(t,()=>{if(!isVol()&&volAan&&innerWidth>innerHeight)volAan=false;setTimeout(maat,60)});addEventListener('orientationchange',()=>setTimeout(maat,120));
$('go').onclick=()=>{geluid();speelt=true;menu(false);label();klaarzetO();h.rpm=+ST.toer;if(matchMedia('(pointer:coarse)').matches)vol(true)};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&AC)AC.suspend();else if(AC)AC.resume()});
// ---------- camera
let cs=null,cf=40;function camera(dt){const p=V(...h.p),mid=klapt?p.clone().setY(Math.max(.15,p.y)):p,staand=VH()>VW();
 if(pauze){const a=tijd*.16+2.5,d=staand?3.1:2.0;cam.up.set(0,1,0);cam.position.set(p.x+Math.sin(a)*d,Math.max(.5,p.y+.42),p.z+Math.cos(a)*d);const s=V(Math.cos(a),0,-Math.sin(a)),la=VH()<470;cam.lookAt(p.clone().add(V(0,staand?-.72:la?0:-.22,0)).addScaledVector(s,la?-.45:0));cf=42;cam.fov=42;cam.near=.05;cam.updateProjectionMatrix();return}
 let f;if(camM===0){if(!cs){cs=mid.clone();cam.position.copy(oog)}cam.position.copy(oog);cs.lerp(mid,1-Math.exp(-dt*9));const d=Math.max(2,oog.distanceTo(cs)),hh=Math.max(staand?2.9:1.55,d*.125);cam.up.set(0,1,0);cam.lookAt(cs.clone().add(V(0,staand?-hh*.18:-hh*.06,0)));f=clamp(2*Math.atan(hh/d)*57.3,9,62);cam.near=.15}
 else if(camM===1){const yw=Math.atan2(h.R[2],h.R[8]);if(!cs){cs=mid.clone();cs.yw=yw}const dy=h.R[4]>.4&&Math.abs(h.R[5])<.8?Math.atan2(Math.sin(yw-cs.yw),Math.cos(yw-cs.yw)):0;cs.yw+=dy*(1-Math.exp(-dt*(h.mode===2?1.1:2.2)));cs.lerp(mid,1-Math.exp(-dt*12));const d=staand?4.6:3.5,q=cs.clone().add(V(Math.sin(cs.yw)*d,1.15,Math.cos(cs.yw)*d));q.y=Math.max(.35,q.y);cam.position.lerp(q,camera.n?1-Math.exp(-dt*10):1);camera.n=1;cam.up.set(0,1,0);cam.lookAt(cs.clone().add(V(0,staand?-.35:.1,0)));f=staand?62:50;cam.near=.1}
 else{const q=H.quaternion;cam.position.copy(V(0,.10,.52).applyQuaternion(q).add(H.position)).add(V(0,.42,1.0).applyQuaternion(q));cam.quaternion.copy(q);cam.rotateX(-.17);f=staand?84:66;cam.near=.05}
 if(camM!==1)camera.n=0;cf=mix(cf,f,camM===0?1-Math.exp(-dt*3):1);if(Math.abs(cam.fov-cf)>.01){cam.fov=cf}cam.updateProjectionMatrix()}
// ---------- lus
const wnd=V(),mk=new T.Matrix4();let acc=0,vorig=0,ft=16,fn=0,tel_=0,an=0;
function beeld(dt){tijd+=dt;uT.value=tijd;
 const w=ST.wind*(1+.28*Math.sin(tijd*.43)+.2*Math.sin(tijd*1.13+1)+.1*Math.sin(tijd*2.9)),a=2.1+.25*Math.sin(tijd*.11);wnd.set(Math.cos(a)*w*-1,0,Math.sin(a)*w*.6);uWind.value.copy(wnd);h.wind=[wnd.x,0,wnd.z];
 if(!pauze&&!klapt){invoer(dt);acc+=Math.min(dt,.06);while(acc>=.002){h.step(.002);acc-=.002;if(h.crash)break}
  if(!h.crash){const[x,y,z]=h.p;for(const o of obst)if(y<o[3]&&Math.hypot(x-o[0],z-o[1])<o[2])h.fail(o[3]>4?'tegen de windzak':'tegen het clubhuis');if((z<-112+Math.abs(x)*.1&&z>-150&&y<9)||(x<-100&&x>-125&&y<8&&z>-95&&z<80)||(Math.abs(x-104)<1.6&&y<15&&z>-98&&z<62&&Math.abs(((z+96)%7.5))<1.4))h.fail('in de bomen');if(Math.hypot(x-oog.x,y-1.2,z-oog.z)<1.1)h.fail('te dicht bij de piloot');if(Math.hypot(x,z)>420||y>260){h.v[0]-=x*.002;h.v[2]-=z*.002;if(y>260)h.v[1]=Math.min(h.v[1],-1)}}
  if(h.crash&&!klapt){H.position.set(...h.p);H.quaternion.set(...h.q);breek()}}
 else if(pauze&&!speelt){h.om=0}
 if(klapt){klapt.t+=dt;stappen(dt)}
 if(!klapt){H.position.set(...h.p);H.quaternion.set(...h.q);const om=h.om,k=clamp((om-26)/34,0,1);spin=(spin+om*dt)%6283.185;
  hub.rotation.set(0,0,0);hub.rotation.y=-spin;O.gear.rotation.y=-spin;O.motor.rotation.y=spin*9.714;O.pulley.rotation.y=-spin*5.273;thub.rotation.x=-spin*5.273;
  const c=h.col;gA.rotation.x=c;gB.rotation.x=-c;O.swash.position.y=piv.swash.y+c*.03;O.swashup.position.y=piv.swashup.y-hubP.y+c*.03;O.swash.rotation.set(h.cx*.9,0,h.cz*.9);
  const zk=clamp(1-om/60,0,1)*.018;gA.rotation.z=-zk;gB.rotation.z=zk;
  mBl.opacity=mTB.opacity=1-k;O.bladeA.visible=O.bladeB.visible=O.tblades.visible=k<.985;O.bladeA.castShadow=O.bladeB.castShadow=O.tblades.castShadow=k<.5;sH.visible=sT.visible=k>.02;kant.rotation.set(h.bx,0,h.bz);an+=dt*(om>20?(om*dt>1.2?4.1:0):0);sH.material.uniforms.k.value=sT.material.uniforms.k.value=k;sH.material.uniforms.w.value=an;sT.material.uniforms.w.value=an*1.7;sH.material.uniforms.lc.value.copy(zon.color).multiplyScalar(.9);sT.material.uniforms.lc.value.copy(sH.material.uniforms.lc.value);
  // schaduw van de schijf op de grond
  rs.visible=k>.02&&h.p[1]<40;if(rs.visible){const n=V(0,1,0).applyQuaternion(H.quaternion),c0=V(0,.19,0).applyQuaternion(H.quaternion).add(H.position),e1=V(1,0,0).applyQuaternion(H.quaternion).multiplyScalar(.79),e2=V(0,0,1).applyQuaternion(H.quaternion).multiplyScalar(.79),pj=(q,y)=>V(q.x-L.d.x/L.d.y*(q.y-y),y,q.z-L.d.z/L.d.y*(q.y-y));const C=pj(c0,.028),A=pj(c0.clone().add(e1),.028).sub(C),B=pj(c0.clone().add(e2),.028).sub(C);mk.makeBasis(A,B.negate(),V(0,1,0));mk.setPosition(C);rs.matrix.copy(mk);rs.matrixWorldNeedsUpdate=true;rs.material.opacity=k*clamp(1.1-h.p[1]/40,0,1);rs.material.side=T.DoubleSide}
  // rotorwind over het gras
  const agl=h.p[1];uSpoel.value.set(h.p[0],h.p[2],.9+agl*.5,clamp(om/190,0,1)*clamp(1.15-agl/5,0,1)*.9*clamp(Math.abs(h.T)/50,.15,1.4));if(om>100&&agl<1.6&&Math.hypot(h.p[0],h.p[2])>1.3&&Math.random()<dt*16*clamp(Math.abs(h.T)/50,0,1.5)){const b=Math.random()*6.28,d=.9+Math.random()*.5;puf(V(h.p[0]+Math.cos(b)*d,.06,h.p[2]+Math.sin(b)*d),V(Math.cos(b)*3,.35,Math.sin(b)*3),0xb9ae82,rr(.25,.5),.8,.10,0)}
 }else uSpoel.value.w=0;
 for(const q of stof)if(q.l>0){q.l-=dt;const u=1-q.l/q.t;q.v.multiplyScalar(Math.exp(-dt*2.4));q.v.y-=q.z*dt*-.3;q.s.position.addScaledVector(q.v,dt);if(q.s.position.y<.04)q.s.position.y=.04;q.s.scale.setScalar(q.g*(.5+1.6*u));q.s.material.opacity=q.o*(1-u)*(1-u);if(q.l<=0)q.s.visible=false}
 if(!pauze)taakStap(dt);if(ring.visible)ring.children[2].position.y=-.75+.05*Math.sin(tijd*3);for(const b of ball)if(b.visible)b.rotation.z=Math.sin(tijd*1.2+b.position.x)*.06;
 // windzak, molen
 {const s=clamp(w/8,0,1);zak.rotation.y=Math.atan2(-wnd.z,wnd.x);zakS.forEach((j,i)=>{j.rotation.z=(i?-.02:-1.25*(1-s))-(1-s)*.09*i*.4+Math.sin(tijd*(5+w*.5)-i*.9)*.05*(.3+s)});wiek.rotation.z=-tijd*(.25+w*.09)}
 const p=H.position;zon.target.position.copy(klapt?V(p.x,.2,p.z):p.clone().add(V(0,0,.2).applyQuaternion(H.quaternion)));zon.position.copy(zon.target.position).addScaledVector(L.d,20);zon.shadow.camera.far=Math.min(400,20+(p.y+2)/L.d.y);zon.shadow.camera.updateProjectionMatrix();{const c=zon.shadow.camera,z=klapt?3.2:1.15;if(c.right!==z){c.left=c.bottom=-z;c.right=c.top=z;c.updateProjectionMatrix()}}
 camera(dt);lucht.position.copy(cam.position);klank(dt);
 if((tel_+=dt)>.12&&!pauze){tel_=0;$('tR').textContent=Math.round(h.om*9.549/10)*10;$('tH').textContent=Math.max(0,h.p[1]-.17).toFixed(h.p[1]<10?1:0);$('tV').textContent=Math.round(Math.hypot(...h.v)*3.6);$('tA').textContent=Math.round(h.I);const b=clamp(1-h.mah/P.cap,0,1);$('tB').textContent=Math.round(b*100)+'%';$('accu').style.setProperty('--a',b*100+'%');if(b<=.03&&h.motor){h.motor=false;mot()}$('red').hidden=ST.oef==='auto'}
 R.render(S,cam)}
function lus(t){requestAnimationFrame(lus);const dt=clamp((t-vorig)/1000,.001,.1);vorig=t;beeld(dt);ft=ft*.97+dt*30;if(++fn%90===0&&!window.TEST){if(ft>24&&pr>.9){pr=Math.max(.85,pr-.25);maat();ft=16}}}
licht(ST.licht);h.reset([0,.20,0],0);maat();H.position.set(...h.p);R.compile(S,cam);
window.SIM={h,S,cam,R,H,ST,klaarzet:klaarzetO,beeld,menu,licht,set camM(x){camM=x;cs=null},get tk(){return tk},get klapt(){return klapt},L:()=>L};
$('go').disabled=false;$('go').textContent='Vliegen';$('uitleg').className='ok';$('uitleg').textContent='Je eigen heli, met de gewichten, motor en rotor van de echte. Draai je telefoon dwars voor het beste zicht.';
if(!window.TEST)requestAnimationFrame(lus);
