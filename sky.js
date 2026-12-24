// The moving sky: asteroids, ships, stations and stars that follow the music.
// Every picture is painted once and then only moved, so the graphics chip does the work.
const tau=2*Math.PI,DENSE=3;
const rnd=(a,b)=>a+Math.random()*(b-a);
function paint(w,h,draw){
 const k=document.createElement('canvas');k.width=w*DENSE;k.height=h*DENSE;k.style.cssText='width:'+w+'px;height:'+h+'px';
 const g=k.getContext('2d');g.scale(DENSE,DENSE);g.translate(w/2,h/2);g.lineJoin='round';draw(g);return k
}
const shape=(g,fill,...pts)=>{g.fillStyle=fill;g.beginPath();pts.forEach(p=>p.length>2?g.quadraticCurveTo(...p):g.lineTo(...p));g.closePath();g.fill()};
const oval=(g,x,y,a,b,fill)=>{g.fillStyle=fill;g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fill()};
const fade=(g,x0,y0,x1,y1,...cs)=>{const f=g.createLinearGradient(x0,y0,x1,y1);cs.forEach((c,i)=>f.addColorStop(i/(cs.length-1),c));return f};
const halo=(g,x,y,r,col)=>{const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'#fff');f.addColorStop(.18,col);f.addColorStop(1,col.slice(0,7)+'00');oval(g,x,y,r,r,f)};

