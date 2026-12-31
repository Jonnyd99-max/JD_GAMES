const asset=name=>{const u=new URL(name,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('pool-model.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('pool.css');document.head.appendChild(css);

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
function tone(freq,{dur=.1,type='triangle',gain=.3,delay=0,slideTo=0}={}){
 const ctx=ensureAudio();if(!ctx)return;
 try{const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),t+dur);
  g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+dur+.02)}catch{}
}
const clickSound=f=>tone(1900,{dur:.045,type:'square',gain:Math.min(.4,.08+f/900)});
const cushionSound=()=>tone(180,{dur:.08,type:'sine',gain:.25,slideTo:90});
const potSound=()=>{tone(620,{dur:.16,gain:.3,slideTo:240});tone(1240,{dur:.2,gain:.16,delay:.05})};
const foulSound=()=>tone(196,{dur:.4,type:'sawtooth',gain:.16,slideTo:98});
const winSound=()=>{[523,659,784,1046,1318].forEach((f,i)=>tone(f,{dur:.3,gain:.32,delay:i*.11}))};

const panel=document.createElement('section');panel.id='pool';panel.className='screen hide';
panel.innerHTML=`<header><button class="pl-btn" data-pl="home">‹ JD GAMES</button><b>8-BALL POOL</b><span class="pl-eyebrow">07 / THE CLUB</span></header>
 <div class="pl-menu">
  <p class="pl-eyebrow">SOLIDS · STRIPES · BLACK LAST</p>
  <h1>8-BALL<br><em>POOL</em></h1>
  <p class="pl-copy">Tap a target, then drag to fine-tune aim. Pull the cue grip straight back and release, or use the precision power slider and SHOOT. The simulated guide includes cushion banks, spin and power. Pot your group, then the black. Fouls give ball in hand. Eight fictional club rivals, first to the frames shown. Or play <b>Smash Prize</b> against the clock and spend your coins in the <b>Cue Shop</b>.</p>
  <p class="pl-record"></p>
  <div class="pl-modes">
   <button class="pl-mode-card smash" data-smash="1"><small>⏱ 60 SECONDS · ANY BALL COUNTS</small><b>💥 SMASH PRIZE</b><span>Break, pot as many as you can, chase combos and prize tiers. Clearing the rack adds 10 seconds. Coins for every tier incl. 10 participation coins — no entry fee.</span><strong class="pl-smash-best"></strong></button>
  </div>
  <div class="pl-ladder"></div>
  <section class="pl-shop" aria-label="Cue shop">
   <h2>🎱 CUE SHOP</h2>
   <p class="pl-shop-copy">Earn coins from frames, matches and Smash Prize — every cue is buyable just by playing. Perks: longer guide, stronger spin and power, steadier fine aim, pocket luck and coin bonuses.</p>
   <p class="pl-coins" role="status"></p>
   <div class="pl-cues"></div>
  </section>
  <p class="pl-note">House rules: open table until first legal pot after break; black on break is re-spotted; wrong ball first / no cushion / cue potted are fouls (ball in hand); black early or with a foul loses frame. The guide previews the actual shot with limited post-contact distance based on your cue. Cue pocket-luck never applies to cue ball or black, and its ring is drawn round pockets. Progress is stored on this browser, separately from the other JD games.</p>
  <p class="pl-storage" role="status"></p>
 </div>
 <div class="pl-play" hidden>
  <div class="pl-top"><button class="pl-btn" data-pl="menu">‹ LADDER</button><span class="pl-round"></span><button class="pl-btn" data-pl="sound"></button></div>
  <div class="pl-score">
   <div class="pl-side you"><small>YOU</small><b class="pl-group-you">OPEN TABLE</b><span class="pl-tray pl-tray-you"></span></div>
   <div class="pl-mid"><small>FRAMES</small><b class="pl-frames">0–0</b><span class="pl-turn"></span></div>
   <div class="pl-side rival"><small class="pl-rival-name">RIVAL</small><b class="pl-group-rival">OPEN TABLE</b><span class="pl-tray pl-tray-rival"></span></div>
  </div>
  <p class="pl-status" role="status" aria-live="polite"></p>
  <div class="pl-table"><div class="pl-stage"><canvas width="1080" height="580" tabindex="0" role="application" aria-label="Pool table. Tap or drag to aim, pull the cue grip to strike, or set power and spin then press Shoot. Arrow keys fine-aim, Space shoots."></canvas>
   <div class="pl-banner" aria-hidden="true"></div>
   <div class="pl-overlay" hidden><div class="pl-modal" role="dialog" aria-modal="true" aria-labelledby="pl-dialog-title"><h2 id="pl-dialog-title"></h2><p class="pl-dialog-copy"></p><div class="pl-dialog-actions"></div></div></div>
  </div></div>
  <div class="pl-controls">
   <div class="pl-fine"><button class="pl-btn" data-pl="aim-left" aria-label="Fine aim left">‹ AIM</button><button class="pl-btn" data-pl="aim-right" aria-label="Fine aim right">AIM ›</button></div>
   <label class="pl-power"><small>SHOT POWER <span class="pl-power-val"></span></small><input type="range" min="1" max="100" value="45" aria-label="Shot power"></label>
   <div class="pl-spin" role="group" aria-label="Cue spin"></div>
   <button class="pl-btn primary" data-pl="shoot">SHOOT 🎱</button>
  </div>
  <p class="pl-note">Tap or drag to aim · pull the gold cue grip back and release, or use the slider and SHOOT · ←→ fine aim, ↑↓ power, Space shoots. Spin pad: top = follow, bottom = draw, sides = english off cushions.</p>
 </div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s),canvas=$('.pl-stage canvas'),ctx=canvas.getContext('2d'),overlay=$('.pl-overlay');
const OX=40,OY=40; // table origin in canvas px; table is 1000x500

const card=document.createElement('button');card.className='card play pl-card';card.id='pool-card';
card.innerHTML=`<div class="pl-card-art" aria-hidden="true">🎱</div><small>07 / 8-BALL POOL</small><h2>POOL</h2><p>SMASH PRIZE • CUE SHOP • CLUB LADDER</p><strong>PLAY NOW →</strong>`;
const slot=document.querySelector('#pool-slot');
if(slot)slot.replaceWith(card);else document.querySelector('#home .games')?.appendChild(card);
card.onclick=()=>{window.showMenu();active=true;window.show('pool');showMenu()};

function persist(){try{localStorage.setItem(M.SAVE_KEY,JSON.stringify(save))}catch{storageNote='Save unavailable. Progress is kept for this session only.'}}
function refreshSave(){try{const raw=localStorage.getItem(M.SAVE_KEY);if(raw)save=M.normaliseSave(JSON.parse(raw))}catch{}}
function renderSound(){
 const btn=$('[data-pl="sound"]');btn.textContent=muted?'SOUND: OFF':'SOUND: ON';
 btn.setAttribute('aria-label',muted?'Turn sound on for all games':'Turn sound off for all games');
 btn.setAttribute('aria-pressed',String(!muted));
}
document.addEventListener('jd:sound-muted',e=>{muted=!!e.detail;renderSound()});
let runCue=null;const equippedCue=()=>runCue||M.cueById(save.equippedCue);
function renderMenu(){
 const st=save.stats,cue=equippedCue();
 $('.pl-record').textContent=`${save.champion?'🏆 CHAMPION · ':''}🪙 ${save.coins} COINS · CUE: ${cue.name.toUpperCase()} · RIVALS ${save.unlocked+1}/8 · WON ${st.wins}/${st.matches} · FRAMES ${st.framesWon} · BALLS POTTED ${st.ballsPotted}`;
 $('.pl-smash-best').textContent=save.smashBest.score?`BEST ${save.smashBest.score} PTS · ${save.smashBest.ballsPotted} BALLS · PLAY →`:'PLAY →';
 $('.pl-coins').textContent=`🪙 ${save.coins} coins · equipped: ${cue.name}`;
 $('.pl-cues').innerHTML=M.CUES.map(c=>{
  const owned=save.ownedCues.includes(c.id),equipped=save.equippedCue===c.id,afford=save.coins>=c.cost;
  const perks=[`Guide ×${c.guide}`,`Spin ×${c.spin}`,`Power ×${c.power}`,`Steady ×${c.steady}`,
   c.luck?`Luck +${c.luck}`:'',c.coinBonus?`Coins +${Math.round(c.coinBonus*100)}%`:''].filter(Boolean).join(' · ');
  return `<article class="pl-cue-card${equipped?' equipped':''}" style="--cue:${c.colour};--cue-accent:${c.accent}">
   <div class="pl-cue-stick" aria-hidden="true"></div><b>${c.name}</b><span>${c.blurb}</span>
   <small>${perks}</small>
   ${equipped?'<button class="pl-btn" disabled>EQUIPPED ✓</button>'
    :owned?`<button class="pl-btn" data-equip-cue="${c.id}">EQUIP</button>`
    :`<button class="pl-btn primary" data-buy-cue="${c.id}" ${afford?'':'disabled'}>BUY · 🪙 ${c.cost}</button>`}
  </article>`}).join('');
 $('.pl-ladder').innerHTML=M.RIVALS.map((r,i)=>{
  const locked=i>save.unlocked;
  return `<button class="pl-rival-card" data-rival="${i}" ${locked?'disabled':''} style="--rc:${r.colour}">
   <small>${r.round.toUpperCase()}</small><b>${locked?'🔒 ':''}${r.name}</b>
   <span>“${r.nick}” · FIRST TO ${r.frames} FRAME${r.frames>1?'S':''}</span></button>`}).join('');
 $('.pl-storage').textContent=storageNote;
}

// --- Match flow ------------------------------------------------------------
let match=null,phase='idle',aimAngle=0,power=.45,spin={x:0,y:0},anim=null,timers=[],bannerTimer=0;
let mode='match',smash=null,smashTimer=0,smashDeadline=0,smashPausedAt=0;
let clearance=0,shotEpoch=0, replayCamera=null,strikeCue=null,shotVisual=null;
const later=(fn,ms)=>{const t=setTimeout(fn,ms);timers.push(t);return t};
function stopTimers(){timers.forEach(clearTimeout);timers=[]}
const rival=()=>M.RIVALS[match.rivalIndex];
const frame=()=>match.frame;
function showMenu(){shotEpoch++;drag=null;replayCamera=null;strikeCue=null;shotVisual=null;if(mode==='smash'&&smash&&!smash.finished&&phase!=='anim')endSmash(true);
 stopTimers();clearInterval(smashTimer);anim=null;phase='idle';mode='match';smash=null;runCue=null;$('.pl-menu').hidden=false;$('.pl-play').hidden=true;renderMenu()}
function banner(text,ms=1600){
 const b=$('.pl-banner');b.textContent=text;b.classList.add('show');
 clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>b.classList.remove('show'),ms);
}
function setStatus(t){$('.pl-status').textContent=t}

const SPIN_CELLS=[['Top left',-1,1],['Top spin',0,1],['Top right',1,1],['Left spin',-1,0],['Centre',0,0],['Right spin',1,0],['Back left',-1,-1],['Back spin',0,-1],['Back right',1,-1]];
function spinIcon(x,y){
 if(!x&&!y)return '<svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.6" fill="currentColor"/></svg>';
 const deg=Math.atan2(x,y)*180/Math.PI;
 return `<svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2.5 15.5 13H2.5Z" fill="currentColor" transform="rotate(${deg} 9 9)"/></svg>`;
}
function renderSpin(){
 $('.pl-spin').innerHTML=SPIN_CELLS.map(([label,x,y])=>
  `<button data-spin="${x},${y}" class="${spin.x===x&&spin.y===y?'on':''}" aria-label="${label}" title="${label}" aria-pressed="${spin.x===x&&spin.y===y}">${spinIcon(x,y)}</button>`).join('');
}
function trayHtml(group){
 if(!group)return '<i style="--bc:#94a3b8;background:#94a3b8">?</i>';
 const ids=group==='solid'?[1,2,3,4,5,6,7]:[9,10,11,12,13,14,15];
 return ids.map(id=>{
  const down=frame().balls.find(b=>b.id===id).potted;
  return `<i class="${group==='stripe'?'stripe':''} ${down?'down':''}" style="--bc:${M.BALL_COLOURS[id]};background:${M.BALL_COLOURS[id]}">${id}</i>`;
 }).join('')+(M.remaining(frame(),group)===0?'<i style="background:#111827;color:#fff">8</i>':'');
}
function updateHud(){
 if(!match)return;
 const f=frame();
 if(mode==='smash'&&smash){
  const prize=M.smashPrize(smash.score);
  $('.pl-mid small').textContent='TIME';
  $('.pl-frames').textContent=`${Math.max(0,Math.ceil(smash.timeLeft))}s`;
  $('.pl-group-you').textContent=`${smash.score} PTS`;
  $('.pl-group-rival').textContent=prize.name.toUpperCase();
  $('.pl-tray-you').innerHTML=`<span class="pl-smash-stat">${smash.ballsPotted} potted · combo ×${smash.combo}</span>`;
  $('.pl-tray-rival').innerHTML=`<span class="pl-smash-stat">${prize.next?`${prize.next.minScore-smash.score} to ${prize.next.name}`:'TOP TIER!'}</span>`;
  $('.pl-turn').textContent=phase==='player'?'SMASH IT!':'BALLS ROLLING…';
  $('.pl-power-val').textContent=Math.round(power*100)+'%';
  $('[data-pl="shoot"]').disabled=phase!=='player'||f.ballInHand;
  return;
 }
 $('.pl-mid small').textContent='FRAMES';
 $('.pl-frames').textContent=`${match.frames[0]}–${match.frames[1]}`;
 $('.pl-group-you').textContent=f.open?'OPEN TABLE':f.groups[0].toUpperCase()+'S';
 $('.pl-group-rival').textContent=f.open?'OPEN TABLE':f.groups[1].toUpperCase()+'S';
 $('.pl-tray-you').innerHTML=trayHtml(f.groups[0]);
 $('.pl-tray-rival').innerHTML=trayHtml(f.groups[1]);
 $('.pl-turn').textContent=f.winner!==null?'FRAME OVER':f.turn===0?'YOUR SHOT':`${rival().name.toUpperCase()} TO PLAY`;
 $('.pl-power-val').textContent=`${Math.round(power*100)}% · ${equippedCue().name}`;
 $('[data-pl="shoot"]').disabled=phase!=='player'||f.ballInHand;
}
function startMatch(i){
 shotEpoch++;drag=null;replayCamera=null;strikeCue=null;shotVisual=null;rollPose.clear();power=.45;spin={x:0,y:0};$('.pl-power input').value=45;
 mode='match';smash=null;clearInterval(smashTimer);runCue=M.cueById(save.equippedCue);
 match=M.newMatch(i);clearance=0;
 $('.pl-menu').hidden=true;$('.pl-play').hidden=false;overlay.hidden=true;
 $('.pl-round').textContent=`${rival().round.toUpperCase()} · FIRST TO ${rival().frames} FRAME${rival().frames>1?'S':''}`;
 $('.pl-rival-name').textContent=rival().name.toUpperCase();
 renderSpin();banner(`${rival().round.toUpperCase()} — ${rival().name.toUpperCase()}`);
 beginTurn('Your break — aim, pull the gold grip or press SHOOT');
}
function startSmash(){
 shotEpoch++;drag=null;replayCamera=null;strikeCue=null;shotVisual=null;rollPose.clear();
 mode='smash';smash=M.newSmash();runCue=M.cueById(save.equippedCue);smashDeadline=performance.now()+60000;clearance=0;power=.85;spin={x:0,y:0};
 match={rivalIndex:0,frames:[0,0],frameNo:1,winner:null,frame:M.newFrame(0)};
 $('.pl-menu').hidden=true;$('.pl-play').hidden=false;overlay.hidden=true;
 $('.pl-round').textContent='💥 SMASH PRIZE · 60 SECONDS';
 $('.pl-rival-name').textContent='PRIZE TIER';
 $('.pl-power input').value=85;
 renderSpin();banner('💥 SMASH PRIZE!');
 beginTurn('Smash the break — any ball counts, combos multiply points!');
 clearInterval(smashTimer);
 smashTimer=setInterval(()=>{
  if(!active||mode!=='smash'||!smash||smash.finished||!overlay.hidden||document.hidden)return;
  smash.timeLeft=Math.max(0,(smashDeadline-performance.now())/1000);
  updateHud();
  if(smash.timeLeft<=0&&phase==='player')endSmash();
 },100);
}
function endSmash(silent=false){
 if(!smash||smash.finished)return;
 smash.finished=true;phase='over';clearInterval(smashTimer);
 const prize=M.smashPrize(smash.score);
 const coins=M.withCoinBonus(prize.coins,equippedCue());
 save.coins+=coins;save.stats.smashRuns++;
 if(smash.score>save.smashBest.score)
  save.smashBest={score:smash.score,ballsPotted:smash.ballsPotted,coins};
 persist();updateHud();draw();
 if(silent)return;
 if(prize.coins>=90)winSound();
 showDialog(`💥 ${prize.name.toUpperCase()} PRIZE!`,
  `${smash.score} points · ${smash.ballsPotted} balls potted · best combo ×${smash.bestCombo} · ${smash.racksCleared} rack${smash.racksCleared===1?'':'s'} cleared. You earned 🪙 ${coins} coins${equippedCue().coinBonus?' (cue bonus included)':''}. Balance: 🪙 ${save.coins}.`,
  [['smash-again','SMASH AGAIN'],['menu','LADDER & SHOP']]);
}
function beginTurn(msg){
 const f=frame();
 phase=f.turn===0?'player':'rival';
 if(f.turn===0){
  const cue=M.ball(f,0);
  const targets=M.legalTargets(f,0);
  const t=M.ball(f,targets[0]);
  if(t)aimAngle=Math.atan2(t.y-cue.y,t.x-cue.x);
  setStatus(f.ballInHand?'Ball in hand — tap the table to place the cue, then aim':msg);
  updateHud();draw();
 }else{
  setStatus(msg||`${rival().name} is lining up…`);
  updateHud();draw();
  later(aiShot,900);
 }
}
function playShot(shot,byPlayer){
 phase='anim';drag=null;const epoch=++shotEpoch;updateHud();
 const before=frame();
 const result=M.simulateShot(before,shot);shotVisual={events:result.events.filter(e=>e.type==='pot'),index:0};
 // Soundtrack from the event list, compressed to animation time.
 const frameMs=1000/60,totalMs=result.frames.length*frameMs,strikeMs=110;
 for(const e of result.events){
  const at=e.step/240*1000*(totalMs/(result.frames.length*4/240*1000));
  if(e.type==='click')later(()=>clickSound(e.force),strikeMs+Math.min(at,totalMs));
  else if(e.type==='pot')later(potSound,strikeMs+Math.min(at,totalMs));
  else if(e.type==='rail')later(cushionSound,strikeMs+Math.min(at,totalMs));
 }
 const animStart=performance.now();
 const lastPot=result.events.filter(e=>e.type==='pot'&&e.id!==0).at(-1);
 const replay=mode==='match'&&byPlayer&&lastPot&&(result.potted.filter(id=>id!==0).length>1||result.events.some(e=>e.type==='rail'&&e.step<lastPot.step))&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let replayStart=0;
 const tick=()=>{
  if(!active||phase!=='anim'||epoch!==shotEpoch)return;
  const elapsed=performance.now()-animStart;
  if(elapsed<strikeMs){strikeCue={angle:shot.angle,power:shot.power,t:elapsed/strikeMs};draw();requestAnimationFrame(tick);return}
  strikeCue=null;
  const i=Math.floor((elapsed-strikeMs)/1000*60); // frames are 1/60s sim steps
  if(i<result.frames.length){anim=result.frames[i];shotVisual.index=i;draw();requestAnimationFrame(tick);return}
  if(replay){
   if(!replayStart)replayStart=performance.now();
   const elapsed=performance.now()-replayStart;
   if(elapsed<1050){
    const end=Math.min(result.frames.length-1,Math.ceil(lastPot.step/4)+8);
    const start=Math.max(0,end-35);
    shotVisual.index=Math.min(end,start+Math.floor(elapsed/1050*(end-start)));anim=result.frames[shotVisual.index];
    const b=anim.find(b=>b.id===lastPot.id);
    replayCamera={x:OX+b.x,y:OY+b.y,zoom:1+.55*Math.sin(Math.PI*Math.min(1,elapsed/1050))};
    draw();requestAnimationFrame(tick);return;
   }
   replayCamera=null;
  }
  anim=null;shotVisual=null;
  if(mode==='smash'){
   smash.timeLeft=Math.max(0,(smashDeadline-performance.now())/1000);
   const folded=M.applySmashShot(smash,result);smash=folded.run;smashDeadline=performance.now()+smash.timeLeft*1000;
   save.stats.ballsPotted+=folded.potted.length;
   if(folded.cleared){match.frame=M.newFrame(0)}
   else{
    match.frame={...before,balls:result.balls,turn:0,winner:null,ballInHand:false,open:true,breakShot:false};
    if(folded.cuePotted){
     const cue=M.ball(match.frame,0);cue.potted=false;cue.vx=0;cue.vy=0;
     cue.x=250;cue.y=250;
     if(!M.validCuePlacement(match.frame,cue.x,cue.y)){
      outer:for(let x=120;x<920;x+=40)for(let y=80;y<440;y+=40)
       if(M.validCuePlacement(match.frame,x,y)){cue.x=x;cue.y=y;break outer}
     }
    }
   }
   persist();
   if(folded.cleared)banner('RACK CLEARED! +10s');
   else if(folded.potted.includes(8))banner('BLACK JACKPOT! 🎱');
   else if(folded.potted.length>1)banner(`${folded.potted.length} BALLS DOWN!`);
   setStatus(folded.message);
   if(smash.timeLeft<=0){updateHud();draw();later(endSmash,500);return}
   phase='player';
   const cue=M.ball(match.frame,0);
   const next=match.frame.balls.find(b=>!b.potted&&b.id!==0);
   if(next)aimAngle=Math.atan2(next.y-cue.y,next.x-cue.x);
   updateHud();draw();
   return;
  }
  const applied=M.applyShot(before,result);
  match.frame=applied.state;
  if(byPlayer){
   const mine=applied.potted.filter(id=>id!==8&&(before.open||M.groupOf(id)===before.groups[0]||applied.assigned===M.groupOf(id)));
   save.stats.ballsPotted+=applied.potted.filter(id=>id!==0).length;
   clearance=applied.legalPot?clearance+mine.length:0;
   save.stats.bestClearance=Math.max(save.stats.bestClearance,clearance);
   persist();
  }
  if(applied.foul)foulSound();
  if(applied.potted.includes(8))banner(applied.state.winner===0?'BLACK DOWN! 🏆':'BLACK DOWN');
  else if(applied.legalPot&&applied.potted.length>1)banner(`${applied.potted.length} BALLS DOWN!`);
  setStatus(applied.message);
  updateHud();draw();
  if(applied.state.winner!==null)later(frameOver,1100);
  else later(()=>beginTurn(applied.message),650);
 };
 requestAnimationFrame(tick);
}
function aiShot(){
 if(!active||phase!=='rival'||frame().winner!==null)return;
 const f=frame();
 if(f.ballInHand){
  const spot=M.bestCuePlacement(f,1,rival().skill);
  if(spot){const cue=M.ball(f,0);cue.x=spot.x;cue.y=spot.y;cue.potted=false;f.ballInHand=false}
 }
 const shot=M.chooseAiShot(f,1,rival().skill);
 setStatus(shot.safety?`${rival().name} plays safe…`:`${rival().name} goes for the ${shot.target}…`);
 playShot(shot,false);
}
function frameOver(){
 const winner=frame().winner;
 match.frames[winner]++;
 if(winner===0)save.stats.framesWon++;
 const frameCoins=M.withCoinBonus(M.coinsForFrame(match.rivalIndex,winner===0),equippedCue());
 save.coins+=frameCoins;
 updateHud();
 const target=rival().frames;
 if(match.frames[0]>=target||match.frames[1]>=target){
  match.winner=match.frames[0]>=target?0:1;
  save.stats.matches++;
  const matchCoins=M.withCoinBonus(M.coinsForMatch(match.rivalIndex,match.winner===0),equippedCue());
  save.coins+=matchCoins;
  if(match.winner===0){
   save.stats.wins++;
   if(match.rivalIndex===M.RIVALS.length-1)save.champion=true;
   save.unlocked=Math.max(save.unlocked,Math.min(M.RIVALS.length-1,match.rivalIndex+1));
   winSound();
  }
  persist();
  showDialog(match.winner===0?'🏆 MATCH WON!':'MATCH LOST',
   `${match.frames[0]}–${match.frames[1]} against ${rival().name}. ${match.winner===0?(match.rivalIndex<M.RIVALS.length-1?'Next rival unlocked.':'You are the club champion!'):'Run it back — the guide line is your friend.'} Earned 🪙 ${frameCoins+matchCoins} coins (balance 🪙 ${save.coins}) — spend them in the Cue Shop.`,
   [['rematch','REMATCH'],...(match.winner===0&&match.rivalIndex<M.RIVALS.length-1?[['next','NEXT RIVAL →']]:[]),['menu','LADDER']]);
 }else{
  persist();
  showDialog(winner===0?'FRAME WON':'FRAME LOST',
   `Frames ${match.frames[0]}–${match.frames[1]}. First to ${target}. ${match.frameNo%2?'They break next.':'You break next.'} +🪙 ${frameCoins} coins.`,

   [['next-frame','NEXT FRAME →'],['menu','LADDER']]);
 }
}
function showDialog(title,copy,actions){
 $('#pl-dialog-title').textContent=title;
 $('.pl-dialog-copy').textContent=copy;
 $('.pl-dialog-actions').innerHTML=actions.map(([id,label])=>`<button class="pl-btn${id==='menu'?'':' primary'}" data-pl="${id}">${label}</button>`).join('');
 overlay.hidden=false;
 overlay.querySelector('button')?.focus({preventScroll:true});
}
function nextFrame(){
 shotEpoch++;rollPose.clear();match.frameNo++;
 match.frame=M.newFrame(match.frameNo%2===0?1:0);
 clearance=0;overlay.hidden=true;
 banner(`FRAME ${match.frameNo}`);
 beginTurn(match.frame.turn===0?'Your break':'Their break…');
}

