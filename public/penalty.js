const asset=name=>{const u=new URL(name,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const {SAVE_KEY,KEEPERS,KITS,BALLS,createMatch,resolveShot,resolveAiShot,applyPlayerShot,applyAiShot,scoreLine,normaliseSave,recordMatch,kitUnlocked,ballUnlocked}=await import(asset('penalty-model.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('penalty.css');document.head.appendChild(css);

let save=normaliseSave(),storageNote='',active=false,mode='menu',match=null,recorded=false;
let aim={x:.68,y:.75},power=.55,charging=false,chargeDir=1,anim=null,banner='',frame=0,last=0;
let muted=false,audioCtx=null,masterGain=null;
try{muted=localStorage.getItem('jd-sound-muted')==='true'}catch{}
try{save=normaliseSave(JSON.parse(localStorage.getItem(SAVE_KEY)||'null'))}catch{storageNote='Browser save unavailable; progress lasts this session only.'}
const kit=()=>KITS.find(k=>k.id===save.kit)||KITS[0];
const ballStyle=()=>BALLS.find(b=>b.id===save.ball)||BALLS[0];
const keeper=()=>KEEPERS[match?match.keeperIndex:Math.min(save.beaten,KEEPERS.length-1)];

function ensureAudio(){
 if(muted)return null;
 try{
  const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return null;
  if(!audioCtx){audioCtx=new Context();masterGain=audioCtx.createGain();masterGain.gain.value=.25;
   const comp=audioCtx.createDynamicsCompressor();comp.threshold.value=-18;comp.ratio.value=12;
   masterGain.connect(comp);comp.connect(audioCtx.destination)}
  if(audioCtx.state==='suspended')audioCtx.resume();
  return audioCtx;
 }catch{return null}
}
function tone(freq,{dur=.12,type='triangle',gain=.4,delay=0,slideTo=null}={}){
 const ctx=ensureAudio();if(!ctx)return;
 try{const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),t+dur);
  g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+dur+.02)}catch{}
}
const kickSound=()=>tone(90,{dur:.15,type:'sine',gain:.8,slideTo:45});
const goalSound=()=>{[523,659,784,1046].forEach((f,i)=>tone(f,{dur:.22,gain:.4,delay:i*.09}))};
const badSound=()=>tone(220,{dur:.35,type:'sawtooth',gain:.18,slideTo:110});
const saveSound=()=>{tone(392,{dur:.15,gain:.35});tone(587,{dur:.25,gain:.35,delay:.1})};

const panel=document.createElement('section');panel.id='penalty';panel.className='screen hide';
panel.innerHTML=`<header><button class="pen-btn" data-pen="home">‹ JD GAMES</button><b>UNITED PENALTY SHOOTOUT</b><span class="pen-eyebrow">04 / FROM THE SPOT</span></header>
 <div class="pen-menu">
  <p class="pen-eyebrow">FIVE EACH. SUDDEN DEATH. ONE CUP.</p>
  <h1>UNITED<br><em>PENALTY SHOOTOUT</em></h1>
  <p class="pen-copy">Flick to shoot, tap the goal to aim, or hold SHOOT to charge power — corners beat the keeper but spray wide if you leather it. Then it's your turn in goal: pick a dive. Keepers study your habits, so don't keep going bottom-left. Beat all eight to lift the cup and unlock kits and balls.</p>
  <p class="pen-record"></p>
  <div class="pen-ladder"></div>
  <div class="pen-row"><h2>KIT</h2><span class="pen-kits"></span></div>
  <div class="pen-row"><h2>BALL</h2><span class="pen-balls"></span></div>
  <p class="pen-note">Fictional keepers in club colours — no real players or crests, not affiliated with any club. Progress is stored on this browser, separately from the other JD games.</p>
  <p class="pen-storage" role="status"></p>
 </div>
 <div class="pen-play" hidden>
  <div class="pen-top"><button class="pen-btn" data-pen="menu">‹ LADDER</button><span class="pen-score"></span><span class="pen-dots" aria-label="Kick by kick score"></span><button class="pen-btn" data-pen="sound"></button></div>
  <p class="pen-copy pen-status" role="status" aria-live="polite"></p>
  <div class="pen-stage"><canvas width="960" height="600" tabindex="0" role="application" aria-label="Penalty goal. Flick up to shoot, tap to aim, arrow keys move the target, hold Space to charge and release to shoot."></canvas>
   <div class="pen-banner" aria-hidden="true"></div>
   <div class="pen-overlay" hidden><div class="pen-modal" role="dialog" aria-modal="true" aria-labelledby="pen-dialog-title"><h2 id="pen-dialog-title"></h2><p class="pen-dialog-copy"></p><div class="pen-dialog-actions"></div></div></div>
  </div>
  <div class="pen-controls">
   <div class="pen-power"><small>POWER — HOLD SHOOT, RELEASE TO STRIKE</small><i><em></em></i></div>
   <button class="pen-btn primary" data-pen="shoot">HOLD TO CHARGE ⚽</button>
  </div>
  <div class="pen-dive" hidden>
   ${[3,4,5,0,1,2].map(z=>`<button class="pen-btn" data-dive="${z}">${['↙ LOW LEFT','↓ LOW CENTRE','↘ LOW RIGHT','↖ TOP LEFT','↑ TOP CENTRE','↗ TOP RIGHT'][z]}</button>`).join('')}
  </div>
  <p class="pen-note">Flick up from the ball to shoot (faster flick = more power, flick angle = placement) · tap the goal to set your target, then hold/release SHOOT · ←→↑↓ move target, hold Space to charge.</p>
 </div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s),canvas=$('.pen-stage canvas'),ctx=canvas.getContext('2d'),overlay=$('.pen-overlay');

const card=document.createElement('button');card.className='card play pen-card';card.id='penalty-card';
card.innerHTML=`<div class="pen-card-art" aria-hidden="true">⚽</div><small>04 / PENALTY SHOOTOUT</small><h2>UNITED PENALTIES</h2><p>8 KEEPERS • WIN THE CUP</p><strong>PLAY NOW →</strong>`;
const slot=document.querySelector('#penalty-slot');
if(slot)slot.replaceWith(card);else document.querySelector('#home .games')?.appendChild(card);
card.onclick=()=>{window.showMenu();active=true;window.show('penalty');showMenu()};

function persist(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(save))}catch{storageNote='Save unavailable. Progress is kept for this session only.'}}
function renderSound(){$('[data-pen="sound"]').textContent=muted?'SOUND (ALL GAMES): OFF':'SOUND (ALL GAMES): ON'}
function renderMenu(){
 $('.pen-record').textContent=`🏆 CUPS ${save.trophies} · KEEPERS BEATEN ${save.beaten}/8 · GOALS ${save.goals} · BEST STREAK ${save.bestStreak} · WON ${save.wins}/${save.matches}`;
 $('.pen-ladder').innerHTML=KEEPERS.map((k,i)=>{
  const locked=i>save.beaten,done=i<save.beaten;
  return `<button class="pen-keeper" data-keeper="${i}" ${locked?'disabled':''}><span class="shirt" style="background:${k.shirt};border-color:${k.trim};color:${k.trim}">🧤</span><span>${k.round}</span><b>${done?'✅ ':''}${k.keeper}</b><small>${locked?'LOCKED — beat the keeper before':k.club+' · “'+k.taunt+'”'}</small></button>`;
 }).join('');
 $('.pen-kits').innerHTML=KITS.map(k=>`<button class="pen-chip" data-kit="${k.id}" aria-pressed="${save.kit===k.id}" ${kitUnlocked(save,k)?'':'disabled'} title="${k.label}">${kitUnlocked(save,k)?'':'🔒 '}${k.name}</button>`).join(' ');
 $('.pen-balls').innerHTML=BALLS.map(b=>`<button class="pen-chip" data-ball="${b.id}" aria-pressed="${save.ball===b.id}" ${ballUnlocked(save,b)?'':'disabled'} title="${b.label}">${ballUnlocked(save,b)?'':'🔒 '}${b.name}</button>`).join(' ');
 $('.pen-storage').textContent=storageNote;
}
function stop(){cancelAnimationFrame(frame);frame=0;last=0;charging=false}
function showMenu(){stop();mode='menu';anim=null;banner='';$('.pen-menu').hidden=false;$('.pen-play').hidden=true;overlay.hidden=true;renderMenu()}
function begin(i){
 if(i>save.beaten)return;
 match=createMatch(i);recorded=false;mode='play';anim=null;banner='';aim={x:.68,y:.75};power=.55;
 $('.pen-menu').hidden=true;$('.pen-play').hidden=false;overlay.hidden=true;renderSound();updateHud();
 canvas.focus({preventScroll:true});draw();stop();frame=requestAnimationFrame(loop);
}
function dots(list){return list.map(r=>r==='goal'?'🟢':r==='saved'?'🧤':r==='post'?'🥅':'🔴').join('')||'·'}
function updateHud(){
 if(!match)return;
 const s=scoreLine(match),k=keeper();
 $('.pen-score').textContent=`UNITED ${s.player}–${s.ai} ${k.club.toUpperCase()}${match.suddenDeath?' · SUDDEN DEATH':''}`;
 $('.pen-dots').textContent=`YOU ${dots(match.player)}  THEM ${dots(match.ai)}`;
 $('.pen-status').textContent=anim?'':match.phase==='shoot'
  ?`Your kick ${match.player.length+1} — ${k.keeper} is watching your habits${match.streak>1?` · 🔥 streak ${match.streak}`:''}. Flick, or tap a target and charge.`
  :match.phase==='save'?`Their kick ${match.ai.length+1} — you're in goal. Pick your dive!`:'';
 $('.pen-controls').hidden=match.phase!=='shoot'||!!anim;
 $('.pen-dive').hidden=match.phase!=='save'||!!anim;
 $('.pen-banner').textContent=banner;
 $('.pen-power em').style.width=`${Math.round(power*100)}%`;
}
function dialog(title,copy,buttons){
 $('#pen-dialog-title').textContent=title;$('.pen-dialog-copy').textContent=copy;
 $('.pen-dialog-actions').innerHTML=buttons.map(([id,label])=>`<button class="pen-btn primary" data-pen="${id}">${label}</button>`).join('');
 overlay.hidden=false;$('.pen-dialog-actions button')?.focus({preventScroll:true});
}
function finishMatch(){
 if(recorded)return;recorded=true;
 const won=match.winner==='player',s=scoreLine(match),k=keeper();
 save=recordMatch(save,match);persist();
 const cup=won&&match.keeperIndex===KEEPERS.length-1;
 const next=won&&match.keeperIndex<KEEPERS.length-1;
 dialog(cup?'🏆 CHAMPIONS!':won?'YOU WIN THE SHOOTOUT!':'OUT ON PENALTIES',
  `United ${s.player}–${s.ai} ${k.club}. ${cup?'You beat The Golden Glove and lifted the cup — Champions Gold kit unlocked!':won?next?`Next up: ${KEEPERS[match.keeperIndex+1].keeper} (${KEEPERS[match.keeperIndex+1].round.toLowerCase()}).`:'':'The keeper read you. Vary your corners and go again.'} Goals ${save.goals} · best streak ${save.bestStreak}.`,
  [...(next?[['next','NEXT KEEPER →']]:[]),['retry',won?'PLAY AGAIN':'TRY AGAIN'],['menu','LADDER']]);
 updateHud();
}
function shoot(){
 if(mode!=='play'||!match||match.phase!=='shoot'||anim||!overlay.hidden)return;
 ensureAudio();kickSound();
 const result=resolveShot(keeper(),aim,power,match.history);
 anim={kind:'shoot',result,t:0};
 banner='';updateHud();
}
function dive(zone){
 if(mode!=='play'||!match||match.phase!=='save'||anim||!overlay.hidden)return;
 ensureAudio();kickSound();
 anim={kind:'save',result:resolveAiShot(keeper(),zone),t:0};
 banner='';updateHud();
}
function settleAnim(){
 const {kind,result}=anim;anim=null;
 if(kind==='shoot'){
  applyPlayerShot(match,result);
  banner=result.outcome==='goal'?(result.topBins?'TOP BINS! 🎯':'GOAL! ⚽'):result.outcome==='saved'?'SAVED! 🧤':result.outcome==='post'?'OFF THE POST! 🥅':'WIDE!';
  if(result.outcome==='goal')goalSound();else badSound();
 }else{
  applyAiShot(match,result);
  banner=result.outcome==='saved'?'YOU SAVED IT! 🧤':result.outcome==='miss'?'THEY MISSED!':'THEY SCORE';
  if(result.outcome==='goal')badSound();else saveSound();
 }
 power=.55;updateHud();draw();
 if(match.phase==='done')setTimeout(()=>{if(active&&mode==='play')finishMatch()},1100);
 else setTimeout(()=>{banner='';updateHud();draw()},1100);
}

