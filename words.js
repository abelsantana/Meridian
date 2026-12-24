// Puts a song into words. Everything is read from the music itself, so a description stays
// true after an edit.
import {instruments,drumLabels,isDrum} from './songs.js';
const feels={
 'Major':['Warm and hopeful','Sunlit and open','Gentle and content'],
 'Natural minor':['Wistful and deep','Moody and thoughtful','Quiet and a little sad'],
 'Major pentatonic':['Light and carefree','Peaceful and clear','Simple and bright'],
 'Minor pentatonic':['Earthy and soulful','Dusky and grounded','Lonesome but steady'],
 'Blues':['Smoky and sly','Worn-in and soulful','Late and a little restless'],
 'Dorian':['Cool and curious','Bittersweet but hopeful','Shadowy but warm'],
 'Harmonic minor':['Mysterious and dramatic','Ancient and searching','Tense and beautiful'],
 'Chromatic':['Strange and weightless','Unsettled and curious','Dreamlike and odd']
};
const paces=[['slow and spacious','unhurried','calm and drifting'],['with an easy sway','easygoing','gently rolling'],['lively and bright on its feet','quick and light','full of motion']];
const images={
 light:[['Like watching dawn arrive.','Like floating on calm water.','Like snow falling in the sun.'],['Like flowers opening in the sun.','Like a walk with nowhere to be.','Like wind through tall grass.'],['Like light skipping across waves.','Like running downhill.','Like birds taking off at once.']],
 dark:[['Like a night crossing with the shore lights behind you.','Like rain on a window, late.','Like embers after everyone has gone.'],['Like a long drive after dark.','Like city lights through fog.','Like footsteps in an empty station.'],['Like clouds racing past the moon.','Like a storm seen from indoors.','Like a train through the night.']]
};
const favored=['Slow Bloom','Night Ferry','Sun Dogs'];
const heard=tr=>tr.mute||!tr.level?[]:tr.ps.filter(p=>p.on&&p.chance&&p.level);
const perSecond=(tr,bpm)=>heard(tr).reduce((n,p)=>n+bpm*tr.num/tr.den/60/p.period*p.chance/100,0);
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);
const upper=s=>s[0].toUpperCase()+s.slice(1);

export function mood(title,home,bpm,tracks){
 const busy=tracks.reduce((n,tr)=>n+perSecond(tr,bpm),0);
 if(!busy)return 'Silent for now.';
 const pick=favored.includes(title)?0:[...title].reduce((n,c)=>(n*31+c.codePointAt(0))%9973,7),level=busy<4.8?0:busy<7.5?1:2;
 return feels[home.scale][pick%3]+', '+paces[level][Math.floor(pick/3)%3]+'. '+images[home.scale.startsWith('Major')?'light':'dark'][level][Math.floor(pick/9)%3]
}
export function piece(tr,bpm){
 const ps=heard(tr);if(!ps.length)return tr.mute||!tr.level?'Muted for now.':'Silent for now.';
 const notes=ps.filter(p=>!isDrum(p.voice)),drums=ps.filter(p=>isDrum(p.voice)),rate=perSecond(tr,bpm);
 // The most active sounds come first.
 const names=(ps,name)=>{const n={};for(const p of ps)n[name(p.voice)]=(n[name(p.voice)]??0)+p.chance/p.period;const a=Object.entries(n).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);return list(a.length>3?[...a.slice(0,3),'more']:a)};
 const kit=names(drums,v=>({7:'kick',9:'hi-hat',10:'low tom',21:'rim click',22:'shaker'})[v]??instruments[v].toLowerCase());
 let text;
 if(notes.length){
  const middle=notes.reduce((n,p)=>n+p.n,0)/notes.length;
  text=names(notes,v=>v===0?'Meridian chimes':v===11?'electric piano':instruments[v].toLowerCase())+(middle<50?' down deep':middle<62?' down low':middle<70?' in the middle':' up high')+
   ', '+(rate<.7?'slow and patient':rate<1.3?'moving slowly':rate<2.4?'drifting past':'tumbling along')+(kit?', with '+kit+' mixed in':'')+'.';
  if(tr.arp!=='0')text+=' Each note opens into '+{1:'a rising',2:'a falling',3:'an up-and-down'}[tr.arp]+' chord.';
  if(tr.octave)text+=' Notes leap between octaves.'
 }else text=kit+', '+(rate<1.5?'spare and patient':rate<3.6?'keeping a relaxed pulse':'driving it forward')+'.';
 if(ps.some(p=>p.chance<100))text+=' Some hits are left to chance.';
 return upper(text)
}
