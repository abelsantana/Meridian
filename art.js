// The painted galaxy behind the music. Each one is painted once, face on, and then tilted
// by CSS, so showing or turning it costs almost nothing.
const tau=2*Math.PI,SIZE=1300;
// Core, then arm colors from the left side of the sky to the right.
const skies={
 all:{core:['#fff3d6','#f0b07a'],arms:['#c04bdc','#e27bc0','#d9b59a','#7fa6e8','#35b7c9']},
 0:{core:['#fff1cf','#f2a654'],arms:['#8a5a9e','#c98a6a','#e8c08a','#8fa9e0','#5a86d8']},
 1:{core:['#ffe3fb','#d873d8'],arms:['#8a3fd0','#c757e0','#f08ad0','#b18af0','#6a7df0']},
 2:{core:['#e4fffb','#4fc3c9'],arms:['#2d8f9c','#3fd0c4','#9fe8d8','#5fb4ee','#4a78e0']}
};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function blend(list,t){
 const at=Math.min(.999,Math.max(0,t))*(list.length-1),i=Math.floor(at),a=rgb(list[i]),b=rgb(list[i+1]);
 return a.map((v,k)=>Math.round(v+(b[k]-v)*(at-i))).join()
}
export function paintGalaxy(kind){
 const {core,arms}=skies[kind],k=document.createElement('canvas'),g=k.getContext('2d'),mid=SIZE/2;k.width=k.height=SIZE;
 let seed=kind==='all'?71:97+kind*31;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,bell=()=>rnd()+rnd()+rnd()-1.5;
 const puff=(x,y,r,color,alpha)=>{const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,'rgba('+color+','+alpha+')');f.addColorStop(1,'rgba('+color+',0)');g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r)};
 // A point on a spiral arm: t is 0 at the core and 1 at the rim. Two arms are bright, two faint.
 const arm=(t,spread,lag=0,faint=false)=>{
  const r=(.04+.45*t**.9)*SIZE,a=(rnd()<.5?0:Math.PI)+(faint?1.45:0)+Math.log(r/(.04*SIZE))*1.75-lag,s=spread*(.2+t*1.1)*SIZE;
  return [mid+r*Math.cos(a)+bell()*s,mid+r*Math.sin(a)+bell()*s]
 };
 const hue=x=>blend(arms,(x-mid*.14)/(SIZE*.86)),star=(x,y,color,alpha,s)=>{g.fillStyle='rgba('+color+','+alpha+')';g.fillRect(x,y,s,s)};
 g.globalCompositeOperation='lighter';
 puff(mid,mid,SIZE*.48,blend(arms,.5),.1);puff(mid,mid,SIZE*.24,rgb(core[1]).join(),.34);
 // Soft gas, then knots that break the arms into clouds.
 for(let i=0;i<900;i++){const t=rnd(),[x,y]=arm(t,.085,0,i%3===0);puff(x,y,(.03+rnd()*.06)*SIZE,hue(x),i%3?.02:.011)}
 for(let i=0;i<650;i++){const t=rnd()**.8,[x,y]=arm(t,.05,0,i%5===0);puff(x,y,(.006+rnd()*.02)*SIZE,hue(x),.03+rnd()*.07)}
 // Dust lanes along the inner edge of each arm.
 g.globalCompositeOperation='destination-out';
 for(let i=0;i<1100;i++){const [x,y]=arm(.05+rnd()*.85,.03,.26);puff(x,y,(.005+rnd()*.018)*SIZE,'0,0,0',.13)}
 g.globalCompositeOperation='lighter';
 for(let i=0;i<11000;i++){const t=rnd(),[x,y]=arm(t,.13,0,i%4===0);star(x,y,rnd()<.3?'255,248,240':hue(x),.08+rnd()**2*.7,.7+rnd()**6*2.6)}
 for(let i=0;i<1600;i++){const r=rnd()**2*.2*SIZE,a=rnd()*tau;star(mid+r*Math.cos(a),mid+r*Math.sin(a),rgb(core[0]).join(),.1+rnd()*.4,.8+rnd())}
 for(let i=0;i<170;i++){const [x,y]=arm(.3+rnd()*.7,.06);puff(x,y,2+rnd()*8,rnd()<.55?hue(x):'255,120,200',.42)}
 puff(mid,mid,SIZE*.13,rgb(core[0]).join(),.5);puff(mid,mid,SIZE*.05,rgb(core[0]).join(),.75);
 g.globalCompositeOperation='destination-in';
 const edge=g.createRadialGradient(mid,mid,SIZE*.3,mid,mid,mid);edge.addColorStop(0,'#000');edge.addColorStop(1,'#0000');g.fillStyle=edge;g.fillRect(0,0,SIZE,SIZE);
 return k
}

