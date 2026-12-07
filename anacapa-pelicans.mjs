// East/up/south metres in the East Anacapa survey. These are simulated
// daylight circuits over the two cliff shoulders, not recorded flight tracks.
const corridors = [
  {knots:[[670,13,-398],[610,30,-347],[576,51,-273],[550,57,-219],
    [531,59,-182],[502,59,-160],[459,57,-174],[415,56,-213],[377,35,-275],
    [418,19,-329],[545,10,-381]],speed:13.2,offset:90,members:[[0,0,0],[6.1,1.7,.25],[13.7,3,.65],[22.2,2.5,.5]]},
  {knots:[[446,32,77],[411,71,16],[388,75,-63],[380,67,-129],[363,61,-157],
    [339,66,-129],[324,72,-82],[297,75,-51],[254,77,-31],[213,78,-6],
    [179,81,19],[157,81,53],[172,56,98],[261,25,128],[389,19,100]],
    speed:13.2,offset:800,members:[[0,0,0],[7.7,-1.6,.22],[16.4,-2.9,.58]]}
];

function pelicanGeometry(T) {
  const vertices=[], colors=[], flex=[], shade=new T.Color();
  function triangle(a,b,c,color,wing=0){
    shade.setHex(color);
    for(const p of [a,b,c]){
      vertices.push(...p);colors.push(shade.r,shade.g,shade.b);flex.push(wing);
    }
  }
  function surface(a,b,c,d,color,wing=0){
    triangle(a,b,c,color,wing);triangle(a,c,d,color,wing);
  }
  // Cross sections along the bill-to-tail axis. The heavy folded neck
  // stands up from the shoulders; the long lower pouch tapers separately.
  function hull(rings,upper,lower) {
    const n=12;
    function corner([z,y,rx,ry],i){const a=2*Math.PI*i/n;return [rx*Math.cos(a),y+ry*Math.sin(a),z];}
    for(let j=1;j<rings.length;j++) for(let i=0;i<n;i++){
      const col=i<n/2?upper:lower;
      surface(corner(rings[j-1],i),corner(rings[j-1],i+1),corner(rings[j],i+1),corner(rings[j],i),col);
    }
  }
  hull([[-.57,.012,.012,.008],[-.47,.028,.13,.025],[-.30,.035,.16,.053],[-.18,.039,.165,.114],[.025,.055,.17,.14],[.17,.044,.15,.115],[.28,.047,.07,.065]],0x908476,0x776b5f);
  hull([[.045,.078,.085,.074],[.079,.126,.104,.105],[.126,.184,.092,.097],[.187,.21,.07,.073],[.237,.22,.045,.042]],0xbeb49e,0xac9e87);
  hull([[.116,.197,.03,.053],[.162,.228,.069,.073],[.233,.238,.073,.073],[.284,.235,.054,.045],[.31,.227,.026,.022]],0xe8d9b5,0xcfc5aa);
  hull([[.231,.205,.039,.017],[.29,.185,.058,.058],[.36,.166,.06,.054],[.45,.158,.045,.038],[.56,.158,.022,.019],[.631,.16,.003,.004]],0xb39f88,0x998876);
  hull([[.255,.223,.047,.018],[.337,.218,.046,.016],[.473,.198,.032,.013],[.578,.179,.018,.01],[.637,.161,.005,.011]],0xd6c8ae,0xb2a38e);

  // Broad arm-wing with grey secondary coverts, dark trailing flight feathers
  // and slotted primaries at the outer hand. Each face is actual 3-D geometry.
  const sections=[
    [.07,.155,-.163,.059],[.205,.18,-.226,.078],[.42,.19,-.252,.101],
    [.63,.174,-.217,.104],[.79,.152,-.149,.084],[.92,.141,-.065,.063],[1.015,.115,.042,.045]
  ];
  for(const side of [-1,1]){
    const rim=([x,front,back,y])=>[[side*x,y,front],[side*x,y+.032,front*.48+back*.52],[side*x,y-.015,back],[side*x,y-.026,front*.48+back*.52]];
    for(let j=1;j<sections.length;j++){
      const a=rim(sections[j-1]),b=rim(sections[j]);
      for(let f=0;f<4;f++){
        const color= j>=5?([0x80776a,0x554e46,0x58524c,0x898374][f]):([0xa09581,0x716a60,0x726b61,0xa09a8c][f]);
        surface(a[f],b[f],b[(f+1)%4],a[(f+1)%4],color,1);
      }
    }
    const feathers=[
      [.93,.116,1.096,.071],[.91,.083,1.087,.018],[.89,.052,1.072,-.036],
      [.865,.022,1.048,-.089],[.84,-.009,1.019,-.131],[.813,-.044,.975,-.155]
    ];
    for(const [x,z,tx,tz] of feathers){
      const base=[side*x,.064,z],tip=[side*tx,.029,tz];
      const l=[side*(x*.44+tx*.56),.052,z*.44+tz*.56+.013];
      const r=[side*(x*.54+tx*.46),.047,z*.54+tz*.46-.019];
      surface(base,l,tip,r,0x514b43,1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('wing',new T.Float32BufferAttribute(flex,1));
  geo.computeVertexNormals();return geo;
}

export function anacapaPelicans(T,root,sample){
  const geo=pelicanGeometry(T), clock={value:0};
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.pelicanTime=clock;
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`
      #include <common>
      attribute float wing;
      attribute float birdPhase;
      uniform float pelicanTime;
      mat2 wingBend(float span){
        float t=pelicanTime+birdPhase;
        float burst=smoothstep(.52,.90,cos(.46*t+.35*sin(.17*t)));
        float angle=wing*sign(span)*(.025+.035*sin(t*.8)+burst*.38*sin(t*11.5));
        float c=cos(angle),s=sin(angle);
        return mat2(c,s,-s,c);
      }`).replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        objectNormal.xy=wingBend(position.x)*objectNormal.xy;
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float hinge=sign(position.x)*.065;
        transformed.xy=wingBend(position.x)*vec2(position.x-hinge,position.y-.065)+vec2(hinge,.065);
      `);
  };
  const pose=new T.Object3D(),p=new T.Vector3(),tangent=new T.Vector3(),ahead=new T.Vector3();
  // getPointAt is arc length parameterized, so a headwind turn does not
  // stutter or speed up at tightly spaced survey control points.
  const flights=corridors.map((flight,index)=>{
    const path=new T.CatmullRomCurve3(flight.knots.map(k=>new T.Vector3(...k)),true);
    path.arcLengthDivisions=560;const length=path.getLength();
    const birds=geo.clone();
    birds.setAttribute('birdPhase',new T.InstancedBufferAttribute(new Float32Array(flight.members.map((_,i)=>index*2.63+i*1.79)),1));
    const mesh=new T.InstancedMesh(birds,mat,flight.members.length);
    mesh.name=index?'Brown pelicans above the south shoulder':'Brown pelicans above the north cove';
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.boundingSphere=new T.Sphere().setFromPoints(path.points);mesh.boundingSphere.radius+=25;
    root.add(mesh);
    return {...flight,path,length,mesh};
  });
  geo.dispose();
  function update(elapsed,foot,zoom){
    clock.value=elapsed;
    for(const flight of flights){
      const {path,length,mesh}=flight;
      const {center,radius}=mesh.boundingSphere;
      mesh.visible=zoom<500&&Math.hypot(foot[0]-center.x,foot[2]-center.z)<radius+240;
      if(!mesh.visible)continue;
      flight.members.forEach(([lag,side,height],i)=>{
        const u=((elapsed*flight.speed+flight.offset-lag)%length+length)%length/length;
        path.getPointAt(u,p);path.getTangentAt(u,tangent);path.getTangentAt((u+.009)%1,ahead);
        const yaw=Math.atan2(tangent.x,tangent.z);
        p.x+=Math.cos(yaw)*side;p.z-=Math.sin(yaw)*side;p.y+=height+.12*Math.sin(elapsed*.66+i);
        p.y=Math.max(p.y,sample(p.x,p.z)+3.7);
        const turn=Math.atan2(ahead.x*tangent.z-ahead.z*tangent.x,ahead.x*tangent.x+ahead.z*tangent.z);
        pose.position.copy(p);
        pose.rotation.set(-Math.asin(tangent.y),yaw,-Math.max(-.55,Math.min(.55,turn*1.4)),'YXZ');
        pose.scale.setScalar(1-i*.025);pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function dispose(){for(const {mesh} of flights){mesh.removeFromParent();mesh.geometry.dispose();mesh.dispose();}mat.dispose();}
  return {update,dispose};
}
