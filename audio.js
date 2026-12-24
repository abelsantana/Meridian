// Synthesis and playback. Every sound starts at an explicit time on the audio clock.
import {Transport,arpeggio,frequency,octaveShift,shouldPlay} from './core.js';
import {isDrum,lowVoices} from './songs.js';
// Attack in seconds and partials [frequency ratio, peak gain, decay end].
const recipes={
 0:[.014,[[1,.21,3.8],[2.002,.052,1.8],[3.01,.021,.7],[.998,.055,3]]],
 1:[.004,[[1,.32,1.6],[4,.115,.3],[9.2,.046,.12],[2,.06,.5]]],
 2:[.09,[[1,.18,5],[2,.075,4],[3,.045,4],[.5,.09,4],[1.004,.06,5]]],
 3:[.125,[[1,.28,3.1],[2,.04,2.4],[3,.016,1.3]]],
 4:[.006,[[1,.16,5.8],[2.71,.057,3.8],[4.05,.024,2],[1.003,.06,5]]],
 5:[.009,[[.5,.34,1.95],[1,.2,1.45],[1.5,.078,.86],[2,.045,.55]]],
 6:[.005,[[1,.32,4.5],[4,.072,1.35],[10,.014,.24],[1.002,.05,3.1]]],
 11:[.009,[[1,.23,3.5],[2,.055,1.35],[3.01,.043,.65],[4.003,.015,.31],[1.004,.047,2.8]]],
 12:[.015,[[1,.21,3.9],[.998,.052,3.3],[2.002,.079,2.4],[3.006,.038,1.5],[4.019,.012,.59]]],
 13:[.003,[[1,.25,1.85],[2.01,.046,.35],[5.92,.058,.21],[8.7,.026,.07]]],
 14:[.008,[[1,.19,3.25],[2,.106,2.65],[2.997,.059,1.92],[2.014,.054,1.64],[5.8,.018,.13]]],
 15:[.004,[[1,.19,3.6],[2,.092,2.6],[3,.055,1.58],[4,.031,.91],[5,.023,.69],[7,.013,.21]]],
 16:[.22,[[1,.116,4.4],[.995,.073,4.1],[2.006,.056,3.9],[3,.043,3.1],[4,.027,2.9],[5.01,.018,2.3],[7,.011,1.9]]],
 17:[.53,[[.5,.068,5.8],[1,.103,6.2],[1.006,.069,5.9],[1.998,.053,5.2],[3.002,.024,4.4]]],
 18:[.005,[[.5,.265,1.3],[1,.135,.89],[1.5,.061,.36],[2,.031,.2],[3,.019,.1]]],
 19:[.012,[[.5,.24,1.12],[1,.11,.72],[1.5,.077,.52],[2.5,.037,.35],[3.5,.018,.29]]],
 25:[.005,[[1,.164,4.4],[1.0017,.064,3.9],[2.001,.098,2.85],[3.004,.061,2.1],[4.011,.038,1.19],[5.021,.03,.61],[6.037,.023,.28],[8.09,.018,.093]]],
 26:[.002,[[1,.235,.64],[2.997,.118,.19],[5.97,.059,.097],[9.41,.028,.051]]]
};
// Seconds scheduled ahead. Hidden pages wake rarely, so they need a longer runway.
const AHEAD=.3,AHEAD_HIDDEN=6,TICK=50,TICK_HIDDEN=1000,LEAD=.06,IDLE=9000;

// Straight below 0.8, then rounds peaks off below full scale.
function ceiling(ctx){
 const input=ctx.createGain(),shape=ctx.createWaveShaper(),curve=new Float32Array(16385);
 for(let i=0;i<curve.length;i++){
  const x=(i/8192-1)*4,a=Math.abs(x);curve[i]=a<=.8?x:Math.sign(x)*(.8+.17*Math.tanh((a-.8)/.17))
 }
 input.gain.value=.25;shape.curve=curve;input.connect(shape);return [input,shape]
}
// A worker's timer keeps its pace when the page is in the background.
// If the worker fails, a plain timer takes over at the same pace.
function ticker(fn){
 let timer,worker,pace=0;
 const set=ms=>{pace=ms;clearInterval(timer);if(worker)worker.postMessage(ms);else if(ms)timer=setInterval(fn,ms)};
 try{
  const url=URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),e.data)}']));
  worker=new Worker(url);URL.revokeObjectURL(url);worker.onmessage=fn;worker.onerror=()=>{worker?.terminate();worker=null;set(pace)}
 }catch{}
 return set
}

