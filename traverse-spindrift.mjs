// Loose snow at the South Col and the southeast ridge. Each source stays on a
// surveyed snow shoulder when the walker turns, stops or walks past it.
export function makeTraverseSpindrift(T, parent, route, ground, surface) {
  const col = route.stations.find(s=>s.id==='south-col');
  const ridge = route.gates.find(g=>g.kind==='ridge');
  const stations = [];
  if(ridge) stations.push(ridge.startM-9,ridge.startM+13,ridge.startM+42,ridge.endM-3);
  const sources = [];
  if(col){
    // The camp itself is bare scree. Find the adjoining real snow fields on
    // the south and north rims that can shed powder across the saddle.
    for(const bearing of [.05,-2.96,-2.38]){
      for(let d=12;d<=88;d+=3){
        const x=col.x+Math.sin(bearing)*d,z=col.z+Math.cos(bearing)*d,y=ground(x,z);
        if(!Number.isFinite(y)||surface.materialAt(x,z,y,0).id!=='snow')continue;
        sources.push({x,z,y,index:sources.length});break;
      }
    }
  }
  for (const station of stations) {
    const p = route.at(station);
    // The loose source sits on snow. The short lee plume can cross exposed rock.
    let best = null;
    for(const off of [-3.4,3.6,-5.4,5.8]) {
      const x=p.x+Math.cos(p.yaw)*off, z=p.z-Math.sin(p.yaw)*off, y=ground(x,z);
      const cover=surface.materialAt(x,z,y,0).id;
      if(!Number.isFinite(y)||cover!=='snow')continue;
      const prominence=y-(ground(x-1.5,z)+ground(x+1.5,z)+ground(x,z-1.5)+ground(x,z+1.5))*.25;
      if(!best||prominence>best.prominence)best={x,z,y,prominence};
    }
    if(best)sources.push({...best,index:sources.length});
  }
  const perSource=26,total=sources.length*perSource,coords=new Float32Array(total*12);
  const uv=[],index=[],normals=[];
  for(let i=0;i<total;i++){
    const k=i*4;uv.push(0,0,1,0,1,1,0,1);index.push(k,k+1,k+2,k,k+2,k+3);
    for(let j=0;j<4;j++)normals.push(0,1,0);
  }
  const geometry=new T.BufferGeometry(),points=new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',points);
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);
  const material=new T.MeshLambertMaterial({color:0xe1e8e8,transparent:true,depthWrite:false,side:T.DoubleSide});
  material.forceSinglePass=true;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 powderUV;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\n powderUV=uv;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 powderUV;')
      .replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
        vec2 q=powderUV*2.-1.;
        q.y+=.22*sin(powderUV.x*7.)+.18*q.x*q.x;
        float feather=max(0.,1.-q.x*q.x-q.y*q.y);
        diffuseColor.a*=feather*feather*(.8+.2*cos(powderUV.x*11.-q.y*3.));`);
  };
  const snow=new T.Mesh(geometry,material);
  snow.name='南坳与脊绳旁的贴地吹雪';snow.frustumCulled=false;snow.visible=false;parent.add(snow);
  let lastSeconds=NaN,shift=0,previous=null,emitting=0;
  function update(pos,seconds,flow,camera) {
    if (!flow || !camera || Math.hypot(pos[0]-camera.position.x,pos[1]-camera.position.y,pos[2]-camera.position.z)>100){
      snow.visible=false;lastSeconds=NaN;emitting=0;return;
    }
    const speed=Math.abs(flow.signedMps);
    const dt=seconds-lastSeconds;
    if(Number.isFinite(dt)&&dt>=0&&dt<.07)return;
    if(dt>0&&dt<2&&previous)shift+=(flow.signedMps+previous.signedMps)*.5*dt*.42;
    else shift=0;
    previous=flow;lastSeconds=seconds;
    if(speed<3){snow.visible=false;emitting=0;return;}
    const nx=flow.x/flow.signedMps,nz=flow.z/flow.signedMps,sign=Math.sign(flow.signedMps);
    let k=0;emitting=0;
    for(const source of sources){
      if(Math.hypot(source.x-pos[0],source.z-pos[2])>100)continue;
      emitting++;
      for(let i=0;i<perSource;i++){
        const seed=i*2.39996+source.index*.81;
        const drift=((i*1.671+shift)%10+10)%10-5;
        const across=2.35*Math.sin(seed)+.14*Math.sin(seed+drift);
        const x=source.x+nx*drift+nz*across,z=source.z+nz*drift-nx*across;
        const tail=sign*(.42+.085*Math.min(20,speed))*(.8+.22*Math.cos(seed));
        const tx=x-nx*tail,tz=z-nz*tail;
        const lift=.035+.13*(.5+.5*Math.sin(seed+drift*.9))**2;
        const y=ground(x,z)+lift,ty=ground(tx,tz)+lift*.8;
        const height=.11+Math.min(20,speed)*(.012+.006*Math.cos(seed));
        points.setXYZ(k++,x,y,z);points.setXYZ(k++,tx,ty,tz);
        points.setXYZ(k++,tx,ty+height*.66,tz);points.setXYZ(k++,x,y+height,z);
      }
    }
    geometry.setDrawRange(0,k/4*6);points.needsUpdate=k>0;snow.visible=k>0;
    material.opacity=.08+.32*Math.min(1,(speed-3)/11);
  }
  return {update,stats:()=>({sourceCount:sources.length,emitting,wind:previous,visible:snow.visible})};
}
