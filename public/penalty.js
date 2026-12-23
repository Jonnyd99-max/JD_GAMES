const asset=name=>{const u=new URL(name,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const {SAVE_KEY,KEEPERS,KITS,BALLS,createMatch,resolveShot,resolveAiShot,aiCue,predictShot,flickToShot,POWER_SWEET,applyPlayerShot,applyAiShot,scoreLine,normaliseSave,recordMatch,kitUnlocked,ballUnlocked}=await import(asset('penalty-model.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('penalty.css');document.head.appendChild(css);

let save=normaliseSave(),storageNote='',active=false,mode='menu',match=null,recorded=false,dialogShown=false,aiCueState=null;
let aim={x:.68,y:.75},power=.62,charging=false,chargeDir=1,anim=null,banner='',frame=0,last=0;
let preview=null,impact=null,particles=[]; // live flick guide, net ripple, goal confetti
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
  <p class="pen-copy">Flick to shoot, tap the goal to aim, or hold SHOOT to charge power — the dotted guide shows likely placement — keep power in the green sweet spot for the tightest spread; leather it past the sweet spot and it sprays. Keeper reads your habits, not your aim. Then it's your turn in goal: pick a dive. Keepers study your habits, so don't keep going bottom-left. Beat all eight to lift the cup and unlock kits and balls.</p>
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
   <div class="pen-power"><small>POWER — GREEN = SWEET SPOT · HOLD SHOOT, RELEASE TO STRIKE</small><i><em></em></i></div>
   <button class="pen-btn primary" data-pen="shoot">HOLD TO CHARGE ⚽</button>
  </div>
  <div class="pen-dive" hidden>
   ${[3,4,5,0,1,2].map(z=>`<button class="pen-btn" data-dive="${z}">${z+1} · ${['↙ LOW LEFT','↓ LOW CENTRE','↘ LOW RIGHT','↖ TOP LEFT','↑ TOP CENTRE','↗ TOP RIGHT'][z]}</button>`).join('')}
  </div>
  <p class="pen-note">Flick up from the ball — the guide line previews likely placement and power live · tap the goal to set your target, then hold/release SHOOT · ←→↑↓ move target, hold Space to charge. Green power = sweet spot, red = spray risk.</p>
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
document.addEventListener('jd:sound-muted',e=>{muted=!!e.detail;renderSound()});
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
 match=createMatch(i);recorded=false;dialogShown=false;aiCueState=null;mode='play';anim=null;banner='';aim={x:.68,y:.75};power=.62;preview=null;impact=null;particles=[];
 $('.pen-menu').hidden=true;$('.pen-play').hidden=false;overlay.hidden=true;renderSound();updateHud();
 canvas.focus({preventScroll:true});draw();stop();frame=requestAnimationFrame(loop);
}
function dots(list){return list.map(r=>r==='goal'?'🟢':r==='saved'?'🧤':r==='post'?'🥅':'🔴').join('')||'·'}
function updateHud(){
 if(!match)return;
 const s=scoreLine(match),k=keeper();
 $('.pen-score').textContent=`UNITED ${s.player}–${s.ai} ${k.club.toUpperCase()}${match.suddenDeath?' · SUDDEN DEATH':''}`;
 $('.pen-dots').textContent=`YOU ${dots(match.player)}  THEM ${dots(match.ai)}`;
 if(match.phase==='save'&&!aiCueState)aiCueState=aiCue(k);
 const hist=match.history,repeat=hist.length>=2&&hist.at(-1)===hist.at(-2);
 $('.pen-status').textContent=anim?'':match.phase==='shoot'
  ?`Your kick ${match.player.length+1} — ${k.keeper} is watching your habits${repeat?' · ⚠ keeper reads repeated corners — vary it!':''}${match.streak>1?` · 🔥 streak ${match.streak}`:''}. Flick, or tap a target and charge.`
  :match.phase==='save'&&aiCueState?`Their kick ${match.ai.length+1} — taker leans ${aiCueState.side<0?'LEFT':'RIGHT'}, looks ${aiCueState.high?'HIGH':'LOW'} (usually honest). Pick your dive!`:'';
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
function recordOnce(){if(recorded)return;recorded=true;save=recordMatch(save,match);persist()}
function finishMatch(){
 if(dialogShown)return;dialogShown=true;recordOnce();
 const won=match.winner==='player',s=scoreLine(match),k=keeper();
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
 anim={kind:'save',result:resolveAiShot(keeper(),zone,Math.random,aiCueState),t:0};aiCueState=null;
 banner='';updateHud();
}
function settleAnim(){
 const {kind,result}=anim;anim=null;
 if(kind==='shoot'){
  applyPlayerShot(match,result);
  banner=result.outcome==='goal'?(result.topBins?'TOP BINS! 🎯':'GOAL! ⚽'):result.outcome==='saved'?'SAVED! 🧤':result.outcome==='post'?'OFF THE POST! 🥅':'WIDE!';
  if(result.outcome==='goal'){goalSound();impact={x:result.x,y:result.y,at:performance.now()};
   particles=Array.from({length:80},(_,i)=>({x:480,y:330,vx:Math.sin(i*2.4)*(120+(i%7)*45),vy:-(180+(i%9)*38),c:['#da291c','#fbe122','#ffffff','#37d67a'][i%4],r:3+(i%4),at:performance.now()}))}
  else badSound();
 }else{
  applyAiShot(match,result);
  banner=result.outcome==='saved'?'YOU SAVED IT! 🧤':result.outcome==='miss'?'THEY MISSED!':'THEY SCORE';
  if(result.outcome==='goal')badSound();else saveSound();
 }
 power=.62;updateHud();draw();
 if(match.phase==='done'){recordOnce();setTimeout(()=>{if(active&&mode==='play')finishMatch()},1100)}
 else setTimeout(()=>{banner='';updateHud();draw()},1100);
}

// --- Drawing -------------------------------------------------------------
// Modern stadium scene. The static background (stands, crowd, floodlights,
// boards, pitch, goal frame) is pre-rendered once to an offscreen canvas
// and blitted each frame, so phones only pay for figures, ball and guide.
const W=960,H=600,GOAL={x:180,y:96,w:600,h:294};
const goalXY=(x,y)=>({px:GOAL.x+(x+1)/2*GOAL.w,py:GOAL.y+(1-y)*GOAL.h});
const SPOT={px:W/2,py:H-58};
const rr=(c,x,y,w,h,r)=>{c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h)};
let bg=null;
function renderBg(){
 bg=document.createElement('canvas');bg.width=W;bg.height=H;
 const c=bg.getContext('2d');
 // night sky + stadium bowl
 const sky=c.createLinearGradient(0,0,0,210);sky.addColorStop(0,'#070d1f');sky.addColorStop(.6,'#12234a');sky.addColorStop(1,'#1d3468');
 c.fillStyle=sky;c.fillRect(0,0,W,215);
 // roof arc + trusses
 c.strokeStyle='#3d5a96';c.lineWidth=5;c.beginPath();c.moveTo(-20,66);c.quadraticCurveTo(W/2,-34,W+20,66);c.stroke();
 c.lineWidth=2;c.strokeStyle='#2a4374';
 for(let i=0;i<=12;i++){const x=i*W/12;c.beginPath();c.moveTo(x,58-Math.sin(i/12*Math.PI)*44);c.lineTo(x,86-Math.sin(i/12*Math.PI)*30);c.stroke()}
 // floodlight pylons + glow
 for(const fx of [64,W-64]){
  const glow=c.createRadialGradient(fx,52,4,fx,52,150);
  glow.addColorStop(0,'rgba(255,248,214,.85)');glow.addColorStop(.25,'rgba(255,240,190,.28)');glow.addColorStop(1,'rgba(255,240,190,0)');
  c.fillStyle=glow;c.fillRect(fx-150,-90,300,300);
  c.fillStyle='#0c1526';rr(c,fx-30,26,60,44,6);c.fill();c.strokeStyle='#48679f';c.lineWidth=2;c.stroke();
  c.fillStyle='#fff6cf';
  for(let r=0;r<3;r++)for(let col=0;col<4;col++){c.beginPath();c.arc(fx-20+col*13.5,36+r*13,4.6,0,7);c.fill()}
  c.fillStyle='#22365e';c.fillRect(fx-3,70,6,58);
 }
 // stands: three tiers of crowd (deterministic pseudo-random dots)
 const tiers=[[74,118,'#16294f'],[118,158,'#12223f'],[158,196,'#0e1b33']];
 const crowdCols=['#da291c','#f5f0e8','#fbe122','#7fa6d9','#e8b48c','#9b2226','#d9d9d9','#4361ee'];
 let seed=1234567;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648};
 for(const [y0,y1,base] of tiers){
  c.fillStyle=base;c.fillRect(0,y0,W,y1-y0);
  for(let i=0;i<1500;i++){
   const x=rnd()*W,y=y0+3+rnd()*(y1-y0-7);
   c.fillStyle=crowdCols[(rnd()*crowdCols.length)|0];c.globalAlpha=.55+rnd()*.45;
   c.beginPath();c.arc(x,y,1.6+rnd()*1.5,0,7);c.fill();
  }
  c.globalAlpha=1;c.fillStyle='rgba(0,0,0,.35)';c.fillRect(0,y1-3,W,3);
 }
 // stairways + banner
 c.fillStyle='rgba(10,16,30,.55)';for(const x of [150,470,790])c.fillRect(x,74,26,122);
 c.fillStyle='#da291c';rr(c,W/2-215,80,430,30,6);c.fill();
 c.fillStyle='#fff';c.font='900 19px Arial';c.textAlign='center';c.fillText('★ UNITED PENALTY SHOOTOUT ★',W/2,101);
 // ad boards
 const boards=[['JD GAMES','#da291c','#fff'],['FROM THE SPOT','#fbe122','#111'],['WIN THE CUP','#12234a','#fff'],['JD GAMES','#da291c','#fff'],['SWEET SPOT','#0b6e3c','#fff']];
 boards.forEach(([t,bgc,fg],i)=>{c.fillStyle=bgc;c.fillRect(i*W/5,196,W/5,26);
  c.fillStyle=fg;c.font='900 15px Arial';c.fillText(t,i*W/5+W/10,214)});
 // pitch with perspective mowing stripes
 const pitch=c.createLinearGradient(0,222,0,H);
 pitch.addColorStop(0,'#1d7a43');pitch.addColorStop(.55,'#176b3a');pitch.addColorStop(1,'#0f5229');
 c.fillStyle=pitch;c.fillRect(0,222,W,H-222);
 for(let i=0;i<10;i+=2){
  c.fillStyle='rgba(255,255,255,.055)';c.beginPath();
  const x0=i*W/10,x1=(i+1)*W/10;
  c.moveTo(W/2+(x0-W/2)*.62,222);c.lineTo(W/2+(x1-W/2)*.62,222);c.lineTo(x1,H);c.lineTo(x0,H);c.closePath();c.fill();
 }
 // light falloff + vignette
 const vig=c.createRadialGradient(W/2,330,220,W/2,330,720);
 vig.addColorStop(0,'rgba(255,255,220,.10)');vig.addColorStop(1,'rgba(0,0,0,.38)');
 c.fillStyle=vig;c.fillRect(0,222,W,H-222);
 // penalty box, six-yard box, spot, arc
 c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=3;
 c.beginPath();c.moveTo(96,H);c.lineTo(150,392);c.lineTo(810,392);c.lineTo(864,H);c.stroke();
 c.beginPath();c.moveTo(300,392);c.lineTo(330,452);c.lineTo(630,452);c.lineTo(660,392);c.stroke();
 c.beginPath();c.ellipse(W/2,600,190,58,0,Math.PI*1.12,Math.PI*1.88);c.stroke();
 c.fillStyle='#fff';c.beginPath();c.ellipse(SPOT.px,SPOT.py+16,9,3.4,0,0,7);c.fill();
 // goal depth: side + top netting, back net
 const back={x:GOAL.x+34,y:GOAL.y+22,w:GOAL.w-68,h:GOAL.h-30};
 c.fillStyle='rgba(220,235,255,.10)';c.fillRect(back.x,back.y,back.w,back.h);
 c.strokeStyle='rgba(255,255,255,.20)';c.lineWidth=1;
 for(let x=back.x;x<=back.x+back.w;x+=24){c.beginPath();c.moveTo(x,back.y);c.lineTo(x,back.y+back.h);c.stroke()}
 for(let y=back.y;y<=back.y+back.h;y+=24){c.beginPath();c.moveTo(back.x,y);c.lineTo(back.x+back.w,y);c.stroke()}
 c.beginPath(); // side/top depth lines
 c.moveTo(GOAL.x,GOAL.y);c.lineTo(back.x,back.y);c.moveTo(GOAL.x+GOAL.w,GOAL.y);c.lineTo(back.x+back.w,back.y);
 c.moveTo(GOAL.x,GOAL.y+GOAL.h);c.lineTo(back.x,back.y+back.h);c.moveTo(GOAL.x+GOAL.w,GOAL.y+GOAL.h);c.lineTo(back.x+back.w,back.y+back.h);c.stroke();
 // posts with shading
 const post=c.createLinearGradient(GOAL.x-6,0,GOAL.x+6,0);
 post.addColorStop(0,'#9fb2c8');post.addColorStop(.45,'#ffffff');post.addColorStop(1,'#8fa3ba');
 c.fillStyle=post;
 rr(c,GOAL.x-6,GOAL.y-6,12,GOAL.h+8,6);c.fill();
 rr(c,GOAL.x+GOAL.w-6,GOAL.y-6,12,GOAL.h+8,6);c.fill();
 const bar=c.createLinearGradient(0,GOAL.y-6,0,GOAL.y+6);
 bar.addColorStop(0,'#ffffff');bar.addColorStop(1,'#8fa3ba');c.fillStyle=bar;
 rr(c,GOAL.x-6,GOAL.y-6,GOAL.w+12,12,6);c.fill();
}
function shadow(px,py,rx,alpha=.34){
 ctx.save();ctx.fillStyle=`rgba(0,0,0,${alpha})`;
 ctx.beginPath();ctx.ellipse(px,py,rx,rx*.24,0,0,7);ctx.fill();ctx.restore();
}
// Detailed player: gradient kit, shorts, socks, boots, gloves for keeper.
function drawFigure(px,py,scale,shirt,trim,opts={}){
 const {diveX=0,diveY=0,gloves=true,shorts='#14181f',skin='#e8b48c',hair='#241610'}=opts;
 shadow(px+diveX*.92,py+86*scale,54*scale,.30);
 ctx.save();ctx.translate(px+diveX,py+diveY);ctx.rotate(diveX/230);ctx.scale(scale,scale);
 const legSpread=gloves?17:11;
 for(const s of [-1,1]){ // legs: skin, sock, boot
  ctx.strokeStyle=skin;ctx.lineWidth=11;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(s*10,30);ctx.lineTo(s*legSpread,58);ctx.stroke();
  ctx.strokeStyle=trim;ctx.lineWidth=10;
  ctx.beginPath();ctx.moveTo(s*legSpread,58);ctx.lineTo(s*(legSpread+2),78);ctx.stroke();
  ctx.fillStyle='#101216';rr(ctx,s*(legSpread+2)-11,78,24,8,3);ctx.fill();
 }
 ctx.fillStyle=shorts;rr(ctx,-21,12,42,26,5);ctx.fill(); // shorts
 ctx.fillStyle=trim;ctx.fillRect(-21,32,42,4);
 const torso=ctx.createLinearGradient(-25,0,25,0);
 torso.addColorStop(0,shirt);torso.addColorStop(.5,'#ffffff44');torso.addColorStop(.52,shirt);torso.addColorStop(1,shirt);
 ctx.fillStyle=shirt;rr(ctx,-25,-34,50,52,11);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.20)';rr(ctx,-25,-34,17,52,11);ctx.fill();
 ctx.fillStyle='rgba(0,0,0,.18)';rr(ctx,10,-34,15,52,8);ctx.fill();
 ctx.fillStyle=trim;ctx.fillRect(-25,-34,50,7);ctx.fillRect(-3,-27,6,42); // collar + centre stripe
 // arms reaching out (keeper) or relaxed (taker)
 const reach=gloves?62:34,lift=gloves?-38-Math.abs(diveX)/4:-2;
 for(const s of [-1,1]){
  ctx.strokeStyle=shirt;ctx.lineWidth=13;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(s*21,-24);ctx.lineTo(s*reach,lift);ctx.stroke();
  ctx.strokeStyle=skin;ctx.lineWidth=9;
  ctx.beginPath();ctx.moveTo(s*reach,lift);ctx.lineTo(s*(reach+7),lift-3);ctx.stroke();
  if(gloves){ctx.fillStyle='#f7f7f7';ctx.beginPath();ctx.arc(s*(reach+10),lift-4,11,0,7);ctx.fill();
   ctx.strokeStyle=trim;ctx.lineWidth=3;ctx.beginPath();ctx.arc(s*(reach+10),lift-4,11,0,7);ctx.stroke()}
 }
 ctx.fillStyle=skin;ctx.beginPath();ctx.arc(0,-50,16,0,7);ctx.fill(); // head
 ctx.fillStyle=hair;ctx.beginPath();ctx.arc(0,-56,16,Math.PI*.95,Math.PI*2.05);ctx.fill();
 ctx.fillRect(-16,-58,32,7);
 ctx.fillStyle='rgba(0,0,0,.55)';
 ctx.beginPath();ctx.arc(-5.5,-49,1.8,0,7);ctx.arc(5.5,-49,1.8,0,7);ctx.fill();
 ctx.restore();
}
function drawBall(px,py,r,spin=0){
 shadow(px,Math.min(H-14,py+r+16),r*.95,.30);
 ctx.save();ctx.translate(px,py);ctx.rotate(spin);
 const g=ctx.createRadialGradient(-r*.35,-r*.4,r*.15,0,0,r*1.05);
 const b=ballStyle();g.addColorStop(0,'#ffffff');g.addColorStop(.55,b.base);g.addColorStop(1,'#8b93a1');
 ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fillStyle=g;ctx.fill();ctx.clip();
 ctx.fillStyle=b.patch;
 for(const [dx,dy] of [[0,0],[-.85,-.45],[.85,-.45],[-.65,.75],[.65,.75],[0,-1.05]]){
  ctx.beginPath();
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2-Math.PI/2;
   const vx=dx*r+Math.cos(a)*r*.34,vy=dy*r+Math.sin(a)*r*.34;
   i?ctx.lineTo(vx,vy):ctx.moveTo(vx,vy)}
  ctx.closePath();ctx.fill();
 }
 ctx.restore();
 ctx.save();ctx.beginPath();ctx.arc(px,py,r,0,7);ctx.strokeStyle='rgba(10,14,22,.45)';ctx.lineWidth=1.5;ctx.stroke();
 ctx.beginPath();ctx.ellipse(px-r*.36,py-r*.42,r*.30,r*.16,-.6,0,7);
 ctx.fillStyle='rgba(255,255,255,.75)';ctx.fill();ctx.restore();
}
// Guide: dotted trajectory from the spot to the predicted placement, a
// spray ellipse that grows outside the sweet spot, and a risk label.
function drawGuide(){
 const pred=predictShot(aim,power),t=goalXY(aim.x,aim.y);
 const col=pred.risk==='sweet'?'#37d67a':pred.risk==='tight'||pred.risk==='soft'?'#fbe122':'#ff5a4d';
 ctx.save();
 ctx.strokeStyle=col;ctx.lineWidth=3.5;ctx.setLineDash([2,11]);ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(SPOT.px,SPOT.py);
 ctx.quadraticCurveTo((SPOT.px+t.px)/2,Math.min(SPOT.py,t.py)-70,t.px,t.py);ctx.stroke();
 ctx.setLineDash([]);
 // spray ellipse = where it could actually land at this power
 const rx=Math.max(3,pred.spray*GOAL.w/2),ry=Math.max(3,pred.spray*.8*GOAL.h);
 ctx.fillStyle=col+'2e';ctx.strokeStyle=col;ctx.lineWidth=2;
 ctx.beginPath();ctx.ellipse(t.px,t.py,rx,ry,0,0,7);ctx.fill();ctx.stroke();
 // target ring + centre dot (predicted placement)
 ctx.lineWidth=3;ctx.beginPath();ctx.arc(t.px,t.py,15,0,7);ctx.stroke();
 ctx.fillStyle=col;ctx.beginPath();ctx.arc(t.px,t.py,4,0,7);ctx.fill();
 // label chip
 const label=(preview?'RELEASE · ':'')+(pred.risk==='sweet'?'SWEET SPOT':pred.risk==='soft'?'SOFT — EASY SAVE':pred.risk==='tight'?'TIGHT — POST RISK':pred.risk==='overhit'?'OVERHIT — SPRAY RISK':'WIDE');
 ctx.font='900 13px Arial';const w=ctx.measureText(label).width+20;
 const lx=Math.max(8,Math.min(W-w-8,t.px-w/2)),ly=Math.max(8,t.py-ry-40);
 ctx.fillStyle='rgba(6,10,18,.82)';rr(ctx,lx,ly,w,24,12);ctx.fill();
 ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.stroke();
 ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(label,lx+w/2,ly+16);
 ctx.restore();
}
function drawNetRipple(now){
 if(!impact)return;
 const age=(now-impact.at)/1100;if(age>=1){impact=null;return}
 const c=goalXY(impact.x,impact.y);
 ctx.save();ctx.strokeStyle=`rgba(255,255,255,${.65*(1-age)})`;ctx.lineWidth=2;
 for(let i=1;i<=3;i++){const r=age*120*i/2+8;
  ctx.beginPath();ctx.ellipse(c.px,c.py,r,r*.72,0,0,7);ctx.stroke()}
 ctx.restore();
}
function drawParticles(now){
 particles=particles.filter(p=>now-p.at<1300);
 for(const p of particles){
  const t=(now-p.at)/1000;
  ctx.save();ctx.globalAlpha=Math.max(0,1-t/1.3);ctx.fillStyle=p.c;
  ctx.translate(p.x+p.vx*t,p.y+p.vy*t+300*t*t);ctx.rotate(t*7+p.r);
  ctx.fillRect(-p.r,-p.r/2,p.r*2,p.r);ctx.restore();
 }
}
function draw(){
 if(!bg)renderBg();
 ctx.drawImage(bg,0,0);
 const now=performance.now();
 drawNetRipple(now);
 if(!match)return;
 const k=keeper(),saving=match.phase==='save'||(anim&&anim.kind==='save');
 let diveX=0,diveY=0;
 if(anim){const e=Math.min(1,anim.t*1.6),d=anim.result.dive,c=goalXY(d.x,d.y);
  diveX=(c.px-W/2)*e*.82;diveY=(c.py-(GOAL.y+GOAL.h-78))*e*.55}
 drawFigure(W/2,GOAL.y+GOAL.h-78,1.18,saving?kit().shirt:k.shirt,saving?kit().trim:k.trim,
  {diveX,diveY,gloves:true,shorts:saving?kit().shorts:'#14181f'});
 if(match.phase==='shoot'&&!anim){
  drawGuide();
  drawFigure(SPOT.px-104,SPOT.py-38,.92,kit().shirt,kit().trim,{gloves:false,shorts:kit().shorts});
 }
 if(anim){
  const e=Math.min(1,anim.t),r=anim.result,end=goalXY(Math.max(-1.25,Math.min(1.25,r.x)),Math.max(-.1,Math.min(1.2,r.y)));
  for(let i=3;i>=1;i--){ // motion trail
   const te=Math.max(0,e-i*.045);
   ctx.save();ctx.globalAlpha=.16-i*.035;
   drawBall(SPOT.px+(end.px-SPOT.px)*te,SPOT.py+(end.py-SPOT.py)*te-Math.sin(te*Math.PI)*26,30-17*te,te*7);
   ctx.restore();
  }
  drawBall(SPOT.px+(end.px-SPOT.px)*e,SPOT.py+(end.py-SPOT.py)*e-Math.sin(e*Math.PI)*26,30-17*e,e*7);
 }else drawBall(SPOT.px,SPOT.py,29);
 drawParticles(now);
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
 else if(id==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted));document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:muted}))}catch{}if(muted&&audioCtx)audioCtx.suspend();if(!muted)ensureAudio();renderSound()}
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
let chargeId=null;
shootBtn.addEventListener('pointerdown',e=>{if(chargeId!==null)return;e.preventDefault();ensureAudio();chargeId=e.pointerId;charging=true;chargeDir=1;power=.1});
shootBtn.addEventListener('pointerup',e=>{if(e.pointerId!==chargeId)return;chargeId=null;if(charging){charging=false;shoot()}});
for(const ev of ['pointercancel','pointerleave'])shootBtn.addEventListener(ev,e=>{if(e.pointerId===chargeId){chargeId=null;charging=false;power=.62;updateHud();draw()}});
// Tap = set target. Flick up = shoot: angle places it, speed sets power.
let gesture=null;
const toGoal=e=>{const r=canvas.getBoundingClientRect();
 return {px:(e.clientX-r.left)*W/r.width,py:(e.clientY-r.top)*H/r.height}};
