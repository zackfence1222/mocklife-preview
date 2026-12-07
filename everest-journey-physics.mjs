// Same original GlacierWalker and motor parameters as the local field.
// Only its local-demo perimeter colliders are replaced by the DEM perimeter.
import {GlacierWalker,loadPhysics,FIELD_PHYSICS} from './snow-field-physics.mjs?build=khumbu-stride-31';
export async function createJourneyWalker({positions,indices,spawn,bounds,ice=null}){
 const RAPIER=await loadPhysics(),motor=new GlacierWalker(positions,indices,spawn,ice);
 const oldWalls=[];motor.world.forEachCollider(c=>{if(c.parent()===null&&c.shape.type===RAPIER.ShapeType.Cuboid)oldWalls.push(c);});
 if(oldWalls.length!==4){motor.free();throw Error('原运动器局部围墙结构改变，不能静默移除');}
 for(const wall of oldWalls)motor.world.removeCollider(wall,true);
 const midX=(bounds.minX+bounds.maxX)/2,midZ=(bounds.minZ+bounds.maxZ)/2,width=(bounds.maxX-bounds.minX)/2,depth=(bounds.maxZ-bounds.minZ)/2;
 for(const x of [bounds.minX-.1,bounds.maxX+.1])motor.world.createCollider(RAPIER.ColliderDesc.cuboid(.1,500,depth+.2).setTranslation(x,0,midZ));
 for(const z of [bounds.minZ-.1,bounds.maxZ+.1])motor.world.createCollider(RAPIER.ColliderDesc.cuboid(width+.2,500,.1).setTranslation(midX,0,z));
 let paused=false,disposed=false,last,steps=0,mode='walk';
 function read(extra={}){const p=motor.body.translation();return {position:[p.x,p.y-motor.footOffset,p.z],grounded:motor.grounded,contacts:motor.contacts,verticalVelocity:motor.vy,blocked:false,simulated:false,...extra};}
 function frozen(extra={}){return {...last,position:[...last.position],...extra};}
 function reset(p=spawn,{settle=true}={}){if(disposed)throw Error('珠峰运动器已销毁');if(!p||p.length!==3||!p.every(Number.isFinite))throw Error('恢复位置必须是有效游戏XYZ');motor.reset(p,settle?.08:0);if(settle)for(let i=0;i<30;i++)motor.step(0,0,1/60);last=read();return frozen();}
 reset(spawn);
 function move(dx,dy,dz,dt,nextMode){
  if(disposed)throw Error('珠峰运动器已销毁');if(![dx,dy,dz].every(Number.isFinite))throw Error('移动量必须有限');
  if(paused||!Number.isFinite(dt)||dt<=0||dt>.1){motor.accumulator=0;return frozen({simulated:false,droppedTime:dt>.1});}
  if(nextMode==='climb'&&Math.hypot(dx,dy,dz)/dt>2)throw Error('受控攀爬位移超过2游戏m/s，不能将挑战完成当作瞬移');
  if(mode!==nextMode){mode=nextMode;motor.accumulator=0;motor.vy=0;}
  const before=last.position;let raw;
  if(mode==='walk')raw=motor.step(dx,dz,dt);
  else{
   // Original fixed-step capsule contact solve, now with explicit 3D velocity.
   // The host must authorize rope/grip support. No heightfield projection,
   // gravity stand-in, second body or collision-free pose interpolation.
   const h=FIELD_PHYSICS.fixedStep,vx=dx/dt,vy=dy/dt,vz=dz/dt;motor.accumulator+=dt;let simulated=false;
   while(motor.accumulator>=h){motor.accumulator-=h;simulated=true;motor.world.timestep=h;motor.controller.computeColliderMovement(motor.collider,{x:vx*h,y:vy*h,z:vz*h});const d=motor.controller.computedMovement(),p=motor.body.translation();motor.body.setNextKinematicTranslation({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});motor.world.step();motor.grounded=motor.controller.computedGrounded();motor.contacts=motor.controller.numComputedCollisions();}
   motor.vy=0;raw={simulated};
  }
  const p=motor.body.translation(),actual=[p.x-before[0],p.z-before[2]],requested=Math.hypot(dx,dz),along=requested?(actual[0]*dx+actual[1]*dz)/requested:0;
  last=read({simulated:raw.simulated,blocked:raw.simulated&&requested>1e-8&&along<requested*.65,movementMode:mode});if(raw.simulated)steps++;return frozen();
 }
 return {
  get position(){return last.position.slice();},get diagnostics(){return {engine:'original-GlacierWalker',...FIELD_PHYSICS,bounds,steps,paused,disposed};},
  move:(dx,dz,dt)=>move(dx,0,dz,dt,'walk'),moveControlled:(dx,dy,dz,dt)=>move(dx,dy,dz,dt,'climb'),
  reset,pause(){paused=true;motor.accumulator=0;},resume(){paused=false;motor.accumulator=0;},dispose(){if(disposed)return;disposed=true;motor.free();},
 };
}
