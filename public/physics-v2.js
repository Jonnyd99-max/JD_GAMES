/* JD Games V0.1 drivetrain and tachometer correction. */
(()=>{
  const style=document.createElement('style');
  style.textContent=`.dial{height:150px!important;width:150px!important;border:0!important;position:relative;background:conic-gradient(from 225deg,#39424d 0 96deg,#2787d8 96deg 130deg,#39424d 130deg 192deg,#e0a318 192deg 209deg,#25d56f 209deg 226deg,#e54125 226deg 236deg,#67140d 236deg 270deg,transparent 270deg)!important;box-shadow:inset 0 0 0 11px #0c1117,0 0 22px #000}.dial:after{content:'';position:absolute;inset:15px;border:1px solid #596573;border-radius:50%;background:#090d12}.needle{position:absolute;z-index:3;width:4px;height:55px;background:#fff;left:calc(50% - 2px);bottom:50%;transform-origin:50% 100%;box-shadow:0 0 7px #fff}.dialread{position:absolute;z-index:4;inset:0;display:grid;place-content:center;text-align:center;padding-top:43px}.dialread b{font-size:18px!important}.ticks{position:absolute;z-index:4;inset:0}.ticks span{position:absolute;font-size:9px;font-weight:bold}.ticks span:nth-child(1){left:18%;bottom:20%}.ticks span:nth-child(2){left:5%;bottom:43%}.ticks span:nth-child(3){left:13%;top:21%}.ticks span:nth-child(4){left:37%;top:7%}.ticks span:nth-child(5){right:34%;top:7%}.ticks span:nth-child(6){right:12%;top:22%}.ticks span:nth-child(7){right:5%;bottom:42%;color:#65ef9b}.ticks span:nth-child(8){right:18%;bottom:19%;color:#ff7860}.ticks span:nth-child(9){left:48%;bottom:5%;color:#ff7860}.debug{position:absolute;right:10px;top:58px;z-index:20;background:#05080bea;border:1px solid #43505e;color:#8ef0b0;padding:10px;font:11px monospace;white-space:pre;display:none}.debug.on{display:block}.message-pop{animation:pop .35s ease}@keyframes pop{50%{transform:translateX(-50%) scale(1.18);text-shadow:0 0 18px #36ed83}}`;
  document.head.appendChild(style);
  const dial=document.querySelector('.dial');
  dial.innerHTML='<div class="ticks"><span>0</span><span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span></div><i id="needle" class="needle"></i><div class="dialread"><b id="rpm">900</b><small>RPM</small></div>';
  const dbg=document.createElement('div');dbg.id='debug';dbg.className='debug';document.getElementById('race').appendChild(dbg);
  const maxMph=[0,32,52,73,95,120],ratios=[0,3.2,2.1,1.5,1.15,.92],finalDrive=4.1,redline=7000;
  const vehicleTune={acceleration:1,topSpeed:120,nitroSeconds:0};
  let opponentProfile=null,advanceRaceStep=null,pendingGrip=1;
  document.addEventListener('jd:race-conditions',e=>{const g=Number(e.detail?.grip);pendingGrip=Number.isFinite(g)?Math.max(.85,Math.min(1.15,g)):1});
  document.addEventListener('jd:opponent',e=>{opponentProfile=e.detail.profile;advanceRaceStep=e.detail.advance});
  document.addEventListener('jd:vehicle',e=>{
    const acceleration=Number(e.detail?.acceleration),topSpeed=Number(e.detail?.topSpeed);
    if(!Number.isFinite(acceleration)||!Number.isFinite(topSpeed))return;
    vehicleTune.acceleration=Math.max(1,Math.min(6,acceleration));
    vehicleTune.topSpeed=Math.max(120,Math.min(350,topSpeed));
    vehicleTune.nitroSeconds=[2,4].includes(e.detail?.nitroSeconds)?e.detail.nitroSeconds:0;
    [0,32,52,73,95,120].forEach((mph,i)=>maxMph[i]=mph*vehicleTune.topSpeed/120);
  });
  let shiftUntil=0,limiterHits=0,debugOn=false,launchRpm=900,displayRpm=900;
  const torqueCurve=r=>{const pts=[[900,.22],[2000,.48],[3000,.72],[4000,.9],[5000,1],[6000,1.08],[6500,.94],[6900,.55],[7000,.05]];for(let i=1;i<pts.length;i++)if(r<=pts[i][0]){const a=pts[i-1],b=pts[i],t=(r-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t}return 0};
  // Burnout: hold throttle in neutral pre-green to heat the tyres.
  // Cold = wheelspin, optimal = grip, overheated = bog (race-model.mjs).
  const tyreRatingOf=t=>t<40?'COLD':t<52?'WARMING':t<=90?'READY':t<=100?'HOT':'OVERHEATED';
  const tyreGripOf=t=>({'READY':1.12,'WARMING':.92,'HOT':.88,'OVERHEATED':.68}[tyreRatingOf(t)]??.62);
  const launchVerdictOf=(rpm,t)=>{const r=tyreRatingOf(t);if(r==='OVERHEATED')return'BOGGED';if(r==='COLD'&&rpm>=2800)return'WHEELSPIN';if(rpm>5200)return'WHEELSPIN';if(rpm>=2800&&rpm<=4600)return r==='READY'?'PERFECT':'GOOD';return rpm>=2200?'GOOD':'SLOW'};
  const launchReasonOf=(rpm,t)=>{const r=tyreRatingOf(t),v=launchVerdictOf(rpm,t);if(v==='PERFECT')return'TYRES READY • REVS SPOT ON';if(r==='OVERHEATED')return'TYRES OVERHEATED — RELEASE EARLIER';if(r==='COLD')return'TYRES COLD — LONGER BURNOUT';if(rpm>5200)return'TOO MANY REVS — FEATHER THE PEDAL';if(rpm<2200)return'TOO FEW REVS — BUILD TO 3,000-4,000';if(r==='HOT')return'TYRES HOT — RELEASE SOONER';if(r==='WARMING')return'TYRES WARMING — A TOUCH MORE BURNOUT';return'TYRES READY'};
  const coupledRpm=(mph,g)=>g?Math.max(900,mph/maxMph[g]*redline):900;
  const feedback=text=>{msg.textContent=text;msg.classList.remove('message-pop');void msg.offsetWidth;msg.classList.add('message-pop')};
  // Randomised tree: amber, then an unpredictable hold before green.
  // Engaging 1st early is a red-light foul (see shift()).
  const treeTiming=()=>{const amberDelay=900+Math.random()*900;return{amberDelay,greenDelay:amberDelay+700+Math.random()*1800}};
  startRace=()=>{show('race');state={phase:'READY',gear:0,rpm:900,speed:0,dist:0,cpu:0,time:0,gas:false,last:0,launch:'',perfect:0,torque:0,accel:0,wheelRpm:0,calcRpm:900,reaction:null,foul:false,splits:{},shifts:[],trapSpeed:0,tyreTemp:25,tyreGrip:1,ghostSamples:[],ghostSampleAt:-1,conditionGrip:pendingGrip};pendingGrip=1;const raceState=state;displayRpm=launchRpm=900;limiterHits=0;shiftUntil=0;gear.textContent='N';feedback('BURNOUT: HOLD THROTTLE, HEAT TYRES TO READY');state.burnoutSeconds=0;state.treeArmed=false;amber.className='';green.className='';const armTree=()=>{if(state.treeArmed)return;state.treeArmed=true;feedback('STAGED • TYRES '+tyreRatingOf(state.tyreTemp??25)+' • WAIT FOR GREEN');const tree=treeTiming();state.treeTimers=[setTimeout(()=>{if(state!==raceState||state.phase==='CANCELLED'||state.foul)return;state.phase='AMBER';amber.className='on';amber.setAttribute('aria-label','Amber — wait');feedback('AMBER • WAIT FOR GREEN');document.dispatchEvent(new CustomEvent('jd:countdown',{detail:'amber'}))},tree.amberDelay),setTimeout(()=>{if(state!==raceState||state.phase==='CANCELLED'||state.foul)return;state.phase='GO';state.greenAt=performance.now();state.peakLaunchRpm=launchRpm;amber.className='';green.className='green';green.setAttribute('aria-label','Green — go');feedback('GO! • ENGAGE 1ST');document.dispatchEvent(new CustomEvent('jd:countdown',{detail:'go'}))},tree.greenDelay)]};state.armTree=armTree;raf=requestAnimationFrame(loop)};
  // Switching away mid-countdown must not let timers fire unseen: pause the
  // tree while hidden and re-arm a fresh unpredictable countdown on return.
  document.addEventListener('visibilitychange',()=>{clearHeldInputs();if(!['READY','AMBER'].includes(state.phase)||state.foul)return;if(document.hidden){(state.treeTimers||[]).forEach(clearTimeout);state.treePaused=!!state.treeArmed;state.phase='READY';amber.className='';feedback('COUNTDOWN PAUSED')}else if(state.treePaused){state.treePaused=false;state.treeArmed=false;feedback('REV IN N • SHIFT TO 1 ON GREEN');state.armTree?.()}});
  const startRaceTree=()=>{const raceState=state;const tree=treeTiming();state.treeTimers=[setTimeout(()=>{if(state!==raceState||state.foul||state.phase==='GO')return;state.phase='AMBER';amber.className='on';feedback('AMBER • WAIT FOR GREEN')},tree.amberDelay),setTimeout(()=>{if(state!==raceState||state.foul)return;state.phase='GO';state.greenAt=performance.now();state.peakLaunchRpm=launchRpm;amber.className='';green.className='green';feedback('GO! • ENGAGE 1ST')},tree.greenDelay)]};
  // Held shift keys auto-repeat: a repeat is not a fresh press, so it can
  // neither foul you nor skip gears. Double taps are guarded in shift().
  addEventListener('keydown',e=>{if(e.repeat&&['ArrowRight','ArrowLeft','KeyE','KeyQ'].includes(e.code))e.stopImmediatePropagation()},true);
  shift=n=>{if(state.foul||n<0||n>5||n===state.gear)return;const before=state.rpm,from=state.gear;if(from===0&&n===1&&state.speed<2){if(state.phase!=='GO'&&state.phase!=='FINISHED'){state.foul=true;state.phase='FOUL';amber.className='';green.className='red';green.setAttribute('aria-label','Red light — foul');feedback('RED LIGHT • FOUL START');document.dispatchEvent(new CustomEvent('jd:countdown',{detail:'foul'}));state.raceWin=false;setTimeout(()=>{if(state.phase==='FOUL')finish()},900);return}if(state.phase==='GO'){if(state.reaction===null&&state.greenAt)state.reaction=(performance.now()-state.greenAt)/1000;const staged=Math.max(launchRpm,state.peakLaunchRpm||900);const rating=launchVerdictOf(staged,state.tyreTemp??25);state.launch=rating;state.tyreGrip=tyreGripOf(state.tyreTemp??25)*(state.conditionGrip??1);state.speed=rating==='PERFECT'?13:rating==='GOOD'?9:rating==='WHEELSPIN'?5:rating==='BOGGED'?4:3;feedback(rating+' LAUNCH • '+launchReasonOf(staged,state.tyreTemp??25));document.dispatchEvent(new CustomEvent('jd:launch',{detail:{rating}}));document.querySelector('.track')?.classList.add('launch-shake');setTimeout(()=>document.querySelector('.track')?.classList.remove('launch-shake'),450);shiftUntil=performance.now()+(rating==='PERFECT'?.04:.10)*1000}}else if(state.phase==='GO'&&n>from){let q,delay;if(before>=6200&&before<=6700){q='PERFECT SHIFT!';delay=.10;state.perfect++}else if(before>=5700){q=before>7000||limiterHits>3?'LIMITER SHIFT':before>6700?'LATE SHIFT':'GOOD SHIFT';delay=q==='GOOD SHIFT'?.16:.25}else{q='EARLY SHIFT';delay=.22}if(state.gas)delay+=.07;shiftUntil=performance.now()+delay*1000;(state.shifts??=[]).push({gear:n,quality:q.replace(' SHIFT',''),rpm:Math.round(before)});feedback(q);document.dispatchEvent(new CustomEvent('jd:shift',{detail:{quality:q}}))}state.gear=n;state.rpm=from===0&&n===1&&state.phase==='GO'?Math.max(2200,coupledRpm(state.speed,n)):coupledRpm(state.speed,n);displayRpm=state.rpm;gear.textContent=n||'N'};
  loop=t=>{const dt=Math.min(.035,(t-(state.last||t))/1000);state.last=t;const previousDistance=state.dist;const throttle=state.gas||keys.has('KeyW')||keys.has('ArrowUp')||keys.has('Space');if(!state.gear&&!state.foul){let heat=throttle&&launchRpm>2600?30*Math.min(1,(launchRpm-2600)/2400)+6:0;const tt=state.tyreTemp??25;if(heat&&tt>=52&&tt<=90)heat*=.45;state.tyreTemp=Math.max(15,Math.min(115,tt+(heat-(heat?0:3.5))*dt));if(state.phase==='READY'&&!state.treeArmed){state.burnoutSeconds=(state.burnoutSeconds||0)+dt;if(state.tyreTemp>=52||state.burnoutSeconds>=7)state.armTree?.()}}if(!state.gear){launchRpm=Math.max(900,Math.min(7000,launchRpm+((throttle?7000:900)-launchRpm)*dt*2.1));state.rpm=launchRpm}else if(state.gear){if(!state.launch){state.launch=launchVerdictOf(launchRpm,state.tyreTemp??25);state.tyreGrip=tyreGripOf(state.tyreTemp??25)*(state.conditionGrip??1);feedback(state.launch+' LAUNCH')}state.calcRpm=coupledRpm(state.speed,state.gear);const clutch=Math.max(0,1-state.time/.65);state.rpm=Math.max(state.calcRpm,launchRpm*clutch);state.wheelRpm=state.speed/maxMph[state.gear]*(redline/(ratios[state.gear]*finalDrive));state.torque=torqueCurve(state.rpm)*(throttle?1:0);const atLimiter=state.rpm>=6900;if(atLimiter){limiterHits++;state.rpm=6900+(Math.floor(t/75)%2)*110;state.torque=state.nitroBoosting?.35:.015}else limiterHits=Math.max(0,limiterHits-dt*2);const shifting=t<shiftUntil;const traction=state.time<1.2?(state.tyreGrip??1):1;state.accel=shifting?0:state.torque*(15.8*vehicleTune.acceleration/state.gear)*traction;state.speed=Math.max(0,state.speed+(state.accel-(throttle?0.35:3.2))*dt);const softMax=maxMph[state.gear]*(state.nitroBoosting?1.075:1.015);if(state.speed>softMax)state.speed=softMax+(state.speed-softMax)*.2;state.dist+=state.speed*.44704*dt;state.trapSpeed=Math.max(state.trapSpeed||0,state.speed);for(const [id,metres] of [['sixty',18.288],['eighth',201.168]])if(state.splits&&state.splits[id]===undefined&&previousDistance<metres&&state.dist>=metres)state.splits[id]=state.time;}if(state.phase==='GO'){if(state.time-(state.ghostSampleAt??-1)>=.05){state.ghostSampleAt=state.time;(state.ghostSamples??=[]).push({t:state.time,dist:state.dist})}let outcome=null;if(advanceRaceStep){const cpuWasFinished=state.cpuFinishTime!==undefined;outcome=advanceRaceStep(state,dt,previousDistance,opponentProfile);if(!cpuWasFinished&&state.cpuFinishTime!==undefined&&outcome===null)feedback('CPU FINISHED • KEEP GOING!')}else{state.cpu+=Math.min(98,state.time*9+12)*.44704*dt;state.time+=dt;if(state.dist>=402.336)outcome=state.dist>=state.cpu}if(outcome!==null){state.raceWin=outcome;return finish()}}displayRpm+=(state.rpm-displayRpm)*Math.min(1,dt*14);document.dispatchEvent(new CustomEvent('jd:engine',{detail:{rpm:state.rpm,throttle,nitro:!!state.nitroBoosting,burnout:!state.gear&&throttle&&state.rpm>2600&&state.phase!=='GO',tyreTemp:state.tyreTemp??25}}));rpm.textContent=Math.round(displayRpm);needle.style.transform=`rotate(${-135+Math.min(8000,displayRpm)/8000*270}deg)`;speed.textContent=Math.round(state.speed);time.textContent=state.time.toFixed(2)+' S';pp.style.width=Math.min(100,state.dist/4.023)+'%';cp.style.width=Math.min(100,state.cpu/4.023)+'%';cpuCar.style.transform=`translateX(${state.cpu/30}vw)`;dbg.textContent=`D: DEBUG\nRPM ${Math.round(state.rpm)}\nSpeed ${state.speed.toFixed(2)} mph\nGear ${state.gear||'N'}\nRatio ${ratios[state.gear]||0}\nFinal drive ${finalDrive}\nWheel RPM ${Math.round(state.wheelRpm||0)}\nCalculated RPM ${Math.round(state.calcRpm||900)}\nThrottle ${throttle?100:0}%\nTorque ${(state.torque||0).toFixed(3)}\nAcceleration ${(state.accel||0).toFixed(2)} mph/s`;raf=requestAnimationFrame(loop)};
  const drivetrainLoop=loop;
  loop=t=>{const beforeSpeed=state.speed,baseAcceleration=vehicleTune.acceleration,dt=Math.min(.035,(t-(state.last||t))/1000);const active=state.phase==='GO'&&state.gear>0&&t>=shiftUntil&&(state.gas||keys.has('Space')||keys.has('KeyW')||keys.has('ArrowUp'))&&(nitroHeld||keys.has('KeyN'));const boost=nitroTick(state.nitroRemaining||0,dt,active);state.nitroRemaining=boost.remaining;state.nitroBoosting=boost.multiplier>1;vehicleTune.acceleration*=boost.multiplier;try{drivetrainLoop(t)}finally{vehicleTune.acceleration=baseAcceleration}renderNitro(boost.multiplier>1);document.querySelector('.track')?.classList.toggle('nitro-boost',boost.multiplier>1);if(state.gear===0)state.peakLaunchRpm=Math.max(state.peakLaunchRpm||900,launchRpm);if(state.phase!=='GO'&&state.gear!==0){launchRpm=900;state.rpm=900;displayRpm=900;rpm.textContent='900'}if(state.phase==='GO'&&state.speed>beforeSpeed){state.speed+=Math.min(0.35,(state.speed-beforeSpeed)*0.46)}};

  style.textContent+=`.tree .red{background:#e54125;box-shadow:0 0 18px #e54125}.track.launch-shake{animation:jd-shake .45s}@keyframes jd-shake{0%,100%{transform:none}20%{transform:translate(-4px,2px)}45%{transform:translate(4px,-2px)}70%{transform:translate(-2px,1px)}}.track:after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(90deg,transparent 0 90px,#ffffff14 90px 130px);opacity:var(--speed-lines,0)}.track{transition:transform .25s}.track.nitro-boost{transform:scale(1.035);transform-origin:20% 60%;animation:jd-nitro-shake .12s infinite}.track.nitro-boost .car{filter:drop-shadow(0 10px 5px #0008) drop-shadow(-34px 6px 14px #38bfe4cc) drop-shadow(-58px 8px 22px #ff7a1acc)}@keyframes jd-nitro-shake{0%,100%{translate:0 0}50%{translate:1px -1px}}`;
  const tyreGauge=document.createElement('div');tyreGauge.className='tyre-gauge';tyreGauge.setAttribute('aria-label','Tyre temperature');
  tyreGauge.innerHTML='<small>TYRES <b class="tyre-state">COLD</b></small><i><em></em><u></u></i>';
  document.querySelector('.progress')?.append?.(tyreGauge);
  const renderTyres=()=>{const t=state.tyreTemp??25,r=tyreRatingOf(t);const bar=tyreGauge.querySelector?.('em');if(!bar)return;bar.style.width=Math.min(100,t/1.15)+'%';tyreGauge.querySelector('.tyre-state')&&(tyreGauge.querySelector('.tyre-state').textContent=r+' '+Math.round(t)+'°');tyreGauge.dataset&&(tyreGauge.dataset.rating=r);document.querySelector('.track')?.classList.toggle('burnout-smoke',!state.gear&&state.phase!=='GO'&&state.gas&&state.rpm>2600)};
  const hints=document.createElement('div');hints.className='key-hints';hints.innerHTML='<span><kbd>←</kbd><kbd>→</kbd><b>CHANGE GEARS</b></span><span><kbd>SPACE</kbd><b>HOLD THROTTLE</b></span>';
  const touch=document.querySelector('.touch');touch.insertBefore(hints,pedal);
  let nitroHeld=false,nitroTick=(remaining)=>({remaining,multiplier:1});
  document.addEventListener('jd:nitro-model',e=>{nitroTick=e.detail.tick});
  const nitroButton=document.createElement('button');nitroButton.className='nitro-control';nitroButton.type='button';nitroButton.setAttribute('aria-label','Hold to use nitro');touch.querySelector('.shift').after(nitroButton);
  const renderNitro=active=>{const remaining=state.nitroRemaining||0;nitroButton.innerHTML=`<span class="nitro-bottles">${Array.from({length:vehicleTune.nitroSeconds/2},(_,i)=>`<i style="--fill:${Math.min(1,Math.max(0,(remaining-i*2)/2))*100}%"></i>`).join('')||'<i style="--fill:0%"></i>'}</span><b>${vehicleTune.nitroSeconds?remaining.toFixed(1)+'s':'NO NITRO'}</b><small>${active?'BOOST!':'HOLD N'}</small>`;nitroButton.disabled=!remaining||state.phase!=='GO';nitroButton.classList.toggle('boosting',active)};
  const nitroPointers=new Set();nitroButton.addEventListener('pointerdown',e=>{e.preventDefault();try{nitroButton.setPointerCapture(e.pointerId)}catch{}nitroPointers.add(e.pointerId);nitroHeld=true});const nitroRelease=e=>{nitroPointers.delete(e.pointerId);nitroHeld=nitroPointers.size>0};nitroButton.addEventListener('pointerup',nitroRelease);nitroButton.addEventListener('pointercancel',nitroRelease);nitroButton.addEventListener('lostpointercapture',nitroRelease);nitroButton.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('keydown',e=>{if(e.code==='KeyN'&&!document.getElementById('race').classList.contains('hide')){e.preventDefault();keys.add('KeyN')}});addEventListener('keyup',e=>{if(e.code==='KeyN')keys.delete('KeyN')});addEventListener('blur',()=>{nitroHeld=false;keys.delete('KeyN')});
  document.addEventListener('jd:race-start',()=>{nitroHeld=false;keys.delete('KeyN');state.nitroRemaining=vehicleTune.nitroSeconds;renderNitro(false)});
  // Garage listeners refresh the selected car after the race-start event begins.
  document.addEventListener('jd:vehicle',()=>{if(state.phase==='READY')state.nitroRemaining=vehicleTune.nitroSeconds;renderNitro(false)});
  style.textContent+=`.nitro-control{align-self:center;width:78px;margin-left:14px;border:2px solid #7394a5;background:#142631;color:#e3f8ff;border-radius:8px;padding:9px 5px;touch-action:none}.nitro-control:disabled{opacity:.5}.nitro-control b,.nitro-control small{display:block;font:11px monospace;margin-top:5px}.nitro-control small{font-size:9px}.nitro-bottles{display:flex;justify-content:center;gap:6px}.nitro-bottles i{position:relative;width:19px;height:43px;border:2px solid #c1dde8;border-radius:6px;background:linear-gradient(to top,#38bfe4 var(--fill),#173442 var(--fill));box-shadow:inset -4px 0 #0003}.nitro-bottles i:before{content:'';position:absolute;left:4px;top:-6px;width:7px;height:5px;background:#a8c9d9}.nitro-control.boosting{box-shadow:0 0 30px #42d5ff;border-color:#bdf1ff;background:#0d3d55;animation:jd-nitro-pulse .3s infinite alternate}@keyframes jd-nitro-pulse{from{transform:scale(1)}to{transform:scale(1.07)}}@media(max-width:720px){.nitro-control{width:55px;margin-left:5px;padding:7px 2px}.nitro-bottles i{width:14px;height:31px}.touch .key-hints{display:none!important}}`;
  style.textContent+=`.tyre-gauge{margin-top:6px}.tyre-gauge small{display:flex;justify-content:space-between;color:#eef1f2}.tyre-gauge i{position:relative;display:block;height:9px;margin:3px;background:#090b0d;border:2px solid #212529;border-radius:8px;overflow:hidden}.tyre-gauge em{display:block;height:100%;background:linear-gradient(90deg,#3d7bd6,#67cc91 55%,#e0a318 80%,#e54125);transition:width .12s}.tyre-gauge u{position:absolute;top:0;bottom:0;left:45%;width:33%;border-left:2px solid #fff;border-right:2px solid #fff;opacity:.65}.tyre-gauge[data-rating="READY"] .tyre-state{color:#67cc91}.tyre-gauge[data-rating="OVERHEATED"] .tyre-state,.tyre-gauge[data-rating="COLD"] .tyre-state{color:#ff8a7a}.track.burnout-smoke .car{filter:drop-shadow(0 10px 5px #0008) drop-shadow(-26px 8px 12px #cfd6daaa)}@media(orientation:landscape) and (max-height:560px){.tyre-gauge{margin-top:3px}.tyre-gauge i{height:7px}}`;
  style.textContent+=`.key-hints{margin-left:auto;margin-right:14px;align-self:center;display:grid;gap:8px}.key-hints span{display:flex;align-items:center;justify-content:flex-end;gap:5px}.key-hints kbd{min-width:34px;padding:7px 9px;text-align:center;background:#18212b;border:1px solid #596675;border-bottom-width:3px;border-radius:6px;font-weight:900}.key-hints b{width:78px;color:#a8b2bf;font-size:9px;letter-spacing:1px}.pedal.throttling{filter:brightness(.78);transform:translateY(4px);box-shadow:0 0 24px #ff531777}@media(max-width:720px){.key-hints{display:none}}`;
  style.textContent+='@media(max-width:720px){.key-hints{display:grid!important;margin-right:4px;transform:scale(.72);transform-origin:right center}.key-hints b{width:62px}.key-hints kbd{min-width:28px;padding:5px}}';
  const pedalPointers=new Set();
  const refreshThrottle=()=>{const active=pedalPointers.size>0||keys.has('Space')||keys.has('KeyW')||keys.has('ArrowUp');state.gas=active;pedal.classList.toggle('throttling',active)};
  const setThrottle=active=>{if(!active)pedalPointers.clear();refreshThrottle()};
  pedal.addEventListener('pointerdown',e=>{e.preventDefault();try{pedal.setPointerCapture(e.pointerId)}catch{}pedalPointers.add(e.pointerId);refreshThrottle()});
  const pedalRelease=e=>{e.preventDefault();pedalPointers.delete(e.pointerId);refreshThrottle()};
  pedal.addEventListener('pointerup',pedalRelease);
  pedal.addEventListener('pointercancel',pedalRelease);
  pedal.addEventListener('lostpointercapture',pedalRelease);
  pedal.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();keys.add('Space');refreshThrottle()}if(e.code==='KeyD'){debugOn=!debugOn;dbg.classList.toggle('on',debugOn)}});
  addEventListener('keyup',e=>{if(e.code==='Space'){e.preventDefault();keys.delete('Space');refreshThrottle()}});
  addEventListener('blur',()=>setThrottle(false));
  const clearHeldInputs=()=>{pedalPointers.clear();keys.delete('Space');keys.delete('KeyW');keys.delete('ArrowUp');keys.delete('KeyN');nitroHeld=false;refreshThrottle()};
  addEventListener('pagehide',clearHeldInputs);addEventListener('orientationchange',clearHeldInputs);
  // Gear buttons respond on pointerdown so they work while the pedal is held
  // with another finger (click can be suppressed/delayed during multi-touch).
  document.querySelectorAll('.shift button').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();shift(b.textContent.trim()==='N'?0:Number(b.textContent.trim()))});b.addEventListener('contextmenu',e=>e.preventDefault())});

  /* V0.2 visual direction: industrial street scene and analogue metal cockpit. */
  style.textContent+=`
  :root{--race-red:#d82e26}
  #race{background:#11151a}.bar{position:relative;z-index:20;height:46px;background:linear-gradient(#222831,#0d1116);border-bottom:1px solid #596169;box-shadow:0 3px 12px #0008}.bar:after{content:'JD // STREET SERIES';position:absolute;left:50%;bottom:4px;transform:translateX(-50%);font-size:8px;letter-spacing:3px;color:#78828d}
  .track{height:49vh;background:linear-gradient(#96a3ac 0 7%,#d8dde0 7% 9%,#bdc4c8 9% 33%,#eff1f1 33% 37%,#9ca3a7 37% 42%,#292d31 42% 100%);border-bottom:4px solid #06080a}.track:before{content:'';position:absolute;inset:0 0 58%;background:linear-gradient(90deg,transparent 0 3%,#25282b 3% 8%,transparent 8% 11%,#151719 11% 15%,transparent 15% 19%,#313438 19% 27%,transparent 27% 31%,#17191b 31% 38%,transparent 38% 45%,#2d3033 45% 54%,transparent 54% 61%,#17191b 61% 68%,transparent 68% 73%,#2b2e32 73% 82%,transparent 82% 88%,#151719 88% 94%,transparent 94%),linear-gradient(#090b0d,#33373a);clip-path:polygon(0 100%,0 44%,5% 12%,9% 12%,9% 0,13% 0,13% 52%,18% 52%,18% 0,23% 0,23% 34%,27% 63%,27% 0,36% 0,36% 100%,42% 100%,42% 0,53% 0,53% 100%,59% 100%,59% 23%,64% 23%,64% 0,71% 0,71% 56%,76% 56%,76% 0,85% 0,85% 100%,91% 100%,91% 45%,96% 15%,100% 15%,100% 100%);opacity:.96}.track:after{content:'';position:absolute;left:0;right:0;top:37%;height:16%;background:repeating-linear-gradient(135deg,transparent 0 15px,#53595d 16px 18px,transparent 19px 34px),linear-gradient(#ebeeee,#aeb5b9);border-top:3px solid #fafafa;border-bottom:3px solid #6e7478;box-shadow:0 5px #f3f4f4,0 7px #6a7074}.road{bottom:7%;height:4px;z-index:1;filter:drop-shadow(0 1px #333)}
  .car{z-index:4;filter:drop-shadow(0 10px 5px #0008)}.cpu{z-index:3;filter:saturate(.65) drop-shadow(0 8px 4px #0007)}.tree{left:auto;right:4%;top:8%;border:3px solid #555;border-radius:18px;background:linear-gradient(90deg,#131619,#3c4247 45%,#101214);box-shadow:0 8px 18px #0009}.tree i{box-shadow:inset 0 0 10px #000,0 0 0 2px #111}.tree .on{box-shadow:0 0 16px #ffb000}.tree .green{box-shadow:0 0 18px #20dd70}.msg{top:10%;padding:8px 22px;background:#080a0cbd;border:1px solid #757d83;border-radius:3px;font-size:clamp(18px,2.3vw,30px);letter-spacing:1px}
  .hud{position:relative;height:25vh;grid-template-columns:170px 125px 90px 1fr;padding:12px 4vw;background:linear-gradient(145deg,#d8dcde,#7e858a 36%,#cdd1d3 58%,#646b70);color:#161a1e;border-top:3px solid #eff1f2;border-bottom:3px solid #42494e;box-shadow:inset 0 7px 18px #fff5,inset 0 -8px 20px #0005}.hud:before{content:'';position:absolute;inset:8px 2.8vw;border:1px solid #555c61;border-radius:18px;box-shadow:inset 0 0 0 2px #dfe3e5;pointer-events:none}.hud>div{position:relative;z-index:1}.hud small{color:#30363b;font-weight:900;letter-spacing:1px}.dial{outline:7px solid #eef1f2!important;border-radius:50%;box-shadow:0 0 0 11px var(--race-red),0 0 0 14px #5d1512,inset 0 0 0 11px #111,4px 8px 18px #202428aa!important}.dial:after{background:radial-gradient(circle at 42% 35%,#fff 0 55%,#d7dcdf 73%,#91989d)!important;border-color:#777!important}.dialread b,.dialread small,.ticks span{color:#111!important;text-shadow:none}.needle{background:#c92020!important;box-shadow:0 0 0 1px #fff,0 0 5px #c00!important}.needle:after{content:'';position:absolute;width:14px;height:14px;border-radius:50%;background:#272b2e;bottom:-7px;left:-5px;border:2px solid #aab0b4}
  #speed{display:grid;place-content:center;width:104px;height:104px;border-radius:50%;background:radial-gradient(circle,#fff 0 57%,#d6dbde 58% 70%,#be201b 71% 78%,#f1f3f4 79% 87%,#555 88%);box-shadow:3px 7px 13px #2228;font-size:34px}.hud>div:nth-child(2) small{display:block;text-align:center;margin-top:-25px;position:relative}#gear{display:grid;place-content:center;width:68px;height:68px;background:#090b0d;color:#fff;border:5px solid #d5d9db;border-radius:10px;box-shadow:0 0 0 2px #545b60,inset 0 0 14px #000;font-family:monospace}.hud>div:nth-child(3) small{display:block;text-align:center;margin-top:5px}.progress{padding:16px 22px;background:#5f666b;border:1px solid #383e42;border-radius:8px;box-shadow:inset 0 0 0 2px #aeb4b8}.progress i{height:13px;border:2px solid #212529;background:#090b0d;border-radius:8px;overflow:hidden}.progress em{background:linear-gradient(90deg,#219743,#8aff9a);box-shadow:0 0 8px #67ff7d}.progress small{color:#eef1f2;text-shadow:0 1px #111}
  .touch{bottom:1.8vh;z-index:15}.shift{height:112px}.shift button{background:linear-gradient(#3b4248,#15191d);border:1px solid #777f85;box-shadow:inset 0 1px #ffffff55,0 3px 5px #0007}.shift button:active{background:var(--race-red)}.pedal{height:120px;background:linear-gradient(100deg,#383d41 0 22%,#111 23% 28%,#555b60 29% 46%,#111 47% 53%,#555b60 54% 72%,#111 73% 78%,#33383c 79%);border:5px solid #d6dadc;outline:3px solid #474e53;color:white;text-shadow:0 2px #000;box-shadow:6px 8px 12px #0008,inset 0 0 18px #000}@media(max-width:750px){.hud{grid-template-columns:112px 84px 58px 1fr}.dial{transform:scale(.72)}#speed{width:72px;height:72px;font-size:27px}.hud>div:nth-child(2) small{margin-top:-20px}.progress{padding:9px}.msg{top:7%}}
  `;

  // The garage module renders the selected pixel sprite; no interim legacy car.
  style.textContent+=`@media(max-height:520px) and (orientation:landscape){.bar{height:40px;font-size:11px}.bar:after{display:none}.track{height:40vh}.car{width:32vw}.cpu{width:27vw}.hud{height:25vh;padding:3px 4vw;grid-template-columns:95px 75px 55px 1fr;gap:12px}.dial{transform:scale(.55);transform-origin:left center}.hud>div:nth-child(2) small{font-size:9px}.progress{padding:7px 12px}.progress i{height:9px;margin:3px}.progress small{font-size:9px}.touch{bottom:8px}.shift{height:88px;width:154px}.pedal{height:91px;width:110px;font-size:12px}.key-hints{transform:scale(.8);transform-origin:right center}.msg{top:48px;font-size:14px;white-space:nowrap;padding:6px 12px}.tree{transform:scale(.65);transform-origin:top right}.hud b{font-size:30px}}`;
  style.textContent+=`.bar button{background:#222930;border:1px solid #707980;border-radius:4px;padding:6px 12px;color:#f3f5f6;font-weight:700}.cpu{opacity:1}.hud>div:nth-child(2){width:104px}.hud>div:nth-child(3){width:68px}@media(max-width:750px){.hud>div:nth-child(2){width:72px}.hud>div:nth-child(3){width:58px}#gear{width:58px}}`;
  // Anchor each car to its lane surface, independent of viewport width.
  style.textContent+=`.track{background:linear-gradient(#aebac2 0 25%,#929a9f 25% 34%,#353b40 34% 66%,#292e33 66% 100%)}.track:before{inset:0 0 75%}.track:after{top:25%;height:7%}.track .car{top:auto;bottom:3%;height:32%;width:auto;aspect-ratio:25/9;left:7%;filter:drop-shadow(0 4px 3px #0007)}.track .cpu{bottom:36%;height:28%;left:10%}.car svg{display:block;width:100%;height:100%}.road{bottom:33%;height:3px;opacity:.65}`;

  /* Mobile landscape fix: controls get their own row instead of overlaying
     the cockpit, and keyboard hints never show on touch devices. */
  style.textContent+=`
  .touch button{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
  @media(pointer:coarse){.key-hints{display:none!important}}
  @media(max-width:900px){.key-hints{display:none!important}}
  @media(orientation:landscape) and (max-height:560px){
    #race{display:flex;flex-direction:column;height:100dvh}
    .bar{flex:0 0 36px;height:36px}
    .track{flex:1 1 auto;height:auto;min-height:96px}
    .msg{top:44px;font-size:15px;padding:5px 14px;white-space:nowrap}
    .tree{transform:scale(.6);transform-origin:top right}
    .hud{flex:0 0 auto;height:auto;padding:5px 3vw;grid-template-columns:88px 66px 54px 1fr;gap:10px;align-items:center}
    .hud:before{inset:4px 1.6vw}
    .dial{width:84px!important;height:84px!important;outline-width:4px!important;box-shadow:0 0 0 6px var(--race-red),0 0 0 8px #5d1512,inset 0 0 0 6px #111!important}
    .dial:after{inset:8px}.needle{height:30px}.dialread{padding-top:24px}.dialread b{font-size:13px!important}
    .ticks span{font-size:7px}
    .hud>div:nth-child(2),.hud>div:nth-child(3){width:auto}
    #speed{width:60px;height:60px;font-size:21px}
    .hud>div:nth-child(2) small{margin-top:-14px;font-size:8px}
    #gear{width:48px;height:48px;font-size:24px;border-width:3px}
    .hud>div:nth-child(3) small{margin-top:2px;font-size:8px}
    .hud b{font-size:24px}
    .progress{padding:7px 12px}.progress i{height:9px;margin:3px}.progress small{font-size:9px}
    .touch{position:static;flex:0 0 auto;display:flex;align-items:stretch;gap:10px;padding:6px 3vw calc(6px + env(safe-area-inset-bottom));background:#11161d}
    .shift{width:186px;height:78px;flex:0 0 auto}
    .nitro-control{align-self:stretch;width:66px;margin:0;padding:4px 2px}
    .nitro-bottles i{width:13px;height:26px}
    .pedal{margin-left:auto;width:124px;height:78px;flex:0 0 auto;font-size:13px}
    .key-hints{display:none!important}
  }`;
  // Keep dealership assets on the same base path and deployment version as this game.
  const homeScript=document.createElement('script');
  const homeUrl=new URL('home.js',document.currentScript.src);
  homeUrl.search=new URL(document.currentScript.src).search;
  homeScript.type='module';homeScript.src=homeUrl.href;
  document.head.appendChild(homeScript);
  const dealershipScript=document.createElement('script');
  const dealershipUrl=new URL('./dealership.js',document.currentScript.src);
  dealershipUrl.search=new URL(document.currentScript.src).search;
  dealershipScript.type='module';dealershipScript.src=dealershipUrl.href;
  document.head.appendChild(dealershipScript);
  // Separate game module: no garage or drivetrain state is shared.
  const flappyScript=document.createElement('script');
  const flappyUrl=new URL('flappy-king.js',document.currentScript.src);
  flappyUrl.search=new URL(document.currentScript.src).search;
  flappyScript.type='module';flappyScript.src=flappyUrl.href;
  document.head.appendChild(flappyScript);
  const badgeScript=document.createElement('script');
  const badgeUrl=new URL('badge-breaker.js',document.currentScript.src);
  badgeUrl.search=new URL(document.currentScript.src).search;
  badgeScript.type='module';badgeScript.src=badgeUrl.href;
  document.head.appendChild(badgeScript);
  const penaltyScript=document.createElement('script');
  const penaltyUrl=new URL('penalty.js',document.currentScript.src);
  penaltyUrl.search=new URL(document.currentScript.src).search;
  penaltyScript.type='module';penaltyScript.src=penaltyUrl.href;
  document.head.appendChild(penaltyScript);
  const pubScript=document.createElement('script');
  const pubUrl=new URL('pub-tycoon.js',document.currentScript.src);
  pubUrl.search=new URL(document.currentScript.src).search;
  pubScript.type='module';pubScript.src=pubUrl.href;
  document.head.appendChild(pubScript);
  const dartsScript=document.createElement('script');
  const dartsUrl=new URL('darts-501.js',document.currentScript.src);
  dartsUrl.search=new URL(document.currentScript.src).search;
  dartsScript.type='module';dartsScript.src=dartsUrl.href;
  document.head.appendChild(dartsScript);
  const poolScript=document.createElement('script');
  const poolUrl=new URL('pool.js',document.currentScript.src);
  poolUrl.search=new URL(document.currentScript.src).search;
  poolScript.type='module';poolScript.src=poolUrl.href;
  document.head.appendChild(poolScript);
  const chessScript=document.createElement('script');
  const chessUrl=new URL('chess.js',document.currentScript.src);
  chessUrl.search=new URL(document.currentScript.src).search;
  chessScript.type='module';chessScript.src=chessUrl.href;
  document.head.appendChild(chessScript);
  const boxingScript=document.createElement('script');
  const boxingUrl=new URL('boxing.js',document.currentScript.src);
  boxingUrl.search=new URL(document.currentScript.src).search;
  boxingScript.type='module';boxingScript.src=boxingUrl.href;
  document.head.appendChild(boxingScript);
  const golfScript=document.createElement('script');
  const golfUrl=new URL('golf.js',document.currentScript.src);
  golfUrl.search=new URL(document.currentScript.src).search;
  golfScript.type='module';golfScript.src=golfUrl.href;
  document.head.appendChild(golfScript);
  const athleticsScript=document.createElement('script');
  const athleticsUrl=new URL('athletics.js',document.currentScript.src);
  athleticsUrl.search=new URL(document.currentScript.src).search;
  athleticsScript.type='module';athleticsScript.src=athleticsUrl.href;
  document.head.appendChild(athleticsScript);
  const bowlingScript=document.createElement('script');
  const bowlingUrl=new URL('bowling.js',document.currentScript.src);
  // Versioned so phones cannot keep a cached pre-fix bowling module;
  // bowling.js propagates the query to its model/renderer/css imports.
  bowlingUrl.search='?v=20261224-grounded-pins';
  bowlingScript.type='module';bowlingScript.src=bowlingUrl.href;
  document.head.appendChild(bowlingScript);

  // The scenery uses the same travelled metres as the race simulation.
  const track=document.querySelector('.track');
  const road=document.querySelector('.road');
  const ghostCar=document.createElement('div');
  ghostCar.className='car ghost-car';ghostCar.hidden=true;ghostCar.setAttribute?.('aria-hidden','true');
  track.appendChild(ghostCar);
  const ghostBadge=document.createElement('div');ghostBadge.className='ghost-badge';ghostBadge.hidden=true;track.appendChild(ghostBadge);
  let activeGhost=null,ghostEnabled=true;
  try{ghostEnabled=localStorage.getItem('jd-ghost-enabled')!=='false'}catch{}
  const ghostToggle=document.createElement('button');ghostToggle.type='button';ghostToggle.className='ghost-toggle';
  const renderGhostToggle=()=>{ghostToggle.textContent=ghostEnabled?'👻 GHOST: ON':'👻 GHOST: OFF';ghostToggle.setAttribute('aria-pressed',String(ghostEnabled));ghostToggle.setAttribute('aria-label',ghostEnabled?'Hide ghost car':'Show ghost car');const show=!!activeGhost&&ghostEnabled;ghostCar.hidden=!show;ghostBadge.hidden=!show};
  ghostToggle.onclick=()=>{ghostEnabled=!ghostEnabled;try{localStorage.setItem('jd-ghost-enabled',String(ghostEnabled))}catch{}renderGhostToggle();renderRoad()};
  const raceBar=document.querySelector('#race .bar');if(raceBar?.append)raceBar.append(ghostToggle);
  document.addEventListener?.('jd:ghost',e=>{activeGhost=e.detail?.ghost||null;ghostCar.innerHTML=e.detail?.art||'';renderGhostToggle();if(activeGhost)ghostBadge.textContent='👻 OVERALL PB '+Number(activeGhost.time).toFixed(2)+' S (INCL REACTION)';renderRoad()});
  const ghostDistAt=t=>{if(!activeGhost||!Array.isArray(activeGhost.distances)||t<=0)return 0;if(t>=activeGhost.time)return finishDistance;const pos=t/.2,i=Math.floor(pos),d=activeGhost.distances;const a=d[Math.min(i,d.length-1)],b=d[Math.min(i+1,d.length-1)];return a+(b-a)*(pos-i)};
  const finishLine=document.createElement('div');
  finishLine.className='finish-line';
  finishLine.innerHTML='<span>FINISH</span>';
  track.appendChild(finishLine);
  // Four times the visual travel, with one shared scale for all road objects.
  const finishDistance=402.336,metresToPixels=28;
  style.textContent+=`.ghost-car{opacity:.42;filter:grayscale(.4) drop-shadow(0 0 12px #7fd4ffcc);z-index:2;pointer-events:none}.ghost-toggle{font-size:10px;white-space:nowrap;padding:6px 8px}.ghost-badge{position:absolute;left:12px;top:44px;z-index:6;background:#0b2233cc;color:#bfe9ff;border:1px solid #7fd4ff;border-radius:4px;padding:4px 8px;font:700 11px monospace;letter-spacing:1px}.road{animation:none!important;transform:none!important;left:0;width:100%;background-position-x:var(--road-offset,0px)}.finish-line{position:absolute;top:34%;bottom:0;width:24px;z-index:2;pointer-events:none;background:conic-gradient(#f4f4ee 25%,#151a1e 0 50%,#f4f4ee 0 75%,#151a1e 0) 0 0/24px 24px;border-left:2px solid #fff;border-right:2px solid #fff;box-shadow:0 0 8px #0006}.finish-line span{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);padding:5px 10px;background:#111a20;color:#fff;font-size:12px;font-weight:900;letter-spacing:2px;border:1px solid #fff}.finish-line[hidden]{display:none}`;
  const renderRoad=()=>{
    const distance=state.dist||0;
    track.style?.setProperty('--speed-lines',String(state.nitroBoosting?.95:Math.min(.9,(state.speed||0)/220)));
    road.style.setProperty('--road-offset',`${-((distance*metresToPixels)%130)}px`);
    const playerNose=playerCar.offsetLeft+playerCar.offsetWidth*.962;
    const x=playerNose+(finishDistance-distance)*metresToPixels;
    finishLine.style.left=`${x}px`;
    finishLine.hidden=x>track.clientWidth+50||x< -50;
    // Keep the opponent in the same moving world as the player and finish.
    const cpuNose=cpuCar.offsetLeft+cpuCar.offsetWidth*.962;
    cpuCar.style.transform=`translateX(${playerNose-cpuNose+((state.cpu||0)-distance)*metresToPixels}px)`;
    if(activeGhost&&!ghostCar.hidden){const gd=ghostDistAt(state.time||0);ghostCar.style.transform=`translateX(${(gd-distance)*metresToPixels}px)`;const gap=gd-distance;ghostBadge.textContent='👻 OVERALL PB '+Number(activeGhost.time).toFixed(2)+' S'+(state.phase==='GO'?' • '+(gap>=0?'+':'')+gap.toFixed(0)+' M':'')}
  };
  let finishTimer;
  const startWithPhysics=startRace,finishWithResults=finish,menuWithPhysics=showMenu;
  startRace=()=>{clearTimeout(finishTimer);cancelAnimationFrame(raf);startWithPhysics();document.dispatchEvent(new CustomEvent('jd:race-start'));renderRoad()};
  showMenu=()=>{clearTimeout(finishTimer);state.phase='CANCELLED';document.dispatchEvent(new CustomEvent('jd:race-audio-stop'));menuWithPhysics()};
  finish=()=>{
    if(state.phase==='FINISHED'||(state.dist<finishDistance&&!state.foul))return;
    const wasFoul=!!state.foul;
    state.phase='FINISHED';
    if(state.raceWin!==false&&!wasFoul)state.dist=finishDistance;
    document.dispatchEvent(new CustomEvent('jd:race-finished',{detail:{win:wasFoul?false:(state.raceWin??state.dist>=state.cpu),perfect:state.perfect,launch:state.launch,foul:wasFoul,reaction:state.reaction,splits:state.splits||{},shifts:state.shifts||[],trapSpeed:Math.round(state.trapSpeed||state.speed),tyreTemp:Math.round(state.tyreTemp??25),tyreRating:(state.tyreTemp??25)<40?'COLD':(state.tyreTemp??25)<52?'WARMING':(state.tyreTemp??25)<=90?'READY':(state.tyreTemp??25)<=100?'HOT':'OVERHEATED',playerTime:state.playerFinishTime??state.time,cpuTime:state.cpuFinishTime,ghostSamples:state.ghostSamples||[]}}));
    renderRoad();
    feedback(wasFoul?'RED LIGHT!':'FINISH!');
    // Hold the crossing briefly so it is visible before showing the results.
    const completedRace=state;
    finishTimer=setTimeout(()=>{if(state===completedRace&&state.phase==='FINISHED')finishWithResults()},850);
  };
  const loopWithPhysics=loop;
  loop=t=>{loopWithPhysics(t);renderRoad();renderTyres()};
  addEventListener('resize',renderRoad);
  renderRoad();
})();
