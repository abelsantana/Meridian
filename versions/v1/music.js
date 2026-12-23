const $=s=>document.querySelector(s),cv=$('canvas'),c=cv.getContext('2d'),tau=2*Math.PI;
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
prev.innerHTML=icon('M15 6l-6 6 6 6');next.innerHTML=icon('M9 6l6 6-6 6');reset.innerHTML=icon('M4 10a8 8 0 1 1 1 7M4 4v6h6');
help.onclick=()=>$('dialog').showModal();
const scores=[
['Slow Bloom','D major',78,[78,76,69,66,62,50],[3,4,5,6,8,12],[1.5,3,2,4.5,6,0]],
['Night Ferry','A minor',62,[79,76,72,67,57,45],[5,3,7,8,10,16],[3,1,4,6,2,0]],
['Sun Dogs','G major',114,[81,79,74,71,64,43],[2,3,4,5,6,8],[1,2.5,3,1.5,4,0]]];
const colors=['#ffd58a','#ff917a','#78dfd3','#98bfff','#d4a6ff','#ffc08d'];
let index=0,planets=[],playing=false,ctx,master,echo,clock=0,drag=null,W,H,X,Y,R,sky;
function toggle(){play.innerHTML=icon(playing?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3l15 9-15 9z');play.setAttribute('aria-label',playing?'Pause':'Play')}
function loadPiece(i){
 index=(i+3)%3;drag=null;
 let [title,scale,bpm,pitches,periods,offsets]=scores[index];
 $('h1').textContent=title;$('#number').textContent='Piece 0'+(index+1)+' / 03';key.textContent=scale;tempo.value=bpm;tempo.oninput();voices.replaceChildren();
 planets=pitches.map((n,j)=>{
 let b=document.createElement('button'),note='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[n%12]+(Math.floor(n/12)-1);
 b.innerHTML='<i style="color:'+colors[j]+'"></i>'+note;b.setAttribute('aria-pressed',true);b.title='Toggle '+note;voices.append(b);
 let p={f:440*2**((n-69)/12),period:periods[j],phase:1-(offsets[j]||.015)/periods[j],on:true,color:colors[j],flash:0,b};
 b.onclick=()=>{p.on=!p.on;b.setAttribute('aria-pressed',p.on)};return p});
}
tempo.oninput=()=>$('output').value=tempo.value+' BPM';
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
function ring(p){
 let t=ctx.currentTime;
 p.flash=1;
 for(let [ratio,level,len] of [[1,.21,3.8],[2.002,.052,1.8],[3.01,.021,.7],[.998,.055,3]]){
 let o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=p.f*ratio;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.014);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g);g.connect(master);g.connect(echo);o.start(t);o.stop(t+len)}
}
play.onclick=()=>{audio();playing=!playing;clock=performance.now();toggle()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){playing=false;toggle()}});
function dot(x,y,r,paint){c.fillStyle=paint;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(x,y,r,g)}
function resize(){
 W=cv.clientWidth;H=cv.clientHeight;let d=Math.min(devicePixelRatio,2);cv.width=W*d;cv.height=H*d;c.setTransform(d,0,0,d,0,0);
 let mobile=matchMedia('(max-aspect-ratio:13/10),(max-width:850px)').matches;
 X=W/2;Y=mobile?H/2:H*.445;R=mobile?Math.min(W*.433,(H-351)*.48):Math.min(W*.242,H*.323);
 let seed=22,rnd=()=> (seed=seed*16807%2147483647)/2147483647;
 for(let i=0;i<W*H/520;i++){let x=rnd()*W,y=rnd()*H,r=rnd()**5*1.15+.25;c.globalAlpha=rnd()*.7+.15;dot(x,y,r,'#d5eaff');if(r>1.34)glow(x,y,7,'#84bbff66')}
 c.globalAlpha=1;sky=document.createElement('canvas');sky.width=cv.width;sky.height=cv.height;sky.getContext('2d').drawImage(cv,0,0)
}
function frame(t){
 let dt=Math.max(0,Math.min(.15,(t-clock)/1000));clock=t;
 c.clearRect(0,0,W,H);c.drawImage(sky,0,0,W,H);c.save();c.translate(X,Y);
 c.strokeStyle='#ffda94b0';c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.lineTo(0,-R*1.075);c.stroke();
 for(let i=0;i<120;i++){c.fillStyle=i%5?'#a8cee548':'#c4dbee99';c.fillRect(-.5,-R*1.076,1,i%5?2:6);c.rotate(tau/120)}
 c.save();c.translate(0,-R*1.076);c.rotate(tau/8);c.fillStyle='#ffdc98';c.fillRect(-3,-3,6,6);c.restore();
 planets.forEach((p,j)=>{
 if(playing&&drag!==p){p.phase+=dt*tempo.value/60/p.period;if(p.phase>=1){p.phase%=1;if(p.on)ring(p)}}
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
cv.onpointermove=e=>{let [x,y]=pos(e);cv.style.cursor=drag?'grabbing':nearest(x,y)?'grab':'default';if(drag&&e.pointerId===drag.id)drag.phase=(Math.atan2(y,x)/tau+1.25)%1};
cv.onlostpointercapture=()=>drag=null;
loadPiece(0);toggle();resize();window.onresize=resize;requestAnimationFrame(frame)
