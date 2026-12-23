const asset=name=>{const u=new URL(name,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('darts-model.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('darts-501.css');document.head.appendChild(css);

let save=M.normaliseSave(),storageNote='',active=false;
let muted=false,audioCtx=null,masterGain=null;
try{muted=localStorage.getItem('jd-sound-muted')==='true'}catch{}
try{save=M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY)||'null'))}
catch{storageNote='Browser save unavailable; progress lasts this session only.'}

function ensureAudio(){
 if(muted)return null;
 try{
  const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return null;
  if(!audioCtx){audioCtx=new Context();masterGain=audioCtx.createGain();masterGain.gain.value=.22;
   const comp=audioCtx.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=12;
   masterGain.connect(comp);comp.connect(audioCtx.destination)}
  if(audioCtx.state==='suspended')audioCtx.resume();
  return audioCtx;
 }catch{return null}
}
function tone(freq,{dur=.12,type='triangle',gain=.3,delay=0,slideTo=0}={}){
 const ctx=ensureAudio();if(!ctx)return;
 try{const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),t+dur);
  g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+dur+.02)}catch{}
}
const thud=()=>tone(110,{dur:.13,type:'sine',gain:.7,slideTo:55});
const trebleSound=()=>{thud();tone(1560,{dur:.18,type:'sine',gain:.22,delay:.03})};
const bigSound=()=>{[659,784,1046,1318].forEach((f,i)=>tone(f,{dur:.25,gain:.35,delay:i*.1}))};
const bustSound=()=>tone(196,{dur:.4,type:'sawtooth',gain:.16,slideTo:98});
const winSound=()=>{[523,659,784,1046,1318,1568].forEach((f,i)=>tone(f,{dur:.3,gain:.35,delay:i*.11}))};

