const asset=n=>{const u=new URL(n,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('golf-model.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('golf.css');document.head.appendChild(css);
let save=M.normaliseSave(),muted=false,audioCtx=null,master=null,shopTab='clubs';
try{muted=localStorage.getItem('jd-sound-muted')==='true'}catch{}
try{save=M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY)||'null'))}catch{}
const persist=()=>{try{localStorage.setItem(M.SAVE_KEY,JSON.stringify(save))}catch{}};
function tone(f,d=.15,type='triangle',g=.25,delay=0){if(muted)return;try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();master??=(()=>{const m=audioCtx.createGain();m.gain.value=.25;const c=audioCtx.createDynamicsCompressor();m.connect(c);c.connect(audioCtx.destination);return m})();if(audioCtx.state==='suspended')audioCtx.resume();const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),gn=audioCtx.createGain();o.type=type;o.frequency.value=f;gn.gain.setValueAtTime(g,t);gn.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(gn);gn.connect(master);o.start(t);o.stop(t+d+.02)}catch{}}
const swingSnd=p=>tone(300+p*500,.18,'sine',.2),holeSnd=()=>{[659,784,1046].forEach((f,i)=>tone(f,.25,'triangle',.3,i*.1))},winSnd=()=>{[523,659,784,1046].forEach((f,i)=>tone(f,.3,'triangle',.3,i*.11))};

