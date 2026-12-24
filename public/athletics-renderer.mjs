// JD Athletics 3D stadium — Three.js, reusing the local bowling vendor
// bundle (lazy-loaded only when an event starts; no remote assets).
// Gameplay stays in athletics-model.mjs; this module only renders a state
// snapshot. If WebGL fails, athletics.js keeps the original 2D canvas.
import * as T from './bowling-vendor/three.module.min.js';

const LANE_W=1.22,laneX=i=>(i-3.5)*LANE_W,Z=d=>-d;
const SKIN=['#f2c49b','#c68863','#8d5524','#ffdbac','#a0663a','#6b4423','#e8b08a','#f2c49b'];
const HAIR=['#1f2937','#111827','#3b2314','#6b4423','#0f172a','#92400e','#374151','#78350f'];
const rnd=(()=>{let n=0x9e3779b9;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296}})();
function texture(w,h,paint,rx=1,ry=1){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);return t;
}
const std=(color,roughness=.65,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1});
function box(parent,mat,sx,sy,sz,x,y,z,shadow=false){
 const m=new T.Mesh(new T.BoxGeometry(sx,sy,sz),mat);m.position.set(x,y,z);
 m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
function capsule(parent,mat,r,len,x,y,z){
 const m=new T.Mesh(new T.CapsuleGeometry(r,len,4,10),mat);m.position.set(x,y,z);
 m.castShadow=true;parent.add(m);return m;
}
// Camera-facing label board (camera sits at +X, so signs face +X and read
// left-to-right toward the race direction, -Z).
function sign(parent,text,x,y,z,w=2.6,h=.62,bg='#0b1c33',fg='#ffd166'){
 const tex=texture(512,128,(c,cw,ch)=>{c.fillStyle=bg;c.fillRect(0,0,cw,ch);
  c.strokeStyle=fg;c.lineWidth=10;c.strokeRect(5,5,cw-10,ch-10);
  c.fillStyle=fg;c.font=`900 ${Math.min(64,470/(text.length*.60))}px Arial`;
  c.textAlign='center';c.textBaseline='middle';
  c.fillText(text,cw/2,ch/2+2)});
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
 m.rotation.y=Math.PI/2;m.position.set(x,y,z);parent.add(m);
 box(parent,std('#111827',.6),.08,y,.08,x,y/2,z,true); // post, ground to sign centre
 return m;
}
// Amber/black chevron warning strip laid flat over the runway.
function warningZone(parent,x,width,fromD,toD){
 const tex=texture(128,128,(c,w,h)=>{c.fillStyle='#f59e0b';c.fillRect(0,0,w,h);
  c.fillStyle='#111827';for(let i=-1;i<3;i++){c.beginPath();
   c.moveTo(i*64,h);c.lineTo(i*64+32,0);c.lineTo(i*64+64,0);c.lineTo(i*64+32,h);c.fill()}},1,(toD-fromD)/1.2);
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.92});
 const m=new T.Mesh(new T.PlaneGeometry(width,toD-fromD),mat);
 m.rotation.x=-Math.PI/2;m.position.set(x,.018,Z((fromD+toD)/2));
 m.receiveShadow=true;parent.add(m);return mat;
}
function cone(parent,x,z){
 const m=new T.Mesh(new T.ConeGeometry(.17,.46,14),std('#f97316',.55));
 m.position.set(x,.23,z);m.castShadow=true;parent.add(m);
 const band=new T.Mesh(new T.CylinderGeometry(.105,.13,.10,14),basic('#ffffff'));
 band.position.set(x,.24,z);parent.add(band);
 box(parent,std('#c2410c',.7),.34,.035,.34,x,.018,z,true);
}

