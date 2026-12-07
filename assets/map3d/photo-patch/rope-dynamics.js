import * as T from '../vendor/three.module.js';
const RAD=.010,DT=1/90;
const dist=(p,a,b)=>Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2]);
// Position-based string dynamics: gravity, fixed end anchors, inextensible links,
// a sliding hand constraint, and collision with the two snow banks.
export function createRopeDynamics(parent,material,anchors,initialHands,options={}){
 const N=options.lowPower?32:48,ITERATIONS=options.lowPower?18:28;
 const ropes={},tubeSides=8;let accumulator=0,report={};
 for(const side of ['Left','Right']){
  const a=new T.Vector3(...anchors[side].near),b=new T.Vector3(...anchors[side].far),positions=new Float64Array((N+1)*3),previous=new Float64Array(positions.length),restLength=Math.max(6.05,a.distanceTo(b)+.9),link=restLength/N;
  const vertices=new Float32Array((N+1)*(tubeSides+1)*3),normals=new Float32Array(vertices.length),uv=[],indices=[];
  for(let i=0;i<=N;i++)for(let j=0;j<=tubeSides;j++){uv.push(i/N,j/tubeSides);if(i<N&&j<tubeSides){const k=i*(tubeSides+1)+j;indices.push(k,k+tubeSides+1,k+1,k+1,k+tubeSides+1,k+tubeSides+2);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(vertices,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);const mesh=new T.Mesh(g,material);mesh.name='Gravity-constrained guide rope '+side;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;parent.add(mesh);
  ropes[side]={a,b,positions,previous,restLength,link,g,vertices,normals,hand:new T.Vector3(...initialHands[side]),pin:0};
 }
 function pinIndex(r,hand){const d0=r.a.distanceTo(hand),d1=r.b.distanceTo(hand);return T.MathUtils.clamp(d0/(d0+d1)*N,1,N-1.001);}
 function seed(r,hand){
  const pin=pinIndex(r,hand);r.pin=pin;
  for(let i=0;i<=N;i++){const before=i<=pin,t=before?i/pin:(i-pin)/(N-pin),a=before?r.a:hand,b=before?hand:r.b,p=a.clone().lerp(b,t);p.y-=.28*Math.sin(Math.PI*t);p.toArray(r.positions,i*3);}r.previous.set(r.positions);r.hand.copy(hand);
 }
 function endpoints(r){r.a.toArray(r.positions,0);r.b.toArray(r.positions,N*3);}
 function handPin(r){const i=Math.floor(r.pin),t=r.pin-i,A=i*3,B=A+3,wa=i===0?0:1,wb=i+1===N?0:1,den=wa*(1-t)**2+wb*t*t;if(den<1e-9)return;for(let k=0;k<3;k++){const error=r.positions[A+k]*(1-t)+r.positions[B+k]*t-r.hand.getComponent(k);r.positions[A+k]-=error*wa*(1-t)/den;r.positions[B+k]-=error*wb*t/den;}}
 function links(r,reverse){const p=r.positions;for(let k=0;k<N;k++){const i=reverse?N-1-k:k,A=i*3,B=A+3,wa=i===0?0:1,wb=i+1===N?0:1,dx=p[B]-p[A],dy=p[B+1]-p[A+1],dz=p[B+2]-p[A+2],len=Math.hypot(dx,dy,dz);if(len<1e-9)continue;const q=(len-r.link)/len/(wa+wb);p[A]+=dx*q*wa;p[A+1]+=dy*q*wa;p[A+2]+=dz*q*wa;p[B]-=dx*q*wb;p[B+1]-=dy*q*wb;p[B+2]-=dz*q*wb;}}
 function step(r,ground){
  const p=r.positions,prev=r.previous;
  for(let i=1;i<N;i++){const k=i*3;for(let a=0;a<3;a++){const current=p[k+a];p[k+a]+=(p[k+a]-prev[k+a])*.989+(a===1?-9.81*DT*DT:0);prev[k+a]=current;}}
  for(let n=0;n<ITERATIONS;n++){
   endpoints(r);links(r,n%2===1);handPin(r);
   if(n%3===0&&ground)for(let i=1;i<N;i++){const k=i*3;if(Math.abs(p[k+2])<1.36)continue;const y=ground(p[k],p[k+2]);if(y!==null&&p[k+1]<y+RAD){p[k+1]=y+RAD;prev[k+1]=Math.min(prev[k+1],p[k+1]);}}
  }
  endpoints(r);handPin(r);
 }
 function draw(r){const p=r.positions,v=r.vertices,n=r.normals;for(let i=0;i<=N;i++){
  const k=i*3,A=Math.max(0,i-1)*3,B=Math.min(N,i+1)*3,tangent=new T.Vector3(p[B]-p[A],p[B+1]-p[A+1],p[B+2]-p[A+2]).normalize(),normal=new T.Vector3(1,0,0).addScaledVector(tangent,-tangent.x).normalize(),binormal=new T.Vector3().crossVectors(tangent,normal).normalize();
  for(let j=0;j<=tubeSides;j++){const angle=j/tubeSides*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle),d=normal.clone().multiplyScalar(c).addScaledVector(binormal,s),idx=(i*(tubeSides+1)+j)*3;v[idx]=p[k]+d.x*RAD;v[idx+1]=p[k+1]+d.y*RAD;v[idx+2]=p[k+2]+d.z*RAD;d.toArray(n,idx);}
 }r.g.attributes.position.needsUpdate=true;r.g.attributes.normal.needsUpdate=true;}
 function stats(r){const p=r.positions;let total=0,error=0;for(let i=0;i<N;i++){const d=dist(p,i*3,(i+1)*3);total+=d;error=Math.max(error,Math.abs(d-r.link)/r.link);}const i=Math.floor(r.pin),t=r.pin-i,h=new T.Vector3().fromArray(p,i*3).lerp(new T.Vector3().fromArray(p,(i+1)*3),t);return {restLength:r.restLength,totalLength:total,maxSegmentStrain:error,handPinError:h.distanceTo(r.hand),endpointError:Math.max(new T.Vector3().fromArray(p,0).distanceTo(r.a),new T.Vector3().fromArray(p,N*3).distanceTo(r.b))};}
 function reset(hands,ground){for(const side of ['Left','Right']){const r=ropes[side],hand=new T.Vector3(...hands[side]);seed(r,hand);for(let k=0;k<60;k++)step(r,ground);r.previous.set(r.positions);draw(r);}accumulator=0;}
 function update(dt,hands,ground){for(const side of ['Left','Right']){const r=ropes[side];r.hand.fromArray(hands[side]);r.pin=pinIndex(r,r.hand);}accumulator+=Math.min(dt,.04);let steps=0;while(accumulator>=DT&&steps++<4){for(const r of Object.values(ropes))step(r,ground);accumulator-=DT;}report={method:'Position-based string dynamics with sliding kinematic hand contact',gravity:-9.81,timestep:DT,iterations:ITERATIONS};for(const [side,r] of Object.entries(ropes)){draw(r);report[side]=stats(r);}}
 function nearest(side,point){const p=ropes[side].positions;let best=Infinity,bx=0,by=0,bz=0;for(let i=0;i<N;i++){const k=i*3,dx=p[k+3]-p[k],dy=p[k+4]-p[k+1],dz=p[k+5]-p[k+2],t=T.MathUtils.clamp(((point.x-p[k])*dx+(point.y-p[k+1])*dy+(point.z-p[k+2])*dz)/(dx*dx+dy*dy+dz*dz),0,1),x=p[k]+dx*t,y=p[k+1]+dy*t,z=p[k+2]+dz*t,d=(point.x-x)**2+(point.y-y)**2+(point.z-z)**2;if(d<best){best=d;bx=x;by=y;bz=z;}}return new T.Vector3(bx,by,bz);}
 reset(initialHands,null);return {reset,update,nearest,diagnostics:()=>report};
}