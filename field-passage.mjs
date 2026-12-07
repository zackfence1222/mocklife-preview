// One timetable drives both the world-space carriages and the observer's two sightings.
// Distances are metres along the authored rail. The interval is a simulation setting.
const speed=9,carLength=16.4,cars=4,spacing=17.1;
export function railway(rail) {
  const stations=[0];
  for(let i=1;i<rail.length;i++)stations.push(stations[i-1]+Math.hypot(...rail[i].map((v,k)=>v-rail[i-1][k])));
  const length=stations.at(-1);
  function at(m) {
    if(m<0||m>length)return null;
    let i=1;
    while(i<stations.length-1&&m>stations[i])i++;
    const a=rail[i-1],b=rail[i],t=(m-stations[i-1])/(stations[i]-stations[i-1]);
    return {p:a.map((v,k)=>v+(b[k]-v)*t),yaw:Math.atan2(b[0]-a[0],b[2]-a[2])};
  }
  function nearestStation(p){
    let station=0,best=Infinity;
    for(let i=1;i<rail.length;i++){
      const a=rail[i-1],b=rail[i],dx=b[0]-a[0],dz=b[2]-a[2];
      const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz||1)));
      const d=Math.hypot(p[0]-a[0]-t*dx,p[2]-a[2]-t*dz);
      if(d<best){best=d;station=stations[i-1]+t*(stations[i]-stations[i-1]);}
    }
    return station;
  }
  const duration=(length+spacing*(cars-1)+carLength)/speed,period=duration+16;
  function sample(seconds,offset=0,viewStation=length*.5){
    const local=seconds+period*(.29+offset),cycle=Math.floor(local/period),age=local%period;
    const nose=age*speed-carLength*.5;
    const carPos=Array.from({length:cars},(_,i)=>at(nose-spacing*i));
    // Keep following the same front cab through the bridge opening, even as the
    // phase changes. Jumping from the nose to the tail would reverse the gaze.
    const head=carPos[0];
    return {cycle,age,duration,nose,carPos,phase:nose<=viewStation?'arrival':'departure',
      point:head&&[head.p[0],head.p[1]+2.9,head.p[2]]};
  }
  return {at,sample,length,nearestStation};
}

function carriage(T,index,ends){
  const group=new T.Group(),geom=new T.BoxGeometry(1,1,1),palette=new Map();
  const blocks=[];
  function box(x,y,z,w,h,d,color,roll=0,pitch=0){
    blocks.push({x,y,z,w,h,d,color,roll,pitch});
  }
  // Representative double-deck Paris commuter stock: an aluminium shell,
  // recessed glazing and burgundy sliding doors, with no operator marks.
  // All details remain in the same instanced draw and clip with their car.
  const cream=0xc4c7c2,metal=0xa0aba8,maroon=0x83485d,glass=0x35484f;
  box(0,2.34,0,2.82,3.22,carLength-.14,cream);
  box(0,4.105,0,2.38,.31,carLength-.22,0xafb6b2);
  box(0,4.29,-.12,1.70,.11,carLength-.53,metal);
  box(0,4.415,-2.63,.94,.19,2.65,0x929d9b);box(0,4.39,4.85,1.10,.17,1.45,0x939c97);
  box(0,.85,0,2.70,.32,carLength-.20,0x626e6e);
  box(0,.69,-.30,2.01,.45,7.04,0x424e4e);
  for(const side of [-1,1]){
    box(side*1.30,4.016,0,.26,.34,carLength-.20,0xb5bfbe,-side*.55);
    box(side*1.415,1.015,0,.022,.17,carLength-.26,0x637474);
    box(side*1.418,2.47,0,.022,.085,carLength-.23,0x914a61);
    for(const deck of [1.74,3.36])for(const z of [-6.05,-4.51,-2.97,-1.43,1.43,2.97,4.51,6.05]){
      const x=side*1.424,c=deck>3?0x43555a:0x394a50;
      box(x,deck,z,.035,.69,1.35,0x787f7c);box(side*1.447,deck,z,.018,.59,1.23,c);
      box(side*1.459,deck+.145,z,.012,.225,1.22,deck>3?0x64777a:0x536367);
      box(side*1.460,deck,z+.20,.015,.58,.027,0x3d4445);
      if(Math.round((z+7)*3+index)%4===0)box(side*1.461,deck-.185,z-.20,.013,.175,.27,0x303b3d);
    }
    for(const z of [-7.16,0,7.16]){
      const width=z===0?1.11:.87;
      box(side*1.427,2.45,z,.04,2.76,width,maroon);
      for(const q of [-1,1])box(side*1.455,2.77,z+q*width*.224,.015,.64,width*.32,glass);
      box(side*1.46,2.41,z,.019,2.60,.034,0x4e4148);
      box(side*1.458,1.07,z,.027,.048,width,0xaba392);
    }
  }
  for(const end of [-1,1]){
    box(0,.60,end*4.95,2.19,.64,2.62,0x333d3e);
    box(0,2.36,end*8.13,2.36,2.88,.19,0x8c9491);
    if(index!==0&&end===1 || index!==cars-1&&end===-1)box(0,2.28,end*8.28,1.53,2.52,.23,0x505a5b);
  }
  if(index===0||index===cars-1){
    const sign=index===0?1:-1;
    box(0,2.25,sign*8.22,2.62,2.48,.22,metal);
    box(0,3.31,sign*8.32,2.35,.97,.18,glass,0,sign*-.12);
    box(0,3.52,sign*8.42,2.19,.29,.035,0x596e75,0,sign*-.12);
    box(0,2.03,sign*8.34,2.50,.14,.04,maroon);
    for(const x of [-.92,.92])box(x,1.64,sign*8.35,.24,.17,.05,sign===1?0xffe6ae:0x9b4351);
  }
  // One draw call per carriage. Per-instance colours keep windows, steel and the shadowed chassis distinct.
  const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.76,metalness:.12});
  // Clip each car at the surveyed bridge limits. The railway on the two banks is
  // used for the timetable only; the rendered consist enters and leaves progressively.
  mat.onBeforeCompile=shader=>{
    for(const [i,end] of ends.entries()){
      shader.uniforms['limit'+i]={value:new T.Vector4(end.p[0],end.p[2],Math.sin(end.yaw),Math.cos(end.yaw))};
    }
    shader.vertexShader='varying vec2 railXZ;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 railPos=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        railPos=instanceMatrix*railPos;
      #endif
      railXZ=(modelMatrix*railPos).xz;`);
    shader.fragmentShader='uniform vec4 limit0; uniform vec4 limit1; varying vec2 railXZ;\n'+
      shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        if(dot(railXZ-limit0.xy,limit0.zw)<0. || dot(railXZ-limit1.xy,limit1.zw)>0.) discard;`);
  };
  const mesh=new T.InstancedMesh(geom,mat,blocks.length),o=new T.Object3D();
  for(let i=0;i<blocks.length;i++){
    const b=blocks[i];o.position.set(b.x,b.y,b.z);o.rotation.set(b.pitch,0,b.roll);o.scale.set(b.w,b.h,b.d);o.updateMatrix();
    mesh.setMatrixAt(i,o.matrix);
    if(!palette.has(b.color))palette.set(b.color,new T.Color(b.color));
    mesh.setColorAt(i,palette.get(b.color));
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;group.add(mesh);
  return {group,dispose(){geom.dispose();mat.dispose();mesh.dispose();}};
}