canvas.addEventListener('pointerdown',e=>{
 if(mode!=='play'||!overlay.hidden||e.button!==0)return;
 e.preventDefault();ensureAudio();canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
 if(gesture)return;gesture={id:e.pointerId,...toGoal(e),cx:e.clientX,cy:e.clientY,at:performance.now(),lastAt:performance.now(),prevAim:{...aim},prevPower:power};
});
// Live guide while flicking: preview uses the exact flickToShot mapping
// release will use, so the dotted line is where the ball is going.
canvas.addEventListener('pointermove',e=>{
 if(!gesture||e.pointerId!==gesture.id||mode!=='play'||match.phase!=='shoot'||anim)return;
 const dx=e.clientX-gesture.cx,dy=e.clientY-gesture.cy; // CSS px: size-invariant
 if(Math.hypot(dx,dy)<18||dy>-40){preview=null;aim={...gesture.prevAim};power=gesture.prevPower;updateHud();draw();return}
 gesture.lastAt=performance.now();
 const shot=flickToShot(dx,dy,gesture.lastAt-gesture.at);
 aim=shot.aim;power=shot.power;preview=shot;updateHud();draw();
});
canvas.addEventListener('pointerup',e=>{
 if(!gesture||e.pointerId!==gesture.id||mode!=='play')return;
 const end=toGoal(e),dx=e.clientX-gesture.cx,dy=e.clientY-gesture.cy,dt=Math.max(30,(gesture.lastAt||performance.now())-gesture.at);
 const dist=Math.hypot(dx,dy),prevAim=gesture.prevAim,prevPower=gesture.prevPower;
 gesture=null;preview=null;
 if(match.phase!=='shoot'||anim)return;
 if(dist<18){ // tap to aim
  aim={x:Math.max(-1.05,Math.min(1.05,(end.px-GOAL.x)/GOAL.w*2-1)),
       y:Math.max(0,Math.min(1.05,1-(end.py-GOAL.y)/GOAL.h))};
  power=prevPower;updateHud();draw();return;
 }
 if(dy>-40){aim=prevAim;power=prevPower;updateHud();draw();return} // must flick upward
 const shot=flickToShot(dx,dy,dt); // same mapping the guide previewed
 aim=shot.aim;power=shot.power;
 shoot();
});
canvas.addEventListener('pointercancel',()=>{
 if(gesture){aim={...gesture.prevAim};power=gesture.prevPower}
 gesture=null;preview=null;updateHud();draw();
});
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
window.addEventListener('blur',()=>{charging=false;chargeId=null});
window.addEventListener('resize',()=>{bg=null;if(gesture){aim={...gesture.prevAim};power=gesture.prevPower;gesture=null;preview=null}charging=false;chargeId=null;if(match)draw()});
renderMenu();
