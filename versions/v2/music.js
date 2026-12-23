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
let world=0,elapsed=0,cycle=0;
const memory=new Map(),gcd=(a,b)=>b?gcd(b,a%b):a;
function countdown(){
 let secs=Math.ceil((cycle-elapsed)*60/tempo.value);
 $('time').textContent=[Math.floor(secs/60),secs%60].map(k=>String(k).padStart(2,'0')).join(':')
}
function remember(){memory.set(world,{index,elapsed,root:rootNote.value,mode:mode.value,arp:arp.value,key:key.textContent,bpm:tempo.value,values:planets.map(({phase,on,voice,n})=>({phase,on,voice,n}))})}
galaxy.onchange=()=>{
 remember();world=galaxy.selectedIndex;
 const saved=memory.get(world);loadPiece(saved?.index??index);
 if(saved){rootNote.value=saved.root;mode.value=saved.mode;arp.value=saved.arp;key.textContent=saved.key;elapsed=saved.elapsed;tempo.value=saved.bpm;tempo.oninput();planets.forEach((p,i)=>{Object.assign(p,saved.values[i]);tune(p,p.n);p.b.setAttribute('aria-pressed',p.on)})}
 resize()
};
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
 const label=p.voice>=7?['Kick','Snare','Hat','Tom'][p.voice-7]:p.note;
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
function buildRows(){
 rows.replaceChildren();
 const make=(tag,parent,txt='')=>{let el=document.createElement(tag);el.textContent=txt;parent.append(el);return el};
 function sound(row,label){
 let s=make('select',row);s.setAttribute('aria-label',label+' sound');
 instruments.forEach((n,i)=>s.add(new Option(n,i)));return s
 }
 const top=make('div',rows);make('span',top,'All planets');
 const all=sound(top,'All planets');all.add(new Option('Mixed',-1));all.lastChild.disabled=true;
 function sync(){all.value=planets.every(p=>p.voice===planets[0].voice)?planets[0].voice:-1}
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
function chord(n){
 let degrees=scales[mode.value],r=Number(rootNote.value),intervals=[0];
 for(let j=1;j<=24;j++)if(degrees.includes((n+j-r)%12))intervals.push(j);
 let third=intervals.find(a=>a>=3),fifth=intervals.find(a=>a>=7);
 let pattern=[0,third,fifth,12];
 if(arp.value==='2')pattern.reverse();
 if(arp.value==='3')pattern[3]=third;
 return pattern
}
let noiseBuffer;
function percussion(p,t){
 let type=p.voice;
 function hit(src,peak,duration,filter){
 let g=ctx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 if(filter){src.connect(filter);filter.connect(g)}else src.connect(g);
 g.connect(master);src.start(t);src.stop(t+duration)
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
 if(p.voice>=7)return percussion(p,t);
 let pattern=arp.value==='0'?[0]:chord(p.n);
 pattern.forEach((step,i)=>{
 const at=t+i*15/tempo.value,base=p.f*2**(step/12);
 const [attack,partials]=recipes[p.voice];
 let tremolo;
 if(p.voice===6){
 let lfo=ctx.createOscillator(),depth=ctx.createGain();tremolo=ctx.createGain();
 lfo.frequency.value=5.3;depth.gain.value=.23;tremolo.gain.value=.77;
 lfo.connect(depth).connect(tremolo.gain);tremolo.connect(master);tremolo.connect(echo);lfo.start(at);lfo.stop(at+4.6)
 }
 for(let [ratio,level,len] of partials){
 let freq=base*ratio;if(freq>=ctx.sampleRate*.47)continue;
 let o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=freq;
 g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level*(pattern.length===1?1:.56),at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+len);
 o.connect(g);if(tremolo)g.connect(tremolo);else{g.connect(master);if(p.voice!==5)g.connect(echo)}
 o.start(at);o.stop(at+len)
 }
 })
}
let index=0,planets=[],playing=false,ctx,master,echo,clock=0,drag=null,W,H,X,Y,R,sky;
function toggle(){play.innerHTML=icon(playing?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3l15 9-15 9z');play.setAttribute('aria-label',playing?'Pause':'Play')}
function loadPiece(i){
 index=(i+3)%3;drag=null;
 rootNote.value=([2,9,7][index]+worlds[world].shift+12)%12;mode.selectedIndex=index===1?1:0;arp.value=0;
 let [title,scale,bpm,pitches,periods,offsets]=scores[index];
 $('h1').textContent=title;$('#number').textContent='Piece 0'+(index+1)+' / 03';elapsed=0;cycle=periods.reduce((a,b)=>a*b/gcd(a,b));key.textContent=worlds[world].keys[index];tempo.value=bpm;tempo.oninput();voices.replaceChildren();
 planets=pitches.map((n,j)=>{
 n+=worlds[world].shift;let b=document.createElement('button'),note='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[n%12]+(Math.floor(n/12)-1);
 b.innerHTML='<i style="color:'+worlds[world].palette[j]+'"></i>'+note;b.setAttribute('aria-pressed',true);b.title='Toggle '+note;voices.append(b);
 let p={n,note,voice:worlds[world].voices[j],f:440*2**((n-69)/12),period:periods[j],phase:1-(offsets[j]||.015)/periods[j],on:true,color:worlds[world].palette[j],flash:0,b};
 b.onclick=()=>{p.on=!p.on;b.setAttribute('aria-pressed',p.on)};return p});
}
tempo.oninput=()=>{$('output').value=tempo.value+' BPM';countdown()};
prev.onclick=()=>loadPiece(index-1);next.onclick=()=>loadPiece(index+1);reset.onclick=()=>loadPiece(index);
function audio(){
 if(!ctx){
 ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=volume.value/100;
 master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
 echo=ctx.createDelay();echo.delayTime.value=.39;let back=ctx.createGain();back.gain.value=.29;
 let filter=ctx.createBiquadFilter();filter.frequency.value=1450;echo.connect(filter).connect(back);back.connect(echo);back.connect(master);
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
function frame(t){
 let dt=Math.max(0,(t-clock)/1000);clock=t;
 if(playing){elapsed=(elapsed+dt*tempo.value/60)%cycle;countdown()}
 c.clearRect(0,0,W,H);c.drawImage(sky,0,0,W,H);c.save();c.translate(X,Y);
 c.strokeStyle='#ffda94b0';c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.lineTo(0,-R*1.075);c.stroke();
 for(let i=0;i<120;i++){c.fillStyle=i%5?'#a8cee548':'#c4dbee99';c.fillRect(-.5,-R*1.076,1,i%5?2:6);c.rotate(tau/120)}
 c.save();c.translate(0,-R*1.076);c.rotate(tau/8);c.fillStyle='#ffdc98';c.fillRect(-3,-3,6,6);c.restore();
 planets.forEach((p,j)=>{
 if(playing&&!(drag===p&&drag.moved)){p.phase+=dt*tempo.value/60/p.period;if(p.phase>=1){p.phase%=1;if(p.on)ring(p)}}
 let r=p.r=R*(.25+.15*j),a=p.phase*tau-tau/4,s=p.size=Math.max(5,R*[.032,.044,.037,.057,.043,.054][j]),x=p.x=r*Math.cos(a),y=p.y=r*Math.sin(a);
 c.globalAlpha=p.on?1:.29;c.strokeStyle='#bedbf73d';c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
 c.lineWidth=2;
 for(let k=0;k<36;k++){c.globalAlpha=(1-k/36)*.78*(p.on?1:.2);c.strokeStyle=p.color;c.beginPath();c.arc(0,0,r,a-(k+1)*.034,a-k*.034+.002);c.stroke()}
 c.lineWidth=1;c.globalAlpha=p.on?1:.38;
 glow(x,y,s*3,p.color+'56');let g=c.createRadialGradient(x-s*.48*Math.cos(a),y-s*.48*Math.sin(a),0,x,y,s);
 g.addColorStop(0,'#fff8ec');g.addColorStop(.43,p.color);g.addColorStop(1,'#192337');dot(x,y,s,g);
 if(j===3||j===5){c.strokeStyle=p.color;c.beginPath();c.ellipse(x,y,s*1.65,s*.39,-.45,0,Math.PI);c.stroke()}
 if(p.flash>0){c.globalAlpha=p.flash;glow(0,-r,35,p.color);c.strokeStyle=p.color;c.beginPath();c.arc(x,y,s+(1-p.flash)*28,0,tau);c.stroke();p.flash=Math.max(0,p.flash-dt*1.8)}
 c.globalAlpha=1
 });
 glow(0,0,R*.51,'#ff903b55');glow(0,0,R*.25,'#ffb338ba');
 let sun=c.createRadialGradient(0,0,0,0,0,R*.103);sun.addColorStop(0,'#fffdeb');sun.addColorStop(.84,'#ffde93');sun.addColorStop(1,'#ffad51');dot(0,0,R*.103,sun);c.restore();requestAnimationFrame(frame)
}
function pos(e){let b=cv.getBoundingClientRect();return [e.clientX-b.left-X,e.clientY-b.top-Y]}
function nearest(x,y){return planets.map(p=>[p,Math.hypot(x-p.x,y-p.y)]).sort((a,b)=>a[1]-b[1]).find(([p,d])=>d<Math.max(23,p.size+7))?.[0]}
cv.onpointerdown=e=>{if(drag)return;drag=nearest(...pos(e));if(drag){audio();cv.setPointerCapture(e.pointerId);drag.id=e.pointerId;ring(drag)}};
cv.onpointermove=e=>{let [x,y]=pos(e);cv.style.cursor=drag?'grabbing':nearest(x,y)?'grab':'default';if(drag&&e.pointerId===drag.id){drag.moved=true;drag.phase=(Math.atan2(y,x)/tau+1.25)%1}};
cv.onlostpointercapture=()=>{if(drag){if(drag.moved){elapsed=0;countdown()}drag.moved=false;drag=null}};
loadPiece(0);toggle();resize();window.onresize=resize;requestAnimationFrame(frame)
