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
    <p class="bx-copy">Face your rival M. Reed in three increasingly demanding bouts. Watch the wind-up, time your dodge and punish the opening. No random hit rolls.</p>
    <p class="bx-record" role="status"></p>
    <div class="bx-divisions"></div>
    <button class="bx-primary" data-bx="start">ENTER THE RING →</button>
    <div class="bx-training"><div><b>Endurance training</b><small class="bx-training-desc"></small></div><button data-bx="train"></button></div>
    <details><summary>How to fight</summary><p>When Reed winds up, slip in the indicated direction just before impact (last 0.41s), or hold BLOCK to absorb part of the damage. Use the amber timing bar. Punch during recovery; guard hits deal only chip damage. Jab is quick, hook is heavier, uppercut costs most stamina. Three 45-second rounds; knockout or damage points decide. A win unlocks the next bout; earn credits and train stamina recovery.</p><p>Keyboard: A/D dodge, hold S block, J/K/L punch, Esc pause. Landscape recommended. Leaving a bout forfeits unfinished progress.</p></details>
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
      <div class="bx-fighter enemy"><b>M. REED</b><label>HEALTH <span class="bx-meter"><i data-meter="opponent"></i></span></label><small class="bx-enemy-state"></small></div>
    </div>
    <div class="bx-status"><b class="bx-cue"></b><div class="bx-timing"><i></i></div><small class="bx-feedback" role="status"></small></div>
    <div class="bx-controls">
      <div class="bx-bank"><button data-move="left" aria-label="Dodge left">‹<small>DODGE<br>LEFT</small></button><button data-move="block" aria-label="Hold to block" aria-pressed="false">⬟<small>BLOCK</small></button><button data-move="right" aria-label="Dodge right">›<small>DODGE<br>RIGHT</small></button></div>
      <div class="bx-bank"><button data-move="jab">JAB<small>9 STA</small></button><button data-move="hook">HOOK<small>16 STA</small></button><button data-move="uppercut">UPPER<small>22 STA</small></button></div>
    </div>
  </div>
  <div class="bx-overlay" hidden><div class="bx-modal"><p class="bx-kicker"></p><h2></h2><p class="bx-result"></p><button class="bx-primary" data-bx="continue"></button><button data-bx="exit">BACK TO CAREER</button></div></div>
