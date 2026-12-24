const asset=n=>{const u=new URL(n,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('athletics-model.mjs'));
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
<div class="at-stage"><canvas width="1100" height="560" tabindex="0" aria-label="Athletics stadium. Alternate left and right buttons or arrow keys to run. Space is the action button."></canvas>
<div class="at-overlay" hidden><div class="at-modal"></div></div></div>
<div class="at-hud"><span>SPEED <b class="at-speed">0.0</b> m/s</span><span class="at-angle-wrap" hidden>ANGLE <b class="at-angle">0°</b></span><span>DIST <b class="at-dist">0</b>m</span></div>
<div class="at-meter speed"><i class="at-speed-fill" style="width:0%"></i></div>
<div class="at-stamina-wrap" hidden><small>STAMINA — pace the 400m!</small><div class="at-meter stamina"><i class="at-stamina-fill" style="width:100%"></i></div></div>
<div class="at-controls"><button data-at="left" aria-label="Left leg">◀ L</button><button class="at-action" data-at="action">ACTION</button><button data-at="right" aria-label="Right leg">R ▶</button></div>
<p class="at-note">Alternate L / R (or ← → / Z X) — mashing one button barely moves you. ACTION = Space: jump hurdles, hold & release for long jump / javelin angle.</p></div></div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d');
const card=document.createElement('button');card.className='card play at-card-home';card.id='athletics-card';
card.innerHTML=`<div style="font-size:74px;line-height:145px;text-align:center">🏃</div><small>11 / TRACK & FIELD</small><h2>JD ATHLETICS</h2><p>L/R MASH • 5 EVENTS • TOURNAMENT</p><strong>PLAY NOW →</strong>`;
const slot=document.getElementById('athletics-slot');if(slot)slot.replaceWith(card);else document.querySelector('.games')?.appendChild(card);
card.onclick=()=>{document.querySelectorAll('.screen').forEach(x=>x.classList.add('hide'));panel.classList.remove('hide');showMenu()};

let G=null,raf=null,timers=[];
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
 const a=M.attributes(save);
 $('.at-menu-content').innerHTML=`
 <h2>🏟️ Tournament — all 5 events, points per place</h2>
 <button class="at-btn primary" data-at="tournament" style="font-size:19px;padding:15px 22px">START TOURNAMENT →</button>
 <h2>Single events</h2><div class="at-grid">${M.EVENTS.map(e=>`
  <button class="at-card" data-event="${e.id}"><div class="at-icon">${e.icon}</div><h3>${e.name}</h3><p>${e.desc}</p>
  <p class="at-pb">PB ${M.formatResult(e.id,save.pb[e.id])}</p></button>`).join('')}</div>
 <h2>Your attributes</h2><div class="at-attrs">${Object.entries(a).map(([k,v])=>`<div class="at-attr"><small>${k.toUpperCase()}</small><br><b>${v}</b><i><em style="width:${v*4.5}%"></em></i></div>`).join('')}</div>
 <h2>Kit shop</h2><div class="at-grid">${M.KIT.map(k=>{const tier=save.kit[k.slot],next=k.tiers[tier+1];
  return `<div class="at-card"><div class="at-icon">${k.icon}</div><h3>${k.name}</h3>
  <p>${k.tiers[tier][0]} · +${k.tiers[tier][2]} ${k.attr}</p>
  ${next?`<button class="at-btn ${save.coins>=next[1]?'primary':''}" data-kit="${k.slot}" ${save.coins>=next[1]?'':'disabled'}>Buy ${next[0]} · ◉${next[1]} (+${next[2]} ${k.attr})</button>`:'<p class="at-pb">MAXED ✓</p>'}</div>`}).join('')}</div>
 <p class="at-note">Coins come from placings. Progress saves in this browser.</p>`;
 panel.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>startEvent(b.dataset.event,null));
 panel.querySelectorAll('[data-kit]').forEach(b=>b.onclick=()=>{const r=M.buyKit(save,b.dataset.kit,save.kit[b.dataset.kit]+1);if(r.ok){save=r.save;persist();tone(880,.15)}renderMenu()});
 const t=panel.querySelector('[data-at="tournament"]');if(t)t.onclick=()=>startEvent(M.EVENTS[0].id,{index:0,points:{YOU:0},coins:0});
 soundLabels();
}
function startEvent(eventId,tournament){
 clearTimers();
 const ev=M.eventById(eventId),attrs=M.attributes(save);
 const rng=M.mulberry((Math.random()*1e9)|0);
 G={ev,tournament,runner:M.createRunner(attrs),attrs,phase:'marks',falseStarts:0,settled:false,
   rivalResults:M.RIVALS.map(r=>({rival:r,value:M.rivalResult(ev.id,r,rng)})),
   hurdleIdx:0,airborneUntil:-1,fallen:new Set(),angle:0,angleStart:0,flight:null,result:null,goAt:0};
 $('.at-menu').hidden=true;$('.at-play').hidden=false;$('.at-overlay').hidden=true;
 $('.at-event-name').textContent=(tournament?`TOURNAMENT ${tournament.index+1}/5 · `:'')+ev.icon+' '+ev.name;
 $('.at-stamina-wrap').hidden=!ev.stamina;$('.at-angle-wrap').hidden=true;
 status('On your marks…');tone(440,.2);draw();
 later(()=>{if(!G)return;G.phase='set';status('Set…');tone(554,.2);draw();
  later(()=>{if(!G)return;G.phase='running';G.goAt=performance.now();status('GO! Alternate L / R!');tone(880,.35,'square',.25);loop()},700+Math.random()*900);
 },900);
}
function falseStart(){
 G.falseStarts++;tone(196,.4,'sawtooth',.25);
 if(G.falseStarts>=2){finishEvent(null,'Disqualified — two false starts.');return}
 status('FALSE START! One more and you are out.');clearTimers();
 const ev=G.ev,t=G.tournament,fs=G.falseStarts;
 later(()=>{startEvent(ev.id,t);if(G)G.falseStarts=fs},1100);
}
function press(side){
 if(!G)return;
 const btn=panel.querySelector(`[data-at="${side==='L'?'left':'right'}"]`);
 btn?.classList.add('hit');setTimeout(()=>btn?.classList.remove('hit'),90);
 if(G.phase==='marks'||G.phase==='set'){falseStart();return}
 if(G.phase!=='running')return;
 const now=(performance.now()-G.goAt)/1000;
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
 if(G.phase==='running'||G.phase==='angle'){
  M.stepRunner(r,dt,ev.type==='race'?ev:{...ev,distance:1e9});
  if(G.phase==='angle'){G.angle=Math.min(68,(now-G.angleStart)/1000*52);$('.at-angle').textContent=G.angle.toFixed(0)+'°';
   if(r.pos>(ev.type==='jump'?38:35)+2.5){finishEvent(null,'FOUL — ran through!');return}}
  if(ev.hurdles&&G.hurdleIdx<ev.hurdles.length&&r.pos>=ev.hurdles[G.hurdleIdx]){
   const h=ev.hurdles[G.hurdleIdx];
   if(G.airborneUntil>=h){r.speed*=.93}else{G.fallen.add(h);r.speed*=.45;tone(140,.3,'sawtooth',.25);status('Clipped the hurdle!')}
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
 if(!G||G.settled)return;G.settled=true;G.phase='done';clearTimers();draw();
 const ev=G.ev;
 const placed=value==null?{rows:[...G.rivalResults.map(x=>({name:x.rival.name,color:x.rival.color,value:x.value,you:false})),{name:'YOU',color:'#ff5317',value:null,you:true}],place:8,points:1,coins:10}
  :(()=>{const rows=G.rivalResults.map(x=>({name:x.rival.name,color:x.rival.color,value:x.value,you:false}));
    rows.push({name:'YOU',color:'#ff5317',value,you:true});
    rows.sort((a,b)=>ev.lower?a.value-b.value:b.value-a.value);
    const place=rows.findIndex(x=>x.you)+1;
    return{rows,place,points:9-place,coins:[120,90,70,50,40,30,20,10][place-1]}})();
 const pb=M.isPB(ev.id,value,save.pb[ev.id]);
 save.coins+=placed.coins;save.stats.events++;if(placed.place===1)save.stats.wins++;
 if(pb)save.pb[ev.id]=value;
 if(placed.place<=3)save.medals[['gold','silver','bronze'][placed.place-1]]++;
 let tourneyHtml='',nextBtn='';
 if(G.tournament){
  const t=G.tournament;t.coins+=placed.coins;
  for(const row of placed.rows){const pts=9-(placed.rows.indexOf(row)+1);t.points[row.name]=(t.points[row.name]||0)+pts}
  if(t.index<4)nextBtn=`<button class="at-btn primary" data-at="next">NEXT EVENT: ${M.EVENTS[t.index+1].name} →</button>`;
  else{
   const standings=Object.entries(t.points).sort((a,b)=>b[1]-a[1]);
   const place=standings.findIndex(([n])=>n==='YOU')+1;
   const bonus=[400,250,150][place-1]||50;save.coins+=bonus;save.stats.tournaments++;
   if(place===1)save.stats.titles++;
   tourneyHtml=`<h3>🏟️ Tournament standings — you finished ${place}${['st','nd','rd'][place-1]||'th'} (+◉${bonus} bonus)</h3>
   <table>${standings.map(([n,p],i)=>`<tr class="${n==='YOU'?'you':''}"><td>${i+1}</td><td>${n}</td><td>${p} pts</td></tr>`).join('')}</table>`;
  }
 }
 persist();
 if(placed.place===1)[523,659,784,1046].forEach((f,i)=>tone(f,.3,'triangle',.25,i*.11));
 $('.at-modal').innerHTML=`<h2>${ev.icon} ${ev.name} — ${placed.place}${['st','nd','rd'][placed.place-1]||'th'} place</h2>
 ${note?`<p>${note}</p>`:''}<p>Your result: <b>${M.formatResult(ev.id,value)}</b>${pb?' · 🎉 NEW PB!':''} · +◉${placed.coins} coins</p>
 <table>${placed.rows.map((row,i)=>`<tr class="${row.you?'you':''}"><td>${i+1}</td><td>${row.name}</td><td>${M.formatResult(ev.id,row.value)}</td></tr>`).join('')}</table>
 ${tourneyHtml}<p>${nextBtn} <button class="at-btn" data-at="again">RETRY EVENT</button> <button class="at-btn" data-at="menu">EVENTS</button></p>`;
 $('.at-overlay').hidden=false;
 $('.at-modal').querySelector('[data-at="again"]').onclick=()=>startEvent(ev.id,null);
 $('.at-modal').querySelector('[data-at="menu"]').onclick=showMenu;
 const nb=$('.at-modal').querySelector('[data-at="next"]');
 if(nb)nb.onclick=()=>{const t=G.tournament;t.index++;startEvent(M.EVENTS[t.index].id,t)};
 status(note||`Finished ${placed.place}${['st','nd','rd'][placed.place-1]||'th'} — ${M.formatResult(ev.id,value)}`);
}
// --- Stadium drawing -------------------------------------------------------
function drawRunner(x,y,scale,color,phase,airborne){
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
 const swing=Math.sin(phase)* (airborne?.4:1);
 ctx.strokeStyle=color;ctx.lineWidth=5;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(0,-34);ctx.lineTo(4,-14);ctx.stroke(); // torso
 ctx.fillStyle='#f2c49b';ctx.beginPath();ctx.arc(3,-42,7,0,7);ctx.fill(); // head
 ctx.strokeStyle=color;
 ctx.beginPath();ctx.moveTo(4,-14);ctx.lineTo(4+swing*14,airborne?-6:0);ctx.stroke();
 ctx.beginPath();ctx.moveTo(4,-14);ctx.lineTo(4-swing*14,airborne?-16:0);ctx.stroke();
 ctx.beginPath();ctx.moveTo(1,-30);ctx.lineTo(1-swing*11,-18);ctx.stroke();
 ctx.beginPath();ctx.moveTo(1,-30);ctx.lineTo(1+swing*11,-18);ctx.stroke();
 ctx.restore();
}
function draw(){
 const W=canvas.width,H=canvas.height,ev=G?.ev||M.EVENTS[0],r=G?.runner;
 const cam=r?Math.max(0,r.pos-14):0,pxPerM=ev.id==='400m'?15:22;
 const X=m=>(m-cam)*pxPerM+40;
 const sky=ctx.createLinearGradient(0,0,0,H*.55);sky.addColorStop(0,'#0b2a5b');sky.addColorStop(1,'#3d7ac8');
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,H*.55);
 // stands + crowd
 ctx.fillStyle='#16283f';ctx.fillRect(0,H*.16,W,H*.34);
 const rng=M.mulberry(42);
 for(let i=0;i<900;i++){ctx.fillStyle=`hsl(${rng()*360} 70% ${45+rng()*30}%)`;ctx.fillRect(rng()*W,H*.18+rng()*H*.3,3,3)}
 ctx.fillStyle='#0e1c2e';ctx.fillRect(0,H*.13,W,14);
 ctx.fillStyle='#ffd166';ctx.font='900 24px Arial';ctx.fillText('🏟️ JD ATHLETICS STADIUM',24,H*.125);
 for(const fx of [70,W-70]){ctx.fillStyle='#dbeafe';ctx.beginPath();ctx.arc(fx,52,16,0,7);ctx.fill();
  const gl=ctx.createRadialGradient(fx,52,4,fx,52,90);gl.addColorStop(0,'rgba(255,240,180,.55)');gl.addColorStop(1,'rgba(255,240,180,0)');ctx.fillStyle=gl;ctx.fillRect(fx-90,0,180,160)}
 // track
 const trackY=H*.52;ctx.fillStyle='#b3402a';ctx.fillRect(0,trackY,W,H-trackY);
 ctx.fillStyle='#8f2f1e';for(let i=0;i<8;i++)ctx.fillRect(0,trackY+i*(H-trackY)/8,W,3);
 ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=2;
 for(let m=Math.floor(cam/10)*10;m<cam+70;m+=10){ctx.beginPath();ctx.moveTo(X(m),trackY);ctx.lineTo(X(m),H);ctx.stroke();
  ctx.fillStyle='#fff';ctx.font='700 13px Arial';ctx.fillText(m+'m',X(m)+3,trackY+16)}
 const laneY=i=>trackY+34+i*((H-trackY-44)/7);
 // finish / board / pit
 if(ev.type==='race'){ctx.fillStyle='#fff';ctx.fillRect(X(ev.distance),trackY,6,H-trackY);
  ctx.font='900 18px Arial';ctx.fillText('FINISH',X(ev.distance)-24,trackY-8)}
 if(ev.type==='jump'){ctx.fillStyle='#fff';ctx.fillRect(X(38),trackY,10,H-trackY);
  ctx.fillStyle='#e8d29a';ctx.fillRect(X(39),laneY(3)-16,9*pxPerM,52);
  ctx.fillStyle='#7c5a1e';ctx.font='800 14px Arial';ctx.fillText('SAND PIT',X(40),laneY(3)-22)}
 if(ev.type==='throw'){ctx.fillStyle='#fff';ctx.fillRect(X(35),trackY,6,H-trackY);
  ctx.fillStyle='#2e7d32';ctx.fillRect(X(35.4),trackY,W,H-trackY)}
 if(ev.hurdles)for(const h of ev.hurdles){const fallen=G?.fallen.has(h);
  ctx.fillStyle=fallen?'#7f1d1d':'#f8fafc';ctx.fillRect(X(h),laneY(3)-30,5,30);
  ctx.fillStyle='#111827';ctx.fillRect(X(h)-2,laneY(3)-32,9,6)}
 // rivals (race events animate by target pace)
 const t=G&&G.goAt?(performance.now()-G.goAt)/1000:0;
 if(G&&ev.type==='race')G.rivalResults.forEach((x,i)=>{
  const frac=Math.min(1,Math.pow(t/x.value,.94)),pos=ev.distance*frac;
  drawRunner(X(pos),laneY(i<3?i:i+1),.92,x.rival.color,pos*2.4,false)});
 // player
 if(r){
  let py=laneY(3),px=X(r.pos);
  if(G.airborneUntil>r.pos)py-=34;
  if(G.phase==='flight'&&G.flight){
   const f=G.flight,prog=f.t;
   if(ev.type==='jump'){px=X(f.from+ (38-f.from+ f.dist)*prog);py-=Math.sin(prog*Math.PI)*90}
   else{ // javelin arc
    drawRunner(px,py,1.05,'#ff5317',r.pos*2.4,false);
    const jx=X(35+f.dist*prog),jy=py-30-Math.sin(prog*Math.PI)*150;
    ctx.strokeStyle='#f8fafc';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(jx-16,jy+8);ctx.lineTo(jx+16,jy-8);ctx.stroke();return;
   }
  }
  drawRunner(px,py,1.05,'#ff5317',r.pos*2.4,G.airborneUntil>r.pos||G.phase==='flight');
  if(G.phase==='angle'){ctx.strokeStyle='#ffd166';ctx.lineWidth=3;ctx.setLineDash([6,5]);
   ctx.beginPath();ctx.moveTo(px,py-30);const a=G.angle*Math.PI/180;
   ctx.lineTo(px+Math.cos(a)*130,py-30-Math.sin(a)*130);ctx.stroke();ctx.setLineDash([])}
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
