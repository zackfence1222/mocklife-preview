// Local integration verification, not part of the upstream Rapier package.
// Run: node dist/assets/khumbu3d/vendor/rapier-verify-adapter.mjs
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createFieldWalker,GlacierWalker,FIELD_PHYSICS} from '../../../snow-field-physics.mjs';
const site=new URL('../../../../',import.meta.url),asset=new URL('../',import.meta.url);
const originalUrl=new URL('../../work/repo_updates_20261103_full3d/dist/physics.js',site);
const original=await readFile(originalUrl,'utf8'),adapter=await readFile(new URL('dist/snow-field-physics.mjs',site),'utf8');
assert.equal(adapter.split('export class GlacierWalker')[1].split('// Thin host adapter.')[0].trim(),original.split('export class GlacierWalker')[1].trim());
import {geometryURL,geometryBytes} from '../../../packed-field-geometry.mjs';
const data=async p=>{const url=geometryURL(p,asset),b=await readFile(url);return geometryBytes(url,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const arrays=await Promise.all(['terrain.positions.bin','terrain.indices.bin','physical-r7/physical-ice.collider.positions.bin','physical-r7/physical-ice.collider.indices.bin'].map(data));
const [tv,ti,iv,ii]=arrays.map((a,k)=>k%2?new Uint32Array(a):new Float32Array(a));
const meta=JSON.parse(await readFile(new URL('scene.json',asset),'utf8'));
const options={terrainVertices:tv,terrainIndices:ti,iceVertices:iv,iceIndices:ii,spawn:meta.spawn};
const full=await createFieldWalker(options),bare=await createFieldWalker({...options,iceVertices:null,iceIndices:null});
let sequence=0;
const settle=(w)=>{const serial=++sequence;w.resume();w.reset(meta.spawn,serial);let result;for(let i=0;i<120;i++)result=w.move(w.position,0,0,1/60,serial);return {serial,result};};
const drive=(w,serial,x,z,steps)=>{let blocked=0,last;const start=w.position;for(let i=0;i<steps;i++){last=w.move(w.position,x/60,z/60,1/60,serial);if(last.blocked)blocked++;}return {start,end:w.position,blockedFrames:blocked,grounded:last.grounded,contacts:last.contacts};};
const report={date:'2026-11-04',scope:'Offline Node/WASM on the actual archived terrain and R7 ice meshes. No UI, rendering, camera or mobile performance validation.',engine:FIELD_PHYSICS.engine,version:FIELD_PHYSICS.version,originalMotorClassVerbatim:true,vertices:{terrain:tv.length/3,ice:iv.length/3},triangles:{terrain:ti.length/3,ice:ii.length/3},tests:{}};
const spawned=settle(full);assert(spawned.result.grounded);assert(Math.abs(full.position[1]-meta.spawn[1])<.05);
report.tests.spawn={passed:true,sourceSpawn:meta.spawn,settled:full.position,grounded:spawned.result.grounded};
const serial=spawned.serial,beforePause=full.position;
full.move(full.position,1/120,0,1/120,serial);assert(full.diagnostics.accumulator>0);full.pause();assert.equal(full.diagnostics.accumulator,0);
for(let i=0;i<60;i++)assert.deepEqual(full.move(full.position,1,1,1/60,serial).position,beforePause);
full.resume();assert.deepEqual(full.move(full.position,4,4,0,serial).position,beforePause);
assert.deepEqual(full.move(full.position,100,100,60,serial).position,beforePause);assert.equal(full.diagnostics.accumulator,0);
report.tests.pauseAndBackgroundGap={passed:true,frozenPosition:beforePause,pausedCalls:60,discardedGapSeconds:60,accumulatorAfterResume:full.diagnostics.accumulator};
// Direct original motor parity: host only reports the result, never corrects it.
const direct=new GlacierWalker(tv,ti,meta.spawn,{vertices:iv,indices:ii});
const parity=await createFieldWalker(options);let maxDifference=0;
for(let i=0;i<480;i++){const dx=i<120?0:i<300?1/60:0,dz=i<120?0:i<300?0:1/60;
 const a=parity.move(parity.position,dx,dz,1/60,0),b=direct.step(dx,dz,1/60);
 maxDifference=Math.max(maxDifference,Math.hypot(a.position[0]-b.x,a.position[1]-b.y,a.position[2]-b.z));
 assert.equal(a.grounded,b.grounded);assert.equal(a.contacts,b.contacts);
}assert(maxDifference<1e-7);parity.dispose();direct.free();
report.tests.originalMotorParity={passed:true,frames:480,maximumPositionDifferenceMetres:maxDifference};
const fullStart=settle(full),wall=drive(full,fullStart.serial,-1,0,900);
const bareStart=settle(bare),withoutIce=drive(bare,bareStart.serial,-1,0,900);
assert(wall.blockedFrames>500);assert(withoutIce.end[0]<wall.end[0]-8);
report.tests.iceWall={passed:true,withIce:wall,withoutIce,endpointDifferenceMetres:Math.hypot(wall.end[0]-withoutIce.end[0],wall.end[2]-withoutIce.end[2])};
// Steering around the same obstacle through existing open terrain, without a
// centerline, navmask rejection or collision replacement.
const turnStart=settle(full),north=drive(full,turnStart.serial,0,1,360),west=drive(full,turnStart.serial,-1,0,420);
assert(north.end[2]>meta.spawn[2]+4);assert(west.end[0]<wall.end[0]-4);assert(west.blockedFrames<20);
report.tests.turnAndBypass={passed:true,north,west};
const boundStart=settle(full),boundary=drive(full,boundStart.serial,0,1,900);
assert(boundary.end[2]<24.79&&boundary.end[2]>24.7);
report.tests.originalCuboidBoundary={passed:true,innerFaceMetres:25,capsuleRadius:.22,result:boundary};
const first=settle(full),replayA=drive(full,first.serial,0,1,180);const resetSerial=++sequence;
const resetResult=full.move(meta.spawn,1,1,1/60,resetSerial);assert(resetResult.reset);assert(!resetResult.simulated);assert.equal(full.diagnostics.accumulator,0);
for(let i=0;i<120;i++)full.move(full.position,0,0,1/60,resetSerial);
const replayB=drive(full,resetSerial,0,1,180),replayDifference=Math.hypot(...replayA.end.map((v,i)=>v-replayB.end[i]));
assert(replayDifference<.002);report.tests.retry={passed:true,resetSerial,replayDifferenceMetres:replayDifference,noMovementOnResetCall:resetResult.simulated===false};
full.dispose();full.dispose();assert(full.move(full.position,1,0,1/60,resetSerial).disposed);bare.dispose();report.tests.dispose={passed:true,idempotent:true};
for(const name of ['snow-field-physics.mjs','assets/khumbu3d/vendor/rapier.es.js']){const path='dist/'+name,b=await readFile(new URL(path,site));(report.files??=[]).push({path,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')});}
await writeFile(new URL('./rapier-adapter-validation.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
