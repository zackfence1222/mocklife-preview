import {EXPEDITION_RULES} from './alpine-field-model.mjs?build=khumbu-field-30';
import {PASSAGE_CONTENT_VERSION as JOURNEY_CONTENT_VERSION} from './passage-field-lab-mandatory-passages.mjs?build=everest-required-passages-v1';

// Inspect the envelope before loading a field. Deep domain/physical validation
// still belongs to restoreEverestExpedition and restorePose; no read migrates data.
export const EXPEDITION_SAVE_KEY='mocklife-everest-mandatory-v1';
const BACKUP_PREFIX=EXPEDITION_SAVE_KEY+'-backup-';
const phases=new Set(['ready','active','resting','summit','paused','finished']);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
const point=value=>Array.isArray(value)&&value.length===3&&value.every(Number.isFinite);
function validEnvelope(snapshot){
 const state=snapshot?.state;
 if(snapshot?.schemaVersion!==1||!nonempty(snapshot.journeyId)||typeof snapshot.recorded!=='boolean'||!object(state)
  ||!Number.isInteger(state.rulesVersion)||state.rulesVersion<1||!nonempty(state.routeId)||!nonempty(state.contentVersion)
  ||!phases.has(state.phase)||!['outbound','returning'].includes(state.direction))return false;
 // Required persisted data cannot silently fall back to an apparently fresh run.
 if(!object(state.snapshot)||!['body','gear','config','skills'].every(key=>object(state.snapshot[key]))
  ||!['clear','cold'].includes(state.snapshot.forecast)||!['clear','cold'].includes(state.snapshot.surfaceReport)
  ||!object(state.resources)||!Number.isFinite(state.activeSeconds)||state.activeSeconds<0
  ||!['stamina','fatigue','coldLoad','oxygenSeconds'].every(key=>Number.isFinite(state.resources[key])&&state.resources[key]>=0)
  ||!['visitedCamps','claimedCamps','passedChallenges','encounteredChallenges','exploredSections'].every(key=>Array.isArray(state[key])))return false;
 return [state.pose,state.safePose].every(pose=>object(pose)&&pose.routeId===state.routeId&&pose.contentVersion===state.contentVersion
  &&point(pose.position)&&Number.isFinite(pose.distanceM)&&pose.distanceM>=0&&Number.isFinite(pose.facing));
}
export function readOpenExpeditionSave(storage,{key=EXPEDITION_SAVE_KEY}={}){
 try{
  const source=storage??globalThis.localStorage;
  if(!source||typeof source.getItem!=='function')throw Error('Storage unavailable');
  const raw=source.getItem(key);
  if(raw===null)return {status:'empty',snapshot:null};
  const snapshot=JSON.parse(raw);
  if(!validEnvelope(snapshot))
   return {status:'invalid',snapshot:null,error:'旅程存档格式无法识别，原记录已保留。'};
  const state=snapshot.state;
  const compatibility={savedRulesVersion:state.rulesVersion,currentRulesVersion:7,
   savedContentVersion:state.contentVersion,currentContentVersion:JOURNEY_CONTENT_VERSION};
  if(![EXPEDITION_RULES.version,7].includes(state.rulesVersion)||!(state.rulesVersion===7?[JOURNEY_CONTENT_VERSION+'-body-interaction','everest-south-col-khumbu-flanks-1-body-interaction']:[JOURNEY_CONTENT_VERSION]).includes(state.contentVersion))
   return {status:'incompatible',snapshot,...compatibility};
  const finished=state.phase==='finished'&&snapshot.recorded===true;
  return {status:finished?'finished':'saved',snapshot,pendingRecord:state.phase==='finished'&&!snapshot.recorded,...compatibility};
 }catch(error){return {status:'invalid',snapshot:null,error:'旅程存档暂时无法读取，原记录已保留。'};}
}

// A successful result authorizes an explicit replacement of the main slot. The
// old bytes stay under a unique backup key, including multiple starts in one ms.
export function preserveOpenExpeditionSave(storage,{timestamp=Date.now()}={}){
 try{
  const source=storage??globalThis.localStorage,raw=source.getItem(EXPEDITION_SAVE_KEY);
  if(raw===null)return {ok:true,key:null};
  const base=BACKUP_PREFIX+timestamp;let key=base,index=0;
  while(source.getItem(key)!==null)key=base+'-'+(++index);
  source.setItem(key,raw);
  if(source.getItem(key)!==raw)throw Error('Backup did not retain the original bytes');
  return {ok:true,key};
 }catch{return {ok:false,key:null,error:'原现场仍保留，未开始新旅程。请稍后重试备份。'};}
}

export function listOpenExpeditionBackups(storage){
 try{
  const source=storage??globalThis.localStorage,keys=[];
  for(let index=0;index<source.length;index++){
   const key=source.key(index);if(typeof key==='string'&&key.startsWith(BACKUP_PREFIX))keys.push(key);
  }
  return keys.sort().reverse().map(key=>({key,...readOpenExpeditionSave(source,{key})}));
 }catch{return [];}
}
