// Idle Pub Tycoon — pure model. No DOM, no storage, no timers: the UI
// passes elapsed seconds in, so balance is fully simulatable in tests.
export const SAVE_KEY='jd-pub-v1';
export const OFFLINE_CAP_SECONDS=8*3600;
export const OFFLINE_RATE=.5;
export const PRESTIGE_AT=600000; // lifetime earnings this run to open venue 2

export const DRINKS=[
 {id:'lager',name:'House Lager',icon:'🍺',price:5,unlock:0,stockCost:1.2},
 {id:'ale',name:'Real Ale',icon:'🍻',price:7,unlock:400,stockCost:1.8},
 {id:'cider',name:'Orchard Cider',icon:'🍎',price:8,unlock:1800,stockCost:2.2},
 {id:'cocktail',name:'Cocktails',icon:'🍹',price:14,unlock:9000,stockCost:4},
 {id:'food',name:'Kitchen Food',icon:'🍔',price:16,unlock:30000,stockCost:5},
];
export const STAFF=[
 {id:'bartender',name:'Bartender',icon:'🧑‍🍳',base:50,rate:1.2,blurb:'Pulls pints while you tap.'},
 {id:'chef',name:'Chef',icon:'👨‍🍳',base:350,rate:7,blurb:'Kitchen orders, steady money.'},
 {id:'entertainer',name:'Entertainer',icon:'🎤',base:2000,rate:38,blurb:'Keeps the room spending.'},
 {id:'manager',name:'Duty Manager',icon:'🧑‍💼',base:12000,rate:210,blurb:'Runs the floor like clockwork.'},
 {id:'promoter',name:'Promoter',icon:'📣',base:75000,rate:1250,blurb:'Queues round the block.'},
];
export const UPGRADES=[
 {id:'decor1',name:'Fresh Decor',icon:'🛋️',cost:600,mult:1.5,rep:6,blurb:'×1.5 all earnings, +6 reputation.'},
 {id:'kitchen1',name:'Kitchen Refit',icon:'🔥',cost:5000,mult:1.8,rep:8,blurb:'×1.8 all earnings, +8 reputation.'},
 {id:'garden',name:'Beer Garden',icon:'🌿',cost:25000,mult:2,rep:12,blurb:'×2 all earnings, +12 reputation.'},
 {id:'screens',name:'Big Screens',icon:'📺',cost:90000,mult:2.2,rep:10,blurb:'×2.2 all earnings, +10 reputation.'},
 {id:'rooftop',name:'Rooftop Terrace',icon:'🌆',cost:400000,mult:2.5,rep:15,blurb:'×2.5 all earnings, +15 reputation.'},
];
export const EVENTS=[
 {id:'quiz',name:'Quiz Night',icon:'🧠',cost:250,duration:60,mult:3,cooldown:180,rep:2},
 {id:'karaoke',name:'Karaoke',icon:'🎙️',cost:700,duration:60,mult:4,cooldown:180,rep:5},
 {id:'sport',name:'Live Sport',icon:'⚽',cost:6000,duration:90,mult:5,cooldown:600,rep:4},
];
const COST_GROWTH=1.16;
const num=(v,d=0)=>Number.isFinite(Number(v))?Math.max(0,Number(v)):d;
const int=(v,d=0)=>Math.floor(num(v,d));