// Six planets, one for each orbit. Every galaxy shares their shapes and sizes, and gives
// them colors that suit its sun. BODY is the canvas width in planet radii.
export const BODY=5;
export const planetSizes=[.034,.05,.043,.058,.074,.052];
const tone=(h,by)=>'rgb('+rgb(h).map(v=>Math.round(by>0?v+(255-v)*by:v*(1+by))).join()+')';
export function paintPlanet(j,color,r=34){
 const k=document.createElement('canvas'),g=k.getContext('2d'),m=BODY*r/2;k.width=k.height=BODY*r;
 let seed=11+j*7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
 const spot=(x,y,w,h,fill,turn=0)=>{g.fillStyle=fill;g.beginPath();g.ellipse(x*r,y*r,w*r,h*r,turn,0,tau);g.fill()};
 const band=(y,h,fill,wave=0)=>{g.fillStyle=fill;g.beginPath();g.moveTo(-r,(y-h)*r);g.bezierCurveTo(-r*.4,(y-h+wave)*r,r*.4,(y-h-wave)*r,r,(y-h)*r);g.lineTo(r,(y+h)*r);g.bezierCurveTo(r*.4,(y+h-wave)*r,-r*.4,(y+h+wave)*r,-r,(y+h)*r);g.fill()};
 const ring=(front,wide,flat,parts)=>{for(const [at,line,fill] of parts){g.strokeStyle=fill;g.lineWidth=line*r;g.beginPath();g.ellipse(0,0,at*wide*r,at*flat*r,0,front?0:Math.PI,front?Math.PI:tau);g.stroke()}};
 const giant=[[1.55,.16,tone(color,.35)],[1.78,.13,tone(color,-.15)],[2,.07,tone(color,.5)]],thin=[[1.6,.05,tone(color,.6)],[1.75,.025,tone(color,.3)]];
 g.translate(m,m);
 g.save();g.rotate(j===3?-.36:1.15);if(j===3)ring(false,1,.27,giant);if(j===5)ring(false,1,.3,thin);g.restore();
 g.save();g.beginPath();g.arc(0,0,r,0,tau);g.clip();g.fillStyle=color;g.fillRect(-r,-r,2*r,2*r);
 if(j===0){ // Cratered rock
  spot(-.3,.35,.7,.45,tone(color,-.18),.5);for(let i=0;i<13;i++){const x=rnd()*1.8-.9,y=rnd()*1.8-.9,s=.07+rnd()*.17;spot(x,y,s,s,tone(color,-.38));spot(x+.03,y+.03,s*.75,s*.75,tone(color,-.12))}
 }else if(j===1){ // Ocean world with land and cloud
  spot(-.35,-.25,.5,.32,tone(color,-.42),.5);spot(.42,.2,.38,.5,tone(color,-.42),.3);spot(-.2,.62,.4,.2,tone(color,-.35));
  g.globalAlpha=.85;for(const [x,y,w,t] of [[-.1,-.6,.7,.1],[.3,-.1,.55,-.25],[-.45,.25,.5,.15],[.2,.62,.6,-.1]])spot(x,y,w,.085,'#fff',t);g.globalAlpha=1
 }else if(j===2){ // Desert with canyons and a polar cap
  spot(.25,.25,.62,.3,tone(color,-.25),-.3);spot(-.45,-.05,.35,.2,tone(color,-.3),.4);g.strokeStyle=tone(color,-.5);g.lineWidth=.07*r;g.beginPath();g.moveTo(-.75*r,.2*r);g.quadraticCurveTo(-.1*r,-.12*r,.7*r,.08*r);g.stroke();
  spot(0,-.98,.55,.24,'#fff8f2');spot(.05,1,.32,.12,'#fff8f2')
 }else if(j===3){ // Ringed giant
  g.rotate(-.36);for(const [y,h,b] of [[-.62,.12,.3],[-.25,.1,-.16],[.08,.13,.28],[.42,.1,-.2],[.75,.14,.2]])band(y,h,tone(color,b))
 }else if(j===4){ // Storm giant
  g.rotate(.14);for(const [y,h,b] of [[-.78,.13,-.25],[-.45,.12,.45],[-.17,.1,-.32],[.12,.13,.35],[.42,.12,-.28],[.74,.14,.3]])band(y,h,tone(color,b),.07);
  spot(.3,.26,.3,.17,tone(color,-.5));spot(.3,.26,.22,.115,'#ffd9c2')
 }else{ // Ice giant
  spot(0,-.7,1,.45,tone(color,.4));spot(0,.75,1,.4,tone(color,-.28));g.globalAlpha=.5;spot(-.1,-.1,.75,.07,'#fff',-.1);spot(.25,.18,.45,.05,'#fff',-.1);g.globalAlpha=1
 }
 g.restore();
 g.save();g.rotate(j===3?-.36:1.15);if(j===3)ring(true,1,.27,giant);if(j===5)ring(true,1,.3,thin);g.restore();
 return k
}
// Sunlight from the left and shadow on the right, turned to face each sun.
export function paintShade(r=64){
 const k=document.createElement('canvas'),g=k.getContext('2d');k.width=k.height=2*r;
 const f=g.createRadialGradient(r*.42,r,0,r*.62,r,r*1.42);f.addColorStop(0,'rgba(255,250,235,.5)');f.addColorStop(.3,'rgba(255,250,235,0)');f.addColorStop(.52,'rgba(8,6,30,.12)');f.addColorStop(1,'rgba(8,6,30,.88)');
 g.fillStyle=f;g.beginPath();g.arc(r,r,r,0,tau);g.fill();return k
}