// --- Drawing -------------------------------------------------------------
const W=960,H=600,GOAL={x:180,y:90,w:600,h:300};
const goalXY=(x,y)=>({px:GOAL.x+(x+1)/2*GOAL.w,py:GOAL.y+(1-y)*GOAL.h});
function drawFigure(px,py,scale,shirt,trim,diveX=0,diveY=0){
 ctx.save();ctx.translate(px+diveX,py+diveY);ctx.rotate(diveX/160);ctx.scale(scale,scale);
 ctx.fillStyle='#111';ctx.fillRect(-16,34,12,44);ctx.fillRect(5,34,12,44); // legs
 ctx.fillStyle=shirt;ctx.fillRect(-24,-28,48,66); // torso
 ctx.fillStyle=trim;ctx.fillRect(-24,-28,48,8);
 ctx.strokeStyle=shirt;ctx.lineWidth=13;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(-22,-18);ctx.lineTo(-58,-34-Math.abs(diveX)/3);ctx.stroke();
 ctx.beginPath();ctx.moveTo(22,-18);ctx.lineTo(58,-34-Math.abs(diveX)/3);ctx.stroke();
 ctx.fillStyle='#f5f5f5'; // gloves
 ctx.beginPath();ctx.arc(-60,-36-Math.abs(diveX)/3,10,0,7);ctx.arc(60,-36-Math.abs(diveX)/3,10,0,7);ctx.fill();
 ctx.fillStyle='#e8b48c';ctx.beginPath();ctx.arc(0,-46,17,0,7);ctx.fill();
 ctx.fillStyle='#2b1c10';ctx.beginPath();ctx.arc(0,-54,17,Math.PI,0);ctx.fill();
 ctx.restore();
}
function drawBall(px,py,r){
 const b=ballStyle();
 ctx.save();ctx.beginPath();ctx.arc(px,py,r,0,7);ctx.fillStyle=b.base;ctx.fill();ctx.clip();
 ctx.fillStyle=b.patch;
 for(const [dx,dy] of [[0,0],[-.8,-.5],[.8,-.5],[-.7,.65],[.7,.65],[0,-1]]){
  ctx.beginPath();ctx.arc(px+dx*r,py+dy*r,r*.38,0,7);ctx.fill();
 }
 ctx.restore();ctx.beginPath();ctx.arc(px,py,r,0,7);ctx.strokeStyle='#00000055';ctx.stroke();
}
function draw(){
 ctx.clearRect(0,0,W,H);
 // crowd + floodlights
 ctx.fillStyle='#141a26';ctx.fillRect(0,0,W,150);
 for(let i=0;i<260;i++){const x=(i*73)%W,y=12+(i*37)%120;ctx.fillStyle=['#da291c','#f5f0e8','#fbe122','#5b7fa6'][i%4];ctx.fillRect(x,y,4,6)}
 ctx.fillStyle='#fff8d6';for(const x of [70,W-70]){ctx.beginPath();ctx.arc(x,36,16,0,7);ctx.fill()}
 // pitch
 for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#14532d':'#176b3a';ctx.fillRect(0,150+i*57,W,57)}
 ctx.strokeStyle='#ffffff88';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(60,H);ctx.lineTo(GOAL.x,GOAL.y+GOAL.h);ctx.moveTo(W-60,H);ctx.lineTo(GOAL.x+GOAL.w,GOAL.y+GOAL.h);ctx.stroke();
 // goal + net
 ctx.fillStyle='#ffffff14';ctx.fillRect(GOAL.x,GOAL.y,GOAL.w,GOAL.h);
 ctx.strokeStyle='#ffffff33';ctx.lineWidth=1;
 for(let x=GOAL.x;x<=GOAL.x+GOAL.w;x+=30){ctx.beginPath();ctx.moveTo(x,GOAL.y);ctx.lineTo(x,GOAL.y+GOAL.h);ctx.stroke()}
 for(let y=GOAL.y;y<=GOAL.y+GOAL.h;y+=30){ctx.beginPath();ctx.moveTo(GOAL.x,y);ctx.lineTo(GOAL.x+GOAL.w,y);ctx.stroke()}
 ctx.strokeStyle='#fff';ctx.lineWidth=7;ctx.strokeRect(GOAL.x,GOAL.y,GOAL.w,GOAL.h);
 if(!match)return;
 const k=keeper(),saving=match.phase==='save'||(anim&&anim.kind==='save');
 // keeper (theirs when you shoot, you in kit colours when you save)
 let diveX=0,diveY=0;
 if(anim){const e=Math.min(1,anim.t*1.6),d=anim.result.dive,c=goalXY(d.x,d.y);
  diveX=(c.px-W/2)*e*.82;diveY=(c.py-(GOAL.y+GOAL.h-70))*e*.55}
 drawFigure(W/2,GOAL.y+GOAL.h-70,1.15,saving?kit().shirt:k.shirt,saving?kit().trim:k.trim,diveX,diveY);
 // aim target
 if(match.phase==='shoot'&&!anim){
  const t=goalXY(aim.x,aim.y);
  ctx.strokeStyle='#fbe122';ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(t.px,t.py,17,0,7);ctx.stroke();
  ctx.beginPath();ctx.moveTo(t.px-24,t.py);ctx.lineTo(t.px+24,t.py);ctx.moveTo(t.px,t.py-24);ctx.lineTo(t.px,t.py+24);ctx.stroke();
 }
 // ball: on the spot, or flying to the result
 if(anim){
  const e=Math.min(1,anim.t),r=anim.result,end=goalXY(Math.max(-1.25,Math.min(1.25,r.x)),Math.max(-.1,Math.min(1.2,r.y)));
  const px=W/2+(end.px-W/2)*e,py=(H-62)+(end.py-(H-62))*e-Math.sin(e*Math.PI)*26;
  drawBall(px,py,30-17*e);
 }else drawBall(W/2,H-62,30);
 // taker hint in your kit
 if(match.phase==='shoot'&&!anim)drawFigure(W/2-95,H-92,.8,kit().shirt,kit().trim);
}
function loop(t){
 if(!active||panel.classList.contains('hide')||mode!=='play')return stop();
 const dt=last?Math.min(.05,(t-last)/1000):0;last=t;
 if(charging){power+=chargeDir*dt*1.1;if(power>=1){power=1;chargeDir=-1}if(power<=.1){power=.1;chargeDir=1}updateHud()}
 if(anim){anim.t+=dt/.62;if(anim.t>=1){draw();settleAnim()}}
 draw();
 frame=requestAnimationFrame(loop);
}

