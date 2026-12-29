const asset=n=>{const u=new URL(n,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('golf-model.mjs'));
const {itemArt,tourArt}=await import(asset('golf-shop-art.mjs'));
const {default:golfCover}=await import(asset('golf-cover.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('golf.css');document.head.appendChild(css);
let save=M.normaliseSave(),muted=false,audioCtx=null,master=null,menuView='clubhouse',selectedItem=null;
try{muted=localStorage.getItem('jd-sound-muted')==='true'}catch{}
try{save=M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY)||'null'))}catch{}
const persist=()=>{try{localStorage.setItem(M.SAVE_KEY,JSON.stringify(save))}catch{}};
function tone(f,d=.15,type='triangle',g=.25,delay=0){if(muted)return;try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();master??=(()=>{const m=audioCtx.createGain();m.gain.value=.25;const c=audioCtx.createDynamicsCompressor();m.connect(c);c.connect(audioCtx.destination);return m})();if(audioCtx.state==='suspended')audioCtx.resume();const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),gn=audioCtx.createGain();o.type=type;o.frequency.value=f;gn.gain.setValueAtTime(g,t);gn.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(gn);gn.connect(master);o.start(t);o.stop(t+d+.02)}catch{}}
const swingSnd=p=>tone(300+p*500,.18,'sine',.2),holeSnd=()=>{[659,784,1046].forEach((f,i)=>tone(f,.25,'triangle',.3,i*.1))},winSnd=()=>{[523,659,784,1046].forEach((f,i)=>tone(f,.3,'triangle',.3,i*.11))};

