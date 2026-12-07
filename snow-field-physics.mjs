// Original GlacierWalker with a local vendor import and an optional check for field objects.
// Source: MockLife codex/map-3d-everest-khumbu, directory commit 1ac182417ac505664e67ae0bd834dc57066f0cae.
import RAPIER from './assets/khumbu3d/vendor/rapier.es.js';
let initialized;
export async function loadPhysics(){if(!initialized)initialized=RAPIER.init().catch(error=>{initialized=null;throw error;});await initialized;return RAPIER;}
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
 step(dx,dz,dt,allowStep){
  const h=1/60,vx=dx/Math.max(dt,.0001),vz=dz/Math.max(dt,.0001);this.accumulator+=dt;let simulatedSeconds=0;
  while(this.accumulator>=h){this.accumulator-=h;simulatedSeconds+=h;
   this.vy=Math.max(-15,this.vy-9.81*h);this.world.timestep=h;
   this.controller.computeColliderMovement(this.collider,{x:vx*h,y:this.vy*h,z:vz*h});
   let d=this.controller.computedMovement();const p=this.body.translation();
   if(allowStep&&(Math.abs(d.x)+Math.abs(d.z)>1e-7)&&!allowStep(p.x,p.z,p.x+d.x,p.z+d.z)){
    // An object or an unpassed rope interrupted this actual cast. Re-solve only
    // gravity at the current feet so an autostep cannot lift the body through it.
    this.controller.computeColliderMovement(this.collider,{x:0,y:this.vy*h,z:0});
    d={x:0,y:this.controller.computedMovement().y,z:0};
   }
   this.body.setNextKinematicTranslation({x:p.x+d.x,y:p.y+d.y,z:p.z+d.z});this.world.step();
   this.grounded=this.controller.computedGrounded();this.contacts=this.controller.numComputedCollisions();if(this.grounded)this.vy=0;
  }
  const p=this.body.translation();return {x:p.x,y:p.y-this.footOffset,z:p.z,grounded:this.grounded,verticalVelocity:this.vy,contacts:this.contacts,simulated:simulatedSeconds>0,simulatedSeconds};
 }
 free(){this.world.free();}
}

// Thin host adapter. The motor above remains the original Rapier implementation.
// All inputs use original Khumbu XYZ metres; no world/height/scale conversion.
export const FIELD_PHYSICS=Object.freeze({engine:'Rapier',version:'0.17.3',radius:.22,halfHeight:.61,
  footOffset:.83,fixedStep:1/60,maxFrameSeconds:.1,bounds:Object.freeze([-25,25])});

function position3(value,label='position'){
 if(!value||value.length!==3||![...value].every(Number.isFinite))throw new TypeError(`${label} requires 3 finite coordinates`);
 return Array.from(value);
}
function meshArrays(vertices,indices,label){
 const v=vertices instanceof Float32Array?vertices:new Float32Array(vertices??[]);
 const i=indices instanceof Uint32Array?indices:new Uint32Array(indices??[]);
 if(!v.length||v.length%3||!i.length||i.length%3)throw new TypeError(`${label} requires XYZ vertices and triangle indices`);
 for(const n of v)if(!Number.isFinite(n))throw new TypeError(`${label} contains non-finite positions`);
 for(const n of i)if(n>=v.length/3)throw new RangeError(`${label} triangle index is out of range`);
 return {vertices:v,indices:i};
}

/**
 * Create the original terrain + R7 ice motor, without navmask collision gates.
 * move() accepts desired horizontal displacement, never a target/teleport pose.
 * Its returned position is the authoritative foot position; do not replace its
 * Y with a heightfield ray, otherwise steps/ice-top contacts are discarded.
 * resetSerial changes reset to `from` and return without moving on that call.
 * pause()/resume() and dt<=0 flush fractional time without stepping the world.
 */
export async function createFieldWalker({terrainVertices,terrainIndices,iceVertices,iceIndices,spawn}={}){
 const terrain=meshArrays(terrainVertices,terrainIndices,'terrain');
 const ice=iceVertices||iceIndices?meshArrays(iceVertices,iceIndices,'ice'):null;
 const initialSpawn=position3(spawn,'spawn');
 await loadPhysics();
 const motor=new GlacierWalker(terrain.vertices,terrain.indices,initialSpawn,ice);
 let disposed=false,paused=false,serial,resetCount=0,stepCount=0;
 function read(extra={}){
  const p=motor.body.translation();
  return {position:[p.x,p.y-motor.footOffset,p.z],grounded:motor.grounded,contacts:motor.contacts,
   verticalVelocity:motor.vy,blocked:false,simulated:false,...extra};
 }
 let last=read();
 function frozen(extra={}){return {...last,position:last.position.slice(),blocked:false,simulated:false,...extra};}
 function reset(position=initialSpawn,nextSerial=serial){
  if(disposed)return frozen({disposed:true});
  motor.reset(position3(position),.08);serial=nextSerial;resetCount++;
  last=read({reset:true});return frozen({reset:true});
 }
 return {
  get position(){return last.position.slice();},
  get diagnostics(){return {engine:FIELD_PHYSICS.engine,version:FIELD_PHYSICS.version,paused,disposed,
   resetSerial:serial,resetCount,stepCount,accumulator:disposed?0:motor.accumulator};},
  move(from,dx,dz,dt,resetSerial=serial){
   if(disposed)return frozen({disposed:true});
   if(serial===undefined)serial=resetSerial;
   else if(resetSerial!==serial)return reset(from,resetSerial);
   const seconds=Number(dt);
   // A background gap is discarded, not accumulated or compressed into a burst.
   if(paused||!Number.isFinite(seconds)||seconds<=0||seconds>FIELD_PHYSICS.maxFrameSeconds){
    motor.accumulator=0;return frozen({droppedTime:!paused&&seconds>FIELD_PHYSICS.maxFrameSeconds});
   }
   if(!Number.isFinite(dx)||!Number.isFinite(dz))throw new TypeError('movement displacement must be finite');
   const before=last.position,raw=motor.step(dx,dz,seconds),position=[raw.x,raw.y,raw.z];
   const requested=Math.hypot(dx,dz),actualX=position[0]-before[0],actualZ=position[2]-before[2];
   // Reporting only: Rapier's computed movement is never overridden or retried.
   const along=requested>1e-8?(actualX*dx+actualZ*dz)/requested:0;
   last={position,grounded:raw.grounded,contacts:raw.contacts,verticalVelocity:raw.verticalVelocity,
    blocked:raw.simulated&&requested>1e-8&&along<requested*.65,simulated:raw.simulated};
   if(raw.simulated)stepCount++;return {...last,position:position.slice()};
  },
  reset,
  pause(){if(!disposed){paused=true;motor.accumulator=0;}return frozen();},
  resume(){if(!disposed){paused=false;motor.accumulator=0;}return frozen();},
  dispose(){if(disposed)return;disposed=true;motor.free();},
 };
}