// Articulated low-poly runner: jointed hips/knees/shoulders/elbows so the
// stride, blocks crouch and hurdle clearance read properly in 3D.
class Runner3D{
 constructor(kit,skin,hair,bib,opts={}){
  // The model/poses are authored facing local +Z (lean, elbow/knee bends,
  // hurdle lead leg), but the race runs toward world -Z (Z(d)=-d). Turn
  // the whole runner around so they face — and stride — down the track
  // instead of running backwards in every event.
  this.root=new T.Group();this.root.rotation.y=Math.PI;
  this.kitMat=std(kit,.55);this.skinMat=std(skin,.6);
  this.shoeMat=std(opts.shoe||'#f8fafc',.4);this.bandMat=std(opts.headband||kit,.5);
  this.gloveMat=opts.glove?std(opts.glove,.5):this.skinMat;
  this.hips=new T.Group();this.hips.position.y=.96;this.root.add(this.hips);
  const shorts=box(this.hips,std(new T.Color(kit).multiplyScalar(.55).getStyle(),.6),.34,.24,.24,0,-.04,0,true);
  shorts.geometry.translate(0,0,0);
  this.torso=new T.Group();this.torso.position.y=.06;this.hips.add(this.torso);
  const vest=capsule(this.torso,this.kitMat,.17,.34,0,.30,0);vest.scale.set(1.15,1,.78);
  const stripe=box(this.torso,basic('#ffffff'),.05,.5,.02,0,.30,.145);stripe.rotation.x=-.06;
  if(bib){
   const bt=texture(128,96,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);
    c.fillStyle='#111827';c.font='900 44px Arial';c.textAlign='center';c.fillText(bib,w/2,62)});
   const bp=new T.Mesh(new T.PlaneGeometry(.26,.19),new T.MeshBasicMaterial({map:bt}));
   bp.position.set(0,.30,.15);this.torso.add(bp); // chest, facing local +Z (race direction)
  }
  this.head=new T.Group();this.head.position.set(0,.68,0);this.torso.add(this.head);
  const skull=new T.Mesh(new T.SphereGeometry(.135,20,16),this.skinMat);
  skull.position.y=.10;skull.castShadow=true;this.head.add(skull);
  const hairM=new T.Mesh(new T.SphereGeometry(.14,20,12,0,Math.PI*2,0,Math.PI*.55),std(hair,.8));
  hairM.position.set(0,.115,-.012);this.head.add(hairM); // swept to the back of the head
  const band=new T.Mesh(new T.TorusGeometry(.135,.022,8,24),this.bandMat);
  band.rotation.x=Math.PI/2-.25;band.position.y=.15;this.head.add(band);
  const limb=(parent,x,y,r,len,mat)=>{
   const j=new T.Group();j.position.set(x,y,0);parent.add(j);
   capsule(j,mat,r,len,0,-len/2-r*.4,0);return j;
  };
  this.armL=limb(this.torso,-.24,.52,.055,.26,this.skinMat);
  this.armR=limb(this.torso,.24,.52,.055,.26,this.skinMat);
  this.foreL=limb(this.armL,0,-.34,0,0,this.skinMat);this.foreR=limb(this.armR,0,-.34,0,0,this.skinMat);
  for(const [fore] of [[this.foreL],[this.foreR]]){
   capsule(fore,this.skinMat,.045,.22,0,-.13,0);
   const hand=new T.Mesh(new T.SphereGeometry(.055,10,8),this.gloveMat);
   hand.position.y=-.30;hand.castShadow=true;fore.add(hand);
  }
  this.legL=limb(this.hips,-.11,-.10,.075,.34,this.skinMat);
  this.legR=limb(this.hips,.11,-.10,.075,.34,this.skinMat);
  this.shinL=limb(this.legL,0,-.44,0,0,this.skinMat);this.shinR=limb(this.legR,0,-.44,0,0,this.skinMat);
  for(const shin of [this.shinL,this.shinR]){
   capsule(shin,this.skinMat,.055,.32,0,-.19,0);
   const shoe=box(shin,this.shoeMat,.10,.07,.27,0,-.42,.05,true); // toe toward local +Z
   box(shin,basic('#ffd166'),.105,.025,.10,0,-.45,.13);
  }
 }
 setKit(kit,shoe,glove,headband){
  this.kitMat.color.set(kit);this.shoeMat.color.set(shoe);
  this.bandMat.color.set(headband);this.gloveMat.color.set(glove||'#f2c49b');
 }
 pose(phase,pose,speed=0){
  const sw=Math.sin(phase),sw2=Math.cos(phase);
  const amp=pose==='run'?Math.min(1,.35+speed/9):0;
  let hipY=.96,lean=.16;
  let aL=sw*1.05*amp,aR=-sw*1.05*amp,fL=-.7-Math.max(0,sw)*.7*amp,fR=-.7-Math.max(0,-sw)*.7*amp;
  let lL=-sw*1.15*amp,lR=sw*1.15*amp,sL=.25+Math.max(0,-sw2)*1.5*amp,sR=.25+Math.max(0,sw2)*1.5*amp;
  if(pose==='marks'||pose==='set'){
   hipY=pose==='set'?.72:.60;lean=1.05;
   aL=aR=.95;fL=fR=-.12;lL=-.55;lR=.85;sL=1.5;sR=.65;
  }else if(pose==='air'){ // hurdle clearance: lead leg straight, trail tucked
   hipY=1.02;lean=.42;lL=-1.25;sL=.08;lR=.75;sR=1.85;aL=-1.15;aR=.55;fL=-.2;fR=-.9;
  }else if(pose==='flight'){ // long-jump sail
   hipY=.98;lean=.05;lL=-.85;lR=-.65;sL=.25;sR=.35;aL=-2.6;aR=-2.6;fL=fR=-.15;
  }else if(pose==='throw'){
   hipY=.96;lean=.28;aR=-2.9;fR=-.1;aL=.7;lL=-.5;lR=.45;sL=.3;sR=.5;
  }
  const bob=pose==='run'?Math.abs(Math.cos(phase))*.07*amp:0;
  this.hips.position.y=hipY+bob;this.torso.rotation.x=lean;
  this.head.rotation.x=-lean*.72;
  this.armL.rotation.x=aL;this.armR.rotation.x=aR;
  this.foreL.rotation.x=fL;this.foreR.rotation.x=fR;
  this.legL.rotation.x=lL;this.legR.rotation.x=lR;
  this.shinL.rotation.x=sL;this.shinR.rotation.x=sR;
 }
}

