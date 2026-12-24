// A few words for every song. Each title Meridian can invent has its own scene, and each
// galaxy's line starts from the sounds it is really playing.
import {instruments,isDrum,preset,PRESETS} from './songs.js';
const nouns=['Tide','Moon','Drift','Lake','Rain','Dawn','Dust','Glow','Haze','Sea'];
export const scenes={
 Blue:['The harbor empties out and nobody tells the boats.','Someone left the porch light on for the moon.','A paper boat, a long gutter, no plans.','You can see all the way down, and something waves back.','The gutters are playing jazz again.','The sky forgets to be black before it remembers to be morning.','Chalk on your sleeves from drawing the whole night sky.','A television left on in an empty motel.','Smoke rings from a dragon who has retired.','A whale hums to itself, sure that no one is listening.'],
 Low:['The sea has gone out to think. It left its shells behind.','It hangs so near the rooftops you could knock on it.','Fog at ankle height, walking you home.','An old rowboat keeps the water company.','Rain that never quite lands, only leans on the windows.','First light, sneaking in under the door.','A pickup rolls through town with its engine off.','Coals at two in the morning, still telling stories.','Streetlights with their collars turned up.','The bell on the buoy knows one word and says it well.'],
 Soft:['Waves tiptoe in so they don’t wake the sand.','A night-light for the entire valley.','A feather takes the scenic route down.','Skipping stones that decide to float instead.','It rains the way a cat walks.','The curtains breathe in, and the day begins.','Sunbeams with nowhere to be, full of tiny planets.','Honey in the window, light on the floor.','A love letter left out in the steam.','The ocean, heard through a sleeping house.'],
 Pale:['The beach at five, before color is switched on.','The moon came to breakfast and stayed too long.','Snow that can’t decide which way is down.','Ice thin enough to read through.','Umbrellas bloom, one after another, all of them white.','The birds are up. The sun hits snooze.','Footprints across an attic no one admits to visiting.','A lighthouse seen from inside a cloud.','Milk poured slowly into the morning.','Salt, bone, driftwood, and one very patient gull.'],
 Red:['The sunset spills and the tide carries it off.','A lantern moon over a fair that has packed up and gone.','Autumn lets go of one leaf, for effect.','The mountains lean in to check their lipstick.','Brake lights in the wet, all the way to the bridge.','The sky blushes at something the night said.','A desert highway with one song left on the radio.','The last ember is holding a grudge.','Paprika, engine heat, somebody laughing two streets over.','Old sailors would have stayed in port. You didn’t.'],
 Cold:['The water dares you. Your toes say no.','A coin at the bottom of a very dark well.','The snow has taken the road and won’t say where.','Somewhere under the ice, a slow door closes.','Collar up, pockets full, eleven blocks to go.','Your breath gets there before you do.','Starlight that left before there were windows.','The refrigerator light at midnight, holy and humming.','Skyscrapers wade into the fog up to their shoulders.','Northern lights, rehearsing without an audience.'],
 Gold:['Every wave comes in carrying a little loose change.','The harvest moon is showing off again.','Pollen on a warm wind, late for everything.','The whole sun, folded once and floating.','Sun shower. Nobody runs.','The rooster is wrong, but he’s wrong beautifully.','They sweep up after the parade and keep what sparkles.','Last call in the kindest bar in town.','Summer, seen through the bottom of a glass of tea.','A treasure map where the X keeps moving.'],
 Deep:['Something big turns over in its sleep.','The far side finally gets to tell its story.','A submarine with the lights off, just listening.','They say it has no bottom. They say it kindly.','It rained so long the river learned your name.','Miners come up into birdsong.','An old library where the books read each other.','Lanternfish hold a festival. Everyone brings their own light.','The temple bell stopped ringing an hour ago. Mostly.','Down where the maps just say good luck.'],
 Slow:['The moon pulls. The sea takes its time answering.','A snail sets off to see it. She’ll make it, too.','Continents, waving goodbye.','A ripple crosses the whole afternoon.','One drop, then a long think, then another.','The sun stretches first, one hill at a time.','Sunday settles on the piano nobody plays.','A candle outlasts the conversation, and then the wine.','The heat makes even the shadows lie down.','A message in a bottle, enjoying the trip.'],
 Still:['High water, holding its breath.','The pond has caught the moon and isn’t telling.','Adrift, and strangely fine about it.','A heron pretends to be a reed. The reeds play along.','The storm is over. The trees finish the sentence.','Even the kettle waits.','A clock shop, one minute before noon.','The city from the hill, too far away to worry you.','Morning hasn’t picked a shape yet.','Flat as glass from here to the edge of the story.']
};
// The built-in songs: a scene, then a line for each galaxy.
const written={
 'Slow Bloom':['A garden opens one flower at a time and doesn’t check who’s watching.','Marimba and vibraphone trade petals, never in a hurry to finish the bouquet.','Roots. Organ and flute breathe underneath while the bass finds water.','Small rain on big leaves, with a kick drum for a heartbeat.'],
 'Night Ferry':['The last boat out, and the city shrinks to a string of beads.','Someone on deck is humming a tune they’ve half forgotten.','Engine room below, foghorn far off. The water does most of the talking.','Ropes creak, chains tick, and the hull keeps slow time.'],
 'Sun Dogs':['Three suns in a winter sky, and all of them want to race.','Bright notes chase each other around the ice and refuse to be caught.','The long shadow behind the runners, warm and steady.','Boots on packed snow, faster than is strictly wise.']
};
const leads={
 0:['These chimes belong to Meridian alone. They ring like a thought you almost had.','Meridian’s own voice, somewhere between a bell and a wink.'],
 1:['Marimba, all knuckles and good humor.','The marimba tumbles downstairs and lands on its feet.'],
 2:['The organ leaves a light on in every room.','Warm organ, like bread you can hear.'],
 3:['A flute, talking to itself on a rooftop.','The flute draws one long line and signs it.'],
 4:['Glass bells, one careless elbow from disaster.','Glass bells, like ice remembering it was water.'],
 5:['A bass with its hands in its pockets.','The deep bass is mostly a feeling in the floor.'],
 6:['The vibraphone shimmers like a hotel lobby at 3 a.m.','Vibraphone, cool to the touch.'],
 11:['Electric piano, wearing sunglasses indoors.','The electric piano has a secret and a nice coat.'],
 12:['Felt piano, played so the neighbors dream better.','A piano in slippers.'],
 13:['Kalimba, like raindrops with thumbs.','A kalimba counts its blessings out loud.'],
 14:['The handpan rolls a moon around in its palm.','Handpan, round as a held breath.'],
 15:['A harp lets a handful of light slip through its fingers.','The harp opens a door that wasn’t there.'],
 16:['Strings lean on each other like old friends at a station.','Bowed strings, one long exhale.'],
 17:['The pad is less a sound than a kind of weather.','Dusk, held down with both hands.'],
 18:['Plucked bass, springy as a good sofa.','The bass walks in like it knows the owner.'],
 19:['Pulse bass, a neon sign that’s about to say something.','The bass hums like a power line with ambitions.'],
 25:['An acoustic piano, lid open, window open.','The piano says it plainly and lets it hang.'],
 26:['Xylophone, a skeleton in very good spirits.','The xylophone skips every other stair.']
};
const partners=['{} keeps it company.','{} answers from across the room.','{} fills in the dark corners.','{} finishes its sentences.','{} pretends not to listen.','{} holds its coat.'];
// Each kit line can only be used when its drums are really playing.
const kits=[
 [[7],['The kick keeps walking. Everything else gets to wander.','One steady heart, and a pocketful of loose change.','The kick is the only one here with a job.']],
 [[9],['The hi-hat ticks like a clock that’s having fun.','Hats whisper gossip between the beats.']],
 [[22],['The shaker has sand in its shoes and isn’t sorry.','A shaker, scattering seeds.']],
 [[23],['Hands clap in a room just down the hall.','Somebody claps like they’ve heard good news.']],
 [[20],['A woodblock knocks. It never waits for the door.','Wood on wood, like a polite woodpecker.']],
 [[21],['The rim clicks its tongue and moves along.']],
 [[24],['The ride cymbal rains gently on everyone.']],
 [[8,10],['Snare and tom argue about directions and enjoy every minute.']],
 [[],['Things that go bump in the night, bumping in time.','The machinery of the sky, recently oiled.']]
];
const turns={chance:['It never tells it the same way twice.','Some notes only show up when they feel like it.'],arp:['Every note unfolds into a chord, like a map.','Each note brings three friends.'],octave:['Now and then it leaps up a flight of stairs.','It keeps changing floors.']};
const hash=text=>[...text].reduce((n,c)=>(n*31+c.codePointAt(0))%99991,7),pick=(list,n)=>list[n%list.length];
const heard=tr=>tr.mute||!tr.level?[]:tr.ps.filter(p=>p.on&&p.chance&&p.level);
const voices=notes=>notes.map(p=>p.voice).join(),own=Object.fromEntries(Array.from({length:PRESETS},(_,i)=>{const s=preset(i);return [s.title,s.parts.map(t=>voices(t.notes))]}));
const called=v=>v===0?'A Meridian chime':'The '+(v===11?'electric piano':instruments[v].toLowerCase());

