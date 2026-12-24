// Real-time WebGL alley. No remote assets; all geometry and textures local.
import * as T from './bowling-vendor/three.module.min.js';
import {HALF,BALL_RADIUS,rack,guidePath} from './bowling-model.mjs';
const ZS=.72,z=v=>v*ZS;
const rnd=(()=>{let n=0x71e40;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296}})();
function texture(w,h,paint){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;paint(canvas.getContext('2d'),w,h);
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
function maple(){
 return texture(512,2048,(c,w,h)=>{
  c.fillStyle='#b17b47';c.fillRect(0,0,w,h);
  const cols=39,bw=w/cols;
  for(let col=0;col<cols;col++){
   const tint=rnd(),r=184+Math.floor(tint*39),g=123+Math.floor(tint*45),b=64+Math.floor(tint*32),x=col*bw;
   c.fillStyle=`rgb(${r},${g},${b})`;c.fillRect(x,0,bw+1,h);
   let start=-Math.floor(rnd()*220);
   while(start<h){const len=140+rnd()*250;c.fillStyle=`rgba(${rnd()<.6?'98,46,15':'255,231,179'},${rnd()*.18})`;c.fillRect(x,start,bw,len);c.strokeStyle='rgba(58,29,9,.24)';c.lineWidth=.8;c.beginPath();c.moveTo(x,start);c.lineTo(x+bw,start);c.stroke();start+=len;}
   c.strokeStyle='rgba(64,32,12,.25)';c.lineWidth=.7;c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();
   for(let j=0;j<22;j++){let gx=x+rnd()*bw;const y0=rnd()*h;const l=40+rnd()*400;c.strokeStyle=`rgba(${rnd()<.65?'95,50,16':'255,237,195'},${.06+rnd()*.13})`;c.lineWidth=.3+rnd()*.8;c.beginPath();c.moveTo(gx,y0);c.bezierCurveTo(gx+.8,y0+l*.3,gx-1.9,y0+l*.75,gx+.5,y0+l);c.stroke();}
  }
  const wash=c.createLinearGradient(0,0,w,0);wash.addColorStop(0,'rgba(255,233,202,.06)');wash.addColorStop(.5,'rgba(255,245,218,.13)');wash.addColorStop(1,'rgba(255,205,150,.04)');c.fillStyle=wash;c.fillRect(0,0,w,h);
 });
}
function ballMarble(){
 return texture(1024,512,(c,w,h)=>{
  const im=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w*Math.PI*2,v=y/h*Math.PI,warp=Math.sin(u*2.5+v*5.3)*1.25+Math.sin(u*5-v*4)*.44;
   const a=Math.sin(u*8.0+v*5.0+warp*2.6),b=Math.sin(u*16-v*9+warp*4.7),vein=Math.pow(Math.max(0,(a*.66+b*.34+1)/2),3.2),mix=(Math.sin(v*2.5-u+warp)+1)/2;
   const i=(y*w+x)*4,noise=rnd()*7;im.data[i]=12+mix*47+vein*73+noise;im.data[i+1]=8+vein*65+mix*7+noise;im.data[i+2]=55+vein*135+mix*49+noise;im.data[i+3]=255;
  }c.putImageData(im,0,0);
 });
}
function radialTexture(color,alpha=.5){
 return texture(128,128,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,color.replace('ALPHA',alpha));g.addColorStop(.38,color.replace('ALPHA',alpha*.48));g.addColorStop(1,color.replace('ALPHA','0'));c.fillStyle=g;c.fillRect(0,0,w,h)});
}
const standard=(color,roughness=.5,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1});
function box(scene,mat,sx,sy,sz,x,y,zz){const mesh=new T.Mesh(new T.BoxGeometry(sx,sy,sz),mat);mesh.position.set(x,y,zz);scene.add(mesh);return mesh}
function plane(scene,mat,w,l,x,y,zz){const mesh=new T.Mesh(new T.PlaneGeometry(w,l),mat);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,zz);scene.add(mesh);return mesh}
// Smooth regulation-proportioned silhouette, independent of collision shapes.
const PIN_PROFILE=[[.038,-.135],[.043,-.131],[.049,-.119],[.056,-.097],[.061,-.071],[.062,-.042],[.058,-.013],[.048,.018],[.037,.047],[.028,.073],[.024,.098],[.0245,.121],[.028,.144],[.034,.168],[.0355,.192],[.032,.213],[.024,.230],[.013,.241],[.002,.246]];
function pinGeometry(){
 const curve=new T.SplineCurve(PIN_PROFILE.map(([r,y])=>new T.Vector2(r,y)));return new T.LatheGeometry(curve.getPoints(56),40);
}
function collarGeometry(low,high){
 const radiusAt=y=>{for(let i=1;i<PIN_PROFILE.length;i++){const [r1,y1]=PIN_PROFILE[i-1],[r2,y2]=PIN_PROFILE[i];if(y>=y1&&y<=y2){return r1+(r2-r1)*(y-y1)/(y2-y1)}}return .027};
 return new T.LatheGeometry(Array.from({length:7},(_,i)=>{const y=low+(high-low)*i/6;return new T.Vector2(radiusAt(y)+.0012,y)}),40);
}
function marker(scene,x,zz,color){
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([x-.018,.003,zz+.05,x+.018,.003,zz+.05,x,.003,zz-.055],3));
 geo.computeVertexNormals();const mat=new T.MeshBasicMaterial({color,side:T.DoubleSide});const mesh=new T.Mesh(geo,mat);scene.add(mesh);
}
export class BowlingRenderer {
 constructor(canvas,onLost){
  this.canvas=canvas;this.scene=new T.Scene();this.scene.background=new T.Color('#0a1125');this.scene.fog=new T.Fog('#080f20',18,35);
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));this.renderer.outputColorSpace=T.SRGBColorSpace;
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.camera=new T.PerspectiveCamera(53,1,.025,55);
  const scene=this.scene,render=this.renderer;
  // Low-cost environment reflection map with blue/purple light strips and warm
  // ceiling panels; generated once rather than rendering a mirror each frame.
  const envScene=new T.Scene();envScene.background=new T.Color('#354255');
  const glow=(c,intensity)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(intensity)});
  box(envScene,glow('#ffffff',3.5),5,.15,1,0,4,-1);
  box(envScene,glow('#ffd6a4',2.5),3,.15,1,0,3,2);
  box(envScene,glow('#337eff',3.8),.14,4,3,-3,1,0);
  box(envScene,glow('#a855ff',3.4),.14,4,3,3,1,0);
  box(envScene,glow('#fff6db',2.2),3,1,.12,0,1,-4);
  const pmrem=new T.PMREMGenerator(render);const rt=pmrem.fromScene(envScene,.12,.1,40);this.environmentTarget=rt;scene.environment=rt.texture;scene.environmentIntensity=.70;pmrem.dispose();envScene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});
  const wood=maple(),laneMat=new T.MeshPhysicalMaterial({map:wood,color:0xcda078,roughness:.19,metalness:.04,clearcoat:.95,clearcoatRoughness:.10,envMapIntensity:1.12});
  const gutters=standard('#202c42',.28,.65),charcoal=standard('#101828',.44,.12),wall=standard('#0f1830',.58,.05),trim=standard('#39435c',.35,.64),back=standard('#0b0f19',.85),gold=standard('#9c673d',.49,.16);
  const white=new T.MeshPhysicalMaterial({color:'#f4f1e9',roughness:.20,metalness:0,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:1.15});
  const red=new T.MeshPhysicalMaterial({color:'#c8102c',roughness:.24,clearcoat:.9});
  const blueGlow=basic('#418dff'),violetGlow=basic('#9a62ff'),warmGlow=basic('#ffe1ad');
  const aoTex=radialTexture('rgba(0,0,0,ALPHA)',.62),lightTex=radialTexture('rgba(115,145,255,ALPHA)',.32),warmTex=radialTexture('rgba(255,218,154,ALPHA)',.28);
  this.shadowTexture=aoTex;
  const laneLength=z(21),laneCenter=z(-9.4);
  for(let ln=-2;ln<=2;ln++){
   const x=ln*1.55;
   const lane=box(scene,laneMat,1.054,.05,laneLength,x,-.027,laneCenter);lane.receiveShadow=true;
   for(const side of [-1,1]){
    box(scene,gutters,.20,.065,laneLength,x+side*.63,-.10,laneCenter);
    box(scene,trim,.025,.047,laneLength,x+side*.742,-.003,laneCenter);
    box(scene,ln%2===0?violetGlow:blueGlow,.018,.009,laneLength,x+side*.718,.025,laneCenter);
    // reflected accent streaks baked as feathered transparent light on wood
    const refl=new T.MeshBasicMaterial({map:lightTex,color:ln%2===0?'#9e72ff':'#597dff',transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending});
    plane(scene,refl,.20,laneLength,x+side*.39,.0018,laneCenter);
   }
   for(let j=0;j<6;j++){
    const highlight=new T.MeshBasicMaterial({map:warmTex,transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending});
    plane(scene,highlight,.21,1.45,x,.0021,z(-1.5-j*2.85));
   }
   const deckZ=z(-19.2);
   box(scene,back,1.2,.085,1.25,x,-.04,deckZ);
   box(scene,back,1.28,1.04,.12,x,.52,z(-20.2));
   box(scene,charcoal,.11,1.03,.45,x-.68,.52,z(-19.48));box(scene,charcoal,.11,1.03,.45,x+.68,.52,z(-19.48));
   box(scene,gold,1.36,.13,.50,x,.94,z(-19.48));
   box(scene,warmGlow,1.17,.018,.09,x,.864,z(-19.28));
   // Warm pool on the pin deck, with a second highlight down the lane.
   const wm=new T.MeshBasicMaterial({map:warmTex,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending});
   plane(scene,wm,1.05,2.7,x,.003,z(-17.5));
   const reflection=texture(256,512,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.filter='blur(2px)';
    for(let k=0;k<4;k++){const px=w*(.18+k*.21);const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'rgba(255,230,184,.52)');g.addColorStop(.20,'rgba(255,216,151,.16)');g.addColorStop(1,'rgba(255,210,140,0)');c.fillStyle=g;c.beginPath();c.ellipse(px,h*.31,9,h*.30,0,0,Math.PI*2);c.fill();}
   });
   const gloss=new T.MeshBasicMaterial({map:reflection,transparent:true,depthWrite:false,opacity:.48,blending:T.AdditiveBlending});
   plane(scene,gloss,.9,1.9,x,.0035,z(-17.3));
   // Decorative side pins are static meshes; the centre rack is simulated.
   if(ln!==0&&Math.abs(ln)===1)for(const p of rack())this.makePin(x+p.x,z(p.z),white,red,false);
  }
  // Approach and lane furniture / luminous columns.
  const approach=box(scene,laneMat,7.6,.05,3.8,0,-.029,1.55);approach.receiveShadow=true;
  box(scene,trim,7.6,.004,.012,0,.001,-.06);
  // End wall behind the pinsetters; alternating vertical timber ribs.
  box(scene,wall,8.5,3.15,.16,0,1.5,z(-20.72));
  for(let i=0;i<97;i++){const x=-4.2+i*.087;box(scene,i%4===0?gold:charcoal,.032,2.03,.05,x,1.89,z(-20.59));}
  for(let i=-2;i<=2;i++){
   const x=i*1.55;
   box(scene,wall,1.48,.70,.26,x,1.45,z(-20.1));
   box(scene,trim,1.40,.035,.28,x,1.10,z(-20.05));
   box(scene,i%2===0?blueGlow:violetGlow,.06,1.82,.07,x+.73,1.48,z(-20.12));
   // Back-wall light sign. Dynamic lane numbers are built onto mesh textures.
   const sign=texture(256,128,(c,w,h)=>{c.fillStyle='#10182e';c.fillRect(0,0,w,h);c.fillStyle='#5ae9ce';c.font='bold 22px Arial';c.textAlign='center';c.fillText('JD BOWLING',w/2,39);c.fillStyle='#e6f4ff';c.font='bold 46px Arial';c.fillText(String(i+3).padStart(2,'0'),w/2,94)});
   const m=new T.MeshBasicMaterial({map:sign});const p=new T.Mesh(new T.PlaneGeometry(.85,.40),m);p.position.set(x,1.47,z(-19.91)+.01);scene.add(p);
  }
  // Angled cobalt/violet accent across the back wall — actual geometry.
  for(let k=0;k<5;k++){
   const mesh=box(scene,k%2?blueGlow:violetGlow,1.47,.065,.035,-3.1+k*1.55,2.42+(k%2)*.18,z(-20.08));
   mesh.rotation.z=.12;
  }
  // Ceiling dark slabs, repeating recessed white lights, side walls.
  box(scene,charcoal,8.9,.11,18.3,0,2.88,-6.5);
  for(let i=0;i<9;i++){
   const zz=1.3-i*1.73;
   box(scene,wall,8.6,.025,.04,0,2.812,zz);
   for(let x of [-2.35,0,2.35]){
    const disk=new T.Mesh(new T.CircleGeometry(.12,24),warmGlow);disk.rotation.x=Math.PI/2;disk.position.set(x,2.806,zz);scene.add(disk);
   }
   const strip=box(scene,i%2===0?blueGlow:violetGlow,.035,.018,1.56,-3.58,2.79,zz);box(scene,i%2===0?violetGlow:blueGlow,.035,.018,1.56,3.58,2.79,zz);
  }
  for(const side of [-1,1]){
   box(scene,wall,.12,2.85,18,side*4.35,1.35,-6.4);
   for(let i=0;i<8;i++){const zz=.6-i*2.10;box(scene,charcoal,.035,2.4,1.95,side*4.25,1.4,zz);box(scene,i%2?blueGlow:violetGlow,.028,.04,1.72,side*4.20,2.30,zz)}
  }
  // Permanent aiming dots and arrows on the centre lane.
  for(let i=-3;i<=3;i++)marker(scene,i*.119,z(-4.2)-Math.abs(i)*.14,'#513224');
  for(let i=-3;i<=3;i++){const dot=new T.Mesh(new T.CircleGeometry(.009,12),basic('#503222'));dot.rotation.x=-Math.PI/2;dot.position.set(i*.126,.004,z(-1.35));scene.add(dot)}
  // Main illumination and pin-deck spot light. Static bounce plus coloured fills.
  scene.add(new T.HemisphereLight('#bfd4ff','#85613f',1.35));scene.add(new T.AmbientLight('#b7c2e0',.38));
  const key=new T.DirectionalLight('#fff0d9',1.65);key.position.set(-2.8,5,2.8);key.target.position.set(0,0,-6.6);scene.add(key,key.target);
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-4.5,right:4.5,top:9,bottom:-9,near:.1,far:20});key.shadow.bias=-.0004;key.shadow.normalBias=.015;
  const lightPin=new T.SpotLight('#fff0d4',18,9,Math.PI/3,.7,2);lightPin.position.set(0,1.8,z(-18.1));lightPin.target.position.set(0,.1,z(-19));scene.add(lightPin,lightPin.target);
  for(const side of [-1,1]){const l=new T.PointLight(side===-1?'#406bff':'#b95cff',4,5,2);l.position.set(side*1.5,1.15,-.4);scene.add(l)}
  this.pinMat=white;this.collarMat=red;this.pinMeshes=new Map();this.pinShadows=new Map();
  this.ball=new T.Group();const ballMat=new T.MeshPhysicalMaterial({map:ballMarble(),roughness:.12,metalness:.15,clearcoat:1,clearcoatRoughness:.07,envMapIntensity:1.9});
  const sphere=new T.Mesh(new T.SphereGeometry(BALL_RADIUS,40,28),ballMat);sphere.castShadow=true;this.ball.add(sphere);
  // Finger holes are inset dark discs with carefully placed rims, rotating with the ball.
  const holeMat=standard('#040511',.9),rimMat=new T.MeshStandardMaterial({color:'#9b9bca',roughness:.33,metalness:.2});
  for(const [dx,dy] of [[-.030,.038],[.026,.041],[.002,-.023]]){
   const pos=new T.Vector3(dx,dy,Math.sqrt(BALL_RADIUS*BALL_RADIUS-dx*dx-dy*dy));const n=pos.clone().normalize();
   const hole=new T.Mesh(new T.CircleGeometry(.012,24),holeMat);hole.position.copy(pos.multiplyScalar(1.002));hole.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);this.ball.add(hole);
   const ring=new T.Mesh(new T.RingGeometry(.0105,.013,24),rimMat);ring.position.copy(hole.position).multiplyScalar(1.004);ring.quaternion.copy(hole.quaternion);this.ball.add(ring);
  }
  scene.add(this.ball);
  this.ballShadow=plane(scene,new T.MeshBasicMaterial({map:aoTex,transparent:true,opacity:.85,depthWrite:false}),.34,.30,0,.004,0);
  this.guide=new T.Group();scene.add(this.guide);
  // Full-length guide to the pins (v1 stopped after ~2.4m), tapering dots.
  for(let i=0;i<30;i++){const d=new T.Mesh(new T.CircleGeometry(.013,10),basic('#8ff3dc',.58-i*.013));d.rotation.x=-Math.PI/2;d.position.y=.008;this.guide.add(d)}
  this.camera.position.set(0,.63,1.45);this.camera.lookAt(0,.12,-2.0);
  this.camTarget=new T.Vector3();this.camLook=new T.Vector3();this.look=new T.Vector3(0,.12,-2.0);
  this.aim(rack(),0,0,0);
  this.onLost=e=>{e.preventDefault();onLost?.()};canvas.addEventListener('webglcontextlost',this.onLost);
  this.resize();
 }
 makePin(x,zz,white,red,shadow=true){
  const group=new T.Group();const b=new T.Mesh(pinGeometry(),white);b.castShadow=shadow;b.receiveShadow=true;group.add(b);
  for(const [low,high] of [[.088,.108],[.122,.142]])group.add(new T.Mesh(collarGeometry(low,high),red));
  const foot=new T.Mesh(new T.CylinderGeometry(.0378,.039,.005,40),standard('#b8bec8',.40,.1));foot.position.y=-.1325;group.add(foot);
  group.position.set(x,.135,zz);this.scene.add(group);return group;
 }
 resize(){
  const {width,height}=this.canvas.getBoundingClientRect();if(width<2||height<2)return false;
  this.renderer.setSize(Math.round(width),Math.round(height),false);this.camera.aspect=width/height;
  this.camera.fov=this.camera.aspect<.8?53:46;this.camera.updateProjectionMatrix();return true;
 }
 setRack(pins){
  const ids=new Set(pins.filter(p=>p.standing!==false).map(p=>p.id));
  for(const [id,m] of this.pinMeshes){m.visible=ids.has(id);this.pinShadows.get(id).visible=m.visible}
  for(const p of pins.filter(p=>p.standing!==false)){
   let m=this.pinMeshes.get(p.id);if(!m){
    m=this.makePin(p.x,z(p.z),this.pinMat,this.collarMat);this.pinMeshes.set(p.id,m);
    this.pinShadows.set(p.id,plane(this.scene,new T.MeshBasicMaterial({map:this.shadowTexture,transparent:true,opacity:.65,depthWrite:false}),.19,.17,p.x,.004,z(p.z)));
   }
   m.visible=true;m.position.set(p.x,.135,z(p.z));m.quaternion.identity();const shadow=this.pinShadows.get(p.id);shadow.visible=true;shadow.position.set(p.x,.004,z(p.z));
  }
 }
 aim(pins,shot=0,angle=0,spin=0){
  const s=typeof shot==='object'&&shot!==null?shot:{x:shot,angle,spin},x=s.x||0;
  this.setRack(pins);this.ball.position.set(x,BALL_RADIUS,0);this.ball.quaternion.identity();this.ballShadow.position.set(x,.004,0);
  const pts=guidePath(s);
  this.guide.visible=true;for(let i=0;i<this.guide.children.length;i++){const d=this.guide.children[i],pt=pts[i];d.visible=!!pt;if(pt){d.position.x=pt.x;d.position.z=z(pt.z);const sc=i===pts.length-1?1.9:1;d.scale.set(sc,sc,1)}}
  this.camera.position.set(x*.28,.63,1.45);this.look.set(x*.25,.12,-2.0);this.camera.lookAt(this.look);
  this.draw();
 }
 frame(snap,dt){
  this.guide.visible=false;const b=snap.ball;
  this.ball.position.set(b.x,b.y,z(b.z));this.ball.quaternion.fromArray(b.q);
  this.ballShadow.position.set(b.x,.004,z(b.z));
  for(const p of snap.pins){const m=this.pinMeshes.get(p.id);if(!m)continue;m.position.set(p.x,p.y,z(p.z));m.quaternion.fromArray(p.q);const sh=this.pinShadows.get(p.id);sh.position.set(p.x,.004,z(p.z));sh.visible=p.y>.02&&Math.abs(p.x)<HALF+.15}
  // Smoothly chase the ball, then stop in front of the pin deck.
  const travel=Math.max(0,-b.z),f=Math.min(1,travel/3);
  const cz=Math.max(z(-16.0),z(b.z)+1.45+f*.72);
  this.camTarget.set(b.x*.42,.63+f*.24,cz);
  this.camLook.set(b.x*.25,.24,Math.max(z(-19.4),cz-5.3));
  const k=1-Math.exp(-dt*7);this.camera.position.lerp(this.camTarget,k);this.look.lerp(this.camLook,k);this.camera.lookAt(this.look);
  this.draw();
 }
 draw(){this.renderer.render(this.scene,this.camera)}
 dispose(){
  this.canvas.removeEventListener('webglcontextlost',this.onLost);
  const materials=new Set(),textures=new Set(),geometries=new Set();
  this.scene.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)}}if(o.shadow?.map)o.shadow.map.dispose()});
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  this.environmentTarget?.dispose();this.renderer.dispose();
 }
}