export function createPub(now=Date.now()){
 return {cash:0,lifetime:0,runLifetime:0,serves:0,reputation:10,venues:1,stars:0,
  staff:Object.fromEntries(STAFF.map(x=>[x.id,0])),drinks:{lager:true},
  stock:Object.fromEntries(DRINKS.map(d=>[d.id,d.id==='lager'?60:0])),upgrades:{},
  event:null,eventCooldownUntil:0,daily:{date:'',target:0,progress:0,claimed:false},
  lastSeen:now};
}
export function normaliseSave(raw,now=Date.now()){
 const s=createPub(now);if(!raw||typeof raw!=='object')return s;
 s.cash=num(raw.cash);s.lifetime=num(raw.lifetime);s.runLifetime=num(raw.runLifetime);
 s.serves=int(raw.serves);s.reputation=Math.min(100,num(raw.reputation,10));
 s.venues=Math.min(1000,Math.max(1,int(raw.venues,1)));s.stars=Math.min(1000,int(raw.stars));
 for(const st of STAFF)s.staff[st.id]=Math.min(10000,int(raw.staff?.[st.id]));
 s.drinks={lager:true};for(const d of DRINKS)if(raw.drinks?.[d.id])s.drinks[d.id]=true;
 s.stock={};for(const d of DRINKS)s.stock[d.id]=Math.min(1e7,num(raw.stock?.[d.id],d.id==='lager'?60:0));
 s.upgrades={};for(const u of UPGRADES)if(raw.upgrades?.[u.id])s.upgrades[u.id]=true;
 if(raw.event&&EVENTS.some(e=>e.id===raw.event.id)&&num(raw.event.until)>now)
  s.event={id:raw.event.id,until:num(raw.event.until)};
 s.eventCooldownUntil=num(raw.eventCooldownUntil);
 if(raw.daily&&typeof raw.daily==='object')
  s.daily={date:String(raw.daily.date||''),target:int(raw.daily.target),progress:num(raw.daily.progress),claimed:!!raw.daily.claimed};
 s.lastSeen=num(raw.lastSeen,now)||now;
 return s;
}
export const staffCost=(s,id)=>{const st=STAFF.find(x=>x.id===id);return st?Math.ceil(st.base*Math.pow(COST_GROWTH,s.staff[id]||0)):Infinity};
export const upgradeMult=s=>UPGRADES.reduce((m,u)=>s.upgrades[u.id]?m*u.mult:m,1);
export const prestigeMult=s=>1+s.stars*.25;
export const reputationMult=s=>1+s.reputation/100;
export const eventMult=(s,now=Date.now())=>s.event&&s.event.until>now?(EVENTS.find(e=>e.id===s.event.id)?.mult||1):1;
export const bestDrink=s=>[...DRINKS].reverse().find(d=>s.drinks[d.id]&&(s.stock[d.id]||0)>0)||[...DRINKS].reverse().find(d=>s.drinks[d.id])||DRINKS[0];
export const stockedDrinks=s=>DRINKS.filter(d=>s.drinks[d.id]&&(s.stock[d.id]||0)>0);
// Out of stock on everything = trade at 25% (regulars nursing tap water).
export const stockFactor=s=>stockedDrinks(s).length?1:.25;
export function tapValue(s,now=Date.now()){
 return bestDrink(s).price*upgradeMult(s)*prestigeMult(s)*reputationMult(s)*eventMult(s,now)*stockFactor(s);
}
export function incomePerSecond(s,now=Date.now()){
 const base=STAFF.reduce((sum,st)=>sum+(s.staff[st.id]||0)*st.rate,0);
 return base*upgradeMult(s)*prestigeMult(s)*reputationMult(s)*eventMult(s,now)*stockFactor(s);
}
function earn(s,amount,{daily=true}={}){
 s.cash+=amount;s.lifetime+=amount;s.runLifetime+=amount;
 if(daily&&s.daily.date)s.daily.progress+=amount;
}
// Base idle rate without event/stock factors, for segmented accounting.
const baseIps=s=>STAFF.reduce((sum,st)=>sum+(s.staff[st.id]||0)*st.rate,0)
 *upgradeMult(s)*prestigeMult(s)*reputationMult(s);
