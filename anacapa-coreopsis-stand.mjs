import {trailSun} from './trail-sky.mjs';

// Root positions in local east/south metres, sampled within dark cover in the
// registered USDA NAIP image. Canopy identity and individual shrubs are reconstructed.
const roots=[
  [20.4,0.5],[18.1,1.0],[22.8,-0.4],[22.1,0.6],[23.2,-7.4],[25.5,-4.6],
  [19.2,2.3],[18.0,2.5],[19.0,4.0],[17.3,4.2],[12.4,-0.2],[16.4,1.7],
  [16.8,0.7],[13.4,-2.0],[15.4,0.6],[14.5,-1.5],[18.1,5.7],[16.0,8.1],
  [16.8,6.8],[11.5,9.3],[13.3,9.6],[10.7,10.3],[18.0,7.1],[4.5,12.6],
  [9.5,10.9],[4.1,10.6],[0.0,8.8],[7.2,11.7],[0.5,10.5],[8.2,13.1],
  [8.7,7.6],[7.3,8.6],[5.7,12.0],[5.2,11.0],[7.4,14.0],[-0.5,24.2],
  [-1.2,23.2],[4.1,22.1],[2.4,21.9],[-2.4,24.8],[-2.6,21.8],[-0.0,22.2],
  [-2.2,20.5],[-7.8,24.9],[-18.1,25.7],[-11.9,24.2],[-18.4,24.0],[-8.7,24.1],
  [-7.0,24.1],[-10.9,25.1],[-16.2,23.7],[-16.8,27.3],[-7.7,26.3],[-30.2,18.4],
  [-30.9,14.8],[-29.9,17.0],[-24.5,18.9],[-28.6,16.1],[-30.8,16.2],[-29.1,19.3],
  [-27.2,17.8],[-26.8,18.8],[-32.3,2.1],[-29.6,4.0],[-35.9,4.1],[-30.7,5.1],
  [-31.5,6.7],[-37.9,3.1],[-36.1,5.7],[-34.5,6.7],[-48.2,17.5],[-35.9,20.6],
  [-55.5,14.7],[-45.8,21.0],[-40.8,19.3],[-57.4,18.2],[-38.4,17.7],[-44.9,18.5],
  [-38.3,19.2],[-37.3,18.0],[-54.8,19.5],[-42.7,19.9],[-58.6,9.8],[-51.4,10.4],
  [-55.8,11.7],[-55.8,10.5],[-53.3,14.4],[-53.0,11.1],[-60.7,7.0],[-54.5,13.3],
  [-52.9,13.0],[-49.7,18.2],[-76.5,1.1],[-68.4,10.5],[-69.4,5.7],[-60.2,10.7],
  [-69.8,3.8],[-71.9,5.6],[-69.7,7.5],[-75.5,-8.6],[-78.0,-8.5],[-74.0,-9.5],
  [-73.9,-1.7],[-76.3,-5.5],
  [-1.4,18.2],[-2.6,19.1],[-6.1,18.5],[-11.0,19.7],[-28.6,7.2],
];

