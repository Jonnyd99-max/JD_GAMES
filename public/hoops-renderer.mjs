// Real-time 3D courts; local Three.js, generated physically lit textures and geometry.
import * as T from './bowling-vendor/three.module.min.js';
import {BALL_R,RIM_Y,RIM_R,fullBodyCamera} from './hoops-model.mjs';
const rnd=(()=>{let seed=21817;return()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})();
const mat=(color,roughness=.64,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const plain=(color)=>new T.MeshBasicMaterial({color});
const V=(x,y,z)=>new T.Vector3(x,y,z);
function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function mesh(parent,geo,m,x=0,y=0,z=0){const o=new T.Mesh(geo,m);o.position.set(x,y,z);parent.add(o);return o}
function box(p,m,w,h,d,x,y,z){return mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
function cylinder(p,m,r1,r2,len,a,b){const o=mesh(p,new T.CylinderGeometry(r1,r2,len,12),m);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());return o}
function path(p,m,points,r=.014,res=32){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points),res,r,6,false),m)}
function line(p,color,points,opacity=1){const geo=new T.BufferGeometry().setFromPoints(points);const l=new T.Line(geo,new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));p.add(l);return l}
function asphalt(indoor){
 return texture(1024,1024,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,indoor?'#734c35':'#263c45');g.addColorStop(1,indoor?'#a57548':'#132d38');c.fillStyle=g;c.fillRect(0,0,w,h);
  if(indoor){for(let i=0;i<75;i++){c.fillStyle='rgba(20,12,5,'+(rnd()*.12)+')';c.fillRect(i*w/75,0,1.4,h);for(let j=0;j<3;j++){c.fillRect(i*w/75,rnd()*h,w/75,1)}}}
  for(let i=0;i<26000;i++){const x=rnd()*w,y=rnd()*h,r=rnd()*1.8;c.fillStyle=rnd()>.5?'rgba(255,255,255,.035)':'rgba(0,0,0,.05)';c.fillRect(x,y,r,r)}
  // Proportions correspond to a 16 x 15 m half-court, baseline at z=-1.
  const X=x=>w/2+x*w/16,Y=z=>(z+1)*h/15;
  c.fillStyle=indoor?'#3a4355':'#1c4e65';c.fillRect(X(-2.45),Y(-1),X(2.45)-X(-2.45),Y(4.8)-Y(-1));
  c.strokeStyle='#e1e8dd';c.lineWidth=3.5;c.strokeRect(X(-7.5),Y(-.9),X(7.5)-X(-7.5),Y(13.3)-Y(-.9));
  c.strokeRect(X(-2.45),Y(-.9),X(2.45)-X(-2.45),Y(4.8)-Y(-.9));
  c.beginPath();c.ellipse(X(0),Y(4.8),1.8*w/16,1.8*h/15,0,0,Math.PI*2);c.stroke();
  c.beginPath();c.ellipse(X(0),Y(0),6.2*w/16,6.2*h/15,0,0,Math.PI);c.stroke();
  c.beginPath();c.ellipse(X(0),Y(0),1.3*w/16,1.3*h/15,0,0,Math.PI);c.stroke();
  c.beginPath();c.moveTo(X(-6.2),Y(-.9));c.lineTo(X(-6.2),Y(0));c.moveTo(X(6.2),Y(-.9));c.lineTo(X(6.2),Y(0));c.stroke();
  for(const x of [.14,.86]){const halo=c.createRadialGradient(x*w,h*.08,5,x*w,h*.18,w*.59);halo.addColorStop(0,'rgba(255,220,170,.18)');halo.addColorStop(.48,'rgba(160,212,228,.065)');halo.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=halo;c.fillRect(0,0,w,h);}
  for(let i=0;i<600;i++){const x=rnd()*w,y=rnd()*h;c.strokeStyle='rgba(2,12,18,.10)';c.lineWidth=.4;c.beginPath();c.moveTo(x,y);c.lineTo(x+rnd()*10-5,y+rnd()*6-3);c.stroke()}
  c.save();c.translate(X(0),Y(9.8));c.font='italic 900 100px Arial';c.textAlign='center';c.fillStyle='rgba(225,237,243,.17)';c.fillText('JD',0,0);c.font='900 28px Arial';c.letterSpacing='5px';c.fillText('STREET HOOPS',0,35);c.restore();
 });
}
function ballTextures(){
 const colour=texture(1024,512,(c,w,h)=>{
  c.fillStyle='#e5e0d6';c.fillRect(0,0,w,h);
  for(let i=0;i<29000;i++){let x=rnd()*w,y=rnd()*h;let v=180+Math.floor(rnd()*55);c.fillStyle='rgb('+v+','+v+','+v+')';c.beginPath();c.arc(x,y,.65+rnd()*.85,0,Math.PI*2);c.fill()}
  c.strokeStyle='#22262b';c.lineWidth=9;
  for(const x of [w*.25,w*.75]){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}
  c.beginPath();c.moveTo(0,h*.5);c.lineTo(w,h*.5);c.stroke();
  for(const direction of [-1,1]){c.beginPath();for(let x=0;x<=w;x+=4){const y=h*.5+direction*Math.sin(x/w*Math.PI*2)*h*.32;x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
  c.fillStyle='#303030';c.font='italic 900 51px Arial';c.textAlign='center';c.fillText('JD',w*.125,h*.32);c.font='bold 15px Arial';c.fillText('OFFICIAL GAME BALL',w*.125,h*.38);
 });
 const bump=texture(512,256,(c,w,h)=>{c.fillStyle='#777';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){c.fillStyle='rgba(255,255,255,.32)';c.beginPath();c.arc(x+rnd(),y+rnd(),1.1,0,6.283);c.fill()}});
 return {colour,bump};
}
// The faces and toe boxes point along local -Z. Positive X rotation
// moves a downward limb forward; elbows bend only in that direction.
export function armPose(side,p,defend=false,step=0,dribble=false,jump=0,idle=false){
 if(idle)return {upper:.035,elbow:.14,spread:side*.08};
 if(defend)return {upper:.40+jump*2.12,elbow:.76-jump*.40,spread:side*(.50-jump*.27)};
 if(dribble)return side===1?{upper:.40+Math.sin(step*8.5)*.18,elbow:.38,spread:side*.15}:{upper:.16-Math.sin(step*8.5)*.24,elbow:.52,spread:side*.13};
 return {upper:.38+1.91*p,elbow:.92-.60*p,spread:side*(.16-.08*p)};
}
function person(parent,skin,kit,shoe,name){
 const group=new T.Group();parent.add(group);
 const skinM=mat(skin,.8),shirt=mat(kit,.86),shorts=mat('#172330',.83),shoes=mat(shoe,.61),sole=mat('#fcfcf4',.67),hair=mat('#211713',.82);
 // Tapered fabric torso and rounded shoulders, anatomically proportioned limbs.
 const torso=mesh(group,new T.LatheGeometry([new T.Vector2(0,-.28),new T.Vector2(.185,-.27),new T.Vector2(.216,-.12),new T.Vector2(.25,.08),new T.Vector2(.255,.17),new T.Vector2(.20,.25),new T.Vector2(.082,.29),new T.Vector2(0,.29)],28),shirt,0,1.3,0);torso.scale.z=.65;
 const trim=mat('#c5d6df',.8);const collar=mesh(group,new T.TorusGeometry(.10,.012,9,24),trim,0,1.583,0);collar.rotation.x=Math.PI/2;
 const hip=mesh(group,new T.CapsuleGeometry(.181,.11,5,14),shorts,0,.95,0);hip.scale.z=.84;
 const neck=mesh(group,new T.CylinderGeometry(.078,.086,.13,12),skinM,0,1.62,0);
 const head=mesh(group,new T.SphereGeometry(.145,28,24),skinM,0,1.78,0);head.scale.set(.91,1.13,.94);
 const faceDark=mat('#332521',.94);
 for(const side of [-1,1]){
  const eye=mesh(group,new T.SphereGeometry(.018,10,8),mat('#d8c8ab',.8),side*.052,1.803,-.128);eye.scale.set(1.4,.55,.38);
  mesh(group,new T.SphereGeometry(.009,10,8),faceDark,side*.052,1.804,-.136);
  const brow=box(group,faceDark,.043,.009,.008,side*.051,1.826,-.128);
 }
 const nose=mesh(group,new T.SphereGeometry(.026,12,8),skinM,0,1.773,-.139);nose.scale.set(.65,1.1,.8);
 const mouth=box(group,faceDark,.045,.006,.006,0,1.739,-.132);
 const hairCap=mesh(group,new T.SphereGeometry(.149,28,18,0,Math.PI*2,0,Math.PI*.54),hair,0,1.805,0);hairCap.scale.set(.94,1.13,.97);
 const legs=[];
 for(const side of [-1,1]){
  mesh(group,new T.SphereGeometry(.044,10,8),skinM,side*.13,1.76,0);
  const leg=new T.Group();leg.position.set(side*.128,.98,0);group.add(leg);legs.push({leg,side});
  cylinder(leg,shorts,.109,.122,.34,V(0,0,0),V(side*.012,-.34,0));
  cylinder(leg,skinM,.073,.085,.47,V(side*.012,-.34,0),V(side*.012,-.81,0));mesh(leg,new T.SphereGeometry(.079,16,12),skinM,side*.012,-.35,0);
  // High-top construction with a sculpted heel, toe box, midsole, tongue and laces.
  const foot=mesh(leg,new T.CapsuleGeometry(.092,.16,6,18),shoes,side*.012,-.86,-.088);foot.rotation.x=Math.PI/2;
  const heel=mesh(leg,new T.CapsuleGeometry(.079,.11,6,16),shoes,side*.012,-.76,.018);heel.scale.z=.78;
  const outsole=mesh(leg,new T.CapsuleGeometry(.088,.17,5,16),sole,side*.012,-.934,-.09);outsole.rotation.x=Math.PI/2;outsole.scale.z=.35;
  for(let j=0;j<4;j++)box(leg,sole,.119,.010,.013,side*.012,-.816+j*.011,-.145+j*.028);
  const tongue=box(leg,shoes,.095,.110,.045,side*.012,-.785,-.049);
  cylinder(leg,sole,.061,.065,.13,V(side*.012,-.77,0),V(side*.012,-.64,0));
 }
 const arms=[];
 for(const side of [-1,1]){
  const arm=new T.Group();arm.position.set(side*.235,1.48,0);group.add(arm);
  mesh(arm,new T.SphereGeometry(.099,12,10),shirt);
  cylinder(arm,skinM,.077,.061,.30,V(0,0,0),V(side*.045,-.31,-.01));
  const fore=new T.Group();fore.position.set(side*.045,-.31,-.01);arm.add(fore);mesh(fore,new T.SphereGeometry(.062,16,12),skinM);
  cylinder(fore,skinM,.057,.041,.27,V(0,0,0),V(0,-.27,0));
  mesh(fore,new T.SphereGeometry(.055,12,8),skinM,0,-.30,-.012);arms.push({arm,fore,side});
 }
 // Jersey number and name are a local cloth decal.
 const jersey=texture(256,256,(c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#fff';c.font='bold 26px Arial';c.textAlign='center';c.fillText(name,128,48);c.font='900 138px Arial';c.fillText(name==='JD'?'23':'11',128,177)});
 const badge=mesh(group,new T.PlaneGeometry(.30,.30),new T.MeshBasicMaterial({map:jersey,transparent:true,depthWrite:false}),0,1.30,.166);
 const front=mesh(group,new T.PlaneGeometry(.26,.28),new T.MeshBasicMaterial({map:jersey,transparent:true,depthWrite:false}),0,1.30,-.166);front.rotation.y=Math.PI;
 return {group,shirt,shoes,arms,legs,pose(p,defend=false,step=0,dribble=false,jump=0,idle=false){
  const stride=dribble?Math.sin(step*8.5):0;
  for(const l of legs)l.leg.rotation.x=l.side*stride*.40-jump*.16;
  for(const a of arms){const angles=armPose(a.side,p,defend,step,dribble,jump,idle);a.arm.rotation.z=angles.spread;
   a.arm.rotation.x=angles.upper;a.fore.rotation.x=angles.elbow}
 }};
}
export class HoopsRenderer{
 constructor(canvas,onLost,court=0){
  this.canvas=canvas;this.onLost=onLost;this.disposed=false;this.lost=e=>{e.preventDefault();if(!this.disposed)onLost?.()};
  this.renderer=new T.WebGLRenderer({canvas,antialias:(window.devicePixelRatio||1)<2,powerPreference:'default'});canvas.addEventListener('webglcontextlost',this.lost);
  this.renderer.setPixelRatio(Math.min(1.25,window.devicePixelRatio||1));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.13;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(46,1,.1,160);
  this.look=V(0,2,0);this.cam=V(0,3.2,10);this.currentCourt=-1;try{this.setup(court);this.resize()}catch(e){this.dispose();throw e}
 }
 setup(court){
  if(this.currentCourt===court)return;
  if(this.currentCourt>=0)this.clearScene();
  this.currentCourt=court;this.snap=true;const s=this.scene,indoor=court>=2,arena=court===3;
  const sky=court===0?'#b2786d':court===1?'#0b1a32':'#131e34';s.background=new T.Color(sky);s.fog=new T.FogExp2(sky,indoor?.028:.018);
  s.add(new T.HemisphereLight(court===0?'#ffdbc2':'#b1ceff','#293941',1.45));
  const key=new T.DirectionalLight(court===0?'#ffce94':'#e2ecff',3.5);key.position.set(-6,10,7);s.add(key);key.castShadow=true;key.shadow.mapSize.set((window.devicePixelRatio||1)>1.5?512:1024,(window.devicePixelRatio||1)>1.5?512:1024);Object.assign(key.shadow.camera,{left:-9,right:9,top:10,bottom:-10,near:.5,far:28});key.shadow.bias=-.0005;
  const fill=new T.DirectionalLight(court===0?'#a8d7ff':'#82bfff',1.1);fill.position.set(6,7,-4);s.add(fill);
  const floor=mesh(s,new T.PlaneGeometry(16,15),new T.MeshStandardMaterial({map:asphalt(indoor),roughness:indoor?.48:.86}),0,0,6.5);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  box(s,mat('#17262e'),22,.18,21,0,-.11,6);
  // Backboard, painted steel, actual 18-inch rim and knotted wire net.
  const steel=mat('#303d49',.32,.62),orange=mat('#f05421',.38,.3),white=mat('#e6f0ec',.48);
  box(s,steel,.20,3.94,.24,0,1.97,-1.25);
  box(s,steel,.19,.16,.86,0,3.36,-.84);
  box(s,mat('#172535',.38),.43,1.5,.43,0,.75,-1.25);
  const back=box(s,new T.MeshPhysicalMaterial({color:'#d1e3e7',roughness:.22,metalness:.05,transparent:true,opacity:.64,depthWrite:false}),1.83,1.06,.065,0,3.43,-.43);
  const frame=mat('#d7e7e9',.34,.30);
  for(const x of [-.92,.92])box(s,frame,.045,1.11,.085,x,3.43,-.43);
  for(const y of [2.88,3.98])box(s,frame,1.89,.045,.085,0,y,-.43);
  for(const x of [-.295,.295])box(s,white,.032,.45,.025,x,3.30,-.385);
  for(const y of [3.075,3.525])box(s,white,.61,.028,.025,0,y,-.385);
  box(s,orange,.25,.07,.17,0,RIM_Y,-.32);
  const rim=mesh(s,new T.TorusGeometry(RIM_R,.018,12,64),orange,0,RIM_Y,0);rim.rotation.x=Math.PI/2;rim.castShadow=true;
  const net=new T.Group();net.position.set(0,RIM_Y,0);s.add(net);this.net=net;
  const cord=mat('#f7f3df',.84),netPos=[],netNorm=[],netIndices=[];
  const appendNet=g=>{const ps=g.attributes.position.array,ns=g.attributes.normal.array,offset=netPos.length/3;for(const v of ps)netPos.push(v);for(const v of ns)netNorm.push(v);for(const index of g.index.array)netIndices.push(index+offset);g.dispose()};
  for(let i=0;i<16;i++){
   for(const direction of [-1,1]){
    const pts=[];for(let j=0;j<5;j++){const f=j/4,a=i*Math.PI/8+direction*f*Math.PI/4,r=RIM_R*(1-.40*f);pts.push(V(Math.cos(a)*r,-f*.43,Math.sin(a)*r))}
    appendNet(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.0055,5,false));
   }
  }
  for(let j=0;j<4;j++){const f=j/3;const loop=new T.TorusGeometry(RIM_R*(1-.40*f),.004,5,48);loop.rotateX(Math.PI/2);loop.translate(0,-f*.43,0);appendNet(loop)}
  const netGeo=new T.BufferGeometry();netGeo.setAttribute('position',new T.Float32BufferAttribute(netPos,3));netGeo.setAttribute('normal',new T.Float32BufferAttribute(netNorm,3));netGeo.setIndex(netIndices);mesh(net,netGeo,cord);
  // Street court fencing: line segments (one draw call), detailed street skyline.
  const fenceMat=mat('#222c38',.48,.6),positions=[];
  for(const z of [-2.4,14.7])for(let x=-9;x<=9.1;x+=3)box(s,fenceMat,.075,3.2,.075,x,1.6,z);
  for(const x of [-9,9])for(let z=-2.4;z<15;z+=3)box(s,fenceMat,.075,3.2,.075,x,1.6,z);
  function fence(ax,az,bx,bz){
   const len=Math.hypot(bx-ax,bz-az),ux=(bx-ax)/len,uz=(bz-az)/len;
   for(let i=-3;i<len+3;i+=.27)for(const dir of [-1,1]){
    const low=Math.max(0,dir>0?-i:i-len),high=Math.min(3,dir>0?len-i:i);if(high<=low)continue;
    positions.push(ax+ux*(i+dir*low),.08+low,az+uz*(i+dir*low),ax+ux*(i+dir*high),.08+high,az+uz*(i+dir*high))
   }
   cylinder(s,fenceMat,.043,.043,len,V(ax,3.1,az),V(bx,3.1,bz));cylinder(s,fenceMat,.035,.035,len,V(ax,.10,az),V(bx,.10,bz));
  }
  if(!indoor){fence(-9,-2.4,9,-2.4);fence(-9,-2.4,-9,15);fence(9,-2.4,9,15);
   const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));s.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color:'#63727b',transparent:true,opacity:.45})));
  }
  const wallMat=mat(indoor?'#29344a':'#514545',.9);
  box(s,wallMat,22,1.25,.42,0,.625,-3.3);
  const ad=texture(1024,128,(c,w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#14252f');g.addColorStop(.5,'#103752');g.addColorStop(1,'#152330');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#ff9b4f';c.font='italic 900 65px Arial';c.textAlign='center';c.fillText('JD  /  STREET HOOPS',w/2,85);c.fillStyle='#c7e5f4';c.font='bold 20px Arial';c.fillText('OWN THE COURT',w/2,114)});
  const sign=mesh(s,new T.PlaneGeometry(8.3,1.04),new T.MeshBasicMaterial({map:ad}),0,.69,-3.065);
  // Background tower and window arrays, instanced to keep mobile draw calls low.
  const buildings=[],windows=[];
  if(!indoor){
   for(let i=0;i<19;i++){
    const x=(i-9)*3.2+(rnd()-.5),h=3+rnd()*15,z=-8-rnd()*12,w=2.2+rnd()*1.9,d=2.0+rnd()*2;
    buildings.push([x,h/2,z,w,h,d,i]);
    for(let y=1;y<h-.2;y+=.8)for(let xx=-w/2+.3;xx<w/2-.2;xx+=.63)if(rnd()>.35)windows.push([x+xx,y,z+d/2+.012, .28,.41,.02]);
   }
  }else{
   for(let tier=0;tier<5;tier++){box(s,mat('#222c40'),25,.46,1.3,0,.35+tier*.54,-5.4-tier*.72);for(let x=-12;x<12;x+=.65)windows.push([x,.72+tier*.54,-4.82-tier*.72,.45,.39,.20])}
   box(s,mat(arena?'#11182c':'#202c32'),28,12,.5,0,6,-11);
   if(arena){for(let x=-10;x<11;x+=4){box(s,plain('#66c6fa'),2.35,.11,.08,x,4.6,-9.6);box(s,mat('#374967'),2.0,.75,.14,x,5.05,-9.7)}}
   for(let x=-12;x<13;x+=4)box(s,steel,.22,12,.22,x,6,-10.65);
  }
  const inst=(items,material,colour)=>{if(!items.length)return;const o=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material,items.length),d=new T.Object3D();items.forEach((v,i)=>{d.position.set(...v.slice(0,3));d.scale.set(...v.slice(3,6));d.updateMatrix();o.setMatrixAt(i,d.matrix);o.setColorAt(i,new T.Color(colour(i)))});s.add(o)};
  if(!indoor){
   const url=new URL('hoops-skyline.webp',import.meta.url);url.search=new URL(import.meta.url).search;
   this.backdropReady=false;
   const matte=mesh(s,new T.PlaneGeometry(49,32.67),new T.MeshBasicMaterial({color:court===1?'#abb9d2':'#ffffff',fog:false,toneMapped:false}),0,6.5,-17.5);
   matte.material.depthWrite=false;matte.renderOrder=-2;matte.visible=false;
   const imageMap=new T.TextureLoader().load(url.href,tex=>{if(!this.disposed&&matte.parent){tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;matte.visible=true;matte.material.needsUpdate=true;this.backdropReady=true}else tex.dispose()},undefined,()=>{this.backdropReady=true});
   matte.material.map=imageMap;
  }else{
   inst(buildings,mat('#ffffff',.92),i=>['#2a3646','#354250','#4d4650','#3b4150'][i%4]);
   inst(windows,new T.MeshBasicMaterial(),i=>['#ffc877','#93b4cc','#b1a37d','#5c7086'][i%4]);
  }
  // Floodlight gantries with bright illuminated panels, warm/cool pools.
  for(const x of [-7.9,7.9]){
   box(s,steel,.14,6.9,.14,x,3.45,-2);
   box(s,steel,1.3,.12,.17,x,6.78,-2);
   for(let j=-1;j<=1;j++){box(s,steel,.39,.33,.22,x+j*.42,6.70,-1.92);box(s,plain('#fff4d7'),.34,.26,.03,x+j*.42,6.70,-1.78)}
  }
  for(const x of [-6.5,6.5]){box(s,mat('#41494e'),1.75,.12,.55,x,.47,-1.85);for(const xx of [-.65,.65])box(s,steel,.10,.47,.10,x+xx,.23,-1.85)}
  const tx=ballTextures();this.ballMat=new T.MeshStandardMaterial({color:'#e48436',map:tx.colour,bumpMap:tx.bump,bumpScale:.006,roughness:.56});
  this.ball=mesh(s,new T.SphereGeometry(BALL_R,36,24),this.ballMat);this.ball.castShadow=true;
  this.player=person(s,'#a97757','#efefeb','#e5e8ec','JD');this.opponent=person(s,'#916248','#234c70','#e1e0d4','RIVAL');
  for(const o of [this.player,this.opponent])o.group.traverse(m=>{if(m.isMesh)m.castShadow=true});
  this.marker=mesh(s,new T.TorusGeometry(.35,.028,8,48),plain('#46e3b1'));this.marker.rotation.x=Math.PI/2;this.marker.position.y=.028;
 }
 setCosmetics(ball,kit,shoes){this.ballMat.color.set(ball);this.player.shirt.color.set(kit);this.player.shoes.color.set(shoes)}
 resize(){const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(this.disposed||!w||!h)return;if(this.width===w&&this.height===h)return;this.width=w;this.height=h;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.fov=fullBodyCamera({x:0,z:6.6},w/h).fov;this.snap=true;this.camera.updateProjectionMatrix()}
 draw(state){
  if(this.disposed||this.renderer.getContext().isContextLost())throw new Error('Court graphics context lost');
  const {spot,ball,flight=0,pose=0,defender,opponentShot=false,netPulse=0,step=0,dribble=false,jump=0,guardJump=0,guard=null,playerAt=null}=state;
  const player=playerAt||(!opponentShot?spot:guard||{x:spot.x*.82,z:spot.z-1});
  this.player.group.position.set(player.x,opponentShot?guardJump:jump,player.z+.08);
  this.player.group.rotation.y=opponentShot?Math.atan2(player.x-spot.x,player.z-spot.z):Math.atan2(spot.x,spot.z);
  this.player.pose(pose,opponentShot,step,dribble&&!opponentShot,opponentShot?guardJump:jump);
  const rival=opponentShot?spot:defender||{x:spot.x*.70,z:spot.z*.69};
  this.opponent.group.visible=!!defender||opponentShot;
  this.opponent.group.position.set(rival.x,opponentShot?jump*.55:0,rival.z);
  this.opponent.group.rotation.y=opponentShot?Math.atan2(spot.x,spot.z):Math.atan2(rival.x-player.x,rival.z-player.z);
  this.opponent.pose(opponentShot?pose:0,!opponentShot,step,dribble&&opponentShot,jump);
  this.player.group.visible=true;
  this.ball.position.set(ball.x,ball.y,ball.z);this.ball.rotation.x=flight*5;this.ball.rotation.z=flight*2;
  this.net.scale.set(1+netPulse*.17,1+netPulse*.08,1+netPulse*.17);
  this.marker.position.x=spot.x;this.marker.position.z=spot.z;
  const dist=Math.max(.01,Math.hypot(player.x,player.z)),nx=player.x/dist,nz=player.z/dist;
  const framing=fullBodyCamera(player,this.camera.aspect);
  const cam=V(...framing.position),look=V(...framing.target);
  // Keep feet in frame at rest; a restrained tracking move follows the ball
  // only during flight without switching to a close-up of the head.
  if(flight>0){const follow=Math.min(1,flight*.45);cam.lerp(V(ball.x+nx*5.0+nz*1.2,Math.max(3.5,ball.y+.5),ball.z+nz*5.6-nx*1.2),follow*.30);look.lerp(V(ball.x*.48,Math.max(1.58,Math.min(3.4,ball.y*.64)),ball.z*.48),follow*.35)}
  if(this.snap){this.cam.copy(cam);this.look.copy(look);this.snap=false}else{this.cam.lerp(cam,.30);this.look.lerp(look,.33)}this.camera.position.copy(this.cam);this.camera.lookAt(this.look);this.renderer.render(this.scene,this.camera);
 }
 clearScene(){const g=new Set(),m=new Set(),textures=new Set();this.scene.traverse(o=>{if(o.shadow)o.shadow.dispose();if(o.isInstancedMesh)o.dispose();if(o.geometry)g.add(o.geometry);if(o.material)for(const a of Array.isArray(o.material)?o.material:[o.material]){m.add(a);for(const v of Object.values(a))if(v?.isTexture)textures.add(v)}});for(const x of g)x.dispose();for(const x of m)x.dispose();for(const x of textures)x.dispose();this.scene.clear()}
 dispose(){if(this.disposed)return;this.disposed=true;this.canvas.removeEventListener('webglcontextlost',this.lost);try{this.clearScene()}finally{this.renderer.dispose();try{this.renderer.forceContextLoss()}catch{}}}
}

