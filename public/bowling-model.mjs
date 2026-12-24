// JD Bowling: 10-pin rules and a deterministic fixed-step rigid-body simulation.
// 1 world unit = 1 metre. The ball travels along negative Z.
import * as C from './bowling-vendor/cannon-es.mjs';
export const SAVE_KEY='jd-bowling-v1';
export const LANE_WIDTH=1.054, HALF=LANE_WIDTH/2, PIN_Z=-18.288, BALL_RADIUS=.1085, PIN_HEIGHT=.381;
export const STEP=1/120;
export const HOOK_FORCE=3.4;
// The ball centre sits below the pin's belly centre, so the compound-shape
// contact normal points up and the solver can convert a head-on hit into a
// launch. PR #36 capped upward velocity at 0.6m/s after each step, but the
// solver's penetration correction still ratcheted the head pin centre to
// 0.254m on the default pocket line (Jonny: "Its still jumping up").
// Ground the pins properly: no upward velocity at all, and the centre of
// mass can never rise above 0.145m (it starts at 0.135m), so a pin can
// slide, tip and tumble but never jump. Livelier ball/pin contact below
// restores the pocket carry the grounding would otherwise absorb.
export const PIN_MAX_RISE_VELOCITY=0;
export const PIN_MAX_CENTER_HEIGHT=.145;
// Sensible opening line: centre start, hook into the 1-3 pocket at 90%.
// Sim-verified 9 pins, with 9-10 across the whole 82-98% power plateau.
export const DEFAULT_PREFS={aim:0,spin:50,power:90};
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
export function rack(){
 const pins=[];let id=0;
 for(let row=0;row<4;row++)for(let col=0;col<=row;col++)
  pins.push({id:id++,x:(col-row/2)*.3048,z:PIN_Z-row*.264,standing:true});
 return pins;
}
export const freshGame=()=>({frames:[],done:false});
// The tenth frame is special: strike => two bonus balls, spare => one.
export function nextRoll(state){
 const i=state.frames.length-1,f=state.frames[i];
 if(!f||f.complete)return state.frames.length<10?{frame:state.frames.length+1,ball:1,pins:10,fresh:true}:null;
 const balls=f.rolls,frame=i+1,n=balls.length;
 if(frame<10)return {frame,ball:2,pins:10-balls[0],fresh:false};
 if(n===1)return {frame,ball:2,pins:balls[0]===10?10:10-balls[0],fresh:balls[0]===10};
 return {frame,ball:3,pins:balls[0]===10?(balls[1]===10?10:10-balls[1]):10,fresh:balls[0]!==10||balls[1]===10};
}
export function addRoll(state,count){
 const next=nextRoll(state);if(!next||!Number.isInteger(count)||count<0||count>next.pins)return {ok:false,state};
 const out={frames:state.frames.map(f=>({rolls:[...f.rolls],complete:f.complete})),done:false};
 let f=out.frames[next.frame-1];if(!f){f={rolls:[],complete:false};out.frames.push(f)}
 f.rolls.push(count);const [a,b]=f.rolls;
 f.complete=next.frame<10?(a===10||f.rolls.length===2):(f.rolls.length===3||(f.rolls.length===2&&a!==10&&a+b<10));
 out.done=out.frames.length===10&&out.frames[9].complete;return {ok:true,state:out};
}
export function score(state){
 const frames=state.frames, all=frames.flatMap(f=>f.rolls);let offset=0,total=0,known=true;
 const rows=Array.from({length:10},(_,i)=>{
  const f=frames[i];if(!f)return {rolls:[],value:null,total:null};
  const r=f.rolls;let value=null;
  if(i===9){if(f.complete)value=r.reduce((a,b)=>a+b,0)}
  else if(r[0]===10){if(all.length>=offset+3)value=10+all[offset+1]+all[offset+2]}
  else if(r.length===2){if(r[0]+r[1]===10){if(all.length>=offset+3)value=10+all[offset+2]}else value=r[0]+r[1]}
  offset+=r.length;if(value===null)known=false;else if(known)total+=value;
  return {rolls:[...r],value,total:known?total:null};
 });
 return {total,rows,complete:state.done};
}
export function rollMarks(rolls,frame){
 return rolls.map((x,i)=>{
  if(i>0&&rolls[i-1]!==10&&rolls[i-1]+x===10&&(frame<10||i===1||rolls[0]===10))return '/';
  if(x===10)return 'X';
  return x===0?'–':String(x);
 });
}
export function normaliseSave(raw){
 const s=raw&&typeof raw==='object'?raw:{};
 const n=(v,d,max=1e8)=>Number.isFinite(v)?Math.floor(clamp(v,0,max)):d;
 return {coins:n(s.coins,500),games:n(s.games,0),wins:n(s.wins,0),best:n(s.best,0,300),strikes:n(s.strikes,0),spares:n(s.spares,0)};
}
export function settleGame(save,player,rival){
 const s=normaliseSave(save);if(!player.done||!rival.done)return {ok:false,save:s};
 const a=score(player).total,b=score(rival).total;
 const strikes=player.frames.filter(f=>f.rolls[0]===10).length,spares=player.frames.filter(f=>f.rolls[0]!==10&&f.rolls[0]+f.rolls[1]===10).length;
 const reward=40+Math.floor(a/3)+(a>b?80:a===b?30:0);
 return {ok:true,score:a,rival:b,reward,save:{...s,coins:s.coins+reward,games:s.games+1,wins:s.wins+(a>b?1:0),best:Math.max(s.best,a),strikes:s.strikes+strikes,spares:s.spares+spares}};
}
export function normaliseShot({x=0,angle=0,power=.73,spin=0}={}){
 return {x:clamp(x,-HALF+.12,HALF-.12),angle:clamp(angle,-.095,.095),power:clamp(power,.20,1),spin:clamp(spin,-1,1)};
}
// Diagonal flick determines heading, forward travel determines speed; the
// separately set spin controls hook. Horizontal/short drags do not release.
export function swipeShot({dx,dy,width,height,elapsed=250,x=0,spin=0}){
 if(![dx,dy,width,height,elapsed].every(Number.isFinite)||width<=0||height<=0||dy>=-Math.max(24,height*.035))return null;
 const angle=clamp(dx/Math.max(1,-dy)*.075,-.095,.095);
 const travel=clamp(-dy/(height*.33),0,1),velocity=clamp(-dy/Math.max(100,elapsed)*.55,0,1);
 return normaliseShot({x,angle,power:.24+.76*(travel*.72+velocity*.28),spin});
}
// Predicted ball path to the pins, using the same hook model as the
// simulation, so the on-screen guide shows the real entry into the pocket.
export function guidePath(shot){
 const s=normaliseShot(shot),speed=4.0+s.power*5.6,dt=.02;
 let x=s.x,z=0,vx=Math.sin(s.angle)*speed;const vz=-Math.cos(s.angle)*speed,pts=[{x,z}];let gutter=false,last=0;
 while(z>PIN_Z){
  if(!gutter&&Math.abs(x)>HALF+.01){gutter=true;x=Math.sign(x)*(HALF+.15);vx=0}
  if(!gutter&&z<-5){const dry=clamp((-z-5)/12,0,1);vx+=s.spin*dry*HOOK_FORCE/6.8*dt}
  x+=vx*dt;z+=vz*dt;
  if(last-z>=.62||z<=PIN_Z){pts.push({x,z:Math.max(z,PIN_Z)});last=z}
 }
 return pts;
}
// Release timing: the needle sweeps -1..1 and the player locks it. Perfect
// (centre) releases the shot as aimed; off-centre bends the release, so
// identical slider settings can no longer repeat a guaranteed strike.
export function timingNeedle(elapsedMs){
 const phase=((elapsedMs%1800)+1800)%1800/1800;
 return phase<.5?-1+4*phase:3-4*phase;
}
export function applyReleaseTiming(shot,timing){
 const s=normaliseShot(shot),t=clamp(timing,-1,1);
 return normaliseShot({x:s.x+t*.01,angle:s.angle+t*.006,power:s.power-Math.abs(t)*.03,spin:s.spin+t*.05});
}
export function releaseLabel(timing){
 const a=Math.abs(clamp(timing,-1,1));
 return a<=.12?'PERFECT RELEASE':a<=.3?'GREAT RELEASE':a<=.55?'GOOD RELEASE':'WAYWARD RELEASE';
}
export function seeded(seed=1){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
export function rivalFrame(state,rng){
 // Legal frame rolls with a believable mid-level opponent. No rigged
 // response to the player's score. Generate by each next rack's max pins.
 const current=nextRoll(state);if(!current)return state;
 let out=state;
 do{
  const n=nextRoll(out);if(!n||n.frame!==current.frame)break;
  const v=rng(),max=n.pins;
  const count=max===10?(v<.20?10:v<.68?7+Math.floor(rng()*3):3+Math.floor(rng()*4)):v<.52?max:Math.floor(rng()*(max+1));
  out=addRoll(out,count).state;
 }while(!out.done);
 return out;
}
// Cannon's compound pins have a heavy belly and a broad base, not ten
// independent random outcomes. Collisions, mass, gravity and friction decide
// which bodies fall. The ball's lateral hook increases on the dry end.
const Y_AXIS=new C.Vec3(0,1,0);
const vec=(x,y,z)=>new C.Vec3(x,y,z);
const bowlMat=new C.Material('ball'),pinMat=new C.Material('pin'),laneMat=new C.Material('lane'),gutterMat=new C.Material('gutter');
const rot=new C.Quaternion(); // Cannon Cylinder is Y-up.
export class RollSimulation {
 constructor(shot,pins=rack()){
  this.shot=normaliseShot(shot);this.time=0;this.done=false;this.gutter=false;this.result=null;
  this.world=new C.World({gravity:vec(0,-9.81,0),allowSleep:true});this.world.broadphase=new C.SAPBroadphase(this.world);
  this.world.solver.iterations=16;this.world.solver.tolerance=1e-6;
  for(const [a,b,friction,restitution] of [[bowlMat,laneMat,.12,.015],[pinMat,laneMat,.45,.02],[bowlMat,pinMat,.10,.5],[pinMat,pinMat,.10,.5],[bowlMat,gutterMat,.22,.02],[pinMat,gutterMat,.35,.03]])this.world.addContactMaterial(new C.ContactMaterial(a,b,{friction,restitution,contactEquationStiffness:1e8,contactEquationRelaxation:3}));
  const box=(x,y,z,hx,hy,hz,mat=laneMat)=>{const body=new C.Body({mass:0,material:mat,position:vec(x,y,z),shape:new C.Box(vec(hx,hy,hz))});this.world.addBody(body);return body};
  box(0,-.07,-9.65,HALF,.07,11.05); // playable lane and pin deck
  for(const side of [-1,1]){box(side*(HALF+.15),-.19,-9.65,.15,.06,11.05,gutterMat);box(side*(HALF+.31),.05,-9.65,.025,.16,11.05,gutterMat)}
  this.pins=pins.filter(p=>p.standing!==false).map(p=>{
   // Center of mass intentionally low; contact geometry follows a regulation pin.
   // Fuller belly, lighter pins and livelier pin-pin contact than v1 so a
   // pocket hit carries through the rack instead of dying at 7-8 pins.
   const body=new C.Body({mass:1.35,material:pinMat,position:vec(p.x,.135,p.z),linearDamping:.07,angularDamping:.09,allowSleep:true,sleepSpeedLimit:.12,sleepTimeLimit:.5});
   body.addShape(new C.Cylinder(.058,.046,.15,12),vec(0,-.058,0),rot);
   body.addShape(new C.Sphere(.059),vec(0,.005,0));
   body.addShape(new C.Cylinder(.031,.047,.105,10),vec(0,.095,0),rot);
   body.addShape(new C.Sphere(.037),vec(0,.192,0));
   this.world.addBody(body);return {id:p.id,body,start:{x:p.x,z:p.z},down:false};
  });
  // Let the rack settle on the lane before the launch. No render/time cost.
  for(let i=0;i<30;i++)this.world.step(STEP);
  const s=this.shot,speed=4.0+s.power*5.6;
  this.ball=new C.Body({mass:6.8,material:bowlMat,position:vec(s.x,BALL_RADIUS+.005,0),shape:new C.Sphere(BALL_RADIUS),linearDamping:.012,angularDamping:.012,allowSleep:false});
  this.ball.velocity.set(Math.sin(s.angle)*speed,0,-Math.cos(s.angle)*speed);
  this.ball.angularVelocity.set(-speed/BALL_RADIUS,0,-Math.sin(s.angle)*speed/BALL_RADIUS);
  this.world.addBody(this.ball);
  this.hitTime=null;
 }
 step(){
  if(this.done)return this.result;
  this.time+=STEP;
  const b=this.ball,s=this.shot;
  // Once over the edge, the ball has entered the gutter and cannot curve back.
  if(!this.gutter&&b.position.z>-17.8&&Math.abs(b.position.x)>HALF+.01){this.gutter=true;this.gutterSide=Math.sign(b.position.x);b.velocity.x=0;}
  if(this.gutter&&b.position.z>-20){
   b.position.x=this.gutterSide*(HALF+.15);b.velocity.x=0;b.position.y=Math.min(b.position.y,-.13+BALL_RADIUS+.008);
  }else if(b.position.z< -5&&b.position.z> -18){
   const dry=clamp((-b.position.z-5)/12,0,1);b.force.x+=s.spin*dry*HOOK_FORCE;
  }
  this.world.step(STEP);
  for(const p of this.pins){
   if(p.body.velocity.y>PIN_MAX_RISE_VELOCITY)p.body.velocity.y=PIN_MAX_RISE_VELOCITY;
   if(p.body.position.y>PIN_MAX_CENTER_HEIGHT){p.body.position.y=PIN_MAX_CENTER_HEIGHT;if(p.body.velocity.y>0)p.body.velocity.y=0}
  }
  if(b.position.z<-18.0&&this.hitTime===null)this.hitTime=this.time;
  // Mark each pin only once when its body truly tumbles or leaves the deck.
  for(const p of this.pins){
   const up=p.body.quaternion.vmult(Y_AXIS);
   if(up.y<.55||p.body.position.y<.07||p.body.position.z<-20.6||Math.abs(p.body.position.x)>HALF+.20)p.down=true;
  }
  if((this.hitTime!==null&&this.time-this.hitTime>3.0)||this.time>10.0){
   this.done=true;
   const standing=this.pins.filter(p=>!p.down).map(p=>({id:p.id,x:clamp(p.body.position.x,-HALF+.05,HALF-.05),z:clamp(p.body.position.z,PIN_Z-1.55,PIN_Z+.45),standing:true}));
   this.result={knocked:this.pins.length-standing.length,standing,gutter:this.gutter,time:this.time};
  }
  return this.result;
 }
 snapshot(){
  const pose=b=>({x:b.position.x,y:b.position.y,z:b.position.z,q:[b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w]});
  return {ball:pose(this.ball),pins:this.pins.map(p=>({id:p.id,...pose(p.body),down:p.down})),time:this.time,gutter:this.gutter,done:this.done};
 }
}
export function simulateRoll(shot,pins=rack()){
 const sim=new RollSimulation(shot,pins);while(!sim.done)sim.step();return sim.result;
}
