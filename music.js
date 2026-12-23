const $=s=>document.querySelector(s),cv=$('canvas'),c=cv.getContext('2d'),tau=2*Math.PI;
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
prev.innerHTML=icon('M15 6l-6 6 6 6');next.innerHTML=icon('M9 6l6 6-6 6');reset.innerHTML=icon('M4 10a8 8 0 1 1 1 7M4 4v6h6');
help.onclick=()=>$('#guide').showModal();
const scores=[
['Slow Bloom','D major',78,[78,76,69,66,62,50],[3,4,5,6,8,12],[1.5,3,2,4.5,6,0]],
['Night Ferry','A minor',62,[79,76,72,67,57,45],[5,3,7,8,10,16],[3,1,4,6,2,0]],
['Sun Dogs','G major',114,[81,79,74,71,64,43],[2,3,4,5,6,8],[1,2.5,3,1.5,4,0]]];
const colors=['#ffd58a','#ff917a','#78dfd3','#98bfff','#d4a6ff','#ffc08d'];
const worlds=[
 {shift:0,keys:['D major','A minor','G major'],palette:colors,sky:'#5084b8',voices:[0,0,0,0,0,0]},
 {shift:-4,keys:['B♭ major','F minor','E♭ major'],palette:['#f5aeff','#a9b2ff','#ffa9c4','#ffbd83','#89d4ff','#e896ff'],sky:'#bc599e',voices:[1,1,3,3,2,2]},
 {shift:3,keys:['F major','C minor','B♭ major'],palette:['#beffbc','#99ecff','#ffe898','#77ffda','#c6c1ff','#9ee2e5'],sky:'#25bca0',voices:[4,1,4,0,3,2]}
];
const instruments=['Meridian','Marimba','Warm organ','Flute','Glass bells','Deep bass','Vibraphone','Kick','Snare','Hi-hat','Low tom'];
const recipes=[
 [.014,[[1,.21,3.8],[2.002,.052,1.8],[3.01,.021,.7],[.998,.055,3]]],
 [.004,[[1,.32,1.6],[4,.115,.3],[9.2,.046,.12],[2,.06,.5]]],
 [.09,[[1,.18,5],[2,.075,4],[3,.045,4],[.5,.09,4],[1.004,.06,5]]],
 [.125,[[1,.28,3.1],[2,.04,2.4],[3,.016,1.3]]],
 [.006,[[1,.16,5.8],[2.71,.057,3.8],[4.05,.024,2],[1.003,.06,5]]],
 [.009,[[.5,.34,1.95],[1,.2,1.45],[1.5,.078,.86],[2,.045,.55]]],
 [.005,[[1,.32,4.5],[4,.072,1.35],[10,.014,.24],[1.002,.05,3.1]]]
];
// Append only: saved arrangements refer to instruments by numeric ID.
instruments.push('Rhodes-style','Felt piano','Kalimba','Handpan','Harp','Bowed strings','Dusk pad','Pluck bass','Pulse bass','Woodblock','Rim click','Shaker','Clap','Ride','Acoustic piano','Xylophone');
const drumLabels={7:'Kick',8:'Snare',9:'Hat',10:'Tom',20:'Wood',21:'Rim',22:'Shake',23:'Clap',24:'Ride'};
const isDrum=id=>Object.hasOwn(drumLabels,id);
const groups=[
 ['Piano & melody',[11,25,12,6,26,1,13,0,14,4]],
 ['Strings, winds & pads',[15,16,17,2,3]],
 ['Bass',[5,18,19]],
 ['Drums & percussion',[7,8,9,10,20,21,22,23,24]]
];
// Attack in seconds and partials [frequency ratio, peak gain, decay end].
Object.assign(recipes,{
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
});
let world=0,elapsed=0,cycle=0;
const gcd=(a,b)=>b?gcd(b,a%b):a;
let masterBpm=78;
const rate=tr=>masterBpm*tr.num/tr.den;
function countdown(){
 let s=Math.ceil((cycle-elapsed)*60/masterBpm);
 const pad=v=>String(v).padStart(2,'0');
 $('time').textContent=(s>=86400?Math.floor(s/86400)+'d ':'')+(s>=3600?pad(Math.floor(s/3600)%24)+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)
}
function recalc(){
 // Each orbit spans period * den / num ensemble beats.
 let top=1,bottom=0;
 for(const tr of tracks)for(const p of tr.ps){
 const n=p.period*tr.den,d=gcd(n,tr.num),a=n/d;
 top=top/gcd(top,a)*a;bottom=gcd(bottom,tr.num/d)
 }
 cycle=top/bottom;elapsed=0
}
function changeBpm(tr,delta){
 if(tr){
 const shown=Math.round(rate(tr)*10)/10;
 const next=delta>0?Math.floor(shown)+1:Math.ceil(shown)-1;
 if(next<10||next>320)return;
 tr.num=next;tr.den=masterBpm;recalc()
 }else{
 const next=masterBpm+delta;
 if(next<40||next>160||tracks.some(x=>next*x.num<10*x.den||next*x.num>320*x.den))return;
 masterBpm=next
 }
 showRates()
}
function stepper(tr){
 const div=document.createElement('div'),name=tr?tr.name:'Ensemble';
 div.className='steps';div.setAttribute('role','group');div.setAttribute('aria-label',name+' tempo');
 const readout=document.createElement('output');
 readout.setAttribute('aria-label',name+' BPM');
 function button(delta){
 const b=document.createElement('button');b.textContent=delta<0?'−':'+';
 b.setAttribute('aria-label',(delta<0?'Decrease ':'Increase ')+name+' BPM');
 let delay,repeat,held=false;
 const stop=()=>{clearTimeout(delay);clearInterval(repeat)};
 b.onpointerdown=e=>{
 if(e.button!==0)return;
 stop();held=false;b.setPointerCapture(e.pointerId);
 delay=setTimeout(()=>{held=true;changeBpm(tr,delta);repeat=setInterval(()=>changeBpm(tr,delta),95)},400)
 };
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=b.onblur=stop;
 b.onclick=e=>{if(!held||!e.detail)changeBpm(tr,delta);held=false};
 return b
 }
 div.append(button(-1),readout,button(1));
 if(tr)tr.readout=readout;
 return div
}
function showRates(){
 $('#ensemble output').textContent=masterBpm;
 tracks.forEach(tr=>{
 tr.readout.textContent=String(Math.round(rate(tr)*10)/10);
 tr.readout.title=rate(tr).toFixed(3)+' BPM'
 });countdown()
}
const names='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
const scales={
 'Major':[0,2,4,5,7,9,11],
 'Natural minor':[0,2,3,5,7,8,10],
 'Major pentatonic':[0,2,4,7,9],
 'Minor pentatonic':[0,3,5,7,10],
 'Blues':[0,3,5,6,7,10],
 'Dorian':[0,2,3,5,7,9,10],
 'Harmonic minor':[0,2,3,5,7,8,11],
 'Chromatic':Array.from({length:12},(_,i)=>i)
};
names.forEach((n,i)=>rootNote.add(new Option(n,i)));
Object.keys(scales).forEach(n=>mode.add(new Option(n,n)));
const noteName=n=>names[n%12]+(Math.floor(n/12)-1);
function tune(p,n){
 p.n=n;p.note=noteName(n);p.f=440*2**((n-69)/12);
 const label=drumLabels[p.voice]??p.note;
 p.b.lastChild.textContent=label;p.b.title='Toggle '+label;
}
function setScale(random){
 let base=36+Number(rootNote.value),steps=scales[mode.value];
 let pool=[...steps,...steps.map(x=>x+12),24].map(x=>x+base);
 let notes=random?Array.from({length:6},()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0]).sort((a,b)=>b-a):
 Array.from({length:6},(_,i)=>pool[Math.round((5-i)*(pool.length-1)/5)]);
 planets.forEach((p,i)=>tune(p,notes[i]));
 key.textContent=names[+rootNote.value]+' '+mode.value;
 buildRows();preview(planets[2])
}
scaleBtn.onclick=()=>setScale(false);roll.onclick=()=>setScale(true);
function preview(p){audio();ring(p)}
const soundSets=[[26,6,13,1,11,25],[9,7,8,20,22,10]];
function applySet(i){
 planets.forEach((p,j)=>{p.voice=soundSets[i][j];tune(p,p.n)});
 buildRows();preview(planets[0])
}
melodySet.onclick=()=>applySet(0);
drumSet.onclick=()=>applySet(1);
function buildRows(){
 rows.replaceChildren();
 const make=(tag,parent,txt='')=>{let el=document.createElement(tag);el.textContent=txt;parent.append(el);return el};
 function sound(row,label){
 let s=make('select',row);s.setAttribute('aria-label',label+' sound');
 for(const [group,ids] of groups){
 const section=make('optgroup',s);section.label=group;
 for(const id of ids)section.append(new Option(instruments[id],id))
 }
 return s
 }
 const top=make('div',rows);make('span',top,'All planets');
 const all=sound(top,'All planets');all.add(new Option('Mixed',-1));all.lastChild.disabled=true;
 function sync(){
 [melodySet,drumSet].forEach((b,i)=>b.setAttribute('aria-pressed',planets.every((p,j)=>p.voice===soundSets[i][j])));
 all.value=planets.every(p=>p.voice===planets[0].voice)?planets[0].voice:-1}
 all.onchange=()=>{planets.forEach(p=>{p.voice=+all.value;tune(p,p.n)});buildRows();preview(planets[2])};
 planets.forEach((p,i)=>{
 const row=make('div',rows),label='Planet '+(i+1),button=make('button',row,(i+1)+' ▸');
 button.style.color=p.color;button.setAttribute('aria-label','Preview '+label);button.onclick=()=>preview(p);
 let pitches=make('select',row);pitches.setAttribute('aria-label',label+' note');
 for(let n=24;n<=96;n++)pitches.add(new Option(noteName(n),n));
 pitches.value=p.n;pitches.onchange=()=>{tune(p,+pitches.value);key.textContent='Custom notes';preview(p)};
 let v=sound(row,label);v.value=p.voice;v.onchange=()=>{p.voice=+v.value;tune(p,p.n);sync();preview(p)}
 });sync()
}
mix.onclick=()=>{buildRows();mixer.showModal()};
function chord(n,tr){
 let degrees=scales[tr.scale],r=tr.root,intervals=[0];
 for(let j=1;j<=24;j++)if(degrees.includes((n+j-r)%12))intervals.push(j);
 let third=intervals.find(a=>a>=3),fifth=intervals.find(a=>a>=7);
 let pattern=[0,third,fifth,12];
 if(tr.arp==='2')pattern.reverse();
 if(tr.arp==='3')pattern[3]=third;
 return pattern
}
let noiseBuffer;
function percussion(p,t){
 let type=p.voice;
 function hit(src,peak,duration,filter,start=t){
 let g=ctx.createGain();g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(peak,start+.003);g.gain.exponentialRampToValueAtTime(.0001,start+duration);
 if(filter){src.connect(filter);filter.connect(g)}else src.connect(g);
 g.connect(p.tr.bus);src.start(start);src.stop(start+duration)
 }
 if(type>=20){
 const pitch=2**((p.n-54)/60);
 function tone(hz,amp,len){
 const o=ctx.createOscillator();o.frequency.value=Math.min(ctx.sampleRate*.45,hz*pitch);hit(o,amp,len)
 }
 function burst(delay,hz,q,amp,len){
 const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
 const buf=ctx.createBuffer(1,Math.ceil(len*ctx.sampleRate),ctx.sampleRate),data=buf.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1;
 source.buffer=buf;filter.type='bandpass';filter.Q.value=q;
 filter.frequency.value=Math.min(ctx.sampleRate*.45,hz*pitch);
 hit(source,amp,len,filter,t+delay)
 }
 switch(type){
 case 20:tone(586,.245,.18);tone(984,.125,.115);tone(1538,.047,.056);break;
 case 21:tone(444,.16,.072);tone(1610,.118,.065);burst(0,2600,1,.24,.051);break;
 case 22:burst(0,5200,1.6,.125,.1);burst(.024,7700,1.1,.1,.14);break;
 case 23:for(const d of [0,.012,.026])burst(d,1190,.76,.4,.042);burst(.039,1450,.65,.31,.32);break;
 case 24:for(const hz of [662,1031,1774,2401,3176,4681])tone(hz,.027,.65+hz/5200);burst(0,6900,1,.085,1.28);break
 }
 return
 }
 if(type!==9){
 let osc=ctx.createOscillator(),f=[52,185,0,104][type-7]*2**((p.n-54)/48);
 osc.frequency.setValueAtTime(f*(type===7?3.6:1.6),t);osc.frequency.exponentialRampToValueAtTime(f,t+.065);
 hit(osc,type===7?.62:.32,type===8?.19:.62)
 }
 if(type===8||type===9){
 if(!noiseBuffer){noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);let data=noiseBuffer.getChannelData(0);for(let j=0;j<data.length;j++)data[j]=2*Math.random()-1}
 let src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();src.buffer=noiseBuffer;
 filter.type=type===9?'highpass':'bandpass';filter.frequency.value=(type===9?6800:2100)*2**((p.n-54)/72);
 hit(src,type===9?.16:.4,type===9?.12:.29,filter)
 }
}
function ring(p){
 p.flash=1;let t=ctx.currentTime;
 if(isDrum(p.voice))return percussion(p,t);
 if(!wide&&p.tr.i===world)saveSettings();let pattern=p.tr.arp==='0'?[0]:chord(p.n,p.tr);
 pattern.forEach((step,i)=>{
 const at=t+i*15/rate(p.tr),base=p.f*2**(step/12);
 const [attack,partials]=recipes[p.voice];
 let tremolo;
 if(p.voice===6||p.voice===11){
 let lfo=ctx.createOscillator(),depth=ctx.createGain();tremolo=ctx.createGain();
 lfo.frequency.value=p.voice===6?5.3:3.7;depth.gain.value=p.voice===6?.23:.13;tremolo.gain.value=1-depth.gain.value;
 lfo.connect(depth).connect(tremolo.gain);tremolo.connect(p.tr.bus);tremolo.connect(p.tr.delay);lfo.start(at);lfo.stop(at+4.6)
 }
 for(let [ratio,level,len] of partials){
 let freq=base*ratio;if(freq>=ctx.sampleRate*.47)continue;
 let o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=freq;
 if(p.voice===18||p.voice===19){
 o.frequency.setValueAtTime(freq*(p.voice===18?1.042:1.13),at);o.frequency.exponentialRampToValueAtTime(freq,at+.047)
 }
 g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level*(pattern.length===1?1:.56),at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+len);
 o.connect(g);if(tremolo)g.connect(tremolo);else{g.connect(p.tr.bus);if(![5,18,19].includes(p.voice))g.connect(p.tr.delay)}
 o.start(at);o.stop(at+len)
 }
 })
}
let index=0,planets=[],playing=false,ctx,master,echo,clock=0,drag=null,W,H,X,Y,R,sky;
function toggle(){play.innerHTML=icon(playing?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3l15 9-15 9z');play.setAttribute('aria-label',playing?'Pause':'Play')}
const titles=['Milky Way','Andromeda','Whirlpool'],roles=['Melody','Bass & atmosphere','Percussion'],inks=['#ffda94','#f5aeff','#77ffda'];
const tracks=titles.map((name,i)=>({name,i,level:[.78,.6,.54][i],mute:false,ps:[]}));
let wide=true,locations=[];
const compact=()=>matchMedia('(max-width:900px),(max-aspect-ratio:1/1)').matches;
function updateGain(tr){
 if(ctx)tr.bus.gain.setTargetAtTime(tr.mute?0:tr.level,ctx.currentTime,.01);
 tr.muteBtn.innerHTML=icon('M3 9h4l5-5v16l-5-5H3Z '+(tr.mute?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8 M19 5q7 7 0 14'));
 tr.muteBtn.setAttribute('aria-pressed',tr.mute);
 tr.muteBtn.setAttribute('aria-label',(tr.mute?'Unmute ':'Mute ')+tr.name)
}
tracks.forEach(tr=>{
 const box=document.createElement('div');box.className='track';box.style.setProperty('--ink',inks[tr.i]);
 box.innerHTML='<button>'+tr.name+'</button><input type=range min=0 max=100 value="'+tr.level*100+'" aria-label="'+tr.name+' volume"><button></button>';
 rack.append(box);tr.tab=box.firstChild;tr.muteBtn=box.lastChild;
 tr.tab.onclick=()=>focusTrack(tr.i);
 tr.muteBtn.onclick=()=>{tr.mute=!tr.mute;updateGain(tr)};
 box.children[1].oninput=e=>{tr.level=e.target.value/100;updateGain(tr)};updateGain(tr)
});
ensemble.append(stepper(null));
tracks.forEach(tr=>tr.tab.after(stepper(tr)));
function saveSettings(){
 Object.assign(tracks[world],{root:+rootNote.value,scale:mode.value,arp:arp.value,label:key.textContent})
}
function focusTrack(i,keep=false){
 if(!keep&&!wide)saveSettings();
 wide=i===-1;world=wide?0:i;drag=null;
 $('main').classList.toggle('over',wide);
 tracks.forEach(tr=>tr.tab.classList.toggle('chosen',tr.i===i));
 const tr=tracks[world];planets=tr.ps;rootNote.value=tr.root;mode.value=tr.scale;arp.value=tr.arp;
 key.textContent=wide?'18 planets · '+worlds[0].keys[index]:tr.label;
 view.textContent=wide?'Edit Milky Way':'↗ All galaxies';
 voices.replaceChildren(...planets.map(p=>p.b));
 chanceBtn.hidden=wide;
 mix.textContent='Notes & sounds';
 chanceBtn.title=tr.name+' hit chance';
 resize()
}
view.onclick=()=>focusTrack(wide?0:-1);
let ensembleKey,customStart=null;
function loadPiece(i){
 customStart=null;index=(i+3)%3;elapsed=0;
 let [title,scale,bpm,pitches,periods,offsets]=scores[index];
 $('h1').textContent=title;masterBpm=bpm;
 const root=[2,9,7][index],bass=36+root;
 ensembleKey={root,scale:index===1?"Natural minor":"Major"};
 const parts=[
 [pitches,periods,offsets,[1,6,0,1,6,0]],
 [[bass+24,bass+19,bass+12,bass+7,bass+12,bass],[6,8,12,16,4,8],[3,6,4,10,2,0],[3,2,2,3,5,5]],
 [[62,54,58,51,49,43],[1,2,4,4,8,8],[.5,0,1,3,6.5,7.5],[9,7,8,8,10,10]]
 ];
 tracks.forEach((tr,k)=>{
 const [notes,times,starts,sounds]=parts[k];
 Object.assign(tr,{num:1,den:1,root,scale:index===1?'Natural minor':'Major',arp:'0',label:worlds[0].keys[index],mute:false});
 updateGain(tr);
 tr.ps=notes.map((n,j)=>{
 const b=document.createElement('button'),color=worlds[k].palette[j];
 b.innerHTML='<i style="color:'+color+'"></i>–';b.setAttribute('aria-pressed',true);
 const p={tr,b,color,on:true,chance:100,voice:sounds[j],period:times[j],phase:1-(starts[j]||.015)/times[j],flash:0};
 tune(p,n);b.onclick=()=>{p.on=!p.on;b.setAttribute('aria-pressed',p.on)};return p
 })
 });
 recalc();showRates();focusTrack(wide?-1:world,true)
}
prev.onclick=()=>loadPiece(index-1);next.onclick=()=>loadPiece(index+1);reset.onclick=()=>customStart?restoreSong(customStart):loadPiece(index);
function audio(){
 if(!ctx){
 ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=volume.value/100;
 master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
 tracks.forEach(tr=>{tr.bus=ctx.createGain();tr.bus.connect(master);updateGain(tr);let echo=tr.delay=ctx.createDelay();echo.delayTime.value=.39;let back=ctx.createGain();back.gain.value=.29;
 let filter=ctx.createBiquadFilter();filter.frequency.value=1450;echo.connect(filter).connect(back);back.connect(echo);back.connect(tr.bus)});
 }ctx.resume()
}
volume.oninput=()=>{if(ctx)master.gain.setTargetAtTime(volume.value/100,ctx.currentTime,.02)};
play.onclick=()=>{audio();playing=!playing;clock=performance.now();toggle()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){playing=false;toggle()}});
function dot(x,y,r,paint){c.fillStyle=paint;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(x,y,r,g)}
function resize(){
 W=cv.clientWidth;H=cv.clientHeight;let d=Math.min(devicePixelRatio,2);cv.width=W*d;cv.height=H*d;c.setTransform(d,0,0,d,0,0);
 let mobile=matchMedia('(max-aspect-ratio:13/10),(max-width:850px)').matches;
 X=W/2;Y=mobile?H/2+10:H*.43;R=mobile?Math.min(W*.433,(H-392)*.455):Math.min(W*.242,(H-210)*.395);
 let seed=22,rnd=()=> (seed=seed*16807%2147483647)/2147483647;
 let tint=worlds[world].sky;
 glow(X,Y,R*1.85,tint+'32');
 if(world){
 c.save();c.translate(X,Y);c.rotate(world===1?-.56:.3);c.scale(1,world===1?.35:.85);
 for(let j=0;j<4800;j++){
 let r=rnd()*R*2.15,a=r/R*3.8+(j%3)*tau/3+(rnd()+rnd()-1)*1.4;
 let x=r*Math.cos(a),y=r*Math.sin(a);
 if(j%12===0)glow(x,y,R*.28,tint+'09');
 c.globalAlpha=rnd()*.48;dot(x,y,rnd()*.95,j%4?tint:'#fff');c.globalAlpha=1
 }c.restore()}
 for(let i=0;i<W*H/520;i++){let x=rnd()*W,y=rnd()*H,r=rnd()**5*1.15+.25;c.globalAlpha=rnd()*.7+.15;dot(x,y,r,'#d5eaff');if(r>1.34)glow(x,y,7,'#84bbff66')}
 c.globalAlpha=1;sky=document.createElement('canvas');sky.width=cv.width;sky.height=cv.height;sky.getContext('2d').drawImage(cv,0,0)
}
function shouldPlay(p,random=Math.random){
 if(!p.on||p.tr.mute)return false;
 if(p.chance===100)return true;
 return p.chance>0&&random()*100<p.chance
}
const chancePatterns=[
 [[65,75,80,85,90,100],[35,45,50,60,70,90]],
 [[60,65,75,80,95,100],[25,35,45,55,80,100]],
 [[55,100,90,70,40,30],[30,100,75,45,20,15]]
];
chanceBtn.onclick=()=>{
 const track=tracks[world],ps=track.ps;
 const beatPresets=[Array(6).fill(100),...chancePatterns[world]];
 chanceDialog.querySelector('small').textContent=track.name+' · '+roles[world];
 chanceDialog.setAttribute('aria-label',track.name+' hit chance');
 const buttons=chanceDialog.querySelectorAll('nav button');
 chanceRows.replaceChildren();
 const controls=ps.map((p,i)=>{
 const row=document.createElement('div'),listen=document.createElement('button'),slider=document.createElement('input'),value=document.createElement('output');
 const name=instruments[p.voice];
 listen.textContent=(i+1)+' ▸ '+name;listen.style.color=p.color;
 listen.setAttribute('aria-label','Preview planet '+(i+1)+' '+name);
 listen.onclick=()=>preview(p);
 slider.type='range';slider.min=0;slider.max=100;slider.step=1;
 slider.setAttribute('aria-label','Planet '+(i+1)+' '+name+' hit chance');
 slider.oninput=()=>{p.chance=Number(slider.value);refresh()};
 row.append(listen,slider,value);chanceRows.append(row);
 return {slider,value}
 });
 function refresh(){
 controls.forEach(({slider,value},i)=>{
 slider.value=ps[i].chance;value.textContent=ps[i].chance+'%';
 slider.setAttribute('aria-valuetext',value.textContent)
 });
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',ps.every((p,i)=>p.chance===beatPresets[j][i])));
 harmony()
 }
 buttons.forEach((b,j)=>b.onclick=()=>{ps.forEach((p,i)=>p.chance=beatPresets[j][i]);refresh()});
 refresh();chanceDialog.showModal();chanceDialog.scrollTop=0
};
function frame(t){
 const dt=Math.max(0,(t-clock)/1000);clock=t;
 if(playing){
 const beats=dt*masterBpm/60;
 elapsed=(elapsed+beats)%cycle;countdown();
 for(const tr of tracks)for(const p of tr.ps){
 if(drag===p&&p.moved)continue;
 p.phase+=beats*tr.num/(tr.den*p.period);
 if(p.phase>=1){p.phase%=1;if(shouldPlay(p))ring(p)}
 }}
 c.clearRect(0,0,W,H);c.drawImage(sky,0,0,W,H);
 const small=compact(),top=small?165:135,bottom=H-(small?(wide?281:347):(wide?257:276)),h=bottom-top;
 if(wide){
 let radius=Math.min(W*(small?.204:.143),h*(small?.221:.405));
 locations=small?[[W/2,top+h*.24],[W*.255,top+h*.74],[W*.745,top+h*.74]]:[[W*.18,top+h*.47],[W/2,top+h*.47],[W*.82,top+h*.47]];
 tracks.forEach((tr,i)=>{
 let [x,y]=locations[i];glow(x,y,radius*1.65,worlds[i].sky+'4a');
 draw(tr.ps,x,y,radius,dt);
 c.textAlign='center';c.fillStyle=inks[i];c.font=small?'13px Georgia':'20px Georgia';
 c.fillText(tr.name,x,y+radius*1.08+(small?13:23));
 if(!small){c.font='12px system-ui';c.fillStyle='#b5c6dc';c.fillText(roles[i],x,y+radius*1.08+43)}
 })
 }else{
 X=W/2;Y=top+h/2;R=Math.min(W*.43,h*.445);draw(planets,X,Y,R,dt)
 }
 requestAnimationFrame(frame)
}
function draw(planets,X,Y,R,dt){
 c.save();c.translate(X,Y);
 c.strokeStyle='#ffda94b0';c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.lineTo(0,-R*1.075);c.stroke();
 for(let i=0;i<120;i++){c.fillStyle=i%5?'#a8cee548':'#c4dbee99';c.fillRect(-.5,-R*1.076,1,i%5?2:6);c.rotate(tau/120)}
 c.save();c.translate(0,-R*1.076);c.rotate(tau/8);c.fillStyle='#ffdc98';c.fillRect(-3,-3,6,6);c.restore();
 planets.forEach((p,j)=>{
 let r=p.r=R*(.25+.15*j),a=p.phase*tau-tau/4,s=p.size=Math.max(wide?2.8:5,R*[.032,.044,.037,.057,.043,.054][j]),x=p.x=r*Math.cos(a),y=p.y=r*Math.sin(a);
 c.globalAlpha=p.on?1:.29;c.strokeStyle='#bedbf73d';c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
 c.lineWidth=2;
 for(let k=0;k<36;k++){c.globalAlpha=(1-k/36)*.78*(p.on?1:.2);c.strokeStyle=p.color;c.beginPath();c.arc(0,0,r,a-(k+1)*.034,a-k*.034+.002);c.stroke()}
 c.lineWidth=1;c.globalAlpha=p.on?1:.38;
 glow(x,y,s*3,p.color+'56');let g=c.createRadialGradient(x-s*.48*Math.cos(a),y-s*.48*Math.sin(a),0,x,y,s);
 g.addColorStop(0,'#fff8ec');g.addColorStop(.43,p.color);g.addColorStop(1,'#192337');dot(x,y,s,g);
 if(j===3||j===5){c.strokeStyle=p.color;c.beginPath();c.ellipse(x,y,s*1.65,s*.39,-.45,0,Math.PI);c.stroke()}
 if(p.flash>0){c.globalAlpha=p.flash;glow(0,-r,Math.min(35,R*.23),p.color);c.strokeStyle=p.color;c.beginPath();c.arc(x,y,s+(1-p.flash)*28,0,tau);c.stroke();p.flash=Math.max(0,p.flash-dt*1.8)}
 c.globalAlpha=1
 });
 glow(0,0,R*.51,'#ff903b55');glow(0,0,R*.25,'#ffb338ba');
 let sun=c.createRadialGradient(0,0,0,0,0,R*.103);sun.addColorStop(0,'#fffdeb');sun.addColorStop(.84,'#ffde93');sun.addColorStop(1,'#ffad51');dot(0,0,R*.103,sun);c.restore()
}
function pos(e){let b=cv.getBoundingClientRect();return [e.clientX-b.left-X,e.clientY-b.top-Y]}
function nearest(x,y){return planets.map(p=>[p,Math.hypot(x-p.x,y-p.y)]).sort((a,b)=>a[1]-b[1]).find(([p,d])=>d<Math.max(23,p.size+7))?.[0]}
cv.onpointerdown=e=>{if(drag)return;
 if(wide){
 const rect=cv.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
 const near=locations.map(([a,b],i)=>[i,Math.hypot(a-x,b-y)]).sort((a,b)=>a[1]-b[1])[0];
 if(near&&near[1]<tracks[near[0]].ps[5].r*1.12+22)focusTrack(near[0]);
 return
 }
 drag=nearest(...pos(e));if(drag){audio();cv.setPointerCapture(e.pointerId);drag.id=e.pointerId;ring(drag)}};
cv.onpointermove=e=>{let [x,y]=pos(e);if(wide){cv.style.cursor='pointer';return}cv.style.cursor=drag?'grabbing':nearest(x,y)?'grab':'default';if(drag&&e.pointerId===drag.id){drag.moved=true;drag.phase=(Math.atan2(y,x)/tau+1.25)%1}};
cv.onlostpointercapture=()=>{if(drag){if(drag.moved){elapsed=0;countdown()}drag.moved=false;drag=null}};
loadPiece(0);toggle();window.onresize=resize;requestAnimationFrame(frame)
