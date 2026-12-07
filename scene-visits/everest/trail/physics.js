import RAPIER from './vendor/rapier.es.js';
let initialized;
export async function loadPhysics(){if(!initialized)initialized=RAPIER.init();await initialized;return RAPIER;}
// Rapier's character controller handles capsule casts, contacts, slopes and
// steps. Gravity is integrated explicitly for the controlled kinematic body.
export class GlacierWalker{
 constructor(vertices,indices,spawn,iceMesh=null){
  this.world=new RAPIER.World({x:0,y:-9.81,z:0});
  this.world.createCollider(RAPIER.ColliderDesc.trimesh(vertices,indices,RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.85));
  if(iceMesh)this.world.createCollider(RAPIER.ColliderDesc.trimesh(iceMesh.vertices,iceMesh.indices,RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.85));
  for(const sign of [-1,1]){this.world.createCollider(RAPIER.ColliderDesc.cuboid(.10,100,25.2).setTranslation(sign*25.1,0,0));this.world.createCollider(RAPIER.ColliderDesc.cuboid(25.2,100,.10).setTranslation(0,0,sign*25.1));}
  this.radius=.22;this.halfHeight=.61;this.footOffset=this.radius+this.halfHeight;
  this.body=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn[0],spawn[1]+this.footOffset+.1,spawn[2]));
  this.collider=this.world.createCollider(RAPIER.ColliderDesc.capsule(this.halfHeight,this.radius).setMass(72),this.body);
  this.controller=this.world.createCharacterController(.012);this.controller.setMaxSlopeClimbAngle(48*Math.PI/180);this.controller.setMinSlopeSlideAngle(54*Math.PI/180);this.controller.enableAutostep(.32,.12,false);this.controller.enableSnapToGround(.22);this.controller.setCharacterMass(72);
  this.vy=0;this.grounded=false;this.contacts=0;this.accumulator=0;this.world.timestep=1/60;this.world.step();
 }
 reset(position,drop=.08){this.body.setTranslation({x:position[0],y:position[1]+this.footOffset+drop,z:position[2]},true);this.body.setNextKinematicTranslation(this.body.translation());this.vy=0;this.grounded=false;this.accumulator=0;this.world.step();}
 setIceGrip(bonus){
  const grip=Math.max(0,Math.min(20,Number(bonus)||0))/20;
  this.controller.setMaxSlopeClimbAngle((48+2.5*grip)*Math.PI/180);
  this.controller.setMinSlopeSlideAngle((54+2.5*grip)*Math.PI/180);
 }
 step(dx,dz,dt){
  const h=1/60,vx=dx/Math.max(dt,.0001),vz=dz/Math.max(dt,.0001);this.accumulator+=dt;let simulated=false;
  while(this.accumulator>=h){this.accumulator-=h;simulated=true;
   this.vy=Math.max(-15,this.vy-9.81*h);this.world.timestep=h;
   this.controller.computeColliderMovement(this.collider,{x:vx*h,y:this.vy*h,z:vz*h});
   const d=this.controller.computedMovement(),p=this.body.translation();
   this.body.setNextKinematicTranslation({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});this.world.step();
   this.grounded=this.controller.computedGrounded();this.contacts=this.controller.numComputedCollisions();if(this.grounded)this.vy=0;
  }
  const p=this.body.translation();return {x:p.x,y:p.y-this.footOffset,z:p.z,grounded:this.grounded,verticalVelocity:this.vy,contacts:this.contacts,simulated};
 }
 free(){this.world.free();}
}