// A dedicated, rotatable full-body dressing-room view. Shares the very same
// model/materials used on the court; no remote avatar or extra dependencies.
export class LockerRenderer{
 constructor(canvas){
  this.canvas=canvas;this.disposed=false;this.engine=new T.WebGLRenderer({canvas,antialias:(window.devicePixelRatio||1)<2,powerPreference:'default'});
  this.engine.setPixelRatio(Math.min(1.25,window.devicePixelRatio||1));this.engine.outputColorSpace=T.SRGBColorSpace;this.engine.toneMapping=T.ACESFilmicToneMapping;this.engine.toneMappingExposure=1.15;
  this.scene=new T.Scene();try{this.scene.background=new T.Color('#142637');
  this.camera=new T.PerspectiveCamera(34,1,.1,25);
  this.scene.add(new T.HemisphereLight('#eff5ff','#2c4360',2.1));
  const key=new T.DirectionalLight('#fff0db',3.2);key.position.set(-3,5,-4);this.scene.add(key);
  const rim=new T.DirectionalLight('#64caff',2.3);rim.position.set(4,3,3);this.scene.add(rim);
  const platform=mesh(this.scene,new T.CylinderGeometry(1.04,1.13,.14,64),mat('#33495b',.36,.28),0,-.075,0);
  const ring=mesh(this.scene,new T.TorusGeometry(1.04,.018,10,64),plain('#70d8f9'),0,-.009,0);ring.rotation.x=Math.PI/2;
  this.player=person(this.scene,'#a97757','#e3e8ea','#eef2f6','JD');this.player.pose(0,false,0,false,0,true);
  const tx=ballTextures();this.ballMat=new T.MeshStandardMaterial({color:'#e17b30',map:tx.colour,bumpMap:tx.bump,bumpScale:.006,roughness:.54});
  this.ball=mesh(this.scene,new T.SphereGeometry(BALL_R,28,20),this.ballMat,.37,.99,-.21);
  }catch(e){this.dispose();throw e}
 }
 draw(angle,ball,kit,shoes){
  if(this.disposed||this.engine.getContext().isContextLost())throw new Error('Locker graphics context lost');const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(!w||!h)return;
  if(this.width!==w||this.height!==h){this.width=w;this.height=h;this.engine.setSize(w,h,false)}this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  const distance=this.camera.aspect<.72?4.45:3.75;
  this.camera.position.set(Math.sin(angle)*distance,1.23,-Math.cos(angle)*distance);this.camera.lookAt(0,.99,0);
  this.player.shirt.color.set(kit);this.player.shoes.color.set(shoes);this.ballMat.color.set(ball);this.engine.render(this.scene,this.camera);
 }
 dispose(){if(this.disposed)return;this.disposed=true;const geos=new Set(),mats=new Set(),tex=new Set();this.scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material]){mats.add(m);for(const v of Object.values(m))if(v?.isTexture)tex.add(v)}});for(const g of geos)g.dispose();for(const m of mats)m.dispose();for(const t of tex)t.dispose();this.scene.clear();this.engine.dispose();try{this.engine.forceContextLoss()}catch{}}
}