// Each returns [body, the part that lights up with the music].
const asteroid=()=>{
 const r=rnd(6,12),s=r*2+8,bumps=Array.from({length:11},()=>rnd(.76,1.1)),dents=Array.from({length:6},()=>[rnd(-.55,.55),rnd(-.55,.55),rnd(.1,.26)]);
 return [paint(s,s,g=>{
  g.beginPath();bumps.forEach((b,i)=>{const a=i/11*tau;g.lineTo(Math.cos(a)*r*b,Math.sin(a)*r*b)});g.closePath();
  g.fillStyle=fade(g,-r,-r,r,r,'#c9b7a8','#7d6c69','#2b2436');g.fill();g.clip();
  for(const [x,y,q] of dents){oval(g,x*r+.6,y*r+.6,q*r,q*r*.85,'#d8c6b455');oval(g,x*r,y*r,q*r,q*r*.85,'#3a2f3caa')}
 })]
};
const rocket=()=>[paint(64,30,g=>{
 shape(g,fade(g,0,-12,0,12,'#e4683f','#7d2430'),[-15,-4],[-24,-12],[-17,-12],[-3,-4]);shape(g,fade(g,0,4,0,12,'#b8452f','#5b1a2b'),[-15,4],[-24,12],[-17,12],[-3,4]);
 shape(g,'#5d6480',[-20,-3.4],[-16,-4],[-16,4],[-20,3.4]);
 shape(g,fade(g,0,-6,0,6,'#ffffff','#cfd6ea','#646d92'),[-17,-5],[6,-6.4],[18,-5,26,0],[18,5,6,6.4],[-17,5]);
 shape(g,fade(g,0,-5,0,5,'#ff9468','#a83342'),[13,-5],[20,-3.6,26,0],[20,3.6,13,5],[15,0]);
 oval(g,5,-.8,2.7,2.7,'#39466e');oval(g,5,-.8,1.9,1.9,'#8fe4ff');oval(g,-3,-.8,1.6,1.6,'#39466e');oval(g,-3,-.8,1.1,1.1,'#8fe4ff')
}),paint(64,30,g=>{shape(g,fade(g,-20,0,-32,0,'#fff6d0','#ffb347','#ff5a2a00'),[-20,-3.2],[-27,-3.4,-32,0],[-27,3.4,-20,3.2])}),true];
const hauler=()=>[paint(84,28,g=>{
 for(const x of [-18,-5,8]){shape(g,fade(g,0,-8,0,8,'#a9b4d0','#4b5478'),[x-5.4,-7],[x+5.4,-7],[x+5.4,7],[x-5.4,7]);g.fillStyle='#ffd27e';g.fillRect(x-5.4,-1,10.8,1.1)}
 g.fillStyle='#d9def0';g.fillRect(-28,-1.6,48,3.2);
 shape(g,fade(g,0,-8,0,8,'#fff','#8b95b8'),[17,-6],[27,-5],[35,-3,37,1],[33,5,17,6]);shape(g,'#8fe4ff',[27,-3.4],[32,-2.4,34,0],[27,0]);
 shape(g,fade(g,0,-8,0,8,'#8790b2','#3c4366'),[-34,-6],[-26,-7],[-26,7],[-34,6])
}),paint(84,28,g=>{for(const y of [-3.4,3.4])shape(g,fade(g,-34,0,-42,0,'#eaffff','#5fd0ff','#3f7dff00'),[-34,y-2],[-39,y-1.6,-42,y],[-39,y+1.6,-34,y+2])}),true];
const station=()=>[paint(96,52,g=>{
 g.fillStyle='#aab3cf';g.fillRect(-40,-1,80,2);
 for(const x of [-37,-26,20,31])for(const y of [-22,3]){g.fillStyle=fade(g,x,y,x+7,y+19,'#ffcf83','#b06a35','#5b3440');g.fillRect(x,y,7,19);g.strokeStyle='#3b233c99';g.lineWidth=.5;for(let i=1;i<5;i++){g.beginPath();g.moveTo(x,y+i*3.8);g.lineTo(x+7,y+i*3.8);g.stroke()}}
 g.fillStyle=fade(g,0,-6,0,6,'#fff','#c5cce2','#5c6588');for(const [x,y,w,h] of [[-14,-4,28,8],[-3.5,-15,7,30],[-9,8,18,6]]){g.beginPath();g.roundRect(x,y,w,h,2.6);g.fill()}
 for(const x of [-10,-6,6,10])oval(g,x,0,1,1,'#7fdcff')
}),paint(96,52,g=>{halo(g,0,-16,7,'#ff6d6dcc');halo(g,-40,0,5,'#74f0eacc');halo(g,40,0,5,'#74f0eacc')})];
const saucer=()=>[paint(58,34,g=>{
 oval(g,0,-4,10,9.5,fade(g,-6,-12,7,4,'#d8fff4','#54d8b9aa','#2a6f8866'));oval(g,-1,-4,3,4.2,'#214b3f');
 oval(g,0,2,26,6.6,fade(g,0,-5,0,9,'#d7ccff','#7f6bc4','#2b2057'));oval(g,0,-.4,19,3.6,fade(g,0,-4,0,3,'#efe9ff','#8d7ad0'));oval(g,0,6,11,2.6,'#1c1440')
}),paint(58,34,g=>{[-20,-10.5,0,10.5,20].forEach((x,i)=>halo(g,x,4.4-Math.abs(x)*.09,5,['#ff8ff2dd','#ffe07add','#74f0eadd'][i%3]));const f=fade(g,0,7,0,17,'#74f0ea88','#74f0ea00');shape(g,f,[-7,7],[7,7],[13,17],[-13,17])})];
const manta=()=>[paint(78,44,g=>{
 shape(g,fade(g,0,-20,0,20,'#8ff0c8','#2f7f86','#231a55'),[32,0],[16,-7,2,-20],[-8,-19,-30,-15],[-16,-8,-19,0],[-16,8,-30,15],[-8,19,2,20],[16,7,32,0]);
 shape(g,fade(g,0,-9,0,9,'#d8ffe9aa','#1a4e6a88'),[27,0],[10,-5,-10,-4],[-14,0],[-10,4],[10,5,27,0]);oval(g,15,0,4.6,2.4,'#120c33')
}),paint(78,44,g=>{for(const [x,y] of [[0,-13],[-10,-12],[0,13],[-10,12],[15,0]])halo(g,x,y,4.6,'#c8ff7add');for(const y of [-5,5])halo(g,-20,y,8,'#7affc0aa')}),true];
const spire=()=>[paint(88,72,g=>{
 const ring=(from,to)=>{g.lineWidth=5;g.strokeStyle=fade(g,-34,0,34,0,'#6b4bc4','#c9b4ff','#4a3a9a');g.beginPath();g.ellipse(0,2,35,11,0,from,to);g.stroke();g.lineWidth=1;g.strokeStyle='#f2ebff99';g.beginPath();g.ellipse(0,1,35.5,11,0,from,to);g.stroke()};
 ring(Math.PI,tau);
 for(const [x,h,w] of [[-7,18,3.4],[7,20,3.4],[0,33,5]])shape(g,fade(g,x-w,0,x+w,0,'#ead9ff','#8a63e0','#2e1d6b'),[x,-h],[x+w,-3],[x+w*.5,h*.72],[x-w*.5,h*.72],[x-w,-3]);
 oval(g,0,1,13,6,fade(g,0,-5,0,7,'#d9c8ff','#5c44ab','#251a5c'));ring(0,Math.PI)
}),paint(88,72,g=>{halo(g,0,-31,5,'#ff9cf3dd');for(const a of [.3,.9,1.57,2.24,2.84])halo(g,Math.cos(a)*35,2+Math.sin(a)*11,4.4,'#74f0eadd');halo(g,0,1,9,'#d59cff99')})];