function randomSequence(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

// Succulent axes keep their mass through the dry season. Growth joints, old
// broken ends and the last curled leaf divisions survive on the bare stems.
function dormantPlant(T,variant) {
  const random=randomSequence(9021+variant*797),pos=[],rgb=[],indices=[],shadowAxes=[];
  const tan=new T.Color(),gray=new T.Color(0xbab5a5),buff=new T.Color(0xa99a89);
  const bark=gray.clone().lerp(buff,random()*.65);
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const local=(base,a,r,h)=>v(base.x+Math.cos(a)*r,base.y+h,base.z+Math.sin(a)*r);
  function vertex(point,color,light=1) {
    pos.push(point.x,point.y,point.z);
    rgb.push(color.r*light,color.g*light,color.b*light);
    return pos.length/3-1;
  }
  function stem(points,radii,sides,color,project=false) {
    let previous;
    const ridges=Array.from({length:sides},()=>.85+random()*.23);
    const pole=v(1,0,0);
    for(let i=0;i<points.length;i++){
      const p=points[i];
      const axis=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      const u=axis.clone().cross(Math.abs(axis.x)>.94?v(0,0,1):pole).normalize();
      const w=axis.clone().cross(u),ring=[];
      for(let j=0;j<sides;j++){
        const a=Math.PI*2*j/sides+.09*Math.sin(i*.8+variant),r=radii[i]*ridges[j];
        const at=p.clone().addScaledVector(u,Math.cos(a)*r).addScaledVector(w,Math.sin(a)*r);
        ring.push(vertex(at,color,ridges[j]*(i===0?.80:i===2?1.05:1)));
      }
      if(i){
        for(let j=0;j<sides;j++){
          const k=(j+1)%sides;
          indices.push(previous[j],previous[k],ring[j],ring[j],previous[k],ring[k]);
          // Irregular narrow splits and peeling plates follow the local trunk
          // face. Keep their edges sharp at arm's length.
          if(radii[i]>.032 && random()<.44) {
            const read=n=>v(pos[n*3],pos[n*3+1],pos[n*3+2]);
            const a=read(previous[j]),b=read(previous[k]),c=read(ring[j]),d=read(ring[k]);
            const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
            const surface=(along,across)=>a.clone().lerp(b,across).lerp(c.clone().lerp(d,across),along).addScaledVector(normal,.0012);
            const width=.15+random()*.28,base=.07+random()*.34;
            const plate=new T.Color(random()<.42?0x80725f:0xc5bba3),start=vertex(surface(base,.29),plate);
            vertex(surface(base+.09,.29+width),plate);vertex(surface(.78+random()*.12,.43+width*.6),plate);
            vertex(surface(.67,.37),plate);indices.push(start,start+1,start+2,start,start+2,start+3);
          }
        }
        if(project)shadowAxes.push([points[i-1],p,radii[i-1],radii[i]]);
      }
      previous=ring;
    }
    for(let j=1;j<sides-1;j++)indices.push(previous[0],previous[j],previous[j+1]);
  }
  // Short, curled, dissected leaf remnants hang from individual terminal joints.
  function oldLeaf(tip,a,length) {
    const width=.010+random()*.008,side=v(-Math.sin(a)*width,0,Math.cos(a)*width);
    const end=local(tip,a,length*.48,-length),bend=local(tip,a,length*.7,-length*.40);
    tan.setHex(random()>.22?0x887451:0x9c885d);
    const a0=vertex(tip,tan),a1=vertex(bend.clone().add(side),tan),a2=vertex(bend.clone().sub(side),tan),a3=vertex(end,tan);
    indices.push(a0,a1,a2,a1,a3,a2);
  }
  const fallen=variant===2,tall=variant===3;
  const lean=fallen?.39:.09+random()*.17,tilt=random()*6.283;
  const root=v(0,-.088,0),knees=local(root,tilt+.82,fallen?.19:.075,fallen?.12:tall?.31:.20);
  const split=local(knees,tilt,lean,fallen?.075:tall?.38:.23+random()*.10);
  const originAngle=random()*6.283;
  stem([root,knees,split],[.092,.081,.065],10,bark,true);
  for(let j=0;j<[3,5,3,4,3,5][variant];j++){
    const a=originAngle+j*2.399+.35*random();
    const start=j===0?knees.clone().lerp(split,.27):knees.clone().lerp(split,.63+.35*random());
    const elbow=local(start,a,.10+.16*random(),.08+.08*random());
    const arm=local(elbow,a+.43*random(),.07+.13*random(),.16+.12*random());
    stem([start,elbow,arm],[.055,.044,.036],8,bark,true);
    if(j===2&&variant%3===1){
      tan.setHex(0x847365);stem([arm,local(arm,a,.11,.045)],[.035,.024],7,tan,true);
      continue;
    }
    for(const side of [-1,1]){
      const az=a+side*(.43+random()*.79);
      const knuckle=local(arm,az,.09+.12*random(),.058+.07*random());
      const tip=local(knuckle,az+side*.28,.055+random()*.09,.11+.14*random());
      stem([arm,knuckle,tip],[.033,.028,.018+.008*random()],7,bark,true);
      const joint=knuckle.clone().lerp(tip,.34);
      tan.setHex(0x8e8170);
      stem([joint,joint.clone().lerp(tip,.10)],[.028,.026],7,tan);
      for(let l=0,n=2+Math.floor(random()*6);l<n;l++)oldLeaf(tip,random()*6.283,.07+random()*.12);
      if(random()>.37){
        const spray=local(tip,az,.05,.035+random()*.065);
        tan.setHex(0x938166);stem([tip,spray],[.008,.006],4,tan);
        for(let q=0;q<3;q++){
          const f=az+q*2.24,head=local(spray,f,.025+.04*random(),.04+.04*random());
          stem([spray,head],[.005,.0035],4,tan);
          const cup=local(head,f,.006,.018);
          stem([head,cup,local(cup,f,.004,.010)],[.005,.013,.008],5,new T.Color(0x756148));
        }
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return {geometry,shadowAxes};
}

export function saddleCoreopsis(T,sample) {
  const random=randomSequence(82716),forms=Array.from({length:6},(_,i)=>dormantPlant(T,i));
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const shade=new T.MeshBasicMaterial({color:0x493c2f,vertexColors:true,transparent:true,opacity:.37,depthWrite:false,
    side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const sun=trailSun(T,'anacapa-crossing'),cells=new Map(),meshes=[],shadows=[];
  const up=new T.Vector3(0,1,0);
  for(const [x,z] of roots){
    const key=Math.floor((x+80)/41);
    if(!cells.has(key))cells.set(key,{field:[],centres:[],positions:[],colors:[],indices:[]});
    const cell=cells.get(key),formIndex=Math.floor(random()*forms.length);
    const size=.58+random()*1.02,sw=size*(.78+random()*.42),angle=random()*Math.PI*2;
    const cos=Math.cos(angle),sin=Math.sin(angle),y=sample(x,z);
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromAxisAngle(up,angle),new T.Vector3(sw,size,sw));
    cell.field.push({formIndex,matrix});cell.centres.push([x,z]);
    // A soft, eccentric contact patch remains directly under the buried base.
    const contact=cell.positions.length/3;
    cell.positions.push(x,y+.019,z);cell.colors.push(1,1,1,.89);
    for(let j=0;j<9;j++){
      const a=angle+j*2*Math.PI/9;
      const px=x+(.23+.04*Math.sin(a*3))*sw*Math.cos(a),pz=z+.20*sw*Math.sin(a);
      cell.positions.push(px,sample(px,pz)+.019,pz);cell.colors.push(1,1,1,0);
      cell.indices.push(contact,contact+1+j,contact+1+(j+1)%9);
    }
    function footprint(p){
      return [x+(p.x*cos+p.z*sin)*sw-p.y*size*sun.x/sun.y,
              z+(p.z*cos-p.x*sin)*sw-p.y*size*sun.z/sun.y];
    }
    for(const [a,b,ra,rb] of forms[formIndex].shadowAxes){
      const [ax,az]=footprint(a),[bx,bz]=footprint(b);
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)||1,base=cell.positions.length/3;
      for(const [px,pz,r] of [[ax,az,ra],[bx,bz,rb]]){
        for(const s of [-1,1]){
          const xx=px+s*dz/len*r*sw,zz=pz-s*dx/len*r*sw;
          cell.positions.push(xx,sample(xx,zz)+.020,zz);cell.colors.push(1,1,1,.69);
        }
      }
      cell.indices.push(base,base+1,base+2,base+1,base+3,base+2);
    }
  }
  for(const c of cells.values()){
    const center=c.centres.reduce(([sx,sz],[x,z])=>[sx+x/c.centres.length,sz+z/c.centres.length],[0,0]);
    for(let i=0;i<forms.length;i++){
      const instances=c.field.filter(f=>f.formIndex===i);if(!instances.length)continue;
      const plant=new T.InstancedMesh(forms[i].geometry,material,instances.length);
      instances.forEach(({matrix},j)=>plant.setMatrixAt(j,matrix));
      plant.computeBoundingSphere();plant.name='Dormant giant coreopsis on the saddle';
      plant.userData.center=center;plant.visible=false;meshes.push(plant);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(c.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c.colors,4));g.setIndex(c.indices);g.computeBoundingSphere();
    const shadow=new T.Mesh(g,shade);shadow.name='Saddle stem shadows';shadow.userData.center=center;
    shadow.visible=false;shadows.push(g);meshes.push(shadow);
  }
  return {meshes,update(foot,zoom){
    for(const m of meshes){
      const [x,z]=m.userData.center;
      m.visible=zoom<165 && Math.hypot(x-foot[0],z-foot[2])<(m.material===shade?54:94);
    }
  },dispose(){
    for(const m of meshes)if(m.isInstancedMesh)m.dispose();
    for(const {geometry} of forms)geometry.dispose();
    for(const g of shadows)g.dispose();
    material.dispose();shade.dispose();
  }};
}