// `tale` is the title the song was born with, so renaming a song keeps its story.
export function scene(tale,home){
 if(Object.hasOwn(written,tale))return written[tale][0];
 // "Still Sea2" and "Still Sea (2)" are versions of "Still Sea".
 const [first,second]=tale.replace(/[\s\d()]+$/,'').split(' '),at=nouns.indexOf(second);
 if(Object.hasOwn(scenes,first)&&at>=0)return scenes[first][at];
 const n=hash(tale);return pick(scenes[pick(home.scale.startsWith('Major')?['Gold','Soft','Slow','Still']:['Blue','Low','Cold','Deep','Red','Pale'],n)],Math.floor(n/7))
}
export function piece(tale,i,tr){
 const ps=heard(tr);if(!ps.length)return tr.mute||!tr.level?'Muted. It’s biding its time.':'Silent. Even planets take a day off.';
 const n=hash(tale+i),weight={};for(const p of ps)weight[p.voice]=(weight[p.voice]??0)+p.chance/p.period;
 const order=Object.keys(weight).map(Number).sort((a,b)=>weight[b]-weight[a]),tuned=order.filter(v=>!isDrum(v)),said=[];
 if(own[tale]?.[i]===voices(tr.ps)&&ps.length===6)said.push(written[tale][i+1]);
 else if(tuned.length){said.push(pick(leads[tuned[0]],n));const next=order.find(v=>v!==tuned[0]);if(next!==undefined)said.push(pick(partners,Math.floor(n/3)).replace('{}',called(next)))}
 else{const fits=kits.filter(([need])=>need.every(v=>order.includes(v)));said.push(pick(pick(fits,n)[1],Math.floor(n/5)))}
 const extra=tr.arp!=='0'?turns.arp:tr.octave?turns.octave:tuned.length&&ps.some(p=>p.chance<100)?turns.chance:null;
 if(extra)said.push(pick(extra,Math.floor(n/11)));
 return said.join(' ')
}