// --- Drawing ---------------------------------------------------------------
// Lightweight overhead renderer: cached cloth and wood textures, directional
// sphere shading, rolling markings and a short camera replay. No WebGL needed.
const rollPose=new Map();
const tabletop=document.createElement('canvas');tabletop.width=1080;tabletop.height=580;
let tableReady=false, previewCache=null, queuedDraw=0;
function seeded(){let n=4271;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
function drawBall(b){
 const x=OX+b.x,y=OY+b.y,r=M.TABLE.ballR;
 let pose=rollPose.get(b.id);if(!pose)pose={x:b.x,y:b.y,angle:0,axis:0};
 const dx=b.x-pose.x,dy=b.y-pose.y,d=Math.hypot(dx,dy);
 if(d>.05&&d<80){pose.angle+=d/r;pose.axis=Math.atan2(dy,dx)}
 pose.x=b.x;pose.y=b.y;rollPose.set(b.id,pose);
 ctx.save();ctx.fillStyle='rgba(0,0,0,.24)';ctx.beginPath();ctx.ellipse(x+4,y+r*.65,r*1.13,r*.66,0,0,7);ctx.fill();
 ctx.fillStyle='rgba(0,0,0,.32)';ctx.beginPath();ctx.ellipse(x+1,y+r*.54,r*.88,r*.54,0,0,7);ctx.fill();
 ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.clip();
 const base=b.id===0||b.id>8?'#f5f4e9':M.BALL_COLOURS[b.id];ctx.fillStyle=base;ctx.fillRect(x-r,y-r,r*2,r*2);
 // Rotate stripe and numbered medallion with distance travelled while the
 // overhead light stays fixed. Perspective compression suggests sphere roll.
 ctx.save();ctx.translate(x,y);ctx.rotate(pose.axis+Math.PI/2);
 if(b.id>8){
  ctx.fillStyle=M.BALL_COLOURS[b.id];const bend=Math.sin(pose.angle)*r*.72;
  ctx.beginPath();ctx.moveTo(-r,-r*.48+bend);ctx.quadraticCurveTo(0,-r*.69+bend,r,-r*.48+bend);ctx.lineTo(r,r*.48+bend);ctx.quadraticCurveTo(0,r*.70+bend,-r,r*.48+bend);ctx.closePath();ctx.fill();
 }
 if(b.id>0){
  const visible=anim?Math.cos(pose.angle):1,cy=anim?Math.sin(pose.angle)*r*.66:0;
  if(visible>-.7){ctx.save();ctx.translate(0,cy);ctx.scale(1,Math.max(.24,Math.abs(visible)));ctx.rotate(-pose.axis-Math.PI/2);ctx.fillStyle='#fffdf4';ctx.beginPath();ctx.arc(0,0,r*.51,0,7);ctx.fill();ctx.fillStyle='#111827';ctx.font=`900 ${r*.77}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(b.id,0,.6);ctx.restore()}
 }
 ctx.restore();
 const shade=ctx.createRadialGradient(x-r*.4,y-r*.48,r*.05,x+r*.14,y+r*.18,r*1.22);shade.addColorStop(0,'rgba(255,255,255,.94)');shade.addColorStop(.17,'rgba(255,255,255,.33)');shade.addColorStop(.48,'rgba(255,255,255,0)');shade.addColorStop(.8,'rgba(0,0,0,.16)');shade.addColorStop(1,'rgba(0,0,0,.85)');ctx.fillStyle=shade;ctx.fillRect(x-r,y-r,r*2,r*2);
 ctx.fillStyle='rgba(255,255,255,.88)';ctx.beginPath();ctx.ellipse(x-r*.38,y-r*.48,r*.29,r*.12,-.55,0,7);ctx.fill();ctx.restore();
}
function renderTable(ctx){
 const W=tabletop.width,H=tabletop.height,rng=seeded();
 // Room + table furniture.
 const room=ctx.createRadialGradient(W/2,0,80,W/2,H/2,W*.75);
 room.addColorStop(0,'#1e293b');room.addColorStop(1,'#020617');
 ctx.fillStyle=room;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='rgba(253,224,71,.10)';ctx.beginPath();ctx.ellipse(W/2,H/2,470,250,0,0,7);ctx.fill();
 const wood=ctx.createLinearGradient(0,0,0,H);
 wood.addColorStop(0,'#8a502c');wood.addColorStop(.26,'#422419');wood.addColorStop(.52,'#2d160f');wood.addColorStop(.78,'#542a1b');wood.addColorStop(1,'#93633a');
 ctx.fillStyle=wood;
 ctx.beginPath();ctx.roundRect(8,8,W-16,H-16,34);ctx.fill();
 ctx.strokeStyle='#b9945d';ctx.lineWidth=2;ctx.stroke();
 ctx.save();ctx.clip();
 for(let i=0;i<370;i++){const y=rng()*H;ctx.strokeStyle=`rgba(${i%2?'236,184,118':'16,7,4'},${.025+rng()*.095})`;ctx.lineWidth=.35+rng()*1.5;ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(W*.3,y+Math.sin(i)*4,W*.64,y+Math.cos(i)*5,W,y);ctx.stroke()}
 ctx.restore();
 const cloth=ctx.createRadialGradient(W/2,H/2,60,W/2,H/2,640);
 cloth.addColorStop(0,'#168461');cloth.addColorStop(.55,'#0c6b51');cloth.addColorStop(1,'#084735');
 // The physics plane is exactly [0,w] × [0,h]. Its outer edge is
 // the cushion nose; a ball's centre rebounds one ball radius inside it.
 // Draw the raised rails OUTSIDE that plane, never extra playable green.
 const left=OX,top=OY,right=OX+M.TABLE.w,bottom=OY+M.TABLE.h,railDepth=18;
 ctx.fillStyle=cloth;ctx.fillRect(left,top,M.TABLE.w,M.TABLE.h);
 // Fine woven texture generated once, fixed in table space.
 for(let i=0;i<21000;i++){const x=left+rng()*M.TABLE.w,y=top+rng()*M.TABLE.h;ctx.fillStyle=i%2?'rgba(255,255,228,.045)':'rgba(0,12,2,.065)';ctx.fillRect(x,y,1.1+rng()*1.7,.5+rng()*.6)}
 const edge=ctx.createLinearGradient(left,top,left,top+24);edge.addColorStop(0,'rgba(0,0,0,.38)');edge.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=edge;ctx.fillRect(left,top,M.TABLE.w,24);

 const drawRail=(innerA,innerB,outerA,outerB)=>{
  const g=ctx.createLinearGradient(innerA[0],innerA[1],outerA[0],outerA[1]);
  g.addColorStop(0,'#2dd4bf');g.addColorStop(.18,'#0f766e');g.addColorStop(.8,'#064e3b');g.addColorStop(1,'#022c22');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(...innerA);ctx.lineTo(...innerB);ctx.lineTo(...outerB);ctx.lineTo(...outerA);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#89cbae';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(...innerA);ctx.lineTo(...innerB);ctx.stroke();
 };
 drawRail([left,top],[right,top],[left-railDepth,top-railDepth],[right+railDepth,top-railDepth]);
 drawRail([left,bottom],[right,bottom],[left-railDepth,bottom+railDepth],[right+railDepth,bottom+railDepth]);
 drawRail([left,top],[left,bottom],[left-railDepth,top-railDepth],[left-railDepth,bottom+railDepth]);
 drawRail([right,top],[right,bottom],[right+railDepth,top-railDepth],[right+railDepth,bottom+railDepth]);
 // Baulk line + spots.
 ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(OX+250,OY);ctx.lineTo(OX+250,OY+M.TABLE.h);ctx.stroke();
 ctx.beginPath();ctx.arc(OX+250,OY+250,110,-Math.PI/2,Math.PI/2,true);ctx.stroke();
 for(const sx of [250,500,700]){ctx.fillStyle='rgba(255,255,255,.5)';ctx.beginPath();ctx.arc(OX+sx,OY+250,3,0,7);ctx.fill()}
 // Diamond sights.
 ctx.fillStyle='#fde68a';
 for(let i=1;i<8;i++)for(const y of [22,H-22]){ctx.beginPath();ctx.arc(OX+i*125,y,4,0,7);ctx.fill()}
 for(let i=1;i<4;i++)for(const x of [22,W-22]){ctx.beginPath();ctx.arc(x,OY+i*125,4,0,7);ctx.fill()}
 // Pockets.
 for(const p of M.POCKETS){
  // The dark opening uses the model's capture radius; the lip is decorative.
  const leather=ctx.createLinearGradient(OX+p.x-p.r,OY+p.y-p.r,OX+p.x+p.r,OY+p.y+p.r);leather.addColorStop(0,'#d8a875');leather.addColorStop(.28,'#53301c');leather.addColorStop(1,'#160d08');ctx.fillStyle=leather;ctx.beginPath();ctx.arc(OX+p.x,OY+p.y,p.r+4,0,7);ctx.fill();
  const g=ctx.createRadialGradient(OX+p.x,OY+p.y,2,OX+p.x,OY+p.y,p.r);
  g.addColorStop(0,'#000');g.addColorStop(.8,'#020617');g.addColorStop(1,'#0f172a');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(OX+p.x,OY+p.y,p.r,0,7);ctx.fill();
  }
}
function draw(){
 if(!tableReady){renderTable(tabletop.getContext('2d'));tableReady=true}
 const W=canvas.width,H=canvas.height;ctx.save();ctx.clearRect(0,0,W,H);
 if(replayCamera){const z=replayCamera.zoom;ctx.translate(Math.max(W-W*z,Math.min(0,W/2-replayCamera.x*z)),Math.max(H-H*z,Math.min(0,H/2-replayCamera.y*z)));ctx.scale(z,z)}
 ctx.drawImage(tabletop,0,0);
 for(const p of M.POCKETS){if(equippedCue().luck){ctx.save();ctx.strokeStyle='rgba(253,224,71,.85)';ctx.setLineDash([4,4]);
   ctx.beginPath();ctx.arc(OX+p.x,OY+p.y,p.r+equippedCue().luck,0,7);ctx.stroke();ctx.restore()}
 }
 if(!match){ctx.restore();return}
 const balls=anim||frame().balls;
 const cue=balls.find(b=>b.id===0);
 // Guide line for the player.
 if(phase==='player'&&frame().winner===null&&cue&&!cue.potted&&!frame().ballInHand){
  const dir={x:Math.cos(aimAngle),y:Math.sin(aimAngle)};
  const f=frame(), style=equippedCue(), key=[aimAngle,power,spin.x,spin.y,style.id,f.balls.map(b=>`${b.id}:${b.x}:${b.y}:${b.potted}`).join('|')].join(';');
  if(!previewCache||previewCache.key!==key)previewCache={key,data:M.shotPreview(f,M.applyCuePerks({angle:aimAngle,power,spin},style),style.guide)};
  const g=previewCache.data,legal=g.hit!==null&&(mode==='smash'||M.legalTargets(f,0).includes(g.hit));
  ctx.save();ctx.lineWidth=2.8;ctx.lineJoin='round';
  function line(points,color,dash){if(points.length<2)return;ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(OX+p.x,OY+p.y):ctx.moveTo(OX+p.x,OY+p.y));ctx.stroke()}
  if(!f.ballInHand){
   line(g.incoming,g.hit===null?'rgba(238,244,236,.85)':legal?'#a7f3b4':'#ff8d84',[8,7]);
   line(g.target,'#ffdc8a',[5,6]);line(g.cueAfter,'#a5dbff',[4,6]);
   if(g.contact){ctx.setLineDash([]);ctx.strokeStyle=legal?'#a7f3b4':'#ff8d84';ctx.beginPath();ctx.arc(OX+g.contact.x,OY+g.contact.y,M.TABLE.ballR,0,7);ctx.stroke()}
   const message=g.hit===null?'NO CONTACT':!legal?'FOUL BALL':g.bank?'BANK SHOT · '+g.hit:g.predictedPots.includes(g.hit)?'POT LINE · '+g.hit:'ON THE '+g.hit;
   ctx.setLineDash([]);ctx.font='800 17px system-ui';ctx.textAlign='center';const x=540,y=63,w=ctx.measureText(message).width+26;ctx.fillStyle='rgba(4,20,16,.84)';ctx.beginPath();ctx.roundRect(x-w/2,y-16,w,27,13);ctx.fill();ctx.fillStyle=legal?'#d1fae5':g.hit===null?'#e2e8f0':'#fecaca';ctx.fillText(message,x,y+3);
  }
  // Cue stick behind the ball, pulled back with power.
  ctx.setLineDash([]);
  const pull=cuePullOffset(power);
  const bx=OX+cue.x-dir.x*pull,by=OY+cue.y-dir.y*pull;
  const cueStyle=equippedCue();
  const grad=ctx.createLinearGradient(bx,by,bx-dir.x*300,by-dir.y*300);
  grad.addColorStop(0,cueStyle.accent);grad.addColorStop(.25,cueStyle.colour);grad.addColorStop(1,'#1c0a00');
  ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(bx-dir.y*2.3,by+dir.x*2.3);ctx.lineTo(bx+dir.y*2.3,by-dir.x*2.3);ctx.lineTo(bx-dir.x*300+dir.y*5,by-dir.y*300-dir.x*5);ctx.lineTo(bx-dir.x*300-dir.y*5,by-dir.y*300+dir.x*5);ctx.closePath();ctx.fill();ctx.strokeStyle='#f4e0b5';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx-dir.x*18,by-dir.y*18);ctx.stroke();
  if(cueStyle.pattern!=='plain'){ // cosmetic inlay bands near the butt
   ctx.strokeStyle=cueStyle.accent;ctx.lineWidth=8;
   for(const d of [215,240,265]){ctx.beginPath();
    ctx.moveTo(bx-dir.x*d,by-dir.y*d);ctx.lineTo(bx-dir.x*(d+10),by-dir.y*(d+10));ctx.stroke()}
  }
  // Gold grip is the pull-only hit area. Aiming anywhere else cannot fire.
  const gx=bx-dir.x*45,gy=by-dir.y*45;ctx.fillStyle='rgba(240,191,108,.95)';ctx.beginPath();ctx.arc(gx,gy,13,0,7);ctx.fill();ctx.strokeStyle='#39220d';ctx.lineWidth=2;ctx.stroke();
  ctx.restore();
 }
 for(const b of balls){
  if(!b.potted){drawBall(b);continue}
  if(!anim||!shotVisual)continue;
  const e=shotVisual.events.find(e=>e.id===b.id);if(!e)continue;
  const age=shotVisual.index-e.step/4;if(age<0||age>=9)continue;
  const near=M.POCKETS.reduce((a,p)=>Math.hypot(b.x-p.x,b.y-p.y)<Math.hypot(b.x-a.x,b.y-a.y)?p:a);
  const t=age/9,x=b.x+(near.x-b.x)*t,y=b.y+(near.y-b.y)*t,scale=Math.max(.02,1-t);
  ctx.save();ctx.globalAlpha=1-t*.75;ctx.translate(OX+x,OY+y);ctx.scale(scale,scale);ctx.translate(-OX-x,-OY-y);drawBall({...b,x,y});ctx.restore();
 }
 ctx.restore();
 if(strikeCue&&cue&&!cue.potted){
  const a=strikeCue.angle,dx=Math.cos(a),dy=Math.sin(a),pull=14+(cuePullOffset(strikeCue.power)-14)*(1-strikeCue.t)**2;
  const x=OX+cue.x-dx*pull,y=OY+cue.y-dy*pull;
  ctx.save();ctx.strokeStyle=equippedCue().colour;ctx.lineWidth=8;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-dx*300,y-dy*300);ctx.stroke();ctx.strokeStyle='#f0dfb3';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-dx*90,y-dy*90);ctx.stroke();ctx.restore();
 }
 if(replayCamera){ctx.fillStyle='rgba(2,8,12,.78)';ctx.beginPath();ctx.roundRect(22,22,142,36,7);ctx.fill();ctx.fillStyle='#f6d294';ctx.font='800 18px system-ui';ctx.textAlign='center';ctx.fillText('● REPLAY',93,46)}
}
const cuePullOffset=p=>26+p*70;
const scheduleDraw=()=>{if(!queuedDraw)queuedDraw=requestAnimationFrame(()=>{queuedDraw=0;if(active&&phase==='player')draw()})};


// --- Input -----------------------------------------------------------------
let drag=null;
const tablePoint=e=>{const r=canvas.getBoundingClientRect();
 return {x:(e.clientX-r.left)/r.width*canvas.width-OX,y:(e.clientY-r.top)/r.height*canvas.height-OY}};
canvas.addEventListener('pointerdown',e=>{
 if(phase!=='player'||drag)return;
 ensureAudio();canvas.setPointerCapture(e.pointerId);
 const p=tablePoint(e),f=frame(),cue=M.ball(f,0);
 if(f.ballInHand){
  if(M.validCuePlacement(f,p.x,p.y)){cue.x=p.x;cue.y=p.y;cue.potted=false;f.ballInHand=false;setStatus('Cue placed — aim, then pull the gold grip');updateHud()}
  else setStatus('Ball in hand — tap a clear spot to place the cue first');
  scheduleDraw();return;
 }
 const dx=Math.cos(aimAngle),dy=Math.sin(aimAngle),rx=p.x-cue.x,ry=p.y-cue.y;
 const behind=-(rx*dx+ry*dy),perp=Math.abs(rx*dy-ry*dx);
 const hitGrip=behind>20&&Math.abs(behind-(cuePullOffset(power)+45))<45&&perp<Math.max(25,16*canvas.width/canvas.getBoundingClientRect().width);
 if(hitGrip){drag={id:e.pointerId,mode:'pull',x:p.x,y:p.y,angle:aimAngle,initial:power,charge:0};setStatus('Pull straight back · release to strike');}
 else {const a=Math.atan2(ry,rx);if(Math.hypot(rx,ry)>M.TABLE.ballR*1.8)aimAngle=a;drag={id:e.pointerId,mode:'aim',last:a};}
 scheduleDraw();
});
function updateDrag(e){
 const p=tablePoint(e),cue=M.ball(frame(),0);
 if(drag.mode==='pull'){
  const dist=-(p.x-drag.x)*Math.cos(drag.angle)-(p.y-drag.y)*Math.sin(drag.angle);
  drag.charge=Math.max(0,Math.min(1,dist/150));
  power=Math.max(.01,drag.charge);$('.pl-power input').value=Math.round(power*100);updateHud();
 }else{
  const rx=p.x-cue.x,ry=p.y-cue.y;if(Math.hypot(rx,ry)<M.TABLE.ballR*1.8)return;
  const a=Math.atan2(ry,rx),delta=Math.atan2(Math.sin(a-drag.last),Math.cos(a-drag.last));
  aimAngle+=delta*.65;drag.last=a;
 }
 scheduleDraw();
}
canvas.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id&&phase==='player')updateDrag(e)});
canvas.addEventListener('pointerup',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 if(phase==='player')updateDrag(e);
 const d=drag;drag=null;
 if(phase!=='player')return;
 if(d.mode==='pull'){
  if(d.charge>=.035)shoot();
  else{power=d.initial;$('.pl-power input').value=Math.round(power*100);updateHud();setStatus('Aim, pull the grip, or press SHOOT');scheduleDraw()}
 }
});
function cancelDrag(e){if(drag&&e.pointerId===drag.id){if(drag.mode==='pull'){power=drag.initial;$('.pl-power input').value=Math.round(power*100);updateHud()}drag=null;scheduleDraw()}}
canvas.addEventListener('pointercancel',cancelDrag);canvas.addEventListener('lostpointercapture',cancelDrag);
function shoot(){
 if(phase!=='player'||frame().winner!==null||frame().ballInHand||drag)return;
 if(mode==='smash'&&performance.now()>=smashDeadline){endSmash();return}
 ensureAudio();
 playShot(M.applyCuePerks({angle:aimAngle,power,spin},equippedCue()),true);
}
canvas.addEventListener('keydown',e=>{
 if(phase!=='player')return;
 let used=true;
 if(e.code==='ArrowLeft')aimAngle-=M.fineAimStep(equippedCue());
 else if(e.code==='ArrowRight')aimAngle+=M.fineAimStep(equippedCue());
 else if(e.code==='ArrowUp'){power=Math.min(1,power+.01);$('.pl-power input').value=Math.round(power*100);updateHud()}
 else if(e.code==='ArrowDown'){power=Math.max(.01,power-.01);$('.pl-power input').value=Math.round(power*100);updateHud()}
 else if(e.code==='Space'&&!e.repeat)shoot();
 else used=false;
 if(used){e.preventDefault();draw()}
});
$('.pl-power input').addEventListener('input',e=>{if(phase!=='player'||drag){e.target.value=Math.round(power*100);return}power=Number(e.target.value)/100;updateHud();scheduleDraw()});
panel.addEventListener('click',e=>{
 const spinBtn=e.target.closest('[data-spin]');
 if(spinBtn){if(phase!=='player'||drag)return;const[x,y]=spinBtn.dataset.spin.split(',').map(Number);spin={x,y};renderSpin();scheduleDraw();return}
 if(e.target.closest('[data-smash]')){ensureAudio();startSmash();return}
 const buyBtn=e.target.closest('[data-buy-cue]');
 if(buyBtn&&!buyBtn.disabled&&phase==='idle'){refreshSave();const r=M.buyCue(save,buyBtn.dataset.buyCue);save=r.save;persist();renderMenu();draw();return}
 const equipBtn=e.target.closest('[data-equip-cue]');
 if(equipBtn&&phase==='idle'){refreshSave();const r=M.equipCue(save,equipBtn.dataset.equipCue);save=r.save;persist();renderMenu();draw();return}
 const rivalBtn=e.target.closest('[data-rival]');
 if(rivalBtn&&!rivalBtn.disabled){ensureAudio();startMatch(Number(rivalBtn.dataset.rival));return}
 const btn=e.target.closest('[data-pl]');if(!btn)return;
 const id=btn.dataset.pl;
 if(id==='home'){shotEpoch++;replayCamera=null;strikeCue=null;shotVisual=null;drag=null;if(mode==='smash'&&smash&&!smash.finished&&phase!=='anim')endSmash(true);stopTimers();clearInterval(smashTimer);active=false;phase='idle';runCue=null;window.show('home');card.focus({preventScroll:true})}
 else if(id==='menu'){overlay.hidden=true;showMenu()}
 else if(id==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted));document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:muted}))}catch{}
  if(muted&&audioCtx)audioCtx.suspend();if(!muted)ensureAudio();renderSound()}
 else if(id==='shoot')shoot();
 else if(id==='aim-left'&&phase==='player'&&!drag){aimAngle-=M.fineAimStep(equippedCue());scheduleDraw()}
 else if(id==='aim-right'&&phase==='player'&&!drag){aimAngle+=M.fineAimStep(equippedCue());scheduleDraw()}
 else if(id==='rematch'){overlay.hidden=true;startMatch(match.rivalIndex)}
 else if(id==='next'){overlay.hidden=true;startMatch(Math.min(M.RIVALS.length-1,match.rivalIndex+1))}
 else if(id==='next-frame')nextFrame();
 else if(id==='smash-again'){overlay.hidden=true;startSmash()}
});
window.addEventListener('storage',e=>{if(e.key===M.SAVE_KEY&&phase==='idle')refreshSave(),renderMenu()});
document.addEventListener('visibilitychange',()=>{
 if(mode!=='smash'||!smash||smash.finished)return;
 if(document.hidden)smashPausedAt=performance.now();
 else if(smashPausedAt){smashDeadline+=performance.now()-smashPausedAt;smashPausedAt=0}
});
renderSound();renderMenu();renderSpin();draw();
