export const WIDTH=576,HEIGHT=720,PADDLE_Y=670,SAVE_KEY='jd-badge-breaker-v1';
// A level is cleared at 88% of its breakable bricks: the last-brick hunt
// on a 600+ brick crest was the dominant experience, not the challenge.
export const CLEAR_FRACTION=.88,ENDGAME_BRICKS=20,STALL_SECONDS=15;
// Endgame window scales with board size: a fixed 20 is 15 percent of
// Tottenham (130 bricks) but only 2.5 percent of an 812-brick crest.
export const endgameWindow=total=>clamp(Math.round(total*.04),6,ENDGAME_BRICKS);
// Pinned level orders for save migration. Old saves stored only a numeric
// unlocked count against the OLD order; mapping that count through the new
// order would silently swap which levels a player had earned.
export const OLD_LEVEL_ORDER=Object.freeze(["Manchester United", "United Kingdom", "AFC Bournemouth", "United States", "Arsenal", "England", "Aston Villa", "Scotland", "Brentford", "Wales", "Brighton & Hove Albion", "France", "Chelsea", "Germany", "Coventry City", "Italy", "Crystal Palace", "Spain", "Everton", "Portugal", "Fulham", "Netherlands", "Hull City", "Belgium", "Ipswich Town", "Ireland", "Leeds United", "Denmark", "Liverpool", "Sweden", "Manchester City", "Norway", "Newcastle United", "Finland", "Nottingham Forest", "Iceland", "Sunderland", "Switzerland", "Tottenham Hotspur", "Greece", "Brazil", "Argentina", "Canada", "Mexico", "Japan", "South Korea", "Australia", "New Zealand", "South Africa", "Jamaica"]);
export const LEVEL_ORDER=Object.freeze(["Manchester United", "Tottenham Hotspur", "Nottingham Forest", "Liverpool", "Crystal Palace", "Sunderland", "Newcastle United", "AFC Bournemouth", "Leeds United", "Argentina", "Australia", "Belgium", "Brazil", "Canada", "Denmark", "England", "Finland", "France", "Germany", "Greece", "Iceland", "Ireland", "Italy", "Jamaica", "Japan", "Mexico", "Netherlands", "New Zealand", "Norway", "Portugal", "Scotland", "South Africa", "South Korea", "Spain", "Sweden", "Switzerland", "United Kingdom", "United States", "Wales", "Fulham", "Coventry City", "Ipswich Town", "Arsenal", "Aston Villa", "Everton", "Hull City", "Brentford", "Brighton & Hove Albion", "Chelsea", "Manchester City"]);
export const POWERS=Object.freeze([
 ['wide','W','Wide paddle','A wider paddle for 20 seconds.','#54d9a1'],
 ['life','+','Extra life','Adds one life, up to nine.','#fc7baa'],
 ['catch','C','Catch','Catch balls on the paddle; launch again to release. Lasts 20 seconds.','#ffd278'],
 ['laser','L','Lasers','Hold Space or FIRE to shoot for 20 seconds.','#f47763'],
 ['triple','3','Triple ball','Split into three balls.','#8da9ff'],
 ['eight','8','Eight ball','Split into eight balls.','#b994ff'],
 ['shrink','S','Small paddle ×3','Smaller paddle, triple brick points for 20 seconds.','#ff9b57'],
 ['mega','M','Mega Ball','Larger, harder-hitting balls for 18 seconds.','#ffe15c'],
 ['blue','B','Blue Ball','Smash through breakable bricks without bouncing for 14 seconds.','#57d5ff'],
 ['two','2','Regenerating Two Ball','A lost ball regenerates while another survives. Ends if all balls are lost.','#77f2d5'],
].map(([id,code,name,description,color])=>Object.freeze({id,code,name,description,color})));
const chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function normaliseSave(v){
 const unlocked=clamp(Number.isInteger(v?.unlocked)?v.unlocked:1,1,50);
 let names;
 if(v?.version>=2&&Array.isArray(v.unlockedNames))names=v.unlockedNames.filter(n=>LEVEL_ORDER.includes(n));
 else names=OLD_LEVEL_ORDER.slice(0,unlocked); // v1 migration; idempotent once saved as v2
 if(!names.includes(LEVEL_ORDER[0]))names=[LEVEL_ORDER[0],...names];
 const currentName=LEVEL_ORDER.includes(v?.currentName)?v.currentName:(v?.version>=2?LEVEL_ORDER[unlocked-1]:OLD_LEVEL_ORDER[unlocked-1]);
 if(!names.includes(currentName))names.push(currentName);
 return {version:2,unlocked,best:clamp(Number.isFinite(v?.best)?Math.floor(v.best):0,0,999999999),completed:!!v?.completed,unlockedNames:[...new Set(names)],currentName};
}
// Playable if within the unlocked count in the new order OR specifically
// earned under the old order (identity and access both preserved).
export function isUnlocked(save,level){const s=normaliseSave(save);return level.id<=s.unlocked||s.unlockedNames.includes(level.name)}
export function mergeSaves(a,b){const x=normaliseSave(a),y=normaliseSave(b);return normaliseSave({version:2,unlocked:Math.max(x.unlocked,y.unlocked),best:Math.max(x.best,y.best),completed:x.completed||y.completed,unlockedNames:[...x.unlockedNames,...y.unlockedNames],currentName:x.currentName})}
export function recordResult(save,g){const s=normaliseSave(save);s.best=Math.max(s.best,g.score);if(LEVEL_ORDER.includes(g.level.name)){s.currentName=g.level.name;if(!s.unlockedNames.includes(g.level.name))s.unlockedNames.push(g.level.name)}if(g.phase==='won'){s.unlocked=Math.max(s.unlocked,Math.min(50,g.level.id+1));const next=LEVEL_ORDER[g.level.id];if(next){if(!s.unlockedNames.includes(next))s.unlockedNames.push(next);s.currentName=next}if(g.level.id===50)s.completed=true}return s}
function armoured(level,x,y){
 if(level.id<6)return false;
 const density=Math.max(5,15-Math.floor(level.id/5));
 // Flags are all the same rectangle, so vary the armour pattern by level.
 if(level.kind==='National flag'){
  if(level.id%3===0)return (x+y)%density===0;
  if(level.id%3===1)return y%4===0&&x%density===0;
  return (x*3+y*7)%density===0;
 }
 return (x*7+y*11)%density===0;
}
export function bricksFor(level){
 const bricks=[];
 level.rows.forEach((row,y)=>[...row].forEach((c,x)=>{if(c!=='.')bricks.push({x:48+x*15,y:70+y*15,w:14,h:14,color:level.palette[chars.indexOf(c)],hp:armoured(level,x,y)?3:1,solid:false})}));
 // Steel never encloses the artwork or counts towards completion.
 if(level.id>=10)for(const x of [20,542])for(let y=160;y<460;y+=75)bricks.push({x,y,w:14,h:30,color:'#8694a9',hp:Infinity,solid:true});
 // Flag artwork ends higher, leaving room for a steel pattern underneath
 // that changes shape from flag to flag. Every pattern leaves wide gaps.
 if(level.kind==='National flag'&&level.id>=12){
  const steel=(x,y,w=44)=>bricks.push({x,y,w,h:14,color:'#8694a9',hp:Infinity,solid:true});
  if(level.id%4===0){steel(90,430);steel(442,430);steel(266,490)}
  else if(level.id%4===1){steel(150,420);steel(382,420);steel(90,505);steel(442,505)}
  else if(level.id%4===2){steel(70,460);steel(462,460);steel(196,525,60);steel(320,525,60)}
  else{steel(120,445,60);steel(396,445,60);steel(258,520)}
 }
 return bricks;
}
export function createGame(level,carry={}){
 const g={level,phase:'ready',score:Math.max(0,carry.score||0),lives:clamp(carry.lives??3,1,9),time:0,
  paddle:WIDTH/2,target:WIDTH/2,width:104-Math.min(28,Math.floor((level.id-1)/2)),baseWidth:104-Math.min(28,Math.floor((level.id-1)/2)),
  speed:260+(level.id-1)*5,bricks:bricksFor(level),balls:[],drops:[],lasers:[],effects:{},two:false,shot:0,hits:0,seed:level.id*1009,events:[],paddleVel:0,sinceBrick:0,endgameDrop:false};
 g.total=g.bricks.filter(b=>!b.solid).length;g.remaining=g.total;
 g.clearTarget=Math.max(1,Math.ceil(g.total*CLEAR_FRACTION));
 g.balls=[newBall(g,true)];return g;
}
function random(g){g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;return g.seed/4294967296}
function newBall(g,attached=false,x=g.paddle,y=PADDLE_Y-8,angle=-Math.PI/2+.18){return {x,y,vx:Math.cos(angle)*g.speed,vy:Math.sin(angle)*g.speed,attached,offset:0,inside:new Set()}}
export function move(g,x){g.target=clamp(x,12+g.width/2,WIDTH-12-g.width/2)}
export function progress(g){
 const total=Math.max(1,g.total??g.remaining),cleared=clamp(total-g.remaining,0,total);
 const target=g.clearTarget??Math.max(1,Math.ceil(total*CLEAR_FRACTION));
 return {total,cleared,target,percent:Math.floor(cleared/total*100),
  targetPercent:Math.round(CLEAR_FRACTION*100),toClear:Math.max(0,target-cleared),
  endgame:target-cleared<=endgameWindow(total)&&target-cleared>0,endgameWindow:endgameWindow(total)};
}
function aimVelocity(g,ball){
 // Launch angle follows where the ball sits on the paddle and how fast
 // the paddle is moving, so the player can aim instead of always
 // getting the identical launch.
 const ratio=clamp((ball.offset||0)/Math.max(1,g.width/2),-1,1);
 const vx=g.speed*clamp(ratio*.75+(g.paddleVel||0)/1400,-.8,.8);
 return {vx,vy:-Math.sqrt(Math.max(1,g.speed*g.speed-vx*vx))};
}
function releaseAttached(g){
 for(const b of g.balls)if(b.attached){b.attached=false;Object.assign(b,aimVelocity(g,b))}
}
export function launch(g){if(g.phase==='ready')g.phase='playing';if(g.phase!=='playing')return;releaseAttached(g);fire(g)}
export function fire(g){if(g.phase!=='playing'||!g.effects.laser||g.shot>0)return;for(const x of [g.paddle-g.width/2+6,g.paddle+g.width/2-6])g.lasers.push({x,y:PADDLE_Y-5});g.shot=.22;g.events.push('laser')}
function split(g,count){
 const source=g.balls.find(b=>!b.attached)||g.balls[0]||newBall(g);
 while(g.balls.length<count){const angle=-Math.PI*.87+random(g)*Math.PI*.74;g.balls.push(newBall(g,false,source.x,source.y,angle))}
}
export function applyPower(g,id){
 if(!POWERS.some(p=>p.id===id))return;
 if(id==='life')g.lives=Math.min(9,g.lives+1);
 else if(id==='triple'||id==='eight')split(g,id==='triple'?3:8);
 else if(id==='two'){g.two=true;split(g,2)}
 else{g.effects[id]=id==='blue'?14:id==='mega'?18:20;if(id==='wide')delete g.effects.shrink;if(id==='shrink')delete g.effects.wide}
 g.width=g.effects.wide?g.baseWidth*1.5:g.effects.shrink?g.baseWidth*.62:g.baseWidth;
 move(g,g.target);g.events.push('power:'+id);
}
function hit(g,brick,damage=1){
 if(brick.solid||brick.hp<=0)return;
 brick.hp-=damage;g.sinceBrick=0;
 g.events.push({type:'brick',x:brick.x+brick.w/2,y:brick.y+brick.h/2,color:brick.color,broken:brick.hp<=0});
 if(brick.hp<=0){g.remaining--;g.hits++;g.score+=50*(g.effects.shrink?3:1);
  // Endgame help: once within ENDGAME_BRICKS of the clear target,
  // guarantee one laser/blue drop so the finish is reachable.
  const p=progress(g);
  if(!g.endgameDrop&&p.endgame){g.endgameDrop=true;
   const id=g.effects.laser?'blue':'laser';
   g.drops.push({x:clamp(g.paddle,60,WIDTH-60),y:Math.min(brick.y+30,PADDLE_Y-160),id});
   g.events.push('endgame-drop:'+id);}
  // Regular, seeded drops; every ability is available from the first level.
  if(g.hits%5===0||random(g)<.035){const power=POWERS[(Math.floor(g.hits/5)+g.level.id-1)%POWERS.length];g.drops.push({x:brick.x+7,y:brick.y+7,id:power.id})}
 }
}
function circleRect(b,r,rect){const dx=b.x-clamp(b.x,rect.x,rect.x+rect.w),dy=b.y-clamp(b.y,rect.y,rect.y+rect.h);return dx*dx+dy*dy<r*r}
export function tick(g,seconds,{direction=0,shoot=false}={}){
 if(!['playing','ready'].includes(g.phase)||!Number.isFinite(seconds)||seconds<=0)return;
 let left=Math.min(seconds,.1);
 while(left>0&&['playing','ready'].includes(g.phase)){
  const dt=Math.min(left,1/240);left-=dt;
  if(direction)move(g,g.target+direction*550*dt);
  const paddleStep=clamp(g.target-g.paddle,-950*dt,950*dt);
  g.paddle+=paddleStep;g.paddleVel=dt>0?paddleStep/dt:0;
  if(g.phase==='ready'){for(const b of g.balls){b.x=g.paddle;b.y=PADDLE_Y-8}continue}
  g.time+=dt;g.shot=Math.max(0,g.shot-dt);
  for(const key of Object.keys(g.effects)){g.effects[key]-=dt;
   if(g.effects[key]<=0){delete g.effects[key];
    // Catch expiring releases any held ball instead of holding it forever.
    if(key==='catch'&&g.balls.some(b=>b.attached)){releaseAttached(g);g.events.push('catch-release')}}}
  // Anti-stall: a ball looping through a cleared channel for
  // STALL_SECONDS gets its angle nudged toward the nearest brick.
  if(g.balls.some(b=>!b.attached)){
   g.sinceBrick+=dt;
   if(g.sinceBrick>=STALL_SECONDS){g.sinceBrick=0;
    const targets=g.bricks.filter(b=>!b.solid&&b.hp>0);
    const steel=g.bricks.filter(b=>b.solid&&b.hp>0);
    const blocked=(b,t)=>{for(let i=1;i<10;i++){const x=b.x+(t.x+7-b.x)*i/10,y=b.y+(t.y+7-b.y)*i/10;if(steel.some(st=>x>=st.x&&x<=st.x+st.w&&y>=st.y&&y<=st.y+st.h))return true}return false};
    // Nudge ONE ball only (free ball nearest a reachable brick); the reset
    // timer is the cooldown. Never steer the whole multi-ball set.
    let pick=null;
    for(const b of g.balls){if(b.attached)continue;
     for(const t of targets){const d=(t.x-b.x)**2+(t.y-b.y)**2+(blocked(b,t)?1e9:0);
      if(!pick||d<pick.d)pick={b,t,d}}}
    if(pick){const b=pick.b,nearest=pick.t;
     const want=Math.atan2(nearest.y+7-b.y,nearest.x+7-b.x);
     let turn=want-Math.atan2(b.vy,b.vx);
     while(turn>Math.PI)turn-=Math.PI*2;while(turn<-Math.PI)turn+=Math.PI*2;
     const angle=Math.atan2(b.vy,b.vx)+clamp(turn,-.4,.4);
     b.vx=Math.cos(angle)*g.speed;b.vy=Math.sin(angle)*g.speed;
     if(Math.abs(b.vy)<g.speed*.3){b.vy=(b.vy<0?-1:1)*g.speed*.3;
      b.vx=(b.vx<0?-1:1)*Math.sqrt(g.speed*g.speed-b.vy*b.vy)}}
    g.events.push('stall');}}
  g.width=g.effects.wide?g.baseWidth*1.5:g.effects.shrink?g.baseWidth*.62:g.baseWidth;
  move(g,g.target);if(shoot)fire(g);
  const radius=g.effects.mega?12:5;
  for(const b of g.balls){
   if(b.attached){b.x=g.paddle+b.offset;b.y=PADDLE_Y-radius-1;continue}
   const prevX=b.x,prevY=b.y;b.x+=b.vx*dt;b.y+=b.vy*dt;
   if(b.x<12+radius){b.x=12+radius;b.vx=Math.abs(b.vx)}
   if(b.x>WIDTH-12-radius){b.x=WIDTH-12-radius;b.vx=-Math.abs(b.vx)}
   if(b.y<12+radius){b.y=12+radius;b.vy=Math.abs(b.vy)}
   if(b.vy>0&&prevY+radius<=PADDLE_Y&&b.y+radius>=PADDLE_Y&&Math.abs(b.x-g.paddle)<g.width/2+radius){
    b.y=PADDLE_Y-radius-1;const offset=clamp((b.x-g.paddle)/(g.width/2),-.95,.95);
    b.vx=g.speed*clamp(offset*.86+(g.paddleVel||0)/2600,-.92,.92);b.vy=-Math.sqrt(g.speed*g.speed-b.vx*b.vx);g.events.push('paddle');
    if(g.effects.catch){b.attached=true;b.offset=clamp(b.x-g.paddle,-g.width/2+radius,g.width/2-radius)}
   }
   const touching=new Set();let bounced=false;
   for(let i=0;i<g.bricks.length;i++){
    const brick=g.bricks[i];if(brick.hp<=0||!circleRect(b,radius,brick))continue;
    touching.add(i);if(b.inside.has(i))continue;
    hit(g,brick,g.effects.mega||g.effects.blue?3:1);
    if((brick.solid||!g.effects.blue)&&!bounced){
     if(prevY+radius<=brick.y||prevY-radius>=brick.y+brick.h){b.vy=-b.vy;b.y=prevY}
     else{b.vx=-b.vx;b.x=prevX}
     bounced=true;
    }
   }
   b.inside=touching;
  }
  g.balls=g.balls.filter(b=>b.y<HEIGHT+20);
  if(g.two&&g.balls.length===1)split(g,2);
  for(const laser of g.lasers){laser.y-=650*dt;for(const brick of g.bricks)if(brick.hp>0&&laser.x>=brick.x&&laser.x<=brick.x+brick.w&&laser.y>=brick.y&&laser.y<=brick.y+brick.h){hit(g,brick);laser.y=-99;break}}
  g.lasers=g.lasers.filter(l=>l.y>0);
  g.drops=g.drops.filter(drop=>{drop.y+=125*dt;if(drop.y>=PADDLE_Y-8&&drop.y<=PADDLE_Y+18&&Math.abs(drop.x-g.paddle)<g.width/2+10){applyPower(g,drop.id);return false}return drop.y<HEIGHT+20});
  if(progress(g).toClear===0){g.phase='won';g.score+=1000+g.level.id*100;g.events.push('win');return}
  if(!g.balls.length){
   g.lives--;g.effects={};g.two=false;g.sinceBrick=0;g.drops=[];g.lasers=[];g.width=g.baseWidth;g.events.push('lost');
   if(g.lives<=0){g.phase='over';return}
   g.phase='ready';g.balls=[newBall(g,true)];return;
  }
 }
}
