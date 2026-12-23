const asset=name=>{const u=new URL(name,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const M=await import(asset('pub-model.mjs'));
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('pub-tycoon.css');document.head.appendChild(css);

let save=M.normaliseSave(),storageNote='',active=false,tab='serve',timer=0,lastTick=0,saveDirty=false;
let muted=false,audioCtx=null,masterGain=null;
try{muted=localStorage.getItem('jd-sound-muted')==='true'}catch{}
try{save=M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY)||'null'))}
catch{storageNote='Browser save unavailable; progress lasts this session only.'}
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Europe/London'});
const offline=M.offlineEarnings(save); // before daily: yesterday's takings don't fill today's goal
M.ensureDaily(save,today());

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
function tone(freq,{dur=.1,type='triangle',gain=.35,delay=0}={}){
 const ctx=ensureAudio();if(!ctx)return;
 try{const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(masterGain);o.start(t);o.stop(t+dur+.02)}catch{}
}
const clink=()=>{tone(1900+Math.random()*700,{dur:.07,type:'sine',gain:.16});tone(880,{dur:.09,gain:.12,delay:.02})};
const buySound=()=>{[660,880,1320].forEach((f,i)=>tone(f,{dur:.12,gain:.25,delay:i*.06}))};
const eventSound=()=>{[523,659,784,1046,1318].forEach((f,i)=>tone(f,{dur:.16,gain:.28,delay:i*.08}))};

