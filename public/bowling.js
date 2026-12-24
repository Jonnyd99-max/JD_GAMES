// JD Bowling — portrait-first interactive 3D ten-pin game.
const asset=n=>{const u=new URL(n,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const css=document.createElement('link');css.rel='stylesheet';css.href=asset('bowling.css');document.head.appendChild(css);
let M=null,Renderer=null,save=null,V=null,G=null,raf=null,drag=null,loading=false,openToken=0,last=null,acc=0,resizeObserver=null,timingRaf=null;
const panel=document.createElement('section');panel.id='bowling';panel.className='screen hide';
panel.innerHTML=`<div class="bw-app"><header class="bw-header"><button class="bw-back" data-bw="home" aria-label="Back to JD Games">‹</button><b><i>JD</i> BOWLING</b><span class="bw-coins">◉ 500</span></header>
<div class="bw-stage"><canvas tabindex="0" aria-label="3D bowling lane. Swipe up to bowl, or use the aim, spin, power sliders and Bowl button."></canvas>
<div class="bw-top-ui"><div class="bw-scorecard"><div><small>FRAME</small><b class="bw-frame">1 / 10</b><small class="bw-ballno">BALL 1</small></div><div><small>YOU</small><b class="bw-you">0</b></div><div><small>RIVAL</small><b class="bw-rival">0</b></div><div class="bw-pinmap" aria-label="Standing pins"></div></div><div class="bw-frames" aria-label="Ten-frame scorecard"></div></div>
<div class="bw-status" role="status" aria-live="polite"></div>
<div class="bw-hint"><span>⌃</span><b>SWIPE TO BOWL</b><small>Then tap RELEASE in the green</small></div>
<div class="bw-controls"><div class="bw-timing" hidden><small>RELEASE TIMING</small><div class="bw-timing-track"><i class="bw-timing-zone"></i><i class="bw-timing-needle"></i></div></div><div class="bw-sliders"><label>AIM <output class="bw-aim-val">CENTER</output><input type="range" class="bw-aim" min="-100" max="100" value="0" step="1" aria-label="Starting position"></label><label>SPIN <output class="bw-spin-val">R 50</output><input type="range" class="bw-spin" min="-100" max="100" value="50" step="1" aria-label="Hook spin"></label><label>POWER <output class="bw-power-val">90%</output><input type="range" class="bw-power" min="20" max="100" value="90" step="1" aria-label="Bowling power"></label></div><div class="bw-control-row"><button class="bw-btn secondary" data-bw="new">NEW GAME</button><button class="bw-btn primary" data-bw="bowl">BOWL ›</button></div></div>
<div class="bw-overlay" hidden><div class="bw-modal"><p class="bw-kicker">JD BOWLING</p><h2 class="bw-result-title"></h2><p class="bw-result-text"></p><div class="bw-result-extra"></div><button class="bw-btn primary" data-bw="next">NEXT BALL ›</button><button class="bw-btn secondary" data-bw="home">JD GAMES</button></div></div></div>
</div>`;
document.body.appendChild(panel);
const $=s=>panel.querySelector(s),canvas=$('canvas');
const card=document.createElement('button');card.className='card play bw-card-home';card.id='bowling-card';
card.innerHTML=`<div class="bw-card-art"><img src="${asset('bowling-cover.webp')}" alt="Glossy purple bowling ball hitting red-striped pins" loading="lazy" decoding="async"></div><small>12 / 3D TEN-PIN</small><h2>JD BOWLING</h2><p>3D PIN COLLISIONS • 10 FRAMES</p><strong>PLAY NOW →</strong>`;
const slot=document.getElementById('bowling-slot');if(slot)slot.replaceWith(card);else document.querySelector('.games')?.appendChild(card);
const status=t=>$('.bw-status').textContent=t;
function saveRead(){try{return M.normaliseSave(JSON.parse(localStorage.getItem(M.SAVE_KEY)||'null'))}catch{return M.normaliseSave(null)}}
function persist(){try{localStorage.setItem(M.SAVE_KEY,JSON.stringify(save))}catch{}}
function stop(){cancelAnimationFrame(raf);cancelAnimationFrame(timingRaf);raf=null;timingRaf=null;last=null;acc=0;drag=null}
function leave(){
 ++openToken;loading=false;stop();G=null;resizeObserver?.disconnect();resizeObserver=null;
 if(V){V.dispose();V=null}
 panel.classList.add('hide');document.getElementById('home')?.classList.remove('hide');
}
function errorScreen(t){
 stop();G=null;status('');$('.bw-hint').hidden=true;$('.bw-controls').hidden=true;$('.bw-result-title').textContent='3D unavailable';$('.bw-result-text').textContent=t;$('.bw-result-extra').textContent='Your saved scores are still safe.';$('.bw-overlay').hidden=false;$('.bw-overlay [data-bw="next"]').hidden=true;
}
async function open(){
 if(loading)return;loading=true;const token=++openToken;
 document.querySelectorAll('.screen').forEach(x=>x.classList.add('hide'));panel.classList.remove('hide');window.scrollTo(0,0);
 $('.bw-controls').hidden=true;$('.bw-hint').hidden=true;$('.bw-overlay').hidden=true;status('Loading the 3D alley…');
 try{
  M??=await import(asset('bowling-model.mjs'));
  Renderer??=(await import(asset('bowling-renderer.mjs'))).BowlingRenderer;
  if(token!==openToken)return;
  V??=new Renderer(canvas,()=>errorScreen('WebGL context was lost. Return to JD Games and reopen Bowling.'));
  resizeObserver?.disconnect();resizeObserver=new ResizeObserver(()=>{if(V&&V.resize())V.draw()});resizeObserver.observe(canvas);
  save=saveRead();
  try{const h=JSON.parse(localStorage.getItem('jd-home-v1')||'{}');h.lastGame='bowling';localStorage.setItem('jd-home-v1',JSON.stringify(h))}catch{}
  newGame();
 }catch(e){console.warn('JD Bowling:',e);if(token===openToken)errorScreen('This browser could not start the real-time 3D alley. Use a WebGL2-enabled browser such as Chrome.')}
 finally{if(token===openToken)loading=false}
}
card.onclick=open;
function newGame(){
 if(!V||!M)return;stop();G={player:M.freshGame(),rival:M.freshGame(),rng:M.seeded((Math.random()*0xffffffff)>>>0),standing:M.rack(),phase:'aim',settled:false,lastResult:null};
 $('.bw-aim').value=M.DEFAULT_PREFS.aim;$('.bw-spin').value=M.DEFAULT_PREFS.spin;$('.bw-power').value=M.DEFAULT_PREFS.power;$('.bw-overlay').hidden=true;$('.bw-overlay [data-bw="next"]').hidden=false;
 prepare();
}
const shotPrefs=()=>({x:Number($('.bw-aim').value)/100*(M.HALF-.12),spin:Number($('.bw-spin').value)/100,power:Number($('.bw-power').value)/100});
function renderScore(){
 if(!G)return;const player=M.score(G.player),rival=M.score(G.rival),n=M.nextRoll(G.player);
 $('.bw-frame').textContent=(n?.frame??10)+' / 10';$('.bw-ballno').textContent=n?'BALL '+n.ball:'COMPLETE';
 $('.bw-you').textContent=player.total;$('.bw-rival').textContent=rival.total;$('.bw-coins').textContent='◉ '+save.coins.toLocaleString();
 const standing=new Set(G.standing.map(p=>p.id));
 $('.bw-pinmap').innerHTML=Array.from({length:4},(_,r)=>`<div>${Array.from({length:r+1},(_,c)=>`<i class="${standing.has(r*(r+1)/2+c)?'standing':''}"></i>`).join('')}</div>`).reverse().join('');
 $('.bw-pinmap').setAttribute('aria-label',standing.size+' standing pins');
 $('.bw-frames').innerHTML=player.rows.map((f,i)=>`<div class="${n?.frame===i+1?'current':''}"><small>${i+1}</small><b>${M.rollMarks(f.rolls,i+1).join(' ')||'·'}</b><span>${f.total??'–'}</span></div>`).join('');
}
function renderPrefs(angle=0,powerOverride=null){
 if(!G||G.phase!=='aim'||!V)return;
 const s=shotPrefs();$('.bw-aim-val').textContent=Math.abs(Number($('.bw-aim').value))<3?'CENTER':(s.x<0?'L ':'R ')+Math.round(Math.abs(Number($('.bw-aim').value)))+'%';
 $('.bw-spin-val').textContent=s.spin===0?'0':(s.spin<0?'L ':'R ')+Math.abs(Math.round(s.spin*100));
 $('.bw-power-val').textContent=Math.round((powerOverride??s.power)*100)+'%';
 V.aim(G.standing,{...s,angle});
}
function prepare(){
 if(!G||G.player.done)return;
 const n=M.nextRoll(G.player);if(n.fresh)G.standing=M.rack();
 G.phase='aim';G.sim=null;G.pendingShot=null;cancelAnimationFrame(timingRaf);timingRaf=null;
 $('.bw-overlay').hidden=true;$('.bw-controls').hidden=false;$('.bw-hint').hidden=false;$('.bw-timing').hidden=true;
 panel.querySelectorAll('.bw-sliders input').forEach(i=>i.disabled=false);
 panel.querySelector('[data-bw="bowl"]').textContent='BOWL ›';
 status(n.ball===1?'Line up your shot':n.pins===10?'Fresh rack — bonus ball':'Aim for the remaining '+n.pins+' pin'+(n.pins===1?'':'s'));
 renderScore();renderPrefs();
}
function startTiming(shot){
 if(!G||G.phase!=='aim'||!V||!shot)return false;
 drag=null;G.phase='timing';G.pendingShot=shot;G.timingStart=performance.now();
 $('.bw-hint').hidden=true;$('.bw-timing').hidden=false;
 panel.querySelectorAll('.bw-sliders input').forEach(i=>i.disabled=true);
 panel.querySelector('[data-bw="bowl"]').textContent='RELEASE!';
 status('Tap RELEASE in the green!');
 const sweep=()=>{
  if(!G||G.phase!=='timing')return;
  const t=M.timingNeedle(performance.now()-G.timingStart);G.timing=t;
  $('.bw-timing-needle').style.left=((t+1)/2*100)+'%';
  V.aim(G.standing,M.applyReleaseTiming(G.pendingShot,t));
  timingRaf=requestAnimationFrame(sweep);
 };
 sweep();return true;
}
function lockRelease(){
 if(!G||G.phase!=='timing')return false;
 cancelAnimationFrame(timingRaf);timingRaf=null;
 const shot=M.applyReleaseTiming(G.pendingShot,G.timing??0);
 status(M.releaseLabel(G.timing??0)+'!');
 G.phase='aim';return release(shot);
}
function release(shot){
 if(!G||G.phase!=='aim'||!V||!shot)return false;
 drag=null;G.phase='rolling';$('.bw-controls').hidden=true;$('.bw-hint').hidden=true;status('Ball in motion…');
 try{G.sim=new M.RollSimulation(shot,G.standing);last=null;acc=0;raf=requestAnimationFrame(tick);return true}
 catch(e){console.error('Bowling physics:',e);errorScreen('The roll could not begin. Reopen the game to try again.');return false}
}
function tick(t){
 if(!G||G.phase!=='rolling'||!V)return;
 if(document.hidden){last=null;raf=requestAnimationFrame(tick);return}
 if(last===null)last=t;const dt=M.clamp((t-last)/1000,0,.10);last=t;acc+=dt;
 // Fixed physics independent of browser frame rate, bounded work per frame.
 let steps=0;while(acc>=M.STEP&&steps++<12&&!G.sim.done){G.sim.step();acc-=M.STEP}
 V.frame(G.sim.snapshot(),dt);
 if(G.sim.done){const result=G.sim.result;stop();finishRoll(result);return}
 raf=requestAnimationFrame(tick);
}
function frameEnded(old,next){return old.frame!==next?.frame||!next}
function finishRoll(result){
 if(!G||G.phase!=='rolling')return;G.phase='result';
 const n=M.nextRoll(G.player),applied=M.addRoll(G.player,result.knocked);
 if(!applied.ok){errorScreen('Invalid pin result. Start a new game.');return}
 G.player=applied.state;G.standing=result.standing;const next=M.nextRoll(G.player);
 if(frameEnded(n,next))G.rival=M.rivalFrame(G.rival,G.rng);
 const mark=M.rollMarks(G.player.frames[n.frame-1].rolls,n.frame).at(-1);
 const title=mark==='X'?'STRIKE!':mark==='/'?'SPARE!':result.knocked===0?(result.gutter?'GUTTER BALL':'NO PINS'):`${result.knocked} PIN${result.knocked===1?'':'S'}`;
 renderScore();status(title);
 $('.bw-result-title').textContent=title;$('.bw-result-text').textContent=result.standing.length?`${result.standing.length} standing · ${M.score(G.player).total} points confirmed`:`Clean rack · ${M.score(G.player).total} points confirmed`;
 $('.bw-result-extra').textContent='';$('.bw-overlay [data-bw="next"]').textContent=next?.frame!==n.frame?'NEXT FRAME ›':'NEXT BALL ›';
 if(G.player.done&&!G.settled){
  const r=M.settleGame(save,G.player,G.rival);G.settled=true;G.phase='finished';
  if(r.ok){save=r.save;persist();$('.bw-result-title').textContent=r.score>r.rival?'MATCH WON!':r.score===r.rival?'MATCH DRAWN':'MATCH COMPLETE';$('.bw-result-text').textContent=`You ${r.score} · Rival ${r.rival}`;$('.bw-result-extra').textContent=`+${r.reward} coins · Personal best ${save.best}`;renderScore()}
  $('.bw-overlay [data-bw="next"]').textContent='PLAY AGAIN ›';
 }
 $('.bw-overlay').hidden=false;
}
panel.addEventListener('click',e=>{
 const btn=e.target.closest('[data-bw]');if(!btn)return;
 const a=btn.dataset.bw;if(a==='home'){leave();return}
 if(a==='bowl'&&G?.phase==='aim')startTiming(M.normaliseShot({...shotPrefs(),angle:0}));
 else if(a==='bowl'&&G?.phase==='timing')lockRelease();
 if(a==='next'&&G?.phase==='result')prepare();
 else if(a==='next'&&G?.phase==='finished')newGame();
 if(a==='new'&&G?.phase==='timing'){cancelAnimationFrame(timingRaf);timingRaf=null;prepare()}
 else if(a==='new'&&G?.phase==='aim'){
  if(G.player.frames.length>0){G.phase='restart-confirm';$('.bw-controls').hidden=true;$('.bw-hint').hidden=true;$('.bw-result-title').textContent='Start over?';$('.bw-result-text').textContent='This unfinished game will be abandoned. Completed scores and coins stay saved.';$('.bw-result-extra').textContent='';$('.bw-overlay [data-bw="next"]').textContent='START NEW GAME';$('.bw-overlay').hidden=false}
  else newGame();
 }else if(a==='next'&&G?.phase==='restart-confirm')newGame();
});
for(const cls of ['aim','spin','power'])$('.bw-'+cls).addEventListener('input',()=>renderPrefs());
canvas.addEventListener('pointerdown',e=>{
 if(G?.phase==='timing'){e.preventDefault();lockRelease();return}
 if(!G||G.phase!=='aim'||drag||e.button>0)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()};try{canvas.setPointerCapture(e.pointerId)}catch{}
});
function gesture(e){const r=canvas.getBoundingClientRect(),s=shotPrefs();return M.swipeShot({dx:e.clientX-drag.x,dy:e.clientY-drag.y,width:r.width,height:r.height,elapsed:performance.now()-drag.t,x:s.x,spin:s.spin})}
canvas.addEventListener('pointermove',e=>{if(G?.phase!=='aim'||drag?.id!==e.pointerId)return;const s=gesture(e);if(s)renderPrefs(s.angle,s.power)});
canvas.addEventListener('pointerup',e=>{if(G?.phase!=='aim'||drag?.id!==e.pointerId)return;const s=gesture(e);drag=null;if(s){$('.bw-power').value=Math.round(s.power*100);startTiming(s)}else{status('Swipe up to release the ball');renderPrefs()}});
canvas.addEventListener('pointercancel',e=>{if(drag?.id===e.pointerId){drag=null;renderPrefs()}});
canvas.addEventListener('lostpointercapture',()=>{if(drag){drag=null;renderPrefs()}});
panel.addEventListener('keydown',e=>{
 if(!G||panel.classList.contains('hide'))return;
 if(G.phase==='timing'){if(e.code==='Space'&&!e.repeat){e.preventDefault();lockRelease()}return}
 if(G.phase!=='aim'||e.target.tagName==='INPUT')return;
 const a=$('.bw-aim'),s=$('.bw-spin');if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();a.value=Number(a.value)+(e.code==='ArrowLeft'?-6:6);renderPrefs()}
 else if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();s.value=Number(s.value)+(e.code==='ArrowUp'?8:-8);renderPrefs()}
 else if(e.code==='Space'&&e.target===canvas&&!e.repeat){e.preventDefault();startTiming(M.normaliseShot({...shotPrefs(),angle:0}))}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){drag=null;last=null;if(G?.phase==='timing'){cancelAnimationFrame(timingRaf);timingRaf=null;prepare()}}else if(G?.phase==='aim')renderPrefs()});
