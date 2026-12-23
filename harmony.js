function pitchSet(root,scale){
 return scales[scale].map(d=>(root+d)%12)
}
function compareNotes(notes,home){
 const unique=[...new Set(notes.map(n=>n%12))];
 const outside=unique.filter(n=>!home.includes(n));
 return {outside,count:unique.length,shared:unique.length-outside.length}
}
function activeNotes(track){
 if(track.mute||!track.level||!track.ps.some(p=>p.on))return [];
 return track.ps.flatMap(p=>!p.on||p.chance===0||isDrum(p.voice)?[]:
 (track.arp==='0'?[0]:chord(p.n,track)).map(step=>p.n+step))
}
function harmony(){
 if(!wide)saveSettings();
 const {root:base,scale:homeScale}=ensembleKey,minor=homeScale==='Natural minor',home=pitchSet(base,homeScale);
 const title=keyName(ensembleKey),relative=names[(base+(minor?3:9))%12]+(minor?' major':' natural minor');
 const list=ns=>ns.map(n=>names[n]).join(' · ');
 const report=compareNotes(tracks.flatMap(activeNotes),home);
 const summary=r=>!r.count?'No pitched notes':r.outside.length?'Outside key: '+list(r.outside):'All in key';
 keyInfo.textContent=title.replace('natural minor','minor').replace('pentatonic','pent.').replace('harmonic minor','harm. min.')+' · '+(report.outside.length?report.outside.length+' outside':report.count?'In key':'No pitches')+' ⓘ';
 keyInfo.setAttribute('aria-label','Ensemble key: '+keyInfo.textContent);
 keyInfo.dataset.extra=!!report.outside.length;
 homeTitle.textContent=title;
 homeNotes.textContent=list(home);
 homeTip.textContent=!(minor||homeScale==='Major')?'':relative+' uses the same seven notes. Try '+names[base]+(minor?' minor':' major')+' pentatonic for a five-note option.';
 trackNotes.replaceChildren();
 tracks.forEach((tr,i)=>{
 const row=document.createElement('p'),heading=document.createElement('b');
 heading.style.color=inks[i];heading.textContent=tr.name+' · '+['Melody','Bass & harmony','Rhythm'][i];
 const r=compareNotes(activeNotes(tr),home);
 const description=tr.mute||!tr.level||!tr.ps.some(p=>p.on&&p.chance!==0)?'Muted':!r.count?'Percussion only':summary(r);
 row.append(heading,document.createElement('br'),description);trackNotes.append(row)
 });
 const selected=compareNotes(pitchSet(+rootNote.value,mode.value),home);
 scaleFit.dataset.extra=!!selected.outside.length;
 scaleFit.textContent=title+' · '+selected.shared+'/'+selected.count+' scale notes in key'+(selected.outside.length?' · Outside: '+list(selected.outside):' ✓');
 nowFit.textContent='Ensemble · '+summary(report);
}
function keyName(k){
 return names[k.root]+' '+(k.scale==='Natural minor'?'minor':k.scale.toLowerCase())
}
function planShift(from,to,parts){
 const pitched=parts.flatMap(tr=>tr.ps.filter(p=>!isDrum(p.voice)));
 const diff=(to-from+12)%12;
 const choices=[diff,diff-12].sort((a,b)=>Math.abs(a)-Math.abs(b));
 const shift=choices.find(d=>pitched.every(p=>p.n+d>=24&&p.n+d<=96));
 return {pitched,shift}
}
function readTarget(){return {root:+targetRoot.value,scale:targetMode.value}}
function describeShift(n){
 return (n>0?'+':'')+n+' semitone'+(Math.abs(n)===1?'':'s')
}
function previewKey(){
 const target=readTarget(),{pitched,shift}=planShift(ensembleKey.root,target.root,tracks);
 const same=target.root===ensembleKey.root&&target.scale===ensembleKey.scale;
 setHome.disabled=same;
 moveAll.disabled=!shift||!pitched.length;
 moveHint.dataset.blocked=shift===undefined;
 let message='Set changes only the guide. ';
 if(!pitched.length)message+='All planets are percussion.';
 else if(shift===undefined)message+='No shared shift fits C1–C7. Move the highest or lowest notes inward first.';
 else if(!shift)message+='Pick a different root to transpose.';
 else message+='Transpose to '+keyName(target)+' moves '+pitched.length+' pitched planets by '+describeShift(shift)+'.';
 moveHint.textContent=message
}
function applyKey(move){
 const target=readTarget(),{shift,pitched}=planShift(ensembleKey.root,target.root,tracks);
 if(move){
 if(!shift||!pitched.length)return;
 if(!wide)saveSettings();
 for(const p of pitched)tune(p,p.n+shift);
 for(const tr of tracks){
 if(!tr.ps.some(p=>!isDrum(p.voice)))continue;
 tr.root=(tr.root+shift+12)%12;
 if(tr.label!=='Custom notes')tr.label=keyName(tr)
 }
 rootNote.value=tracks[world].root;
 if(!wide)key.textContent=tracks[world].label
 }
 ensembleKey=target;
 harmony();previewKey();
 moveHint.textContent=move?'Moved '+pitched.length+' pitched planets by '+describeShift(shift)+'. Drums unchanged.':'Guide set to '+keyName(target)+'. All notes unchanged.'
}
names.forEach((n,i)=>targetRoot.add(new Option(n,i)));
Object.keys(scales).forEach(n=>targetMode.add(new Option(n,n)));
targetRoot.onchange=targetMode.onchange=previewKey;
setHome.onclick=()=>applyKey(false);
moveAll.onclick=()=>applyKey(true);
keyInfo.onclick=()=>{
 targetRoot.value=ensembleKey.root;targetMode.value=ensembleKey.scale;
 harmony();previewKey();keyGuide.showModal();keyGuide.scrollTop=0
};

document.addEventListener('click',harmony);
document.addEventListener('change',harmony);
document.addEventListener('input',e=>{if(e.target.type==='range')harmony()});
cv.addEventListener('pointerdown',harmony);
harmony();
