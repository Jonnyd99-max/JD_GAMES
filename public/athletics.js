const asset=n=>{const u=new URL(n,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('athletics-model.mjs'));
const {default:athleticsCover}=await import(asset('athletics-cover.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('athletics.css');document.head.appendChild(css);
let save=M.normaliseSave(),muted=false,audioCtx=null;
try{muted=localStorage.getItem('jd-sound-muted')==='true'}catch{}
try{save=M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY)||'null'))}catch{}
const persist=()=>{try{localStorage.setItem(M.SAVE_KEY,JSON.stringify(save))}catch{}};
function tone(f,d=.14,type='triangle',g=.22,delay=0){if(muted)return;try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),gn=audioCtx.createGain();o.type=type;o.frequency.value=f;gn.gain.setValueAtTime(g,t);gn.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(gn);gn.connect(audioCtx.destination);o.start(t);o.stop(t+d+.02)}catch{}}
const panel=document.createElement('section');panel.id='athletics';panel.className='screen hide';
panel.innerHTML=`<div class="at-wrap"><header><button class="at-btn" data-at="home">‹ JD GAMES</button><b>JD ATHLETICS</b><span>11 / TRACK & FIELD</span></header>
<div class="at-menu"><div class="at-record"></div><div class="at-menu-content"></div></div>
<div class="at-play" hidden><div class="at-hud"><button class="at-btn" data-at="menu">‹ EVENTS</button><span class="at-event-name"></span><span class="at-clock">0.00s</span><button class="at-btn at-mute" data-at="sound"></button></div>
<p class="at-status" role="status" aria-live="polite"></p>
<div class="at-stage"><canvas class="at-gl" width="1100" height="560" aria-hidden="true"></canvas><canvas class="at-2d" width="1100" height="560" tabindex="0" aria-label="Athletics stadium. Alternate left and right buttons or arrow keys to run. Space is the action button."></canvas>
<div class="at-overlay" hidden><div class="at-modal"></div></div></div>
<div class="at-hud"><span>SPEED <b class="at-speed">0.0</b> m/s</span><span class="at-angle-wrap" hidden>ANGLE <b class="at-angle">0°</b></span><span>DIST <b class="at-dist">0</b>m</span><span>REACTION <b class="at-reaction">—</b></span></div>
<div class="at-meter speed"><i class="at-speed-fill" style="width:0%"></i></div>
<div class="at-stamina-wrap" hidden><small>STAMINA — pace the 400m!</small><div class="at-meter stamina"><i class="at-stamina-fill" style="width:100%"></i></div></div>
<div class="at-controls"><button data-at="left" aria-label="Left leg">◀ L</button><button class="at-action" data-at="action">ACTION</button><button data-at="right" aria-label="Right leg">R ▶</button></div>
<p class="at-note">Alternate L / R (or ← → / Z X) — mashing one button barely moves you. ACTION = Space: jump hurdles, hold & release for long jump / javelin angle.</p></div></div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s),canvas=$('.at-2d'),ctx=canvas.getContext('2d'),glCanvas=$('.at-gl');
// 3D stadium (Three.js, bowling vendor) lazy-loads on first event; the 2D
// canvas stays as countdown overlay and full fallback if WebGL fails.
let renderer3d=null,renderer3dState='idle';
function ensure3d(){
 if(renderer3dState!=='idle')return;renderer3dState='loading';
 import(asset('athletics-renderer.mjs')).then(mod=>{
  try{renderer3d=new mod.AthleticsRenderer(glCanvas,()=>{
    renderer3d=null;renderer3dState='failed';panel.querySelector('.at-stage').classList.remove('gl-on');draw()});
   renderer3dState='ready';panel.querySelector('.at-stage').classList.add('gl-on');draw();
  }catch{renderer3d=null;renderer3dState='failed'}
 }).catch(()=>{renderer3dState='failed'});
}
const card=document.createElement('button');card.className='card play at-card-home';card.id='athletics-card';
card.innerHTML=`<div class="at-card-art"><img src="${athleticsCover}" alt="3D athletics stadium, sprinters clearing hurdles under floodlights" loading="lazy" decoding="async"></div><small>11 / 3D TRACK & FIELD</small><h2>JD ATHLETICS</h2><p>L/R MASH • 5 EVENTS • TOURNAMENT</p><strong>PLAY NOW →</strong>`;
const slot=document.getElementById('athletics-slot');if(slot)slot.replaceWith(card);else document.querySelector('.games')?.appendChild(card);
card.onclick=()=>{document.querySelectorAll('.screen').forEach(x=>x.classList.add('hide'));panel.classList.remove('hide');showMenu()};

let G=null,raf=null,timers=[],attemptSeq=0;
const later=(fn,ms)=>{const id=setTimeout(fn,ms);timers.push(id);return id};
function clearTimers(){timers.forEach(clearTimeout);timers=[];cancelAnimationFrame(raf);raf=null}
function soundLabels(){panel.querySelectorAll('.at-mute').forEach(b=>b.textContent=muted?'🔇 OFF':'🔊 ON')}
document.addEventListener('jd:sound-muted',e=>{muted=typeof e.detail==='boolean'?e.detail:!!e.detail?.muted;soundLabels()});
function status(t){$('.at-status').textContent=t}
function showMenu(){clearTimers();G=null;$('.at-play').hidden=true;$('.at-menu').hidden=false;renderMenu();window.scrollTo(0,0)}
function renderMenu(){
 $('.at-record').innerHTML=`<span><small>COINS</small><b>◉ ${save.coins.toLocaleString()}</b></span>
 <span><small>MEDALS</small><b>🥇${save.medals.gold} 🥈${save.medals.silver} 🥉${save.medals.bronze}</b></span>
 <span><small>TOURNAMENT TITLES</small><b>🏆 ${save.stats.titles}</b></span>
 <button class="at-btn at-mute" data-at="sound"></button>`;
 const a=M.attributes(save),fx=M.kitEffects(a),proj=M.kitProjection(a);
 const attrInfo={
  speed:`Top speed ${fx.topSpeed.toFixed(2)} m/s · stronger drive out of the blocks`,
  stamina:`Drain ×${fx.staminaDrain.toFixed(2)} · recovery ${fx.staminaRecovery.toFixed(1)}/s in the 400m`,
  power:`Release window ${fx.angleWindowWidth.toFixed(0)}° wide · jump ×${fx.jumpFactor.toFixed(2)} · javelin ×${fx.javelinFactor.toFixed(2)}`,
  focus:`Hurdle window ${fx.hurdleWindow.toFixed(1)}m · rhythm to ${fx.rhythmWindowMs}ms · start boost ${fx.firstTapBoost.toFixed(2)}`};
 $('.at-menu-content').innerHTML=`
 <h2>🏟️ Tournament — all 5 events, points per place</h2>
 <button class="at-btn primary" data-at="tournament" style="font-size:19px;padding:15px 22px">START TOURNAMENT →</button>
 <h2>Single events</h2><div class="at-grid">${M.EVENTS.map(e=>`
  <button class="at-card" data-event="${e.id}"><div class="at-icon">${e.icon}</div><h3>${e.name}</h3><p>${e.desc}</p>
  <p class="at-pb">PB ${M.formatResult(e.id,save.pb[e.id])}</p></button>`).join('')}</div>
 <h2>Your attributes <small class="at-note">(10 = club kit · 20 = gold kit)</small></h2>
 <div class="at-attrs">${Object.entries(a).map(([k,v])=>`<div class="at-attr"><small>${k.toUpperCase()}</small><br><b>${v}<span class="at-attr-max"> / ${M.ATTR_MAX}</span></b>
  <i role="img" aria-label="${k} ${v} of ${M.ATTR_MAX}"><em style="width:${v/M.ATTR_MAX*100}%"></em></i><p>${attrInfo[k]}</p></div>`).join('')}</div>
 <div class="at-projection"><b>With your current kit</b> <span class="at-note">(same taps/angle every time — kit is the only difference)</span>
  <div><span>100m <b>${proj.sprint100.toFixed(2)}s</b></span><span>Hurdles <b>${proj.hurdles.toFixed(2)}s</b></span><span>400m <b>${proj.run400.toFixed(2)}s</b></span><span>Long jump <b>${proj.longJump.toFixed(2)}m</b></span><span>Javelin <b>${proj.javelin.toFixed(1)}m</b></span></div></div>
 <h2>Kit shop — every tier changes the numbers below</h2><div class="at-grid">${M.KIT.map(k=>{const tier=save.kit[k.slot],next=k.tiers[tier+1],pv=M.kitPreview(save,k.slot);
  const pips=k.tiers.map((_,i)=>i<=tier?'●':'○').join(' ');
  return `<div class="at-card at-kit-card"><div class="at-icon">${k.icon}</div><h3>${k.name} <span class="at-pips" aria-label="tier ${tier+1} of ${k.tiers.length}">${pips}</span></h3>
  <p><b>${k.tiers[tier][0]}</b> · ${k.attr} ${a[k.attr]} / ${M.ATTR_MAX}</p>
  <i class="at-kit-bar" role="img" aria-label="${k.attr} ${a[k.attr]} of ${M.ATTR_MAX}${pv?`, next tier ${pv.attrTo}`:''}"><em style="width:${a[k.attr]/M.ATTR_MAX*100}%"></em>${pv?`<u style="left:${a[k.attr]/M.ATTR_MAX*100}%;width:${pv.attrDelta/M.ATTR_MAX*100}%"></u>`:''}</i>
  ${pv?`<p class="at-kit-next">Next: <b>${pv.name}</b> · ${k.attr} ${pv.attrFrom} → ${pv.attrTo} (+${pv.attrDelta})</p>
  ${pv.lines.map(l=>`<p class="at-kit-line">▸ ${l}</p>`).join('')}
  <button class="at-btn ${save.coins>=pv.cost?'primary':''}" data-kit="${k.slot}" ${save.coins>=pv.cost?'':'disabled'}>Buy ${pv.name} · ◉${pv.cost}</button>`
  :'<p class="at-pb">MAXED ✓ — gold kit, full effect</p>'}</div>`}).join('')}</div>
 <p class="at-note">Coins come from placings. Projections use identical 110ms alternating taps (100m/hurdles/400m) and a 43° release, so you can see exactly what each tier buys. Progress saves in this browser.</p>`;
 panel.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>startEvent(b.dataset.event,null));
 panel.querySelectorAll('[data-kit]').forEach(b=>b.onclick=()=>{const r=M.buyKit(save,b.dataset.kit,save.kit[b.dataset.kit]+1);if(r.ok){save=r.save;persist();tone(880,.15);tone(1174,.2,'sine',.2,.09)}renderMenu()});
 const t=panel.querySelector('[data-at="tournament"]');if(t)t.onclick=()=>startEvent(M.EVENTS[0].id,{index:0,points:{YOU:0},coins:0});
 soundLabels();
}
function startEvent(eventId,tournament){
 clearTimers();ensure3d();
 const ev=M.eventById(eventId),attrs=M.attributes(save);
 const rng=M.mulberry((Math.random()*1e9)|0);
 const seq=M.startSequence();
 const field=M.isFieldEvent(ev);
 G={attempt:++attemptSeq,ev,tournament,runner:M.createRunner(attrs),attrs,phase:field?'running':'marks',falseStarts:0,settled:false,
   rivalResults:M.RIVALS.map(r=>({rival:r,value:M.rivalResult(ev.id,r,rng)})),
   hurdleIdx:0,airborneUntil:-1,fallen:new Set(),angle:0,angleStart:0,flight:null,result:null,goAt:0,
   reaction:null,phaseAt:performance.now(),seq,photoAt:0};
 $('.at-menu').hidden=true;$('.at-play').hidden=false;$('.at-overlay').hidden=true;
 $('.at-event-name').textContent=(tournament?`TOURNAMENT ${tournament.index+1}/5 · `:'')+ev.icon+' '+ev.name;
 $('.at-stamina-wrap').hidden=!ev.stamina;$('.at-angle-wrap').hidden=true;
 $('.at-reaction').textContent=field?'— (field)':'—';$('.at-clock').textContent='0.00s';
 if(field){ // self-started run-up: no countdown, gun, reaction or false start
  G.goAt=performance.now();G.lastFrame=0;
  status('Run when ready — alternate L / R, hold ACTION near the '+(ev.type==='jump'?'board':'line')+'!');
  loop();return;
 }
 status('On your marks…');tone(392,.28,'triangle',.28);loop();
 const attempt=G.attempt;
 later(()=>{if(!G||G.attempt!==attempt||G.phase!=='marks')return;G.phase='set';G.phaseAt=performance.now();status('Set…');tone(587,.28,'triangle',.28);
  later(()=>{if(!G||G.attempt!==attempt||G.phase!=='set')return;G.phase='running';G.phaseAt=performance.now();G.goAt=performance.now();G.lastFrame=0;
   status('GO! Alternate L / R!');tone(1046,.45,'square',.3);tone(1568,.3,'sine',.16,.02)},seq.setHoldMs);
 },seq.marksMs);
}
function falseStart(reason=''){
 if(!G||G.phase==='resetting'||G.phase==='done'||G.settled)return;
 G.falseStarts++;G.phase='resetting';tone(196,.4,'sawtooth',.25);
 if(G.falseStarts>=2){finishEvent(null,'Disqualified — two false starts.');return}
 status('FALSE START! '+(reason?reason+' ':'')+'One more and you are out.');draw();clearTimers();
 const ev=G.ev,t=G.tournament,fs=G.falseStarts,attempt=G.attempt;
 later(()=>{if(!G||G.attempt!==attempt||G.phase!=='resetting')return;startEvent(ev.id,t);if(G)G.falseStarts=fs},1100);
}
function press(side){
 if(!G)return;
 const btn=panel.querySelector(`[data-at="${side==='L'?'left':'right'}"]`);
 btn?.classList.add('hit');setTimeout(()=>btn?.classList.remove('hit'),90);
 if(G.phase==='resetting'||G.phase==='done')return; // inputs ignored while resetting — second false start only on new attempt
 if(G.phase==='marks'||G.phase==='set'){falseStart('Moved before the gun.');return}
 if(G.phase!=='running')return;
 const now=(performance.now()-G.goAt)/1000;
 if(G.reaction==null&&M.needsStartSequence(G.ev)){
  if(M.isFalseStart('running',now)){falseStart('Reaction '+now.toFixed(3)+'s — under 0.100s.');return}
  G.reaction=now;$('.at-reaction').textContent=M.formatReaction(now);
  status('Reaction '+M.formatReaction(now)+' — alternate L / R!');
 }
 const r=M.tap(G.runner,side,now);
 if(r.same&&G.runner.taps%6===0)status('Alternate L / R! Same button = no speed.');
}
function actionDown(){
 if(!G||G.phase!=='running')return;
 const ev=G.ev,r=G.runner;
 if(ev.hurdles){
  const h=ev.hurdles[G.hurdleIdx];
  if(h!=null&&M.hurdleClear(r.pos,h,G.attrs)){G.airborneUntil=h+1.6;tone(660,.12);status('Clean hurdle!')}
  else if(h!=null&&r.pos<h){G.airborneUntil=r.pos+2.2;status('Too early…')}
  return;
 }
 if(ev.type==='jump'||ev.type==='throw'){
  const board=ev.type==='jump'?38:35;
  if(r.pos>board-14&&r.pos<=board){G.phase='angle';G.angle=0;G.angleStart=performance.now();$('.at-angle-wrap').hidden=false;status('Hold… release at the perfect angle!')}
 }
}
function actionUp(){
 if(!G||G.phase!=='angle')return;
 const ev=G.ev,r=G.runner,board=ev.type==='jump'?38:35;
 if(r.pos>board){finishEvent(null,'FOUL — over the '+(ev.type==='jump'?'board':'line')+'!');return}
 const dist=ev.type==='jump'?M.jumpDistance(r.speed,G.angle,G.attrs):M.javelinDistance(r.speed,G.angle,G.attrs);
 G.phase='flight';G.flight={t:0,dist,from:r.pos,angle:G.angle};tone(520,.25,'sine',.25);
 status(`${G.angle.toFixed(0)}° release…`);
}
function loop(){
 if(!G)return;
 const now=performance.now();let last=G.lastFrame||now;G.lastFrame=now;
 const dt=Math.min(.05,(now-last)/1000),ev=G.ev,r=G.runner;
 if(G.phase==='marks'||G.phase==='set'||G.phase==='resetting'){draw();raf=requestAnimationFrame(loop);return}
 if(G.phase==='photo'){draw();raf=requestAnimationFrame(loop);return}
 if(G.phase==='running'||G.phase==='angle'){
  M.stepRunner(r,dt,ev.type==='race'?ev:{...ev,distance:1e9});
  if(G.phase==='angle'){G.angle=Math.min(68,(now-G.angleStart)/1000*M.kitEffects(G.attrs).angleSweep);$('.at-angle').textContent=G.angle.toFixed(0)+'°';
   if(r.pos>(ev.type==='jump'?38:35)+2.5){finishEvent(null,'FOUL — ran through!');return}}
  if(ev.hurdles&&G.hurdleIdx<ev.hurdles.length&&r.pos>=ev.hurdles[G.hurdleIdx]){
   const h=ev.hurdles[G.hurdleIdx];
   const hfx=M.kitEffects(G.attrs);if(G.airborneUntil>=h){r.speed*=hfx.hurdleCleanFactor}else{G.fallen.add(h);r.speed*=hfx.hurdleClipFactor;tone(140,.3,'sawtooth',.25);status('Clipped the hurdle!')}
   G.hurdleIdx++;
  }
  if(ev.type==='race'&&r.finished){finishEvent(r.time);return}
  if((ev.type==='jump'||ev.type==='throw')&&G.phase==='running'&&r.pos>ev.distance){finishEvent(null,'FOUL — no jump/throw!');return}
 }
 if(G.phase==='flight'){G.flight.t+=dt*1.4;if(G.flight.t>=1){finishEvent(G.flight.dist);return}}
 $('.at-clock').textContent=((now-G.goAt)/1000).toFixed(2)+'s';
 $('.at-speed').textContent=r.speed.toFixed(1);$('.at-dist').textContent=r.pos.toFixed(0);
 $('.at-speed-fill').style.width=Math.min(100,r.speed/11*100)+'%';
 if(ev.stamina)$('.at-stamina-fill').style.width=r.stamina+'%';
 draw();raf=requestAnimationFrame(loop);
}
function finishEvent(value,note=''){
 if(!G||G.settled)return;
 // Photo finish: freeze the race at the line for a beat before results.
 if(G.ev.type==='race'&&value!=null&&G.phase!=='photo'){
  G.phase='photo';G.photoAt=performance.now();G.photoValue=value;
  status('📸 PHOTO FINISH!');tone(1318,.18,'square',.2);tone(1760,.25,'sine',.18,.09);
  const g=G;later(()=>{if(G===g)finishEvent(value,note)},1250);loop();return;
 }
 G.settled=true;G.phase='done';clearTimers();draw();
 const ev=G.ev;
 const placed=(()=>{const rows=G.rivalResults.map(x=>({name:x.rival.name,color:x.rival.color,value:x.value,you:false}));
  rows.sort((a,b)=>ev.lower?a.value-b.value:b.value-a.value);
  if(value==null){rows.push({name:'YOU',color:'#ff5317',value:null,you:true,dq:true});return{rows,place:rows.length,points:0,coins:0,dq:true}}
  rows.push({name:'YOU',color:'#ff5317',value,you:true});rows.sort((a,b)=>ev.lower?a.value-b.value:b.value-a.value);
  const place=rows.findIndex(x=>x.you)+1;return{rows,place,points:9-place,coins:[120,90,70,50,40,30,20,10][place-1],dq:false}})();
 const pb=M.isPB(ev.id,value,save.pb[ev.id]);
 save.coins+=placed.coins;save.stats.events++;if(placed.place===1)save.stats.wins++;
 if(pb)save.pb[ev.id]=value;
 if(placed.place<=3)save.medals[['gold','silver','bronze'][placed.place-1]]++;
 let tourneyHtml='',nextBtn='';
 if(G.tournament){
  const t=G.tournament;t.coins+=placed.coins;t.valid=(t.valid||0)+(value!=null?1:0);
  placed.rows.forEach((row,i)=>{const pts=row.dq?0:9-(i+1);t.points[row.name]=(t.points[row.name]||0)+pts})
  if(t.index<4)nextBtn=`<button class="at-btn primary" data-at="next">NEXT EVENT: ${M.EVENTS[t.index+1].name} →</button>`;
  else{
   const standings=Object.entries(t.points).sort((a,b)=>b[1]-a[1]);
   const place=standings.findIndex(([n])=>n==='YOU')+1;
   const bonus=M.tournamentBonus(place,t.valid||0,5);save.coins+=bonus;save.stats.tournaments++;
   if(place===1&&bonus>0)save.stats.titles++;
   tourneyHtml=`<h3>🏟️ Tournament standings — you finished ${place}${['st','nd','rd'][place-1]||'th'} (${bonus?'+◉'+bonus+' bonus':'no bonus — valid completion in all 5 events required'})</h3>
   <table>${standings.map(([n,p],i)=>`<tr class="${n==='YOU'?'you':''}"><td>${i+1}</td><td>${n}</td><td>${p} pts</td></tr>`).join('')}</table>`;
  }
 }
 persist();
 if(placed.place===1)[523,659,784,1046].forEach((f,i)=>tone(f,.3,'triangle',.25,i*.11));
 $('.at-modal').innerHTML=`<h2>${ev.icon} ${ev.name} — ${placed.dq?'DQ / FOUL':placed.place+(['st','nd','rd'][placed.place-1]||'th')+' place'}</h2>
 ${note?`<p>${note}</p>`:''}<p>Your result: <b>${M.formatResult(ev.id,value)}</b>${pb?' · 🎉 NEW PB!':''} · +◉${placed.coins} coins</p>
 <p>Reaction: <b>${M.formatReaction(G.reaction)}</b>${ev.type==='race'&&value!=null?' · Nearest rival margin: <b>'+M.finishMargin(value,G.rivalResults.map(x=>x.value)).toFixed(3)+'s</b>':''}</p>
 <table>${placed.rows.map((row,i)=>`<tr class="${row.you?'you':''}"><td>${i+1}</td><td>${row.name}</td><td>${row.dq?'DQ':M.formatResult(ev.id,row.value)}</td></tr>`).join('')}</table>
 ${tourneyHtml}<p>${nextBtn} <button class="at-btn" data-at="again">RETRY EVENT</button> <button class="at-btn" data-at="menu">EVENTS</button></p>`;
 $('.at-overlay').hidden=false;
 $('.at-modal').querySelector('[data-at="again"]').onclick=()=>startEvent(ev.id,null);
 $('.at-modal').querySelector('[data-at="menu"]').onclick=showMenu;
 const nb=$('.at-modal').querySelector('[data-at="next"]');
 if(nb)nb.onclick=()=>{const t=G.tournament;t.index++;startEvent(M.EVENTS[t.index].id,t)};
 status(note||(placed.dq?'DQ — no coins or points.':`Finished ${placed.place}${['st','nd','rd'][placed.place-1]||'th'} — ${M.formatResult(ev.id,value)}`));
}
// --- Stadium drawing -------------------------------------------------------
const CROWD=(()=>{const rng=M.mulberry(42),a=[];
 for(let i=0;i<1100;i++)a.push({x:rng(),y:rng(),c:`hsl(${rng()*360} 72% ${42+rng()*34}%)`,s:2.4+rng()*2.2,ph:rng()*6.28});
 return a})();
const SPECK=(()=>{const rng=M.mulberry(7),a=[];
 for(let i=0;i<500;i++)a.push({x:rng(),y:rng(),a:.05+rng()*.13});return a})();
const SKIN=['#f2c49b','#c68863','#8d5524','#ffdbac','#a0663a','#6b4423','#e8b08a','#f2c49b'];
const HAIR=['#1f2937','#111827','#3b2314','#6b4423','#0f172a','#92400e','#374151','#78350f'];
function shade(hex,f){const n=parseInt(hex.slice(1),16),r=Math.min(255,((n>>16)&255)*f),g=Math.min(255,((n>>8)&255)*f),b=Math.min(255,(n&255)*f);
 return `rgb(${r|0},${g|0},${b|0})`}
function limb(x1,y1,x2,y2,x3,y3,color,w){
 ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineTo(x3,y3);ctx.stroke()}
function drawRunner(x,y,scale,kit,phase,opts={}){
 const pose=opts.pose||'run',skin=opts.skin||SKIN[0],hair=opts.hair||HAIR[0];
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 // ground shadow
 ctx.fillStyle='rgba(0,0,0,.34)';ctx.beginPath();ctx.ellipse(2,3,24,5,0,0,7);ctx.fill();
 if(pose==='marks'||pose==='set'){
  const hipY=pose==='set'?-34:-27,hipX=-10;
  limb(hipX,hipY,-20,-12,-24,0,skin,6);            // back leg to block
  limb(hipX,hipY,-2,-10,2,0,skin,6);               // front leg
  limb(8,-30,10,-15,11,0,skin,5);                  // arms to ground
  limb(4,-29,3,-14,2,0,skin,5);
  const vg=ctx.createLinearGradient(hipX,hipY,10,-28);vg.addColorStop(0,shade(kit,.65));vg.addColorStop(1,kit);
  ctx.strokeStyle=vg;ctx.lineWidth=11;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(hipX,hipY);ctx.lineTo(8,-29);ctx.stroke(); // torso
  ctx.fillStyle=shade(kit,.55);ctx.beginPath();ctx.arc(hipX,hipY,8,0,7);ctx.fill(); // shorts
  ctx.fillStyle=skin;ctx.beginPath();ctx.arc(16,-33,7.5,0,7);ctx.fill();
  ctx.fillStyle=hair;ctx.beginPath();ctx.arc(15,-36,7.5,Math.PI*.95,Math.PI*1.95);ctx.fill();
  ctx.fillStyle=opts.shoe||'#f8fafc';ctx.fillRect(-28,-3,10,4);ctx.fillRect(-2,-3,10,4);
  ctx.restore();return;
 }
 const air=pose==='air',sw=Math.sin(phase),sw2=Math.cos(phase),lean=air?4:7;
 const hipX=0,hipY=-27,shX=lean,shY=-45;
 // far limbs (darker)
 limb(hipX,hipY,hipX-sw*13,-14,hipX-sw*20,air?-8:-1,shade(skin.startsWith('#')?skin:'#c68863',.78),6);
 limb(shX,shY,shX+sw*10,-34,shX+sw*16,-25,shade(skin.startsWith('#')?skin:'#c68863',.78),5);
 // torso vest with gradient + stripe
 const vg=ctx.createLinearGradient(hipX,hipY,shX,shY);vg.addColorStop(0,shade(kit,.6));vg.addColorStop(.55,kit);vg.addColorStop(1,shade(kit,1.25));
 ctx.strokeStyle=vg;ctx.lineWidth=12;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(hipX,hipY);ctx.lineTo(shX,shY);ctx.stroke();
 ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=3;
 ctx.beginPath();ctx.moveTo(hipX+1,hipY-4);ctx.lineTo(shX+1,shY+5);ctx.stroke();
 // shorts
 ctx.fillStyle=shade(kit,.5);ctx.beginPath();ctx.ellipse(hipX,hipY+1,9,7,-.4,0,7);ctx.fill();
 // near limbs
 limb(hipX,hipY,hipX+sw*14,-15+Math.max(0,sw2)*4,hipX+sw*22,air?-16:-1,skin,6.5);
 limb(shX,shY,shX-sw*11,-34,shX-sw*17,-24,skin,5.5);
 // shoes
 ctx.fillStyle=opts.shoe||'#f8fafc';
 ctx.fillRect(hipX+sw*22-3,(air?-19:-4),11,4.5);
 ctx.fillRect(hipX-sw*20-3,(air?-11:-4),11,4.5);
 // head + hair + headband
 ctx.fillStyle=skin;ctx.beginPath();ctx.arc(shX+5,shY-8,7.5,0,7);ctx.fill();
 ctx.fillStyle=hair;ctx.beginPath();ctx.arc(shX+4,shY-11,7.5,Math.PI*.9,Math.PI*2.02);ctx.fill();
 ctx.fillStyle=opts.headband||kit;ctx.fillRect(shX-2,shY-13,14,3.4); // headband tier colour
 if(opts.glove){ctx.fillStyle=opts.glove;ctx.beginPath();ctx.arc(shX-sw*17,-24,4,0,7);ctx.fill();ctx.beginPath();ctx.arc(shX+sw*16,-25,3.4,0,7);ctx.fill()} // grip gloves
 // race bib
 if(opts.bib){ctx.fillStyle='#fff';ctx.fillRect(shX-6,shY+7,13,10);
  ctx.fillStyle='#111827';ctx.font='900 9px Arial';ctx.textAlign='center';ctx.fillText(opts.bib,shX+.5,shY+15);ctx.textAlign='left'}
 ctx.restore();
}
function draw3dOverlay(ev,now){
 const W=canvas.width,H=canvas.height;
 ctx.clearRect(0,0,W,H);
 const big=(text,color,sub='')=>{
  ctx.fillStyle='rgba(2,8,18,.42)';ctx.fillRect(0,H*.3,W,H*.24);
  ctx.textAlign='center';ctx.font='1000 74px Arial';
  ctx.lineWidth=10;ctx.strokeStyle='rgba(0,0,0,.75)';ctx.strokeText(text,W/2,H*.3+82);
  ctx.fillStyle=color;ctx.fillText(text,W/2,H*.3+82);
  if(sub){ctx.font='800 22px Arial';ctx.fillStyle='#fff';ctx.fillText(sub,W/2,H*.3+116)}
  ctx.textAlign='left'};
 if(G?.phase==='marks')big('ON YOUR MARKS','#fff','Wait for the gun…');
 else if(G?.phase==='set')big('SET…','#ffd166','Hold… hold…');
 else if(G?.phase==='resetting')big('FALSE START!','#ef4444','Back to the blocks');
 else if(G?.phase==='running'&&M.needsStartSequence(ev)&&now-G.goAt<650)big('GO!','#4ade80',G.reaction!=null?'Reaction '+M.formatReaction(G.reaction):'');
 else if(G?.phase==='photo'){
  if(now-G.photoAt<160){ctx.fillStyle='rgba(255,255,240,.75)';ctx.fillRect(0,0,W,H)}
  big('📸 PHOTO FINISH','#ffd166',M.formatResult(ev.id,G.photoValue)+' · Reaction '+M.formatReaction(G.reaction));
 }
 if(G?.phase==='angle'){
  const win=M.angleWindow(G.attrs);
  ctx.textAlign='center';ctx.font='900 30px Arial';
  ctx.lineWidth=7;ctx.strokeStyle='rgba(0,0,0,.8)';
  const txt='RELEASE '+win.lo.toFixed(0)+'–'+win.hi.toFixed(0)+'° · now '+G.angle.toFixed(0)+'°';
  ctx.strokeText(txt,W/2,64);ctx.fillStyle='#4ade80';ctx.fillText(txt,W/2,64);ctx.textAlign='left';
 }
}
function draw(){
 const W=canvas.width,H=canvas.height,ev=G?.ev||M.EVENTS[0],r=G?.runner,now=performance.now();
 if(renderer3d&&G&&r){
  const t=G.goAt?(now-G.goAt)/1000:0;
  const rivals=G.rivalResults.map(x=>{
   let pos=0;
   if(ev.type==='race'){
    if(G.phase==='photo')pos=M.rivalPositionAt(ev.id,x.value,G.photoValue,x.rival);
    else if(G.goAt)pos=M.rivalPositionAt(ev.id,x.value,t,x.rival);
   }
   const air=!!(ev.hurdles&&M.rivalAirborne(pos,ev.hurdles));
   const h=air?ev.hurdles.find(hh=>pos<=hh+1.7):null;
   return{pos,color:x.rival.color,air,airT:h==null?0:(pos-(h-2.4))/4.1,speed:8};
  });
  const kit=['#ff5317','#f97316','#dc2626','#f59e0b'][save.kit.vest];
  const shoe=['#f8fafc','#38bdf8','#a78bfa','#ffd700'][save.kit.spikes];
  const glove=save.kit.gloves?['','#38bdf8','#a78bfa','#ffd700'][save.kit.gloves]:null;
  const headband=['#f8fafc','#38bdf8','#a78bfa','#ffd700'][save.kit.headband];
  try{
   renderer3d.frame({ev,phase:G.phase,
    player:{pos:r.pos,speed:r.speed,airborne:G.airborneUntil>r.pos,kit,shoe,glove,headband},
    rivals,fallen:G.fallen,flight:G.flight,angle:G.angle,
    clockText:['marks','set','resetting'].includes(G.phase)
     ?(G.phase==='marks'?'ON YOUR MARKS':G.phase==='set'?'SET…':'FALSE START')
     :(G.goAt?((now-G.goAt)/1000).toFixed(2)+'s':'0.00s'),
    scoreSub:ev.icon+' '+ev.name.toUpperCase()+(G.tournament?' · TOURNAMENT '+(G.tournament.index+1)+'/5':'')});
   draw3dOverlay(ev,now);return;
  }catch{renderer3d=null;renderer3dState='failed';
   panel.querySelector('.at-stage').classList.remove('gl-on')}
 }
 const startPhase=G&&(G.phase==='marks'||G.phase==='set'||G.phase==='resetting');
 const cam=r?(startPhase?-7:Math.max(-7,r.pos-14)):0,pxPerM=ev.id==='400m'?15:22;
 const X=m=>(m-cam)*pxPerM+40;
 // dusk sky
 const sky=ctx.createLinearGradient(0,0,0,H*.5);sky.addColorStop(0,'#071733');sky.addColorStop(.6,'#173d75');sky.addColorStop(1,'#7c4a2d');
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,H*.5);
 ctx.fillStyle='rgba(255,255,255,.75)';
 for(let i=0;i<46;i++){const sx=(i*173)%W,sy=(i*37)%70+6;ctx.fillRect(sx,sy,1.8,1.8)}
 // stadium roof + truss
 ctx.fillStyle='#0a1626';ctx.beginPath();ctx.moveTo(0,64);ctx.quadraticCurveTo(W/2,8,W,64);ctx.lineTo(W,84);ctx.quadraticCurveTo(W/2,34,0,84);ctx.closePath();ctx.fill();
 ctx.strokeStyle='rgba(148,197,255,.5)';ctx.lineWidth=2;
 for(let i=0;i<=12;i++){const x=i*W/12;ctx.beginPath();ctx.moveTo(x,80-Math.sin(i/12*Math.PI)*26);ctx.lineTo(x+34,96-Math.sin(i/12*Math.PI)*18);ctx.stroke()}
 // tiered stands + animated crowd
 for(let tier=0;tier<3;tier++){
  const y0=H*.15+tier*H*.115;
  const g=ctx.createLinearGradient(0,y0,0,y0+H*.115);g.addColorStop(0,'#22344d');g.addColorStop(1,'#131f31');
  ctx.fillStyle=g;ctx.fillRect(0,y0,W,H*.115);
  ctx.fillStyle='rgba(255,209,102,.28)';ctx.fillRect(0,y0,W,2);
 }
 for(const c of CROWD){
  const bob=Math.sin(now/280+c.ph)*(G?.phase==='running'||G?.phase==='photo'?1.7:.7);
  ctx.fillStyle=c.c;ctx.beginPath();ctx.arc(c.x*W,H*.165+c.y*H*.315+bob,c.s,0,7);ctx.fill();
 }
 // banners + flags
 ctx.fillStyle='#0b1c33';ctx.fillRect(0,H*.485,W,24);
 ctx.font='900 19px Arial';ctx.fillStyle='#ffd166';ctx.fillText('🏟️ JD ATHLETICS',22,H*.485+18);
 ctx.fillStyle='#fff';ctx.fillText(ev.icon+' '+ev.name.toUpperCase(),300,H*.485+18);
 ctx.fillStyle='#7dd3fc';ctx.fillText(G?.tournament?`TOURNAMENT ${G.tournament.index+1}/5`:'TRACK & FIELD',760,H*.485+18);
 for(let i=0;i<7;i++){const fx=90+i*155,fy=58-Math.sin(i/6*Math.PI)*22,wave=Math.sin(now/220+i)*4;
  ctx.strokeStyle='#cbd5e1';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(fx,fy);ctx.lineTo(fx,fy-26);ctx.stroke();
  ctx.fillStyle=`hsl(${i*52} 85% 58%)`;ctx.beginPath();ctx.moveTo(fx,fy-26);ctx.lineTo(fx+28,fy-21+wave);ctx.lineTo(fx,fy-14);ctx.closePath();ctx.fill()}
 // floodlight pylons + beams
 for(const fx of [54,W-54]){
  ctx.strokeStyle='#94a3b8';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(fx,H*.5);ctx.lineTo(fx,66);ctx.stroke();
  const beam=ctx.createLinearGradient(fx,60,fx+(fx<W/2?330:-330),H*.72);
  beam.addColorStop(0,'rgba(255,244,190,.34)');beam.addColorStop(1,'rgba(255,244,190,0)');
  ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(fx,58);ctx.lineTo(fx+(fx<W/2?380:-380),H*.78);ctx.lineTo(fx+(fx<W/2?120:-120),H*.82);ctx.closePath();ctx.fill();
  ctx.fillStyle='#111827';ctx.fillRect(fx-24,38,48,30);
  ctx.fillStyle='#fff7cc';for(let i=0;i<6;i++){ctx.beginPath();ctx.arc(fx-15+(i%3)*15,47+Math.floor(i/3)*12,5,0,7);ctx.fill()}
  const gl=ctx.createRadialGradient(fx,53,4,fx,53,95);gl.addColorStop(0,'rgba(255,240,180,.6)');gl.addColorStop(1,'rgba(255,240,180,0)');
  ctx.fillStyle=gl;ctx.fillRect(fx-95,0,190,170);
 }
 // scoreboard
 ctx.fillStyle='rgba(3,10,20,.88)';ctx.fillRect(W/2-118,86,236,44);
 ctx.strokeStyle='#ffd166';ctx.lineWidth=2;ctx.strokeRect(W/2-118,86,236,44);
 ctx.fillStyle='#ffd166';ctx.font='900 21px Arial';ctx.textAlign='center';
 const clock=G&&G.goAt?((now-G.goAt)/1000).toFixed(2)+'s':'0.00s';
 ctx.fillText(startPhase?(G.phase==='marks'?'ON YOUR MARKS':G.phase==='set'?'SET…':'FALSE START'):clock,W/2,115);ctx.textAlign='left';
 // track with texture
 const trackY=H*.52,tg=ctx.createLinearGradient(0,trackY,0,H);
 tg.addColorStop(0,'#c24a30');tg.addColorStop(.5,'#a83a26');tg.addColorStop(1,'#7e2818');
 ctx.fillStyle=tg;ctx.fillRect(0,trackY,W,H-trackY);
 for(const sp of SPECK){ctx.fillStyle=`rgba(255,220,190,${sp.a})`;ctx.fillRect(sp.x*W,trackY+sp.y*(H-trackY),2.4,1.6)}
 const laneH=(H-trackY)/8;
 for(let i=0;i<=8;i++){ctx.fillStyle=i===0||i===8?'#fff':'rgba(255,255,255,.88)';ctx.fillRect(0,trackY+i*laneH,W,i===0||i===8?4:2.4)}
 ctx.strokeStyle='rgba(255,255,255,.34)';ctx.lineWidth=1.6;
 for(let m=Math.floor(cam/10)*10;m<cam+72;m+=10){ctx.beginPath();ctx.moveTo(X(m),trackY);ctx.lineTo(X(m),H);ctx.stroke();
  if(m>=0){ctx.fillStyle='rgba(255,255,255,.92)';ctx.font='800 12px Arial';ctx.fillText(m+'m',X(m)+3,trackY+15)}}
 const laneY=i=>trackY+laneH*(i+1)-7;
 // lane numbers + start blocks
 ctx.font='900 17px Arial';
 for(let i=0;i<8;i++){ctx.fillStyle='rgba(255,255,255,.85)';ctx.fillText(String(i+1),X(0)-34,laneY(i)+2);
  ctx.fillStyle='#334155';ctx.fillRect(X(0)-24,laneY(i)-3,15,5);ctx.fillRect(X(0)-13,laneY(i)-8,12,5)}
 ctx.fillStyle='#fff';ctx.fillRect(X(0),trackY,5,H-trackY);
 // finish / board / pit / field
 if(ev.type==='race'){
  for(let i=0;i<16;i++)for(let j=0;j<2;j++){ctx.fillStyle=(i+j)%2?'#111827':'#fff';
   ctx.fillRect(X(ev.distance)+j*7,trackY+i*(H-trackY)/16,7,(H-trackY)/16)}
  ctx.fillStyle='#ffd166';ctx.font='900 18px Arial';ctx.fillText('FINISH',X(ev.distance)-28,trackY-10);
  // photo-finish camera post
  ctx.fillStyle='#111827';ctx.fillRect(X(ev.distance)+22,trackY-34,8,34);
  ctx.fillRect(X(ev.distance)+14,trackY-48,24,16);
  ctx.fillStyle=G?.phase==='photo'?'#fff7cc':'#38bdf8';ctx.beginPath();ctx.arc(X(ev.distance)+26,trackY-40,5,0,7);ctx.fill();
 }
 if(ev.type==='jump'){
  // Blue runway, chevron warning zone, bright board + red foul strip.
  ctx.fillStyle='#1d4ed8';ctx.fillRect(X(0),laneY(3)-laneH+7,X(38)-X(0),laneH);
  ctx.fillStyle='#f59e0b';ctx.fillRect(X(34),laneY(3)-laneH+7,X(37.83)-X(34),laneH);
  ctx.fillStyle='#111827';for(let d=34;d<37.8;d+=.8){ctx.beginPath();
   ctx.moveTo(X(d),laneY(3)+7);ctx.lineTo(X(d+.4),laneY(3)-laneH+7);
   ctx.lineTo(X(d+.8),laneY(3)-laneH+7);ctx.lineTo(X(d+.4),laneY(3)+7);ctx.fill()}
  ctx.fillStyle='#fff';ctx.fillRect(X(38)-3,trackY,14,H-trackY);
  ctx.fillStyle='#ef4444';ctx.fillRect(X(38)+11,trackY,7,H-trackY);
  ctx.fillStyle='#ffd166';ctx.font='900 17px Arial';
  ctx.fillText('⚠ BOARD',X(34),trackY-26);
  ctx.fillStyle='#4ade80';ctx.fillText('TAKE-OFF BOARD',X(38)-52,trackY-8);
  ctx.fillStyle='#fca5a5';ctx.fillText('FOUL →',X(38)+24,trackY-26);
  const sg=ctx.createLinearGradient(X(39),0,X(48),0);sg.addColorStop(0,'#f3dfae');sg.addColorStop(1,'#d9b96f');
  ctx.fillStyle=sg;ctx.fillRect(X(39),laneY(3)-18,9*pxPerM,56);
  ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.strokeRect(X(39),laneY(3)-18,9*pxPerM,56);
  ctx.strokeStyle='rgba(124,90,30,.55)';ctx.lineWidth=1.6;
  for(let i=1;i<9;i++){ctx.beginPath();ctx.moveTo(X(39+i),laneY(3)-18);ctx.lineTo(X(39+i),laneY(3)+38);
   ctx.stroke();ctx.fillStyle='#7c5a1e';ctx.font='800 12px Arial';ctx.fillText(i+'m',X(39+i)+2,laneY(3)+52)}
  ctx.fillStyle='#7c5a1e';ctx.font='800 14px Arial';ctx.fillText('SAND PIT',X(40),laneY(3)-24)}
 if(ev.type==='throw'){
  for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#2f8f3a':'#277a31';ctx.fillRect(X(35.4)+i*90,trackY,90,H-trackY)}
  ctx.fillStyle='#1d4ed8';ctx.fillRect(X(0),laneY(3)-laneH+7,X(35)-X(0),laneH);
  ctx.fillStyle='#f59e0b';ctx.fillRect(X(31),laneY(3)-laneH+7,X(34.8)-X(31),laneH);
  ctx.fillStyle='#111827';for(let d=31;d<34.8;d+=.8){ctx.beginPath();
   ctx.moveTo(X(d),laneY(3)+7);ctx.lineTo(X(d+.4),laneY(3)-laneH+7);
   ctx.lineTo(X(d+.8),laneY(3)-laneH+7);ctx.lineTo(X(d+.4),laneY(3)+7);ctx.fill()}
  ctx.fillStyle='#fff';ctx.fillRect(X(35)-4,trackY,13,H-trackY);
  ctx.fillStyle='#ef4444';ctx.fillRect(X(35)+9,trackY,8,H-trackY);
  ctx.fillStyle='#ffd166';ctx.font='900 17px Arial';ctx.fillText('⚠ LINE',X(31),trackY-26);
  ctx.fillStyle='#fca5a5';ctx.fillText('FOUL LINE — DO NOT CROSS',X(35)-70,trackY-8);
  ctx.fillStyle='#fff';ctx.font='800 12px Arial';
  for(let d=50;d<=120;d+=10){ctx.fillRect(X(d),trackY,3,H-trackY);ctx.fillText((d-35)+'m',X(d)+4,trackY+15)}}
 // Hurdles in EVERY lane — rivals race over their own hurdles too.
 if(ev.hurdles)for(const h of ev.hurdles)for(let lane=0;lane<8;lane++){
  const fallen=lane===3&&G?.fallen.has(h),hy=laneY(lane);
  ctx.save();if(fallen){ctx.translate(X(h),hy);ctx.rotate(1.25);ctx.translate(-X(h),-hy)}
  ctx.fillStyle='#f8fafc';ctx.fillRect(X(h)-3,hy-34,7,34);
  ctx.fillStyle='#111827';for(let i=0;i<3;i++)ctx.fillRect(X(h)-3,hy-34+i*12,7,6);
  ctx.fillStyle='#334155';ctx.fillRect(X(h)-8,hy-3,18,4);ctx.restore()}
 // rivals
 const t=G&&G.goAt?(now-G.goAt)/1000:0;
 const pose=startPhase?(G.phase==='resetting'?'run':G.phase):'run';
 if(G)G.rivalResults.forEach((x,i)=>{
  let pos=0;
  if(ev.type==='race'){
   // Reaction + acceleration curve, same start physics as the player —
   // rivals no longer jet off at full pace from the gun.
   if(G.phase==='photo')pos=M.rivalPositionAt(ev.id,x.value,G.photoValue,x.rival);
   else if(G.goAt)pos=M.rivalPositionAt(ev.id,x.value,t,x.rival);
  }else pos=startPhase?0:Math.min(30,t*7+i);
  if(ev.type!=='race')return; // field events: player only in frame, rivals wait off-camera
  const air=ev.hurdles&&M.rivalAirborne(pos,ev.hurdles);
  const lift=air?Math.sin(Math.min(1,Math.max(0,(pos-(ev.hurdles.find(h=>pos<=h+1.7)-2.4))/4.1))*Math.PI)*34:0;
  drawRunner(X(pos),laneY(i<3?i:i+1)-lift,.94,x.rival.color,pos*2.5,
   {pose:air?'air':pose,skin:SKIN[i%SKIN.length],hair:HAIR[i%HAIR.length],bib:String(i+1)});
 });
 // player (kit reflects shop tiers)
 if(r){
  let py=laneY(3),px=X(r.pos);
  if(G.airborneUntil>r.pos)py-=36;
  const vestTier=save.kit.vest,spikeTier=save.kit.spikes;
  const kit=['#ff5317','#f97316','#dc2626','#f59e0b'][vestTier];
  const shoe=['#f8fafc','#38bdf8','#a78bfa','#ffd700'][spikeTier];
  const glove=save.kit.gloves?['','#38bdf8','#a78bfa','#ffd700'][save.kit.gloves]:null;
  const headband=['#f8fafc','#38bdf8','#a78bfa','#ffd700'][save.kit.headband];
  if(G.phase==='flight'&&G.flight){
   const f=G.flight,prog=f.t;
   if(ev.type==='jump'){px=X(f.from+(38-f.from+f.dist)*prog);py-=Math.sin(prog*Math.PI)*95}
   else{
    drawRunner(px,py,1.06,kit,r.pos*2.5,{pose:'run',skin:SKIN[7],hair:HAIR[7],bib:'YOU',shoe,glove,headband});
    const jx=X(35+f.dist*prog),jy=py-34-Math.sin(prog*Math.PI)*155;
    ctx.strokeStyle='rgba(255,209,102,.65)';ctx.setLineDash([5,6]);ctx.beginPath();
    ctx.moveTo(X(35),py-34);ctx.quadraticCurveTo(X(35+f.dist/2),py-190,jx,jy);ctx.stroke();ctx.setLineDash([]);
    ctx.strokeStyle='#f8fafc';ctx.lineWidth=3.4;ctx.beginPath();ctx.moveTo(jx-17,jy+9);ctx.lineTo(jx+17,jy-9);ctx.stroke();
    ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(jx+17,jy-9,3.6,0,7);ctx.fill();return;
   }
  }
  const pPose=startPhase?(G.phase==='resetting'?'run':G.phase):(G.airborneUntil>r.pos||G.phase==='flight'?'air':'run');
  drawRunner(px,py,1.06,kit,r.pos*2.5,{pose:pPose,skin:SKIN[7],hair:HAIR[7],bib:'YOU',shoe,glove,headband});
  if(G.phase==='angle'){
   // Ideal release window shown as a green wedge — release inside it.
   ctx.fillStyle='rgba(74,222,128,.28)';ctx.beginPath();ctx.moveTo(px,py-32);
   const win=M.angleWindow(G.attrs); // gloves widen the green window on screen
   ctx.arc(px,py-32,150,-win.hi*Math.PI/180,-win.lo*Math.PI/180);ctx.closePath();ctx.fill();
   ctx.fillStyle='#4ade80';ctx.font='900 15px Arial';ctx.fillText('RELEASE '+win.lo.toFixed(0)+'–'+win.hi.toFixed(0)+'°',px+62,py-118);
   ctx.strokeStyle='#ffd166';ctx.lineWidth=3;ctx.setLineDash([6,5]);
   ctx.beginPath();ctx.moveTo(px,py-32);const a=G.angle*Math.PI/180;
   ctx.lineTo(px+Math.cos(a)*135,py-32-Math.sin(a)*135);ctx.stroke();ctx.setLineDash([])}
 }
 // countdown / GO / photo overlays
 const big=(text,color,sub='')=>{
  ctx.fillStyle='rgba(2,8,18,.42)';ctx.fillRect(0,H*.3,W,H*.24);
  ctx.textAlign='center';ctx.font='1000 74px Arial';
  ctx.lineWidth=10;ctx.strokeStyle='rgba(0,0,0,.75)';ctx.strokeText(text,W/2,H*.3+82);
  ctx.fillStyle=color;ctx.fillText(text,W/2,H*.3+82);
  if(sub){ctx.font='800 22px Arial';ctx.fillStyle='#fff';ctx.fillText(sub,W/2,H*.3+116)}
  ctx.textAlign='left'};
 if(G?.phase==='marks')big('ON YOUR MARKS','#fff','Wait for the gun…');
 else if(G?.phase==='set')big('SET…','#ffd166','Hold… hold…');
 else if(G?.phase==='resetting')big('FALSE START!','#ef4444','Back to the blocks');
 else if(G?.phase==='running'&&M.needsStartSequence(ev)&&now-G.goAt<650)big('GO!','#4ade80',G.reaction!=null?'Reaction '+M.formatReaction(G.reaction):'');
 else if(G?.phase==='photo'){
  if(now-G.photoAt<160){ctx.fillStyle='rgba(255,255,240,.75)';ctx.fillRect(0,0,W,H)}
  big('📸 PHOTO FINISH','#ffd166',M.formatResult(ev.id,G.photoValue)+' · Reaction '+M.formatReaction(G.reaction));
 }
}
panel.addEventListener('click',e=>{
 const b=e.target.closest('[data-at]');if(!b)return;
 if(b.dataset.at==='home'){clearTimers();G=null;panel.classList.add('hide');document.getElementById('home')?.classList.remove('hide')}
 if(b.dataset.at==='menu')showMenu();
 if(b.dataset.at==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted))}catch{}
  document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:muted}));soundLabels()}
});
for(const [sel,side] of [['left','L'],['right','R']]){
 const b=panel.querySelector(`[data-at="${sel}"]`);
 b.addEventListener('pointerdown',e=>{e.preventDefault();press(side)});
}
const actionBtn=panel.querySelector('[data-at="action"]');
actionBtn.addEventListener('pointerdown',e=>{e.preventDefault();actionDown()});
actionBtn.addEventListener('pointerup',e=>{e.preventDefault();actionUp()});
window.addEventListener('keydown',e=>{
 if(panel.classList.contains('hide')||e.repeat)return;
 if(e.code==='ArrowLeft'||e.code==='KeyZ'){e.preventDefault();press('L')}
 if(e.code==='ArrowRight'||e.code==='KeyX'){e.preventDefault();press('R')}
 if(e.code==='Space'){e.preventDefault();actionDown()}
});
window.addEventListener('keyup',e=>{if(e.code==='Space'&&!panel.classList.contains('hide'))actionUp()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G&&G.phase==='running')status('Paused by tab switch — keep alternating!')});
soundLabels();draw();