const panel=document.createElement('section');panel.id='golf';panel.className='screen hide';
panel.innerHTML=`<header><button class="gf-btn" data-gf="home">‹ JD GAMES</button><b>JD GOLF</b><span class="gf-eyebrow">10 / TOUR</span></header>
<div class="gf-menu"><p class="gf-eyebrow">1V1 HOLES · TIE = CLOSEST TO PIN</p><h1>JD<br><em>GOLF</em></h1>
<p class="gf-copy">Pull back to set power, aim with the guide, release and stop the needle in the white ring. Wind, spin, bunkers, water and trees all count. Win tour holes for coins and trophies, then upgrade every club in your bag plus gloves, shoes, hat, shirt, bag and balls — equipment raises your player attributes. Everything is earnable by playing, no paywall.</p>
<p class="gf-record"></p><div class="gf-attrs"></div><div class="gf-tours"></div>
<div class="gf-tabs"><button class="gf-btn" data-tab="clubs">🏌️ CLUB SHOP</button><button class="gf-btn" data-tab="equipment">🧤 EQUIPMENT</button><button class="gf-btn" data-gf="sound"></button></div>
<div class="gf-shop-grid"></div>
<p class="gf-note">Attributes: shoes = power, glove = accuracy, shirt = spin, balls = putting, hat = wind resistance, bag = guide length. Club tiers add power/accuracy/guide/spin for that club. Guide shows the perfect-timing flight; needle error bends the shot. Progress saves in this browser.</p></div>
<div class="gf-play" hidden><div class="gf-top"><button class="gf-btn" data-gf="menu">‹ TOURS</button><span class="gf-round"></span><button class="gf-btn" data-gf="sound"></button></div>
<div class="gf-score"><div><small>YOU</small><br><b class="gf-you">0</b><br><span class="gf-you-dist"></span></div><div><small class="gf-hole-name"></small><br><b class="gf-wind"></b><br><span class="gf-turn"></span></div><div><small class="gf-rival-name">RIVAL</small><br><b class="gf-rival">0</b><br><span class="gf-rival-dist"></span></div></div>
<p class="gf-status" role="status" aria-live="polite"></p>
<div class="gf-stage"><canvas width="1100" height="560" tabindex="0" role="application" aria-label="Golf hole. Drag back to set power, move sideways to aim, release then tap to stop the timing needle in the ring. Arrow keys aim and set power, Space starts and stops the swing."></canvas>
<div class="gf-overlay" hidden><div class="gf-modal"><h2 class="gf-dialog-title"></h2><p class="gf-dialog-copy"></p><button class="gf-btn primary" data-gf="again">PLAY AGAIN</button> <button class="gf-btn" data-gf="menu">TOURS</button></div></div></div>
<div class="gf-meter" aria-hidden="true"><i class="gf-power-fill"></i><div class="gf-ring"></div><div class="gf-needle" hidden></div></div>
<div class="gf-controls"><div><div class="gf-clubs"></div><div class="gf-spin" style="margin-top:8px"><span>Spin:</span></div></div>
<button class="gf-btn primary" data-gf="swing" style="font-size:20px;padding:16px 24px">SWING</button></div>
<p class="gf-note">Drag back on the course = power, sideways = aim · release, then tap/SWING to stop needle in ring · ←→ aim, ↑↓ power, Space swing/stop. Overpower (red) sprays if timing is off.</p></div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d');
const card=document.createElement('button');card.className='card play gf-card';card.id='golf-card';
card.innerHTML=`<div style="font-size:74px;line-height:145px;text-align:center">⛳</div><small>10 / TOUR GOLF</small><h2>JD GOLF</h2><p>1V1 HOLES • CLUB SHOP</p><strong>PLAY NOW →</strong>`;
const slot=document.getElementById('golf-slot');if(slot)slot.replaceWith(card);else document.querySelector('.games')?.appendChild(card);

let G=null,anim=null,drag=null,needle=null;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function show(id){document.querySelectorAll('.screen').forEach(x=>x.classList.add('hide'));panel.classList.remove('hide');
 $('.gf-menu').hidden=id!=='menu';$('.gf-play').hidden=id!=='play';if(id==='menu')renderMenu();}
function goHome(){panel.classList.add('hide');document.getElementById('home')?.classList.remove('hide');cancelAnimationFrame(anim);needle=null}
function soundLabels(){panel.querySelectorAll('[data-gf="sound"]').forEach(b=>b.textContent=muted?'🔇 SOUND OFF':'🔊 SOUND ON')}
document.addEventListener('jd:sound-muted',e=>{muted=!!e.detail?.muted;soundLabels()});
function renderMenu(){
 $('.gf-record').innerHTML=`<b>${save.coins.toLocaleString()} coins</b> · 🏆 ${save.trophies} trophies · ${save.stats.wins}W–${save.stats.losses}L${save.stats.best?` · best hole ${save.stats.best}`:''} · ${save.stats.birdies} birdies`;
 const a=M.attributes(save),labels={power:'💪 Power (shoes)',accuracy:'🎯 Accuracy (glove)',spin:'🌀 Spin (shirt)',putting:'🕳️ Putting (balls)',wind:'🌬️ Wind resist (hat)',guide:'🧭 Guide (bag)'};
 $('.gf-attrs').innerHTML=Object.entries(a).map(([k,v])=>`<div class="gf-attr"><small>${labels[k]}</small><br><b>${v}</b><i><em style="width:${Math.min(100,v*2.2)}%"></em></i></div>`).join('');
 $('.gf-tours').innerHTML=M.TOURS.map(t=>{const locked=save.trophies<t.unlock,afford=save.coins>=t.entry;
  return `<button class="gf-tour" data-tour="${t.id}" ${locked||!afford?'disabled':''}><small>${t.icon} ${locked?`🔒 ${t.unlock} TROPHIES`:`ENTRY ${t.entry} COINS`}</small><b>${t.name}</b><span>Win ${t.prize} coins + ${t.trophies} trophies · rival skill ${Math.round(t.skill*100)}% · wind up to ${t.wind} mph · ${save.tourWins[t.id]} wins${!afford&&!locked?' · need coins — Lakes is free':''}</span></button>`}).join('');
 panel.querySelectorAll('[data-tour]').forEach(b=>b.onclick=()=>startMatch(b.dataset.tour));
 panel.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('on',b.dataset.tab===shopTab);b.onclick=()=>{shopTab=b.dataset.tab;renderMenu()}});
 const grid=$('.gf-shop-grid');
 if(shopTab==='clubs'){
  grid.innerHTML=M.CLUB_TYPES.map(c=>{const owned=save.clubs[c.id],next=owned+1,cs=M.clubStats(save,c.id);
   return `<div class="gf-item"><small>${c.icon} ${c.name.toUpperCase()} · ${cs.tier}</small><b>${Math.round(cs.carry)} yd</b><span>Accuracy ${Math.round(cs.accuracy*100)}% · Guide ${Math.round(cs.guide*100)}% · Spin ${Math.round(cs.spin*100)}%</span><br><br>
   ${M.CLUB_TIERS.map((t,i)=>i===0?'':`<button class="gf-btn" data-club="${c.id}:${i}" ${i>owned+1||(i===next&&save.coins<t.cost)?'disabled':''}>${i<=owned?(save.equippedClubs[c.id]===i?'✓ Equipped':'Equip '+t.name):`Buy ${t.name} · ${t.cost}`}</button>`).join(' ')}</div>`}).join('');
  grid.querySelectorAll('[data-club]').forEach(b=>b.onclick=()=>{const [id,tier]=b.dataset.club.split(':');const r=M.buyClub(save,id,+tier);if(r.ok){save=r.save;persist();tone(880,.15)}renderMenu()});
 }else{
  grid.innerHTML=M.EQUIPMENT.map(e=>{const owned=save.equipment[e.slot],next=owned+1;
   return `<div class="gf-item"><small>${e.icon} ${e.name.toUpperCase()} → ${e.attr.toUpperCase()}</small><b>${e.tiers[owned][0]}</b><span>+${e.tiers[owned][2]} ${e.attr}${next<e.tiers.length?` · next +${e.tiers[next][2]}`:' · maxed'}</span><br><br>
   ${next<e.tiers.length?`<button class="gf-btn" data-equip="${e.slot}:${next}" ${save.coins<e.tiers[next][1]?'disabled':''}>Buy ${e.tiers[next][0]} · ${e.tiers[next][1]} coins</button>`:'<b>MAX</b>'}</div>`}).join('');
  grid.querySelectorAll('[data-equip]').forEach(b=>b.onclick=()=>{const [slot,tier]=b.dataset.equip.split(':');const r=M.buyEquipment(save,slot,+tier);if(r.ok){save=r.save;persist();tone(880,.15)}renderMenu()});
 }
 soundLabels();
}
function startMatch(tourId){
 const tour=M.TOURS.find(t=>t.id===tourId);if(save.trophies<tour.unlock||save.coins<tour.entry)return;
 const hole=M.HOLES[Math.floor(Math.random()*M.HOLES.length)];
 const rng=M.mulberry((Math.random()*1e9)|0),wa=rng()*Math.PI*2,ws=tour.wind*(.4+rng()*.9);
 G={tour,hole,wind:{x:Math.cos(wa)*ws,y:Math.sin(wa)*ws},rival:M.RIVALS[Math.floor(Math.random()*M.RIVALS.length)],
   you:{pos:{x:0,y:0},strokes:0,holed:false},rivalS:{pos:{x:0,y:0},strokes:0,holed:false},
   aim:0,power:.8,club:'driver',spin:{x:0,y:0},busy:false,shootout:false,settled:false,seed:(Math.random()*1e9)|0};
 $('.gf-overlay').hidden=true;show('play');setupShot();status(`You tee off vs ${G.rival}. Pull back, aim, release, stop needle in ring.`);
}
function status(t){$('.gf-status').textContent=t}
function currentDist(s){return Math.round(dist(s.pos,M.pinOf(G.hole)))}
function setupShot(){
 const d=dist(G.you.pos,M.pinOf(G.hole));
 G.club=M.recommendClub(save,d,M.surfaceAt(G.hole,G.you.pos)==='green');
 const cs=M.clubStats(save,G.club);G.power=M.clamp(d/(cs.carry*1.1),.12,1);G.aim=0;renderPlay();
}
function renderPlay(){
 if(!G)return;const pin=M.pinOf(G.hole);
 $('.gf-round').textContent=`${G.tour.icon} ${G.tour.name} · entry ${G.tour.entry} · win ${G.tour.prize}`;
 $('.gf-hole-name').textContent=`${G.hole.name} · Par ${G.hole.par} · ${G.hole.length} yd`;
 const ws=Math.hypot(G.wind.x,G.wind.y),arrow=['→','↘','↓','↙','←','↖','↑','↗'][Math.round(((Math.atan2(G.wind.y,G.wind.x)+Math.PI*2)%(Math.PI*2))/(Math.PI/4))%8];
 $('.gf-wind').textContent=`🌬️ ${ws.toFixed(0)} mph ${arrow}`;
 $('.gf-rival-name').textContent=G.rival.toUpperCase();
 $('.gf-you').textContent=G.you.strokes;$('.gf-rival').textContent=G.rivalS.strokes;
 $('.gf-you-dist').textContent=G.you.holed?'holed':currentDist(G.you)+' yd to pin';
 $('.gf-rival-dist').textContent=G.rivalS.holed?'holed':currentDist(G.rivalS)+' yd to pin';
 $('.gf-turn').textContent=G.shootout?'CLOSEST TO PIN':G.busy?'ball rolling…':'your shot';
 $('.gf-power-fill').style.width=(G.power/1.15*100)+'%';
 $('.gf-clubs').innerHTML=M.CLUB_TYPES.map(c=>`<button class="gf-btn ${G.club===c.id?'on':''}" data-clubpick="${c.id}">${c.icon} ${c.name} ${Math.round(M.clubStats(save,c.id).carry)}y</button>`).join('');
 panel.querySelectorAll('[data-clubpick]').forEach(b=>b.onclick=()=>{if(!G.busy&&!needle){G.club=b.dataset.clubpick;renderPlay()}});
 const spins=[['◀ side',-1,0],['backspin',0,1],['none',0,0],['topspin',0,-1],['side ▶',1,0]];
 $('.gf-spin').innerHTML='<span>Spin:</span>'+spins.map(([label,x,y],i)=>`<button class="gf-btn ${G.spin.x===x&&G.spin.y===y?'on':''}" data-spin="${i}">${label}</button>`).join('');
 panel.querySelectorAll('[data-spin]').forEach(b=>b.onclick=()=>{const [,x,y]=spins[+b.dataset.spin];G.spin={x,y};renderPlay()});
 $('[data-gf="swing"]').textContent=needle?'STOP IN RING!':'SWING';
 soundLabels();draw();
}
// Course transform: fit hole length across canvas with margin.
function transform(){const sx=(canvas.width-140)/(G.hole.length+70),sy=(canvas.height-150)/190;return{s:Math.min(sx,sy),ox:70,oy:canvas.height/2}}
const px=p=>{const t=transform();return{x:t.ox+p.x*t.s,y:t.oy+p.y*t.s}};
function draw(ballOverride=null,path=null){
 if(!G)return;const pin=M.pinOf(G.hole);
 const sky=ctx.createLinearGradient(0,0,0,canvas.height);sky.addColorStop(0,'#7dd3fc');sky.addColorStop(.35,'#bae6fd');sky.addColorStop(.36,'#166534');sky.addColorStop(1,'#14532d');
 ctx.fillStyle=sky;ctx.fillRect(0,0,canvas.width,canvas.height);
 // distant hills + trees
 ctx.fillStyle='#14532d88';ctx.beginPath();ctx.moveTo(0,190);for(let x=0;x<=canvas.width;x+=90)ctx.lineTo(x,150+Math.sin(x/130)*28);ctx.lineTo(canvas.width,210);ctx.lineTo(0,210);ctx.fill();
 ctx.font='34px serif';for(let i=0;i<14;i++)ctx.fillText('🌲',20+i*82,205+((i*37)%26));
 // fairway ribbon
 ctx.lineCap='round';for(const [w,col] of [[92,'#15803d'],[58,'#22c55e'],[34,'#4ade80']]){ctx.strokeStyle=col;ctx.lineWidth=w*transform().s*2.2;ctx.beginPath();for(let x=-10;x<=G.hole.length+18;x+=14){const p=px({x,y:M.fairwayY(G.hole,x)});x===-10?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y)}ctx.stroke()}
 for(const z of G.hole.hazards){const p=px(z),t=transform();ctx.fillStyle=z.type==='water'?'#0284c7':z.type==='bunker'?'#fde68a':z.type==='trees'?'#166534':'#65a30d';ctx.beginPath();ctx.ellipse(p.x,p.y,z.rx*t.s,z.ry*t.s*1.7,0,0,7);ctx.fill();if(z.type==='trees'){ctx.font='30px serif';ctx.fillText('🌲🌲',p.x-28,p.y+8)}}
 const pp=px(pin);ctx.fillStyle='#86efac';ctx.beginPath();ctx.ellipse(pp.x,pp.y,42,25,0,0,7);ctx.fill();
 ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(pp.x,pp.y);ctx.lineTo(pp.x,pp.y-52);ctx.stroke();
 ctx.fillStyle='#ef4444';ctx.beginPath();ctx.moveTo(pp.x,pp.y-52);ctx.lineTo(pp.x+30,pp.y-42);ctx.lineTo(pp.x,pp.y-32);ctx.fill();
 ctx.fillStyle='#111827';ctx.beginPath();ctx.ellipse(pp.x,pp.y,7,4,0,0,7);ctx.fill();
 // guide (perfect timing preview, length by guide attribute)
 if(!G.busy&&!G.you.holed){const preview=M.simulateShot({hole:G.hole,from:G.you.pos,aim:G.aim,power:G.power,timing:0,club:G.club,save,wind:G.wind,spin:G.spin});
  const n=Math.max(4,Math.floor(preview.path.length*preview.guide));ctx.fillStyle='#ffffffdd';
  preview.path.slice(0,n).forEach((pt,i)=>{const p=px(pt);ctx.beginPath();ctx.arc(p.x,p.y-pt.h*.55,3.5,0,7);ctx.fill()});
  const lp=px(preview.land);ctx.strokeStyle='#facc15';ctx.lineWidth=3;ctx.beginPath();ctx.arc(lp.x,lp.y,12,0,7);ctx.stroke();}
 if(path){ctx.strokeStyle='#ffffffaa';ctx.setLineDash([6,7]);ctx.beginPath();path.forEach((pt,i)=>{const p=px(pt);i?ctx.lineTo(p.x,p.y-pt.h*.55):ctx.moveTo(p.x,p.y-pt.h*.55)});ctx.stroke();ctx.setLineDash([])}
 const drawBall=(pos,col,label,h=0)=>{const p=px(pos);ctx.fillStyle='#0006';ctx.beginPath();ctx.ellipse(p.x,p.y+4,9,4,0,0,7);ctx.fill();ctx.fillStyle=col;ctx.beginPath();ctx.arc(p.x,p.y-h,9,0,7);ctx.fill();ctx.fillStyle='#111';ctx.font='bold 11px Arial';ctx.textAlign='center';ctx.fillText(label,p.x,p.y-h-14)};
 drawBall(G.rivalS.pos,'#fca5a5','RIVAL');
 drawBall(ballOverride||G.you.pos,'#fff','YOU',ballOverride?.h||0);
 ctx.textAlign='left';
}
function animateShot(result,who,done){
 G.busy=true;renderPlay();const start=performance.now(),dur=1250;
 const step=t=>{const k=Math.min(1,(t-start)/dur),idx=Math.min(result.path.length-1,Math.floor(k*(result.path.length-1))),pt=result.path[idx];
  if(k<.82)draw(who==='you'?{...pt,h:pt.h*.55}:null,result.path.slice(0,idx+1));
  else{const rk=(k-.82)/.18,pos={x:result.land.x+(result.end.x-result.land.x)*rk,y:result.land.y+(result.end.y-result.land.y)*rk};draw(who==='you'?pos:null,result.path)}
  if(who==='rival'){const savePos=G.rivalS.pos;G.rivalS.pos=k<.82?pt:result.end;draw(null,result.path);G.rivalS.pos=savePos}
  if(k<1)anim=requestAnimationFrame(step);else{G.busy=false;done()}};
 anim=requestAnimationFrame(step);
}
function afterShot(){
 const pin=M.pinOf(G.hole);
 if(G.shootout){finishShootout();return}
 const youDone=G.you.holed||G.you.strokes>=8,rivalDone=G.rivalS.holed||G.rivalS.strokes>=8;
 if(youDone&&rivalDone){endHole();return}
 const dy=dist(G.you.pos,pin),dr=dist(G.rivalS.pos,pin);
 if(!rivalDone&&(youDone||dr>dy+2))rivalTurn();
 else{setupShot();status(`Your shot — ${currentDist(G.you)} yd to pin, ${M.surfaceAt(G.hole,G.you.pos)}.`)}
}
function rivalTurn(){
 status(`${G.rival} is playing…`);renderPlay();
 setTimeout(()=>{if(!G)return;const rng=M.mulberry(G.seed+=7919);
  const shot=M.aiShot({hole:G.hole,from:G.rivalS.pos,skill:G.tour.skill,wind:G.wind,rng}).result;
  swingSnd(.7);animateShot(shot,'rival',()=>{G.rivalS.strokes+=1+shot.penalty;G.rivalS.pos=shot.end;G.rivalS.holed=shot.holed;
   if(shot.holed)holeSnd();status(`${G.rival}: ${shot.grade.toLowerCase()} — ${shot.holed?'holed!':Math.round(shot.distToPin)+' yd left'}${shot.note?' · '+shot.note:''}`);renderPlay();setTimeout(afterShot,650)})},650);
}
function endHole(){
 if(G.you.strokes===G.rivalS.strokes&&!G.shootout){
  G.shootout=true;const tee={x:G.hole.length*.55,y:M.fairwayY(G.hole,G.hole.length*.55)};
  G.you.pos={...tee};G.shootoutFrom=tee;setupShot();status('Tied hole! Closest-to-pin shootout — one shot each.');return;
 }
 settle(G.you.strokes<G.rivalS.strokes?'you':'rival');
}
function finishShootout(){
 const rng=M.mulberry(G.seed+=104729);
 const rs=M.aiShot({hole:G.hole,from:G.shootoutFrom,skill:G.tour.skill,wind:G.wind,rng}).result;
 animateShot(rs,'rival',()=>{const youD=dist(G.you.pos,M.pinOf(G.hole));
  status(`Shootout: you ${youD.toFixed(1)} yd, ${G.rival} ${rs.distToPin.toFixed(1)} yd.`);
  settle(youD<=rs.distToPin?'you':'rival',{you:youD,rival:rs.distToPin})});
}
function settle(winner,shootout=null){
 if(G.settled)return;G.settled=true;
 const r=M.settleMatch(save,G.tour,{winner,you:G.you,rival:G.rivalS,shootout},G.hole);
 if(r.ok){save=r.save;persist()}
 if(winner==='you')winSnd();
 $('.gf-dialog-title').textContent=winner==='you'?'🏆 HOLE WON!':'Hole lost';
 $('.gf-dialog-copy').textContent=`You ${G.you.strokes} · ${G.rival} ${G.rivalS.strokes} (par ${G.hole.par})${shootout?` · shootout ${shootout.you.toFixed(1)} vs ${shootout.rival.toFixed(1)} yd`:''}. ${r.ok?`${r.net>=0?'+':''}${r.net} coins net, ${r.trophies>=0?'+':''}${r.trophies} trophies. Balance ${save.coins} coins, ${save.trophies} trophies.`:'Entry could not be taken.'}`;
 $('.gf-overlay').hidden=false;renderPlay();
}
function startNeedle(){
 if(!G||G.busy||needle||G.you.holed&&!G.shootout)return;
 needle={t0:performance.now()};const el=$('.gf-needle');el.hidden=false;
 const step=t=>{if(!needle)return;const k=((t-needle.t0)/1150)%2,pos=k<1?k:2-k;needle.pos=pos;el.style.left=(pos*100)+'%';anim=requestAnimationFrame(step)};
 anim=requestAnimationFrame(step);renderPlay();status('Stop the needle in the white ring!');
}
function stopNeedle(){
 if(!needle)return;const timing=(needle.pos-.5)*2;needle=null;$('.gf-needle').hidden=true;
 const result=M.simulateShot({hole:G.hole,from:G.you.pos,aim:G.aim,power:G.power,timing,club:G.club,save,wind:G.wind,spin:G.spin});
 swingSnd(G.power);status(`${result.grade}!`);
 animateShot(result,'you',()=>{G.you.strokes+=1+result.penalty;G.you.pos=result.end;G.you.holed=result.holed;
  if(result.holed)holeSnd();status(`${result.grade} — ${result.holed?'holed!':Math.round(result.distToPin)+' yd left'}${result.note?' · '+result.note:''}`);renderPlay();setTimeout(afterShot,650)});
}
panel.addEventListener('click',e=>{
 const b=e.target.closest('[data-gf]');if(!b)return;const a=b.dataset.gf;
 if(a==='home')goHome();else if(a==='menu'){cancelAnimationFrame(anim);needle=null;show('menu')}
 else if(a==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted))}catch{}document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:{muted}}));soundLabels()}
 else if(a==='swing'){needle?stopNeedle():startNeedle()}
 else if(a==='again'){const id=G.tour.id;if(save.coins>=G.tour.entry)startMatch(id);else show('menu')}
});
card.onclick=()=>{show('menu');try{const h=JSON.parse(localStorage.getItem('jd-home-v1')||'{}');h.lastGame='golf';localStorage.setItem('jd-home-v1',JSON.stringify(h))}catch{}};
canvas.addEventListener('pointerdown',e=>{if(!G||G.busy)return;if(needle){stopNeedle();return}drag={x:e.clientX,y:e.clientY,power:G.power,aim:G.aim};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag)return;G.power=M.clamp(drag.power+(e.clientY-drag.y)/240,.08,1.15);G.aim=M.clamp(drag.aim+(e.clientX-drag.x)/900,-.35,.35);renderPlay()});
canvas.addEventListener('pointerup',()=>{if(drag){drag=null;startNeedle()}});
canvas.addEventListener('pointercancel',()=>drag=null);
panel.addEventListener('keydown',e=>{if(!G||$('.gf-play').hidden)return;
 if(e.code==='ArrowLeft')G.aim=M.clamp(G.aim-.015,-.35,.35);
 else if(e.code==='ArrowRight')G.aim=M.clamp(G.aim+.015,-.35,.35);
 else if(e.code==='ArrowUp')G.power=M.clamp(G.power+.04,.08,1.15);
 else if(e.code==='ArrowDown')G.power=M.clamp(G.power-.04,.08,1.15);
 else if(e.code==='Space'){e.preventDefault();needle?stopNeedle():startNeedle();return}
 else return;e.preventDefault();renderPlay()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&needle){needle=null;$('.gf-needle').hidden=true;if(G)status('Swing paused — press SWING when ready.')}});
soundLabels();
