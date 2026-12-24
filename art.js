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
