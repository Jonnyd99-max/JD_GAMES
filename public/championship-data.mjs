const dataUrl=new URL('./dealership-data.mjs',import.meta.url);dataUrl.search=new URL(import.meta.url).search;
const {CLASSES,CARS,getCar,normaliseSave}=await import(dataUrl.href);
const tuningUrl=new URL('./tuning-data.mjs',import.meta.url);tuningUrl.search=new URL(import.meta.url).search;
const {tunedCar}=await import(tuningUrl.href);
const raceModelUrl=new URL('./race-model.mjs',import.meta.url);raceModelUrl.search=new URL(import.meta.url).search;
const {rivalSpeedAt,rivalVariance}=await import(raceModelUrl.href);
export {rivalVariance};
export function championshipStatus(save){
 const wins=normaliseSave(save).championship.wins;let unlocked=true;
 return CLASSES.map(cls=>{const opponents=CARS.filter(c=>c.classId===cls.id),beaten=opponents.filter(c=>wins.includes(c.id)).length,complete=beaten===5;const status={...cls,opponents,beaten,complete,unlocked};unlocked=unlocked&&complete;return status});
}
export function canEnterRace(save,opponentId){
 const current=normaliseSave(save),opponent=getCar(opponentId);if(!opponent)return {ok:false,error:'Choose a valid opponent.'};
 const cls=championshipStatus(current).find(c=>c.id===opponent.classId);
 if(!cls.unlocked)return {ok:false,error:'Beat all five opponents in the previous class to earn your licence.'};
 if(getCar(current.selected).classId!==opponent.classId)return {ok:false,error:'Select an owned '+cls.name+' car to enter this championship.'};
 return {ok:true,opponent,playerId:current.selected};
}
export function recordChampionshipWin(save,{opponentId,playerId,win}){
 const current=normaliseSave(save);if(!win||!current.owned.includes(playerId))return {save:current,newWin:false,licence:null};
 const eligible=canEnterRace({...current,selected:playerId},opponentId);
 if(!eligible.ok||current.championship.wins.includes(opponentId))return {save:current,newWin:false,licence:null};
 const next={...current,championship:{wins:[...current.championship.wins,opponentId]}};
 const status=championshipStatus(next).find(c=>c.id===eligible.opponent.classId);
 const index=CLASSES.findIndex(c=>c.id===status.id);
 return {save:next,newWin:true,licence:status.complete?(CLASSES[index+1]?.name||'Champion'):null};
}
export const RIVAL_BUILDS=[
 {name:'Club entrant',engine:0,wheels:0,turbo:0,nitro:0},
 {name:'Street tuned',engine:1,wheels:1,turbo:0,nitro:0},
 {name:'Sport prepared',engine:2,wheels:1,turbo:1,nitro:1},
 {name:'Competition build',engine:2,wheels:2,turbo:2,nitro:1},
 {name:'Class champion',engine:3,wheels:3,turbo:3,nitro:2}
];
// Quarter-mile benchmarks, calibrated against the real player drivetrain
// including shift delays. Cards show this nominal pace; each actual race
// applies rivalVariance() so no two runs are identical. Rivals never scale
// to the player's purchased upgrades.
const TARGET_TIMES={starter:[14,12.5,11,10,9],roadster:[11.8,10.5,9.4,8.5,7.8],muscle:[11.1,9.9,8.9,8.1,7.4],race:[10.2,9.2,8.2,7.3,6.75],super:[9.5,8.6,7.65,6.9,6.35]};
export function opponentProfile(id){
 const base=getCar(id)||CARS[0],level=CLASSES.findIndex(c=>c.id===base.classId),build=RIVAL_BUILDS[base.variant],car=tunedCar(base,build);
 const targetSeconds=TARGET_TIMES[base.classId][base.variant],reaction=.45-base.variant*.075,launch=8+level*2+base.variant;
 const seconds=targetSeconds-reaction;
 const distance=acceleration=>{const ramp=Math.min(seconds,(car.topSpeed-launch)/acceleration);return (launch*ramp+.5*acceleration*ramp*ramp+car.topSpeed*(seconds-ramp))*.44704};
 let low=.1,high=200;for(let i=0;i<60;i++){const mid=(low+high)/2;if(distance(mid)<402.336)low=mid;else high=mid}
 return {id:car.id,reaction,launch,acceleration:(low+high)/2,topSpeed:car.topSpeed,hp:car.hp,weight:car.weight,build:{...build},targetSeconds};
}
export function advanceRace(state,dt,previousDistance,profile){
 const beforeCpu=state.cpu||0,previousTime=state.time||0;
 const speed=t=>rivalSpeedAt(profile,t);
 state.cpu=beforeCpu+(speed(previousTime)+speed(previousTime+dt))*.5*.44704*dt;
 state.time=previousTime+dt;
 const end=402.336;
 // Record the CPU's crossing once, but keep the player's race and controls live.
 if(state.cpuFinishTime===undefined&&state.cpu>=end){const fraction=Math.max(0,Math.min(1,(end-beforeCpu)/Math.max(1e-9,state.cpu-beforeCpu)));state.cpuFinishTime=previousTime+dt*fraction}
 if(state.dist<end)return null;
 const part=Math.max(0,Math.min(1,(end-previousDistance)/Math.max(1e-9,state.dist-previousDistance)));
 state.playerFinishTime=previousTime+dt*part;
 const won=state.cpuFinishTime===undefined||state.playerFinishTime<state.cpuFinishTime;
 state.cpu=beforeCpu+(state.cpu-beforeCpu)*part;state.time=state.playerFinishTime;state.dist=end;
 if(!won)state.cpu=Math.max(state.cpu,end+1e-7);
 return won;
}

