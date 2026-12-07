// Only the labelled test controls call this. Fixtures locate the existing
// player/controller on real runtime supports. Formal completion is never stored.
import {createEverestExpedition,commandExpedition,stepEverestExpedition} from './passage-field-lab-everest-expedition-model.mjs?build=khumbu-field-30';
import {startPassagePreview} from './passage-field-lab-mandatory-passages.mjs?build=everest-required-passages-v1';
export const TEST_STOPS=Object.freeze(['bridge','wall','ridge','summit','return','finish']);
export const TEST_STOP_NAMES={bridge:'昆布梯桥',wall:'洛子壁',ridge:'顶峰山脊',summit:'登顶镜头',return:'返程',finish:'返营结算'};
export function nextTestStop(view,manifest){
 if(view.phase==='finished')return 'bridge';
 if(view.direction==='returning')return 'finish';
 if(view.summit||view.phase==='summit')return 'return';
 return manifest.challenges.find(c=>view.gameStationM<c.gameRangeM[0]-.45&&!view.passedChallenges.includes(c.id+'/outbound'))?.kind||'summit';
}
export function positionTestStop(key,field,prior,options){
 if(!TEST_STOPS.includes(key))throw Error('未知测试位置');
 const m=field.manifest,s=createEverestExpedition(m,options);
 startPassagePreview(s,key);
 s.snapshot=structuredClone(prior.snapshot);
 s.resources={...s.resources,stamina:85,fatigue:12,coldLoad:5,oxygenSeconds:s.snapshot.config.oxygen};
 commandExpedition(s,{type:'start'});
 const site=m.challenges.find(c=>c.kind===key);
 const camp=key==='finish'?m.camps[0]:key==='return'?m.camps.at(-2):m.camps.at(-1);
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
 s.direction=['return','finish'].includes(key)?'returning':'outbound';
 s.summit=s.direction==='returning';s.leftBase=true;
 s.activeSeconds={bridge:75,wall:230,ridge:340,summit:410,return:470,finish:740}[key];
 field.restorePose(pose);field.resume();
 const seen=field.getState();
 // Use the normal summit/return transitions, weather/audio and cinematic camera.
 stepEverestExpedition(s,{...seen,grounded:true},.05);
 return s;
}