const panel=document.createElement('section');panel.id='darts';panel.className='screen hide';
panel.innerHTML=`<header><button class="drt-btn" data-drt="home">‹ JD GAMES</button><b>DARTS 501</b><span class="drt-eyebrow">06 / ALLY PALLY</span></header>
 <div class="drt-menu">
  <p class="drt-eyebrow">501 · DOUBLE OUT · SETS &amp; LEGS</p>
  <h1>DARTS<br><em>501</em></h1>
  <p class="drt-copy">Swipe up to throw — the dotted guide previews where the dart is heading and how much it might stray. A smooth flick is tightest; a wild swipe sprays. Tap the board to aim and your hand sways around the target, more on darts two and three — time THROW when the guide steadies. Arrow keys + Space work the same way. First to zero with a double, sets are best of five legs. Eight fictional rivals stand between you and the trophy — the last one averages a ton.</p>
  <p class="drt-record"></p>
  <div class="drt-difficulty" role="group" aria-label="Difficulty"></div>
  <div class="drt-ladder"></div>
  <p class="drt-note">Fictional rivals, no real players. Progress is stored on this browser, separately from the other JD games.</p>
  <p class="drt-storage" role="status"></p>
 </div>
 <div class="drt-play" hidden>
  <div class="drt-top"><button class="drt-btn" data-drt="menu">‹ LADDER</button><span class="drt-round"></span><button class="drt-btn" data-drt="sound"></button></div>
  <div class="drt-board-score">
   <div class="drt-side you"><small>YOU</small><b class="drt-rem-you">501</b><span class="drt-sets-you"></span></div>
   <div class="drt-mid"><small>SETS · LEGS</small><b class="drt-score-line">0–0 · 0–0</b><span class="drt-turn"></span></div>
   <div class="drt-side rival"><small class="drt-rival-name">RIVAL</small><b class="drt-rem-rival">501</b><span class="drt-sets-rival"></span></div>
  </div>
  <p class="drt-status" role="status" aria-live="polite"></p>
  <div class="drt-stage"><canvas width="760" height="760" tabindex="0" role="application" aria-label="Dartboard. Swipe up to throw with a guide line, tap to aim then press Throw, or arrow keys and Space."></canvas>
   <div class="drt-banner" aria-hidden="true"></div>
   <div class="drt-overlay" hidden><div class="drt-modal" role="dialog" aria-modal="true" aria-labelledby="drt-dialog-title"><h2 id="drt-dialog-title"></h2><p class="drt-dialog-copy"></p><div class="drt-dialog-actions"></div></div></div>
  </div>
  <div class="drt-controls">
   <span class="drt-visit" aria-label="Darts thrown this visit"></span>
   <button class="drt-btn primary" data-drt="throw">THROW 🎯</button>
  </div>
  <p class="drt-note">Swipe up anywhere on the board — guide shows placement + spread · tap to set your aim, then time THROW as your hand sways (dart 3 sways most) · ←→↑↓ move aim, Space throws. Green guide = steady / smooth, red = sway or spray risk.</p>
 </div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s),canvas=$('.drt-stage canvas'),ctx=canvas.getContext('2d'),overlay=$('.drt-overlay');

const card=document.createElement('button');card.className='card play drt-card';card.id='darts-card';
card.innerHTML=`<div class="drt-card-art" aria-hidden="true">🎯</div><small>06 / DARTS 501</small><h2>DARTS 501</h2><p>ALLY PALLY • DOUBLE OUT</p><strong>PLAY NOW →</strong>`;
const slot=document.querySelector('#darts-slot');
if(slot)slot.replaceWith(card);else document.querySelector('#home .games')?.appendChild(card);
card.onclick=()=>{window.showMenu();active=true;window.show('darts');showMenu()};

function persist(){try{localStorage.setItem(M.SAVE_KEY,JSON.stringify(save))}catch{storageNote='Save unavailable. Progress is kept for this session only.'}}
function renderSound(){$('[data-drt="sound"]').textContent=muted?'SOUND (ALL GAMES): OFF':'SOUND (ALL GAMES): ON'}
document.addEventListener('jd:sound-muted',e=>{muted=!!e.detail;renderSound()});
function renderMenu(){
 const st=save.stats;
 $('.drt-record').textContent=`${save.champion?'🏆 CHAMPION · ':''}RIVALS UNLOCKED ${save.unlocked+1}/8 · WON ${st.wins}/${st.matches} · 3-DART AVG ${M.playerAverage(st).toFixed(1)} · 180s ${st.max180} · CHECKOUT ${M.checkoutPct(st).toFixed(0)}%${st.bestLeg?` · BEST LEG ${st.bestLeg} DARTS`:''}`;
 $('.drt-difficulty').innerHTML=Object.entries(M.DIFFICULTIES).map(([id,d])=>
  `<button class="drt-btn${save.difficulty===id?' primary':''}" data-difficulty="${id}" aria-pressed="${save.difficulty===id}">${d.label}</button>`).join('')
  +`<span>Hand sway + spread. Pro is the proper game; Elite is brutal.</span>`;
 $('.drt-ladder').innerHTML=M.RIVALS.map((r,i)=>{
  const locked=i>save.unlocked;
  return `<button class="drt-rival-card" data-rival="${i}" ${locked?'disabled':''} style="--rc:${r.colour}">
   <small>${r.round.toUpperCase()}</small><b>${locked?'🔒 ':''}${r.name}</b>
   <span>“${r.nick}” · AVG ${r.avg} · FIRST TO ${r.sets} SETS</span></button>`}).join('');
 $('.drt-storage').textContent=storageNote;
}
function showMenu(){stopTimers();cancelAnimationFrame(swayRaf);$('.drt-menu').hidden=false;$('.drt-play').hidden=true;renderMenu()}

// --- Match flow ------------------------------------------------------------
let match=null,visit=[],phase='idle',aim=M.targetPoint('T20'),guide=null,bannerTimer=0,timers=[],matchDifficulty='pro',lastThrowAt=0,swayOffset=0,hiddenAt=0;
const later=(fn,ms)=>{const t=setTimeout(fn,ms);timers.push(t);return t};
function stopTimers(){timers.forEach(clearTimeout);timers=[]}
const rival=()=>M.RIVALS[match.rivalIndex];
let swayRaf=0;
const tapShot=(at=performance.now())=>M.tapAimShot(aim,at-swayOffset,visit.length,matchDifficulty);
function swayLoop(){
 cancelAnimationFrame(swayRaf);
 const tick=()=>{if(active&&phase==='player'&&match&&match.winner===null&&!$('.drt-play').hidden){draw();swayRaf=requestAnimationFrame(tick)}};
 swayRaf=requestAnimationFrame(tick);
}

function startMatch(i){
 match=M.newMatch(i);matchDifficulty=save.difficulty;visit=[];phase='player';aim=M.targetPoint('T20');guide=null;
 $('.drt-menu').hidden=true;$('.drt-play').hidden=false;overlay.hidden=true;
 $('.drt-round').textContent=`${rival().round.toUpperCase()} · FIRST TO ${rival().sets} SETS · ${M.DIFFICULTIES[matchDifficulty].label}`;
 $('.drt-rival-name').textContent=rival().name.toUpperCase();
 banner(`${rival().round.toUpperCase()} — ${rival().name.toUpperCase()}`);
 if(match.turn===1)rivalTurn();else updateHud();
 draw();
}
function banner(text,ms=1600){
 const b=$('.drt-banner');b.textContent=text;b.classList.add('show');
 clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>b.classList.remove('show'),ms);
}
function setStatus(t){$('.drt-status').textContent=t}
function updateHud(){
 if(!match)return;
 const preview=phase==='player'?M.applyVisit(match.remaining[0],visit):null;
 $('.drt-rem-you').textContent=preview&&!preview.bust?preview.remaining:match.remaining[0];
 $('.drt-rem-rival').textContent=match.remaining[1];
 $('.drt-score-line').textContent=`${match.sets[0]}–${match.sets[1]} · ${match.legs[0]}–${match.legs[1]}`;
 $('.drt-sets-you').textContent='●'.repeat(match.sets[0])||'—';
 $('.drt-sets-rival').textContent='●'.repeat(match.sets[1])||'—';
 $('.drt-turn').textContent=match.winner!==null?'':phase==='player'?'YOUR THROW':`${rival().name.split(' ')[0].toUpperCase()} THROWING…`;
 $('.drt-visit').innerHTML=[0,1,2].map(i=>`<i>${visit[i]?visit[i].label:'·'}</i>`).join('');
 if(phase==='player'&&match.winner===null){swayLoop();
  const left=preview&&!preview.bust?preview.remaining:match.remaining[0];
  const route=M.checkoutRoute(left,3-visit.length);
  setStatus(route?`🎯 Checkout: ${route.join(' → ')}  (on ${left}, ${3-visit.length} dart${3-visit.length>1?'s':''} left)`
    :left<=170&&M.BOGEY.includes(left)?`On ${left} — no finish this visit, set up a double.`
    :`On ${left}. ${visit.length?`Scored ${visit.reduce((s,d)=>s+d.score,0)} so far. Dart ${visit.length+1} sways more — time it.`:'Swipe up, or time THROW when the guide steadies.'}`);
 }
}
function dialog(title,copy,buttons){
 $('#drt-dialog-title').textContent=title;$('.drt-dialog-copy').textContent=copy;
 $('.drt-dialog-actions').innerHTML=buttons.map(([id,label])=>`<button class="drt-btn primary" data-drt="${id}">${label}</button>`).join('');
 overlay.hidden=false;overlay.querySelector('button')?.focus({preventScroll:true});
}

function throwPlayerDart(point,sigma){
 const now=performance.now();
 if(phase!=='player'||match.winner!==null||visit.length>=3||now-lastThrowAt<350)return;
 lastThrowAt=now;
 const dart=M.throwAt(point,sigma);
 visit.push(dart);guide=null;
 if(dart.mult===3)trebleSound();else thud();
 const res=M.applyVisit(match.remaining[0],visit);
 draw();updateHud();
 if(res.bust){bustSound();banner('BUST!');finishVisit(0)}
 else if(res.checkout){finishVisit(0)}
 else if(visit.length>=3)finishVisit(0);
 else{
  // Aim resets to the next suggested target after every dart, and the sway
  // grows — no parking on T20 and pressing THROW three times.
  const left=M.applyVisit(match.remaining[0],visit).remaining;
  aim=M.targetPoint(M.aimLabel(left,3-visit.length));guide=null;draw();updateHud();
 }
}
function finishVisit(player){
 const darts=visit;visit=[];
 const before=match.remaining[player];
 const legDartsBefore=match.legDarts[player];
 const ev=M.recordVisit(match,player,darts);
 if(player===0){
  // Count the whole visit atomically at visit end: abandoning mid-visit
  // cannot orphan darts without points.
  let left=before,checkoutValue=0,attempts=0,used=0;
  for(const d of darts){used++;if((left<=40&&left%2===0)||left===50)attempts++;
   if(left-d.score===0&&d.isDouble){checkoutValue=left;break}
   if(left-d.score<0||left-d.score===1||left-d.score===0)break;left-=d.score}
  for(const st of [save.stats,save.byDifficulty[matchDifficulty]]){
   st.darts+=used;st.checkoutDarts+=attempts;st.points+=ev.scored;
   if(ev.scored===180)st.max180++;else if(ev.scored>=140)st.ton40++;else if(ev.scored>=100)st.ton++;
   if(ev.checkout){st.checkouts++;st.bestCheckout=Math.max(st.bestCheckout,checkoutValue);
    const legDarts=legDartsBefore+used;
    if(!st.bestLeg||legDarts<st.bestLeg)st.bestLeg=legDarts;}
  }
  if(ev.scored===180){banner('ONE HUNDRED AND EIGHTY! 🎯',2200);bigSound()}
  persist();
 }else if(ev.scored===180){banner(`${rival().name.toUpperCase()} — 180!`,2000);bigSound()}
 if(ev.matchWon)return endMatch(ev);
 if(ev.legWon){
  banner(ev.setWon?`SET ${player===0?'YOU':rival().name.toUpperCase()}!`:`LEG ${player===0?'YOU':rival().name.toUpperCase()} — ${match.lastLeg.darts} DARTS`,2000);
  if(player===0)winSound();
 }else if(!ev.bust&&ev.scored>=100&&player===0)banner(String(ev.scored)+'!',1200);
 phase='between';updateHud();draw();
 later(()=>{
  if(!active||!match||match.winner!==null)return;
  visit=[];aim=M.targetPoint(M.aimLabel(match.remaining[match.turn],3));
  if(match.turn===1)rivalTurn();else{phase='player';updateHud();draw()}
 },ev.legWon?1900:900);
}
function rivalTurn(){
 phase='rival';visit=[];updateHud();draw();
 const result=M.rivalVisit(match.remaining[1],rival().avg);
 result.darts.forEach((dart,i)=>{
  later(()=>{
   if(!active||phase!=='rival')return;
   visit.push(dart);if(dart.mult===3)trebleSound();else thud();
   draw();updateHud();
   if(i===result.darts.length-1)later(()=>{if(active&&phase==='rival')finishVisit(1)},650);
  },700*(i+1));
 });
}
function endMatch(ev){
 phase='over';save.stats.matches++;save.byDifficulty[matchDifficulty].matches++;
 const won=match.winner===0;
 if(won){save.stats.wins++;save.byDifficulty[matchDifficulty].wins++;
  if(match.rivalIndex>=save.unlocked&&match.rivalIndex<M.RIVALS.length-1)save.unlocked=match.rivalIndex+1;
  if(match.rivalIndex===M.RIVALS.length-1)save.champion=true;
  winSound();banner('🏆 MATCH WON!',2600);
 }else banner('MATCH LOST',2200);
 persist();updateHud();draw();
 const st=save.stats;
 later(()=>dialog(won?(save.champion&&match.rivalIndex===M.RIVALS.length-1?'🏆 CHAMPION!':'MATCH WON!'):'MATCH LOST',
  `${match.sets[0]}–${match.sets[1]} in sets vs ${rival().name}. Your 3-dart average ${M.playerAverage(st).toFixed(1)}, ${st.max180}×180, checkout ${M.checkoutPct(st).toFixed(0)}%.${won&&match.rivalIndex<M.RIVALS.length-1?' Next rival unlocked.':''}`,
  won&&match.rivalIndex<M.RIVALS.length-1?[['next','NEXT RIVAL →'],['menu','LADDER']]:[['rematch','REMATCH'],['menu','LADDER']]),1400);
}

// --- Drawing ---------------------------------------------------------------
const W=760,CX=380,CY=392,R=252;
const toPx=p=>({x:CX+p.x*R,y:CY-p.y*R});
let crowdDots=null;
function draw(){
 ctx.clearRect(0,0,W,W);
 // Stage: dark hall, spotlights, crowd, banner, floor.
 const bg=ctx.createLinearGradient(0,0,0,W);
 bg.addColorStop(0,'#111827');bg.addColorStop(.55,'#1e1b4b');bg.addColorStop(1,'#0f172a');
 ctx.fillStyle=bg;ctx.fillRect(0,0,W,W);
 if(!crowdDots){let s=99;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};
  crowdDots=Array.from({length:900},()=>({x:rnd()*W,y:40+rnd()*150,r:2+rnd()*3.4,h:rnd()*360}));}
 for(const d of crowdDots){ctx.fillStyle=`hsla(${d.h},55%,${38+d.h%30}%,.75)`;ctx.beginPath();ctx.arc(d.x,d.y,d.r,0,7);ctx.fill()}
 ctx.fillStyle='rgba(255,255,255,.06)';
 for(const sx of [90,W-90]){ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(CX-190,CY+80);ctx.lineTo(CX+190,CY+80);ctx.closePath();ctx.fill()}
 ctx.fillStyle='#b91c1c';ctx.fillRect(0,196,W,34);
 ctx.fillStyle='#fff';ctx.font='900 24px system-ui';ctx.textAlign='center';
 ctx.fillText('★ JD DARTS CHAMPIONSHIP ★',CX,221);
 const floor=ctx.createLinearGradient(0,CY+R+30,0,W);
 floor.addColorStop(0,'#312e81');floor.addColorStop(1,'#020617');
 ctx.fillStyle=floor;ctx.fillRect(0,CY+R+34,W,W);
 ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(CX-130,W-58);ctx.lineTo(CX+130,W-58);ctx.stroke();
 // Board surround + numbers.
 ctx.save();ctx.shadowColor='rgba(0,0,0,.7)';ctx.shadowBlur=34;ctx.shadowOffsetY=12;
 ctx.fillStyle='#171717';ctx.beginPath();ctx.arc(CX,CY,R+46,0,7);ctx.fill();ctx.restore();
 ctx.strokeStyle=rival&&match?rival().colour:'#e11d48';ctx.lineWidth=5;
 ctx.beginPath();ctx.arc(CX,CY,R+46,0,7);ctx.stroke();
 ctx.fillStyle='#f8fafc';ctx.font='800 25px system-ui';
 M.SEGMENTS.forEach((v,i)=>{const a=i*18*Math.PI/180;
  ctx.fillText(String(v),CX+Math.sin(a)*(R+27),CY-Math.cos(a)*(R+27)+8)});
 // Segments.
 const wedge=(r0,r1,i,fill)=>{const a0=(i*18-9-90)*Math.PI/180,a1=(i*18+9-90)*Math.PI/180;
  ctx.fillStyle=fill;ctx.beginPath();ctx.arc(CX,CY,r1,a0,a1);ctx.arc(CX,CY,r0,a1,a0,true);ctx.closePath();ctx.fill()};
 for(let i=0;i<20;i++){
  const light=i%2===0,ring=light?'#dc2626':'#16a34a';
  wedge(M.RADII.outerBull*R,R,i,light?'#f5e6c8':'#1c1917');
  wedge(M.RADII.trebleIn*R,M.RADII.trebleOut*R,i,ring);
  wedge(M.RADII.doubleIn*R,R,i,ring);
 }
 ctx.fillStyle='#16a34a';ctx.beginPath();ctx.arc(CX,CY,M.RADII.outerBull*R,0,7);ctx.fill();
 ctx.fillStyle='#dc2626';ctx.beginPath();ctx.arc(CX,CY,M.RADII.innerBull*R,0,7);ctx.fill();
 ctx.strokeStyle='rgba(226,232,240,.65)';ctx.lineWidth=1.6;
 for(const r of [M.RADII.innerBull,M.RADII.outerBull,M.RADII.trebleIn,M.RADII.trebleOut,M.RADII.doubleIn,1]){
  ctx.beginPath();ctx.arc(CX,CY,r*R,0,7);ctx.stroke()}
 // Guide / aim.
 if(phase==='player'&&match&&match.winner===null){
  const g=guide||tapShot();
  const p=toPx(g),label=M.scoreAt(g.x,g.y).label,onTarget=!guide&&g.baseX!==undefined&&label===M.scoreAt(g.baseX,g.baseY).label;
  ctx.strokeStyle=(guide?g.sweet:g.steady&&onTarget)?'rgba(74,222,128,.95)':onTarget?'rgba(251,191,36,.95)':'rgba(248,113,113,.95)';
  ctx.lineWidth=3;ctx.setLineDash([8,8]);
  ctx.beginPath();ctx.moveTo(CX,W-58);ctx.quadraticCurveTo(CX+(p.x-CX)*.35,CY+R+70,p.x,p.y);ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(7,g.sigma*R*2),Math.max(7,g.sigma*R*2),0,0,7);ctx.stroke();
  ctx.beginPath();ctx.arc(p.x,p.y,4,0,7);ctx.fillStyle=ctx.strokeStyle;ctx.fill();
  if(!guide&&g.baseX!==undefined){const b=toPx({x:g.baseX,y:g.baseY});
   ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(b.x-11,b.y);ctx.lineTo(b.x+11,b.y);ctx.moveTo(b.x,b.y-11);ctx.lineTo(b.x,b.y+11);ctx.stroke()}
  ctx.font='900 22px system-ui';ctx.fillStyle='#fff';
  ctx.fillText(guide?`${label} · ${g.sweet?'SMOOTH':'SPRAY RISK'}`
   :g.steady&&onTarget?`AIM ${label} · STEADY — THROW!`:onTarget?`ON ${label} — TIME IT · sway ${Math.round(g.swayMag*100)}`:`AIM ${label} · HAND SWAYING ${Math.round(g.swayMag*100)}`,CX,CY+R+72);
 }
 // Darts in board.
 visit.forEach((d,i)=>{
  const p=toPx(d),col=phase==='rival'||(phase!=='player'&&match&&match.turn===1)?'#38bdf8':'#facc15';
  ctx.strokeStyle='#e2e8f0';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+26,p.y+34);ctx.stroke();
  ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(p.x+26,p.y+34);ctx.lineTo(p.x+48,p.y+30);ctx.lineTo(p.x+34,p.y+52);ctx.closePath();ctx.fill();
  ctx.fillStyle='#0f172a';ctx.font='800 15px system-ui';ctx.fillText(d.label,p.x+40,p.y+24);
 });
}

// --- Input -----------------------------------------------------------------
let swipe=null;
const canvasPoint=e=>{const r=canvas.getBoundingClientRect();
 return {px:(e.clientX-r.left)/r.width*W,py:(e.clientY-r.top)/r.height*W,
  x:((e.clientX-r.left)/r.width*W-CX)/R,y:(CY-(e.clientY-r.top)/r.height*W)/R}};
canvas.addEventListener('pointerdown',e=>{
 if(phase!=='player'||swipe)return;
 canvas.setPointerCapture(e.pointerId);
 swipe={id:e.pointerId,x0:e.clientX,y0:e.clientY,t0:performance.now(),moved:false,guide:null};
});
canvas.addEventListener('pointermove',e=>{
 if(!swipe||e.pointerId!==swipe.id||phase!=='player')return;
 const dx=e.clientX-swipe.x0,dyUp=swipe.y0-e.clientY;
 if(Math.hypot(dx,dyUp)>14)swipe.moved=true;
 if(swipe.moved){guide=M.swipeToShot(dx,dyUp,performance.now()-swipe.t0,matchDifficulty);swipe.guide=guide;draw()}
});
canvas.addEventListener('pointerup',e=>{
 if(!swipe||e.pointerId!==swipe.id||phase!=='player'){if(swipe&&e.pointerId===swipe.id)swipe=null;return}
 const dx=e.clientX-swipe.x0,dyUp=swipe.y0-e.clientY,ms=performance.now()-swipe.t0;
 const wasSwipe=swipe.moved&&dyUp>18,preview=swipe.guide;swipe=null;
 if(wasSwipe){const shot=M.swipeToShot(dx,dyUp,ms,matchDifficulty);
  throwPlayerDart(shot,preview?preview.sigma:shot.sigma)} // sigma frozen at last preview
 else if(Math.hypot(dx,dyUp)<=14){const p=canvasPoint(e);aim={x:Math.max(-1.15,Math.min(1.15,p.x)),y:Math.max(-1.15,Math.min(1.15,p.y))};guide=null;draw()}
 else{guide=null;draw()} // failed swipe does not move aim
});
canvas.addEventListener('pointercancel',e=>{if(swipe&&e.pointerId===swipe.id){swipe=null;guide=null;draw()}});
canvas.addEventListener('keydown',e=>{
 if(phase!=='player')return;
 const step=.045;let used=true;
 if(e.code==='ArrowLeft')aim.x=Math.max(-1.15,aim.x-step);
 else if(e.code==='ArrowRight')aim.x=Math.min(1.15,aim.x+step);
 else if(e.code==='ArrowUp')aim.y=Math.min(1.15,aim.y+step);
 else if(e.code==='ArrowDown')aim.y=Math.max(-1.15,aim.y-step);
 else if(e.code==='Space'&&!e.repeat){const shot=tapShot();throwPlayerDart(shot,shot.sigma)}
 else used=false;
 if(used){e.preventDefault();guide=null;draw()}
});
panel.addEventListener('click',e=>{
 const diffBtn=e.target.closest('[data-difficulty]');
 if(diffBtn){save.difficulty=diffBtn.dataset.difficulty;persist();renderMenu();return}
 const rivalBtn=e.target.closest('[data-rival]');
 if(rivalBtn&&!rivalBtn.disabled){ensureAudio();startMatch(Number(rivalBtn.dataset.rival));return}
 const btn=e.target.closest('[data-drt]');if(!btn)return;
 const id=btn.dataset.drt;
 if(id==='home'){stopTimers();active=false;window.show('home');card.focus({preventScroll:true})}
 else if(id==='menu'){overlay.hidden=true;showMenu()}
 else if(id==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted));document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:muted}))}catch{}
  if(muted&&audioCtx)audioCtx.suspend();if(!muted)ensureAudio();renderSound()}
 else if(id==='throw'){ensureAudio();const shot=tapShot(e.timeStamp);throwPlayerDart(shot,shot.sigma)}
 else if(id==='rematch'){overlay.hidden=true;startMatch(match.rivalIndex)}
 else if(id==='next'){overlay.hidden=true;startMatch(Math.min(M.RIVALS.length-1,match.rivalIndex+1))}
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenAt=performance.now();swipe=null;guide=null;stopTimers()}
 else if(hiddenAt){swayOffset+=performance.now()-hiddenAt;hiddenAt=0;
  if(active&&match&&match.winner===null){
   if(phase==='rival'){if(visit.length)finishVisit(1);else rivalTurn()}
   else if(phase==='between'){visit=[];aim=M.targetPoint(M.aimLabel(match.remaining[match.turn],3));
    if(match.turn===1)rivalTurn();else{phase='player';updateHud();draw()}}
   else draw();
  }}
});
renderSound();renderMenu();draw();