</div>`;
document.body.appendChild(panel);
const $ = s => panel.querySelector(s), $$ = s => [...panel.querySelectorAll(s)];
const card = document.createElement('button'); card.type = 'button'; card.className = 'card play'; card.id = 'boxing-card';
card.innerHTML = '<div class="bx-card-art" aria-hidden="true"></div><small>09 / BOXING</small><h2>ROAD TO THE BELT</h2><p>BOX • TRAIN • CHAMPION</p><strong>PLAY NOW →</strong>';
document.querySelector('#boxing-slot')?.replaceWith(card);
const imgs = Object.fromEntries(['guard','windup','strike','hit','left-glove','right-glove'].map(name => [name, asset('boxing-art/' + name + '.webp')]));
for (const uri of Object.values(imgs)) { const img = new Image(); img.src = uri; }
$('.bx-left').src = imgs['left-glove']; $('.bx-right').src = imgs['right-glove'];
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
  selected = Math.min(selected, save.unlocked);
  $('.bx-record').textContent = [`${save.wins} W`, `${save.losses} L`, `${save.draws} D`, `${save.titles} BELTS`, `${save.credits} CREDITS`].join('  •  ');
  $('.bx-divisions').innerHTML = M.DIVISIONS.map((d,i) => `<button type="button" data-division="${i}" aria-pressed="${i===selected}" ${i>save.unlocked?'disabled':''}><small>${i>save.unlocked?'LOCKED':d.venue}</small><b>${d.name}</b><span>${i===2?'BELT':i===1?'RANK 2':'RANK 1'}</span></button>`).join('');
  const train = $('[data-bx="train"]'), price = 50 * (save.training + 1);
  $('.bx-training-desc').textContent = `Level ${save.training}/3 • ${(13+save.training*1.6).toFixed(1)} stamina/sec`;
  train.textContent = save.training === 3 ? 'MAX' : `TRAIN · ${price}`;
  train.disabled = save.training === 3 || save.credits < price;
  $('.bx-storage').textContent = storageNote;
}
card.onclick = () => { window.showMenu(); window.show('boxing'); selected = Math.min(save.unlocked, M.DIVISIONS.length-1); renderMenu(); };
function stop() { cancelAnimationFrame(raf); raf = 0; stamp = 0; if (fight) M.setBlock(fight,false); }
function start() {
  stop(); fight = M.createFight(selected, save.training); paused = false;
  $('.bx-menu').hidden = true; $('.bx-match').hidden = false; $('.bx-overlay').hidden = true;
  render(); raf = requestAnimationFrame(tick);
}
function overlay(kind) {
  const o = $('.bx-overlay'); o.hidden = false;
  const title = o.querySelector('h2'), desc = o.querySelector('.bx-result'), action = $('[data-bx="continue"]');
  o.querySelector('.bx-kicker').textContent = M.DIVISIONS[fight.division].name.toUpperCase();
  if (kind === 'finished') {
    title.textContent = fight.result.reason.toUpperCase();
    desc.textContent = `Clean punches ${fight.landed}/${fight.thrown} · Counters ${fight.counters} · Dodges ${fight.dodges} · Damage ${Math.round(fight.dealt)}–${Math.round(fight.received)}${fight.result.result==='win'?' · +'+(60+fight.division*30)+' credits':''}`;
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
  for (const k of ['player','opponent','stamina']) {
    const meter = $(`[data-meter="${k}"]`); meter.style.width = Math.max(0,s[k])+'%';
    meter.parentElement.setAttribute('aria-label', k+' '+Math.ceil(s[k])+'%');
  }
  $('.bx-round-num').textContent = 'ROUND ' + s.round + ' / 3';
  const sec = Math.ceil(s.clock/1000); $('.bx-clock').textContent = '0:' + String(sec).padStart(2,'0');
  const pose = s.poseUntil>s.t?'hit':s.phase==='windup'?'windup':s.phase==='strike'?'strike':'guard';
  const rival = $('.bx-rival'); if(rival.dataset.pose !== pose) { rival.src=imgs[pose]; rival.dataset.pose=pose; }
  stage.dataset.action = s.moveUntil>s.t?s.lastMove:s.block?'block':'idle';
  stage.dataset.phase = s.phase;
  const cue = $('.bx-cue'), timing = $('.bx-timing');
  let label = 'READ THE GUARD', value=0, type='neutral';
  if (s.phase==='windup') { label=s.attack.name.toUpperCase()+' · SLIP '+s.attack.dodge.toUpperCase(); value=1-(s.nextAt-s.t)/M.DIVISIONS[s.division].cue; type=s.nextAt-s.t<=410?'ready':'windup'; }
  else if (s.counterUntil>s.t) { label='COUNTER WINDOW'; value=(s.counterUntil-s.t)/920; type='ready'; }
  else if (s.phase==='recovery') { label='OPEN · PUNCH'; value=(s.nextAt-s.t)/M.DIVISIONS[s.division].rest; type='open'; }
  cue.textContent = label; timing.dataset.type = type; timing.firstElementChild.style.width = (Math.max(0,Math.min(1,value))*100)+'%';
  $('.bx-enemy-state').textContent = s.phase==='windup'?'WINDING UP':s.phase==='recovery'?'RECOVERING':s.phase==='strike'?'ATTACKING':'GUARD UP';
  const feedback = $('.bx-feedback'); if(feedback.textContent!==s.message)feedback.textContent=s.message;
  for (const b of $$('[data-move]')) {
    const move=b.dataset.move;
    b.dataset.ready=String(move==='block'||(move==='left'||move==='right'?s.stamina>=11&&s.dodgeUntil<=s.t&&s.attackUntil<=s.t:s.stamina>=M.MOVES[move].cost&&s.attackUntil<=s.t&&s.dodgeUntil<=s.t&&!s.block));
    if(move==='block')b.setAttribute('aria-pressed',String(s.block));
  }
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
function exit() { stop(); fight=null; paused=false; $('.bx-overlay').hidden=true; renderMenu(); }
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
    case 'train':save=M.train(save);persist();renderMenu();break;
    default: if(b.dataset.move && b.dataset.move!=='block') move(b.dataset.move);
  }
});
const block = $('[data-move="block"]');
block.addEventListener('pointerdown',e=>{if(!playing())return;e.preventDefault(); block.setPointerCapture(e.pointerId); M.setBlock(fight,true);render();});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])block.addEventListener(ev,()=>{if(fight){M.setBlock(fight,false);render();}});
block.addEventListener('keydown',e=>{if((e.code==='Space'||e.code==='Enter')&&playing()){e.preventDefault();M.setBlock(fight,true);render();}});
block.addEventListener('keyup',e=>{if((e.code==='Space'||e.code==='Enter')&&fight){e.preventDefault();M.setBlock(fight,false);render();}});
block.addEventListener('blur',()=>{if(fight){M.setBlock(fight,false);render();}});
const keys = {KeyA:'left',KeyD:'right',KeyJ:'jab',KeyK:'hook',KeyL:'uppercut'};
window.addEventListener('keydown',e=>{
  if(!visible()||(!keys[e.code]&&e.code!=='KeyS'&&e.code!=='Escape'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.repeat)return;
  if(e.code==='Escape'){if(playing())pause();else if(paused)resume();return;}
  if(!playing())return;
  if(e.code==='KeyS'){M.setBlock(fight,true);render();}else move(keys[e.code]);
},true);
window.addEventListener('keyup',e=>{
  if(!visible()||e.code!=='KeyS')return;e.preventDefault();e.stopImmediatePropagation();if(fight){M.setBlock(fight,false);render();}
},true);
document.addEventListener('visibilitychange',()=>{ if(document.hidden && fight && visible()&&!paused&&!['break','finished'].includes(fight.phase)){paused=true;stop();render();overlay('pause');} });
window.addEventListener('blur',()=>{if(playing())pause();});
new MutationObserver(()=>{if(!visible()){stop();fight=null;paused=false;}}).observe(panel,{attributes:true,attributeFilter:['class']});
