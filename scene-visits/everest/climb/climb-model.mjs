// Adapter around the unmodified V25 wall rule engine. Visual height follows saved
// footholds + the rule engine's current move; time alone never advances the route.
import {makeRun,enter,step,viewState,wallGestureTarget,wallAssessment} from './rules/model.mjs';
export const WALL_HEIGHT=4.95;
export function createClimb(equipmentSnapshot){
 const run=makeRun({body:'agile',technique:'guided',equipmentSnapshot,gear:'grip',config:{gameplayProfile:'immersive-v4',wallDirectionalGestures:true}});enter(run,'wall');
 let completed=false,eventCursor=run.events.length;
 return {
  run,
  tick(dt,input={}){if(completed)return [];step(run,input,dt);const events=run.events.slice(eventCursor);eventCursor=run.events.length;completed=run.stage==='camp'&&run.events.filter(e=>e.type==='wallGroupPassed').length===3;return events;},
  get completed(){return completed;},
  get progress(){if(completed)return 1;const l=run.local;if(run.stage!=='wall')return 0;const steps=l.path==='far'?2:3,target=l.path==='far'?run.config.wallFarAmount:run.config.wallNearAmount;return Math.min(1,((l.group||0)+((l.step||0)+Math.min(1,(l.amount||0)/target))/steps)/3);},
  get direction(){return wallGestureTarget(run);},
  get view(){return viewState(run);},
  get assessment(){return run.local.path?wallAssessment(run,run.local.path):null;},
 };
}
