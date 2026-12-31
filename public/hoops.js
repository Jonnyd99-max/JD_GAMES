const asset=n=>{const u=new URL(n,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('hoops-model.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('hoops.css');document.head.appendChild(css);
const panel=document.createElement('section');panel.id='hoops';panel.className='screen hide';
panel.innerHTML=`<div class="hh-shell">
<header class="hh-head"><button class="hh-btn ghost" data-hh="home">‹ JD GAMES</button><b>JD <i>STREET HOOPS</i></b><span class="hh-wallet">◉ 100</span></header>
<div class="hh-menu">
 <div class="hh-hero"><img src="${asset('hoops-cover.webp')}" alt="Floodlit 3D basketball court and hoop"><div><span class="hh-tag">13 / STREET SERIES</span><h1>OWN THE<br><em>COURT.</em></h1><p>Build your legacy, one shot at a time.</p></div></div>
 <div class="hh-stats"><div><small>CAREER WINS</small><b class="hh-wins">0</b></div><div><small>3PT RECORD</small><b class="hh-best">0 / 20</b></div><div><small>SHOOTING</small><b class="hh-pct">—</b></div></div>
 <h2>COURT LADDER <small>1-ON-1 SHOOTOUT</small></h2><div class="hh-courts"></div>
 <button class="hh-contest" data-hh="contest"><span><small>SKILL CHALLENGE</small><b>3-POINT CONTEST</b><span>Five spots · 15 shots · money balls worth 2</span></span><strong>PLAY ›</strong></button>
 <h2>LOCKER ROOM <small>COSMETICS ONLY</small></h2><div class="hh-shop"></div>
 <p class="hh-note">Hold Shoot or touch and swipe up on the court. Release when the meter enters the green. Move into space before shooting in duels; time your contest on defence. Both players get seven possessions; tied duels go to overtime.</p>
</div>
<div class="hh-match" hidden>
 <div class="hh-matchhead"><button class="hh-btn ghost" data-hh="menu">‹ LOCKER ROOM</button><span class="hh-courtname"></span><button class="hh-btn ghost" data-hh="sound" aria-label="Toggle sound">SOUND ON</button></div>
 <div class="hh-board"><div><small>YOU</small><b class="hh-player-score">0</b></div><div><small class="hh-round">1 / 7</small><span class="hh-phase">YOUR BALL</span></div><div><small class="hh-opponent">RIVAL</small><b class="hh-rival-score">0</b></div></div>
 <div class="hh-play">
  <div class="hh-stage"><canvas class="hh-gl" aria-label="3D basketball court, swipe upward to shoot"></canvas><canvas class="hh-fallback" hidden aria-label="Basketball court fallback"></canvas><div class="hh-stage-badge"><i></i><span>LIVE COURT</span></div><div class="hh-verdict" aria-live="polite"></div><div class="hh-hint">HOLD / SWIPE UP · RELEASE IN GREEN</div></div>
  <div class="hh-controls"><div class="hh-instruction" role="status" aria-live="polite">Release in the green.</div>
   <div class="hh-meter"><div><small class="hh-meter-label">SHOT TIMING</small><strong class="hh-coverage">OPEN</strong></div><div class="hh-track"><i class="hh-green"></i><i class="hh-needle"></i></div><small class="hh-meter-help">Hold to charge · release in green</small></div>
   <div class="hh-position"><button class="hh-btn" data-spot="0">LEFT</button><button class="hh-btn" data-spot="1">DEEP</button><button class="hh-btn" data-spot="2">RIGHT</button></div>
   <button class="hh-btn primary hh-shoot" data-hh="shoot" aria-label="Hold and release to shoot">HOLD TO SHOOT <span>↑</span></button>
   <button class="hh-btn primary hh-defend" data-hh="defend" hidden>CONTEST SHOT</button>
   <p class="hh-pointvalue">3 POINT SHOT</p>
  </div>
 </div>
 <div class="hh-result" hidden><div class="hh-modal"><span class="hh-tag">FINAL SCORE</span><h2></h2><div class="hh-result-score"></div><p></p><button class="hh-btn primary" data-hh="again">PLAY AGAIN</button><button class="hh-btn ghost" data-hh="menu">LOCKER ROOM</button></div></div>
</div></div>`;
document.body.append(panel);
const $=s=>panel.querySelector(s),canvas=$('.hh-gl'),fallback=$('.hh-fallback'),stage=$('.hh-stage');
const card=document.createElement('button');card.id='hoops-card';card.className='card play hh-home-card';card.innerHTML=`<div class="hh-card-art"><img src="${asset('hoops-cover.webp')}" alt="Street basketball under floodlights" loading="lazy" decoding="async"></div><small>13 / BASKETBALL</small><h2>JD STREET HOOPS</h2><p>3D COURTS · SHOOTOUT CAREER</p><strong>PLAY NOW ›</strong>`;
document.getElementById('hoops-slot')?.replaceWith(card);
let save=M.normaliseSave(),run=null,renderer=null,Renderer=null,observer=null,raf=0,epoch=0,phase='menu',spotIndex=1,spot=M.DUEL_SPOTS[1],defender=null,defenderDest=null,movedAt=0,hold=null,defendAt=0,blocked=false,flight=null,flightAt=0,playerMade=false,playerSpot=null,rivalSpot=null,phaseAt=0,muted=false,ballPos={x:0,y:2.05,z:6.6};
let lastTime=0,lastRender=0,lastHUD=0,renderKey='',steadyFrames=0,wasHidden=false,audioCtx=null;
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
function setMenu(){phase='menu';run=null;$('.hh-match').hidden=true;$('.hh-menu').hidden=false;save=readSave();renderMenu()}
function renderMenu(){
 $('.hh-wallet').textContent='◉ '+save.coins;$('.hh-wins').textContent=save.wins;$('.hh-best').textContent=save.best+' / 20';$('.hh-pct').textContent=save.shots?Math.round(save.baskets/save.shots*100)+'%':'—';
 $('.hh-courts').innerHTML=M.COURTS.map((c,i)=>`<button class="hh-court" data-court="${i}" ${i>save.unlocked?'disabled':''} style="--hh-accent:${c.accent}"><span class="hh-rank">0${i+1}</span><span><small>${c.subtitle}</small><b>${c.name}</b><span>${c.rival}</span></span><strong>${i>save.unlocked?'LOCKED':'PLAY ›'}</strong></button>`).join('');
 $('.hh-shop').innerHTML=M.COSMETICS.map(i=>`<button class="hh-item" data-item="${i.id}" ${!save.owned.includes(i.id)&&save.coins<i.cost?'disabled':''}><span class="hh-icon ${i.type}" style="--item:${i.colour}">${i.type==='kit'?'<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M16 5 25 9a5 5 0 0 0 10 0L44 5 56 18 47 27 42 22v33H18V22l-5 5L4 18Z" fill="currentColor" stroke="#fff5" stroke-width="2"/><text x="30" y="40" text-anchor="middle" fill="#fff" font-size="15" font-weight="900">23</text></svg>':i.type==='shoes'?'<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M9 16h17v11l12 10 15 3q5 2 4 10H4V37Z" fill="currentColor" stroke="#fff8" stroke-width="2"/><path d="M5 50h52M25 28l11-4M30 33l11-4" stroke="#fff" stroke-width="3"/></svg>':''}</span><b>${i.name}</b><small>${save.equipped[i.type]===i.id?'EQUIPPED ✓':save.owned.includes(i.id)?'EQUIP':'◉ '+i.cost}</small></button>`).join('');
}
function stop(){++epoch;cancelAnimationFrame(raf);raf=0;hold=null;flight=null;observer?.disconnect();observer=null;if(renderer){renderer.dispose();renderer=null}}
function open(){stop();document.querySelectorAll('.screen').forEach(n=>n.classList.add('hide'));panel.classList.remove('hide');setMenu();window.scrollTo(0,0)}
card.onclick=open;
function leave(){stop();phase='menu';run=null;panel.classList.add('hide');document.getElementById('home')?.classList.remove('hide')}
function menu(){stop();setMenu();window.scrollTo(0,0)}
const isPlaying=()=>!panel.classList.contains('hide')&&run&&phase!=='menu';
function fallbackMode(){if(renderer){renderer.dispose();renderer=null}canvas.hidden=true;fallback.hidden=false;renderKey='';steadyFrames=0;$('.hh-stage-badge span').textContent='COURT · COMPATIBILITY MODE'}
async function start(mode,court){
 stop();const token=epoch;run=M.newRun(mode,court);phase='loading';save=readSave();$('.hh-menu').hidden=true;$('.hh-match').hidden=false;$('.hh-result').hidden=true;canvas.hidden=false;fallback.hidden=true;$('.hh-stage-badge span').textContent='LIVE COURT';$('.hh-instruction').textContent='Loading court…';$('.hh-shoot').disabled=true;$('.hh-defend').hidden=true;$('.hh-shoot').hidden=false;soundLabel();$('.hh-wallet').textContent='◉ '+save.coins;
 try{Renderer??=(await import(asset('hoops-renderer.mjs'))).HoopsRenderer;if(token!==epoch)return;renderer=new Renderer(canvas,()=>{if(isPlaying())fallbackMode()});renderer.setup(run.court);renderer.setCosmetics(colour('ball'),colour('kit'),colour('shoes'));renderer.resize()}catch(e){if(token!==epoch)return;fallbackMode()}
 if(token!==epoch)return;observer=new ResizeObserver(()=>{renderer?.resize();renderKey='';steadyFrames=0});observer.observe(stage);
 spotIndex=1;ready(performance.now());lastTime=performance.now();lastRender=0;lastHUD=0;renderKey='';steadyFrames=0;raf=requestAnimationFrame(loop);
}
function chooseSpot(i,t){if(!run||run.mode!=='duel'||phase!=='ready'||hold)return;if(i===spotIndex)return;spotIndex=i;spot=M.DUEL_SPOTS[i];movedAt=t;defenderDest={x:spot.x*.72,z:spot.z*.73};ballPos={x:spot.x,y:2.05,z:spot.z};hud(t)}
function ready(t){
 phase='ready';phaseAt=t;hold=null;flight=null;spot=run.mode==='contest'?M.contestSpot(run):M.DUEL_SPOTS[spotIndex];
 defender=run.mode==='duel'?{x:spot.x*.72,z:spot.z*.73}:null;defenderDest=defender&&{...defender};movedAt=t-2000;
 ballPos={x:spot.x,y:2.05,z:spot.z};$('.hh-verdict').textContent='';$('.hh-verdict').className='hh-verdict';
 $('.hh-instruction').textContent=run.mode==='contest'?`${spot.label} · ${run.round%3===2?'Money ball — 2 points':'1 point'}`:'Move left or right to get an open shot.';
 hud(t)
}
function contest(t){if(run?.mode!=='duel')return 0;return Math.min(.96,(.26+run.court*.22)*Math.min(1,Math.max(0,(t-movedAt-250)/1450)))}
function hud(t){
 if(!run)return;const duel=run.mode==='duel',attack=phase==='ready'||phase==='charge',defence=phase==='defend';
 $('.hh-courtname').textContent=M.COURTS[run.court].name.toUpperCase();$('.hh-player-score').textContent=run.you;$('.hh-rival-score').textContent=duel?run.rival:20;$('.hh-opponent').textContent=duel?M.COURTS[run.court].rival.split(' ')[0].toUpperCase():'MAX';$('.hh-round').textContent=duel?run.round>=7?'OVERTIME':`${Math.min(7,run.round+1)} / 7`:`${Math.min(15,run.round+1)} / 15`;$('.hh-phase').textContent=defence?'DEFEND':phase==='rivalFlight'?'RIVAL SHOT':phase==='result'?'FINAL':duel?'YOUR BALL':'3-POINT';
 const c=hold?.contest??contest(t),target=M.shotTarget(spot,c);
 const needle=defence?M.clamp((t-defendAt)/1250,0,1):hold?M.meter(t-hold.start):0;
 $('.hh-green').style.left=(defence?61:(target.centre-target.half)*100)+'%';$('.hh-green').style.width=(defence?16:target.half*200)+'%';$('.hh-needle').style.left=needle*100+'%';
 $('.hh-meter-label').textContent=defence?'DEFENSIVE TIMING':'SHOT TIMING';$('.hh-meter-help').textContent=defence?'Tap contest in the green':'Hold to charge · release in green';$('.hh-coverage').textContent=defence?(blocked?'CONTESTED':'TIMING'):duel?(c<.2?'OPEN':c<.6?'LIGHT PRESSURE':'CONTESTED'):'SHOOTOUT';
 $('.hh-position').hidden=!duel;for(const b of panel.querySelectorAll('[data-spot]')){b.disabled=phase!=='ready';b.classList.toggle('selected',Number(b.dataset.spot)===spotIndex)}
 $('.hh-shoot').hidden=defence;$('.hh-shoot').disabled=!attack;$('.hh-shoot').firstChild.nodeValue=phase==='charge'?'RELEASE IN GREEN ':'HOLD TO SHOOT ';
 $('.hh-defend').hidden=!defence;$('.hh-defend').disabled=blocked;$('.hh-pointvalue').textContent=duel?M.pointsFor(spot)+' POINT SHOT':run.round%3===2?'MONEY BALL · 2 POINTS':'1 POINT SHOT';
 $('.hh-hint').hidden=!attack;
}
function beginHold(e,t=performance.now()){
 if(phase!=='ready')return;unlockAudio();phase='charge';hold={start:t,x:e?.clientX??0,y:e?.clientY??0,contest:contest(t),fromCanvas:e?.currentTarget?.tagName==='CANVAS'};hud(t);
}
function release(e,t=performance.now()){
 if(phase!=='charge'||!hold)return;const h=hold;hold=null;
 const elapsed=t-h.start;if(h.fromCanvas&&e&&e.clientY>h.y+25){phase='ready';hud(t);return}
 const aim=h.fromCanvas&&e?M.clamp((e.clientX-h.x)/Math.max(80,stage.clientWidth*.30),-1,1):0;
 const charge=M.meter(elapsed);
 playerSpot={...spot};const shot=M.releaseShot(spot,charge,aim,h.contest);launch(shot,false,t);
}
function cancelHold(){if(phase==='charge'){hold=null;phase='ready';hud(performance.now())}}
function launch(shot,rival,t){
 phase=rival?'rivalFlight':'flight';flight=M.simulateShot(shot);flightAt=t;phaseAt=t;flight.played=0;$('.hh-verdict').className='hh-verdict '+(shot.green?'good':'');$('.hh-verdict').textContent=rival?'RIVAL RELEASE':shot.quality;
 $('.hh-instruction').textContent=rival?'Rival in flight…':'Watch the release…';hud(t);
}
function defence(t){
 phase='defend';defendAt=t;blocked=false;flight=null;rivalSpot=M.DUEL_SPOTS[(run.round+run.court)%3];spot=rivalSpot;ballPos={x:spot.x,y:2.05,z:spot.z};$('.hh-verdict').textContent='';$('.hh-instruction').textContent='Time your contest to disrupt the rival.';hud(t)
}
function block(t){if(phase!=='defend'||blocked)return;const f=(t-defendAt)/1250;blocked=f>=.61&&f<=.77;$('.hh-verdict').textContent=blocked?'GREAT CONTEST':'MISSED TIMING';$('.hh-verdict').className='hh-verdict '+(blocked?'good':'');if(!blocked){defendAt=Math.min(defendAt,t-1250)}hud(t)}
function completeRound(t,opponentMade=false){
 run=M.roundScore(run,playerMade,playerSpot,opponentMade,rivalSpot??playerSpot);
 if(run.finished){finish();return}ready(t)
}
function finish(){
 phase='result';hold=null;const result=M.settle(save,run);run=result.run;save=result.save;persist();$('.hh-wallet').textContent='◉ '+save.coins;
 const contest=run.mode==='contest';$('.hh-modal h2').textContent=contest?'CONTEST COMPLETE':run.you>run.rival?'VICTORY':run.you===run.rival?'DRAW':'DEFEAT';
 $('.hh-result-score').textContent=contest?`${run.you} / 20`:`${run.you} – ${run.rival}`;
 $('.hh-modal p').textContent=`${run.makes}/${run.attempts} baskets · +${result.reward} coins${save.champion?' · Street champion':''}`;
 $('.hh-result').hidden=false;hud(performance.now())
}
function loop(t){
 if(!isPlaying())return;
 if(document.hidden){wasHidden=true;raf=requestAnimationFrame(loop);return}
 if(wasHidden){const pause=t-lastTime;if(hold)cancelHold();flightAt+=pause;phaseAt+=pause;defendAt+=pause;movedAt+=pause;wasHidden=false}
 const dt=Math.min(.05,(t-lastTime)/1000);lastTime=t;
 if(defender&&defenderDest){defender.x+=(defenderDest.x-defender.x)*Math.min(1,dt*2.3);defender.z+=(defenderDest.z-defender.z)*Math.min(1,dt*2.3)}
 if(phase==='defend'&&t-defendAt>=1250){launch(M.rivalRelease(run.court,rivalSpot,Math.random,blocked),true,t)}
 let elapsed=0,netPulse=0;
 if(flight&&['flight','rivalFlight'].includes(phase)){
  elapsed=(t-flightAt)/1000;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Slow-time near the hoop for a cinematic clean finish, no scoring change.
  const focus=flight.scoreAt??1.2;const slow=!reduced&&flight.made&&flight.green;
  const sim=slow&&elapsed>focus-.30?Math.min(focus+.22,focus-.30+(elapsed-focus+.30)*.64)+Math.max(0,elapsed-focus+.30-.52/.64):elapsed;
  const i=Math.min(flight.frames.length-1,Math.floor(sim*60));ballPos=flight.frames[i];
  while(flight.played<flight.events.length&&flight.events[flight.played].time<=sim){impact(flight.events[flight.played].type);flight.played++}
  if(flight.scoreAt!==null&&sim>=flight.scoreAt){netPulse=Math.max(0,1-(sim-flight.scoreAt)*3);$('.hh-verdict').className='hh-verdict good';$('.hh-verdict').textContent='SWISH!'}
  if(i===flight.frames.length-1){const rival=phase==='rivalFlight',made=flight.made;phase=rival?'rivalAfter':'after';phaseAt=t;$('.hh-verdict').textContent=made?'BUCKET!':'MISSED';$('.hh-verdict').className='hh-verdict '+(made?'good':'miss');$('.hh-instruction').textContent=made?'Nice basket.':'Reset and try the next shot.';if(rival)flight.rivalMade=made;else playerMade=made;hud(t)}
 }
 if(phase==='after'&&t-phaseAt>480){if(run.mode==='duel')defence(t);else completeRound(t)}
 if(phase==='rivalAfter'&&t-phaseAt>480)completeRound(t,flight.rivalMade);
 const pose=phase==='charge'?Math.min(1,M.meter(t-hold.start)/.75):phase==='defend'?M.clamp((t-defendAt)/1250,0,1):phase==='flight'||phase==='rivalFlight'?1:0;
 const state={spot,ball:ballPos,flight:elapsed,pose,defender:run.mode==='duel'?defender:null,opponentShot:['defend','rivalFlight','rivalAfter'].includes(phase),netPulse};
 if(t-lastRender>=33){
  const key=[phase,renderer?.backdropReady||false,spot.x,spot.z,ballPos.x,ballPos.y,ballPos.z,pose,defender?.x||0,defender?.z||0,elapsed,netPulse].map(v=>typeof v==='number'?v.toFixed(2):v).join('|');
  if(key!==renderKey){renderKey=key;steadyFrames=0}
  if(steadyFrames<12){if(renderer)renderer.draw(state);else drawFallback(state);steadyFrames++}
  lastRender=t;
 }
 if((phase==='charge'||phase==='defend'||phase==='ready')&&t-lastHUD>=(phase==='ready'?120:30)){hud(t);lastHUD=t;}
 if(phase!=='result')raf=requestAnimationFrame(loop)
}
function drawFallback(state){
 const w=fallback.clientWidth,h=fallback.clientHeight;if(!w||!h)return;const dpr=Math.min(1.5,devicePixelRatio||1);
 if(fallback.width!==Math.round(w*dpr)||fallback.height!==Math.round(h*dpr)){fallback.width=Math.round(w*dpr);fallback.height=Math.round(h*dpr)}
 const c=fallback.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#182c49');g.addColorStop(.5,'#946a69');g.addColorStop(.52,'#203b47');g.addColorStop(1,'#0e2634');c.fillStyle=g;c.fillRect(0,0,w,h);
 const pr=(x,y,z)=>({x:w*.5+x*(w*.09+z*w*.006),y:h*.44+z*h*.035-y*h*.095});
 for(let i=0;i<14;i++){const x=i*w/13,hb=h*(.1+(i*7%11)*.024);c.fillStyle='#233647';c.fillRect(x,h*.48-hb,w/14,hb);c.fillStyle='#d6b276';for(let j=1;j<5;j++)c.fillRect(x+3,h*.48-hb+j*hb/6,3,4)}
 c.strokeStyle='#b6c6c8';c.lineWidth=2;for(const x of [-7.5,7.5]){const a=pr(x,0,-1),b=pr(x,0,13);c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}
 const a=pr(-.92,3.95,-.43),b=pr(.92,2.89,-.43);c.fillStyle='#bdcbd1aa';c.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);c.strokeStyle='#e7e9e5';c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);
 const rim=pr(0,3.05,0),base=pr(0,2.62,0);c.strokeStyle='#f26632';c.lineWidth=4;c.beginPath();c.ellipse(rim.x,rim.y,w*.023,h*.012,0,0,Math.PI*2);c.stroke();c.strokeStyle='#e6e7df';c.lineWidth=1.3;for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(rim.x+i*w*.007,rim.y);c.lineTo(base.x+i*w*.004,base.y);c.stroke()}
 const p=pr(state.ball.x,state.ball.y,state.ball.z),r=Math.max(6,w*.021+state.ball.z*w*.002);const ball=c.createRadialGradient(p.x-r*.3,p.y-r*.3,0,p.x,p.y,r);ball.addColorStop(0,'#ffca82');ball.addColorStop(.5,colour('ball'));ball.addColorStop(1,'#3e2416');c.fillStyle=ball;c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.fill();c.strokeStyle='#38281e';c.lineWidth=1.4;c.beginPath();c.ellipse(p.x,p.y,r*.48,r,0,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(p.x-r,p.y);c.lineTo(p.x+r,p.y);c.stroke()
}
for(const target of [canvas,fallback,$('.hh-shoot')]){
 target.addEventListener('pointerdown',e=>{if(e.button!==0||phase!=='ready')return;e.preventDefault();target.setPointerCapture(e.pointerId);beginHold(e)});
 target.addEventListener('pointerup',e=>{if(phase==='charge'){e.preventDefault();release(e)}});
 target.addEventListener('pointercancel',cancelHold);target.addEventListener('lostpointercapture',cancelHold);
}
panel.addEventListener('click',e=>{
 const court=e.target.closest('[data-court]');if(court&&!court.disabled){unlockAudio();start('duel',Number(court.dataset.court));return}
 const item=e.target.closest('[data-item]');if(item&&!item.disabled){const result=M.buyOrEquip(readSave(),item.dataset.item);save=result.save;if(result.ok)persist();renderMenu();return}
 const position=e.target.closest('[data-spot]');if(position&&!position.disabled){chooseSpot(Number(position.dataset.spot),performance.now());return}
 const id=e.target.closest('[data-hh]')?.dataset.hh;
 if(id==='home')leave();else if(id==='menu')menu();else if(id==='contest'){unlockAudio();start('contest',save.unlocked)}else if(id==='again'&&run)start(run.mode,run.court);
 else if(id==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted));document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:muted}))}catch{}if(muted)audioCtx?.suspend();else unlockAudio();soundLabel()}
 else if(id==='defend')block(performance.now())
});
document.addEventListener('keydown',e=>{if(!isPlaying()||e.repeat)return;if(e.code==='Space'){e.preventDefault();if(phase==='defend')block(performance.now());else beginHold(null)}else if(e.code==='ArrowLeft')chooseSpot(0,performance.now());else if(e.code==='ArrowRight')chooseSpot(2,performance.now());else if(e.code==='ArrowUp')chooseSpot(1,performance.now())});
document.addEventListener('keyup',e=>{if(isPlaying()&&e.code==='Space'&&phase==='charge'){e.preventDefault();release(null)}});
window.addEventListener('blur',cancelHold);