const panel=document.createElement('section');panel.id='golf';panel.className='screen hide';
panel.innerHTML=`<header><button class="gf-btn" data-gf="home">‹ JD GAMES</button><b>JD GOLF</b><span class="gf-eyebrow">10 / TOUR</span></header>
<div class="gf-menu"><div class="gf-menu-bar"><div class="gf-record"></div><button class="gf-btn gf-mute" data-gf="sound"></button></div>
<div class="gf-menu-content"></div></div>
<div class="gf-play" hidden><div class="gf-top"><button class="gf-btn" data-gf="menu">‹ TOURS</button><span class="gf-round"></span><button class="gf-btn" data-gf="sound"></button></div>
<div class="gf-score"><div><small>YOU</small><br><b class="gf-you">0</b><br><span class="gf-you-dist"></span></div><div><small class="gf-hole-name"></small><br><b class="gf-wind"></b><br><span class="gf-turn"></span></div><div><small class="gf-rival-name">RIVAL</small><br><b class="gf-rival">0</b><br><span class="gf-rival-dist"></span></div></div>
<p class="gf-status" role="status" aria-live="polite"></p>
<div class="gf-course"><div class="gf-stage"><canvas class="gf-gl" width="1100" height="640" aria-hidden="true"></canvas><canvas class="gf-2d" width="1100" height="640" tabindex="0" role="application" aria-label="First-person golf hole behind the ball. Pull back on the ball to set power, pull sideways for direction, release then tap to stop the timing needle in the ring. Arrow keys aim and set power, Space starts and stops the swing."></canvas>
<div class="gf-overlay" hidden><div class="gf-modal"><h2 class="gf-dialog-title"></h2><p class="gf-dialog-copy"></p><button class="gf-btn primary" data-gf="again">PLAY AGAIN</button> <button class="gf-btn" data-gf="menu">TOURS</button></div></div></div></div>
<div class="gf-side"><div class="gf-power-label"><b>SHOT POWER <span class="gf-current-power"></span></b><span class="gf-target-label"></span></div>
<div class="gf-meter gf-power-meter" role="meter" aria-label="Selected shot power" aria-valuemin="0" aria-valuemax="115"><i class="gf-power-fill"></i><div class="gf-power-target"></div><div class="gf-power-line"></div></div>
<div class="gf-timing-panel" hidden><div class="gf-power-label"><b>SWING TIMING</b><span>STOP IN GREEN</span></div><div class="gf-meter gf-timing-meter" aria-hidden="true"><div class="gf-ring"></div><div class="gf-needle" hidden></div></div></div>
<div class="gf-controls"><div><div class="gf-clubs"></div><div class="gf-spin" style="margin-top:8px"><span>Spin:</span></div></div>
<button class="gf-btn primary" data-gf="swing" style="font-size:20px;padding:16px 24px">SWING</button></div></div>
<p class="gf-note">Pull back on the ball = power, pull sideways = direction (slingshot) · release, then tap/SWING to stop needle in green timing zone · ←→ aim, ↑↓ power, Space swing/stop. Overpower (red) sprays if timing is off.</p></div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s),canvas=$('.gf-2d'),ctx=canvas.getContext('2d'),glCanvas=$('.gf-gl');
// 3D course (Three.js, bowling vendor) lazy-loads on first tour hole; the
// 2D canvas stays on top as the pull-back overlay and full fallback.
let renderer3d=null,renderer3dState='idle';
function ensure3d(){
 if(renderer3dState!=='idle')return;renderer3dState='loading';
 import(asset('golf-renderer.mjs')).then(mod=>{
  try{renderer3d=new mod.GolfRenderer(glCanvas,()=>{
    renderer3d=null;renderer3dState='failed';
    panel.querySelector('.gf-stage').classList.remove('gl-on');safeDraw()});
   renderer3dState='ready';panel.querySelector('.gf-stage').classList.add('gl-on');safeDraw();
  }catch{renderer3d=null;renderer3dState='failed'}
 }).catch(()=>{renderer3dState='failed'});
}
const card=document.createElement('button');card.className='card play gf-card';card.id='golf-card';
card.innerHTML=`<div class="gf-card-art"><img src="${golfCover}" alt="3D golf course from behind the ball, guide arc to the green" loading="lazy" decoding="async"></div><small>10 / 3D TOUR GOLF</small><h2>JD GOLF</h2><p>TOURNAMENTS • CLUB & EQUIPMENT SHOP</p><strong>PLAY NOW →</strong>`;
const slot=document.getElementById('golf-slot');if(slot)slot.replaceWith(card);else document.querySelector('.games')?.appendChild(card);

let G=null,anim=null,drag=null,needle=null,timer=null,viewBall=null,matchSeq=0,ballTrail=[];
// Clear every transient flight/aim state. Leaving mid-flight (TOURS/home)
// used to leave viewBall set, so the next hole drew no foreground ball and
// no guide — 'first hole good, then the ball disappeared'.
function resetTransient(){cancelAnimationFrame(anim);anim=null;clearTimeout(timer);timer=null;viewBall=null;ballTrail=[];drag=null;needle=null;const el=$('.gf-needle');if(el)el.hidden=true}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const playerBall=()=>G.shootout?G.shootoutYou:G.you;
const rivalBall=()=>G.shootout?G.shootoutRival:G.rivalS;
const canAim=()=>G?.phase==='aim';
function cancelNeedle(){cancelAnimationFrame(anim);anim=null;needle=null;$('.gf-needle').hidden=true;}
function cancelMatch(){resetTransient();G=null}
function later(fn,ms=650){
  const match=G,id=G&&G.id;clearTimeout(timer);
  timer=setTimeout(()=>{timer=null;if(G===match&&G.id===id)fn();},ms);
}
function safeDraw(...args){
  // A visual error must not strand a match in its flight phase.
  try{draw(...args);}catch(e){console.error('Golf render:',e);}
}
// Layout changes (rotation/browser bars) must redraw the same course and
// overlay without resetting the match or timing needle.
if(typeof ResizeObserver!=='undefined'){
 const observer=new ResizeObserver(()=>{
  if(G&&!panel.classList.contains('hide')&&!$('.gf-play').hidden)safeDraw();
 });
 observer.observe(canvas);
}
function show(id,page='clubhouse'){if(id==='play')ensure3d();document.querySelectorAll('.screen').forEach(x=>x.classList.add('hide'));panel.classList.remove('hide');
 $('.gf-menu').hidden=id!=='menu';$('.gf-play').hidden=id!=='play';if(id==='menu'){menuView=page;selectedItem=null;renderMenu();window.scrollTo(0,0);}else if(id==='play')window.scrollTo(0,0);}
function goHome(){cancelMatch();panel.classList.add('hide');document.getElementById('home')?.classList.remove('hide')}
function soundLabels(){panel.querySelectorAll('[data-gf="sound"]').forEach(b=>b.textContent=muted?'🔇 SOUND OFF':'🔊 SOUND ON')}
document.addEventListener('jd:sound-muted',e=>{muted=!!e.detail?.muted;soundLabels()});
const money=n=>n.toLocaleString()+' coins';
const attrName={power:'Power',accuracy:'Accuracy',spin:'Spin',putting:'Putting',wind:'Wind resistance',guide:'Shot guide'};
function menuHead(title,desc,back){
 return `<div class="gf-page-heading"><button class="gf-back" data-menu="${back}">‹ ${back==='clubhouse'?'Clubhouse':back==='clubs'?'Club shop':'Equipment shop'}</button><p class="gf-eyebrow">JD GOLF / CLUBHOUSE</p><h2>${title}</h2><p>${desc}</p></div>`;
}
function openMenu(view,item=null){menuView=view;selectedItem=item;renderMenu();window.scrollTo(0,0);}
function renderMenu(){
 $('.gf-record').innerHTML=`<span><small>BALANCE</small><b>◉ ${save.coins.toLocaleString()}</b></span><span><small>TROPHIES</small><b>🏆 ${save.trophies}</b></span><span><small>RECORD</small><b>${save.stats.wins}W–${save.stats.losses}L</b></span>`;
 const el=$('.gf-menu-content');
 if(menuView==='clubhouse'){
  const a=M.attributes(save);
  el.innerHTML=`<div class="gf-hero">${tourArt('lakes')}<div class="gf-hero-text"><p class="gf-eyebrow">WELCOME TO THE CLUBHOUSE</p><h2>YOUR NEXT<br>GREAT SHOT.</h2><p>Play. Upgrade. Compete.</p></div></div>
   <div class="gf-destinations">
    <button class="gf-destination gf-dest-tour" data-menu="tours"><div class="gf-dest-img">${tourArt('links')}</div><div><small>01 / PLAY</small><strong>Tournaments</strong><span>Choose a tour and compete</span></div><b>›</b></button>
    <button class="gf-destination" data-menu="equipment"><div class="gf-dest-img">${itemArt('bag',3)}</div><div><small>02 / UPGRADE</small><strong>Equipment shop</strong><span>Gear, clothing and golf balls</span></div><b>›</b></button>
    <button class="gf-destination" data-menu="clubs"><div class="gf-dest-img">${itemArt('driver',2)}</div><div><small>03 / UPGRADE</small><strong>Club shop</strong><span>Build your perfect bag</span></div><b>›</b></button>
   </div><details class="gf-player-stats"><summary>Player attributes</summary><div class="gf-attrs">${Object.entries(a).map(([k,v])=>`<div class="gf-attr"><small>${attrName[k]}</small><br><b>${v}</b><i><em style="width:${Math.min(100,v*2.2)}%"></em></i></div>`).join('')}</div></details>
   <details class="gf-player-stats"><summary>How to play</summary><p class="gf-note">Pull back on the ball to set power and direction, aim with the guide, then stop the needle in the green timing zone. Win tour holes for coins and trophies, upgrade your clubs and equipment. Progress saves in this browser.</p></details>`;
 }else if(menuView==='tours'){
  el.innerHTML=menuHead('Tournaments','Select a tour. Win 1v1 holes to earn coins and unlock higher tours.','clubhouse')+`<div class="gf-tours gf-tournament-grid">${M.TOURS.map(t=>{const locked=save.trophies<t.unlock,afford=save.coins>=t.entry;
   return `<button class="gf-tour gf-tournament-card" data-tour="${t.id}" ${locked||!afford?'disabled':''}>${tourArt(t.id)}<div class="gf-card-copy"><small class="gf-shop-tag">${locked?'🔒 '+t.unlock+' TROPHIES':!afford?'NOT ENOUGH COINS':t.entry?'ENTRY '+money(t.entry):'FREE ENTRY'}</small><b>${t.name}</b><span>Prize ${money(t.prize)} · +${t.trophies} trophies</span><span class="gf-tour-meta">Rival ${Math.round(t.skill*100)}% · Wind ≤ ${t.wind} mph</span><span class="gf-card-cta">${locked?'Locked':!afford?'Play Lakes Tour to earn coins':'Play tour ›'}</span></div></button>`;
  }).join('')}</div>`;
 }else if(menuView==='clubs'||menuView==='equipment'){
  const clubs=menuView==='clubs',items=clubs?M.CLUB_TYPES:M.EQUIPMENT;
  el.innerHTML=menuHead(clubs?'Club shop':'Equipment shop',clubs?'Select a club to browse its upgrades and equip an owned tier.':'Select an equipment item to see its upgrades and attribute bonuses.','clubhouse')+`<div class="gf-category-grid">${items.map(c=>{const id=clubs?c.id:c.slot,tier=clubs?save.equippedClubs[id]:save.equipment[id],owned=clubs?save.clubs[id]:tier,info=clubs?M.CLUB_TIERS[tier].name:c.tiers[tier][0],limit=clubs?M.CLUB_TIERS.length:c.tiers.length;
   return `<button class="gf-category-card" data-shopitem="${id}">${itemArt(id,tier)}<div class="gf-card-copy"><small class="gf-shop-tag">LVL ${tier+1} / ${limit}</small><b>${c.name}</b><span>${info}</span><span class="gf-card-cta">${owned===limit-1?'View owned tiers':'View upgrades'} ›</span></div></button>`;
  }).join('')}</div>`;
 }else{
  const clubs=menuView==='club-detail',c=(clubs?M.CLUB_TYPES:M.EQUIPMENT).find(x=>(clubs?x.id:x.slot)===selectedItem);
  if(!c){openMenu(clubs?'clubs':'equipment');return}
  const id=selectedItem,owned=clubs?save.clubs[id]:save.equipment[id],equipped=clubs?save.equippedClubs[id]:owned;
  const tierList=clubs?M.CLUB_TIERS:c.tiers;
  let description=clubs?'Select an available upgrade; purchased clubs equip automatically.':'Upgrade to increase '+attrName[c.attr].toLowerCase()+'. Purchased equipment equips automatically.';
  el.innerHTML=menuHead(c.name,description,clubs?'clubs':'equipment')+`<div class="gf-detail-grid">${tierList.map((t,i)=>{
   const name=clubs?t.name:t[0],cost=clubs?t.cost:t[1],active=i===equipped,available=i===owned+1,ownedTier=i<=owned,afford=save.coins>=cost;
   let stats;
   if(clubs){const preview={...save,equippedClubs:{...save.equippedClubs,[id]:i}},cs=M.clubStats(preview,id);stats=`<span>${Math.round(cs.carry)} yd carry · ${Math.round(cs.accuracy*100)}% accuracy</span><span>Guide ${Math.round(cs.guide*100)}% · Spin ${Math.round(cs.spin*100)}%</span>`;}
   else stats=`<span>+${t[2]} ${attrName[c.attr]}</span>`;
   const canEquip=clubs&&ownedTier&&!active&&i>0,action=active?'✓ Equipped':canEquip?'Equip':ownedTier?'Owned':available?(afford?'Buy · '+money(cost):'Need '+money(cost)):'Locked · '+money(cost);
   return `<article class="gf-tier-card ${active?'equipped':''}">${itemArt(id,i)}<div class="gf-card-copy"><small class="gf-shop-tag">LEVEL ${i+1}${active?' · EQUIPPED':ownedTier?' · OWNED':''}</small><b>${name}</b>${stats}<button class="gf-btn gf-tier-buy ${available&&afford?'primary':''}" ${clubs?'data-club':'data-equip'}="${id}:${i}" ${canEquip||(available&&afford)?'':'disabled'}>${action}</button></div></article>`;
  }).join('')}</div>`;
 }
 panel.querySelectorAll('[data-menu]').forEach(b=>b.onclick=()=>openMenu(b.dataset.menu));
 panel.querySelectorAll('[data-shopitem]').forEach(b=>b.onclick=()=>openMenu(menuView==='clubs'?'club-detail':'equipment-detail',b.dataset.shopitem));
 panel.querySelectorAll('[data-tour]').forEach(b=>b.onclick=()=>startMatch(b.dataset.tour));
 panel.querySelectorAll('[data-club]').forEach(b=>b.onclick=()=>{const [id,tier]=b.dataset.club.split(':');const r=M.buyClub(save,id,+tier);if(r.ok){save=r.save;persist();tone(880,.15)}renderMenu()});
 panel.querySelectorAll('[data-equip]').forEach(b=>b.onclick=()=>{const [id,tier]=b.dataset.equip.split(':');const r=M.buyEquipment(save,id,+tier);if(r.ok){save=r.save;persist();tone(880,.15)}renderMenu()});
 soundLabels();
}
function startMatch(tourId){
 const tour=M.TOURS.find(t=>t.id===tourId);if(!tour||save.trophies<tour.unlock||save.coins<tour.entry)return;
 cancelMatch();
 const hole=M.HOLES[Math.floor(Math.random()*M.HOLES.length)];
 const rng=M.mulberry((Math.random()*1e9)|0),wa=rng()*Math.PI*2,ws=tour.wind*(.4+rng()*.9);
 G={id:++matchSeq,tour,hole,wind:{x:Math.cos(wa)*ws,y:Math.sin(wa)*ws},rival:M.RIVALS[Math.floor(Math.random()*M.RIVALS.length)],
   you:{pos:{x:0,y:0},strokes:0,holed:false},rivalS:{pos:{x:0,y:0},strokes:0,holed:false},
   aim:0,power:.8,club:'driver',spin:{x:0,y:0},phase:'aim',last:'rival',shootout:false,settled:false,seed:(Math.random()*1e9)|0};
 $('.gf-overlay').hidden=true;show('play');setupShot();status(`You tee off vs ${G.rival}. Pull back on the ball, release, stop needle in green timing zone.`);
}
function status(t){$('.gf-status').textContent=t}
function currentDist(s){return Math.round(dist(s.pos,M.pinOf(G.hole)))}
function setupShot(){
 G.phase='aim';const b=playerBall(),d=dist(b.pos,M.pinOf(G.hole));
 G.club=M.recommendClub(save,d,M.surfaceAt(G.hole,b.pos)==='green');
 const cs=M.clubStats(save,G.club);G.power=M.clamp(d/(cs.carry*1.1),M.minShotPower(G.club),1);G.aim=0;renderPlay();
}
function renderPowerGuide(){
 const meter=$('.gf-power-meter'),active=['aim','needle'].includes(G.phase);
 $('.gf-timing-panel').hidden=G.phase!=='needle';
 const pct=p=>p/M.MAX_SHOT_POWER*100;
 meter.setAttribute('aria-valuenow',Math.round(G.power*100));
 $('.gf-power-fill').style.width=pct(G.power)+'%';
 $('.gf-power-line').style.left=pct(G.power)+'%';
 $('.gf-current-power').textContent=Math.round(G.power*100)+'%';
 meter.classList.toggle('overpower',G.power>1);
 const marker=$('.gf-power-target'),label=$('.gf-target-label');
 marker.hidden=!active;meter.classList.remove('on-target');meter.removeAttribute('aria-valuetext');
 if(!active){label.textContent='';return}
 const from=playerBall().pos;
 // Dragging power alone doesn't change the target. Recompute for each lie,
 // club, wind, aim or spin change, including the closest-to-pin shootout.
 const key=[G.hole.name,from.x,from.y,G.club,G.aim,G.wind.x,G.wind.y,G.spin.x,G.spin.y].join('|');
 if(G.powerGuideKey!==key){
  G.powerGuideKey=key;
  G.powerGuide=M.idealPower({hole:G.hole,from,aim:G.aim,club:G.club,save,wind:G.wind,spin:G.spin});
 }
 const target=G.powerGuide;
 marker.hidden=!target.available;
 if(!target.available){label.textContent='Aim away from water';return}
 // Green zone is the model's safe contiguous bounds around the optimum
 // (never reaching into water at centred timing), not a fixed-width band.
 const lo=target.zoneLo??Math.max(M.minShotPower(G.club),target.power-M.POWER_ZONE),hi=target.zoneHi??Math.min(M.MAX_SHOT_POWER,target.power+M.POWER_ZONE);
 marker.style.left=pct(lo)+'%';marker.style.width=pct(hi-lo)+'%';
 const on=G.power>=lo-1e-8&&G.power<=hi+1e-8;
 meter.classList.toggle('on-target',on);
 label.textContent=(on?'✓ ':'')+(target.holed?'Ideal ':'Best reach ')+Math.round(target.power*100)+'%';
 meter.setAttribute('aria-valuetext',Math.round(G.power*100)+'%; '+label.textContent);
}
function renderPlay(){
 if(!G)return;const pin=M.pinOf(G.hole);
 $('.gf-round').textContent=`${G.tour.icon} ${G.tour.name} · entry ${G.tour.entry} · win ${G.tour.prize}`;
 $('.gf-hole-name').textContent=`${G.hole.name} · Par ${G.hole.par} · ${G.hole.length} yd`;
 const ws=Math.hypot(G.wind.x,G.wind.y),arrow=['→','↘','↓','↙','←','↖','↑','↗'][Math.round(((Math.atan2(G.wind.y,G.wind.x)+Math.PI*2)%(Math.PI*2))/(Math.PI/4))%8];
 $('.gf-wind').textContent=`🌬️ ${ws.toFixed(0)} mph ${arrow}`;
 $('.gf-rival-name').textContent=G.rival.toUpperCase();
 $('.gf-you').textContent=G.you.strokes;$('.gf-rival').textContent=G.rivalS.strokes;
 const y=playerBall(),r=rivalBall();
 $('.gf-you-dist').textContent=y.holed?'holed':currentDist(y)+' yd to pin';
 $('.gf-rival-dist').textContent=r.holed?'holed':currentDist(r)+' yd to pin';
 $('.gf-turn').textContent=(G.shootout?'SHOOTOUT · ':'')+({aim:'your shot',needle:'time your shot',flight:'ball rolling…',handoff:'shot complete',rival:'rival shot',finished:'hole complete'}[G.phase]||'');
 renderPowerGuide();
 $('.gf-clubs').innerHTML=M.CLUB_TYPES.map(c=>`<button class="gf-btn ${G.club===c.id?'on':''}" data-clubpick="${c.id}">${c.icon} ${c.name} ${Math.round(M.clubStats(save,c.id).carry)}y</button>`).join('');
 panel.querySelectorAll('[data-clubpick]').forEach(b=>b.onclick=()=>{if(canAim()){G.club=b.dataset.clubpick;G.power=M.clamp(G.power,M.minShotPower(G.club),M.MAX_SHOT_POWER);renderPlay()}});
 const spins=[['◀ side',-1,0],['backspin',0,1],['none',0,0],['topspin',0,-1],['side ▶',1,0]];
 $('.gf-spin').innerHTML='<span>Spin:</span>'+spins.map(([label,x,y],i)=>`<button class="gf-btn ${G.spin.x===x&&G.spin.y===y?'on':''}" data-spin="${i}">${label}</button>`).join('');
 panel.querySelectorAll('[data-spin]').forEach(b=>b.onclick=()=>{if(!canAim())return;const [,x,y]=spins[+b.dataset.spin];G.spin={x,y};renderPlay()});
 panel.querySelectorAll('[data-clubpick],[data-spin]').forEach(b=>b.disabled=!canAim());
 const swing=$('[data-gf="swing"]');swing.textContent=G.phase==='needle'?'STOP IN RING!':G.phase==='aim'?'SWING':'WAIT…';swing.disabled=!['aim','needle'].includes(G.phase);
 soundLabels();safeDraw();
}
// First-person perspective: camera behind the ball, looking down the fairway.
const BALL_SCREEN={x:550,y:545,r:46};
function camState(){
 const pin=M.pinOf(G.hole);
 const focus=viewBall||playerBall().pos;
 // While aiming, look toward pin but bias by aim so guide bends visibly.
 const base=Math.atan2(pin.y-focus.y,pin.x-focus.x)+(viewBall?0:G.aim*.55);
 const target={x:focus.x+Math.cos(base)*120,y:focus.y+Math.sin(base)*120};
 return viewBall?M.flightCameraFor(viewBall,target):M.cameraFor(focus,target);
}
function proj(cam,p,h=0){return M.projectPoint(cam,p,canvas.width,canvas.height,h)}
function poly(points,fill){ctx.fillStyle=fill;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill()}
const hash=n=>{const x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x)};
function drawTree(p,scale,seed){
 const h=Math.max(20,scale*(6.4+hash(seed)*2.4)),w=h*.46;
 ctx.fillStyle='#052e1666';ctx.beginPath();ctx.ellipse(p.x+w*.18,p.y+2,w*.55,Math.max(3,h*.06),0,0,7);ctx.fill();
 ctx.fillStyle='#5b3a1e';ctx.fillRect(p.x-w*.07,p.y-h*.3,w*.14,h*.3);
 if(Math.abs(seed)%3===0){ // round canopy tree
  for(const [dx,dy,r,c] of [[-.28,-.52,.34,'#14532d'],[.28,-.55,.36,'#166534'],[0,-.78,.42,'#15803d'],[-.12,-.66,.3,'#22c55e']]){
   ctx.fillStyle=c;ctx.beginPath();ctx.arc(p.x+dx*w,p.y+dy*h,r*w,0,7);ctx.fill()}
  ctx.fillStyle='#86efac88';ctx.beginPath();ctx.arc(p.x-w*.14,p.y-h*.82,w*.16,0,7);ctx.fill();return;
 }
 for(let i=0;i<3;i++){ctx.fillStyle=['#14532d','#166534','#22c55e'][i];ctx.beginPath();ctx.moveTo(p.x,p.y-h*(.55+i*.22));ctx.lineTo(p.x-w*(.58-i*.12),p.y-h*(.18+i*.2));ctx.lineTo(p.x+w*(.58-i*.12),p.y-h*(.18+i*.2));ctx.fill()}
 ctx.fillStyle='#bbf7d077';ctx.beginPath();ctx.moveTo(p.x,p.y-h*.99);ctx.lineTo(p.x+w*.1,p.y-h*.72);ctx.lineTo(p.x,p.y-h*.72);ctx.fill();
}
function guidePreview(){
 if(!['aim','needle'].includes(G.phase)||playerBall().holed||viewBall)return null;
 return M.simulateShot({hole:G.hole,from:playerBall().pos,aim:G.aim,power:G.power,timing:0,club:G.club,save,wind:G.wind,spin:G.spin});
}
function drawOverlay3d(){
 // Transparent 2D overlay: foreground ball, tee, elastic pull line, label.
 ctx.clearRect(0,0,canvas.width,canvas.height);
 if(viewBall||playerBall().holed)return;
 const dx=drag?M.clamp(drag.curX-drag.x,-150,150):0,dy=drag?M.clamp(drag.curY-drag.y,-30,190):0;
 const bx=BALL_SCREEN.x+dx,by=BALL_SCREEN.y+dy;
 ctx.fillStyle='#0009';ctx.beginPath();ctx.ellipse(BALL_SCREEN.x,BALL_SCREEN.y+42,58,15,0,0,7);ctx.fill();
 ctx.fillStyle='#f97316';ctx.beginPath();ctx.moveTo(BALL_SCREEN.x-13,BALL_SCREEN.y+42);ctx.lineTo(BALL_SCREEN.x+13,BALL_SCREEN.y+42);ctx.lineTo(BALL_SCREEN.x+5,BALL_SCREEN.y+12);ctx.lineTo(BALL_SCREEN.x-5,BALL_SCREEN.y+12);ctx.fill();
 if(drag){ctx.strokeStyle=G.power>1?'#ef4444':'#facc15';ctx.lineWidth=6;ctx.setLineDash([10,7]);ctx.beginPath();ctx.moveTo(BALL_SCREEN.x,BALL_SCREEN.y);ctx.lineTo(bx,by);ctx.stroke();ctx.setLineDash([]);
   ctx.font='bold 24px Arial';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#052e16';ctx.lineWidth=5;const label=`${Math.round(G.power*100)}% POWER`;ctx.strokeText(label,bx,by-62);ctx.fillText(label,bx,by-62)}
 const r=BALL_SCREEN.r,g=ctx.createRadialGradient(bx-r*.38,by-r*.42,r*.12,bx,by,r);g.addColorStop(0,'#fff');g.addColorStop(.72,'#f8fafc');g.addColorStop(1,'#94a3b8');
 ctx.fillStyle=g;ctx.beginPath();ctx.arc(bx,by,r,0,7);ctx.fill();ctx.strokeStyle='#cbd5e1';ctx.stroke();
 ctx.fillStyle='#cbd5e199';for(let i=0;i<22;i++){const a=i*2.4,rr=r*(.25+(i%5)*.15);ctx.beginPath();ctx.arc(bx+Math.cos(a)*rr,by+Math.sin(a)*rr*.82,3.2,0,7);ctx.fill()}
 if(!drag&&canAim()){ctx.font='bold 19px Arial';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#052e16';ctx.lineWidth=5;ctx.strokeText('⬇ PULL BACK ON THE BALL',BALL_SCREEN.x,by+82);ctx.fillText('⬇ PULL BACK ON THE BALL',BALL_SCREEN.x,by+82)}
 ctx.textAlign='left';
}
function draw(ballOverride=null,path=null){
 if(!G)return;
 if(renderer3d){
  try{
   const preview=guidePreview();
   renderer3d.frame({hole:G.hole,pin:M.pinOf(G.hole),phase:G.phase,aim:G.aim,
    focus:playerBall().pos,viewBall,ballTrail,
    guidePath:preview?.path,guide:preview?.guide,land:preview?.land,
    rivalPos:rivalBall().pos,rivalName:G.rival,rivalHoled:rivalBall().holed,
    playerHoled:playerBall().holed});
   drawOverlay3d();return;
  }catch(e){console.error('Golf 3D render:',e);renderer3d=null;renderer3dState='failed';
   panel.querySelector('.gf-stage').classList.remove('gl-on')}
 }
 const pin=M.pinOf(G.hole),cam=camState(),W=canvas.width,H=canvas.height,horizon=H*.34;
 // Sky, sun, clouds, mountains
 const sky=ctx.createLinearGradient(0,0,0,horizon*1.25);sky.addColorStop(0,'#38bdf8');sky.addColorStop(.65,'#bae6fd');sky.addColorStop(1,'#fef9c3');
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,horizon+4);
 const sun=ctx.createRadialGradient(W*.82,H*.13,8,W*.82,H*.13,120);sun.addColorStop(0,'#fff7cc');sun.addColorStop(.25,'#fde68aaa');sun.addColorStop(1,'transparent');
 ctx.fillStyle=sun;ctx.fillRect(W*.55,0,W*.45,H*.35);ctx.fillStyle='#fef08a';ctx.beginPath();ctx.arc(W*.82,H*.13,30,0,7);ctx.fill();
 ctx.fillStyle='#ffffffd9';for(const [x,y,r] of [[150,72,34],[205,62,26],[760,96,28],[815,86,22],[430,52,24]]){ctx.beginPath();ctx.ellipse(x,y,r*1.8,r*.55,0,0,7);ctx.fill()}
 ctx.fillStyle='#64748b';ctx.beginPath();ctx.moveTo(0,horizon);[[120,120],[260,horizon-8],[390,105],[540,horizon-4],[700,125],[860,horizon-10],[980,115],[W,horizon]].forEach(p=>ctx.lineTo(p[0],p[1]));ctx.fill();
 ctx.fillStyle='#f8fafc';for(const x of [120,390,700,980]){ctx.beginPath();ctx.moveTo(x-28,horizon-88);ctx.lineTo(x,horizon-118);ctx.lineTo(x+28,horizon-88);ctx.lineTo(x+10,horizon-96);ctx.lineTo(x,horizon-86);ctx.lineTo(x-12,horizon-98);ctx.fill()}
 // layered hills between mountains and course
 ctx.fillStyle='#4d7c0f';ctx.beginPath();ctx.moveTo(0,horizon+16);for(let x=0;x<=W;x+=80)ctx.lineTo(x,horizon+4+Math.sin(x*.011)*13);ctx.lineTo(W,horizon+26);ctx.lineTo(0,horizon+26);ctx.fill();
 ctx.fillStyle='#365314';ctx.fillRect(0,horizon+14,W,H-horizon);
 // Perspective ground strips, far to near: rough, fairway mowing stripes.
 const focus=viewBall||playerBall().pos;
 const depths=[];for(let d=420;d>=0;d-=14)depths.push(d);
 for(const d of depths){
   const centreAt=dist=>{const x=focus.x+cam.fx*dist,y=focus.y+cam.fy*dist;return{x,y}};
   const a=centreAt(d),b=centreAt(d+14);
   // world point offset laterally from camera axis, but fairway centre follows hole curve:
   const fairCentre=pt=>{const hx=M.clamp(pt.x,-10,G.hole.length+30);return{x:pt.x,y:M.fairwayY(G.hole,hx)}};
   const fa=fairCentre(a),fb=fairCentre(b);
   const quad=(ca,cb,half,fill)=>{const pts=[
     proj(cam,{x:ca.x-cam.rx*half,y:ca.y-cam.ry*half}),proj(cam,{x:ca.x+cam.rx*half,y:ca.y+cam.ry*half}),
     proj(cam,{x:cb.x+cam.rx*half,y:cb.y+cam.ry*half}),proj(cam,{x:cb.x-cam.rx*half,y:cb.y-cam.ry*half})];
     if(pts.every(Boolean))poly(pts,fill)};
   quad(a,b,190,(d/14)%2?'#3f6212':'#365314');
   quad(fa,fb,35,'#15803d'); // fringe
   quad(fa,fb,30,(d/14)%2?'#16a34a':'#22c55e');
   quad(fa,fb,17,(d/14)%2?'#22c55e':'#4ade80');
   quad(fa,fb,6,(d/14)%2?'#4ade80':'#86efac'); // mown centre sheen
   if(d<280){ // deterministic grass texture, denser near camera
    for(let i=0;i<9;i++){const lat=(hash(d*3+i*17)-.5)*150,along=d+hash(d+i*29)*14;
     const pt={x:focus.x+cam.fx*along+cam.rx*lat,y:focus.y+cam.fy*along+cam.ry*lat},sp=proj(cam,pt);
     if(sp&&sp.x>0&&sp.x<W){ctx.fillStyle=i%3?'#ffffff14':'#052e1633';ctx.beginPath();ctx.ellipse(sp.x,sp.y,Math.max(1.5,sp.scale*.5),Math.max(1,sp.scale*.16),0,0,7);ctx.fill()}}}
 }
 // Hazards far-to-near as projected shapes
 const hazards=[...G.hole.hazards].map(z=>({z,p:proj(cam,z)})).filter(o=>o.p&&o.p.depth>4).sort((a,b)=>b.p.depth-a.p.depth);
 for(const {z,p} of hazards){
   const rx=Math.max(8,z.rx*p.scale),ry=Math.max(4,z.ry*p.scale*.55);
   if(z.type==='water'){const g=ctx.createLinearGradient(p.x,p.y-ry,p.x,p.y+ry);g.addColorStop(0,'#7dd3fc');g.addColorStop(1,'#0369a1');ctx.fillStyle=g}
   else ctx.fillStyle=z.type==='bunker'?'#fde68a':z.type==='trees'?'#14532d':'#65a30d';
   ctx.beginPath();ctx.ellipse(p.x,p.y,rx,ry,0,0,7);ctx.fill();
   ctx.strokeStyle='#052e1644';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,p.y,rx,ry,0,0,7);ctx.stroke();
   if(z.type==='water'){ctx.strokeStyle='#e0f2fecc';ctx.lineWidth=2;const ph=(Date.now()/450)%1;
    for(let i=-1;i<2;i++){ctx.beginPath();ctx.ellipse(p.x+Math.sin(ph*6.28+i)*rx*.08,p.y+i*ry*.35,rx*.65,ry*.22,0,0,Math.PI);ctx.stroke()}
    ctx.fillStyle='#ffffffcc';for(let i=0;i<5;i++){const sx=p.x+(hash(z.x+i*7)-.5)*rx*1.4,sy=p.y+(hash(z.y+i*11)-.5)*ry;ctx.fillRect(sx,sy,Math.max(2,rx*.05),2)}}
   if(z.type==='bunker'){ctx.fillStyle='#f59e0b55';ctx.beginPath();ctx.ellipse(p.x,p.y+ry*.25,rx*.7,ry*.45,0,0,7);ctx.fill();
    ctx.strokeStyle='#b4530966';ctx.lineWidth=1.5;for(let i=1;i<4;i++){ctx.beginPath();ctx.ellipse(p.x,p.y,rx*i/4,ry*i/4,0,0,7);ctx.stroke()}}
   if(z.type==='rough'){ctx.strokeStyle='#3f6212';ctx.lineWidth=2;for(let i=0;i<8;i++){const tx=p.x+(hash(z.x*2+i)-.5)*rx*1.6,ty=p.y+(hash(z.y*2+i)-.5)*ry;ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(tx-3,ty-Math.max(4,ry*.25));ctx.moveTo(tx,ty);ctx.lineTo(tx+3,ty-Math.max(4,ry*.25));ctx.stroke()}}
 }
 // Trees lining fairway, far to near
 const trees=[];
 for(let x=18;x<G.hole.length+45;x+=26){for(const side of [-1,1]){const pt={x:x+((x*7+side*13)%11),y:M.fairwayY(G.hole,x)+side*(43+((x*3)%17))};const p=proj(cam,pt);if(p&&p.depth>8&&p.x>-80&&p.x<W+80)trees.push({p,seed:x+side})}}
 trees.sort((a,b)=>b.p.depth-a.p.depth).forEach(t=>drawTree(t.p,t.p.scale,t.seed));
 // Green + flag
 const gp=proj(cam,pin);
 if(gp){const rx=Math.max(16,15*gp.scale),ry=Math.max(6,7*gp.scale);
  ctx.fillStyle='#86efac';ctx.beginPath();ctx.ellipse(gp.x,gp.y,rx,ry,0,0,7);ctx.fill();
  ctx.strokeStyle='#bbf7d0';ctx.lineWidth=2;ctx.stroke();
  for(let i=1;i<4;i++){ctx.strokeStyle=i%2?'#4ade8066':'#bbf7d066';ctx.beginPath();ctx.ellipse(gp.x,gp.y,rx*i/4,ry*i/4,0,0,7);ctx.stroke()}
  const fh=Math.max(34,gp.scale*15);ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(2,gp.scale*.35);ctx.beginPath();ctx.moveTo(gp.x,gp.y);ctx.lineTo(gp.x,gp.y-fh);ctx.stroke();
  const wave=Math.sin(Date.now()/220)*fh*.07;ctx.fillStyle='#ef4444';ctx.beginPath();ctx.moveTo(gp.x,gp.y-fh);ctx.quadraticCurveTo(gp.x+fh*.34,gp.y-fh*.95+wave,gp.x+fh*.66,gp.y-fh*.84+wave);ctx.quadraticCurveTo(gp.x+fh*.34,gp.y-fh*.72+wave,gp.x,gp.y-fh*.64);ctx.fill();ctx.fillStyle='#fff';ctx.font=`bold ${Math.max(9,fh*.22)}px Arial`;ctx.textAlign='center';ctx.fillText(G.hole.par,gp.x+fh*.3,gp.y-fh*.76+wave*.6);
  ctx.fillStyle='#111827';ctx.beginPath();ctx.ellipse(gp.x,gp.y,Math.max(3,gp.scale*.8),Math.max(2,gp.scale*.4),0,0,7);ctx.fill();
  ctx.font='bold 17px Arial';ctx.textAlign='center';ctx.fillStyle='#052e16';ctx.fillText(`${Math.round(Math.hypot(pin.x-playerBall().pos.x,pin.y-playerBall().pos.y))} yd`,gp.x,gp.y-fh-10);}
 // Distance markers down the fairway edge
 for(const mark of [100,150,200,250]){if(mark>=G.hole.length)continue;
  const mp=proj(cam,{x:mark,y:M.fairwayY(G.hole,mark)-34});if(!mp||mp.depth<10||mp.x<0||mp.x>W)continue;
  const mh=M.clamp(mp.scale*3.2,10,44);ctx.fillStyle='#fff';ctx.fillRect(mp.x-2,mp.y-mh,4,mh);
  ctx.fillStyle=mark===150?'#ef4444':mark===100?'#facc15':'#3b82f6';ctx.beginPath();ctx.arc(mp.x,mp.y-mh,Math.max(6,mh*.32),0,7);ctx.fill();
  ctx.fillStyle='#fff';ctx.font=`bold ${Math.max(8,mh*.34)}px Arial`;ctx.textAlign='center';ctx.fillText(mark,mp.x,mp.y-mh+3)}
 // Rival ball if ahead
 const rp=proj(cam,rivalBall().pos);
 if(rp&&rp.depth>6&&!viewBall){const r=M.clamp(rp.scale*1.1,3,16);ctx.fillStyle='#0007';ctx.beginPath();ctx.ellipse(rp.x,rp.y+2,r,r*.35,0,0,7);ctx.fill();ctx.fillStyle='#fca5a5';ctx.beginPath();ctx.arc(rp.x,rp.y-r,r,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.fillText(G.rival,rp.x,rp.y-r*2-5)}
 // Guide dots in perspective
 if(['aim','needle'].includes(G.phase)&&!playerBall().holed&&!viewBall){const preview=M.simulateShot({hole:G.hole,from:playerBall().pos,aim:G.aim,power:G.power,timing:0,club:G.club,save,wind:G.wind,spin:G.spin});
  const n=Math.max(4,Math.floor(preview.path.length*preview.guide));
  preview.path.slice(1,n).forEach((pt,i)=>{const p=proj(cam,pt,pt.h);if(!p)return;const r=M.clamp(p.scale*.75,2.5,10);ctx.fillStyle=i%2?'#facc15':'#fff';ctx.strokeStyle='#14532d';ctx.beginPath();ctx.arc(p.x,p.y,r,0,7);ctx.fill();ctx.stroke()});
  const lp=proj(cam,preview.land);if(lp){ctx.strokeStyle='#facc15';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(lp.x,lp.y,Math.max(10,lp.scale*4),Math.max(4,lp.scale*1.6),0,0,7);ctx.stroke()}}
 if(path){ctx.strokeStyle='#ffffffcc';ctx.setLineDash([7,8]);ctx.lineWidth=3;ctx.beginPath();let started=false;path.forEach(pt=>{const p=proj(cam,pt,pt.h);if(!p)return;started?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);started=true});ctx.stroke();ctx.setLineDash([])}
 // Foreground ball (aiming) or flying ball
 if(viewBall){
   // fading trail behind the flying ball
   ballTrail.forEach((tp,i)=>{const t=proj(cam,tp,tp.h||0);if(!t)return;const k=i/Math.max(1,ballTrail.length);
    ctx.fillStyle=`rgba(250,204,21,${k*.5})`;ctx.beginPath();ctx.arc(t.x,t.y,2+k*6,0,7);ctx.fill()});
   const p=proj(cam,viewBall,viewBall.h||0);
   if(p){const r=M.clamp(p.scale*1.15,6,30);const sh=proj(cam,viewBall,0);
    if(sh&&(viewBall.h||0)<0){ // water splash: rings where the ball sinks
     const sink=M.clamp(-viewBall.h/1.2,0,1);ctx.strokeStyle=`rgba(224,242,254,${.9-sink*.5})`;ctx.lineWidth=3;
     for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(sh.x,sh.y,r*(.7+sink*1.6+i*.55),r*(.24+sink*.5+i*.18),0,0,7);ctx.stroke()}}
    if(sh){const air=M.clamp((viewBall.h||0)/34,0,1);ctx.fillStyle=`rgba(0,0,0,${.5-air*.32})`;ctx.beginPath();ctx.ellipse(sh.x,sh.y,r*(.95-air*.4),r*.32,0,0,7);ctx.fill()}
    const g=ctx.createRadialGradient(p.x-r*.35,p.y-r*.4,r*.15,p.x,p.y,r);g.addColorStop(0,'#fff');g.addColorStop(1,'#cbd5e1');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,r,0,7);ctx.fill()}
 }else if(!playerBall().holed){
   const dx=drag?M.clamp(drag.curX-drag.x,-150,150):0,dy=drag?M.clamp(drag.curY-drag.y,-30,190):0;
   const bx=BALL_SCREEN.x+dx,by=BALL_SCREEN.y+dy;
   // tee + shadow + elastic pull line
   ctx.fillStyle='#0009';ctx.beginPath();ctx.ellipse(BALL_SCREEN.x,BALL_SCREEN.y+42,58,15,0,0,7);ctx.fill();
   ctx.fillStyle='#f97316';ctx.beginPath();ctx.moveTo(BALL_SCREEN.x-13,BALL_SCREEN.y+42);ctx.lineTo(BALL_SCREEN.x+13,BALL_SCREEN.y+42);ctx.lineTo(BALL_SCREEN.x+5,BALL_SCREEN.y+12);ctx.lineTo(BALL_SCREEN.x-5,BALL_SCREEN.y+12);ctx.fill();
   if(drag){ctx.strokeStyle=G.power>1?'#ef4444':'#facc15';ctx.lineWidth=6;ctx.setLineDash([10,7]);ctx.beginPath();ctx.moveTo(BALL_SCREEN.x,BALL_SCREEN.y);ctx.lineTo(bx,by);ctx.stroke();ctx.setLineDash([]);
     ctx.font='bold 24px Arial';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#052e16';ctx.lineWidth=5;const label=`${Math.round(G.power*100)}% POWER`;ctx.strokeText(label,bx,by-62);ctx.fillText(label,bx,by-62)}
   const r=BALL_SCREEN.r,g=ctx.createRadialGradient(bx-r*.38,by-r*.42,r*.12,bx,by,r);g.addColorStop(0,'#fff');g.addColorStop(.72,'#f8fafc');g.addColorStop(1,'#94a3b8');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(bx,by,r,0,7);ctx.fill();ctx.strokeStyle='#cbd5e1';ctx.stroke();
   ctx.fillStyle='#cbd5e199';for(let i=0;i<22;i++){const a=i*2.4,rr=r*(.25+(i%5)*.15);ctx.beginPath();ctx.arc(bx+Math.cos(a)*rr,by+Math.sin(a)*rr*.82,3.2,0,7);ctx.fill()}
   if(!drag&&canAim()){ctx.font='bold 19px Arial';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#052e16';ctx.lineWidth=5;ctx.strokeText('⬇ PULL BACK ON THE BALL',BALL_SCREEN.x,by+82);ctx.fillText('⬇ PULL BACK ON THE BALL',BALL_SCREEN.x,by+82)}
 }
 const vig=ctx.createRadialGradient(W/2,H/2,H*.42,W/2,H/2,H*.95);vig.addColorStop(0,'transparent');vig.addColorStop(1,'rgba(2,20,10,.34)');
 ctx.fillStyle=vig;ctx.fillRect(0,0,W,H);ctx.textAlign='left';
}
function animateShot(result,who,done){
 const match=G,id=G.id;let start=null,finished=false;ballTrail=[];
 G.phase='flight';renderPlay();
 const finish=()=>{if(finished)return;finished=true;clearTimeout(watchdog);if(G!==match||G.id!==id)return;anim=null;viewBall=null;ballTrail=[];G.phase='handoff';done()};
 // Watchdog: even if a draw throws or rAF stalls on the handset, the shot
 // always completes and the turn advances instead of sticking on SWING.
 const watchdog=setTimeout(finish,2400);
 const step=t=>{
  if(finished||G!==match)return;
  if(start===null)start=t;
  const frame=M.flightFrame(result,t-start);
  viewBall=frame.pos;ballTrail.push({...frame.pos});if(ballTrail.length>26)ballTrail.shift();
  safeDraw(null,result.path);
  if(!frame.done)anim=requestAnimationFrame(step);
  else finish();
 };
 anim=requestAnimationFrame(step);
}
function afterShot(){
 if(!G||G.settled)return;
 if(G.shootout){finishShootout();return;}
 const turn=M.nextTurn(G.hole,G.you,G.rivalS,G.last);
 if(!turn){endHole();return;}
 if(turn==='rival')rivalTurn();
 else{setupShot();status(`Your shot — ${currentDist(G.you)} yd to pin, ${M.surfaceAt(G.hole,G.you.pos)}.`);}
}
function applyShot(side,shot){
 side.strokes=M.nextStrokes(side.strokes,shot.penalty);side.pos=shot.end;side.holed=shot.holed;
}
function rivalTurn(){
 G.phase='rival';status(`${G.rival} is playing…`);renderPlay();
 later(()=>{
  const rng=M.mulberry(G.seed+=7919);
  const shot=M.aiShot({hole:G.hole,from:G.rivalS.pos,skill:G.tour.skill,wind:G.wind,rng}).result;
  swingSnd(.7);animateShot(shot,'rival',()=>{
   applyShot(G.rivalS,shot);G.last='rival';
   if(shot.holed)holeSnd();
   status(`${G.rival}: ${shot.grade.toLowerCase()} — ${shot.holed?'holed!':Math.round(shot.distToPin)+' yd left'}${shot.note?' · '+shot.note:''}`);
   renderPlay();later(afterShot);
  });
 });
}
function endHole(){
 const winner=M.holeWinner(G.you,G.rivalS);
 if(winner==='tie'){
  G.shootout=true;const tee={x:G.hole.length*.55,y:M.fairwayY(G.hole,G.hole.length*.55)};
  // Preserve the original hole strokes and holed flags. Shootout balls are separate.
  G.shootoutYou={pos:{...tee},strokes:0,holed:false};
  G.shootoutRival={pos:{...tee},strokes:0,holed:false};
  setupShot();status('Tied hole! Closest-to-pin shootout — one shot each.');return;
 }
 settle(winner);
}
function finishShootout(){
 G.phase='rival';renderPlay();status(`${G.rival} is taking the shootout shot…`);
 const rng=M.mulberry(G.seed+=104729);
 const rs=M.aiShot({hole:G.hole,from:G.shootoutRival.pos,skill:G.tour.skill,wind:G.wind,rng}).result;
 animateShot(rs,'rival',()=>{
  applyShot(G.shootoutRival,rs);const youD=dist(G.shootoutYou.pos,M.pinOf(G.hole));
  status(`Shootout: you ${youD.toFixed(1)} yd, ${G.rival} ${rs.distToPin.toFixed(1)} yd.`);
  settle(youD<=rs.distToPin?'you':'rival',{you:youD,rival:rs.distToPin});
 });
}
function settle(winner,shootout=null){
 if(G.settled)return;G.settled=true;G.phase='finished';
 const r=M.settleMatch(save,G.tour,{winner,you:G.you,rival:G.rivalS,shootout},G.hole);
 if(r.ok){save=r.save;persist()}
 if(winner==='you')winSnd();
 $('.gf-dialog-title').textContent=winner==='you'?'🏆 HOLE WON!':'Hole lost';
 $('.gf-dialog-copy').textContent=`You ${G.you.strokes} · ${G.rival} ${G.rivalS.strokes} (par ${G.hole.par})${shootout?` · shootout ${shootout.you.toFixed(1)} vs ${shootout.rival.toFixed(1)} yd`:''}. ${r.ok?`${r.net>=0?'+':''}${r.net} coins net, ${r.trophies>=0?'+':''}${r.trophies} trophies. Balance ${save.coins} coins, ${save.trophies} trophies.`:'Entry could not be taken.'}`;
 $('.gf-overlay').hidden=false;renderPlay();
}
function startNeedle(){
 if(!canAim()||playerBall().holed)return;
 G.phase='needle';drag=null;
 const match=G,n={t0:null,pos:0};needle=n;const el=$('.gf-needle');el.hidden=false;el.style.left='0%';
 const step=t=>{
  if(G!==match||needle!==n)return;
  if(n.t0===null)n.t0=t;
  n.pos=M.needlePosition(t-n.t0);el.style.left=(n.pos*100)+'%';anim=requestAnimationFrame(step);
 };
 anim=requestAnimationFrame(step);renderPlay();status('Stop the needle in the green timing zone!');
}
function stopNeedle(){
 if(!G||G.phase!=='needle'||!needle)return;
 const timing=(needle.pos-.5)*2;cancelNeedle();
 const result=M.simulateShot({hole:G.hole,from:playerBall().pos,aim:G.aim,power:G.power,timing,club:G.club,save,wind:G.wind,spin:G.spin});
 swingSnd(G.power);status(`${result.grade}!`);
 animateShot(result,'you',()=>{
  applyShot(playerBall(),result);G.last='you';
  if(result.holed)holeSnd();
  status(`${result.grade} — ${result.holed?'holed!':Math.round(result.distToPin)+' yd left'}${result.note?' · '+result.note:''}`);
  renderPlay();later(afterShot);
 });
}
panel.addEventListener('click',e=>{
 const b=e.target.closest('[data-gf]');if(!b)return;const a=b.dataset.gf;
 if(a==='home')goHome();else if(a==='menu'){cancelMatch();show('menu','tours')}
 else if(a==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted))}catch{}document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:{muted}}));soundLabels()}
 else if(a==='swing'){needle?stopNeedle():startNeedle()}
 else if(a==='again'&&G?.settled){const id=G.tour.id;if(save.coins>=G.tour.entry)startMatch(id);else{cancelMatch();show('menu','tours')}}
});
card.onclick=()=>{cancelMatch();show('menu');try{const h=JSON.parse(localStorage.getItem('jd-home-v1')||'{}');h.lastGame='golf';localStorage.setItem('jd-home-v1',JSON.stringify(h))}catch{}};
canvas.addEventListener('pointerdown',e=>{if(G?.phase==='needle'){stopNeedle();return}if(!canAim()||drag)return;
 const rect=canvas.getBoundingClientRect(),cx=(e.clientX-rect.left)/rect.width*canvas.width,cy=(e.clientY-rect.top)/rect.height*canvas.height;
 if(Math.hypot(cx-BALL_SCREEN.x,cy-BALL_SCREEN.y)>120){status('Pull back on the ball itself ⬇');return}
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,curX:e.clientX,curY:e.clientY,power:G.power,aim:G.aim};canvas.setPointerCapture(e.pointerId);safeDraw()});
canvas.addEventListener('pointermove',e=>{if(!canAim()||drag?.id!==e.pointerId)return;drag.curX=e.clientX;drag.curY=e.clientY;
 const rect=canvas.getBoundingClientRect(),sx=canvas.width/rect.width,sy=canvas.height/rect.height;
 const shot=M.pullToShot((e.clientX-drag.x)*sx,(e.clientY-drag.y)*sy,drag.power,drag.aim,G.club);
 G.power=shot.power;G.aim=shot.aim;renderPlay()});
canvas.addEventListener('pointerup',e=>{if(canAim()&&drag?.id===e.pointerId){const pulled=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);drag=null;
 if(pulled<14){status('Pull the ball back further, then release.');safeDraw();return}startNeedle()}});
canvas.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId){drag=null;safeDraw()}});
panel.addEventListener('keydown',e=>{if(!G||$('.gf-play').hidden||panel.classList.contains('hide'))return;
 if(e.code==='Space'){e.preventDefault();needle?stopNeedle():startNeedle();return}
 if(!canAim())return;
 if(e.code==='ArrowLeft')G.aim=M.clamp(G.aim-.015,-.35,.35);
 else if(e.code==='ArrowRight')G.aim=M.clamp(G.aim+.015,-.35,.35);
 else if(e.code==='ArrowUp')G.power=M.clamp(G.power+.01,M.minShotPower(G.club),M.MAX_SHOT_POWER);
 else if(e.code==='ArrowDown')G.power=M.clamp(G.power-.01,M.minShotPower(G.club),M.MAX_SHOT_POWER);
 else return;e.preventDefault();renderPlay()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&G?.phase==='needle'){cancelNeedle();G.phase='aim';renderPlay();status('Swing paused — press SWING when ready.');}if(document.hidden&&drag){drag=null;if(G)safeDraw();}});
soundLabels();