// --- Input ---------------------------------------------------------------
function act(id){
 if(id==='home'){stop();active=false;window.show('home');card.focus({preventScroll:true})}
 else if(id==='menu')showMenu();
 else if(id==='retry')begin(match.keeperIndex);
 else if(id==='next')begin(Math.min(KEEPERS.length-1,match.keeperIndex+1));
 else if(id==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted))}catch{}if(muted&&audioCtx)audioCtx.suspend();if(!muted)ensureAudio();renderSound()}
}
panel.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.keeper!==undefined)begin(Number(b.dataset.keeper));
 else if(b.dataset.kit){save.kit=b.dataset.kit;persist();renderMenu()}
 else if(b.dataset.ball){save.ball=b.dataset.ball;persist();renderMenu()}
 else if(b.dataset.dive!==undefined)dive(Number(b.dataset.dive));
 else if(b.dataset.pen&&b.dataset.pen!=='shoot')act(b.dataset.pen);
});
const shootBtn=$('[data-pen="shoot"]');
shootBtn.addEventListener('pointerdown',e=>{e.preventDefault();ensureAudio();charging=true;chargeDir=1;power=.1});
for(const ev of ['pointerup','pointercancel','pointerleave'])shootBtn.addEventListener(ev,()=>{
 if(charging){charging=false;shoot()}
});
// Tap = set target. Flick up = shoot: angle places it, speed sets power.
let gesture=null;
const toGoal=e=>{const r=canvas.getBoundingClientRect();
 return {px:(e.clientX-r.left)*W/r.width,py:(e.clientY-r.top)*H/r.height}};
