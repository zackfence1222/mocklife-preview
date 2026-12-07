// World metres, east/up/south in the NPS crossing survey. Localises two of the
// original four gulls. Tracks belong to the site and never follow the camera.
export function westGullFlights(T,sample) {
  const flights=new Map();
  function circuit(index,metresPerSecond,phase,points) {
    const curve=new T.CatmullRomCurve3(points.map(([x,z,above])=>
      new T.Vector3(x,sample(x,z)+above,z)),true,'centripetal');
    flights.set(index,{curve,period:curve.getLength()/metresPerSecond,phase});
  }
  // The plateau patrol runs along the map's open grass and falls away over the
  // north wall. Another gull banks around the southwest end of the plateau.
  circuit(2,9.6,.26,[[110,2,4],[63,1,5.4],[18,15,3.4],[-18,10,5],[-65,-16,4.1],[-114,-34,5.3],[-153,-42,5],[-125,-69,39],[-42,-39,14],[32,-31,10],[107,-25,7.4]]);
  const perch=[-205.16,87.23],perchHeight=sample(...perch);
  const gull=restingGull(T);
  circuit(3,8.8,0,[[...perch,.29],[-210,89,3],[-226,97,9],[-251,82,15],[-267,58,22],[-250,37,20],[-218,36,11],[-192,62,5],[-201,83,2]]);
  const voice={point:[perch[0],perchHeight+.40,perch[1]],cycle:0,ageS:-1,take:-1};
  const tangent=new T.Vector3(),nextTangent=new T.Vector3();
  function pose(index,seconds,bird){
    const flight=flights.get(index);
    if(!flight)return;
    const {curve,period,phase}=flight;
    let t=(seconds/period+phase)%1;
    if(index===3){
      const rest=32,local=(seconds+7)%(rest+period);
      const cycle=Math.floor((seconds+7)/(rest+period));
      const day=cycle%7;
      voice.cycle=cycle;
      voice.take=day===2||day===5?-1:day%3;
      voice.ageS=local-[9.8,23.5,0,17.2,21.9,0,12.6][day];
      if(local>=rest)voice.take=-1;
      gull.visible=local<rest;
      if(gull.visible){
        bird.position.set(perch[0],perchHeight+.28,perch[1]);bird.scale.setScalar(0);
        gull.position.set(perch[0],perchHeight+.011,perch[1]);
        gull.rotation.y=-1.48+.16*Math.sin(seconds*.31)+.04*Math.sin(seconds*1.2);
        return;
      }
      t=(local-rest)/period;
      // Two wingbeats on lift-off, then glide, bank and return to the same perch.
      bird.scale.y*=1.+Math.sin(t*260)*Math.max(0.,1.-t*17)*.20;
    }
    curve.getPointAt(t,bird.position);
    bird.position.y=Math.max(bird.position.y,sample(bird.position.x,bird.position.z)+(index===3?.29:2.8));
    curve.getTangentAt(t,tangent);curve.getTangentAt((t+.009)%1,nextTangent);
    bird.rotation.y=Math.atan2(tangent.x,tangent.z);
    bird.rotation.x=-Math.atan2(tangent.y,Math.hypot(tangent.x,tangent.z));
    const bend=tangent.z*nextTangent.x-tangent.x*nextTangent.z;
    bird.rotation.z=T.MathUtils.clamp(bend*3.4,-.76,.76);
  }
  return {pose,perched:gull,voice,dispose(){gull.geometry.dispose();gull.material.dispose();}};
}