// --- Rival personalities ---------------------------------------------------
// Every opponent is a person now: a name, a taunt before the race, and a
// line for when you beat them. Order matches CARS (class, then variant).
const RIVAL_PEOPLE=[
 // Starter
 ['Mickey Vale','Hope that clutch is insured.','Beginner’s luck.'],
 ['Dana Whitlock','I shift cleaner than you park.','Fine. Rematch soon.'],
 ['Rocco Senn','You hear that? That’s me leaving.','Didn’t see that coming.'],
 ['Priya Nair','Numbers don’t lie. Neither do timeslips.','The numbers have spoken.'],
 ['Sal Moretti','Starter champion, kid. Earn it.','The crown’s heavy. Take it.'],
 // Roadster
 ['June Calloway','Top down, foot down.','Wind in my hair, dust in my teeth.'],
 ['Theo Marchetti','Style points count double.','Out-styled and out-run.'],
 ['Ines Duarte','I brake for nobody.','You braked for nobody faster.'],
 ['Caspar Lindt','Precision is my whole personality.','Precisely beaten. Noted.'],
 ['Vivienne Cross','Roadster royalty, darling.','Royalty bows. This once.'],
 // American Muscle
 ['Hank Delaney','No replacement for displacement.','Huh. Replacement found.'],
 ['Ruth Callahan','This V8 has seniority over you.','Respect earned, kid.'],
 ['Duke Ferraro','I launch like the rent’s due.','Rent’s paid. By you.'],
 ['Marla Quinn','Torque talks. You’re whispering.','Okay, you can talk.'],
 ['Big Earl Stokes','Muscle champion. Bring a bigger engine.','Bigger engine wins. Fair.'],
 // Race Car
 ['Sasha Volkov','Aero is just physics with confidence.','Physics wins again. Yours.'],
 ['Kenji Mori','Every gram is accounted for.','Your grams were faster.'],
 ['Lena Fischer','I have a spreadsheet for this race.','Updating the spreadsheet…'],
 ['Omar Haddad','Downforce and determination.','Determination: yours.'],
 ['Astrid Kane','Race champion. The grid is mine.','The grid has a new name.'],
 // Supercar
 ['Luca Bianchi','Twelve cylinders of Italian opera.','The opera ends. Bravo.'],
 ['Noor Alami','Electric silence, violent speed.','Silence, then your exhaust.'],
 ['Felix Wagner','Engineered. Not improvised.','Improvisation wins. Annoying.'],
 ['Celine Moreau','Elegance at 250 miles an hour.','Elegance, defeated gracefully.'],
 ['Victor Ash','JD Street Champion. Come and take it.','…Take it, then. Champion.'],
];
export function rivalPersonality(id){
 const car=getCar(id);if(!car)return{name:'CPU Rival',taunt:'',beatenLine:'',champion:false};
 const index=CARS.findIndex(c=>c.id===id),[name,taunt,beatenLine]=RIVAL_PEOPLE[index]||['CPU Rival','',''];
 return{name,taunt,beatenLine,champion:car.variant===4};
}
// Beating a class champion unlocks a double-money rematch against them.
export function isChampionRematch(save,opponentId){
 const car=getCar(opponentId);
 return !!car&&car.variant===4&&normaliseSave(save).championship.wins.includes(opponentId);
}
export const REMATCH_MULTIPLIER=2;

