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
  <p class="pl-copy">Drag on the table to aim — the guide line shows the ghost ball, first contact, with approximate target/deflection lines after contact. Set power with the slider (or drag back and release to strike), add top, back or side spin, then SHOOT. Pot your group, then the black. Fouls give ball in hand. Eight fictional club rivals, first to the frames shown. Or play <b>Smash Prize</b> against the clock and spend your coins in the <b>Cue Shop</b>.</p>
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
  <p class="pl-note">House rules: open table until first legal pot after break; black on break is re-spotted; wrong ball first / no cushion / cue potted are fouls (ball in hand); black early or with a foul loses frame. Guide post-contact lines are approximate. Cue pocket-luck never applies to cue ball or black, and its ring is drawn round pockets. Progress is stored on this browser, separately from the other JD games.</p>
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
  <div class="pl-table"><div class="pl-stage"><canvas width="1080" height="580" tabindex="0" role="application" aria-label="Pool table. Drag to aim with a guide line, set power and spin, then press Shoot. Arrow keys fine-aim, Space shoots."></canvas>
   <div class="pl-banner" aria-hidden="true"></div>
   <div class="pl-overlay" hidden><div class="pl-modal" role="dialog" aria-modal="true" aria-labelledby="pl-dialog-title"><h2 id="pl-dialog-title"></h2><p class="pl-dialog-copy"></p><div class="pl-dialog-actions"></div></div></div>
  </div></div>
  <div class="pl-controls">
   <div class="pl-fine"><button class="pl-btn" data-pl="aim-left" aria-label="Fine aim left">‹ AIM</button><button class="pl-btn" data-pl="aim-right" aria-label="Fine aim right">AIM ›</button></div>
   <label class="pl-power"><small>POWER <span class="pl-power-val"></span></small><input type="range" min="5" max="100" value="45" aria-label="Shot power"></label>
   <div class="pl-spin" role="group" aria-label="Cue spin"></div>
   <button class="pl-btn primary" data-pl="shoot">SHOOT 🎱</button>
  </div>
  <p class="pl-note">Drag to aim (guide = ghost ball + target line + cue deflection) · drag back from the cue and release to strike with that power · ←→ fine aim, ↑↓ power, Space shoots. Spin pad: top = follow, bottom = draw, sides = english off cushions.</p>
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
let clearance=0;
const later=(fn,ms)=>{const t=setTimeout(fn,ms);timers.push(t);return t};
function stopTimers(){timers.forEach(clearTimeout);timers=[]}
const rival=()=>M.RIVALS[match.rivalIndex];
const frame=()=>match.frame;
function showMenu(){if(mode==='smash'&&smash&&!smash.finished&&phase!=='anim')endSmash(true);
 stopTimers();clearInterval(smashTimer);anim=null;phase='idle';mode='match';smash=null;runCue=null;$('.pl-menu').hidden=false;$('.pl-play').hidden=true;renderMenu()}
function banner(text,ms=1600){
 const b=$('.pl-banner');b.textContent=text;b.classList.add('show');
 clearTimeout(bannerTimer);bannerTimer=setTimeout(()=>b.classList.remove('show'),ms);
}
function setStatus(t){$('.pl-status').textContent=t}

