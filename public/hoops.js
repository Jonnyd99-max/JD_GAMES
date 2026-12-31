const asset=n=>{const u=new URL(n,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('hoops-model.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('hoops.css');document.head.appendChild(css);
const panel=document.createElement('section');panel.id='hoops';panel.className='screen hide';
panel.innerHTML=`<div class="hh-shell">
<header class="hh-head"><button class="hh-btn ghost" data-hh="home">‹ JD GAMES</button><b>JD <i>STREET HOOPS</i></b><span class="hh-wallet">◉ 100</span></header>
<div class="hh-menu">
 <div class="hh-hero"><img src="${asset('hoops-cover.webp')}" alt="Floodlit 3D basketball court and hoop"><div><span class="hh-tag">13 / STREET SERIES</span><h1>OWN THE<br><em>COURT.</em></h1><p>Build your legacy, one shot at a time.</p></div></div>
 <div class="hh-stats"><div><small>CAREER WINS</small><b class="hh-wins">0</b></div><div><small>3PT RECORD</small><b class="hh-best">0 / 20</b></div><div><small>SHOOTING</small><b class="hh-pct">—</b></div></div>
 <h2>WORLD STREET LADDER <small>8 RIVALS · 4 VENUES</small></h2><div class="hh-courts"></div>
 <button class="hh-contest" data-hh="contest"><span><small>SKILL CHALLENGE</small><b>3-POINT CONTEST</b><span>Five spots · 15 shots · money balls worth 2</span></span><strong>PLAY ›</strong></button>
 <button class="hh-contest hh-tournament" data-hh="tournament"><span><small>3-ROUND KNOCKOUT</small><b>STREET CUP</b><span class="hh-cup-info">Win three matches to lift the cup</span></span><strong>PLAY ›</strong></button>
 <h2>LOCKER ROOM <small>TRY BEFORE BUYING</small></h2>
 <div class="hh-locker"><div class="hh-preview-stage"><canvas class="hh-locker-canvas" aria-label="Rotate full-body player preview" hidden></canvas><div class="hh-locker-fallback"></div><div class="hh-preview-label">FULL-BODY EQUIPMENT PREVIEW</div><button class="hh-btn hh-preview-open" data-hh="preview">OPEN 3D PREVIEW</button><div class="hh-rotate" hidden><button class="hh-btn" data-hh="rotate-left" aria-label="Rotate player left">↺</button><button class="hh-btn" data-hh="rotate-right" aria-label="Rotate player right">↻</button></div></div><div class="hh-preview-info"><small>YOUR PLAYER · #23</small><h3 class="hh-item-name">Current outfit</h3><p class="hh-item-detail">Select a basketball, jersey or trainers to try them on.</p><button class="hh-btn primary hh-buy" data-hh="buy" disabled>SELECT AN ITEM</button></div></div>
 <div class="hh-shop-tabs" aria-label="Equipment categories"><button class="hh-btn selected" data-shop="shoes">TRAINERS</button><button class="hh-btn" data-shop="kit">JERSEYS</button><button class="hh-btn" data-shop="ball">BALLS</button></div><p class="hh-shop-progress"></p><div class="hh-shop"></div>
 <p class="hh-note">Hold Shoot or touch and swipe up on the court. Release when the meter enters the green. Hold the directional controls to dribble; DRIVE accelerates toward the hoop. Layups and dunks unlock near the basket. Move to guard the rival, then time your block. Earn coins and unlock eight career rivals.</p>
</div>
<div class="hh-match" hidden>
 <div class="hh-matchhead"><button class="hh-btn ghost" data-hh="menu">‹ LOCKER ROOM</button><span class="hh-courtname"></span><button class="hh-btn ghost" data-hh="sound" aria-label="Toggle sound">SOUND ON</button></div>
 <div class="hh-board"><div><small>YOU</small><b class="hh-player-score">0</b></div><div><small class="hh-round">1 / 7</small><span class="hh-phase">YOUR BALL</span></div><div><small class="hh-opponent">RIVAL</small><b class="hh-rival-score">0</b></div></div>
 <div class="hh-play">
  <div class="hh-stage"><canvas class="hh-gl" aria-label="3D basketball court, swipe upward to shoot"></canvas><canvas class="hh-fallback" hidden aria-label="Basketball court fallback"></canvas><div class="hh-stage-badge"><i></i><span>LIVE COURT</span></div><button class="hh-btn hh-court-retry" data-hh="retry-court" hidden>RETRY 3D</button><div class="hh-verdict" aria-live="polite"></div><div class="hh-hint">HOLD / SWIPE UP</div></div>
  <div class="hh-controls"><div class="hh-instruction" role="status" aria-live="polite">Release in the green.</div>
   <div class="hh-meter"><div><small class="hh-meter-label">SHOT TIMING</small><strong class="hh-coverage">OPEN</strong></div><div class="hh-track"><i class="hh-green"></i><i class="hh-needle"></i></div><small class="hh-meter-help">Hold to charge · release in green</small></div>
   <div class="hh-position" aria-label="Move player"><button class="hh-btn" data-move="left" aria-label="Dribble left">←</button><button class="hh-btn" data-move="up" aria-label="Move toward hoop">↑</button><button class="hh-btn" data-move="down" aria-label="Move back">↓</button><button class="hh-btn" data-move="right" aria-label="Dribble right">→</button><button class="hh-btn hh-drive" data-move="drive" aria-label="Drive toward hoop">DRIVE</button></div>
   <button class="hh-btn primary hh-shoot" data-hh="shoot" aria-label="Hold and release to shoot">HOLD TO SHOOT <span>↑</span></button>
   <button class="hh-btn primary hh-defend" data-hh="defend" hidden>JUMP / BLOCK</button>
   <p class="hh-pointvalue">3 POINT SHOT</p><span class="hh-clock" aria-label="Shot clock"></span>
  </div>
 </div>
 <div class="hh-result" hidden><div class="hh-modal"><span class="hh-tag">FINAL SCORE</span><h2></h2><div class="hh-result-score"></div><p></p><button class="hh-btn primary" data-hh="again">PLAY AGAIN</button><button class="hh-btn ghost" data-hh="menu">LOCKER ROOM</button></div></div>
</div></div>`;
document.body.append(panel);
const $=s=>panel.querySelector(s),fallback=$('.hh-fallback'),stage=$('.hh-stage');
let canvas=$('.hh-gl'),lockerCanvas=$('.hh-locker-canvas');
const card=document.createElement('button');card.id='hoops-card';card.className='card play hh-home-card';card.innerHTML=`<div class="hh-card-art"><img src="${asset('hoops-cover.webp')}" alt="Street basketball under floodlights" loading="lazy" decoding="async"></div><small>13 / BASKETBALL</small><h2>JD STREET HOOPS</h2><p>3D COURTS · SHOOTOUT CAREER</p><strong>PLAY NOW ›</strong>`;
document.getElementById('hoops-slot')?.replaceWith(card);
let save=M.normaliseSave(),run=null,renderer=null,Renderer=null,observer=null,raf=0,epoch=0,phase='menu',spotIndex=1,spot=M.DUEL_SPOTS[1],defender=null,defenderDest=null,movedAt=0,hold=null,defendAt=0,blocked=false,flight=null,flightAt=0,playerMade=false,playerSpot=null,rivalSpot=null,phaseAt=0,muted=false,ballPos={x:0,y:2.05,z:6.6};
let lastTime=0,lastRender=0,lastHUD=0,renderKey='',steadyFrames=0,wasHidden=false,audioCtx=null;
let possession=null,defenceState=null,bracket=null,gather=null,actorPos=null,stepCycle=0,blockAttempted=false,blockJumpAt=0;
const moves=new Map(),keyMoves=new Set();
let locker=null,Locker=null,lockerAngle=.35,lockerDrag=null,lockerToken=0,selectedItem=null,lockerObserver=null,lockerBusy=false,lockerFailed=false,shopType='shoes',courtBusy=false;
const moveVectors={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1],drive:[0,-1]};
function movement(){
 const all=[...moves.values(),...keyMoves],v=all.reduce((a,m)=>{const b=moveVectors[m]||[0,0];return [a[0]+b[0],a[1]+b[1]]},[0,0]);
 return {x:M.clamp(v[0],-1,1),z:M.clamp(v[1],-1,1),drive:all.includes('drive')};
}
function clearMoves(){moves.clear();keyMoves.clear();for(const b of panel.querySelectorAll('[data-move]'))b.classList.remove('held')}

function readSave(){try{return M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY)||'null'))}catch{return M.normaliseSave()}}
function persist(){try{localStorage.setItem(M.SAVE_KEY,JSON.stringify(save))}catch{}}
function colour(type){return M.COSMETICS.find(i=>i.id===save.equipped[type])?.colour||'#e17b30'}
function soundLabel(){$('[data-hh="sound"]').textContent=muted?'SOUND OFF':'SOUND ON';$('[data-hh="sound"]').setAttribute('aria-pressed',String(!muted))}
try{muted=localStorage.getItem('jd-sound-muted')==='true'}catch{}
document.addEventListener('jd:sound-muted',e=>{muted=!!e.detail;soundLabel()});
function unlockAudio(){if(muted)return;try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{})}catch{}}
// Short original broadband impact effects; no electronic notes or background music.
function impact(type){if(muted||!audioCtx||audioCtx.state!=='running')return;try{
 const d=type==='swish'?.13:type==='rim'?.055:.085,buf=audioCtx.createBuffer(1,Math.ceil(audioCtx.sampleRate*d),audioCtx.sampleRate),data=buf.getChannelData(0);
 let low=0;for(let i=0;i<data.length;i++){const t=i/audioCtx.sampleRate,n=Math.random()*2-1;low=low*.85+n*.15;data[i]=(type==='swish'?n*.24:low*.7+Math.sin(t*Math.PI*2*(type==='rim'?480:110))*.25)*Math.exp(-t/(d*.22))*Math.min(1,i/15)}
 const node=audioCtx.createBufferSource(),g=audioCtx.createGain();node.buffer=buf;g.gain.value=type==='swish'?.28:.22;node.connect(g);g.connect(audioCtx.destination);node.onended=()=>{node.disconnect();g.disconnect()};node.start()
}catch{}}
function setMenu(){phase='menu';run=null;bracket=null;selectedItem=null;$('.hh-match').hidden=true;$('.hh-menu').hidden=false;save=readSave();renderMenu()}
function renderMenu(){
 $('.hh-wallet').textContent='◉ '+save.coins;$('.hh-cup-info').textContent=save.titles?save.titles+' cups won · three-round knockout':'Win three matches to lift the cup';$('.hh-wins').textContent=save.wins;$('.hh-best').textContent=save.best+' / 20';$('.hh-pct').textContent=save.shots?Math.round(save.baskets/save.shots*100)+'%':'—';
 $('.hh-courts').innerHTML=M.COURTS.map((c,i)=>`<button class="hh-court" data-court="${i}" ${i>save.unlocked?'disabled':''} style="--hh-accent:${c.accent}"><span class="hh-rank">0${i+1}</span><span><small>${c.subtitle}</small><b>${c.name}</b><span>${c.rival}</span></span><strong>${i>save.unlocked?'LOCKED':'PLAY ›'}</strong></button>`).join('');
 for(const tab of panel.querySelectorAll('[data-shop]')){const active=tab.dataset.shop===shopType;tab.classList.toggle('selected',active);tab.setAttribute('aria-pressed',String(active))}
 const group=M.COSMETICS.filter(i=>i.type===shopType);$('.hh-shop-progress').textContent=group.filter(i=>save.owned.includes(i.id)).length+' / '+group.length+' owned · Unlock more through your career and challenges';
 $('.hh-shop').innerHTML=group.map(i=>`<button class="hh-item${M.equipmentUnlocked(save,i)?'':' hh-locked'}" data-item="${i.id}"><span class="hh-icon ${i.type}" style="--item:${i.colour}">${i.type==='kit'?'<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M16 5 25 9a5 5 0 0 0 10 0L44 5 56 18 47 27 42 22v33H18V22l-5 5L4 18Z" fill="currentColor" stroke="#fff5" stroke-width="2"/><text x="30" y="40" text-anchor="middle" fill="#fff" font-size="15" font-weight="900">23</text></svg>':i.type==='shoes'?'<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M9 16h17v11l12 10 15 3q5 2 4 10H4V37Z" fill="currentColor" stroke="#fff8" stroke-width="2"/><path d="M5 50h52M25 28l11-4M30 33l11-4" stroke="#fff" stroke-width="3"/></svg>':''}</span><b>${i.name}</b><small>${save.equipped[i.type]===i.id?'EQUIPPED ✓':save.owned.includes(i.id)?'TRY ON':!M.equipmentUnlocked(save,i)?'🔒 '+M.equipmentRequirement(i):'◉ '+i.cost}</small></button>`).join('');updatePreview();
}
function selectedColours(){const item=M.COSMETICS.find(i=>i.id===selectedItem);return ['ball','kit','shoes'].map(type=>item?.type===type?item.colour:colour(type))}
function updatePreview(){
 const item=M.COSMETICS.find(i=>i.id===selectedItem),[ball,kit,shoes]=selectedColours();
 $('.hh-item-name').textContent=item?.name||'Current outfit';
 $('.hh-item-detail').textContent=item&&!M.equipmentUnlocked(save,item)?M.equipmentRequirement(item)+' · Preview only':item?item.type==='shoes'?'High-top trainers · visible in game':item.type==='kit'?'Your #23 jersey · front and back':'Textured official game ball':'Select a basketball, jersey or trainers to try them on.';
 const buy=$('.hh-buy');buy.disabled=!item||!M.equipmentUnlocked(save,item)||save.equipped[item.type]===item.id||(!save.owned.includes(item.id)&&save.coins<item.cost);
 buy.textContent=!item?'SELECT AN ITEM':save.equipped[item.type]===item.id?'EQUIPPED ✓':save.owned.includes(item.id)?'EQUIP':!M.equipmentUnlocked(save,item)?'LOCKED · '+M.equipmentRequirement(item):save.coins>=item.cost?'BUY & EQUIP · ◉ '+item.cost:'NOT ENOUGH COINS';
 for(const b of panel.querySelectorAll('[data-item]'))b.classList.toggle('selected',b.dataset.item===selectedItem);
 const rear=Math.cos(lockerAngle)<0;
 $('.hh-locker-fallback').innerHTML=`<svg viewBox="0 0 160 225" aria-label="Full body outfit preview"><defs><linearGradient id="hh-kit-shade"><stop stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs><ellipse cx="80" cy="211" rx="42" ry="6" fill="#07121b"/><path d="M59 122 80 122 77 167 71 189 57 189 57 164M81 122H101L103 164 103 189 89 189 84 167" fill="#aa7757"/><path d="M57 112H103L105 153H84L80 143 76 153H55Z" fill="#172635"/><path d="M53 57 38 69 32 112 44 118 53 84 62 83V114H98V83L107 85 116 117 128 111 121 68 107 57 95 53 65 53Z" fill="#aa7757"/><path d="M54 58 67 51 74 58 86 58 93 51 106 58 101 83 103 119H57L59 83Z" fill="${kit}" stroke="#ffffff33"/><path d="M54 58 67 51 74 58 86 58 93 51 106 58 101 83 103 119H57L59 83Z" fill="url(#hh-kit-shade)"/><text x="80" y="98" text-anchor="middle" font-size="20" font-weight="900" fill="white">23</text><circle cx="80" cy="35" r="21" fill="#aa7757"/><path d="M59 34a21 21 0 0 1 42 0V24q-22-15-42 1Z" fill="#282018"/>${rear?'':'<path d="M71 36h4m10 0h4m-13 10h8" stroke="#30251e" stroke-width="2" stroke-linecap="round"/>'}<path d="M56 183h16l2 14 10 3v8H47v-8l8-7M89 183h16l2 14 9 3v8H80v-8l8-7" fill="${shoes}" stroke="#fff7" stroke-width="1.3"/><path d="M48 209h36M81 209h35M59 192h13m-12 4h13m18-4h12m-11 4h12" stroke="#edf3f5" stroke-width="2"/><circle cx="128" cy="127" r="14" fill="${ball}" stroke="#272930" stroke-width="2"/><path d="M115 127h26M128 113q-11 14 0 28m0-28q11 14 0 28" fill="none" stroke="#282b2f" stroke-width="1.5"/></svg>`;
 if(locker){try{locker.draw(lockerAngle,ball,kit,shoes)}catch{showLockerFallback()}}
}
// Disposed WebGL canvases are never reused. A lost context may remain
// permanently lost on mobile; replace the node and bind its events anew.
function replaceCanvas(old,binder){const fresh=old.cloneNode(false);old.replaceWith(fresh);binder(fresh);return fresh}
function releaseLocker(){
 lockerObserver?.disconnect();lockerObserver=null;
 const old=locker;locker=null;lockerDrag=null;
 if(old){try{old.dispose()}catch{}}
}
function showLockerFallback(){
 ++lockerToken;lockerBusy=false;lockerFailed=true;releaseLocker();
 lockerCanvas.hidden=true;$('.hh-locker-fallback').hidden=false;$('.hh-rotate').hidden=false;
 $('.hh-preview-label').textContent='FULL-BODY PREVIEW · COMPATIBILITY MODE';
 const button=$('.hh-preview-open');button.hidden=false;button.disabled=false;button.textContent='RETRY 3D PREVIEW';
}
async function openLocker(explicit=false){
 if(locker){updatePreview();return}
 if(lockerBusy||(!explicit&&lockerFailed))return;
 const token=++lockerToken;lockerBusy=true;
 const button=$('.hh-preview-open');button.hidden=false;button.textContent='LOADING…';button.disabled=true;
 try{
  Locker??=(await import(asset('hoops-renderer.mjs'))).LockerRenderer;
  if(token!==lockerToken||phase!=='menu'||panel.classList.contains('hide'))return;
  lockerCanvas=replaceCanvas(lockerCanvas,bindLockerCanvas);lockerCanvas.hidden=false;
  locker=new Locker(lockerCanvas);lockerFailed=false;$('.hh-rotate').hidden=false;button.hidden=true;
  $('.hh-locker-fallback').hidden=true;$('.hh-preview-label').textContent='FULL-BODY EQUIPMENT PREVIEW';
  lockerObserver=new ResizeObserver(()=>{if(token===lockerToken&&locker)updatePreview()});lockerObserver.observe(lockerCanvas);updatePreview();
 }catch(e){if(token===lockerToken)showLockerFallback()}
 finally{if(token===lockerToken){lockerBusy=false;button.disabled=false;button.textContent='OPEN 3D PREVIEW'}}
}
function closeLocker(){
 ++lockerToken;lockerBusy=false;lockerFailed=false;releaseLocker();lockerCanvas.hidden=true;
 $('.hh-locker-fallback').hidden=false;$('.hh-preview-open').hidden=false;$('.hh-preview-open').disabled=false;$('.hh-preview-open').textContent='OPEN 3D PREVIEW';$('.hh-rotate').hidden=true;$('.hh-preview-label').textContent='FULL-BODY EQUIPMENT PREVIEW';
}
function releaseCourt(){const old=renderer;renderer=null;if(old){try{old.dispose()}catch{}}}
function stop(){++epoch;courtBusy=false;cancelAnimationFrame(raf);raf=0;hold=null;flight=null;gather=null;clearMoves();closeLocker();observer?.disconnect();observer=null;releaseCourt()}
function open(){stop();document.querySelectorAll('.screen').forEach(n=>n.classList.add('hide'));panel.classList.remove('hide');setMenu();window.scrollTo(0,0)}
card.onclick=open;
function leave(){stop();phase='menu';run=null;panel.classList.add('hide');document.getElementById('home')?.classList.remove('hide')}
function menu(){stop();setMenu();window.scrollTo(0,0)}
const isPlaying=()=>!panel.classList.contains('hide')&&run&&phase!=='menu';
function fallbackMode(){
 releaseCourt();canvas.hidden=true;fallback.hidden=false;renderKey='';steadyFrames=0;
 $('.hh-stage-badge span').textContent='COURT · COMPATIBILITY MODE';const retry=$('.hh-court-retry');retry.hidden=false;retry.disabled=false;retry.textContent='RETRY 3D';
}
async function openCourt(token){
 if(courtBusy||renderer||token!==epoch)return;courtBusy=true;const retry=$('.hh-court-retry');retry.disabled=true;retry.textContent='LOADING…';
 try{
  Renderer??=(await import(asset('hoops-renderer.mjs'))).HoopsRenderer;
  if(token!==epoch||!isPlaying())return;
  canvas=replaceCanvas(canvas,bindShotTarget);const target=canvas;target.hidden=false;
  renderer=new Renderer(target,()=>{if(token===epoch&&target===canvas&&renderer&&isPlaying())fallbackMode()},M.COURTS[run.court].venue);
  renderer.setCosmetics(colour('ball'),colour('kit'),colour('shoes'));renderer.resize();
  fallback.hidden=true;retry.hidden=true;$('.hh-stage-badge span').textContent='LIVE COURT';renderKey='';steadyFrames=0;
 }catch(e){if(token===epoch)fallbackMode()}
 finally{if(token===epoch){courtBusy=false;retry.disabled=false;retry.textContent='RETRY 3D'}}
}