// How long the audio clock is watched before its speed is judged, in ms.
const MEASURE=5000;
// Seconds the orbits take to come to rest after a pause.
export const COAST=3;
export class Engine{
 // `ctx` may be an offline context for rendering. `random` makes performances repeatable.
 constructor(tracks,{onstate=()=>{},random=Math.random,ctx=null,volume=.6}={}){
  Object.assign(this,{tracks,onstate,random,volume,ctx:null,fixed:ctx,clock:new Transport(tracks),wanted:false,live:false,broken:false,coast:null,notes:[],hits:[],log:[],element:false,slowest:1,slow:false})
 }
 note(text){this.log.push([Date.now(),text]);if(this.log.length>300)this.log.shift()}
 get status(){return !this.wanted?'paused':this.live?'playing':'waiting'}
 now(){
  if(this.live)return this.ctx.currentTime;
  return this.coast?this.coast.from+COAST/3*(1-this.slowing**3):this.clock.t0
 }
 // After a pause the orbits glide to rest: 1 as they start to slow, 0 once they are still.
 get slowing(){return this.coast?Math.max(0,1-(performance.now()-this.coast.wall)/1000/COAST):0}
 settle(){if(this.coast)this.clock.settle(this.now())}
 pos(p){return this.clock.at(p,this.now())}
 open(){
  if(this.ctx)return;
  // Ask iOS to treat Meridian as a music player, before the context exists.
  try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
  const ctx=this.ctx=this.fixed??new (window.AudioContext||window.webkitAudioContext)();
  this.master=ctx.createGain();this.master.gain.value=this.volume;
  const [input,out]=ceiling(ctx);
  this.master.connect(ctx.createDynamicsCompressor()).connect(input);
  if(this.element&&ctx.createMediaStreamDestination){
   const sink=ctx.createMediaStreamDestination();out.connect(sink);
   this.player=new Audio();this.player.srcObject=sink.stream
  }else out.connect(ctx.destination);
  for(const tr of this.tracks){
   tr.bus=ctx.createGain();tr.bus.gain.value=tr.mute?0:tr.level;tr.bus.connect(this.master);
   const echo=tr.delay=ctx.createDelay(),back=ctx.createGain(),filter=ctx.createBiquadFilter();
   echo.delayTime.value=.39;back.gain.value=.29;filter.frequency.value=1450;
   echo.connect(filter).connect(back);back.connect(echo);back.connect(tr.bus)
  }
  this.noise=ctx.createBuffer(1,2*ctx.sampleRate,ctx.sampleRate);
  const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1;
  this.ticker??=ticker(()=>this.tick());
  ctx.onstatechange=()=>{if(ctx===this.ctx){this.note('audio '+ctx.state);this.sync()}};
  this.note('audio opened at '+ctx.sampleRate+' Hz')
 }
 // Must be called from a tap the first time, and to recover on iPhone.
 wake(){
  clearTimeout(this.idle);this.open();
  this.ctx.resume?.()?.catch?.(()=>{});this.player?.play().catch(()=>this.note('media element refused to play'))
 }
 start(){
  if(this.broken)this.close();
  this.broken=false;this.wanted=true;this.wake();this.sync();
  if(!this.live){clearTimeout(this.check);this.check=setTimeout(()=>{if(this.wanted&&!this.live){this.broken=true;this.note('audio did not resume')}},1200)}
 }
 stop(){
  const moving=this.live;this.wanted=false;this.sync();
  if(moving&&!this.live&&!document.hidden){this.coast={wall:performance.now(),from:this.clock.t0};this.onstate(this.status)}
  this.rest()
 }
 // Once the last notes have faded, release the audio hardware.
 rest(){
  clearTimeout(this.idle);
  this.idle=setTimeout(()=>{if(!this.wanted){this.notes=[];this.ctx?.suspend?.().catch(()=>{});this.player?.pause()}},IDLE)
 }
 close(){
  const old=this.ctx;this.halt();this.ctx=null;this.player?.pause();this.player=null;this.notes=[];
  old?.close?.().catch(()=>{});this.note('audio rebuilt')
 }
 // Runs the transport only while audio is wanted and really running.
 sync(){
  const run=this.wanted&&this.ctx?.state==='running';
  if(run&&!this.live){
   this.settle();this.coast=null;
   this.clock.t0=this.ctx.currentTime+LEAD;this.clock.last=-1;this.seen=null;this.span=null;this.live=true;this.broken=false;
   this.note('playing');this.pace()
  }else if(!run)this.halt();
  this.onstate(this.status)
 }
 halt(){
  if(!this.live)return;
  const t=this.ctx.currentTime;this.clock.resync(t);this.live=false;
  this.cancel(t,n=>n.start>t);this.hits=[];this.ticker?.(0);this.note(this.wanted?'interrupted':'paused')
 }
 pace(){
  if(!this.live)return;
  this.ticker(document.hidden?TICK_HIDDEN:TICK);this.tick()
 }
 // Compares the audio clock with real time every few seconds. A device that cannot make sound
 // fast enough falls behind while everything else looks normal.
 measure(t,wall){
  const from=this.span??={t,wall,last:wall},gap=wall-from.last;from.last=wall;
  if(gap>MEASURE/2){this.span=null;return}
  if(wall-from.wall<MEASURE)return;
  const speed=(t-from.t)/(wall-from.wall)*1000,slow=speed<.9;this.span=null;
  this.slowest=Math.min(this.slowest,speed);
  if(slow!==this.slow)this.note(slow?'audio fell behind, at '+Math.round(speed*100)+'% of real time':'audio caught up');
  this.slow=slow
 }
 tick(){
  if(!this.live)return;
  const t=this.ctx.currentTime,wall=performance.now(),seen=this.seen;this.measure(t,wall);
  if(!seen||t!==seen.t){
   if(seen&&wall-seen.wall>5000)this.note('woke after '+((wall-seen.wall)/1000).toFixed(1)+' s, audio moved '+(t-seen.t).toFixed(1)+' s');
   this.seen={t,wall}
  }else if(!seen.still)seen.still=wall;
  else if(wall-seen.still>1500){
   // The context claims to run but its clock has stopped.
   this.note('audio clock stopped');this.halt();this.broken=true;this.onstate(this.status);return
  }
  const missed=this.clock.skipped;
  this.schedule(t,t+(document.hidden?AHEAD_HIDDEN:AHEAD));
  if(this.clock.skipped>missed)this.note((this.clock.skipped-missed)+' hits skipped after a stall');
  this.notes=this.notes.filter(n=>n.end>t);
  while(this.hits[0]?.t<t-1)this.hits.shift()
 }
 schedule(now,until){
  for(const h of this.clock.crossings(now,until,this.random))
   if(shouldPlay(h.p,()=>h.r)&&h.p.tr.level>0&&h.p.level>0){h.shift=octaveShift(h.p,h.i,h.r);this.ring(h.p,h.t,h.t,h.shift);this.hits.push(h)}
 }
 // Applies a musical change at once: hits not yet due are withdrawn and planned again
 // with the same chance results. Arpeggios already under way finish.
 edit(change){
  if(this.live){const t=this.ctx.currentTime;this.cancel(t,n=>n.hit>t);this.hits=this.hits.filter(h=>h.t<=t);this.clock.resync(t)}
  else this.settle();
  const result=change();
  if(this.live)this.tick();
  return result
 }
 // Replaces the whole arrangement, fading what is still ringing.
 replace(change){
  if(this.ctx){const t=this.ctx.currentTime;this.cancel(t,()=>true,.05)}
  this.hits=[];this.coast=null;const live=this.live;this.live=false;change();
  this.clock.reset();this.clock.t0=live?this.ctx.currentTime+LEAD:0;this.live=live;
  if(live)this.tick()
 }
 cancel(t,which,fade=.006){
  this.notes=this.notes.filter(n=>{
   if(!which(n))return true;
   n.out.gain.setTargetAtTime(0,t,fade);for(const s of n.sources)s.stop(t+fade*8);return false
  })
 }
 setLevel(tr){if(this.ctx)tr.bus.gain.setTargetAtTime(tr.mute?0:tr.level,this.ctx.currentTime,.01)}
 // Changes a planet's volume, including notes already sounding.
 setPlanet(p,v){p.level=v;if(this.ctx)for(const n of this.notes)if(n.p===p)n.out.gain.setTargetAtTime(v,this.ctx.currentTime,.01)}
 setVolume(v){this.volume=v;if(this.ctx)this.master.gain.setTargetAtTime(v,this.ctx.currentTime,.02)}
 preview(p){this.wake();this.ring(p,this.ctx.currentTime+.01,0);if(!this.wanted)this.rest()}

