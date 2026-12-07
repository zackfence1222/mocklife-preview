import {routeFrame} from './trail-route.mjs';
import {saddleCoreopsis} from './anacapa-coreopsis-stand.mjs';

// Dry-season giant coreopsis has a pale succulent trunk and forked, leafless
// terminal stems. Species and sizes in these mixed stands are illustrative.
function makePocket(T,points,sample,seed) {
  const pos=[],rgb=[],indices=[],tone=new T.Color();
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function add(x,y,z,color,shade) {
    pos.push(x,y,z);tone.setHex(color).multiplyScalar(shade);rgb.push(tone.r,tone.g,tone.b);
    return pos.length/3-1;
  }
  function limb(a,b,r1,r2,color,sides=6){
    // Tapered woody stems. Use a perpendicular frame even on the nearly
    // horizontal forks left by wind or breakage.
    const axis=new T.Vector3().subVectors(b,a).normalize();
    const u=new T.Vector3().crossVectors(axis,Math.abs(axis.y)>.9?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize();
    const v=new T.Vector3().crossVectors(axis,u),near=[],far=[];
    for(let j=0;j<sides;j++){
      const phase=2*Math.PI*j/sides,cs=Math.cos(phase),sn=Math.sin(phase),shade=.81+.21*rnd();
      const side=u.clone().multiplyScalar(cs).addScaledVector(v,sn);
      near.push(add(a.x+r1*side.x,a.y+r1*side.y,a.z+r1*side.z,color,shade));
      far.push(add(b.x+r2*side.x,b.y+r2*side.y,b.z+r2*side.z,color,shade*1.04));
    }
    for(let j=0;j<sides;j++){const k=(j+1)%sides;indices.push(near[j],near[k],far[j],far[j],near[k],far[k]);}
    for(let j=1;j<sides-1;j++)indices.push(far[0],far[j],far[j+1]);
  }
  for(const {x,z,h,spread,wind} of points){
    const y=sample(x,z),root=new T.Vector3(x,y-.075,z);
    const trunk=root.clone().add(new T.Vector3(.045*h,.34*h,wind*.075*h));
    const wood=rnd()>.36?0xa18d72:0x968875;
    limb(root,trunk,.063*h,.049*h,wood,7);
    const branches=4+Math.floor(rnd()*3),angle=rnd()*Math.PI*2;
    for(let j=0;j<branches;j++){
      const th=angle+2.4*j+.29*rnd(),height=h*(.65+.27*rnd());
      const dx=Math.cos(th)*spread,dz=Math.sin(th)*spread;
      const start=root.clone().lerp(trunk,.4+.55*rnd());
      const elbow=new T.Vector3(x+dx*.3*h+wind*.08*h,y+height*.54,z+dz*.3*h);
      const crown=new T.Vector3(x+dx*.52*h+wind*.19*h,y+height*.88,z+dz*.50*h);
      limb(start,elbow,.043*h,.030*h,wood);limb(elbow,crown,.032*h,.020*h,wood);
      // Dry nodes thicken briefly where the leaves have fallen away.
      const node=elbow.clone().lerp(crown,.10);limb(elbow,node,.033*h,.030*h,0x89795f);
      for(let k=0;k<3;k++){
        const phi=th+(k-1)*(.47+.53*rnd()),side=(.16+.16*rnd())*h;
        const tip=new T.Vector3(crown.x+Math.cos(phi)*side+wind*.08*h,crown.y+(.11+.19*rnd())*h,crown.z+Math.sin(phi)*side);
        limb(crown,tip,.017*h,.008*h,wood,5);
        if(rnd()>.33){
          for(let q=0;q<3;q++){
            const head=tip.clone().add(new T.Vector3((rnd()-.4)*.12*h,(.035+rnd()*.065)*h,(rnd()-.5)*.12*h));
            limb(tip,head,.006*h,.006*h,0x8c7859,4);
            const cup=head.clone();cup.y+=.023*h;limb(head,cup,.010*h,.019*h,0x71624c,5);
          }
        }
      }
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}

export function westShoulderPlants(T,route,sample,vegetation) {
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  // Each group opens on a different side of the path. Snap to nearby NAIP
  // canopy candidates without putting a plant on the tread or the rock wall.
  const groups=[
    [[1163,-2.0,1.13],[1166,-2.7,.80],[1173,-4.1,.91]],
    [[1216,2.0,1.36],[1218,3.6,.98],[1226,3.8,.76],[1235,-2.6,.63]],
    [[1274,-2.1,.91],[1278,-3.0,.65],[1285,-3.7,.51]],
    [[1366,-2.05,1.46],[1368,-3.2,1.03],[1373,-3.3,.72],[1381,2.6,.62]],
    [[1404,2.35,.81],[1407,3.3,.57]],
    [[1515,2.4,.98],[1518,3.4,.77]],
    [[1549,1.95,1.36],[1552,2.7,.85],[1559,3.0,.66]]
  ];
  const meshes=groups.map((group,i)=>{
    const points=group.map(([station,offset,h],j)=>{
      const mapped=routeFrame(route,station,offset);
      let closest=null,best=1.9;
      for(const [x,z,,type] of vegetation){
        const distance=Math.hypot(mapped.x-x,mapped.z-z);
        const side=(x-mapped.x)*mapped.dz-(z-mapped.z)*mapped.dx+offset;
        if(type!==2&&distance<best&&Math.sign(side)===Math.sign(offset)&&Math.abs(side)>=1.9){closest=[x,z];best=distance;}
      }
      return {x:closest?.[0]??mapped.x,z:closest?.[1]??mapped.z,h,wind:.32+(i%3)*.18,spread:j===0?1.02:.81};
    });
    const mesh=new T.Mesh(makePocket(T,points,sample,2861+i*41),material);
    mesh.name='Dry wind-shaped terrace stems';return mesh;
  });
  const saddle=saddleCoreopsis(T,sample);
  return {meshes:[...meshes,...saddle.meshes],update(foot,zoom){saddle.update(foot,zoom);for(const m of meshes){const p=m.geometry.boundingSphere.center;m.visible=zoom<170&&Math.hypot(p.x-foot[0],p.z-foot[2])<79;}},
    dispose(){saddle.dispose();for(const m of meshes)m.geometry.dispose();material.dispose();}};
}