async function start(mode,court,continueCup=false){
 stop();const token=epoch;
 if(mode==='tournament'){bracket=continueCup&&bracket&&!bracket.finished?bracket:M.newTournament(save.unlocked);court=bracket.opponents[bracket.stage];run=M.newRun('duel',court,true)}
 else{bracket=null;run=M.newRun(mode,court)}
 phase='loading';save=readSave();$('.hh-menu').hidden=true;$('.hh-match').hidden=false;$('.hh-result').hidden=true;canvas.hidden=true;fallback.hidden=false;$('.hh-court-retry').hidden=true;$('.hh-stage-badge span').textContent='LOADING COURT';$('.hh-instruction').textContent='Loading court…';$('.hh-shoot').disabled=true;$('.hh-defend').hidden=true;$('.hh-shoot').hidden=false;soundLabel();$('.hh-wallet').textContent='◉ '+save.coins;
 await openCourt(token);
 if(token!==epoch)return;observer=new ResizeObserver(()=>{try{renderer?.resize()}catch{fallbackMode()}renderKey='';steadyFrames=0});observer.observe(stage);
 ready(performance.now());lastTime=performance.now();wasHidden=false;lastRender=0;lastHUD=0;renderKey='';steadyFrames=0;raf=requestAnimationFrame(loop);
}
function ready(t){
 phase='ready';phaseAt=t;hold=null;flight=null;gather=null;clearMoves();
 spot=run.mode==='contest'?M.contestSpot(run):M.DUEL_SPOTS[(run.round+1)%3];
 possession=run.mode==='duel'?M.newPossession(spot,run.court):null;actorPos={...spot};defenceState=null;stepCycle=0;
 defender=possession?.defender??null;
 ballPos={x:spot.x,y:2.05,z:spot.z};$('.hh-verdict').textContent='';$('.hh-verdict').className='hh-verdict';
 $('.hh-instruction').textContent=run.mode==='contest'?`${spot.label} · ${run.round%3===2?'Money ball — 2 points':'1 point'}`:'Dribble into space or drive to the hoop.';
 hud(t)
}
function contest(){return possession?M.pressure(possession):0}
function hud(t){
 if(!run)return;const duel=run.mode==='duel',attack=phase==='ready'||phase==='charge',defence=phase==='defend',limit=M.regulationRounds(run.court);
 $('.hh-courtname').textContent=(bracket?'CUP '+(bracket.stage+1)+' / 3 · ':'')+M.COURTS[run.court].name.toUpperCase();
 $('.hh-player-score').textContent=run.you;$('.hh-rival-score').textContent=duel?run.rival:20;$('.hh-opponent').textContent=duel?M.COURTS[run.court].rival.split(' ')[0].toUpperCase():'MAX';
 $('.hh-round').textContent=duel?run.round>=limit?'OVERTIME':`${Math.min(limit,run.round+1)} / ${limit}`:`${Math.min(15,run.round+1)} / 15`;
 $('.hh-phase').textContent=defence?'DEFEND':phase==='rivalFlight'?'RIVAL SHOT':phase==='result'?'FINAL':duel?'YOUR BALL':'3-POINT';
 const c=hold?.contest??contest(),target=M.shotTarget(hold?.spot??spot,c);
 const window=defence?M.blockWindow(defenceState):null,position=defence?M.blockPosition(defenceState):null;
 const needle=defence?M.clamp(defenceState.elapsed/M.DEFENCE_SECONDS,0,1):hold?M.meter(t-hold.start):0;
 $('.hh-green').style.left=(defence?window.start*100:(target.centre-target.half)*100)+'%';$('.hh-green').style.width=(defence?(window.end-window.start)*100:target.half*200)+'%';$('.hh-green').classList.toggle('unreachable',defence&&!position.inRange);$('.hh-needle').style.left=needle*100+'%';
 $('.hh-meter-label').textContent=defence?'BLOCK TIMING':'SHOT TIMING';$('.hh-meter-help').textContent=defence?'Stay between rival and hoop · jump in green':'Hold to charge · release in green';
 $('.hh-coverage').textContent=defence?(blocked?'BLOCKED':blockAttempted?'JUMP USED':position.inRange?'IN RANGE':position.front<.18?'GET IN FRONT':'CLOSE GAP '+position.distance.toFixed(1)+'m'):duel?(c<.2?'OPEN':c<.6?'LIGHT PRESSURE':'CONTESTED'):'SHOOTOUT';
 $('.hh-position').hidden=!duel;for(const b of panel.querySelectorAll('[data-move]'))b.disabled=!(phase==='ready'||defence)||(defence&&b.dataset.move==='drive');
 const type=M.shotType(hold?.spot??spot);
 $('.hh-shoot').hidden=defence;$('.hh-shoot').disabled=!attack;
 $('.hh-shoot').firstChild.nodeValue=phase==='charge'?'RELEASE IN GREEN ':type==='dunk'?'HOLD TO DUNK ':type==='layup'?'HOLD FOR LAYUP ':'HOLD TO SHOOT ';
 $('.hh-defend').hidden=!defence;$('.hh-defend').disabled=blockAttempted;$('.hh-defend').classList.toggle('in-range',defence&&position.inRange&&!blockAttempted);
 $('.hh-pointvalue').textContent=duel?(defence?(position.inRange?'STAY GOAL-SIDE':'FOLLOW THE RIVAL'):type==='dunk'?'DUNK · 2 PTS':type==='layup'?'LAYUP · 2 PTS':M.pointsFor(spot)+' POINT SHOT'):run.round%3===2?'MONEY BALL · 2 POINTS':'1 POINT SHOT';
 $('.hh-clock').hidden=!duel||!attack;$('.hh-clock').textContent=possession?Math.ceil(possession.time)+'s SHOT CLOCK':'';$('.hh-clock').classList.toggle('urgent',(possession?.time??12)<=3);
 $('.hh-hint').hidden=!attack;
}
function beginHold(e,t=performance.now()){
 if(phase!=='ready')return;unlockAudio();clearMoves();phase='charge';hold={start:t,x:e?.clientX??0,y:e?.clientY??0,contest:contest(),spot:{...spot},fromCanvas:e?.currentTarget?.tagName==='CANVAS'};hud(t);
}
function release(e,t=performance.now()){
 if(phase!=='charge'||!hold)return;const h=hold;hold=null;
 const elapsed=t-h.start;if(h.fromCanvas&&e&&e.clientY>h.y+25){phase='ready';hud(t);return}
 const aim=h.fromCanvas&&e?M.clamp((e.clientX-h.x)/Math.max(80,stage.clientWidth*.30),-1,1):0;
 const charge=M.meter(elapsed);playerSpot={...h.spot};const shot=M.releaseShot(h.spot,charge,aim,h.contest);
 if(shot.type==='dunk'||shot.type==='layup'){phase='gather';phaseAt=t;gather={shot,from:{...h.spot},ballFrom:{...ballPos},duration:shot.type==='dunk'?390:260};$('.hh-instruction').textContent=shot.type==='dunk'?'Rise for the dunk…':'Take it to the rim…';hud(t)}
 else launch(shot,false,t)
}
function cancelHold(){if(phase==='charge'){hold=null;phase='ready';hud(performance.now())}}
function launch(shot,rival,t){
 phase=rival?'rivalFlight':'flight';flight=M.simulateShot(shot);flightAt=t;phaseAt=t;flight.played=0;$('.hh-verdict').className='hh-verdict '+(shot.green?'good':'');$('.hh-verdict').textContent=rival?(shot.blocked?'BLOCKED!':'RIVAL RELEASE'):shot.quality;
 $('.hh-instruction').textContent=rival?'Rival in flight…':'Watch the release…';hud(t);
}
function defence(t){
 phase='defend';defendAt=t;blocked=false;blockAttempted=false;blockJumpAt=0;flight=null;gather=null;clearMoves();
 rivalSpot=M.DUEL_SPOTS[(run.round+run.court)%3];defenceState=M.newDefence(rivalSpot,run.court,run.round);
 spot={...rivalSpot};actorPos={...defenceState.guard};possession=null;ballPos={x:spot.x,y:1.15,z:spot.z};$('.hh-verdict').textContent='';$('.hh-instruction').textContent='Move into blocking range, then jump in green.';hud(t)
}
function block(t){if(phase!=='defend'||blockAttempted)return;blockAttempted=true;blockJumpAt=t;const f=defenceState.elapsed/M.DEFENCE_SECONDS,w=M.blockWindow(defenceState),p=M.blockPosition(defenceState);blocked=M.timedContest(defenceState,f);$('.hh-verdict').textContent=blocked?'GREAT BLOCK':f<w.start||f>w.end?'MISSED TIMING':p.front<.18?'BEHIND RIVAL':'TOO FAR';$('.hh-verdict').className='hh-verdict '+(blocked?'good':'');hud(t)}
function completeRound(t,opponentMade=false){
 run=M.roundScore(run,playerMade,playerSpot,opponentMade,rivalSpot??playerSpot);
 if(run.finished){finish();return}ready(t)
}
function finish(){
 phase='result';hold=null;clearMoves();const result=M.settle(save,run);run=result.run;save=result.save;let reward=result.reward;
 if(bracket){const next=M.advanceTournament(save,bracket,run);save=next.save;bracket=next.bracket;reward+=next.reward}
 persist();$('.hh-wallet').textContent='◉ '+save.coins;
 const contest=run.mode==='contest';$('.hh-modal h2').textContent=bracket?.won?'STREET CUP WINNER':bracket&&!bracket.finished?'ROUND WON':contest?'CONTEST COMPLETE':run.you>run.rival?'VICTORY':run.you===run.rival?'DRAW':'DEFEAT';
 $('.hh-result-score').textContent=contest?`${run.you} / 20`:`${run.you} – ${run.rival}`;
 $('.hh-modal p').textContent=`${run.makes}/${run.attempts} baskets · +${reward} coins${bracket?.won?' · Cup trophy unlocked':save.champion?' · World street champion':''}`;
 $('[data-hh="again"]').textContent=bracket&&!bracket.finished?'NEXT CUP ROUND ›':'PLAY AGAIN';
 $('.hh-result').hidden=false;hud(performance.now())
}
function loop(t){
 if(!isPlaying())return;
 if(document.hidden){wasHidden=true;raf=requestAnimationFrame(loop);return}
 if(wasHidden){const pause=t-lastTime;if(hold)cancelHold();flightAt+=pause;phaseAt+=pause;defendAt+=pause;blockJumpAt+=pause;wasHidden=false}
 const dt=Math.min(.05,Math.max(0,(t-lastTime)/1000));lastTime=t;let dribbling=false,jump=0;
 if(possession&&(phase==='ready'||phase==='charge')){
  const before=possession.travel;possession=M.advancePossession(possession,phase==='ready'?movement():null,dt,run.court);
  spot={...possession.player};actorPos={...spot};defender=possession.defender;const delta=possession.travel-before;
  if(delta>.001){stepCycle+=delta*1.35;dribbling=true}
  if(phase==='ready'){const bounce=dribbling?.27+.78*Math.abs(Math.sin(stepCycle*5)):1.13;ballPos={x:spot.x+.30,y:bounce,z:spot.z-.12}}
  else ballPos={x:spot.x,y:1.5+M.meter(t-hold.start)*.50,z:spot.z};
  if(possession.time<=0){hold=null;clearMoves();playerMade=false;playerSpot={...spot};phase='after';phaseAt=t;$('.hh-verdict').textContent='SHOT CLOCK';$('.hh-instruction').textContent='Possession lost. Get ready to defend.';hud(t)}
 }
 if(phase==='gather'&&gather){
  const f=M.clamp((t-phaseAt)/gather.duration,0,1),dunk=gather.shot.type==='dunk',to=gather.shot.initial;
  actorPos={x:gather.from.x+(to.x*1.65-gather.from.x)*f*(dunk?1:.18),z:gather.from.z+(to.z*1.65-gather.from.z)*f*(dunk?1:.18)};
  jump=Math.sin(f*Math.PI/2)*(dunk?.95:.35);
  ballPos={x:gather.ballFrom.x+(to.x-gather.ballFrom.x)*f,y:gather.ballFrom.y+(to.y-gather.ballFrom.y)*f,z:gather.ballFrom.z+(to.z-gather.ballFrom.z)*f};
  if(f>=1){const shot=gather.shot;gather=null;launch(shot,false,t)}
 }
 if(phase==='defend'){
  defenceState=M.advanceDefence(defenceState,blockAttempted?{}:movement(),dt);spot={...defenceState.rival};rivalSpot={...spot};actorPos={...defenceState.guard};defender={...actorPos};stepCycle+=dt*3;dribbling=true;
  ballPos={x:spot.x+.24,y:.27+.78*Math.abs(Math.sin(stepCycle*5)),z:spot.z-.15};
  if(blockAttempted)jump=Math.max(0,Math.sin(Math.min(1,(t-blockJumpAt)/450)*Math.PI))*.52;
  if(defenceState.elapsed>=M.DEFENCE_SECONDS){const shot=M.rivalRelease(run.court,rivalSpot,Math.random,blocked,M.blockPosition(defenceState).inRange?1:0);launch(shot,true,t)}
 }
 let elapsed=0,netPulse=0;
 if(flight&&['flight','rivalFlight'].includes(phase)){
  elapsed=(t-flightAt)/1000;if(phase==='flight'||phase==='rivalFlight')jump=Math.max(0,1-elapsed*2.8)*(flight.type==='dunk'?.95:flight.type==='layup'?.35:.25);const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Slow-time near the hoop for a cinematic clean finish, no scoring change.
  const focus=flight.scoreAt??1.2;const slow=!reduced&&flight.made&&flight.green;
  const sim=slow&&elapsed>focus-.30?Math.min(focus+.22,focus-.30+(elapsed-focus+.30)*.64)+Math.max(0,elapsed-focus+.30-.52/.64):elapsed;
  const i=M.clamp(Math.floor(sim*60),0,flight.frames.length-1);ballPos=flight.frames[i];
  while(flight.played<flight.events.length&&flight.events[flight.played].time<=sim){impact(flight.events[flight.played].type);flight.played++}
  if(flight.scoreAt!==null&&sim>=flight.scoreAt){netPulse=Math.max(0,1-(sim-flight.scoreAt)*3);$('.hh-verdict').className='hh-verdict good';$('.hh-verdict').textContent='SWISH!'}
  if(i===flight.frames.length-1){const rival=phase==='rivalFlight',made=flight.made;phase=rival?'rivalAfter':'after';phaseAt=t;$('.hh-verdict').textContent=made?'BUCKET!':flight.blocked?'BLOCKED!':'MISSED';$('.hh-verdict').className='hh-verdict '+(made?'good':'miss');$('.hh-instruction').textContent=made?'Nice basket.':'Reset and try the next shot.';if(rival)flight.rivalMade=made;else playerMade=made;hud(t)}
 }
 if(phase==='after'&&t-phaseAt>480){if(run.mode==='duel')defence(t);else completeRound(t)}
 if(phase==='rivalAfter'&&t-phaseAt>480)completeRound(t,flight.rivalMade);
 const pose=phase==='charge'?Math.min(1,M.meter(t-hold.start)/.75):phase==='defend'?M.clamp(defenceState.elapsed/M.DEFENCE_SECONDS,0,1):phase==='flight'||phase==='rivalFlight'?1:0;
 const state={spot,ball:ballPos,flight:elapsed,pose:phase==='gather'?1:pose,defender:run.mode==='duel'?defender:null,opponentShot:['defend','rivalFlight','rivalAfter'].includes(phase),netPulse,step:stepCycle,dribble:dribbling,jump,guardJump:phase==='defend'?jump:0,playerAt:actorPos,guard:defenceState?.guard};
 if(t-lastRender>=33){
  const key=[phase,renderer?.backdropReady||false,spot.x,spot.z,ballPos.x,ballPos.y,ballPos.z,pose,defender?.x||0,defender?.z||0,actorPos?.x||0,actorPos?.z||0,stepCycle,jump,elapsed,netPulse].map(v=>typeof v==='number'?v.toFixed(2):v).join('|');
  if(key!==renderKey){renderKey=key;steadyFrames=0}
  if(steadyFrames<12){if(renderer){try{renderer.draw(state)}catch{fallbackMode();drawFallback(state)}}else drawFallback(state);steadyFrames++}
  lastRender=t;
 }
 if((phase==='charge'||phase==='defend'||phase==='ready')&&t-lastHUD>=(phase==='ready'?120:30)){hud(t);lastHUD=t;}
 if(phase!=='result')raf=requestAnimationFrame(loop)
}
function drawFallback(state){
 const w=fallback.clientWidth,h=fallback.clientHeight;if(!w||!h)return;const dpr=Math.min(1.5,devicePixelRatio||1);
 if(fallback.width!==Math.round(w*dpr)||fallback.height!==Math.round(h*dpr)){fallback.width=Math.round(w*dpr);fallback.height=Math.round(h*dpr)}
 const c=fallback.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#182c49');g.addColorStop(.5,'#946a69');g.addColorStop(.52,'#203b47');g.addColorStop(1,'#0e2634');c.fillStyle=g;c.fillRect(0,0,w,h);
 const pr=(x,y,z)=>({x:w*.5+x*(w*.058+z*w*.0018),y:h*.39+z*h*.047-y*h*.095});
 for(let i=0;i<14;i++){const x=i*w/13,hb=h*(.1+(i*7%11)*.024);c.fillStyle='#233647';c.fillRect(x,h*.48-hb,w/14,hb);c.fillStyle='#d6b276';for(let j=1;j<5;j++)c.fillRect(x+3,h*.48-hb+j*hb/6,3,4)}
 c.strokeStyle='#b6c6c8';c.lineWidth=2;for(const x of [-7.5,7.5]){const a=pr(x,0,-1),b=pr(x,0,13);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}
 const a=pr(-.92,3.95,-.43),b=pr(.92,2.89,-.43);c.fillStyle='#bdcbd1aa';c.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);c.strokeStyle='#e7e9e5';c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);
 const rim=pr(0,3.05,0),base=pr(0,2.62,0);c.strokeStyle='#f26632';c.lineWidth=4;c.beginPath();c.ellipse(rim.x,rim.y,w*.023,h*.012,0,0,Math.PI*2);c.stroke();c.strokeStyle='#e6e7df';c.lineWidth=1.3;for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(rim.x+i*w*.007,rim.y);c.lineTo(base.x+i*w*.004,base.y);c.stroke()}
 const drawPerson=(a,colourKit,shoe)=>{if(!a)return;const feet=pr(a.x,0,a.z),head=pr(a.x,1.85,a.z),sz=Math.max(17,(feet.y-head.y)),wide=sz*.33;c.fillStyle='#0005';c.beginPath();c.ellipse(feet.x,feet.y,wide*.6,4,0,0,Math.PI*2);c.fill();c.fillStyle='#a97757';c.fillRect(feet.x-wide*.32,feet.y-sz*.37,wide*.23,sz*.33);c.fillRect(feet.x+wide*.09,feet.y-sz*.37,wide*.23,sz*.33);c.fillStyle=shoe;c.fillRect(feet.x-wide*.42,feet.y-sz*.07,wide*.37,sz*.09);c.fillRect(feet.x+wide*.05,feet.y-sz*.07,wide*.37,sz*.09);c.fillStyle='#18242e';c.fillRect(feet.x-wide*.5,feet.y-sz*.51,wide,sz*.19);c.fillStyle=colourKit;c.fillRect(feet.x-wide*.53,feet.y-sz*.78,wide*1.06,sz*.29);c.fillStyle='#aa7757';c.beginPath();c.arc(feet.x,head.y+sz*.09,wide*.30,0,Math.PI*2);c.fill();};
 if(state.opponentShot){drawPerson(state.spot,'#214d70','#e3e8ea');drawPerson(state.playerAt,colour('kit'),colour('shoes'))}else{drawPerson(state.defender,'#214d70','#e3e8ea');drawPerson(state.playerAt||state.spot,colour('kit'),colour('shoes'))}
 const p=pr(state.ball.x,state.ball.y,state.ball.z),r=Math.max(6,w*.021+state.ball.z*w*.002);const ball=c.createRadialGradient(p.x-r*.3,p.y-r*.3,0,p.x,p.y,r);ball.addColorStop(0,'#ffca82');ball.addColorStop(.5,colour('ball'));ball.addColorStop(1,'#3e2416');c.fillStyle=ball;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.fill();c.strokeStyle='#38281e';c.lineWidth=1.4;c.beginPath();c.ellipse(p.x,p.y,r*.48,r,0,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(p.x-r,p.y);c.lineTo(p.x+r,p.y);c.stroke()
}
function bindShotTarget(target){
 target.addEventListener('pointerdown',e=>{if(e.button!==0||phase!=='ready')return;e.preventDefault();target.setPointerCapture(e.pointerId);beginHold(e)});
 target.addEventListener('pointerup',e=>{if(phase==='charge'){e.preventDefault();release(e)}});
 target.addEventListener('pointercancel',cancelHold);target.addEventListener('lostpointercapture',cancelHold);
}
for(const target of [canvas,fallback,$('.hh-shoot')])bindShotTarget(target);
for(const b of panel.querySelectorAll('[data-move]')){
 const end=e=>{moves.delete(e.pointerId);b.classList.remove('held')};
 b.addEventListener('pointerdown',e=>{if(b.disabled||e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);moves.set(e.pointerId,b.dataset.move);b.classList.add('held')});
 b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);b.addEventListener('lostpointercapture',end)
}
function bindLockerCanvas(target){
 target.addEventListener('webglcontextlost',e=>{e.preventDefault();if(target===lockerCanvas&&locker)showLockerFallback()});
 target.addEventListener('pointerdown',e=>{if(target!==lockerCanvas||!locker)return;lockerDrag={x:e.clientX,angle:lockerAngle};target.setPointerCapture(e.pointerId)});
 target.addEventListener('pointermove',e=>{if(target===lockerCanvas&&lockerDrag){lockerAngle=lockerDrag.angle+(e.clientX-lockerDrag.x)*.018;updatePreview()}});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(type,()=>{if(target===lockerCanvas)lockerDrag=null});
}
bindLockerCanvas(lockerCanvas);
panel.addEventListener('click',e=>{
 const category=e.target.closest('[data-shop]');if(category){shopType=category.dataset.shop;selectedItem=null;renderMenu();return}
 const court=e.target.closest('[data-court]');if(court&&!court.disabled){unlockAudio();start('duel',Number(court.dataset.court));return}
 const item=e.target.closest('[data-item]');if(item){selectedItem=item.dataset.item;updatePreview();openLocker();const box=$('.hh-locker').getBoundingClientRect();if(box.top<0||box.bottom>innerHeight)$('.hh-locker').scrollIntoView({block:'center',behavior:'smooth'});return}
 const id=e.target.closest('[data-hh]')?.dataset.hh;
 if(id==='home')leave();else if(id==='menu')menu();else if(id==='contest'){unlockAudio();start('contest',save.unlocked)}else if(id==='tournament'){unlockAudio();start('tournament',save.unlocked)}
 else if(id==='again'&&run){if(bracket)start('tournament',save.unlocked,!bracket.finished);else start(run.mode,run.court)}
 else if(id==='preview')openLocker(true);else if(id==='retry-court'&&isPlaying())openCourt(epoch);else if(id==='rotate-left'||id==='rotate-right'){lockerAngle+=(id==='rotate-left'?-.55:.55);updatePreview()}
 else if(id==='buy'&&selectedItem){const result=M.buyOrEquip(readSave(),selectedItem);save=result.save;if(result.ok)persist();renderMenu()}
 else if(id==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted));document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:muted}))}catch{}if(muted)audioCtx?.suspend();else unlockAudio();soundLabel()}
 else if(id==='defend')block(performance.now())
});
const keyboard={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ShiftLeft:'drive'};
document.addEventListener('keydown',e=>{if(!isPlaying()||e.repeat)return;if(e.code==='Space'){e.preventDefault();if(phase==='defend')block(performance.now());else beginHold(null)}else if(keyboard[e.code]){e.preventDefault();keyMoves.add(keyboard[e.code])}});
document.addEventListener('keyup',e=>{if(keyboard[e.code])keyMoves.delete(keyboard[e.code]);if(isPlaying()&&e.code==='Space'&&phase==='charge'){e.preventDefault();release(null)}});
window.addEventListener('blur',()=>{cancelHold();clearMoves()});document.addEventListener('visibilitychange',()=>{if(document.hidden){wasHidden=true;cancelHold();clearMoves()}});
