const asset=name=>{const u=new URL(name,import.meta.url);u.search=new URL(import.meta.url).search;return u.href};
const {SAMPLE_RATE,SAMPLE_PCM}=await import(asset('pool-audio-samples.mjs'));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const ballSamples=['ball1','ball2','ball3'];

// Impact strength controls loudness; variation comes from different recordings
// and very small playback-rate changes rather than electronic tones.
export function shotSounds(events,power,frameCount,strikeMs=110){
 const duration=frameCount*1000/60;
 const sounds=[{kind:'cue',sample:'cue',at:strikeMs,gain:.08+.44*Math.sqrt(clamp(power,0,1)),rate:1}];
 for(const e of events){
  const at=strikeMs+Math.min(e.step*1000/240,duration);
  const seed=(e.step+(e.a??e.id??0)*13+(e.b??0)*7)%17;
  const variation=.96+seed*.005;
  if(e.type==='click'&&e.force>=7){
   const gain=.09+.73*Math.pow(clamp(e.force/1500,0,1),.62);
   sounds.push({kind:'ball',sample:ballSamples[seed%3],at,gain,rate:variation});
  }else if(e.type==='rail'){
   sounds.push({kind:'cushion',sample:'cushion',at,gain:e.jaw?.40:.26,rate:variation*.88});
  }else if(e.type==='pot'){
   sounds.push({kind:'pocket',sample:'pocket',at,gain:.56,rate:variation});
  }
 }
 return sounds;
}

// Cache short PCM buffers synchronously, and bound polyphony during a break.
// No network request, oscillator, or long-running sound per collision.
export function createPoolAudio(ctx,destination){
 const buffers=new Map(),voices=new Set();
 function buffer(name){
  if(buffers.has(name))return buffers.get(name);
  const bytes=atob(SAMPLE_PCM[name]),b=ctx.createBuffer(1,bytes.length/2,SAMPLE_RATE),data=b.getChannelData(0);
  for(let i=0;i<data.length;i++){
   let n=bytes.charCodeAt(i*2)|(bytes.charCodeAt(i*2+1)<<8);
   if(n>=32768)n-=65536;data[i]=n/32768;
  }
  buffers.set(name,b);return b;
 }
 function remove(voice){
  voices.delete(voice);
  try{voice.source.disconnect();voice.gain.disconnect()}catch{}
 }
 function stop(voice){
  try{voice.source.stop()}catch{}
  remove(voice);
 }
 function play(s){
  if(voices.size>=14){
   const quietest=[...voices].reduce((a,b)=>a.level<=b.level?a:b);
   if(quietest.level>=s.gain)return;
   stop(quietest);
  }
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  source.buffer=buffer(s.sample);source.playbackRate.value=s.rate;
  gain.gain.value=s.gain;
  source.connect(gain);gain.connect(destination);
  const voice={source,gain,level:s.gain};voices.add(voice);
  source.onended=()=>remove(voice);
  try{source.start()}catch{remove(voice)}
 }
 return {play,stopAll:()=>{for(const voice of [...voices])stop(voice)}};
}
