// Only the labelled test controls call this. Fixtures locate the existing
// player/controller on real runtime supports. Formal completion is never stored.
import {createEverestExpedition,commandExpedition,stepEverestExpedition} from './alpine-expedition-model.mjs?build=khumbu-field-30';
import {startPassagePreview} from './passage-field-lab-mandatory-passages.mjs?build=everest-required-passages-v1';
export const TEST_STOPS=Object.freeze(['bridge','wall','ridge','summit','return','finish']);
export const TEST_STOP_NAMES={bottle:'当前瓶空 · 有备用',cold:'冷负担严重',heat:'热负担严重','gas-empty':'总气量耗尽',bridge:'昆布梯桥',wall:'洛子壁',ridge:'顶峰山脊',summit:'登顶镜头',return:'返程',finish:'返营结算'};
export function nextTestStop(view,manifest){
 if(view.phase==='finished')return 'bridge';
 if(view.direction==='returning')return 'finish';
 if(view.summit||view.phase==='summit')return 'return';
 return manifest.challenges.find(c=>view.gameStationM<c.gameRangeM[0]-.45&&!view.passedChallenges.includes(c.id+'/outbound'))?.kind||'summit';
}
export function positionTestStop(key,field,prior,options){
 if(![...TEST_STOPS,'bottle','cold','heat','gas-empty'].includes(key))throw Error('未知测试位置');
 const m=field.manifest,s=createEverestExpedition(m,options);
 const scenario=['bottle','cold','heat','gas-empty'].includes(key);
 startPassagePreview(s,scenario?'return':key);
 s.snapshot=structuredClone(prior.snapshot);s.interaction.body=structuredClone(prior.interaction.body);
 s.resources={...s.resources,stamina:85,fatigue:12,coldLoad:5};
 s.interaction.gas.enabled=s.oxygenEnabled=['ridge','summit','return'].includes(key);
 commandExpedition(s,{type:'start'});
 const site=m.challenges.find(c=>c.kind===key);
 const camp=scenario?m.camps.at(-2):key==='finish'?m.camps[0]:key==='return'?m.camps.at(-2):m.camps.at(-1);
 const p=site?site.entryPose:camp,xyz=p.position.slice();
 if(site){
   const side={bridge:1.35,wall:-1.1,ridge:.22}[key],back=3.1;
   xyz[0]+=site.localFrame.right[0]*side-site.localFrame.forward[0]*back;
   xyz[2]+=site.localFrame.right[2]*side-site.localFrame.forward[2]*back;
 }
 const ground=field.ground(xyz[0],xyz[2]);
 if(!Number.isFinite(ground))throw Error('这个测试位置缺少可站立地面');
 xyz[1]=ground;
 const pose={...s.pose,position:xyz,facing:site?Math.atan2(p.position[0]-xyz[0],p.position[2]-xyz[2]):p.facing??0};
 s.pose=structuredClone(pose);s.safePose=structuredClone(pose);
 s.direction=(scenario||['return','finish'].includes(key))?'returning':'outbound';
 s.summit=!scenario&&s.direction==='returning';s.leftBase=true;
 if(scenario){s.interaction.gas.enabled=s.oxygenEnabled=true;if(key==='bottle'){s.interaction.gas.bottles[0].remainingL=0;s.interaction.gas.bottles.push({id:'test-reserve',remainingL:250,capacityL:350});}if(key==='cold'){s.resources.coldLoad=80;s.interaction.severeReasons=['cold'];}if(key==='heat'){s.interaction.heatLoad=80;s.interaction.severeReasons=['heat'];}if(key==='gas-empty'){s.interaction.gas.bottles.forEach(b=>b.remainingL=0);s.interaction.severeReasons=['gas'];}}
 s.activeSeconds={bottle:470,cold:470,heat:470,'gas-empty':470,bridge:75,wall:230,ridge:340,summit:410,return:470,finish:740}[key];
 field.restorePose(pose);field.resume();
 const seen=field.getState();
 // Use the normal summit/return transitions, weather/audio and cinematic camera.
 stepEverestExpedition(s,{...seen,grounded:true},.05);
 return s;
}