 ring(p,t,hit=t,shift=0){
  const drum=isDrum(p.voice),steps=drum?[0]:arpeggio(p.n,p.tr),gap=15/this.clock.rate(p.tr);
  steps.forEach((step,i)=>{
   const start=t+i*gap,out=this.ctx.createGain(),n={p,hit,start,end:start,out,sources:[]};out.gain.value=p.level;
   out.connect(p.tr.bus);
   if(drum)this.drum(n,p,start);
   else{if(!lowVoices.includes(p.voice))out.connect(p.tr.delay);this.tone(n,p.voice,frequency(p.n+shift+step),start,steps.length>1?.56:1)}
   this.notes.push(n)
  })
 }
 play(n,source,start,end,...at){source.start(start,...at);source.stop(end);n.sources.push(source);n.end=Math.max(n.end,end)}
 tone(n,voice,base,at,scale){
  const {ctx}=this,[attack,partials]=recipes[voice];let into=n.out;
  if(voice===6||voice===11){
   const lfo=ctx.createOscillator(),depth=ctx.createGain(),tremolo=into=ctx.createGain();
   lfo.frequency.value=voice===6?5.3:3.7;depth.gain.value=voice===6?.23:.13;tremolo.gain.value=1-depth.gain.value;
   lfo.connect(depth).connect(tremolo.gain);tremolo.connect(n.out);this.play(n,lfo,at,at+4.6)
  }
  for(const [ratio,level,len] of partials){
   const freq=base*ratio;if(freq>=ctx.sampleRate*.47)continue;
   const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=freq;
   if(voice===18||voice===19){
    o.frequency.setValueAtTime(freq*(voice===18?1.042:1.13),at);o.frequency.exponentialRampToValueAtTime(freq,at+.047)
   }
   g.gain.value=0;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level*scale,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+len);
   o.connect(g).connect(into);this.play(n,o,at,at+len)
  }
 }
 drum(n,p,t){
  const {ctx}=this,type=p.voice,limit=ctx.sampleRate*.45;
  const hit=(source,peak,len,start=t,...at)=>{
   const g=ctx.createGain();g.gain.value=0;g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(peak,start+.003);g.gain.exponentialRampToValueAtTime(.0001,start+len);
   (source.filter??source).connect(g).connect(n.out);this.play(n,source,start,start+len,...at)
  };
  const noise=(kind,hz,q)=>{
   const s=ctx.createBufferSource(),f=s.filter=ctx.createBiquadFilter();s.buffer=this.noise;
   f.type=kind;f.frequency.value=Math.min(limit,hz);f.Q.value=q;s.connect(f);return s
  };
  if(type>=20){
   const pitch=2**((p.n-54)/60);
   const tone=(hz,amp,len)=>{const o=ctx.createOscillator();o.frequency.value=Math.min(limit,hz*pitch);hit(o,amp,len)};
   const burst=(delay,hz,q,amp,len)=>hit(noise('bandpass',hz*pitch,q),amp,len,t+delay,Math.random()*.6);
   switch(type){
    case 20:tone(586,.245,.18);tone(984,.125,.115);tone(1538,.047,.056);break;
    case 21:tone(444,.16,.072);tone(1610,.118,.065);burst(0,2600,1,.24,.051);break;
    case 22:burst(0,5200,1.6,.125,.1);burst(.024,7700,1.1,.1,.14);break;
    case 23:for(const d of [0,.012,.026])burst(d,1190,.76,.4,.042);burst(.039,1450,.65,.31,.32);break;
    case 24:for(const hz of [662,1031,1774,2401,3176,4681])tone(hz,.027,.65+hz/5200);burst(0,6900,1,.085,1.28)
   }
   return
  }
  if(type!==9){
   const o=ctx.createOscillator(),f=[52,185,0,104][type-7]*2**((p.n-54)/48);
   o.frequency.setValueAtTime(f*(type===7?3.6:1.6),t);o.frequency.exponentialRampToValueAtTime(f,t+.065);
   hit(o,type===7?.62:.32,type===8?.19:.62)
  }
  if(type===8||type===9)hit(noise(type===9?'highpass':'bandpass',(type===9?6800:2100)*2**((p.n-54)/72),1),type===9?.16:.4,type===9?.12:.29)
 }
}
