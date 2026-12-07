// Rule-driven contact choreography. Planted contacts remain at fixed world
// locations while a move transfers weight; no free-running gait oscillation.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
export const CLIMB_BODY_RISE=3.60;
export function createContactMotion(surface){
 let key='',active=null,settledHeight=0,lastSaved=0,mantle=0;
 const seed={LeftHand:[.24,1.52],RightHand:[-.24,1.48],LeftFoot:[.15,.24],RightFoot:[-.15,.22]};
 let contacts=structuredClone(seed),from=null,to=null;
 function contactPoint(name,p){const hand=name.endsWith('Hand');p=[...p];if(hand)p[1]=Math.min(p[1],(surface.crest?.(p[0])??4.95)-.38);return [p[0],p[1],surface.face(p[0],p[1]+(hand?.35:-.085))-(hand?.125:.10)];}
 function reset(){key='';active=null;settledHeight=0;lastSaved=0;mantle=0;contacts=structuredClone(seed);from=to=null;}
 return {reset,update(game,dt,{exitPose=false}={}){
  const l=game.run.local,completed=game.completed||exitPose;
  if(!completed)mantle=0;
  const saved=game.run.events.filter(e=>e.type==='footholdSaved').length;
  if(saved<lastSaved)reset();lastSaved=saved;
  if(!completed&&l.path){const nextKey=`${l.group}:${l.step}:${l.path}`;
   if(nextKey!==key){if(to){contacts=structuredClone(to);settledHeight=active?.targetHeight??settledHeight;}key=nextKey;const steps=l.path==='far'?2:3,base=(l.group+l.step/steps)/3*CLIMB_BODY_RISE,target=(l.group+(l.step+1)/steps)/3*CLIMB_BODY_RISE;const side=game.direction<0?'Left':'Right',other=side==='Left'?'Right':'Left';active={side,other,base,targetHeight:target};from=structuredClone(contacts);to=structuredClone(contacts);to[side+'Hand']=[side==='Left'?.24:-.24,Math.min(4.60,base+1.42)];to[other+'Hand']=[other==='Left'?.24:-.24,Math.min(4.60,target+(l.path==='far'?1.05:1.14))];to[side+'Foot']=[side==='Left'?.15:-.15,target+.24];to[other+'Foot']=[other==='Left'?.15:-.15,target+.22];}
  }
  let bodyHeight=settledHeight,phase='rest',targets=structuredClone(contacts),transfer=0;
  if(!completed&&active&&from&&to&&l.path){const amount=Math.min(1,(l.amount||0)/(l.path==='far'?game.run.config.wallFarAmount:game.run.config.wallNearAmount));transfer=amount;
   const reach=smooth(amount/.23),rise=amount<.68?.18*smooth((amount-.24)/.44):.18+.82*smooth((amount-.68)/.32),footA=smooth((amount-.24)/.21),footB=smooth((amount-.65)/.25);
   bodyHeight=mix(active.base,active.targetHeight,rise);targets=structuredClone(from);
   for(const name of Object.keys(targets)){const t=name===active.side+'Hand'?reach:name===active.side+'Foot'?footA:name===active.other+'Foot'?footB:name===active.other+'Hand'?smooth((amount-.45)/.20):0;targets[name]=from[name].map((v,i)=>mix(v,to[name][i],t));}
   phase=amount<.23?'reach':amount<.55?'pull':amount<.98?'step':'settle';
   if(l.phase==='select'||l.phase==='ready'&&amount===0&&saved>0){bodyHeight=active.base;}
  }
  if(game.run.local.phase==='select'&&to){contacts=structuredClone(to);settledHeight=active.targetHeight;bodyHeight=settledHeight;targets=structuredClone(contacts);}
  if(completed){mantle=exitPose?1:Math.min(1,mantle+dt/1.8);bodyHeight=mix(CLIMB_BODY_RISE-.10,4.95,smooth(mantle));phase='mantle';targets={LeftHand:[.25,4.60],RightHand:[-.25,4.60],LeftFoot:[.16,mix(CLIMB_BODY_RISE+.24,4.97,smooth(mantle/.7))],RightFoot:[-.16,mix(CLIMB_BODY_RISE+.22,4.97,smooth((mantle-.35)/.65))]};}
  const bodyZ=surface.face(0,Math.min(bodyHeight+.9,4.82))-.10+(completed?.65*smooth((mantle-.58)/.42):0);
  const out=Object.fromEntries(Object.entries(targets).map(([name,p])=>[name,contactPoint(name,p)]));
  if(completed){for(const sign of [-1,1]){const x=sign*.25,y=(surface.crest?.(x)??4.95)-.015;out[sign===1?'LeftHand':'RightHand']=[x,y,surface.face(x,y-.03)+.035];}for(const [name,sign] of [['LeftFoot',1],['RightFoot',-1]]){const y=Math.min(5.10,bodyHeight+(sign===1?.29:.19)),f=smooth((mantle-(sign===1?.50:.64))/(sign===1?.42:.34)),z=mix(surface.face(sign*.16,y-.085)-.10,surface.face(0,4.82)+.47,f);out[name]=[sign*.16,y,z];}}
  return {position:[0,bodyHeight-(completed?0:l.path==='far'?.16:.10),bodyZ],contacts:out,phase,transfer,releaseHands:completed&&mantle>.27,standing:completed&&mantle>.985,landed:completed&&mantle>=1,mantle,activeHand:active?.side,nextGrip:active?contactPoint(active.side+'Hand',to[active.side+'Hand']):null};
 }};
}
