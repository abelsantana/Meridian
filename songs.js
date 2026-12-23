const songStore='meridian.v3.saved.1';
let previousMix=null;
function captureSong(){
 if(!wide)saveSettings();
 return {title:$('h1').textContent,bpm:masterBpm,home:{...ensembleKey},
 parts:tracks.map(({num,den,root,scale,arp,label,mute,level,ps})=>({
 num,den,root,scale,arp,label,mute,level,
 notes:ps.map(({n,voice,period,phase,on,chance})=>({n,voice,period,phase,on,chance}))
 }))}
}
function composeSong(){
 const pick=choices=>choices[Math.floor(Math.random()*choices.length)];
 const choose=(...items)=>pick(items);
 const title=choose('Blue','Low','Soft','Pale','Red','Cold','Gold','Deep','Slow','Still')+' '+choose('Tide','Moon','Drift','Lake','Rain','Dawn','Dust','Glow','Haze','Sea');
 const root=Math.floor(Math.random()*12),scale=choose('Major','Natural minor','Dorian','Minor pentatonic','Major pentatonic');
 const home={root,scale},steps=scales[scale],bass=36+root;
 const third=steps.find(x=>x>=3),fifth=7;
 const tuneSet=[0,third,fifth,...steps.filter(x=>x>7)];
 const melody=[choose(2,3,4),choose(3,4,5),choose(4,5,6),choose(6,7,8),choose(8,10,12),choose(12,16)].sort((a,b)=>a-b);
 const harmonyTimes=[choose(4,6),choose(6,8),choose(8,12),choose(8,16),choose(12,16),choose(16,24)].sort((a,b)=>a-b);
 const drums=[1,choose(2,4),4,choose(4,8),8,choose(8,16)];
 function note(n,voice,period,start,chance=100){
 return {n,voice,period,phase:1-((start%period)||.015)/period,on:true,chance}
 }
 const leadPair=choose([0,1],[6,11],[13,15],[14,0],[12,6],[1,13],[25,11],[26,6]);
 const pad=choose(2,3,16,17),lowVoice=choose(5,18,19);
 const lead=melody.map((period,j)=>note(bass+(j<3?24:12)+pick(j%2?steps:tuneSet),pick(leadPair),period,Math.floor(Math.random()*period*2)/2));
 const low=harmonyTimes.map((period,j)=>note(bass+(j<4?12:0)+(j===5?0:choose(0,fifth,j<4?third:0)),j<4?choose(pad,0):lowVoice,period,j===5?0:Math.floor(Math.random()*period)));
 const beat=drums.map((period,j)=>note([62,49,58,53,47,42][j],[choose(9,22),7,choose(8,23),choose(8,9,10,21),choose(7,10,20),choose(10,24)][j],period,
 [choose(.25,.5,.75),0,choose(1,3),choose(1.5,2.5,3,3.5),choose(2,4.5,6),choose(3.5,5.5,7.5)][j],
 [choose(40,55,65),100,choose(80,90,100),choose(35,60,70),50,30][j]));
 return {title,home,bpm:choose(62,68,72,76,80,84,88,96,104),parts:[lead,low,beat].map((notes,i)=>({
 num:1,den:1,root,scale,arp:'0',label:keyName(home),mute:false,level:[.78,.6,.54][i],notes
 }))}
}
function restoreSong(song){
 drag=null;customStart=song;ensembleKey={...song.home};masterBpm=song.bpm;
 $('h1').textContent=song.title;
 tracks.forEach((tr,i)=>{
 const {notes,...settings}=song.parts[i];
 Object.assign(tr,settings);
 tr.tab.parentElement.querySelector('input').value=tr.level*100;updateGain(tr);
 tr.ps.forEach((p,j)=>{
 Object.assign(p,notes[j],{flash:0,moved:false});tune(p,p.n);p.b.setAttribute('aria-pressed',p.on)
 })
 });
 recalc();showRates();focusTrack(wide?-1:world,true);harmony()
}
function switchSong(song,start=false){
 previousMix=captureSong();restoreSong(song);songSheet.close();
 if(start&&!playing)play.click()
}
function savedList(){return JSON.parse(localStorage.getItem(songStore)||'[]')}
function listSongs(){
 savedSongs.replaceChildren();
 try{
 const list=savedList();
 if(!list.length)savedSongs.textContent='No saved songs yet.';
 list.forEach(song=>{
 const b=document.createElement('button');b.textContent=song.title;
 b.onclick=()=>switchSong(song,true);savedSongs.append(b)
 })
 }catch{notice.textContent='Browser storage unavailable. You can still generate ensembles.'}
}
songs.onclick=()=>{
 songName.value=$('h1').textContent;notice.textContent='';undoSong.hidden=!previousMix;
 listSongs();songSheet.showModal();songSheet.scrollTop=0
};
createSong.onclick=()=>switchSong(composeSong(),true);
undoSong.onclick=()=>switchSong(previousMix);
saveSong.onclick=()=>{
 try{
 const list=savedList(),song=captureSong(),base=songName.value.trim()||song.title;
 song.title=base;let i=2;
 while(list.some(s=>s.title===song.title))song.title=base+' ('+(i++)+')';
 localStorage.setItem(songStore,JSON.stringify([song,...list]));
 notice.textContent='Saved '+song.title+'.';listSongs()
 }catch{notice.textContent='Could not save. Check storage space and browser permissions.'}
};
