import test from 'node:test';import assert from 'node:assert/strict';
import {createPub,normaliseSave,tapServe,tick,buyStaff,staffCost,unlockDrink,restock,
 buyUpgrade,startEvent,eventMult,offlineEarnings,OFFLINE_CAP_SECONDS,ensureDaily,claimDaily,
 canPrestige,prestige,PRESTIGE_AT,incomePerSecond,tapValue,stockFactor,DRINKS,STAFF} from '../public/pub-model.mjs';
const T0=1_800_000_000_000;
test('tap earns, counts serves, drains stock',()=>{
 const s=createPub(T0),v=tapServe(s,T0);
 assert.ok(v>0);assert.equal(s.cash,v);assert.equal(s.serves,1);assert.equal(s.stock.lager,59);
});
test('staff cost grows and idle income ticks',()=>{
 const s=createPub(T0);s.cash=10000;
 assert.ok(buyStaff(s,'bartender'));const c1=staffCost(s,'bartender');
 assert.ok(buyStaff(s,'bartender'));assert.ok(staffCost(s,'bartender')>c1);
 const before=s.cash;assert.ok(tick(s,60,T0+60000)>0);assert.ok(s.cash>before);
});
test('cannot buy what you cannot afford',()=>{
 const s=createPub(T0);
 assert.equal(buyStaff(s,'promoter'),false);assert.equal(unlockDrink(s,'food'),false);
 assert.equal(buyUpgrade(s,'rooftop'),false);assert.equal(startEvent(s,'sport',T0),false);
 assert.equal(s.cash,0);
});
test('drinks unlock raises tap value; restock respects cash',()=>{
 const s=createPub(T0);s.cash=1000;const v0=tapValue(s,T0);
 assert.ok(unlockDrink(s,'ale'));assert.ok(tapValue(s,T0)>v0);
 s.cash=9;const bought=restock(s,'ale',50);
 assert.equal(bought,5);assert.ok(s.cash>=0);
});
test('out of stock throttles trade to 25%',()=>{
 const s=createPub(T0);s.stock.lager=0;
 assert.equal(stockFactor(s),.25);
 const dry=tapValue(s,T0);s.stock.lager=10;
 assert.ok(Math.abs(tapValue(s,T0)-dry*4)<1e-9);
});
test('events multiply, expire, and cool down',()=>{
 const s=createPub(T0);s.cash=10000;
 assert.ok(startEvent(s,'quiz',T0));assert.equal(eventMult(s,T0+1000),3);
 assert.equal(startEvent(s,'karaoke',T0+1000),false); // one at a time
 tick(s,61,T0+61000);assert.equal(s.event,null);
 assert.equal(startEvent(s,'quiz',T0+62000),false); // cooldown
 assert.ok(startEvent(s,'quiz',T0+300000));
});
test('offline earnings capped at 8h and half rate',()=>{
 const s=createPub(T0);s.cash=1e6;buyStaff(s,'manager');s.stock.lager=1e7;s.lastSeen=T0;
 const ips=incomePerSecond(s,T0);
 const r=offlineEarnings(s,T0+48*3600*1000);
 assert.equal(r.capped,true);assert.equal(r.seconds,OFFLINE_CAP_SECONDS);
 assert.ok(Math.abs(r.gained-ips*OFFLINE_CAP_SECONDS*.5)<1);
 const s2=createPub(T0);s2.lastSeen=T0;
 assert.equal(offlineEarnings(s2,T0-5000).gained,0); // clock skew safe
});
test('daily goal deterministic, claimable once',()=>{
 const s=createPub(T0);ensureDaily(s,'2026-12-23');
 const target=s.daily.target;ensureDaily(s,'2026-12-23');
 assert.equal(s.daily.target,target);
 assert.equal(claimDaily(s),0);
 s.daily.progress=target;assert.ok(claimDaily(s)>0);assert.equal(claimDaily(s),0);
 ensureDaily(s,'2026-12-24');assert.equal(s.daily.claimed,false);
});
test('prestige resets run, keeps stars/venues, boosts earnings',()=>{
 const s=createPub(T0);s.cash=5000;s.runLifetime=PRESTIGE_AT;s.lifetime=PRESTIGE_AT;
 s.staff.bartender=10;s.upgrades.decor1=true;
 assert.ok(canPrestige(s));const tapBefore=tapValue(s,T0);
 assert.ok(prestige(s)>=1);
 assert.equal(s.venues,2);assert.ok(s.stars>=1);assert.equal(s.cash,0);
 assert.equal(s.staff.bartender,0);assert.equal(s.runLifetime,0);
 assert.equal(canPrestige(s),false);
 // star multiplier present in fresh run
 const fresh=createPub(T0);assert.ok(tapValue(s,T0)>tapValue(fresh,T0)*1.1);
 assert.ok(tapBefore>0);
});
test('save normalisation rejects junk',()=>{
 const s=normaliseSave({cash:-5,staff:{bartender:'x',chef:3},stock:{lager:-2},
  event:{id:'nope',until:T0+9999},reputation:999},T0);
 assert.equal(s.cash,0);assert.equal(s.staff.bartender,0);assert.equal(s.staff.chef,3);
 assert.equal(s.stock.lager,0);assert.equal(s.event,null);assert.equal(s.reputation,100);
 assert.equal(normaliseSave(null,T0).cash,0);
});
test('balance: greedy player reaches prestige in a sane session arc',()=>{
 // Simulate 1 tap/sec + greedy buys (cheapest payback first), restocking.
 const s=createPub(T0);let now=T0,seconds=0;
 while(!canPrestige(s)&&seconds<6*3600){
  now+=1000;seconds++;
  tapServe(s,now);tick(s,1,now);
  if(seconds%30===0)for(const d of DRINKS)if(s.drinks[d.id]&&(s.stock[d.id]||0)<30)restock(s,d.id,100);
  for(const d of DRINKS)unlockDrink(s,d.id);
  // buy best rate-per-pound staff affordable, keep a float for stock
  let best=null,bestRatio=0;
  for(const st of STAFF){const c=staffCost(s,st.id);
   if(s.cash>c+200&&st.rate/c>bestRatio){best=st.id;bestRatio=st.rate/c}}
  if(best)buyStaff(s,best);
 }
 assert.ok(canPrestige(s),`prestige not reached in ${seconds}s, runLifetime=${Math.round(s.runLifetime)}`);
 assert.ok(seconds>900,`prestige too fast: ${seconds}s`);
});
import {readFileSync} from 'node:fs';
test('wiring: home slot 05, loader, shared mute, local save',()=>{
 const index=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const loader=readFileSync(new URL('../public/physics-v2.js',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../public/pub-tycoon.js',import.meta.url),'utf8');
 assert.match(index,/id="pub-slot"/);assert.match(loader,/pub-tycoon\.js/);
 assert.match(ui,/jd-sound-muted/);assert.match(ui,/SAVE_KEY/);
 assert.match(ui,/visibilitychange/);
});
