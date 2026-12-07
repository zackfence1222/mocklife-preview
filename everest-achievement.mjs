// Geographic facts and the standard-route qualification are separate. Walking
// around a challenge cannot erase a summit, or silently certify that challenge.
export const EVEREST_STANDARD_CHALLENGES=Object.freeze([
 Object.freeze({id:'route-bridge',label:'冰瀑梯桥'}),
 Object.freeze({id:'route-wall',label:'洛子冰壁'}),
 Object.freeze({id:'route-ridge',label:'顶峰山脊'}),
]);
export const EVEREST_QUALIFICATION_VERSION=1;
export function getEverestAchievement({summit=false,outcome=null,passedChallenges=[],practice=false}={}){
 const facts=new Set(Array.isArray(passedChallenges)?passedChallenges:[]);
 const passed=EVEREST_STANDARD_CHALLENGES.filter(site=>facts.has(site.id+'/outbound'));
 const missing=EVEREST_STANDARD_CHALLENGES.filter(site=>!facts.has(site.id+'/outbound'));
 const routeChallengeComplete=missing.length===0;
 return {qualificationVersion:EVEREST_QUALIFICATION_VERSION,routeChallengeComplete,
  qualificationComplete:!practice&&summit===true&&outcome==='complete'&&routeChallengeComplete,
  passed:passed.map(site=>({...site})),missing:missing.map(site=>({...site})),count:passed.length,total:EVEREST_STANDARD_CHALLENGES.length};
}
// New open-field records need explicit, verifiable standard-route facts. Old
// three-challenge records and already-held route qualifications are preserved.
export function hasOpenEverestQualification(record){
 if(record?.mode!=='open-field-v16')return true;
 if(record.qualificationVersion!==EVEREST_QUALIFICATION_VERSION)return false;
 return getEverestAchievement({summit:record.summit,outcome:record.outcome,practice:!!record.practice,
  passedChallenges:record.routeFacts?.passedChallenges}).qualificationComplete;
}