export function makeRailPassage(T,scene,step){
  const track=railway(step.rail);
  const fleet=track.length>600?2:1;
  const [start,end]=step.railWindow?step.railWindow.map(p=>track.nearestStation(p)).sort((a,b)=>a-b):[0,track.length];
  const limits=[track.at(start),track.at(end)];
  const sets=Array.from({length:cars*fleet},(_,i)=>carriage(T,i%cars,limits));
  const parent=new T.Group();parent.name='Passing electric train on Pont Rouelle';scene.add(parent);
  sets.forEach(({group})=>parent.add(group));
  // Project the registered bridge focus onto the track just once. The real island crossing
  // can be several car lengths from the midpoint of the section on the two banks.
  const crossing=step.aim.point?track.nearestStation(step.aim.point):(start+end)/2;
  return {
    tick(seconds,foot,zoom){
      parent.visible=zoom<1700;
      let closest=null,best=Infinity,observed=null,observationDistance=Infinity;
      for(let train=0;train<fleet;train++){
        const state=track.sample(seconds,train/fleet,crossing);
        for(let i=0;i<cars;i++){
          const obj=sets[train*cars+i].group,pose=state.carPos[i],station=state.nose-i*spacing;
          obj.visible=Boolean(pose&&station>=start-carLength/2&&station<=end+carLength/2);
          if(!obj.visible)continue;
          obj.position.set(...pose.p);obj.rotation.y=pose.yaw;
          const range=Math.hypot(foot[0]-pose.p[0],foot[1]-pose.p[1],foot[2]-pose.p[2]);
          if(range<best){best=range;closest={p:pose.p,phase:state.age/state.duration};}
        }
        const focusM=state.nose;
        const point=focusM>=start&&focusM<=end?state.point:null;
        const range=point?Math.hypot(point[0]-foot[0],point[2]-foot[2]):Infinity;
        if(range<observationDistance){
          observationDistance=range;observed={cycle:state.cycle*fleet+train,phase:state.phase,point};
        }
      }
      return {id:step.id,cycle:observed?.cycle,phase:observed?.phase,point:parent.visible&&observationDistance<155?observed?.point:null,
        sound:closest&&best<190?{rangeM:best,bearing:Math.atan2(closest.p[0]-foot[0],closest.p[2]-foot[2]),phase:closest.phase}:null};
    },
    dispose(){scene.remove(parent);sets.forEach(set=>set.dispose());}
  };
}
