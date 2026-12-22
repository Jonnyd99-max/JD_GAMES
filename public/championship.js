const assetUrl=name=>{const url=new URL(name,import.meta.url);url.search=new URL(import.meta.url).search;return url.href};
const {CLASSES,CARS,getCar,carArt,selectCar,racePrize,credits}=await import(assetUrl('./dealership-data.mjs'));
const {dailyChallenge,dateString,dailyScoredAvailable,dailyReward,seededRandom,cleanDaily,previousDateString}=await import(assetUrl('./ghost-daily.mjs'));
const {championshipStatus,canEnterRace,opponentProfile,advanceRace,rivalVariance,rivalPersonality,isChampionRematch,REMATCH_MULTIPLIER,TOURNAMENT_ROUNDS,tournamentOpponent,startTournament,advanceTournament,tournamentPrizeMultiplier,abandonTournament}=await import(assetUrl('./championship-data.mjs'));
import {customizeCars} from './car-customizer.mjs';
export function createChampionship(api){
 const css=document.createElement('link');css.rel='stylesheet';css.href=assetUrl('./championship.css');document.head.append(css);
 const panel=document.createElement('section');panel.id='championship';panel.className='screen hide dealership-screen';document.body.append(panel);
 const raceButton=document.querySelector('#menu .start');raceButton.textContent='RACE — CHAMPIONSHIPS →';
 const originalStart=window.startRace;let activeClass=null,eventId=null,attempt=null,view='classes',lastTournamentOutcome=null,lastLaunchOpts={};
 const notice=document.createElement('p');notice.className='champ-result';notice.setAttribute('role','status');document.querySelector('#results .result .stats').after(notice);
 const returnButton=document.createElement('button');returnButton.textContent='BACK TO CHAMPIONSHIP →';document.querySelector('#results .result').append(returnButton);
 function tournamentHtml(save){
  const active=save.tournament?.active,car=getCar(save.selected);
  if(!active)return `<div class="champ-entry"><div><strong>8-CAR KNOCKOUT</strong><span>Your selected car: ${car.name} (${CLASSES.find(c=>c.id===car.classId)?.name}). Three wins take the trophy. Foul = eliminated.</span></div><button data-tournament-start>START — ${TOURNAMENT_ROUNDS[0].name.toUpperCase()} →</button></div><p class="champ-alert">Prizes: QF ×${TOURNAMENT_ROUNDS[0].multiplier} · SF ×${TOURNAMENT_ROUNDS[1].multiplier} · Final ×${TOURNAMENT_ROUNDS[2].multiplier} of the rival's race prize, plus streak/daily bonuses. Progress saves between rounds.</p>`;
  const round=TOURNAMENT_ROUNDS[active.round],opp=tournamentOpponent(active.classId,active.round),person=rivalPersonality(opp.id);
  return `<div class="champ-entry"><div><small>${CLASSES.find(c=>c.id===active.classId)?.name.toUpperCase()} TOURNAMENT</small><strong>${round.name} vs ${person.name}</strong><span>“${person.taunt}” · ${opp.name} · WIN ${credits(Math.floor(racePrize(opp.id)*round.multiplier))} CR + BONUSES · FOUL = OUT</span></div><div><button data-tournament-race>RACE ${round.id} →</button><button data-tournament-abandon>ABANDON</button></div></div>
  <div class="bracket">${TOURNAMENT_ROUNDS.map((r,i)=>{const o=tournamentOpponent(active.classId,i);return `<div class="bracket-round ${i===active.round?'current':i<active.round?'done':''}"><small>${r.name.toUpperCase()}</small><strong>${i<active.round?'✓ ':''}vs ${rivalPersonality(o.id).name}</strong><span>×${r.multiplier} prize</span></div>`}).join('<div class="bracket-arrow">→</div>')}<div class="bracket-arrow">→</div><div class="bracket-round trophy"><small>TROPHY</small><strong>🏆</strong><span>${save.tournament?.titles||0} won</span></div></div>`;
 }
 function dailyHtml(save){
  const car=getCar(save.selected),today=dateString();
  const challenge=dailyChallenge(today,car.classId,CARS.filter(c=>c.classId===car.classId).map(c=>c.id));
  const opp=getCar(challenge.opponentId),person=rivalPersonality(opp.id),daily=cleanDaily(save.daily);
  const scored=dailyScoredAvailable(daily,today);
  const classIndex=CLASSES.findIndex(c=>c.id===car.classId);
  const reward=dailyReward({win:true,classIndex,streak:scored&&daily.lastScoredDate===previousDateString(today)?daily.streak+1:1});
  const ghost=save.ghosts?.[car.id];
  return `<div class="tournament-entry daily-entry"><div><strong>📅 DAILY CHALLENGE — ${today}</strong><span>vs ${person.name} (${opp.name}) · ${challenge.condition.name}: ${challenge.condition.detail} Class: ${CLASSES[classIndex].name} · resets at local midnight · seeded from your local date + class (casual local challenge — device clock/save are editable, no anti-cheat or global leaderboard).${scored?` One scored attempt: win pays +${credits(reward)} CR daily bonus on top of the race prize.`:' Scored attempt used — practice runs only until tomorrow.'}${daily.streak?` 🔥 ${daily.streak}-day attempt streak (best ${daily.bestStreak}; a foul still counts as an attempt).`:''}${ghost?` 👻 Your ${car.name} overall PB ghost: ${ghost.time.toFixed(2)} S incl. reaction (best in any conditions/setup, not daily-only).`:' Finish a race in this car to set your overall PB ghost.'}</span></div><button data-daily>${scored?'RACE DAILY →':'PRACTICE DAILY →'}</button></div>`;
 }
 function render(message=''){
  const save=api.getSave(),classes=championshipStatus(save),cls=classes.find(c=>c.id===activeClass),car=getCar(save.selected);
  panel.innerHTML=`<header class="dealer-header"><button class="dealer-back" data-back>${cls?'‹ ALL CLASSES':'‹ MAIN MENU'}</button><span class="dealer-brand">JD <b>STREET LICENCES</b></span><span>${save.championship.wins.length} / 25 WINS</span></header><div class="dealer-heading"><div><p class="dealer-eyebrow">${cls?'CLASS '+(CLASSES.findIndex(c=>c.id===cls.id)+1)+' / '+cls.beaten+' OF 5 BEATEN':'FIVE CLASSES / ONE CHAMPION'}</p><h1>${view==='tournament'?'Tournament.':cls?cls.name:'Earn your next licence.'}</h1></div><p>${cls?'Win each separate race to complete this class. Losses never remove your previous wins.':'Beat all five opponents in each class to unlock the next. Progress is saved on this device.'}</p></div><p class="champ-alert" role="status">${api.getError()||message}</p>
  ${view==='tournament'?tournamentHtml(save):cls?`<div class="champ-entry"><div class="champ-player">${carArt(car)}<div><small>YOUR SELECTED CAR</small><strong>${car.name}</strong><span>${car.classId===cls.id?'CLASS ELIGIBLE':'DIFFERENT CLASS — SELECT A '+cls.name.toUpperCase()+' CAR'}</span></div></div><div><label>RACE CAR<select aria-label="Championship car">${save.owned.map(id=>`<option value="${id}" ${id===save.selected?'selected':''}>${getCar(id).name}</option>`).join('')}</select></label><button data-dealer>VISIT DEALERSHIP →</button></div></div>${cls.complete?'<p class="champ-complete">✓ CLASS PASSED — '+(classes[classes.indexOf(cls)+1]?classes[classes.indexOf(cls)+1].name+' licence unlocked.':'JD Street Champion — all classes complete!')+'</p>':''}<div class="champ-grid opponents">${cls.opponents.map((c,i)=>{const won=save.championship.wins.includes(c.id),eligible=canEnterRace(save,c.id),rival=opponentProfile(c.id);return `<article class="champ-card ${won?'complete':''}"><span class="dealer-eyebrow">RACE 0${i+1} · ${won?'BEATEN ✓':'TO BEAT'}</span>${carArt(c)}<h2>${rivalPersonality(c.id).name}</h2><p class="rival-car">${c.name}${rivalPersonality(c.id).champion?' · CLASS CHAMPION':''}</p><p class="rival-taunt">“${rivalPersonality(c.id).taunt}”</p><p>${rival.hp} HP · ${rival.weight} KG · ${rival.topSpeed} MPH</p><p class="rival-build">${rival.build.name}<br>ENGINE ${rival.build.engine} · WHEELS ${rival.build.wheels}<br>TURBO ${rival.build.turbo} · NITRO ${rival.build.nitro}</p><p class="rival-target">TARGET: ${rival.targetSeconds.toFixed(2)} S</p><p>WIN: ${credits(racePrize(c.id)*(isChampionRematch(save,c.id)?REMATCH_MULTIPLIER:1))} CR${isChampionRematch(save,c.id)?' (DOUBLE-MONEY REMATCH)':''} + BONUSES<br>FINISH LOSS: ${credits(Math.floor(racePrize(c.id)*(isChampionRematch(save,c.id)?REMATCH_MULTIPLIER:1)*.25))} CR</p><button data-race="${c.id}" ${!eligible.ok||api.getError()?'disabled':''}>${isChampionRematch(save,c.id)?'REMATCH — DOUBLE MONEY':won?'RACE AGAIN':eligible.ok?'RACE →':'MATCHING CLASS REQUIRED'}</button></article>`}).join('')}</div>`:
  `<div class="champ-grid">${classes.map((c,i)=>`<button class="champ-card ${c.complete?'complete':''} ${!c.unlocked?'locked':''}" data-class="${c.id}" ${!c.unlocked?'disabled':''}><span class="dealer-eyebrow">CLASS 0${i+1} · ${c.complete?'PASSED ✓':c.unlocked?'OPEN':'LOCKED'}</span>${carArt(c.opponents[0])}<h2>${c.name}</h2><p>${c.beaten} / 5 OPPONENTS BEATEN</p><progress value="${c.beaten}" max="5" aria-label="${c.name} progress"></progress><strong>${c.complete?'REPLAY RACES →':c.unlocked?'SELECT CLASS →':'COMPLETE '+classes[i-1]?.name.toUpperCase()}</strong></button>`).join('')}</div>`}
  ${view!=='tournament'?dailyHtml(save):''}
  ${view!=='tournament'?`<div class="tournament-entry"><div><strong>🏆 TOURNAMENT — 8-CAR KNOCKOUT</strong><span>Quarter-final → Semi-final → Final vs the class champion. Prizes ×1.25 / ×1.75 / ×2.5. One foul and you're out.${save.tournament?.titles?` Titles won: ${save.tournament.titles}.`:''}${save.tournament?.active?' Tournament in progress — resume it!':''}</span></div><button data-tournament>${save.tournament?.active?'RESUME TOURNAMENT →':'ENTER TOURNAMENT →'}</button></div>`:''}
  <footer class="dealer-footnote">MATCHING CLASS CAR REQUIRED · UPGRADES ALLOWED · REPLAY WINS TO EARN CREDITS</footer>`;
  const player=panel.querySelector('.champ-player');if(player)customizeCars(player,save);
 }
 function open(classId=null){api.freshSave();attempt=null;activeClass=classId;view=lastTournamentOutcome?'tournament':'classes';window.show('championship');render(lastTournamentOutcome||'');lastTournamentOutcome=null;window.scrollTo(0,0)}
 function launch(id,opts={}){if(!api.freshSave()){render();return}const active=api.getSave().tournament?.active;if(active&&!opts.tournament){view='tournament';window.show('championship');render('Tournament in progress — finish or abandon it before racing elsewhere.');return}if(opts.tournament&&(!active||active.classId!==opts.tournament.classId||active.round!==opts.tournament.round||active.playerId!==opts.tournament.playerId||api.getSave().selected!==active.playerId||tournamentOpponent(active.classId,active.round)?.id!==id)){view='tournament';window.show('championship');render('Tournament entry is locked — resume the bracket as entered.');return}let entry;
  if(opts.daily){
   const save=api.getSave(),car=getCar(save.selected),opp=getCar(id);
   if(!opp||opp.classId!==car.classId){window.show('championship');render('Daily challenge is for your selected car class.');return}
   // Recompute scored/practice at launch: race-again after the scored
   // attempt is practice, never a second scored run.
   opts={...opts,daily:{...opts.daily,scored:dailyScoredAvailable(cleanDaily(save.daily),opts.daily.date)}};
   entry={ok:true,opponent:opp,playerId:save.selected};
  }else{
   entry=canEnterRace(api.getSave(),id);if(!entry.ok){window.show('championship');render(entry.error);return}
  }eventId=id;lastLaunchOpts=opts;activeClass=entry.opponent.classId;attempt={opponentId:id,playerId:entry.playerId,...opts};notice.textContent='';
  let profile;
  if(opts.daily){
   profile=rivalVariance(opponentProfile(id),seededRandom(opts.daily.challenge.formSeed));
   profile={...profile,acceleration:profile.acceleration*opts.daily.challenge.condition.rivalPace,topSpeed:profile.topSpeed*(0.99+opts.daily.challenge.condition.rivalPace*0.01)};
  }else profile=rivalVariance(opponentProfile(id));
  document.dispatchEvent(new CustomEvent('jd:race-conditions',{detail:{grip:opts.daily?opts.daily.challenge.condition.grip:1}}));
  document.dispatchEvent(new CustomEvent('jd:opponent',{detail:{profile,advance:advanceRace}}));originalStart();document.getElementById('cpuCar').innerHTML=carArt(entry.opponent);const person=rivalPersonality(id);document.querySelector('#race .bar b').textContent=(opts.tournament?TOURNAMENT_ROUNDS[opts.tournament.round].name.toUpperCase()+' · ':opts.daily?(opts.daily.scored?'DAILY · ':'DAILY PRACTICE · '):'')+'VS '+person.name.toUpperCase()+' — “'+person.taunt+'”';}
 raceButton.onclick=()=>open();returnButton.onclick=()=>open(activeClass);
 // Existing "race again" controls must retry the same eligible opponent.
 window.startRace=()=>{const save=api.getSave();if(save.tournament?.active||lastLaunchOpts.tournament){view='tournament';open();return}
  if(lastLaunchOpts.daily&&lastLaunchOpts.daily.date!==dateString()){const car=getCar(save.selected),today=dateString();const challenge=dailyChallenge(today,car.classId,CARS.filter(c=>c.classId===car.classId).map(c=>c.id));return launch(challenge.opponentId,{daily:{date:today,challenge,scored:dailyScoredAvailable(cleanDaily(save.daily),today)}})}
  return eventId?launch(eventId,lastLaunchOpts):open()};
 panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.hasAttribute('data-back')){if(view==='tournament'){view='classes';render()}else if(activeClass)open();else window.showMenu();return}if(b.dataset.class){activeClass=b.dataset.class;render();return}if(b.dataset.race){const rematch=isChampionRematch(api.getSave(),b.dataset.race);launch(b.dataset.race,rematch?{rematch:true,prizeMultiplier:REMATCH_MULTIPLIER}:{});return}
  if(b.hasAttribute('data-daily')){const save=api.getSave(),car=getCar(save.selected),today=dateString();const challenge=dailyChallenge(today,car.classId,CARS.filter(c=>c.classId===car.classId).map(c=>c.id));launch(challenge.opponentId,{daily:{date:today,challenge,scored:dailyScoredAvailable(cleanDaily(save.daily),today)}});return}
  if(b.hasAttribute('data-tournament')){view='tournament';render();return}
  if(b.hasAttribute('data-tournament-start')){if(!api.freshSave()){render();return}const save=api.getSave();const started=startTournament(save,save.selected?getCar(save.selected).classId:null);if(!started.ok){render(started.error);return}if(api.persist({...save,tournament:{...save.tournament,active:started.active}}))render('Tournament started — good luck.');else render(api.getError());return}
  if(b.hasAttribute('data-tournament-race')){const active=api.getSave().tournament?.active;if(!active){render();return}const opp=tournamentOpponent(active.classId,active.round);launch(opp.id,{tournament:active,prizeMultiplier:tournamentPrizeMultiplier(active)});return}
  if(b.hasAttribute('data-tournament-abandon')){const save=api.getSave();if(api.persist(abandonTournament(save)))render('Tournament abandoned. Credits and titles kept.');return}if(b.hasAttribute('data-dealer'))document.getElementById('dealership-menu').click()});
 panel.addEventListener('change',e=>{if(!e.target.matches('select'))return;if(!api.freshSave()){render();return}const result=selectCar(api.getSave(),e.target.value);const ok=result.ok&&api.persist(result.save);render(ok?'Car selected.':result.error||api.getError())});
 window.addEventListener('keydown',e=>{if(!panel.classList.contains('hide')&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyQ','KeyE','KeyN'].includes(e.code))e.stopImmediatePropagation()},true);
 return {takeAttempt(){const current=attempt;attempt=null;return current},showResult(result,detail={},attemptInfo=null){
   const person=attemptInfo?rivalPersonality(attemptInfo.opponentId):null;
   if(attemptInfo?.tournament){
     const save=api.getSave(),live=save.tournament?.active,matches=live&&live.classId===attemptInfo.tournament.classId&&live.round===attemptInfo.tournament.round&&live.playerId===attemptInfo.tournament.playerId;const step=matches?advanceTournament(live,{win:detail.win,foul:detail.foul}):{active:live||null,outcome:'none'};
     const titles=(save.tournament?.titles||0)+(step.outcome==='champion'?1:0);
     api.persist({...save,tournament:{titles,active:step.active}});
     lastTournamentOutcome=step.outcome==='champion'?'🏆 TOURNAMENT CHAMPION! Trophy added to your cabinet.':step.outcome==='advanced'?'Through to the '+TOURNAMENT_ROUNDS[step.active.round].name+'!':step.outcome==='eliminated-foul'?'Red light — eliminated, no prize for that race. Credits and titles kept — start a new tournament when ready.':step.outcome==='eliminated'?'Eliminated from the tournament. Credits and titles kept — start a new tournament when ready.':'';
     notice.textContent=lastTournamentOutcome+(person&&detail.win?' '+person.name+': “'+person.beatenLine+'”':'');
     returnButton.textContent='BACK TO TOURNAMENT →';return;
   }
   returnButton.textContent='BACK TO CHAMPIONSHIP →';
   if(attemptInfo?.daily){notice.textContent=detail.dailyText||(attemptInfo.daily.scored?'Daily challenge complete.':'Daily practice complete — scored attempt already used today.');return}
   notice.textContent=(result.licence==='Champion'?'ALL FIVE CLASSES PASSED — JD STREET CHAMPION!':result.licence?result.licence.toUpperCase()+' LICENCE EARNED!':result.newWin?'OPPONENT BEATEN — WIN SAVED':'RETRY OR CHOOSE ANOTHER OPPONENT')+(person&&detail.win?' '+person.name+': “'+person.beatenLine+'”':'')+(attemptInfo?.rematch&&detail.win?' Double-money rematch won!':'');
  },opponentId:()=>eventId};
}
