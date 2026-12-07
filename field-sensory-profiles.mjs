import {PARK_TRAILS} from './park-catalog.generated.mjs';
// Material at the foot and the nearby acoustic source. Far-away water does not sound like surf.
const profiles={
  cygnes:['paving','traffic','city'],'anacapa-crossing':['soil','surf','coast'],
  rainier:['scree','wind','high'],anacapa:['soil','surf','coast'],highline:['paving','traffic','city'],
  birhakeim:['paving','traffic','city'],crissy:['soil','surf','coast'],
  lowerfalls:['paving','falls','valley'],muirwoods:['soil','creek','forest'],
  dune45:['soil','wind','sand'],whitesands:['timber','wind','gypsum'],
  thingvellir:['scree','wind','basalt'],saolourenco:['soil','wind','cape'],
  riffelsee:['scree','wind','alpine'],milford:['soil','wind','fjord']
};
const air={
  coast:['#5789a8',.62,0x9c916d],city:['#759ab0',.26,0xa39a88],
  high:['#5386ad',.35,0x99938b],valley:['#557e99',.25,0x77796c],forest:['#789aa8',.38,0x656343],
  sand:['#678b9d',.06,0xbf8a51],gypsum:['#54849e',.16,0xc4bb9e],
  basalt:['#7e9da8',.71,0x7b8277],cape:['#668da6',.46,0x9c8062],
  alpine:['#4c7c9c',.29,0x929488],fjord:['#769ba8',.76,0x76857c]
};
export function fieldSenses(id){
 const park=PARK_TRAILS[id];
 const parkStep=park?.surface==='paving'?'paving':'soil';
 const [step,bed,light]=profiles[id]||(park?[parkStep,'wind',park.activity==='citywalk'?'city':'forest']:profiles.rainier);
 const [zenith,cloud,ground]=air[light];return {step,bed,light,zenith,cloud,ground};
}
