// Presentation intent only. Budgets and legal recovery come from the existing
// model; choosing an action still goes through its normal input queue.
import {viewState} from './model.mjs?build=khumbu-field-30';
import {getRidgeOutlook} from './experience.mjs?build=khumbu-field-30';

export function getPlayIntent(run,{view=null}={}) {
 const base={kind:'advance',primaryAction:'advance',showForwardTarget:true,showPostures:run?.stage==='ridge'&&run.config?.ridgePosture===true,budget:null,alternatives:[],canRest:false};
 if(!run||run.finished)return {...base,kind:'inactive',primaryAction:null,showForwardTarget:false,showPostures:false};
 if(run.pending||run.phase==='returning')return {...base,kind:run.pending?.kind==='returning'||run.phase==='returning'?'returning':'waiting',primaryAction:null,showForwardTarget:false,showPostures:false};
 const state=view||viewState(run);
 if((run.local.recoveryNeeded||state.bodyState.stamina==='exhausted')&&state.canRest&&run.r.stamina<state.bodyState.staminaCap)
  return {...base,kind:'recover',primaryAction:'rest',showForwardTarget:false,showPostures:false,canRest:true};
 if(run.stage!=='ridge'||run.summit)return base;
 const budget=getRidgeOutlook(run);
 if(!budget||budget.allowed)return {...base,budget};
 const alternatives=run.config.ridgePosture===true?['upright','low'].filter(id=>id!==(run.local.posture||'upright')).map(id=>({id,budget:getRidgeOutlook(run,{posture:id,fromCurrent:true})})).filter(option=>option.budget.allowed):[];
 const canRest=budget.reasons.every(reason=>reason==='stamina')&&state.canRest&&run.r.stamina<state.bodyState.staminaCap;
 return {...base,kind:canRest?'recover':alternatives.length?'choose-posture':'retreat',primaryAction:canRest?'rest':alternatives.length?'posture':'retreat',targetPosture:alternatives[0]?.id||null,showForwardTarget:false,showPostures:alternatives.length>0,budget,alternatives,canRest};
}