const SPIN_CELLS=[['↖',-1,1],['▲',0,1],['↗',1,1],['◀',-1,0],['●',0,0],['▶',1,0],['↙',-1,-1],['▼',0,-1],['↘',1,-1]];
function renderSpin(){
 $('.pl-spin').innerHTML=SPIN_CELLS.map(([label,x,y])=>
  `<button data-spin="${x},${y}" class="${spin.x===x&&spin.y===y?'on':''}" aria-label="Spin ${label}" aria-pressed="${spin.x===x&&spin.y===y}">${label}</button>`).join('');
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
  $('[data-pl="shoot"]').disabled=phase!=='player';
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
 $('[data-pl="shoot"]').disabled=phase!=='player';
}
function startMatch(i){
 mode='match';smash=null;clearInterval(smashTimer);runCue=M.cueById(save.equippedCue);
 match=M.newMatch(i);clearance=0;
 $('.pl-menu').hidden=true;$('.pl-play').hidden=false;overlay.hidden=true;
 $('.pl-round').textContent=`${rival().round.toUpperCase()} · FIRST TO ${rival().frames} FRAME${rival().frames>1?'S':''}`;
 $('.pl-rival-name').textContent=rival().name.toUpperCase();
 renderSpin();banner(`${rival().round.toUpperCase()} — ${rival().name.toUpperCase()}`);
 beginTurn('Your break — drag to aim, power up and SHOOT');
}
function startSmash(){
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
 phase='anim';updateHud();
 const before=frame();
 const result=M.simulateShot(before,shot);
 // Soundtrack from the event list, compressed to animation time.
 const frameMs=1000/60,totalMs=result.frames.length*frameMs;
 for(const e of result.events){
  const at=e.step/240*1000*(totalMs/(result.frames.length*4/240*1000));
  if(e.type==='click')later(()=>clickSound(e.force),Math.min(at,totalMs));
  else if(e.type==='pot')later(potSound,Math.min(at,totalMs));
  else if(e.type==='rail')later(cushionSound,Math.min(at,totalMs));
 }
 const animStart=performance.now();
 const tick=()=>{
  if(!active||phase!=='anim')return;
  const i=Math.floor((performance.now()-animStart)/1000*60); // frames are 1/60s sim steps, any refresh rate
  anim=result.frames[Math.min(i,result.frames.length-1)];
  draw();
  if(i<result.frames.length){requestAnimationFrame(tick);return}
  anim=null;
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
 match.frameNo++;
 match.frame=M.newFrame(match.frameNo%2===0?1:0);
 clearance=0;overlay.hidden=true;
 banner(`FRAME ${match.frameNo}`);
 beginTurn(match.frame.turn===0?'Your break':'Their break…');
}

// --- Drawing ---------------------------------------------------------------
function drawBall(b){
 const x=OX+b.x,y=OY+b.y,r=M.TABLE.ballR;
 ctx.save();
 ctx.fillStyle='rgba(0,0,0,.35)';ctx.beginPath();ctx.ellipse(x+3,y+r*.75,r*.95,r*.42,0,0,7);ctx.fill();
 const grad=ctx.createRadialGradient(x-r*.35,y-r*.4,r*.15,x,y,r);
 if(b.id===0){grad.addColorStop(0,'#ffffff');grad.addColorStop(1,'#cbd5e1')}
 else if(b.id>8){grad.addColorStop(0,'#ffffff');grad.addColorStop(.55,'#f8fafc');grad.addColorStop(1,'#94a3b8')}
 else{grad.addColorStop(0,'#ffffff');grad.addColorStop(.25,M.BALL_COLOURS[b.id]);grad.addColorStop(1,M.BALL_COLOURS[b.id])}
 ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
 if(b.id>8){ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.clip();
  ctx.fillStyle=M.BALL_COLOURS[b.id];ctx.fillRect(x-r,y-r*.52,r*2,r*1.04);ctx.restore()}
 if(b.id>0){
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,r*.52,0,7);ctx.fill();
  ctx.fillStyle='#111827';ctx.font=`900 ${r*.72}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(b.id,x,y+1);
 }
 ctx.fillStyle='rgba(255,255,255,.75)';ctx.beginPath();ctx.arc(x-r*.36,y-r*.42,r*.2,0,7);ctx.fill();
 ctx.restore();
}
function draw(){
 const W=canvas.width,H=canvas.height;
 // Room + table furniture.
 const room=ctx.createRadialGradient(W/2,0,80,W/2,H/2,W*.75);
 room.addColorStop(0,'#1e293b');room.addColorStop(1,'#020617');
 ctx.fillStyle=room;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='rgba(253,224,71,.10)';ctx.beginPath();ctx.ellipse(W/2,H/2,470,250,0,0,7);ctx.fill();
 const wood=ctx.createLinearGradient(0,0,0,H);
 wood.addColorStop(0,'#7c2d12');wood.addColorStop(.5,'#431407');wood.addColorStop(1,'#7c2d12');
 ctx.fillStyle=wood;
 ctx.beginPath();ctx.roundRect(8,8,W-16,H-16,34);ctx.fill();
 ctx.strokeStyle='#f59e0b';ctx.lineWidth=2;ctx.stroke();
 const cloth=ctx.createRadialGradient(W/2,H/2,60,W/2,H/2,640);
 cloth.addColorStop(0,'#0f766e');cloth.addColorStop(.7,'#115e59');cloth.addColorStop(1,'#042f2e');
 // The physics plane is exactly [0,w] × [0,h]. Its outer edge is
 // the cushion nose; a ball's centre rebounds one ball radius inside it.
 // Draw the raised rails OUTSIDE that plane, never extra playable green.
 const left=OX,top=OY,right=OX+M.TABLE.w,bottom=OY+M.TABLE.h,railDepth=18;
 ctx.fillStyle=cloth;ctx.fillRect(left,top,M.TABLE.w,M.TABLE.h);
 const drawRail=(innerA,innerB,outerA,outerB)=>{
  const g=ctx.createLinearGradient(innerA[0],innerA[1],outerA[0],outerA[1]);
  g.addColorStop(0,'#2dd4bf');g.addColorStop(.18,'#0f766e');g.addColorStop(.8,'#064e3b');g.addColorStop(1,'#022c22');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(...innerA);ctx.lineTo(...innerB);ctx.lineTo(...outerB);ctx.lineTo(...outerA);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#99f6e4';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(...innerA);ctx.lineTo(...innerB);ctx.stroke();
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
  ctx.fillStyle='#78350f';ctx.beginPath();ctx.arc(OX+p.x,OY+p.y,p.r+3,0,7);ctx.fill();
  const g=ctx.createRadialGradient(OX+p.x,OY+p.y,2,OX+p.x,OY+p.y,p.r);
  g.addColorStop(0,'#000');g.addColorStop(.8,'#020617');g.addColorStop(1,'#0f172a');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(OX+p.x,OY+p.y,p.r,0,7);ctx.fill();
  if(equippedCue().luck){ctx.save();ctx.strokeStyle='rgba(253,224,71,.85)';ctx.setLineDash([4,4]);
   ctx.beginPath();ctx.arc(OX+p.x,OY+p.y,p.r+equippedCue().luck,0,7);ctx.stroke();ctx.restore()}
 }
 if(!match)return;
 const balls=anim||frame().balls;
 const cue=balls.find(b=>b.id===0);
 // Guide line for the player.
 if(phase==='player'&&frame().winner===null&&cue&&!cue.potted){
  const dir={x:Math.cos(aimAngle),y:Math.sin(aimAngle)};
  // First ball the cue would meet along the aim line.
  let hit=null,hitDist=Infinity;
  for(const b of frame().balls){
   if(b.potted||b.id===0)continue;
   const vx=b.x-cue.x,vy=b.y-cue.y,along=vx*dir.x+vy*dir.y;
   if(along<=0)continue;
   const perp=Math.abs(vx*dir.y-vy*dir.x);
   const contact=along-Math.sqrt(Math.max(0,(M.TABLE.ballR*2)**2-perp**2));
   if(perp<M.TABLE.ballR*2&&contact<hitDist){hit=b;hitDist=contact}
  }
  ctx.save();ctx.lineWidth=3;ctx.setLineDash([10,8]);
  if(hit){
   const gx=cue.x+dir.x*hitDist,gy=cue.y+dir.y*hitDist;
   const legal=mode==='smash'||M.legalTargets(frame(),0).includes(hit.id);
   ctx.strokeStyle=legal?'rgba(74,222,128,.95)':'rgba(248,113,113,.95)';
   ctx.beginPath();ctx.moveTo(OX+cue.x,OY+cue.y);ctx.lineTo(OX+gx,OY+gy);ctx.stroke();
   ctx.setLineDash([]);
   ctx.beginPath();ctx.arc(OX+gx,OY+gy,M.TABLE.ballR,0,7);ctx.stroke();
   // Target direction + cue deflection.
   const td={x:hit.x-gx,y:hit.y-gy},tl=Math.hypot(td.x,td.y)||1;td.x/=tl;td.y/=tl;
   ctx.strokeStyle='rgba(253,224,71,.95)';
   ctx.setLineDash([5,6]);ctx.beginPath();ctx.moveTo(OX+hit.x,OY+hit.y);ctx.lineTo(OX+hit.x+td.x*90*equippedCue().guide,OY+hit.y+td.y*90*equippedCue().guide);ctx.stroke();
   const dot=dir.x*td.x+dir.y*td.y;
   const defl={x:dir.x-td.x*dot,y:dir.y-td.y*dot},dl=Math.hypot(defl.x,defl.y);
   if(dl>.08){ctx.strokeStyle='rgba(125,211,252,.9)';
    ctx.beginPath();ctx.moveTo(OX+gx,OY+gy);ctx.lineTo(OX+gx+defl.x/dl*55*equippedCue().guide,OY+gy+defl.y/dl*55*equippedCue().guide);ctx.stroke()}
   ctx.font='900 19px system-ui';ctx.textAlign='center';
   ctx.fillStyle=legal?'#4ade80':'#f87171';
   ctx.fillText(legal?`ON THE ${hit.id} · approx after contact${equippedCue().luck?' ✨':''}`:`${hit.id} — FOUL BALL`,OX+hit.x,OY+hit.y-26);
  }else{
   ctx.strokeStyle='rgba(226,232,240,.8)';
   ctx.beginPath();ctx.moveTo(OX+cue.x,OY+cue.y);
   ctx.lineTo(OX+cue.x+dir.x*260*equippedCue().guide,OY+cue.y+dir.y*260*equippedCue().guide);ctx.stroke();
  }
  // Cue stick behind the ball, pulled back with power.
  ctx.setLineDash([]);
  const pull=26+power*70;
  const bx=OX+cue.x-dir.x*pull,by=OY+cue.y-dir.y*pull;
  const cueStyle=equippedCue();
  const grad=ctx.createLinearGradient(bx,by,bx-dir.x*300,by-dir.y*300);
  grad.addColorStop(0,cueStyle.accent);grad.addColorStop(.25,cueStyle.colour);grad.addColorStop(1,'#1c0a00');
  ctx.strokeStyle=grad;ctx.lineWidth=7;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx-dir.x*300,by-dir.y*300);ctx.stroke();
  if(cueStyle.pattern!=='plain'){ // cosmetic inlay bands near the butt
   ctx.strokeStyle=cueStyle.accent;ctx.lineWidth=8;
   for(const d of [215,240,265]){ctx.beginPath();
    ctx.moveTo(bx-dir.x*d,by-dir.y*d);ctx.lineTo(bx-dir.x*(d+10),by-dir.y*(d+10));ctx.stroke()}
  }
  ctx.restore();
 }
 for(const b of balls)if(!b.potted)drawBall(b);
}

// --- Input -----------------------------------------------------------------
let drag=null;
const tablePoint=e=>{const r=canvas.getBoundingClientRect();
 return {x:(e.clientX-r.left)/r.width*canvas.width-OX,y:(e.clientY-r.top)/r.height*canvas.height-OY}};
canvas.addEventListener('pointerdown',e=>{
 if(phase!=='player'||drag)return;
 ensureAudio();canvas.setPointerCapture(e.pointerId);
 const p=tablePoint(e),f=frame(),cue=M.ball(f,0);
 if(f.ballInHand){
  if(M.validCuePlacement(f,p.x,p.y)){cue.x=p.x;cue.y=p.y;cue.potted=false;f.ballInHand=false;
   setStatus('Cue placed — drag to aim')}
  else setStatus('Ball in hand — tap a clear spot to place the cue first');
  draw();return;
 }
 drag={id:e.pointerId,x0:p.x,y0:p.y,cueX:cue.x,cueY:cue.y,moved:false};
 aimAngle=Math.atan2(p.y-cue.y,p.x-cue.x);draw();
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id||phase!=='player')return;
 const p=tablePoint(e),cue=M.ball(frame(),0);
 const distFromCue=Math.hypot(p.x-cue.x,p.y-cue.y);
 if(Math.hypot(p.x-drag.x0,p.y-drag.y0)>12)drag.moved=true;
 // Dragging away from the cue on the aim line charges power; otherwise aim.
 const dir={x:Math.cos(aimAngle),y:Math.sin(aimAngle)};
 const behind=(cue.x-p.x)*dir.x+(cue.y-p.y)*dir.y;
 if(drag.moved&&behind>30&&distFromCue<340){
  power=Math.min(1,Math.max(.05,behind/300));
  $('.pl-power input').value=Math.round(power*100);updateHud();
 }else{
  aimAngle=Math.atan2(p.y-cue.y,p.x-cue.x);
 }
 draw();
});
canvas.addEventListener('pointerup',e=>{
 if(!drag||e.pointerId!==drag.id||phase!=='player'){if(drag&&e.pointerId===drag.id)drag=null;return}
 const p=tablePoint(e),cue=M.ball(frame(),0);
 const dir={x:Math.cos(aimAngle),y:Math.sin(aimAngle)};
 const behind=(cue.x-p.x)*dir.x+(cue.y-p.y)*dir.y;
 const wasPull=drag.moved&&behind>55;drag=null;
 if(wasPull)shoot();
});
canvas.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.id){drag=null;draw()}});
function shoot(){
 if(phase!=='player'||frame().winner!==null||frame().ballInHand)return;
 if(mode==='smash'&&performance.now()>=smashDeadline){endSmash();return}
 ensureAudio();
 playShot(M.applyCuePerks({angle:aimAngle,power,spin},equippedCue()),true);
}
canvas.addEventListener('keydown',e=>{
 if(phase!=='player')return;
 let used=true;
 if(e.code==='ArrowLeft')aimAngle-=M.fineAimStep(equippedCue());
 else if(e.code==='ArrowRight')aimAngle+=M.fineAimStep(equippedCue());
 else if(e.code==='ArrowUp'){power=Math.min(1,power+.05);$('.pl-power input').value=Math.round(power*100);updateHud()}
 else if(e.code==='ArrowDown'){power=Math.max(.05,power-.05);$('.pl-power input').value=Math.round(power*100);updateHud()}
 else if(e.code==='Space'&&!e.repeat)shoot();
 else used=false;
 if(used){e.preventDefault();draw()}
});
$('.pl-power input').addEventListener('input',e=>{power=Number(e.target.value)/100;updateHud();draw()});
panel.addEventListener('click',e=>{
 const spinBtn=e.target.closest('[data-spin]');
 if(spinBtn){const[x,y]=spinBtn.dataset.spin.split(',').map(Number);spin={x,y};renderSpin();return}
 if(e.target.closest('[data-smash]')){ensureAudio();startSmash();return}
 const buyBtn=e.target.closest('[data-buy-cue]');
 if(buyBtn&&!buyBtn.disabled&&phase==='idle'){refreshSave();const r=M.buyCue(save,buyBtn.dataset.buyCue);save=r.save;persist();renderMenu();draw();return}
 const equipBtn=e.target.closest('[data-equip-cue]');
 if(equipBtn&&phase==='idle'){refreshSave();const r=M.equipCue(save,equipBtn.dataset.equipCue);save=r.save;persist();renderMenu();draw();return}
 const rivalBtn=e.target.closest('[data-rival]');
 if(rivalBtn&&!rivalBtn.disabled){ensureAudio();startMatch(Number(rivalBtn.dataset.rival));return}
 const btn=e.target.closest('[data-pl]');if(!btn)return;
 const id=btn.dataset.pl;
 if(id==='home'){if(mode==='smash'&&smash&&!smash.finished&&phase!=='anim')endSmash(true);stopTimers();clearInterval(smashTimer);active=false;phase='idle';runCue=null;window.show('home');card.focus({preventScroll:true})}
 else if(id==='menu'){overlay.hidden=true;showMenu()}
 else if(id==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted));document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:muted}))}catch{}
  if(muted&&audioCtx)audioCtx.suspend();if(!muted)ensureAudio();renderSound()}
 else if(id==='shoot')shoot();
 else if(id==='aim-left'){aimAngle-=M.fineAimStep(equippedCue());draw()}
 else if(id==='aim-right'){aimAngle+=M.fineAimStep(equippedCue());draw()}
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