const panel=document.createElement('section');panel.id='pub';panel.className='screen hide';
panel.innerHTML=`<header><button class="pub-btn" data-pub="home">‹ JD GAMES</button><b>IDLE PUB TYCOON</b>
 <button class="pub-btn" data-pub="sound"></button></header>
 <div class="pub-wrap">
  <div class="pub-hud">
   <div><small>CASH</small><b class="pub-cash"></b></div>
   <div><small>PER SECOND</small><b class="pub-ips"></b></div>
   <div><small>REPUTATION</small><b class="pub-rep"></b></div>
   <div><small>VENUE</small><b class="pub-venue"></b></div>
  </div>
  <div class="pub-scene" aria-hidden="true">
   <div class="pub-lights"><i></i><i></i><i></i><i></i><i></i></div>
   <div class="pub-sign">THE JD ARMS</div>
   <div class="pub-shelves"><span>🍾</span><span>🥃</span><span>🍷</span><span>🍾</span><span>🥂</span><span>🍸</span></div>
   <div class="pub-patrons"></div>
   <div class="pub-bar"><span class="pub-taps">🍺 🍻 🍎 🍹</span></div>
   <div class="pub-floaters"></div>
   <div class="pub-event-banner" hidden></div>
  </div>
  <button class="pub-serve" data-pub="serve">SERVE <span class="pub-tapval"></span></button>
  <p class="pub-status" role="status" aria-live="polite"></p>
  <div class="pub-daily"></div>
  <nav class="pub-tabs">${[['serve','🍺 Serve'],['staff','🧑‍🤝‍🧑 Staff'],['stock','📦 Stock'],['events','🎉 Events'],['upgrades','✨ Upgrades']]
    .map(([id,label])=>`<button data-tab="${id}">${label}</button>`).join('')}</nav>
  <div class="pub-list"></div>
  <p class="pub-note">Progress saves on this browser. Staff keep earning while you're away — offline takings are half rate, capped at 8 hours. Sound toggle is shared with the other JD games.</p>
  <p class="pub-storage" role="status"></p>
 </div>
 <div class="pub-overlay" hidden><div class="pub-modal" role="dialog" aria-modal="true">
  <h2 class="pub-modal-title"></h2><p class="pub-modal-copy"></p>
  <div class="pub-modal-actions"></div></div></div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s);

const card=document.createElement('button');card.className='card play pub-card';card.id='pub-card';
card.innerHTML=`<div class="pub-card-art" aria-hidden="true">🍺</div><small>05 / IDLE TYCOON</small><h2>PUB TYCOON</h2><p>SERVE • HIRE • EXPAND</p><strong>PLAY NOW →</strong>`;
const slot=document.querySelector('#pub-slot');
if(slot)slot.replaceWith(card);else document.querySelector('#home .games')?.appendChild(card);
card.onclick=()=>{window.showMenu();active=true;window.show('pub');start();maybeOffline()};

function persist(){try{localStorage.setItem(M.SAVE_KEY,JSON.stringify(save));saveDirty=false}
 catch{storageNote='Save unavailable. Progress is kept for this session only.'}}
persist(); // checkpoint offline credit once, before any second tab
function renderSound(){$('[data-pub="sound"]').textContent=muted?'SOUND (ALL GAMES): OFF':'SOUND (ALL GAMES): ON'}
document.addEventListener('jd:sound-muted',e=>{muted=!!e.detail;renderSound()});
const patrons=['🧔','👩','🧑','👴','👱‍♀️','🧕','👨','👵'];
function renderScene(){
 const heads=Math.min(8,2+Object.values(save.staff).reduce((a,b)=>a+b,0));
 $('.pub-patrons').innerHTML=Array.from({length:heads},(_,i)=>
  `<span style="animation-delay:${(i%5)*.35}s">${patrons[i%patrons.length]}</span>`).join('');
}
function row({icon,title,sub,btn,disabled,action}){
 return `<div class="pub-row"><span class="pub-row-icon">${icon}</span>
  <span class="pub-row-main"><b>${title}</b><small>${sub}</small></span>
  <button class="pub-btn primary" data-act="${action}" ${disabled?'disabled':''}>${btn}</button></div>`;
}
function renderList(){
 const now=Date.now();let html='';
 if(tab==='serve'){
  html=`<p class="pub-copy">Tap SERVE to pull a ${M.bestDrink(save).name} for ${M.fmt(M.tapValue(save,now))}.
   Hire staff and they earn while you watch. ${M.stockFactor(save)<1?'<b class="pub-warn">⚠ Cellar empty — trade is throttled to 25%. Restock!</b>':''}</p>`
   +M.DRINKS.filter(d=>save.drinks[d.id]).map(d=>row({icon:d.icon,title:d.name,
     sub:`${M.fmt(d.price)} a serve · stock ${Math.floor(save.stock[d.id]||0)}`,
     btn:`RESTOCK ${Math.min(500,Math.floor(save.cash/d.stockCost))||500} · ${M.fmt(Math.min(500,Math.floor(save.cash/d.stockCost)||500)*d.stockCost)}`,disabled:save.cash<d.stockCost,action:`restock:${d.id}`})).join('');
 }else if(tab==='staff'){
  html=M.STAFF.map(st=>row({icon:st.icon,title:`${st.name} × ${save.staff[st.id]||0}`,
   sub:`${st.blurb} +${M.fmt(st.rate)}/s each`,btn:`HIRE · ${M.fmt(M.staffCost(save,st.id))}`,
   disabled:save.cash<M.staffCost(save,st.id),action:`staff:${st.id}`})).join('');
 }else if(tab==='stock'){
  html=M.DRINKS.map(d=>save.drinks[d.id]
   ?row({icon:d.icon,title:d.name,sub:`${M.fmt(d.price)} a serve · stock ${Math.floor(save.stock[d.id]||0)} · restock ${M.fmt(d.stockCost)}/unit`,
     btn:`RESTOCK ${Math.min(500,Math.floor(save.cash/d.stockCost))||500} · ${M.fmt(Math.min(500,Math.floor(save.cash/d.stockCost)||500)*d.stockCost)}`,disabled:save.cash<d.stockCost,action:`restock:${d.id}`})
   :row({icon:'🔒',title:d.name,sub:`Unlock for ${M.fmt(d.price)} serves and +3 reputation`,
     btn:`UNLOCK · ${M.fmt(d.unlock)}`,disabled:save.cash<d.unlock,action:`drink:${d.id}`})).join('');
 }else if(tab==='events'){
  const cool=Math.max(0,Math.ceil((save.eventCooldownUntil-now)/1000));
  html=M.EVENTS.map(e=>row({icon:e.icon,title:e.name,
   sub:`×${e.mult} earnings for ${e.duration}s · +${e.rep} reputation`,
   btn:save.event?'EVENT RUNNING':cool>0&&now<save.eventCooldownUntil?`COOLDOWN ${cool}s`:`RUN · ${M.fmt(e.cost)}`,
   disabled:!!save.event||now<save.eventCooldownUntil||save.cash<e.cost,action:`event:${e.id}`})).join('')
   +`<p class="pub-copy">Events stack with everything. Live Sport on a stocked cellar with a full team is the big earner.</p>`;
 }else{
  html=M.UPGRADES.map(u=>row({icon:u.icon,title:u.name,sub:u.blurb,
   btn:save.upgrades[u.id]?'✅ DONE':`BUY · ${M.fmt(u.cost)}`,
   disabled:!!save.upgrades[u.id]||save.cash<u.cost,action:`upgrade:${u.id}`})).join('')
   +row({icon:'🏠',title:`Open Venue ${save.venues+1} (prestige)`,
     sub:`Earn ${M.fmt(M.PRESTIGE_AT)} this run (${M.fmt(save.runLifetime)} so far). Resets cash/staff/upgrades, keeps ★ stars — each +25% forever.`,
     btn:M.canPrestige(save)?'OPEN IT ⭐':'LOCKED',disabled:!M.canPrestige(save),action:'prestige'});
 }
 const listEl=$('.pub-list'),tmp=document.createElement('div');tmp.innerHTML=html;
 const oldBtns=[...listEl.querySelectorAll('[data-act]')],newBtns=[...tmp.querySelectorAll('[data-act]')];
 if(oldBtns.length&&oldBtns.length===newBtns.length&&oldBtns.every((b,i)=>b.dataset.act===newBtns[i].dataset.act)){
  // Update in place: replacing nodes every 250ms eats taps and focus.
  const oldRows=[...listEl.children],newRows=[...tmp.children];
  oldRows.forEach((r,i)=>{if(newRows[i]&&r.className===newRows[i].className&&r.tagName===newRows[i].tagName){
   const ob=r.querySelector('[data-act]'),nb=newRows[i].querySelector('[data-act]');
   const ot=r.querySelector('.pub-row-main'),nt=newRows[i].querySelector('.pub-row-main');
   if(ot&&nt)ot.innerHTML=nt.innerHTML;else if(r.tagName==='P')r.innerHTML=newRows[i].innerHTML;
   if(ob&&nb){ob.textContent=nb.textContent;ob.disabled=nb.disabled}
  }});
 }else listEl.innerHTML=html;
 panel.querySelectorAll('.pub-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
}
function render(){
 const now=Date.now();
 $('.pub-cash').textContent=M.fmt(save.cash);
 $('.pub-ips').textContent=M.fmt(M.incomePerSecond(save,now))+'/s';
 $('.pub-rep').textContent='⭐'.repeat(Math.max(1,Math.round(save.reputation/20)))+` ${Math.round(save.reputation)}`;
 $('.pub-venue').textContent=`#${save.venues}${save.stars?` · ${save.stars}★`:''}`;
 $('.pub-tapval').textContent='· '+M.fmt(M.tapValue(save,now));
 const banner=$('.pub-event-banner');
 if(save.event){const e=M.EVENTS.find(x=>x.id===save.event.id);
  banner.hidden=false;banner.textContent=`${e.icon} ${e.name.toUpperCase()} ×${e.mult} — ${Math.max(0,Math.ceil((save.event.until-now)/1000))}s`;
 }else banner.hidden=true;
 const d=save.daily,pct=d.target>0?Math.min(100,Math.round(d.progress/d.target*100)):0;
 const dailyEl=$('.pub-daily');
 if(!dailyEl.querySelector('[data-act="daily"]')&&!dailyEl.dataset.built){
  dailyEl.dataset.built='1';
  dailyEl.innerHTML=`<span></span><i><em></em></i><button class="pub-btn" data-act="daily"></button><b hidden>✅ Claimed</b>`;
 }
 dailyEl.querySelector('span').textContent=`📅 Daily goal (UK day): earn ${M.fmt(d.target)} — ${pct}%`;
 dailyEl.querySelector('em').style.width=`${pct}%`;
 const claimBtn=dailyEl.querySelector('[data-act="daily"]');
 claimBtn.hidden=d.claimed;claimBtn.disabled=d.progress<d.target;
 claimBtn.textContent=`CLAIM ${M.fmt(M.dailyReward(save))}`;
 dailyEl.querySelector('b').hidden=!d.claimed;
 $('.pub-storage').textContent=storageNote;
 renderList();
}
function floater(text){
 const el=document.createElement('span');el.textContent=text;
 el.style.left=(18+Math.random()*64)+'%';
 $('.pub-floaters').appendChild(el);setTimeout(()=>el.remove(),1100);
}
function modal(title,copy,buttons){
 $('.pub-modal-title').textContent=title;$('.pub-modal-copy').textContent=copy;
 $('.pub-modal-actions').innerHTML=buttons.map(([id,label])=>
  `<button class="pub-btn primary" data-modal="${id}">${label}</button>`).join('');
 $('.pub-overlay').hidden=false;
 $('.pub-modal-actions button')?.focus({preventScroll:true});
}
let offlineShown=false;
function maybeOffline(){
 if(offlineShown||offline.gained<1)return;offlineShown=true;
 modal('🍺 While you were away',
  `Your team kept the tills ringing: ${M.fmt(offline.gained)} in offline takings${offline.capped?' (capped at 8 hours)':''}${offline.throttled?' — cellar ran dry, idle trade throttled to 5%':''}. Stock used: ${Math.floor(offline.stockUsed||0)} units.`,
  [['ok','Lovely, thanks']]);
}
function start(){
 renderSound();renderScene();render();lastTick=performance.now();
 clearInterval(timer);
 timer=setInterval(()=>{
  if(!active)return;
  const nowMs=performance.now(),dt=(nowMs-lastTick)/1000;lastTick=nowMs;
  M.ensureDaily(save,today());
  if(M.tick(save,dt)>0)saveDirty=true;
  render();
  if(saveDirty&&Math.random()<.2)persist();
 },250);
}
function stop(){active=false;clearInterval(timer);persist()}
panel.addEventListener('click',e=>{
 const tabBtn=e.target.closest('[data-tab]');
 if(tabBtn){tab=tabBtn.dataset.tab;render();return}
 const modalBtn=e.target.closest('[data-modal]');
 if(modalBtn){
  if(modalBtn.dataset.modal==='prestige-yes'){
   const stars=M.prestige(save);
   if(stars){eventSound();renderScene();
    $('.pub-status').textContent=`🏠 Venue ${save.venues} open! +${stars}★ — every earning boosted.`}
  }
  $('.pub-overlay').hidden=true;persist();render();return;
 }
 const act=e.target.closest('[data-act]')?.dataset.act;
 if(act){
  const [kind,id]=act.split(':');let ok=false;
  if(kind==='staff')ok=M.buyStaff(save,id);
  else if(kind==='drink')ok=M.unlockDrink(save,id);
  else if(kind==='restock')ok=!!M.restock(save,id,500);
  else if(kind==='upgrade')ok=M.buyUpgrade(save,id);
  else if(kind==='event'){ok=M.startEvent(save,id);if(ok)eventSound()}
  else if(kind==='daily'){const r=M.claimDaily(save);ok=r>0;
   if(ok)$('.pub-status').textContent=`📅 Daily goal claimed: ${M.fmt(r)}!`}
  else if(kind==='prestige'){
   modal('🏠 Open a new venue?',
    `Earn +${M.prestigeStars(save)}★ (each +25% forever). Resets: cash, staff, drinks, stock (back to 60 lager), upgrades, active event. Keeps: stars, lifetime, serves, daily goal/claim, event cooldown. Reputation becomes ${Math.round(Math.min(100,25+save.reputation*.25))}.`,
    [['prestige-yes','Open it ⭐'],['cancel','Not yet']]);return;
  }
  if(ok){if(kind!=='event')buySound();renderScene();persist();render()}
  return;
 }
 const id=e.target.closest('[data-pub]')?.dataset.pub;
 if(id==='home'){stop();window.show('home')}
 else if(id==='sound'){muted=!muted;try{localStorage.setItem('jd-sound-muted',String(muted));document.dispatchEvent(new CustomEvent('jd:sound-muted',{detail:muted}))}catch{}
  if(muted&&audioCtx)audioCtx.suspend();if(!muted)ensureAudio();renderSound()}
 else if(id==='serve'){
  const v=M.tapServe(save);clink();floater('+'+M.fmt(v));
  $('.pub-status').textContent=M.stockFactor(save)<1?'⚠ Cellar empty — restock to earn full price!':'';
  saveDirty=true;render();
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)persist()});
window.addEventListener('storage',e=>{if(e.key===M.SAVE_KEY&&e.newValue){try{save=M.normaliseSave(JSON.parse(e.newValue));renderScene();render()}catch{}}});
window.addEventListener('pagehide',persist);
