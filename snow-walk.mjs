import {geometryBytes,geometryURL} from './packed-field-geometry.mjs';
// Presentation adapter for lijinchen's PR #7 (02a4e269). No second body model:
// the caller owns progress, active time, weather, equipment, pause and outcomes.
const root=new URL('./assets/snow-trek-pr7/',import.meta.url);
const url=path=>new URL(path,root).href;
export function walkRouteSample(route,progress){
 const q=Math.max(0,Math.min(1,Number(progress)||0)),distance=q*route.lengthM;
 let i=1;while(i<route.distances.length-1&&route.distances[i]<distance)i++;
 const a=route.points[i-1],b=route.points[i],span=route.distances[i]-route.distances[i-1];
 const t=span>0?(distance-route.distances[i-1])/span:0;
 return {position:a.map((v,k)=>v+(b[k]-v)*t),facing:Math.atan2(b[0]-a[0],b[2]-a[2])};
}
export function buildSnowGeometry(T,meta,buffer,step=2){
  const raw=new Float32Array(buffer),xs=[],ys=[];
  for(let x=0;x<meta.width;x+=step)xs.push(x);if(xs.at(-1)!==meta.width-1)xs.push(meta.width-1);
  for(let y=0;y<meta.height;y+=step)ys.push(y);if(ys.at(-1)!==meta.height-1)ys.push(meta.height-1);
  const positions=[],uv=[],valid=[],depths=[],indices=[],rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(...meta.groundNormal),new T.Vector3(0,1,0)),origin=new T.Vector3(...meta.origin),v=new T.Vector3();
  for(const y of ys)for(const x of xs){const k=(y*meta.width+x)*3;valid.push(raw[k+2]>0&&Number.isFinite(raw[k+2]));depths.push(raw[k+2]);v.set(raw[k],-raw[k+1],-raw[k+2]).sub(origin).applyQuaternion(rotation);positions.push(v.x,v.y,v.z);uv.push((x+.5)/meta.width,1-(y+.5)/meta.height);}
  const tri=(a,b,c)=>{if(valid[a]&&valid[b]&&valid[c]&&Math.max(depths[a],depths[b],depths[c])<=Math.min(depths[a],depths[b],depths[c])*1.7)indices.push(a,c,b);};
  for(let y=0;y<ys.length-1;y++)for(let x=0;x<xs.length-1;x++){const a=y*xs.length+x,b=a+1,c=a+xs.length;tri(a,b,c);tri(b,c+1,c);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return {geometry:g,rotation,origin,triangles:indices.length/3};
}
export async function mountSnowWalk(container,{onState,interactive=false}={}){
 const [T,{loadClimber},{configureWalkLighting},{createWindSnow},{createTrailFlag},bvh]=await Promise.all([
  import('./assets/snow-trek-pr7/vendor/three.module.js'),
  import('./assets/snow-trek-pr7/photo-patch/game-locomotion.js'),
  import('./assets/snow-trek-pr7/photo-patch/walk-lighting.js'),
  import('./assets/snow-trek-pr7/photo-patch/wind-snow.js'),
  import('./assets/snow-trek-pr7/photo-patch/trail-flag.js'),
  import('./assets/snow-trek-pr7/vendor/mesh-bvh.js'),
 ]);
 T.BufferGeometry.prototype.computeBoundsTree=bvh.computeBoundsTree;
 T.BufferGeometry.prototype.disposeBoundsTree=bvh.disposeBoundsTree;
 T.Mesh.prototype.raycast=bvh.acceleratedRaycast;
 const low=(navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||8)<=4;
 const renderer=new T.WebGLRenderer({antialias:!low,alpha:false,powerPreference:'default'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1.25:1.5));renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 const canvas=renderer.domElement;canvas.setAttribute('aria-label','昆布雪地三维行走，复用 PR #7');container.append(canvas);
 const scene=new T.Scene();scene.background=new T.Color('#083454');
 const camera=new T.PerspectiveCamera(48,1,.04,3000),ray=new T.Raycaster();ray.firstHitOnly=true;
 let destroyed=false,paused=false,ready=false,mesh,climber,lighting,snow,route,lastClock=null,lastProgress=null,texture,renderWidth=0,renderHeight=0;
 let input={progress:0,activeSeconds:0,wind:4,daylight:1,packKg:8,paused:false};
 const player={position:new T.Vector3(),facing:Math.PI,speed:0,grounded:true,resetSerial:0,collapsed:false};
 const flags=[],geometries=new Set(),materials=new Set(),textures=new Set();
 const stats={state:'loading',sourceCommit:'02a4e269f6af53daa3d474a59ac55c68a621d317',frames:0,progress:0,triangles:0,quality:low?'balanced':'detailed'};
 const emit=(state,message)=>{stats.state=state;canvas.dataset.state=state;onState?.({state,message,stats:{...stats}});};
 canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();paused=true;emit('error','三维画面已中断，请重新载入');});
 function floor(x,z){if(!mesh)return null;ray.set(new T.Vector3(x,40,z),new T.Vector3(0,-1,0));const h=ray.intersectObject(mesh,false)[0];return h&&h.face.normal.y>.55?h.point.y:null;}
 function disposeResources(){scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);o.shadow?.map?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)textures.add(u.value);}});if(scene.environment)textures.add(scene.environment);if(texture)textures.add(texture);for(const g of geometries){g.disposeBoundsTree?.();g.dispose();}for(const m of materials)m.dispose();for(const t of textures)t.dispose();renderer.dispose();canvas.remove();}
 const controller={stats,ground:floor,get route(){return route;},update(next={}){input={...input,...next};render();},pause(){paused=true;lastClock=null;},resume(){paused=false;lastClock=null;render();},destroy(){if(destroyed)return;destroyed=true;resize.disconnect();disposeResources();}};
 function render(resizeOnly=false){
  if(destroyed||!ready||document.hidden||(!resizeOnly&&(paused||input.paused)))return;
  const rect=container.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height);
  // CSS fills the viewport even when WebGL still has its default 300x150
  // drawing buffer. Track renderer dimensions, never use clientWidth here.
  if(renderWidth!==Math.round(w)||renderHeight!==Math.round(h)){renderWidth=Math.round(w);renderHeight=Math.round(h);renderer.setSize(renderWidth,renderHeight,false);camera.aspect=w/h;camera.fov=camera.aspect<.8?48:42;camera.updateProjectionMatrix();}
  const now=Math.max(0,Number(input.activeSeconds)||0),q=Math.max(0,Math.min(1,input.progress));
  const dt=resizeOnly||lastClock===null?0:Math.max(0,Math.min(.1,now-lastClock));
  const target=walkRouteSample(route,q),distance=lastProgress===null?0:Math.abs(q-lastProgress)*route.lengthM;
  player.position.fromArray(input.position||target.position);player.position.y=floor(player.position.x,player.position.z)??player.position.y;player.facing=input.facing??target.facing;
  player.speed=input.position?(input.speed??0):dt>0?Math.min(1.4,distance/dt):0;player.windMs=Math.abs(input.wind);player.packKg=input.packKg;player.grade=input.grade??0;player.resetSerial=input.resetSerial??0;
  climber.update(player,dt);snow.update(dt,player,player.windMs,now,true,camera);for(const f of flags)f.update(dt,player.windMs);lighting.follow(player.position);
  // Single-photo geometry only supports a limited observation arc. The caller
  // cannot expose the unobserved back of the reconstruction by orbiting 360°.
  const offset=new T.Vector3(-2.7,2.7+(input.lookPitch??0)*2,8.9).applyAxisAngle(new T.Vector3(0,1,0),Math.max(-.24,Math.min(.24,input.lookYaw??0)));
  const wanted=player.position.clone().add(offset);
  if(lastClock===null)camera.position.copy(wanted);else camera.position.lerp(wanted,1-Math.exp(-dt*5));
  const height=floor(camera.position.x,camera.position.z);if(height!==null)camera.position.y=Math.max(camera.position.y,height+1.4);
  camera.lookAt(player.position.clone().add(new T.Vector3(0,.96,-.05)));camera.updateMatrixWorld();
  renderer.render(scene,camera);const light=Math.max(0,Math.min(1,input.daylight));canvas.style.filter=`brightness(${interactive?.66+.34*light:.40+.60*light})`;
  if(interactive){const nextDistance=[16,33,route.lengthM].find(d=>d>q*route.lengthM+1)??route.lengthM,p=walkRouteSample(route,nextDistance/route.lengthM).position;p[0]+=.7;p[1]=(floor(p[0],p[2])??p[1])+1.9;const projected=new T.Vector3(...p).project(camera);stats.guide={x:projected.x,y:projected.y,visible:projected.z<1,distance:Math.hypot(p[0]-player.position.x,p[2]-player.position.z),last:nextDistance===route.lengthM};}
  Object.assign(stats,{frames:stats.frames+1,progress:q,speed:player.speed,activeSeconds:now,position:player.position.toArray(),drawCalls:renderer.info.render.calls,...(interactive?{contact:climber.stats()}:{} )});
  canvas.dataset.presentation=JSON.stringify(stats);lastClock=now;lastProgress=q;
 }
 // A paused camera still needs one zero-time redraw when the viewport changes;
 // stretching the old drawing buffer distorts the character and terrain.
 const resize=new ResizeObserver(()=>{if(ready){renderWidth=renderHeight=0;render(true);}});resize.observe(container);
 controller.ready=(async()=>{try{
  const [meta,data]=await Promise.all(['photo-patch/scene.json','photo-patch/trail-route.json'].map(path=>fetch(url(path)).then(r=>{if(!r.ok)throw Error('雪地资料未载入');return r.json();})));route=data;
  const pointsURL=geometryURL(meta.points,root);
  const points=fetch(pointsURL).then(async response=>{
   if(!response.ok)throw Error('雪地网格未载入');
   return geometryBytes(pointsURL,await response.arrayBuffer());
  });
  const [buffer,loadedTexture]=await Promise.all([points,new T.TextureLoader().loadAsync(url(meta.texture))]);texture=loadedTexture;
  if(destroyed){texture.dispose();return false;}
  // Same inferred geometry and UVs, lower grid density for mobile rendering.
  const {geometry:g,rotation,origin,triangles}=buildSnowGeometry(T,meta,buffer,low?3:2);g.computeBoundsTree();stats.triangles=triangles;
  // Cap the GPU texture; preserve the source image and provenance on disk.
  if(texture.image.width>2048){const image=document.createElement('canvas');image.width=2048;image.height=Math.round(texture.image.height*2048/texture.image.width);image.getContext('2d').drawImage(texture.image,0,0,image.width,image.height);texture.image=image;texture.needsUpdate=true;}
  lighting=configureWalkLighting(renderer,scene,texture,meta);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  mesh=new T.Mesh(g,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false}));scene.add(mesh);
  const receiver=new T.Mesh(g,lighting.shadowMaterial());receiver.receiveShadow=true;receiver.renderOrder=2;scene.add(receiver);
  const backdrop=new T.PlaneGeometry(1000/meta.intrinsics[0][0],1000/meta.intrinsics[1][1]);backdrop.translate(0,0,-1000);backdrop.translate(-origin.x,-origin.y,-origin.z);backdrop.applyQuaternion(rotation);scene.add(new T.Mesh(backdrop,new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false})));
  climber=await loadClimber(scene,floor,{snowAt:()=>false,posture:'loaded-walk'});
  if(destroyed){disposeResources();return false;}
  // Footprints are suppressed until snow surface classification is validated.
  snow=createWindSnow(scene,floor);
  for(const [i,d] of [0,16,33,route.lengthM].entries()){const sample=walkRouteSample(route,d/route.lengthM).position;sample[0]+=.7;sample[1]=floor(sample[0],sample[2])??sample[1];flags.push(createTrailFlag(scene,new T.Vector3(...sample),i));}
  if(interactive){
   // A sparse ground-level guide, in the same 3D space as feet and flags.
   // It never writes depth through the mountain or pretends to be terrain.
   const dotG=new T.CircleGeometry(.055,10),dotM=new T.MeshBasicMaterial({color:0xf1d7a0,transparent:true,opacity:.86,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
   for(let d=1;d<route.lengthM;d+=1.4){const p=walkRouteSample(route,d/route.lengthM).position,h=floor(p[0],p[2]);if(h===null)continue;const dot=new T.Mesh(dotG,dotM);dot.rotation.x=-Math.PI/2;dot.position.set(p[0],h+.025,p[2]);scene.add(dot);}
  }
  ready=true;emit('ready','雪地三维场景已就绪');render();return true;
 }catch(error){if(!destroyed)emit('error',error.message);return false;}})();
 return controller;
}
