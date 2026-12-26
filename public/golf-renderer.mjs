// JD Golf 3D course — Three.js, reusing the local bowling vendor bundle
// (lazy-loaded only when a tour hole starts; no remote assets).
// Gameplay stays in golf-model.mjs; this module only renders a state
// snapshot. If WebGL fails, golf.js keeps the original 2D canvas, which
// also stays on top as the pull-back-on-the-ball overlay.
// Model yards: x = down the hole, y = lateral. World: X = lateral,
// Z = -x (down the hole is -Z), Y = height.
import * as T from './bowling-vendor/three.module.min.js';
import {chaseCameraStep} from './golf-model.mjs';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const W=(p,h=0)=>new T.Vector3(p.y,h,-p.x);
const fairwayY=(hole,x)=>hole.bend*clamp(x/hole.length,0,1)**1.4;
let seed=0x51ab3;
const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
function texture(w,h,paint,rx=1,ry=1){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);return t;
}
const std=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1});
function box(parent,mat,sx,sy,sz,x,y,z,shadow=false){
 const m=new T.Mesh(new T.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);
 m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
function flatEllipse(parent,mat,p,rx,ry,y=.03){
 const m=new T.Mesh(new T.CircleGeometry(1,40),mat);
 m.rotation.x=-Math.PI/2;m.scale.set(ry,rx,1);m.position.set(p.y,y,-p.x);
 m.receiveShadow=true;parent.add(m);return m;
}
function labelSprite(text,scale=7,bg='#052e16',fg='#fef9c3'){
 const tex=texture(256,96,(c,w,h)=>{c.fillStyle=bg;c.beginPath();c.roundRect(4,4,w-8,h-8,18);c.fill();
  c.strokeStyle=fg;c.lineWidth=5;c.stroke();
  c.fillStyle=fg;c.font=`900 ${Math.min(52,430/(text.length*.62))}px Arial`;
  c.textAlign='center';c.textBaseline='middle';c.fillText(text,w/2,h/2+2)});
 const s=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
 s.scale.set(scale,scale*.375,1);return s;
}

export class GolfRenderer{
 constructor(canvas,onLost){
  this.canvas=canvas;this.onLost=onLost;this.holeKey='';this.waterRings=[];
  this.camPos=new T.Vector3(0,5,16);this.look=new T.Vector3(0,1,-60);
  this.chase=null;this.lastFrameT=0;
  this.scene=new T.Scene();this.scene.background=new T.Color('#7dd3fc');
  this.scene.fog=new T.Fog('#a5d8f5',260,760);
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  this.renderer.outputColorSpace=T.SRGBColorSpace;
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.camera=new T.PerspectiveCamera(52,1100/640,.1,1600);
  this.buildSky();this.buildLights();
  this.course=new T.Group();this.scene.add(this.course);
  // Flying ball with dimple texture + rival ball.
  const dimples=texture(128,64,(c,w,h)=>{c.fillStyle='#ffffff';c.fillRect(0,0,w,h);
   c.fillStyle='rgba(148,163,184,.55)';
   for(let i=0;i<90;i++){c.beginPath();c.arc(rnd()*w,rnd()*h,2.4,0,7);c.fill()}});
  this.ball=new T.Mesh(new T.SphereGeometry(.36,24,18),
   new T.MeshStandardMaterial({map:dimples,roughness:.32}));
  this.ball.castShadow=true;this.ball.visible=false;this.scene.add(this.ball);
  this.rivalBall=new T.Mesh(new T.SphereGeometry(.36,20,14),std('#f472b6',.35));
  this.rivalBall.castShadow=true;this.scene.add(this.rivalBall);
  this.rivalLabel=labelSprite('RIVAL',6,'#500724','#fbcfe8');this.scene.add(this.rivalLabel);
  // Guide dots (instanced) + landing ring: the perfect-timing preview.
  this.guide=new T.InstancedMesh(new T.SphereGeometry(.52,12,9),
   new T.MeshBasicMaterial({transparent:true,opacity:.95}),26);
  const col=new T.Color();
  for(let i=0;i<26;i++)this.guide.setColorAt(i,col.set(i%2?'#facc15':'#ffffff'));
  if(this.guide.instanceColor)this.guide.instanceColor.needsUpdate=true;
  this.guide.visible=false;this.scene.add(this.guide);
  this.landRing=new T.Mesh(new T.TorusGeometry(3,.18,8,36),basic('#facc15'));
  this.landRing.rotation.x=Math.PI/2;this.landRing.visible=false;this.scene.add(this.landRing);
  // Gold flight trail.
  this.trailGeo=new T.BufferGeometry();
  this.trailGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(26*3),3));
  this.trail=new T.Points(this.trailGeo,
   new T.PointsMaterial({color:'#facc15',size:.55,transparent:true,opacity:.75}));
  this.trail.visible=false;this.scene.add(this.trail);
  this.lostHandler=e=>{e.preventDefault();this.onLost?.()};
  canvas.addEventListener('webglcontextlost',this.lostHandler);
  this.resize();
 }
 buildLights(){
  const s=this.scene;
  s.add(new T.HemisphereLight('#dbeafe','#2f5d2a',1.25));
  s.add(new T.AmbientLight('#ffffff',.35));
  this.sun=new T.DirectionalLight('#fff3d6',2.4);
  this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);
  Object.assign(this.sun.shadow.camera,{left:-55,right:55,top:70,bottom:-70,near:1,far:240});
  this.sun.shadow.bias=-.0004;this.sun.shadow.normalBias=.03;
  s.add(this.sun,this.sun.target);
  const fill=new T.DirectionalLight('#bae6fd',.5);fill.position.set(-60,40,60);s.add(fill);
 }
 buildSky(){
  const s=this.scene;
  const skyTex=texture(64,512,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#0284c7');g.addColorStop(.45,'#38bdf8');g.addColorStop(.78,'#bae6fd');g.addColorStop(1,'#fef9c3');
   c.fillStyle=g;c.fillRect(0,0,w,h)});
  const sky=new T.Mesh(new T.SphereGeometry(1100,24,14),
   new T.MeshBasicMaterial({map:skyTex,side:T.BackSide,fog:false}));
  sky.position.z=-260;s.add(sky);
  const sunBall=new T.Mesh(new T.CircleGeometry(42,32),basic('#fef08a'));
  sunBall.position.set(430,330,-820);sunBall.lookAt(0,10,0);s.add(sunBall);
  const glow=new T.Sprite(new T.SpriteMaterial({map:texture(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(64,64,4,64,64,64);
    g.addColorStop(0,'rgba(254,240,138,.9)');g.addColorStop(1,'rgba(254,240,138,0)');
    c.fillStyle=g;c.fillRect(0,0,w,h)}),transparent:true,fog:false,depthWrite:false}));
  glow.scale.set(300,300,1);glow.position.copy(sunBall.position);s.add(glow);
  // Puffy low-poly clouds.
  const cloudMat=std('#ffffff',1);
  this.clouds=new T.Group();
  for(let i=0;i<16;i++){
   const cl=new T.Group(),cx=-520+rnd()*1040,cy=150+rnd()*130,cz=-180-rnd()*620;
   for(let j=0;j<4;j++){
    const puff=new T.Mesh(new T.SphereGeometry(16+rnd()*18,12,9),cloudMat);
    puff.scale.y=.42;puff.position.set(j*22-32,rnd()*7,rnd()*10);cl.add(puff);
   }
   cl.position.set(cx,cy,cz);this.clouds.add(cl);
  }
  s.add(this.clouds);
 }
 ribbon(hole,halfWidth,y,mat){
  const pts=[],uvs=[],idx=[],step=8;
  let n=0;
  for(let x=-28;x<=hole.length+52;x+=step){
   const cy=fairwayY(hole,clamp(x,0,hole.length));
   pts.push(cy-halfWidth,y,-x,cy+halfWidth,y,-x);
   uvs.push(0,x/20,1,x/20);
   if(n>0){const a=(n-1)*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
   n++;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  const m=new T.Mesh(geo,mat);m.receiveShadow=true;return m;
 }
 buildCourse(hole){
  this.holeKey=hole.name+'|'+hole.length+'|'+hole.bend;
  while(this.course.children.length){
   const o=this.course.children.pop();
   o.traverse?.(n=>{if(n.isMesh||n.isSprite){n.geometry?.dispose?.();
    for(const mm of Array.isArray(n.material)?n.material:[n.material]){
     for(const v of Object.values(mm||{}))if(v?.isTexture)v.dispose();
     mm?.dispose?.()}}});
   this.course.remove(o);
  }
  this.waterRings=[];this.markerDiscs=[];seed=0x51ab3+hole.length*131+Math.round(hole.bend*17);
  const g=this.course,pin={x:hole.length,y:hole.bend};
  // Rough: big speckled plane under everything.
  const roughTex=texture(256,256,(c,w,h)=>{c.fillStyle='#2e6b27';c.fillRect(0,0,w,h);
   for(let i=0;i<6500;i++){c.fillStyle=`rgba(${rnd()<.5?'110,200,90':'12,55,18'},${.08+rnd()*.2})`;
    c.fillRect(rnd()*w,rnd()*h,1.8,3.6)}},60,60);
  const rough=new T.Mesh(new T.PlaneGeometry(760,hole.length+340),
   new T.MeshStandardMaterial({map:roughTex,roughness:1}));
  rough.rotation.x=-Math.PI/2;rough.position.set(0,-.05,-(hole.length/2));
  rough.receiveShadow=true;g.add(rough);
  // Fringe then mown fairway ribbon following the hole curve.
  g.add(this.ribbon(hole,31,.005,std('#2f7d32',.95)));
  const fairTex=texture(256,256,(c,w,h)=>{
   for(let i=0;i<6;i++){c.fillStyle=i%2?'#35a047':'#2c8f3e';c.fillRect(i*w/6,0,w/6,h)}
   for(let i=0;i<5200;i++){c.fillStyle=`rgba(${rnd()<.5?'190,255,190':'10,70,25'},${.06+rnd()*.16})`;
    c.fillRect(rnd()*w,rnd()*h,1.6,3.2)}
  });
  g.add(this.ribbon(hole,24,.02,new T.MeshStandardMaterial({map:fairTex,roughness:.92})));
  // Tee box + markers.
  const tee=new T.Mesh(new T.CircleGeometry(7,28),std('#43b04f',.9));
  tee.rotation.x=-Math.PI/2;tee.position.set(0,.03,0);tee.receiveShadow=true;g.add(tee);
  for(const side of[-1,1]){
   const marker=new T.Mesh(new T.SphereGeometry(.55,14,10),std('#2563eb',.4));
   marker.position.set(side*4.4,.55,1.2);marker.castShadow=true;g.add(marker);
  }
  // Hazards.
  for(const z of hole.hazards){
   if(z.type==='water'){
    flatEllipse(g,std('#075985',.9),z,z.rx+2.5,z.ry+2.5,.015); // dark bank
    const water=flatEllipse(g,new T.MeshStandardMaterial({color:'#0ea5e9',roughness:.12,
     metalness:.15,transparent:true,opacity:.9}),z,z.rx,z.ry,.045);
    water.receiveShadow=false;
    for(let i=0;i<3;i++){
     const ring=new T.Mesh(new T.TorusGeometry(1,.05,6,40),
      basic('#e0f2fe',.55));
     ring.rotation.x=Math.PI/2;ring.position.set(z.y,.09,-z.x);
     ring.scale.set(z.ry*.7,z.rx*.7,1);g.add(ring);
     this.waterRings.push({ring,phase:i/3,rx:z.rx,ry:z.ry});
    }
   }else if(z.type==='bunker'){
    const sandTex=texture(192,192,(c,w,h)=>{c.fillStyle='#ecd29a';c.fillRect(0,0,w,h);
     for(let i=0;i<3800;i++){c.fillStyle=`rgba(${rnd()<.5?'255,246,214':'156,116,54'},${.12+rnd()*.22})`;
      c.fillRect(rnd()*w,rnd()*h,2,2)}
     c.strokeStyle='rgba(146,104,42,.55)';c.lineWidth=3;
     for(let r=18;r<130;r+=18){c.beginPath();c.arc(w/2,h/2,r,0,7);c.stroke()}});
    flatEllipse(g,std('#8a6a34',1),z,z.rx+1.6,z.ry+1.6,.02); // lip
    flatEllipse(g,new T.MeshStandardMaterial({map:sandTex,roughness:1}),z,z.rx,z.ry,.05);
   }else if(z.type==='rough'){
    flatEllipse(g,std('#1e5220',1),z,z.rx,z.ry,.025);
   }
   // 'trees' hazards are planted by the tree pass below.
  }
  // Green, fringe, mown rings, cup, flag.
  flatEllipse(g,std('#57c95e',.9),pin,17,17,.03);
  flatEllipse(g,std('#6fe06f',.88),pin,14,14,.05);
  for(const r of[4.5,9,13.4]){
   const ring=new T.Mesh(new T.TorusGeometry(r,.09,6,48),basic('#bbf7d0',.5));
   ring.rotation.x=Math.PI/2;ring.position.set(pin.y,.07,-pin.x);g.add(ring);
  }
  const cup=new T.Mesh(new T.CircleGeometry(.55,20),basic('#111827'));
  cup.rotation.x=-Math.PI/2;cup.position.set(pin.y,.075,-pin.x);g.add(cup);
  const pole=new T.Mesh(new T.CylinderGeometry(.07,.07,7.4,10),std('#f8fafc',.35,.4));
  pole.position.set(pin.y,3.7,-pin.x);pole.castShadow=true;g.add(pole);
  const flagTex=texture(128,80,(c,w,h)=>{c.fillStyle='#dc2626';c.fillRect(0,0,w,h);
   c.fillStyle='#fff';c.font='900 46px Arial';c.textAlign='center';c.fillText(hole.par,w/2,56)});
  this.flag=new T.Mesh(new T.PlaneGeometry(3.1,1.85,8,1),
   new T.MeshBasicMaterial({map:flagTex,side:T.DoubleSide}));
  this.flag.position.set(pin.y+1.58,6.45,-pin.x);g.add(this.flag);
  const pinLabel=labelSprite(`${hole.name} · Par ${hole.par}`,13);
  pinLabel.position.set(pin.y,10.6,-pin.x);g.add(pinLabel);
  // Distance-to-pin markers down the fairway edge.
  for(const mark of[100,150,200,250]){
   const x=hole.length-mark;if(x<35)continue;
   const y=fairwayY(hole,x)-29;
   const post=new T.Mesh(new T.CylinderGeometry(.09,.09,2.2,8),std('#f8fafc',.5));
   post.position.set(y,1.1,-x);post.castShadow=true;g.add(post);
   const disc=new T.Mesh(new T.CircleGeometry(1.05,20),
    basic(mark===150?'#ef4444':mark===100?'#facc15':'#3b82f6'));
   disc.position.set(y,2.6,-x);g.add(disc);this.markerDiscs.push(disc);
   const lab=labelSprite(mark+'',4.6,'#111827','#ffffff');
   lab.position.set(y,4.3,-x);g.add(lab);
  }
  // Trees lining the hole + tree hazards (instanced trunks/canopies).
  const spots=[];
  for(let x=-24;x<hole.length+58;x+=13){
   for(const side of[-1,1]){
    const lat=fairwayY(hole,clamp(x,0,hole.length))+side*(40+rnd()*38);
    if(Math.hypot(x-pin.x,lat-pin.y)<24)continue;
    spots.push({x:x+(rnd()-.5)*8,y:lat,s:.8+rnd()*.75,pine:rnd()<.55});
   }
  }
  for(const z of hole.hazards)if(z.type==='trees')
   for(let i=0;i<26;i++){
    const a=rnd()*Math.PI*2,r=Math.sqrt(rnd());
    spots.push({x:z.x+Math.cos(a)*z.rx*r,y:z.y+Math.sin(a)*z.ry*r,s:.85+rnd()*.7,pine:rnd()<.5});
   }
  const trunk=new T.InstancedMesh(new T.CylinderGeometry(.32,.48,3.4,8),std('#5b3a1e',.9),spots.length);
  const pine=new T.InstancedMesh(new T.ConeGeometry(2.5,7.6,10),std('#166534',.9),spots.length);
  const round=new T.InstancedMesh(new T.SphereGeometry(3,12,9),std('#1e7d34',.9),spots.length);
  trunk.castShadow=pine.castShadow=round.castShadow=true;
  const m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),sc=new T.Vector3(),col=new T.Color();
  spots.forEach((t,i)=>{
   e.set(0,rnd()*Math.PI*2,0);q.setFromEuler(e);
   m4.compose(v.set(t.y,1.7*t.s,-t.x),q,sc.set(t.s,t.s,t.s));trunk.setMatrixAt(i,m4);
   const zero=new T.Vector3(0,0,0),show=new T.Vector3(t.s,t.s*(0.9+rnd()*.35),t.s);
   m4.compose(v.set(t.y,(t.pine?6.4:6.1)*t.s,-t.x),q,t.pine?show:zero);pine.setMatrixAt(i,m4);
   m4.compose(v.set(t.y,6.1*t.s,-t.x),q,t.pine?zero:show);round.setMatrixAt(i,m4);
   pine.setColorAt(i,col.setHSL(.36,.62,.2+rnd()*.12));
   round.setColorAt(i,col.setHSL(.34,.6,.24+rnd()*.14));
  });
  for(const m of[trunk,pine,round]){m.instanceMatrix.needsUpdate=true;
   if(m.instanceColor)m.instanceColor.needsUpdate=true;g.add(m)}
  // Flower drifts near the fairway edges.
  const flowers=new T.InstancedMesh(new T.SphereGeometry(.22,8,6),
   new T.MeshStandardMaterial({roughness:.7}),240);
  for(let i=0;i<240;i++){
   const x=-14+rnd()*(hole.length+44),side=rnd()<.5?-1:1;
   const lat=fairwayY(hole,clamp(x,0,hole.length))+side*(26+rnd()*9);
   m4.compose(v.set(lat,.3,-x),q.identity(),sc.set(1,1,1));flowers.setMatrixAt(i,m4);
   flowers.setColorAt(i,col.setHSL(rnd(),.85,.62));
  }
  flowers.instanceMatrix.needsUpdate=true;
  if(flowers.instanceColor)flowers.instanceColor.needsUpdate=true;
  g.add(flowers);
  // Hills + snow-capped mountains framing the hole (Lakes feel).
  const hillMat=std('#3d7a35',1),rockMat=std('#64748b',1),snowMat=std('#f8fafc',.85);
  for(let i=0;i<12;i++){
   const side=i%2?1:-1,x=-40+i*(hole.length+120)/11;
   const hill=new T.Mesh(new T.SphereGeometry(46+rnd()*38,16,11),hillMat);
   hill.scale.y=.34+rnd()*.16;hill.position.set(side*(150+rnd()*70),-4,-x);
   hill.receiveShadow=true;g.add(hill);
  }
  for(let i=0;i<7;i++){
   const x=hole.length+150+rnd()*90,lat=-330+i*110+(rnd()-.5)*50,hgt=95+rnd()*75;
   const peak=new T.Mesh(new T.ConeGeometry(78+rnd()*42,hgt,7),rockMat);
   peak.position.set(lat,hgt/2-6,-x);g.add(peak);
   const cap=new T.Mesh(new T.ConeGeometry(30,hgt*.34,7),snowMat);
   cap.position.set(lat,hgt*.83-6,-x);g.add(cap);
  }
  // Clubhouse by the tee.
  const club=new T.Group();club.position.set(-52,0,16);club.rotation.y=.5;
  box(club,std('#f5ead6',.85),17,6.5,11,0,3.25,0,true);
  const roof=new T.Mesh(new T.ConeGeometry(12.5,4.6,4),std('#7c2d12',.8));
  roof.rotation.y=Math.PI/4;roof.scale.set(1.25,1,.82);roof.position.y=8.8;
  roof.castShadow=true;club.add(roof);
  for(let i=0;i<5;i++)box(club,basic('#fde68a'),1.7,2.1,.14,-6+i*3,3.2,5.57);
  box(club,std('#334155',.7),2.4,4.2,.16,0,2.1,5.57);
  const clubSign=labelSprite('JD GOLF CLUB',11,'#0d3b2e','#fde68a');
  clubSign.position.set(0,11.6,0);club.add(clubSign);
  g.add(club);
 }
 resize(){
  const {width,height}=this.canvas.getBoundingClientRect();
  if(width<2||height<2)return false;
  this.renderer.setSize(Math.round(width),Math.round(height),false);
  this.camera.aspect=width/height;
  this.camera.fov=this.camera.aspect<.9?62:52;
  this.camera.updateProjectionMatrix();return true;
 }
 // state: {hole,pin,phase,aim,focus,viewBall,ballTrail,guidePath,guide,land,
 //         rivalPos,rivalName,rivalHoled,playerHoled}
 frame(st){
  const key=st.hole.name+'|'+st.hole.length+'|'+st.hole.bend;
  if(key!==this.holeKey)this.buildCourse(st.hole);
  this.resize();
  const now=performance.now();
  // Animated water rings, flag wave, drifting clouds, marker discs face camera.
  for(const w of this.waterRings){
   const k=((now/2600)+w.phase)%1,s=.35+k*.65;
   w.ring.scale.set(w.ry*.7*s,w.rx*.7*s,1);
   w.ring.material.opacity=.55*(1-k);
  }
  if(this.flag){
   const pos=this.flag.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i);pos.setZ(i,Math.sin(now/240+x*1.7)*.14*(x/3.1+.5));
   }
   pos.needsUpdate=true;
  }
  if(this.clouds)this.clouds.position.x=Math.sin(now/60000)*14;
  for(const d of this.markerDiscs??[])d.lookAt(this.camera.position);
  // Balls + trail.
  const flying=!!st.viewBall;
  this.ball.visible=flying;
  if(flying){
   this.ball.position.copy(W(st.viewBall,(st.viewBall.h||0)*.55+.36));
   this.ball.rotation.x-=0.35;
  }
  const trail=st.ballTrail||[];
  this.trail.visible=flying&&trail.length>1;
  if(this.trail.visible){
   const pos=this.trailGeo.attributes.position;
   for(let i=0;i<26;i++){
    const p=trail[Math.min(i,trail.length-1)]||st.viewBall;
    const v=W(p,(p.h||0)*.55+.36);pos.setXYZ(i,v.x,v.y,v.z);
   }
   pos.needsUpdate=true;
  }
  const rivalAhead=!flying&&!st.rivalHoled&&st.rivalPos;
  this.rivalBall.visible=!!rivalAhead;this.rivalLabel.visible=!!rivalAhead;
  if(rivalAhead){
   this.rivalBall.position.copy(W(st.rivalPos,.36));
   this.rivalLabel.position.copy(W(st.rivalPos,3.4));
   if(this.rivalName!==st.rivalName){
    this.rivalName=st.rivalName;
    const fresh=labelSprite(st.rivalName,6,'#500724','#fbcfe8');
    this.rivalLabel.material.map.dispose();this.rivalLabel.material.dispose();
    this.rivalLabel.material=fresh.material;
   }
  }
  // Guide: perfect-timing preview dots + landing ring while aiming.
  const showGuide=['aim','needle'].includes(st.phase)&&!flying&&!st.playerHoled&&st.guidePath?.length;
  this.guide.visible=!!showGuide;this.landRing.visible=!!showGuide;
  if(showGuide){
   const n=Math.max(4,Math.floor(st.guidePath.length*(st.guide??.7)));this.guide.count=Math.min(26,n);
   const m4=new T.Matrix4();
   for(let i=0;i<26;i++){
    const p=st.guidePath[Math.min(1+Math.floor(i/26*(n-1)),st.guidePath.length-1)];
    const s=i<26&&p?1:0;
    m4.makeScale(s,s,s);m4.setPosition(W(p,(p.h||0)*.55+.36));
    this.guide.setMatrixAt(i,m4);
   }
   this.guide.instanceMatrix.needsUpdate=true;
   if(st.land)this.landRing.position.copy(W(st.land,.12));
  }
  // Camera: first-person behind the ball aiming; chase cam in flight so
  // the ball stays framed (pulls back/up as it climbs). The chase camera
  // is attached to the ball by a smoothed offset (chaseCameraStep in the
  // model): lerping toward a moving target lagged, then overshot past
  // the ball around landing and lost it late in flight.
  const focus=st.viewBall||st.focus,pin=st.pin;
  const dt=this.lastFrameT?clamp((now-this.lastFrameT)/1000,1/240,1/20):1/60;
  this.lastFrameT=now;
  if(flying){
   const h=(st.viewBall.h||0)*.55,ballW=W(st.viewBall,h+.36);
   // Shot direction from the trail (origin -> ball), so a ball that
   // overshoots the pin never flips the camera around. Before the trail
   // grows, aim from the shot origin toward the pin (not the player's
   // ball, which may be past the pin on a rival shot).
   let dir;
   const origin=trail[0]||st.focus;
   if(Math.hypot(st.viewBall.x-origin.x,st.viewBall.y-origin.y)>3)
    dir={x:st.viewBall.y-origin.y,z:-(st.viewBall.x-origin.x)};
   else{const a=Math.atan2(pin.y-origin.y,pin.x-origin.x);
    dir={x:Math.sin(a),z:-Math.cos(a)}}
   this.chase=chaseCameraStep(this.chase,{ball:ballW,dir,height:Math.max(0,h),dt,
    cam:this.camPos,look:this.look});
   this.camPos.set(this.chase.cam.x,this.chase.cam.y,this.chase.cam.z);
   this.look.set(this.chase.look.x,this.chase.look.y,this.chase.look.z);
  }else{
   this.chase=null;
   const dir=Math.atan2(pin.y-focus.y,pin.x-focus.x)+(st.aim||0)*.55;
   const fwd=new T.Vector3(Math.sin(dir),0,-Math.cos(dir));
   const focusW=W(focus,0);
   const targetPos=focusW.clone().addScaledVector(fwd,-13.5).add(new T.Vector3(0,4.9,0));
   const targetLook=focusW.clone().addScaledVector(fwd,58);targetLook.y=1.1;
   if(this.camPos.distanceTo(targetPos)>170){this.camPos.copy(targetPos);this.look.copy(targetLook)}
   else{this.camPos.lerp(targetPos,.38);this.look.lerp(targetLook,.38)}
  }
  this.camera.position.copy(this.camPos);this.camera.lookAt(this.look);
  // Sun + shadow frustum follow the action.
  const focusW=W(focus,0);
  this.sun.position.copy(focusW).add(new T.Vector3(55,85,35));
  this.sun.target.position.copy(focusW);
  this.renderer.render(this.scene,this.camera);
 }
 dispose(){
  this.canvas.removeEventListener('webglcontextlost',this.lostHandler);
  const geos=new Set(),mats=new Set(),texs=new Set();
  this.scene.traverse(o=>{
   if(o.isMesh||o.isInstancedMesh||o.isSprite||o.isPoints){geos.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
     if(!m)continue;mats.add(m);
     for(const v of Object.values(m))if(v?.isTexture)texs.add(v)}}
   if(o.shadow?.map)o.shadow.map.dispose();
  });
  geos.forEach(g=>g?.dispose());mats.forEach(m=>m.dispose());texs.forEach(t=>t.dispose());
  this.renderer.dispose();
 }
}