// --- Tournament: 8-car knockout -------------------------------------------
// Player plus seven rivals from their car's class (the five championship
// opponents, with the top two seeded twice as semi/final opposition in the
// other half). The player's path escalates: QF → SF → Final vs the champion.
// A foul eliminates you, same as a loss. Prizes escalate per round.
export const TOURNAMENT_ROUNDS=[
 {id:'QF',name:'Quarter-final',multiplier:1.25,variant:1},
 {id:'SF',name:'Semi-final',multiplier:1.75,variant:3},
 {id:'F',name:'Final',multiplier:2.5,variant:4},
];
export function tournamentOpponent(classId,roundIndex){
 const round=TOURNAMENT_ROUNDS[roundIndex];if(!round)return null;
 return CARS.find(c=>c.classId===classId&&c.variant===round.variant)||null;
}
export function tournamentField(classId){
 const cars=CARS.filter(c=>c.classId===classId);
 if(cars.length!==5)return[];
 // Eight slots: player seeded against variant 1; other ties simulated.
 return ['YOU',cars[1].id,cars[0].id,cars[3].id,cars[2].id,cars[4].id,cars[3].id,cars[4].id];
}
export function startTournament(save,classId){
 const current=normaliseSave(save),cls=CLASSES.find(c=>c.id===classId);
 if(!cls)return{ok:false,error:'Choose a valid class.'};
 const status=championshipStatus(current).find(c=>c.id===classId);
 if(!status.unlocked)return{ok:false,error:'Earn the '+cls.name+' licence first.'};
 if(getCar(current.selected).classId!==classId)return{ok:false,error:'Select an owned '+cls.name+' car for the tournament.'};
 return{ok:true,active:{classId,round:0,playerId:current.selected}};
}
// Pure progression: win advances, loss or foul eliminates, final win titles.
export function advanceTournament(active,{win=false,foul=false}={}){
 if(!active||!TOURNAMENT_ROUNDS[active.round])return{active:null,outcome:'none'};
 if(foul||!win)return{active:null,outcome:foul?'eliminated-foul':'eliminated'};
 if(active.round>=TOURNAMENT_ROUNDS.length-1)return{active:null,outcome:'champion'};
 return{active:{...active,round:active.round+1},outcome:'advanced'};
}

// Tournament prize multiplier for a round. Exactly this multiplier applies:
// a final against an already-beaten champion does NOT also stack the
// double-money rematch multiplier.
export function tournamentPrizeMultiplier(active){
 const round=active&&TOURNAMENT_ROUNDS[active.round];
 return round?round.multiplier:1;
}
// Abandoning ends the bracket cleanly; credits and titles already earned stay.
export function abandonTournament(save){
 const current=normaliseSave(save);
 return {...current,tournament:{titles:current.tournament.titles,active:null}};
}