canvas.addEventListener('pointerdown',e=>{
 if(mode!=='play'||!overlay.hidden||e.button!==0)return;
 e.preventDefault();ensureAudio();canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
 gesture={id:e.pointerId,...toGoal(e),at:performance.now()};
});
canvas.addEventListener('pointerup',e=>{
 if(!gesture||e.pointerId!==gesture.id||mode!=='play')return;
 const end=toGoal(e),dx=end.px-gesture.px,dy=end.py-gesture.py,dt=Math.max(30,performance.now()-gesture.at);
 const dist=Math.hypot(dx,dy);gesture=null;
 if(match.phase!=='shoot'||anim)return;
 if(dist<18){ // tap to aim
  aim={x:Math.max(-1.05,Math.min(1.05,(end.px-GOAL.x)/GOAL.w*2-1)),
       y:Math.max(0,Math.min(1.05,1-(end.py-GOAL.y)/GOAL.h))};
  draw();return;
 }
 if(dy>-40)return; // must flick upward
 aim={x:Math.max(-1.1,Math.min(1.1,dx/230)),y:Math.max(.02,Math.min(1.08,-dy/300))};
 power=Math.max(.25,Math.min(1,dist/dt*1.15));
 shoot();
});
canvas.addEventListener('pointercancel',()=>gesture=null);
window.addEventListener('keydown',e=>{
 if(!active||panel.classList.contains('hide'))return;e.stopImmediatePropagation();
 if(e.code==='Tab'&&!overlay.hidden){const bs=[...overlay.querySelectorAll('button')];
  if(e.shiftKey&&document.activeElement===bs[0]){e.preventDefault();bs.at(-1).focus()}
  else if(!e.shiftKey&&document.activeElement===bs.at(-1)){e.preventDefault();bs[0].focus()}return}
 if(mode!=='play'||!overlay.hidden)return;
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();
 if(match&&match.phase==='shoot'&&!anim){
  if(e.code==='ArrowLeft')aim.x=Math.max(-1.05,aim.x-.09);
  if(e.code==='ArrowRight')aim.x=Math.min(1.05,aim.x+.09);
  if(e.code==='ArrowUp')aim.y=Math.min(1.05,aim.y+.08);
  if(e.code==='ArrowDown')aim.y=Math.max(0,aim.y-.08);
  if(e.code==='Space'&&!e.repeat){ensureAudio();charging=true;chargeDir=1;power=.1}
  draw();
 }
 if(match&&match.phase==='save'&&!anim&&['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6'].includes(e.code))
  dive([0,1,2,3,4,5][Number(e.code.at(-1))-1]);
},true);
window.addEventListener('keyup',e=>{
 if(!active||panel.classList.contains('hide'))return;e.stopImmediatePropagation();
 if(e.code==='Space'&&charging){charging=false;shoot()}
},true);
window.addEventListener('blur',()=>{charging=false});
renderMenu();