function consumeStock(s,units){
 // Drink the best-stocked unlocked line first; never below zero.
 let left=units;
 for(const d of [...DRINKS].reverse()){
  if(left<=0)break;if(!s.drinks[d.id])continue;
  const take=Math.min(s.stock[d.id]||0,left);s.stock[d.id]-=take;left-=take;
 }
}
export function tapServe(s,now=Date.now()){
 const value=tapValue(s,now);earn(s,value);s.serves++;consumeStock(s,1);
 return value;
}
// Segmented advance: event expiry and stock exhaustion are honoured
// inside the interval, so closing/backgrounding cannot earn full rate
// on an empty cellar or an expired event. Stock drains 1 unit/£40 of
// full-rate-equivalent sales at any rate.
export function advance(s,seconds,{rate=1,startTime=Date.now(),daily=true}={}){
 let left=Math.max(0,Number(seconds)||0),gained=0,stockUsed=0,throttled=false;
 let cursor=startTime;
 while(left>0){
  const evActive=s.event&&s.event.until>cursor;
  const evLeft=evActive?Math.max(0,(s.event.until-cursor)/1000):Infinity;
  const stockTotal=DRINKS.reduce((a,d)=>a+(s.drinks[d.id]?(s.stock[d.id]||0):0),0);
  const ips=baseIps(s)*(evActive?(EVENTS.find(e=>e.id===s.event.id)?.mult||1):1);
  if(ips<=0)break;
  if(stockTotal>0){
   const secsToEmpty=stockTotal*40/(ips*rate||1);
   const seg=Math.min(left,evLeft,secsToEmpty);
   const g=ips*rate*seg;gained+=g;stockUsed+=g/40/rate;consumeStock(s,g/40/rate);
   left-=seg;cursor+=seg*1000;
   if(seg<=0)break;
  }else{
   throttled=true;
   const seg=Math.min(left,evLeft);
   gained+=ips*.05*rate*seg;left-=seg;cursor+=seg*1000;
   if(seg<=0)break;
  }
  if(s.event&&s.event.until<=cursor)s.event=null;
 }
 if(gained>0)earn(s,gained,{daily});
 return {gained,stockUsed,throttled};
}
export function tick(s,seconds,now=Date.now()){
 const dt=Math.max(0,Math.min(Number(seconds)||0,OFFLINE_CAP_SECONDS));
 const start=now-dt*1000;
 // Large/background gaps use offline half-rate rules beyond 10s.
 const active=Math.min(dt,10),away=Math.max(0,dt-10);
 let gained=advance(s,active,{rate:1,startTime:start}).gained;
 if(away>0)gained+=advance(s,away,{rate:OFFLINE_RATE,startTime:start+active*1000}).gained;
 if(s.event&&s.event.until<=now)s.event=null;
 s.lastSeen=Math.max(s.lastSeen||0,now);
 return gained;
}
export function offlineEarnings(s,now=Date.now()){
 const start=s.lastSeen||now;
 const away=Math.max(0,(now-start)/1000);
 const seconds=Math.min(away,OFFLINE_CAP_SECONDS);
 const r=advance(s,seconds,{rate:OFFLINE_RATE,startTime:start,daily:false});
 s.lastSeen=Math.max(start,now); // high-water: rollback cannot re-credit
 return {gained:r.gained,seconds,capped:away>OFFLINE_CAP_SECONDS,stockUsed:r.stockUsed,throttled:r.throttled};
}
export function buyStaff(s,id){
 const cost=staffCost(s,id);if(s.cash<cost)return false;
 s.cash-=cost;s.staff[id]=(s.staff[id]||0)+1;return true;
}
export function unlockDrink(s,id){
 const d=DRINKS.find(x=>x.id===id);
 if(!d||s.drinks[id]||s.cash<d.unlock)return false;
 s.cash-=d.unlock;s.drinks[id]=true;s.stock[id]=(s.stock[id]||0)+40;
 s.reputation=Math.min(100,s.reputation+3);return true;
}
export function restock(s,id,units=50){
 const d=DRINKS.find(x=>x.id===id);
 if(!d||!s.drinks[id])return false;
 const affordable=Math.floor(s.cash/d.stockCost);
 const buy=Math.min(units,affordable);if(buy<=0)return false;
 s.cash-=buy*d.stockCost;s.stock[id]=(s.stock[id]||0)+buy;return buy;
}
export function buyUpgrade(s,id){
 const u=UPGRADES.find(x=>x.id===id);
 if(!u||s.upgrades[id]||s.cash<u.cost)return false;
 s.cash-=u.cost;s.upgrades[id]=true;
 s.reputation=Math.min(100,s.reputation+u.rep);return true;
}
export function startEvent(s,id,now=Date.now()){
 const e=EVENTS.find(x=>x.id===id);
 if(!e||s.event||now<s.eventCooldownUntil||s.cash<e.cost)return false;
 s.cash-=e.cost;s.event={id,until:now+e.duration*1000};
 s.eventCooldownUntil=now+(e.duration+e.cooldown)*1000;
 s.reputation=Math.min(100,s.reputation+e.rep);return true;
}
// Daily goal: deterministic per calendar date, scaled to current income.
export function ensureDaily(s,dateStr){
 if(s.daily.date===dateStr&&s.daily.target>0)return s.daily;
 let h=0;for(const c of dateStr)h=(h*31+c.charCodeAt(0))>>>0;
 const base=Math.max(300,baseIps(s)*900);
 s.daily={date:dateStr,target:Math.round(base*(0.8+(h%50)/100)),progress:0,claimed:false};
 return s.daily;
}
export const dailyReward=s=>Math.round(s.daily.target*.35);
export function claimDaily(s){
 if(!s.daily.date||s.daily.claimed||s.daily.progress<s.daily.target)return 0;
 s.daily.claimed=true;const reward=dailyReward(s);earn(s,reward,{daily:false});return reward;
}
export const canPrestige=s=>s.runLifetime>=PRESTIGE_AT;
export const prestigeStars=s=>1+Math.floor(s.runLifetime/(PRESTIGE_AT*4));
export function prestige(s,now=Date.now()){
 if(!canPrestige(s))return false;
 const starsEarned=prestigeStars(s);
 const keep={venues:s.venues+1,stars:s.stars+starsEarned,lifetime:s.lifetime,
  serves:s.serves,reputation:Math.min(100,25+s.reputation*.25),daily:{...s.daily},
  eventCooldownUntil:s.eventCooldownUntil||0,lastSeen:Math.max(s.lastSeen||0,now)};
 Object.assign(s,createPub(keep.lastSeen),keep);
 return starsEarned;
}
export const fmt=n=>{
 n=num(n);
 if(n>=1e9)return '£'+(n/1e9).toFixed(2)+'bn';
 if(n>=1e6)return '£'+(n/1e6).toFixed(2)+'m';
 if(n>=1e4)return '£'+(n/1e3).toFixed(1)+'k';
 return '£'+n.toFixed(n<100?2:0);
};