export class AthleticsRenderer{
 constructor(canvas,onLost){
  this.canvas=canvas;this.onLost=onLost;this.eventId=null;this.camPos=new T.Vector3(11,4.5,8);
  this.look=new T.Vector3(0,1,-4);this.scoreText='';
  this.scene=new T.Scene();this.scene.background=new T.Color('#0a1a38');
  this.scene.fog=new T.Fog('#0a1a38',55,190);
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
  this.renderer.outputColorSpace=T.SRGBColorSpace;
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.camera=new T.PerspectiveCamera(50,1100/560,.1,420);
  this.buildStadium();this.buildLights();
  this.runners=[];
  for(let i=0;i<8;i++){
   const r=new Runner3D('#888888',SKIN[i],HAIR[i],i===3?'YOU':String(i<3?i+1:i));
   this.scene.add(r.root);this.runners.push(r);
  }
  this.eventGroup=new T.Group();this.scene.add(this.eventGroup);
  // Javelin + trajectory + angle guide, reused every frame.
  this.javelin=new T.Group();
  const shaft=new T.Mesh(new T.CylinderGeometry(.016,.016,2.6,8),std('#e5e7eb',.3,.6));
  shaft.rotation.x=Math.PI/2;this.javelin.add(shaft);
  const tip=new T.Mesh(new T.ConeGeometry(.035,.22,10),std('#ffd166',.3,.7));
  tip.rotation.x=-Math.PI/2;tip.position.z=-1.4;this.javelin.add(tip);
  this.javelin.visible=false;this.scene.add(this.javelin);
  const trajGeo=new T.BufferGeometry().setFromPoints(
   Array.from({length:33},()=>new T.Vector3()));
  this.traj=new T.Line(trajGeo,new T.LineDashedMaterial({color:'#ffd166',dashSize:.7,gapSize:.45,transparent:true,opacity:.85}));
  this.traj.visible=false;this.scene.add(this.traj);
  this.angleLine=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),
   new T.LineDashedMaterial({color:'#ffd166',dashSize:.35,gapSize:.25}));
  this.angleLine.visible=false;this.scene.add(this.angleLine);
  this.lostHandler=e=>{e.preventDefault();this.onLost?.()};
  canvas.addEventListener('webglcontextlost',this.lostHandler);
  this.resize();
 }
 buildLights(){
  const s=this.scene;
  s.add(new T.HemisphereLight('#bcd6ff','#4a2c1a',1.15));
  s.add(new T.AmbientLight('#93a7c9',.5));
  this.key=new T.DirectionalLight('#fff1d6',2.1);
  this.key.castShadow=true;this.key.shadow.mapSize.set(1024,1024);
  Object.assign(this.key.shadow.camera,{left:-16,right:16,top:22,bottom:-22,near:1,far:70});
  this.key.shadow.bias=-.0004;this.key.shadow.normalBias=.02;
  s.add(this.key,this.key.target);
  const fill=new T.DirectionalLight('#7dd3fc',.55);fill.position.set(18,12,10);s.add(fill);
 }
 buildStadium(){
  const s=this.scene;
  // Dusk sky dome + stars + moon.
  const skyTex=texture(64,512,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#050f2a');g.addColorStop(.55,'#14356e');g.addColorStop(.82,'#7c4a2d');g.addColorStop(1,'#2a1608');
   c.fillStyle=g;c.fillRect(0,0,w,h)});
  const sky=new T.Mesh(new T.SphereGeometry(390,24,14),
   new T.MeshBasicMaterial({map:skyTex,side:T.BackSide,fog:false}));
  sky.position.z=-120;s.add(sky);
  const starGeo=new T.BufferGeometry(),pts=[];
  for(let i=0;i<700;i++){const a=rnd()*Math.PI*2,e=.25+rnd()*1.2,r=360;
   pts.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,-120+Math.sin(a)*Math.cos(e)*r)}
  starGeo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  s.add(new T.Points(starGeo,new T.PointsMaterial({color:'#dbeafe',size:1.6,sizeAttenuation:false,fog:false,transparent:true,opacity:.8})));
  const moon=new T.Mesh(new T.CircleGeometry(13,32),basic('#fef9c3'));
  moon.position.set(-150,120,-330);moon.lookAt(0,4,0);s.add(moon);
  // Track: speckled tartan texture, lane lines, distance marks.
  const tartan=texture(512,512,(c,w,h)=>{
   c.fillStyle='#a83a26';c.fillRect(0,0,w,h);
   for(let i=0;i<9000;i++){c.fillStyle=`rgba(${rnd()<.5?'255,214,178':'70,22,12'},${.05+rnd()*.16})`;
    c.fillRect(rnd()*w,rnd()*h,2.2,1.6)}
   for(let i=0;i<26;i++){c.fillStyle='rgba(60,18,10,.10)';c.fillRect(0,rnd()*h,w,3+rnd()*9)}
  },3,90);
  const track=new T.Mesh(new T.PlaneGeometry(8*LANE_W+.6,448),
   new T.MeshStandardMaterial({map:tartan,roughness:.92}));
  track.rotation.x=-Math.PI/2;track.position.set(0,0,Z(208));track.receiveShadow=true;s.add(track);
  const grassTex=texture(256,256,(c,w,h)=>{c.fillStyle='#256b2e';c.fillRect(0,0,w,h);
   for(let i=0;i<5200;i++){c.fillStyle=`rgba(${rnd()<.5?'120,220,120':'10,60,20'},${.08+rnd()*.18})`;
    c.fillRect(rnd()*w,rnd()*h,1.6,3.4)}
   c.fillStyle='rgba(255,255,255,.05)';c.fillRect(0,0,w/2,h)},26,90);
  const grassMat=new T.MeshStandardMaterial({map:grassTex,roughness:1});
  for(const side of[-1,1]){
   const g=new T.Mesh(new T.PlaneGeometry(46,448),grassMat);
   g.rotation.x=-Math.PI/2;g.position.set(side*(4*LANE_W+23.3),-.02,Z(208));g.receiveShadow=true;s.add(g);
  }
  const lineMat=basic('#f8fafc');
  for(let i=0;i<=8;i++)box(s,lineMat,.055,.012,448,(i-4)*LANE_W,.006,Z(208));
  for(let d=0;d<=420;d+=10){
   box(s,basic('rgba(255,255,255,.55)'),8*LANE_W,.010,.09,0,.008,Z(d));
  }
  // Start line + blocks in every lane.
  box(s,lineMat,8*LANE_W,.014,.30,0,.009,0);
  const blockMat=std('#334155',.45,.5);
  for(let i=0;i<8;i++){
   box(s,blockMat,.16,.10,.42,laneX(i),.05,.34,true);
   const pad=box(s,blockMat,.20,.20,.07,laneX(i),.11,.52,true);pad.rotation.x=-.7;
   const pad2=box(s,blockMat,.20,.20,.07,laneX(i),.11,.86,true);pad2.rotation.x=-.7;
  }
  // Far grandstand: tiered decks, roof, crowd (instanced), banners.
  const deckMat=std('#1c2c47',.8),deckMat2=std('#16233a',.85),roofMat=std('#0a1626',.7,.25);
  for(let seg=0;seg<22;seg++){
   const zc=Z(seg*20-8);
   for(let tier=0;tier<3;tier++)
    box(s,tier%2?deckMat2:deckMat,7.5,1.1,20.2,-13.5-tier*2.6,1.6+tier*2.5,zc);
   const roof=box(s,roofMat,15,.35,20.2,-16.5,10.6,zc);roof.rotation.z=.10;
   box(s,basic('#ffd166'),.14,.14,20.2,-9.6,3.15,zc); // lit tier edge
  }
  const crowdGeo=new T.SphereGeometry(.17,7,6);
  const crowd=new T.InstancedMesh(crowdGeo,new T.MeshStandardMaterial({roughness:.9}),4200);
  const m4=new T.Matrix4(),col=new T.Color();let ci=0;
  for(let i=0;i<4200;i++){
   const tier=(rnd()*3)|0,d=-14+rnd()*438;
   m4.makeTranslation(-12.6-tier*2.6+(rnd()-.5)*3.4,2.45+tier*2.5+rnd()*.5,Z(d));
   crowd.setMatrixAt(ci,m4);
   col.setHSL(rnd(),.68,.38+rnd()*.34);crowd.setColorAt(ci,col);ci++;
  }
  crowd.instanceMatrix.needsUpdate=true;if(crowd.instanceColor)crowd.instanceColor.needsUpdate=true;
  this.crowd=crowd;s.add(crowd);
  // Ad boards both sides with repeating branding.
  const boardTex=texture(1024,96,(c,w,h)=>{
   const brands=[['#0b1c33','#ffd166','🏟 JD ATHLETICS'],['#7c2d12','#fff','TRACK & FIELD'],
    ['#123524','#4ade80','JD GAMES'],['#1e1b4b','#a5b4fc','⚡ 100m • HURDLES • 400m']];
   brands.forEach(([bg,fg,txt],i)=>{c.fillStyle=bg;c.fillRect(i*w/4,0,w/4,h);
    c.fillStyle=fg;c.font='900 34px Arial';c.textAlign='center';c.fillText(txt,i*w/4+w/8,60)});
  },7,1);
  const boardMat=new T.MeshBasicMaterial({map:boardTex});
  for(const side of[-1,1]){
   const b=new T.Mesh(new T.PlaneGeometry(440,1.05),boardMat);
   b.rotation.y=side<0?Math.PI/2:-Math.PI/2;
   b.position.set(side*(4*LANE_W+1.15),.55,Z(208));s.add(b);
   box(s,std('#111827',.7),.12,.12,440,side*(4*LANE_W+1.15),1.12,Z(208));
  }
  // Floodlight pylons with emissive heads (real light comes from key/fill).
  const poleMat=std('#64748b',.4,.7),headMat=basic('#fff7cc');
  for(let d=-6;d<=426;d+=54)for(const side of[-1,1]){
   const x=side*(4*LANE_W+4.6);
   const pole=new T.Mesh(new T.CylinderGeometry(.09,.13,13,8),poleMat);
   pole.position.set(x,6.5,Z(d));s.add(pole);
   box(s,std('#111827',.6),1.7,1.0,.25,x,13.2,Z(d));
   for(let r2=0;r2<2;r2++)for(let c2=0;c2<4;c2++){
    const lamp=new T.Mesh(new T.CircleGeometry(.17,14),headMat);
    lamp.position.set(x-.6+c2*.4,12.95+r2*.5,Z(d)+(side<0?.14:-.14));
    lamp.rotation.y=side<0?Math.PI/2:-Math.PI/2;s.add(lamp);
   }
  }
  // Scoreboard over the far stand near the start/finish.
  this.scoreCanvas=document.createElement('canvas');
  this.scoreCanvas.width=512;this.scoreCanvas.height=160;
  this.scoreTex=new T.CanvasTexture(this.scoreCanvas);this.scoreTex.colorSpace=T.SRGBColorSpace;
  const board=new T.Mesh(new T.PlaneGeometry(11,3.45),
   new T.MeshBasicMaterial({map:this.scoreTex}));
  board.rotation.y=Math.PI/2;board.position.set(-15.5,8.6,Z(6));s.add(board);
  box(s,std('#0b1220',.7),.3,3.8,11.6,-15.75,8.6,Z(6));
 }
 setScore(text,sub){
  const key=text+'|'+sub;if(key===this.scoreText)return;this.scoreText=key;
  const c=this.scoreCanvas.getContext('2d');
  c.fillStyle='#030a14';c.fillRect(0,0,512,160);
  c.strokeStyle='#ffd166';c.lineWidth=6;c.strokeRect(4,4,504,152);
  c.fillStyle='#ffd166';c.font='900 58px Arial';c.textAlign='center';
  c.fillText(text,256,78);
  c.fillStyle='#e2e8f0';c.font='800 34px Arial';c.fillText(sub,256,130);
  this.scoreTex.needsUpdate=true;
 }
 buildEvent(ev){
  this.eventId=ev.id;
  while(this.eventGroup.children.length){
   const o=this.eventGroup.children.pop();
   o.traverse?.(n=>{if(n.isMesh){n.geometry.dispose();
    for(const mm of Array.isArray(n.material)?n.material:[n.material])mm.dispose()}});
   this.eventGroup.remove(o);
  }
  const g=this.eventGroup;
  if(ev.type==='race'){
   // Checkered finish.
   const finTex=texture(128,32,(c,w,h)=>{for(let i=0;i<8;i++)for(let j=0;j<2;j++){
    c.fillStyle=(i+j)%2?'#111827':'#fff';c.fillRect(i*w/8,j*h/2,w/8,h/2)}});
   const fin=new T.Mesh(new T.PlaneGeometry(8*LANE_W,.75),
    new T.MeshBasicMaterial({map:finTex}));
   fin.rotation.x=-Math.PI/2;fin.position.set(0,.012,Z(ev.distance));g.add(fin);
   // Photo-finish gantry.
   const postMat=std('#1f2937',.45,.6);
   for(const side of[-1,1])box(g,postMat,.22,4.6,.22,side*(4*LANE_W+.55),2.3,Z(ev.distance),true);
   box(g,postMat,8*LANE_W+1.4,.5,.3,0,4.75,Z(ev.distance),true);
   const gantryTex=texture(1024,64,(c,w,h)=>{c.fillStyle='#0b1c33';c.fillRect(0,0,w,h);
    c.fillStyle='#ffd166';c.font='900 40px Arial';c.textAlign='center';
    c.fillText('📸 FINISH — '+ev.name.toUpperCase(),w/2,45)});
   const sign=new T.Mesh(new T.PlaneGeometry(8*LANE_W,.48),
    new T.MeshBasicMaterial({map:gantryTex}));
   sign.rotation.y=Math.PI/2;sign.position.set(4*LANE_W+.42,4.75,Z(ev.distance));g.add(sign);
  }
  if(ev.hurdles){
   // Hurdles in EVERY lane: instanced bars + legs, one fallen mesh spare.
   const n=ev.hurdles.length*8;
   const barTex=texture(128,32,(c,w,h)=>{c.fillStyle='#f8fafc';c.fillRect(0,0,w,h);
    c.fillStyle='#111827';for(let i=0;i<4;i++)c.fillRect(i*w/4,0,w/8,h)});
   this.hurdleBars=new T.InstancedMesh(new T.BoxGeometry(1.18,.16,.05),
    new T.MeshStandardMaterial({map:barTex,roughness:.5}),n);
   this.hurdleLegs=new T.InstancedMesh(new T.BoxGeometry(.055,1.02,.055),
    std('#334155',.45,.55),n*2);
   this.hurdleBars.castShadow=true;
   this.hurdleIndex=new Map();let idx=0;const m4=new T.Matrix4();
   for(const h of ev.hurdles)for(let lane=0;lane<8;lane++){
    this.hurdleIndex.set(h+':'+lane,idx);
    m4.makeTranslation(laneX(lane),.94,Z(h));this.hurdleBars.setMatrixAt(idx,m4);
    m4.makeTranslation(laneX(lane)-.52,.51,Z(h));this.hurdleLegs.setMatrixAt(idx*2,m4);
    m4.makeTranslation(laneX(lane)+.52,.51,Z(h));this.hurdleLegs.setMatrixAt(idx*2+1,m4);
    idx++;
   }
   this.hurdleBars.instanceMatrix.needsUpdate=true;
   this.hurdleLegs.instanceMatrix.needsUpdate=true;
   g.add(this.hurdleBars,this.hurdleLegs);
   this.fallenHurdle=new T.Group();
   const fb=new T.Mesh(new T.BoxGeometry(1.18,.16,.05),
    new T.MeshStandardMaterial({map:barTex,roughness:.5}));
   fb.castShadow=true;this.fallenHurdle.add(fb);
   for(const sx of[-.52,.52])box(this.fallenHurdle,std('#334155',.45,.55),.055,1.02,.055,sx,-.43,0);
   this.fallenHurdle.visible=false;g.add(this.fallenHurdle);
  }else{this.hurdleBars=null;this.fallenHurdle=null}
  this.warningMats=[];
  if(ev.type==='jump'){
   const bx=laneX(3);
   // Distinct blue runway with bright edges so the approach reads clearly.
   const runway=new T.Mesh(new T.PlaneGeometry(1.22,38),std('#1d4ed8',.85));
   runway.rotation.x=-Math.PI/2;runway.position.set(bx,.012,Z(19));
   runway.receiveShadow=true;g.add(runway);
   for(const side of[-1,1])box(g,basic('#ffffff'),.07,.016,38,bx+side*.645,.014,Z(19));
   // Pulsing chevron warning zone over the last 4m before the board.
   this.warningMats.push(warningZone(g,bx,1.22,34,37.83));
   sign(g,'⚠ BOARD AHEAD',bx-1.85,.85,Z(34),3.1,.66,'#451a03','#fbbf24');
   // Bright take-off board + red plasticine foul strip right beyond it.
   box(g,basic('#ffffff'),1.34,.07,.34,bx,.035,Z(38),true);
   box(g,basic('#ef4444'),1.34,.09,.16,bx,.045,Z(38.26),true);
   for(const side of[-1,1]){ // board edge posts + cones
    box(g,basic('#ffd166'),.09,.85,.09,bx+side*.78,.42,Z(38),true);
    cone(g,bx+side*1.05,Z(37.55));cone(g,bx+side*1.05,Z(38.55));
   }
   sign(g,'TAKE-OFF BOARD',bx-2.45,1.05,Z(38),3.6,.72,'#052e16','#4ade80');
   sign(g,'FOUL →',bx-2.45,.62,Z(39.6),2.2,.58,'#450a0a','#fca5a5');
   const sandTex=texture(256,256,(c,w,h)=>{c.fillStyle='#e8cf96';c.fillRect(0,0,w,h);
    for(let i=0;i<6000;i++){c.fillStyle=`rgba(${rnd()<.5?'255,244,205':'150,112,52'},${.1+rnd()*.2})`;
     c.fillRect(rnd()*w,rnd()*h,2,2)}
    c.strokeStyle='rgba(124,90,30,.5)';c.lineWidth=3;
    for(let i=1;i<9;i++){c.beginPath();c.moveTo(i*w/9,0);c.lineTo(i*w/9,h);c.stroke()}});
   const pit=new T.Mesh(new T.BoxGeometry(2.9,.14,9.5),
    new T.MeshStandardMaterial({map:sandTex,roughness:1}));
   pit.position.set(bx,.05,Z(43.2));pit.receiveShadow=true;g.add(pit);
   // Bright pit border so the landing area pops against the track.
   for(const side of[-1,1])box(g,basic('#ffffff'),.10,.16,9.7,bx+side*1.5,.08,Z(43.2),true);
   box(g,basic('#ffffff'),3.1,.16,.12,bx,.08,Z(48.05),true);
   sign(g,'SAND PIT',bx-2.9,.8,Z(43.2),2.6,.62);
   for(let d=40;d<=48;d+=2) // distance markers beside the pit
    sign(g,(d-38)+'m',bx-2.35,.34,Z(d),.95,.5);
  }
  if(ev.type==='throw'){
   const bx=laneX(3);
   // Distinct runway + pulsing warning zone before the foul line.
   const runway=new T.Mesh(new T.PlaneGeometry(1.22,35),std('#1d4ed8',.85));
   runway.rotation.x=-Math.PI/2;runway.position.set(bx,.012,Z(17.5));
   runway.receiveShadow=true;g.add(runway);
   for(const side of[-1,1])box(g,basic('#ffffff'),.07,.016,35,bx+side*.645,.014,Z(17.5));
   this.warningMats.push(warningZone(g,bx,1.22,31,34.8));
   sign(g,'⚠ LINE AHEAD',bx-1.85,.85,Z(31),3.1,.66,'#451a03','#fbbf24');
   // Thick bright foul line across every lane + red strip beyond it.
   box(g,basic('#ffffff'),8*LANE_W,.05,.34,0,.025,Z(35),true);
   box(g,basic('#ef4444'),8*LANE_W,.055,.20,0,.028,Z(35.28),true);
   for(const side of[-1,1]){
    box(g,basic('#ffd166'),.10,1.0,.10,side*(4*LANE_W+.25),.5,Z(35),true);
    cone(g,bx+side*1.05,Z(34.5));cone(g,bx+side*1.05,Z(35.65));
   }
   sign(g,'FOUL LINE',bx-2.6,1.05,Z(35),3.2,.72,'#450a0a','#fca5a5');
   sign(g,'DO NOT CROSS',bx-2.6,.60,Z(36.8),3.2,.58,'#450a0a','#ffffff');
   // Shaded landing sector + bright yellow sector lines fanning out.
   const sectorGeo=new T.BufferGeometry().setFromPoints([
    new T.Vector3(bx,.006,Z(35)),new T.Vector3(bx-15.2,.006,Z(130)),
    new T.Vector3(bx+15.2,.006,Z(130))]);
   sectorGeo.setIndex([0,1,2]);sectorGeo.computeVertexNormals();
   const sector=new T.Mesh(sectorGeo,
    new T.MeshBasicMaterial({color:'#22c55e',transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide}));
   g.add(sector);
   for(const a of[-.16,.16]){
    const len=95,line=box(g,basic('#ffd166'),.14,.02,len,
     bx+Math.sin(a)*len/2,.014,Z(35)-Math.cos(a)*len/2);
    line.rotation.y=a;
   }
   for(let d=50;d<=120;d+=10){
    box(g,basic('#ffffff'),7,.016,.16,bx,.012,Z(d));
    sign(g,(d-35)+'m',bx-4.6,.42,Z(d),1.25,.56);
   }
  }
 }
 resize(){
  const {width,height}=this.canvas.getBoundingClientRect();
  if(width<2||height<2)return false;
  this.renderer.setSize(Math.round(width),Math.round(height),false);
  this.camera.aspect=width/height;
  this.camera.fov=this.camera.aspect<.9?58:50;
  this.camera.updateProjectionMatrix();return true;
 }
 // state: {ev,phase,player:{pos,speed,airborne,kit,shoe,glove,headband},
 // rivals:[{pos,color,air}],fallen:Set,flight,angle,angleWindow,clockText,scoreSub}
 frame(st){
  if(st.ev.id!==this.eventId)this.buildEvent(st.ev);
  this.resize();
  const ev=st.ev,startPhase=['marks','set','resetting'].includes(st.phase);
  const pose=startPhase?(st.phase==='resetting'?'run':st.phase):'run';
  // Rivals (hidden in field events, as in the 2D view).
  st.rivals.forEach((rv,i)=>{
   const lane=i<3?i:i+1,r=this.runners[lane];
   r.root.visible=ev.type==='race';
   if(!r.root.visible)return;
   r.kitMat.color.set(rv.color);
   const lift=rv.air?Math.sin(Math.min(1,Math.max(0,rv.airT??0))*Math.PI)*.78:0;
   r.root.position.set(laneX(lane),lift,Z(Math.max(0,rv.pos)));
   r.pose(rv.pos*2.35,rv.air?'air':pose,rv.speed??8);
  });
  // Player.
  const p=st.player,me=this.runners[3];
  me.root.visible=true;me.setKit(p.kit,p.shoe,p.glove,p.headband);
  let px=laneX(3),py=p.airborne?.62:0,pz=Z(Math.max(0,p.pos)),pPose=pose;
  if(p.airborne)pPose='air';
  if(st.phase==='flight'&&st.flight){
   const f=st.flight;
   if(ev.type==='jump'){
    const d=f.from+(38-f.from+f.dist)*f.t;
    pz=Z(d);py=Math.sin(f.t*Math.PI)*1.55;pPose='flight';
   }else pPose='throw';
  }
  me.root.position.set(px,py,pz);
  me.pose(p.pos*2.35,pPose,p.speed);
  // Fallen player hurdle.
  if(this.fallenHurdle){
   const fallen=[...st.fallen].pop();
   if(fallen!=null&&this.hurdleBars){
    const m4=new T.Matrix4();m4.makeScale(0,0,0);
    for(const h of st.fallen)this.hurdleBars.setMatrixAt(this.hurdleIndex.get(h+':3'),m4);
    this.hurdleBars.instanceMatrix.needsUpdate=true;
    this.fallenHurdle.visible=true;
    // Knocked forward, in the race direction (-Z): bar lands ahead of the
    // hurdle line, legs trail back toward the runner.
    this.fallenHurdle.position.set(laneX(3),.10,Z(fallen)-.55);
    this.fallenHurdle.rotation.x=-1.35;
   }else this.fallenHurdle.visible=false;
  }
  // Javelin flight + trajectory.
  const showJav=ev.type==='throw'&&(st.phase==='flight'||st.phase==='angle');
  this.javelin.visible=!!showJav;this.traj.visible=ev.type==='throw'&&st.phase==='flight';
  if(showJav&&st.flight){
   const f=st.flight,d=35+f.dist*f.t,h=1.9+Math.sin(f.t*Math.PI)*Math.min(16,f.dist*.20);
   this.javelin.position.set(laneX(3),h,Z(d));
   this.javelin.rotation.x=(.5-f.t)*.9; // nose (-Z tip) up early, down late
   const pos=this.traj.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){
    const t=i/(pos.count-1);
    pos.setXYZ(i,laneX(3),1.9+Math.sin(t*Math.PI)*Math.min(16,f.dist*.20),Z(35+f.dist*t));
   }
   pos.needsUpdate=true;this.traj.computeLineDistances();
  }else if(showJav){
   this.javelin.position.set(laneX(3),1.85,Z(p.pos+.4));
   this.javelin.rotation.x=.5; // held nose-up, pointing down the runway
  }
  // Angle guide: dashed line at current angle, green window wedge lines.
  this.angleLine.visible=st.phase==='angle';
  if(st.phase==='angle'){
   const a=st.angle*Math.PI/180,pos=this.angleLine.geometry.attributes.position;
   pos.setXYZ(0,laneX(3),1.5,Z(p.pos));
   pos.setXYZ(1,laneX(3),1.5+Math.sin(a)*7,Z(p.pos)-Math.cos(a)*7);
   pos.needsUpdate=true;this.angleLine.computeLineDistances();
  }
  // Crowd bounce + scoreboard + pulsing field-event warning zones.
  this.crowd.position.y=Math.sin(performance.now()/280)*(st.phase==='running'||st.phase==='photo'?.07:.025);
  for(const m of this.warningMats??[])m.opacity=.72+.28*Math.sin(performance.now()/190);
  this.setScore(st.clockText,st.scoreSub);
  // Broadcast tracking camera: side-on, slightly ahead of the player.
  const focusD=st.phase==='flight'&&ev.type==='throw'&&st.flight
   ?35+st.flight.dist*st.flight.t*.72:p.pos;
  const camD=startPhase?-2:Math.max(-2,focusD-7.5);
  const target=new T.Vector3(11.8,4.4,Z(camD));
  const look=new T.Vector3(-.4,1.05,Z(Math.max(2,focusD+5.5)));
  const k=startPhase?.12:.16;
  this.camPos.lerp(target,k);this.look.lerp(look,k);
  this.camera.position.copy(this.camPos);this.camera.lookAt(this.look);
  // Key light + shadow frustum follow the action.
  this.key.position.set(14,22,Z(focusD-6));
  this.key.target.position.set(0,0,Z(focusD+4));
  this.renderer.render(this.scene,this.camera);
 }
 dispose(){
  this.canvas.removeEventListener('webglcontextlost',this.lostHandler);
  const geos=new Set(),mats=new Set(),texs=new Set();
  this.scene.traverse(o=>{
   if(o.isMesh||o.isInstancedMesh){geos.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
     mats.add(m);for(const v of Object.values(m))if(v?.isTexture)texs.add(v)}}
   if(o.shadow?.map)o.shadow.map.dispose();
  });
  geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());texs.forEach(t=>t.dispose());
  this.renderer.dispose();
 }
}