// Approximate adult western gull proportions. The folded bird and the flying
// instance share one identity, position and clock. Only one draws at a time.
export function restingGull(T, preening = false) {
  const positions=[],colors=[],indices=[],color=new T.Color();
  const form=new T.SphereGeometry(1,14,9),matrix=new T.Matrix4(),v=new T.Vector3();
  function part(center,scale,angle,hex){
    const base=positions.length/3;
    matrix.compose(new T.Vector3(...center),new T.Quaternion().setFromEuler(new T.Euler(angle,0,0)),new T.Vector3(...scale));
    color.setHex(hex);
    for(let i=0;i<form.attributes.position.count;i++){
      v.fromBufferAttribute(form.attributes.position,i).applyMatrix4(matrix);
      positions.push(v.x,v.y,v.z);colors.push(color.r,color.g,color.b);
    }
    for(let i=0;i<form.index.count;i++)indices.push(base+form.index.getX(i));
  }
  for(const side of [-1,1]){
    part([side*.049,.080,.008],[.012,.085,.012],-.09,0xbd9890);
    part([side*.049,.016,.031],[.022,.012,.050],0,0xb18d81);
  }
  part([0,.229,0],[.112,.137,.218],-.19,0xdedfcf);
  part([0,.293,-.053],[.106,.091,.22],-.15,0x606875);
  for(const side of [-1,1]){
    part([side*.071,.252,-.092],[.039,.071,.19],-.23,0x677180);
    part([side*.046,.230,-.223],[.038,.032,.13],-.10,0x353a3c);
    part([side*.052,.235,-.297],[.019,.015,.027],0,0xd3d5c9);
  }
  const neckVertex=positions.length/3;
  part([0,.315,.112],[.082,.103,.085],.10,0xe1e2d8);
  part([0,.393,.161],[.077,.075,.088],0,0xeeeeE1);
  part([0,.389,.260],[.030,.022,.077],-.09,0xc3a55c);
  for(const side of [-1,1])part([side*.065,.408,.187],[.012,.012,.013],0,0x303332);
  form.dispose();const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  if(preening){
    // Rotate only the neck, beak and eyes back towards the folded wing.
    const rest=g.attributes.position,turned=rest.clone(),pivot=new T.Vector3(0,.285,.10);
    const twist=new T.Quaternion().setFromEuler(new T.Euler(.67,-2.15,-.30,'YXZ'));
    for(let i=neckVertex;i<rest.count;i++){
      v.fromBufferAttribute(rest,i).sub(pivot).applyQuaternion(twist).add(pivot);
      turned.setXYZ(i,v.x,v.y,v.z);
    }
    g.morphAttributes.position=[turned];
  }
  const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true}));mesh.name='Western gull resting above the channel';return mesh;
}

// NPS identifies ground-level railroad ties as the boundary treatment at
// some overlooks. Placement is a reconstruction within the pale NAIP turnout.
// Heights follow the surface. The same plan boundary is used by the walker.
const rim=[[-205.5,74.4],[-207,80.0],[-207.55,87.2],[-207.48,91.5],
  [-207.03,93.7],[-206.05,94.66],[-204.35,94.15],[-198.6,91.09],[-194.55,88.0]];