// kind, layer, beats to cross, how much of each move happens right on the beat, size, what lights it.
const cast=[[asteroid,0,[52,80],.25,1,'drum'],[asteroid,0,[60,96],.25,.8,'drum'],[asteroid,1,[44,64],.3,.7,'drum'],[asteroid,0,[72,110],.2,1.25,'drum'],
 [station,1,[120,170],.1,.74,'low'],[spire,1,[120,170],.1,.74,'high'],
 [rocket,1,[28,40],.65,.92,'beat'],[saucer,1,[32,44],.97,.86,'high'],[hauler,1,[56,72],.45,.82,'beat'],[manta,1,[36,52],.7,.82,'low']];
const style=(e,k,v)=>{const was=e.was??={};if(was[k]!==v)e.style[k]=was[k]=v};
const surge=(b,part)=>{const n=Math.floor(b),f=b-n;return n+(1-part)*f+part*(1-(1-f)**3)};

export function makeSky(far,near,planets){
 const holders=[far,near],size={W:1,H:1,top:0,bottom:1,scale:1};
 let last=null,clock=0,comet=null,glow=0,art=null;
 const put=(layer,...parts)=>{const e=document.createElement('i');e.append(...parts);holders[layer].append(e);return e};
 const flyers=cast.map(([make,layer,beats,part,scale,by],i)=>{
  const [body,light,ship]=make();if(light)light.className='lit';
  return {e:put(layer,body,...light?[light]:[]),light,ship,layer,beats,part,scale,by,rock:make===asteroid,w:parseFloat(body.style.width),turn:rnd(0,360),spin:0,lit:0,i}
 });
 // One star for each planet. It twinkles in that planet's color when the planet plays.
 const stars=planets.map(p=>({p,lit:0,e:put(0,paint(34,34,g=>{
  halo(g,0,0,9,p.color+'cc');for(const [a,b] of [[15,.8],[.8,15]]){const f=g.createRadialGradient(0,0,0,0,0,15);f.addColorStop(0,'#fff');f.addColorStop(1,p.color+'00');oval(g,0,0,a,b,f)}
 }))}));
 const streak=put(1,paint(150,8,g=>{shape(g,fade(g,-75,0,72,0,'#9fdcff00','#cfeaffaa','#ffffff'),[-75,0],[70,-1.3],[74,0],[70,1.3]);halo(g,70,0,4,'#dff3ffcc')}));streak.style.opacity=0;
 // Sends one across on a new path. Side, height, slope, speed and size are all chance.
 function launch(f,at,done=0){
  Object.assign(f,{born:at-done,from:0,dir:Math.random()<.5?-1:1,span:rnd(...f.beats),a:rnd(.04,.96),b:rnd(-.16,.16),grow:rnd(.85,1.12)})
 }
 flyers.forEach((f,i)=>launch(f,0,0));
 // Spread out at the start, so the sky is never empty. Some wait their turn off screen.
 flyers.forEach((f,i)=>{f.born=-f.span*[.62,.2,.85,.4,.55,-.3,.3,.75,-.12,-.25][i]});
 function place(){
  const {W,top,bottom,scale}=size;
  for(const f of flyers){
   const beats=clock-f.born,k=surge(Math.max(0,beats),f.part)/f.span,z=f.scale*f.grow*scale,edge=f.w*z*.6;
   if(beats>=f.span+1){launch(f,Math.ceil(clock/4)*4+4*Math.floor(rnd(0,f.rock?2:4)));continue}
   const x=f.dir>0?-edge+(W+2*edge)*k:W+edge-(W+2*edge)*k,y=top+(bottom-top)*Math.min(.98,Math.max(.02,f.a+f.b*(k-.5)*2)),bob=f.rock?0:Math.sin(clock*.39+f.i)*3;
   const face=f.rock?'rotate('+f.turn.toFixed(1)+'deg)':(f.ship?'rotate('+(Math.atan2(2*f.b*(bottom-top),(W+2*edge)*f.dir)*57.3+(f.dir<0?180:0)).toFixed(1)+'deg)':'')+(f.ship&&f.dir<0?'scaleX(-1)':'');
   style(f.e,'transform','translate3d('+x.toFixed(2)+'px,'+(y+bob).toFixed(2)+'px,0) scale('+(z*(1+.07*f.lit)).toFixed(3)+') '+face);
   if(f.light)style(f.light,'opacity',(.3+.7*f.lit).toFixed(2))
  }
  for(const s of stars){style(s.e,'opacity',(.16+.84*s.lit).toFixed(2));style(s.e,'transform','translate3d('+s.x+'px,'+s.y+'px,0) scale('+(.55+.6*s.lit).toFixed(3)+')')}
  if(comet){
   const k=(clock-comet.at)/1.5;
   if(k<0||k>1){comet=null;streak.style.opacity=0}
   else{const go=k**.8,far=W*.75+160;streak.style.opacity=(Math.sin(Math.PI*k)*.95).toFixed(2);streak.style.transform='translate3d('+(comet.x+comet.dir*far*go).toFixed(1)+'px,'+(comet.y+far*go*comet.fall).toFixed(1)+'px,0) rotate('+(Math.atan2(comet.fall,comet.dir)*57.3).toFixed(1)+'deg)'}
  }
  if(art){const a=clock*tau/96;art.style.transform='rotate('+(Math.sin(a)*7).toFixed(3)+'deg) scale('+(1.03+.03*Math.sin(a*.61)+.016*glow).toFixed(4)+')';art.style.opacity=(.84+.16*glow).toFixed(3)}
 }
 return {
  flyers,stars,get clock(){return clock},
  // `clear(x,y)` says whether a star would be free of the orbits there.
  resize(to,clear){
   Object.assign(size,to);
   for(const s of stars){let n=0;do{s.x=Math.round(rnd(8,to.W-8));s.y=Math.round(rnd(to.top,to.bottom))}while(!clear(s.x,s.y)&&++n<80)}
   place()
  },
  galaxy(canvas){art=canvas;place()},
  // A planet played.
  hit(p,drum,kick){
   const s=stars.find(s=>s.p===p);if(s)s.lit=1;if(kick)glow=1;
   const by=drum?'drum':p.n<55?'low':'high';
   for(const f of flyers)if(f.by===by){f.lit=1;if(f.rock)f.spin=Math.min(150,f.spin+(kick?70:34))}
  },
  // `beat` counts beats of the song, and `ms` is the time since the last frame.
  frame(beat,ms){
   const step=last===null?0:beat-last,on=Math.floor(clock);last=beat;
   if(step>0&&step<2)clock+=step;
   const fresh=Math.floor(clock)>on,soft=Math.exp(-ms/150);
   for(const x of [...stars,...flyers])x.lit=x.lit<.01?0:x.lit*soft;glow*=Math.exp(-ms/190);
   if(fresh){
    glow=Math.max(glow,.4);for(const f of flyers)if(f.by==='beat')f.lit=1;
    if(Math.floor(clock)%8===4){const dir=Math.random()<.5?-1:1;comet={at:Math.floor(clock),dir,x:dir>0?rnd(-150,size.W*.2):rnd(size.W*.8,size.W),y:rnd(size.top,size.top+(size.bottom-size.top)*.5),fall:rnd(.16,.5)}}
   }
   for(const f of flyers)if(f.rock){f.turn+=(3+f.spin)*ms/1000*(f.i%2?1:-1);f.spin*=Math.exp(-ms/420)}
   place()
  },
  still(){if(art){art.style.transform='';art.style.opacity=''}}
 }
}
