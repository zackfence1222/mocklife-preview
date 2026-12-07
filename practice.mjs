import {makeRun,enter,step,policy,DT} from './model.mjs?build=khumbu-field-30';

export const PRACTICE_STAGES=Object.freeze(['bridge','wall','ridge']);
// Active seconds on the compressed itinerary. These are labelled training
// times when an ordinary approach cannot provide an estimated arrival.
const TRAINING_TIMES=Object.freeze({bridge:30,wall:150,ridge:240});

export function createPracticeRun(options={},stage){
 if(!PRACTICE_STAGES.includes(stage))throw new RangeError('请选择梯桥、冰壁或山脊练习。');
 // The simulated approach supplies a clock only. Its depleted resources,
 // failures and completion flags never become the participant's training state.
 const approach=makeRun(options);let ticks=0;
 while(approach.stage!==stage&&!approach.finished&&ticks++<24000)
  step(approach,policy(approach),DT);
 const reached=approach.stage===stage&&!approach.finished;
 const run=makeRun(options);
 run.variant=options.variant??null;
 run.time=reached?approach.time:TRAINING_TIMES[stage];
 run.events=[];run.stageEntries=[];
 run.r={stamina:80,fatigue:10,coldLoad:0,oxygenSeconds:run.config.oxygen};
 run.minStamina=80;run.maxCold=0;
 run.oxygenEnabled=stage==='ridge';
 run.practiceStage=stage;
 run.practiceInitialState=true;
 run.practiceInitialResources={...run.r};
 run.practiceArrivalEstimated=true;
 run.practiceArrivalSource=reached?'simulated':'training-schedule';
 enter(run,stage);
 return run;
}