// A few metres of reconstructed foot wear inside the ties. The loose grit
// collects at the sides of the bend; the lighter fines merge into the turnout.
function wornTurn(T,sample,route,vertex,indices) {
  const rows=route.filter(row=>row[3]>=1564);
  const curve=new T.SplineCurve(rows.map(([x,,z])=>new T.Vector2(x,z)));
  let seed=39827;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const p=[],rgba=[],tri=[],color=new T.Color();
  const bands=72,columns=11;
  for(let i=0;i<=bands;i++){
    const u=i/bands,c=curve.getPointAt(u),t=curve.getTangentAt(u);
    const width=.98+.16*Math.sin(u*14)+.28*u,fade=Math.min(1,u*8,(1-u)*15);
    for(let j=0;j<columns;j++){
      const side=j/(columns-1)*2-1;
      const offset=width*side*(.85+noise()*.32);
      const x=c.x+t.y*offset,z=c.y-t.x*offset;
      p.push(x,sample(x,z)+.012,z);
      // A broken margin of ochre grit frames the flattened lighter centre.
      const centre=Math.abs(side)<.63,blotch=Math.sin(u*24+side*1.3)*.5+.5;
      color.setHex(centre?(noise()>.50?0xc5ad85:0xc1a782):(noise()>.44?0x817059:0x917957));
      rgba.push(color.r,color.g,color.b,fade*(1-side**4)*(.38+blotch*.10+noise()*.11));
      if(i&&j){
        const a=i*columns+j;
        tri.push(a-columns-1,a-1,a,a-columns-1,a,a-columns);
      }
    }
  }
  // Partly buried angular grains sit on the same sampled support surface.
  const stoneColors=[0xa6967d,0x927f68,0xb5a28a,0x8e806d];
  for(let i=0;i<196;i++){
    const u=noise(),c=curve.getPointAt(u),t=curve.getTangentAt(u);
    const offset=(noise()<.5?-1:1)*(.37+.76*Math.sqrt(noise()));
    const x=c.x+t.y*offset,z=c.y-t.x*offset;
    const length=.016+noise()*.042,angle=noise()*Math.PI*2;
    const tint=stoneColors[Math.floor(noise()*stoneColors.length)];
    const top=vertex(x,sample(x,z)+length*.35,z,tint);
    const ring=[];
    for(let j=0;j<5;j++){
      const a=angle+j*Math.PI*2/5;
      const px=x+Math.cos(a)*length,pz=z+Math.sin(a)*length*.67;
      ring.push(vertex(px,sample(px,pz)+.004,pz,tint));
    }
    for(let j=0;j<5;j++)indices.push(top,ring[(j+1)%5],ring[j]);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  geometry.setIndex(tri);
  const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Compacted soil inside the overlook';
  return mesh;
}

export function westViewingArea(T,sample,route) {
  const positions=[],colors=[],indices=[];
  const tone=new T.Color();
  function vertex(x,y,z,color) {
    positions.push(x,y,z);tone.setHex(color);colors.push(tone.r,tone.g,tone.b);
    return positions.length/3-1;
  }
  function sleeper(a,b) {
    const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length;
    const count=Math.ceil(length/2.85);
    for(let n=0;n<count;n++){
      const ends=[];
      for(const distance of [length*n/count+.04,length*(n+1)/count-.04]){
        const x=a[0]+ux*distance,z=a[1]+uz*distance;
        const shape=[[-.15,-.045],[-.15,.116],[-.107,.16],[-.072,.159],[-.065,.146],[-.059,.16],[.105,.15],[.145,.116],[.145,-.045]];
        const row=shape.map(([offset,up],i)=>{
          const xx=x+uz*offset,zz=z-ux*offset;
          return vertex(xx,sample(xx,zz)+up,zz,[0x483e32,0x655a49,0x9b8e77,0x908370,0x53493d,0x9e9078,0x9b8d76,0x746652,0x473f37][i]);
        });
        ends.push(row);
      }
      const [near,far]=ends;
      for(let i=0;i<near.length-1;i++)indices.push(near[i],far[i],near[i+1],near[i+1],far[i],far[i+1]);
      for(let i=1;i<near.length-1;i++)indices.push(near[0],near[i],near[i+1],far[0],far[i+1],far[i]);
    }
  }
  for(let i=1;i<rim.length;i++)sleeper(rim[i-1],rim[i]);
  const soil=wornTurn(T,sample,route,vertex,indices);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,material);mesh.name='Weathered timber edge of the open overlook';
  mesh.add(soil);
  function allows(x,z,padding) {
    if(z<rim[0][1]-.25 || x>rim.at(-1)[0]+1)return true;
    const radius=padding+.15;
    // West and south are beyond the observation area. North and east remain
    // open towards the walking trail. Existing off-tread saves rejoin safely.
    for(let i=1;i<rim.length;i++){
      const [a,b]=[rim[i-1],rim[i]],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if((x-a[0])*dz-(z-a[1])*dx<radius*len)return false;
    }
    return true;
  }
  // The existing "find trail" control can be used at this diagonal timber,
  // even where the edge happens to be less than 3.5 m from the tread.
  function atEdge(x,z){
    if(z<87 || x<rim[5][0]-1 || x>rim.at(-1)[0]+.8)return false;
    for(let i=6;i<rim.length;i++){
      const [a,b]=[rim[i-1],rim[i]],dx=b[0]-a[0],dz=b[1]-a[1];
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
      if(Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<.95)return true;
    }
    return false;
  }
  return {mesh,allows,atEdge,dispose(){geometry.dispose();material.dispose();soil.geometry.dispose();soil.material.dispose();}};
}
