import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SAMPLE_RATE,SAMPLE_PCM} from '../public/pool-audio-samples.mjs';
import {shotSounds,createPoolAudio} from '../public/pool-audio.mjs';
import * as M from '../public/pool-model.mjs';

test('Pool effects contain short distinct, non-clipping recorded samples',()=>{
 assert.equal(SAMPLE_RATE,24000);
 assert.equal(new Set(Object.values(SAMPLE_PCM)).size,6);
 for(const [name,b64] of Object.entries(SAMPLE_PCM)){
  const bytes=Buffer.from(b64,'base64');
  assert.ok(bytes.length>=SAMPLE_RATE*.07*2&&bytes.length<=SAMPLE_RATE*.35*2,name);
  const samples=Array.from({length:bytes.length/2},(_,i)=>bytes.readInt16LE(i*2)/32768);
  const peak=Math.max(...samples.map(Math.abs));
  assert.ok(peak>.7&&peak<.95,name);
  assert.equal(samples[0],0);assert.equal(samples.at(-1),0);
 }
});

test('Pool cues, contacts, rails and pockets follow shot timing and impact strength',()=>{
 const e=[{type:'click',a:0,b:1,step:10,force:20},{type:'click',a:1,b:3,step:20,force:1200},
 {type:'click',a:1,b:4,step:21,force:.2},{type:'rail',id:3,step:35},{type:'pot',id:3,step:45}];
 const s=shotSounds(e,.7,30);
 assert.deepEqual(s.map(x=>x.kind),['cue','ball','ball','cushion','pocket']);
 assert.ok(s[2].gain>s[1].gain&&s[2].gain<=1);
 assert.ok(s[0].gain>shotSounds([],0.01,2)[0].gain);
 assert.equal(s[0].at,110);assert.equal(s[1].at,110+10*1000/240);
 assert.equal(s.at(-1).at,110+45*1000/240);
 const result=M.simulateShot(M.newFrame(0),{angle:0,power:1,spin:{x:0,y:0}});
 const sounds=shotSounds(result.events,1,result.frames.length);
 assert.ok(sounds.filter(v=>v.kind==='ball').length>5);
 assert.ok(new Set(sounds.filter(v=>v.kind==='ball').map(v=>v.sample)).size>1);
});

test('Pool audio decodes once per sample, bounds dense-break voices and stops on mute/menu',()=>{
 let count=0;const sources=[];
 const node=()=>({connect(){},disconnect(){}});
 const ctx={
  createBuffer(ch,len,rate){assert.equal(ch,1);assert.equal(rate,24000);count++;const data=new Float32Array(len);return {getChannelData:()=>data}},
  createBufferSource(){const src={...node(),playbackRate:{value:1},start(){this.started=true},stop(){this.stopped=true;this.onended?.()}};sources.push(src);return src},
  createGain(){return {...node(),gain:{value:1}}}
 };
 const audio=createPoolAudio(ctx,node());
 for(let i=0;i<50;i++)audio.play({sample:'ball1',gain:.2,rate:1});
 assert.equal(count,1);assert.equal(sources.length,14);
 audio.play({sample:'ball2',gain:.9,rate:.98});
 assert.equal(count,2);assert.equal(sources.length,15);
 assert.equal(sources.filter(s=>s.stopped).length,1);
 audio.stopAll();assert.ok(sources.every(s=>s.stopped));
 audio.play({sample:'ball2',gain:.9,rate:1});assert.equal(count,2);
 audio.stopAll();
});

test('Pool UI loads versioned recordings and cancels audio on mute and menu',()=>{
 const ui=readFileSync(new URL('../public/pool.js',import.meta.url),'utf8');
 const audio=readFileSync(new URL('../public/pool-audio.mjs',import.meta.url),'utf8');
 assert.match(ui,/import\(asset\('pool-audio.mjs'\)\)/);
 assert.match(audio,/import\(asset\('pool-audio-samples.mjs'\)\)/);
 assert.match(ui,/if\(active&&epoch===shotEpoch&&phase==='anim'\)impactSound/);
 assert.match(ui,/function stopTimers\(\).*poolAudio\?\.stopAll/);
 assert.doesNotMatch(ui,/createOscillator|clickSound|winSound|foulSound/);
 assert.match(ui,/if\(muted\)poolAudio\?\.stopAll/);
});
