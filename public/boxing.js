const asset = name => { const u = new URL(name, import.meta.url); u.search = new URL(import.meta.url).search; return u.href; };
const M = await import(asset('boxing-model.mjs'));
const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = asset('boxing.css'); document.head.appendChild(css);
const panel = document.createElement('section'); panel.id = 'boxing'; panel.className = 'screen hide';
panel.innerHTML = `
<div class="bx-menu">
  <button class="bx-back" data-bx="home">‹ JD GAMES</button>
  <div class="bx-menu-content">
    <p class="bx-kicker">JD GAMES • BOXING CAREER</p>
    <h1>ROAD TO<br><em>THE BELT</em></h1>
    <p class="bx-copy">Three opponents, three fighting styles. Read the wind-up, work the body, chain clean punches and fight your way back from the canvas.</p>
    <p class="bx-record" role="status"></p>
    <div class="bx-divisions"></div>
    <button class="bx-primary" data-bx="start">ENTER THE RING →</button>
    <div class="bx-training"><div><b>Endurance training</b><small class="bx-training-desc"></small></div><button data-bx="train"></button></div>
    <details><summary>How to fight</summary><p>Slip in the indicated direction during the gold timing window (last 0.41s), or hold BLOCK to absorb some damage. Punch during recovery; body shots drain rival stamina even through guard. Alternate clean moves within 1.1s for up to a 3-hit combo. Rivals read repeated punches; vary your shots or earn a counter. Watch for feints. If knocked down, tap GET UP in the gold zone three times before ten; a second knockdown ends the bout. Three 45-second rounds; KO/TKO or damage points (+10 per knockdown) decide. A win unlocks the next bout; earn credits and train stamina recovery.</p><p>Keyboard: A/D dodge, hold S block, J/K/L punch, I body, Space get up, Esc pause. Landscape recommended. Leaving a bout forfeits unfinished progress.</p></details>
    <p class="bx-storage"></p>
  </div>
</div>
<div class="bx-match" hidden>
  <div class="bx-stage">
    <div class="bx-ring"></div><div class="bx-shade"></div>
    <img class="bx-rival" alt="" draggable="false">
    <img class="bx-gloves bx-left" alt="" draggable="false"><img class="bx-gloves bx-right" alt="" draggable="false">
    <div class="bx-vignette"></div>
    <div class="bx-hud">
      <div class="bx-fighter"><b>J. DAVIES</b><label>HEALTH <span class="bx-meter"><i data-meter="player"></i></span></label><label>STAMINA <span class="bx-meter stamina"><i data-meter="stamina"></i></span></label></div>
      <div class="bx-round"><small class="bx-round-num"></small><strong class="bx-clock"></strong><button data-bx="pause" aria-label="Pause fight">PAUSE</button></div>
      <div class="bx-fighter enemy"><b class="bx-rival-name">M. REED</b><label>HEALTH <span class="bx-meter"><i data-meter="opponent"></i></span></label><label>STAMINA <span class="bx-meter stamina"><i data-meter="enemyStamina"></i></span></label><small class="bx-enemy-state"></small></div>
    </div>
    <div class="bx-status"><b class="bx-cue"></b><div class="bx-timing"><i></i></div><small class="bx-feedback" role="status"></small><span class="bx-combo" hidden></span></div>
    <div class="bx-controls">
      <div class="bx-bank"><button data-move="left" aria-label="Dodge left">‹<small>DODGE<br>LEFT</small></button><button data-move="block" aria-label="Hold to block" aria-pressed="false">⬟<small>BLOCK</small></button><button data-move="right" aria-label="Dodge right">›<small>DODGE<br>RIGHT</small></button></div>
      <div class="bx-bank"><button data-move="jab">JAB<small>9 STA</small></button><button data-move="hook">HOOK<small>16 STA</small></button><button data-move="uppercut">UPPER<small>22 STA</small></button><button data-move="body">BODY<small>12 STA</small></button></div>
    </div>
  </div>
  <div class="bx-count" hidden><div class="bx-count-inner"><p class="bx-kicker">REFEREE COUNT</p><strong class="bx-count-number"></strong><p class="bx-count-text"></p><div class="bx-getup-meter"><i></i></div><button class="bx-primary" data-bx="getup">GET UP</button><small class="bx-getup-result"></small></div></div>
  <div class="bx-overlay" hidden><div class="bx-modal"><p class="bx-kicker"></p><h2></h2><p class="bx-result"></p><button class="bx-primary" data-bx="continue"></button><button data-bx="exit">BACK TO CAREER</button></div></div>
</div>`;
document.body.appendChild(panel);
const $ = s => panel.querySelector(s), $$ = s => [...panel.querySelectorAll(s)];
const card = document.createElement('button'); card.type = 'button'; card.className = 'card play'; card.id = 'boxing-card';
card.innerHTML = '<div class="bx-card-art" aria-hidden="true"></div><small>09 / BOXING</small><h2>ROAD TO THE BELT</h2><p>BOX • TRAIN • CHAMPION</p><strong>PLAY NOW →</strong>';
document.querySelector('#boxing-slot')?.replaceWith(card);
const poses = ['guard','windup','strike','hit'];
const rivals = Object.fromEntries(M.DIVISIONS.map(d=>[d.art,Object.fromEntries(poses.map(p=>[p,asset('boxing-art/'+(d.art==='reed'?'':d.art+'-')+p+'.webp')]))]));
const gloveLeft=asset('boxing-art/left-glove.webp'), gloveRight=asset('boxing-art/right-glove.webp');
// Preload the current opponent's four small sprite poses, not every rival.
function preloadRival(division) { for(const uri of Object.values(rivals[M.DIVISIONS[division].art])){const img=new Image();img.src=uri;} }
preloadRival(0);
$('.bx-left').src=gloveLeft;$('.bx-right').src=gloveRight;
$('.bx-ring').style.backgroundImage = `url("${asset('boxing-art/ring.webp')}")`;
card.querySelector('.bx-card-art').style.backgroundImage = `url("${asset('boxing-art/card.webp')}")`;
let save = M.normaliseSave(), selected = 0, fight = null, raf = 0, stamp = 0, paused = false, storageNote = '';
function loadSave() { try { save = M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY) || 'null')); } catch { storageNote = 'Browser save unavailable; results kept for this session.'; } }
loadSave();
function persist() { try { localStorage.setItem(M.SAVE_KEY, JSON.stringify(save)); } catch { storageNote = 'Browser save unavailable; results kept for this session.'; } }
const visible = () => !panel.classList.contains('hide');
const playing = () => visible() && fight && !paused && !['break','finished'].includes(fight.phase) && !document.hidden;
function renderMenu() {
  $('.bx-menu').hidden = false; $('.bx-match').hidden = true;
  selected = Math.min(selected, save.unlocked); preloadRival(selected);
  $('.bx-record').textContent = [`${save.wins} W`, `${save.losses} L`, `${save.draws} D`, `${save.titles} BELTS`, `${save.credits} CREDITS`].join('  •  ');
  $('.bx-divisions').innerHTML = M.DIVISIONS.map((d,i) => `<button type="button" data-division="${i}" aria-pressed="${i===selected}" ${i>save.unlocked?'disabled':''}><small>${i>save.unlocked?'LOCKED':d.venue}</small><b>${d.name}</b><span>${d.rival} · ${d.style}</span><small>${d.advice}</small></button>`).join('');
  const train = $('[data-bx="train"]'), price = 50 * (save.training + 1);
  $('.bx-training-desc').textContent = `Level ${save.training}/3 • ${(13+save.training*1.6).toFixed(1)} stamina/sec`;
  train.textContent = save.training === 3 ? 'MAX' : `TRAIN · ${price}`;
  train.disabled = save.training === 3 || save.credits < price;
  $('.bx-storage').textContent = storageNote;
}
card.onclick = () => { window.showMenu(); window.show('boxing'); selected = Math.min(save.unlocked, M.DIVISIONS.length-1); renderMenu(); };
function stop() { cancelAnimationFrame(raf); raf = 0; stamp = 0; if (fight) M.setBlock(fight,false); }
function start() {
  stop(); fight = M.createFight(selected, save.training); paused = false; preloadRival(selected);
  $('.bx-menu').hidden = true; $('.bx-match').hidden = false; $('.bx-overlay').hidden = true; $('.bx-count').hidden=true;
  render(); raf = requestAnimationFrame(tick);
}
function overlay(kind) {
  const o = $('.bx-overlay'); o.hidden = false;
  const title = o.querySelector('h2'), desc = o.querySelector('.bx-result'), action = $('[data-bx="continue"]');
  o.querySelector('.bx-kicker').textContent = M.DIVISIONS[fight.division].name.toUpperCase();
  if (kind === 'finished') {
    title.textContent = fight.result.reason.toUpperCase();
    desc.textContent = `Clean punches ${fight.landed}/${fight.thrown} · Counters ${fight.counters} · Dodges ${fight.dodges} · Best combo ${fight.bestCombo} · Knockdowns ${fight.opponentDowns}–${fight.playerDowns} · Damage ${Math.round(fight.dealt)}–${Math.round(fight.received)}${fight.result.result==='win'?' · +'+(60+fight.division*30)+' credits':''}`;
    action.textContent = 'REMATCH';
  } else if (kind === 'break') {
    title.textContent = 'ROUND ' + fight.round + ' COMPLETE'; desc.textContent = 'Recover 32 stamina before the next round.'; action.textContent = 'NEXT ROUND';
  } else {
    title.textContent = 'FIGHT PAUSED'; desc.textContent = 'Your bout is frozen. Resume when ready.'; action.textContent = 'RESUME';
  }
}
function render() {
  const s = fight; if (!s) return;
  const stage = $('.bx-stage');
  for (const k of ['player','opponent','stamina','enemyStamina']) {
    const meter = $(`[data-meter="${k}"]`); meter.style.width = Math.max(0,s[k])+'%';
    meter.parentElement.setAttribute('aria-label', k+' '+Math.ceil(s[k])+'%');
  }
  $('.bx-round-num').textContent = 'ROUND ' + s.round + ' / 3';
  const sec = Math.ceil(s.clock/1000); $('.bx-clock').textContent = '0:' + String(sec).padStart(2,'0');
  const d=M.DIVISIONS[s.division], down=s.phase==='knockdown'?s.down:null;
  $('.bx-rival-name').textContent=d.rival.toUpperCase();
  const pose=down?.side==='opponent'?'hit':s.poseUntil>s.t?'hit':s.phase==='windup'?'windup':s.phase==='strike'?'strike':'guard';
  const rival=$('.bx-rival'), uri=rivals[d.art][pose];
  if(rival.getAttribute('src')!==uri){rival.src=uri;rival.dataset.pose=pose;}
  stage.dataset.action=s.moveUntil>s.t?s.lastMove:s.block?'block':'idle';
  stage.dataset.phase=s.phase; stage.dataset.down=down?.side||'';
  stage.dataset.direction=s.attack?.dodge||'';
  const cue=$('.bx-cue'), timing=$('.bx-timing');
  let label='READ THE GUARD',value=0,type='neutral';
  if(s.phase==='windup'){
    label=s.attack.feint?'FEINT · HOLD YOUR GUARD':('SLIP '+s.attack.dodge.toUpperCase()+' · '+s.attack.name.toUpperCase());
    value=1-(s.nextAt-s.t)/s.cueDuration;type=!s.attack.feint&&s.nextAt-s.t<=410?'ready':'windup';
  }else if(s.phase==='feint'){label='FAKE · WAIT';}
  else if(s.counterUntil>s.t){label='COUNTER WINDOW';value=(s.counterUntil-s.t)/(s.division===2?700:920);type='ready';}
  else if(s.phase==='recovery'){label='OPEN · PUNCH';value=(s.nextAt-s.t)/(d.rest+(s.enemyStamina<22?220:0));type='open';}
  else if(down){label='KNOCKDOWN';}
  const combo=$('.bx-combo');combo.hidden=s.combo<2;combo.textContent=s.combo+' HIT COMBO';
  renderCount(down);
  cue.textContent = label; timing.dataset.type = type; timing.firstElementChild.style.width = (Math.max(0,Math.min(1,value))*100)+'%';
  $('.bx-enemy-state').textContent = s.phase==='windup'?(s.attack.feint?'FEINTING':'WINDING UP'):s.phase==='recovery'?'RECOVERING':s.phase==='strike'?'ATTACKING':s.enemyStamina<22?'TIRED':d.style.toUpperCase();
  const feedback = $('.bx-feedback'); if(feedback.textContent!==s.message)feedback.textContent=s.message;
  for (const b of $$('[data-move]')) {
    const move=b.dataset.move;
    b.dataset.ready=String(!down&&(move==='block'||(move==='left'||move==='right'?s.stamina>=11&&s.dodgeUntil<=s.t&&s.attackUntil<=s.t:s.stamina>=M.MOVES[move].cost&&s.attackUntil<=s.t&&s.dodgeUntil<=s.t&&!s.block)));
    if(move==='block')b.setAttribute('aria-pressed',String(s.block));
  }
}
function renderCount(down){
  const box=$('.bx-count');box.hidden=!down||paused;
  if(!down)return;
  const playerDown=down.side==='player';const w=M.recoveryWindow(down);
  box.querySelector('.bx-count-number').textContent=String(Math.min(10,Math.floor(down.elapsed/1000)+1));
  box.querySelector('.bx-count-text').textContent=playerDown?'ON THE CANVAS · TIME 3 TAPS':M.DIVISIONS[fight.division].rival.toUpperCase()+' IS DOWN';
  const btn=$('[data-bx="getup"]');btn.hidden=!playerDown;btn.dataset.ready=String(w.ready);
  box.querySelector('.bx-getup-meter').hidden=!playerDown;box.querySelector('.bx-getup-meter i').style.left=(w.progress*100)+'%';
  box.querySelector('.bx-getup-meter').dataset.ready=String(w.ready);
  box.querySelector('.bx-getup-result').textContent=playerDown?down.good+'/3 · '+fight.message:'Waiting for the referee…';
}
function afterStep() {
  if (fight.phase==='finished') { stop(); if(!fight.awarded){save=M.settle(save,fight);persist();} overlay('finished'); }
  else if(fight.phase==='break'){stop();overlay('break');}
}
function tick(now) {
  if (!playing()) return;
  const dt=stamp?Math.min(100,now-stamp):0; stamp=now;
  M.advance(fight,dt); render(); afterStep();
  if (playing()) raf=requestAnimationFrame(tick);
}
function pause() { if (!playing()) return; paused=true; stop(); render(); overlay('pause'); }
function exit() { stop(); fight=null; paused=false; $('.bx-overlay').hidden=true; $('.bx-count').hidden=true; renderMenu(); }
function resume() {
  if(!fight)return;
  if(fight.phase==='finished'){start();return;}
  if(fight.phase==='break') M.nextRound(fight);
  paused=false; $('.bx-overlay').hidden=true; stamp=0; render(); raf=requestAnimationFrame(tick);
}
function move(value) { if(!playing())return; M.act(fight,value); render();afterStep(); }
panel.addEventListener('click', e => {
  const b=e.target.closest('button'); if(!b || b.disabled)return;
  if(b.hasAttribute('data-division')){selected=+b.dataset.division;renderMenu();return;}
  switch(b.dataset.bx){
    case 'home': stop(); fight=null; window.show('home'); break;
    case 'start':start();break; case 'pause':pause();break;
    case 'exit':exit();break;case 'continue':resume();break;
    case 'train':save=M.train(save);persist();renderMenu();break;case 'getup':move('getup');break;
    default: if(b.dataset.move && b.dataset.move!=='block') move(b.dataset.move);
  }
});
const block = $('[data-move="block"]');
block.addEventListener('pointerdown',e=>{if(!playing()||fight.phase==='knockdown')return;e.preventDefault(); block.setPointerCapture(e.pointerId); M.setBlock(fight,true);render();});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])block.addEventListener(ev,()=>{if(fight){M.setBlock(fight,false);render();}});
block.addEventListener('keydown',e=>{if((e.code==='Space'||e.code==='Enter')&&playing()&&fight.phase!=='knockdown'){e.preventDefault();M.setBlock(fight,true);render();}});
block.addEventListener('keyup',e=>{if((e.code==='Space'||e.code==='Enter')&&fight){e.preventDefault();M.setBlock(fight,false);render();}});
block.addEventListener('blur',()=>{if(fight){M.setBlock(fight,false);render();}});
const keys = {KeyA:'left',KeyD:'right',KeyJ:'jab',KeyK:'hook',KeyL:'uppercut',KeyI:'body'};
window.addEventListener('keydown',e=>{
  if(!visible()||(!keys[e.code]&&e.code!=='KeyS'&&e.code!=='Escape'&&!(e.code==='Space'&&fight?.phase==='knockdown')))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.repeat)return;
  if(e.code==='Escape'){if(playing())pause();else if(paused)resume();return;}
  if(!playing())return;
  if(e.code==='KeyS'){M.setBlock(fight,true);render();}else if(e.code==='Space')move('getup');else move(keys[e.code]);
},true);
window.addEventListener('keyup',e=>{
  if(!visible()||e.code!=='KeyS')return;e.preventDefault();e.stopImmediatePropagation();if(fight){M.setBlock(fight,false);render();}
},true);
document.addEventListener('visibilitychange',()=>{ if(document.hidden && fight && visible()&&!paused&&!['break','finished'].includes(fight.phase)){paused=true;stop();render();overlay('pause');} });
window.addEventListener('blur',()=>{if(playing())pause();});
new MutationObserver(()=>{if(!visible()){stop();fight=null;paused=false;}}).observe(panel,{attributes:true,attributeFilter:['class']});
