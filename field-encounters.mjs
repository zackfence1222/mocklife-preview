import {makeRailPassage} from './field-passage.mjs';
import {makeReefSwell} from './field-swell.mjs';

import {isFieldEncounter} from './field-observation.mjs';

export function makeFieldEncounters(T,scene,steps,ground){
  const actors=steps.filter(isFieldEncounter).map(step=>step.kind==='passage'?makeRailPassage(T,scene,step):makeReefSwell(T,scene,step,ground));
  return {tick:(time,foot,zoom)=>actors.map(actor=>actor.tick(time,foot,zoom)),
    dispose(){actors.forEach(actor=>actor.dispose());}};
}
