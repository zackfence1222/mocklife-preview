// Metres on the approach bank. The handline posts and the attachment query share these coordinates.
export const bridgePostSideM=.53, bridgePostBeforeDeckM=.8;
export const entryRingSideM=.32, handReachM=.78;

export function stageClipPoints(g,surface,gates){
 const points=new Map();
 for(const gate of gates){
  if(gate.kind==='bridge'){
   const bridge=surface.bridge;if(!bridge)continue;
   points.set(gate.id,[-1,1].map(side=>bridge.world(side*bridgePostSideM,-bridge.half-bridgePostBeforeDeckM)));
  }else if(gate.kind==='rope'&&!gate.aux){
   const a=g.at(gate.startM),b=g.at(gate.startM+2),dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
   if(length)points.set(gate.id,[{x:a.x+entryRingSideM*dz/length,z:a.z-entryRingSideM*dx/length}]);
  }
 }
 return (id,x,z)=>{
  const candidates=points.get(id);if(!candidates)return null;
  return candidates.reduce((a,b)=>Math.hypot(a.x-x,a.z-z)<=Math.hypot(b.x-x,b.z-z)?a:b);
 };
}
