// Side-blotched lizards live in East Anacapa's restored native vegetation.
// These three clast pockets are inferred from the existing terrain layer.
// No animal locations are survey records. All distances and sizes are metres.
export function islandRockLife(T, sample) {
  const vertices=[], colours=[], indices=[], tone=new T.Color();
  const form=new T.SphereGeometry(1,10,6);
  function bodyPart(centre, size, heading, paint) {
    const start=vertices.length/3, v=new T.Vector3(), c=Math.cos(heading), s=Math.sin(heading);
    for(let i=0;i<form.attributes.position.count;i++) {
      v.fromBufferAttribute(form.attributes.position,i);
      const x=v.x*size[0],z=v.z*size[2];
      vertices.push(centre[0]+c*x+s*z,centre[1]+v.y*size[1],centre[2]-s*x+c*z);
      const colour=typeof paint==='function'?paint(v):paint;
      tone.setHex(colour);colours.push(tone.r,tone.g,tone.b);
    }
    for(const i of form.index.array)indices.push(start+i);
  }
  bodyPart([0,.018,0],[.019,.015,.043],0,v=>v.y<-.15?0xb9a985:v.y>.45&&Math.cos(v.z*12)>0?0x88785c:0x70694e);
  bodyPart([0,.025,.040],[.016,.011,.024],0,0x877758);
  bodyPart([-.004,.010,-.060],[.010,.007,.032],.13,0x857a61);
  bodyPart([-.018,.006,-.106],[.005,.0035,.026],.43,0x978367);
  for(const side of [-1,1]) {
    bodyPart([side*.022,.010,.019],[.005,.004,.016],side*1.19,0x78634c);
    bodyPart([side*.032,.005,.025],[.0025,.002,.012],side*.20,0x74624b);
    bodyPart([side*.022,.009,-.023],[.007,.005,.019],side*.93,0x77644c);
    bodyPart([side*.034,.005,-.031],[.003,.002,.016],side*2.75,0x786851);
    bodyPart([side*.017,.018,.014],[.0015,.0045,.005],0,0x45453c);
    bodyPart([side*.013,.030,.046],[.002,.002,.0028],0,0x292b23);
  }
  form.dispose();
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=new T.MeshLambertMaterial({vertexColors:true});
  const group=new T.Group();group.name='Rock shoulders of East Anacapa';
  // Start just off the surveyed clast in its sun-warmed soil apron, retreat into its shelter.
  const pockets=[[507.41,-170.42,.47,.34,.94],[353.69,-84.15,.64,-.41,-.91],[17.34,7.13,.52,.82,.57]];
  const residents=pockets.map(([x,z,radius,dx,dz],i)=>{
    const l=Math.hypot(dx,dz);dx/=l;dz/=l;
    const mesh=new T.Mesh(geometry,material);group.add(mesh);
    const rx=x+dx*radius*1.11,rz=z+dz*radius*1.11;
    return {mesh,x,z,rx,rz,dx,dz,wait:28+i*11,hiddenSince:-Infinity,retreatAt:null,
      previousDistance:Infinity};
  });
  function update(foot,zoom,time) {
    for(const b of residents) {
      const range=Math.hypot(foot[0]-b.rx,foot[2]-b.rz);
      const approaching=range+1e-4<b.previousDistance;
      b.previousDistance=range;
      if(zoom>35||range>20){b.mesh.visible=false;continue;}
      if(b.retreatAt!==null && time-b.retreatAt>=.41) {
        b.hiddenSince=b.retreatAt+.41;b.retreatAt=null;
      }
      if(time-b.hiddenSince<b.wait||Number.isFinite(b.hiddenSince)&&range<4.0){b.mesh.visible=false;continue;}
      b.hiddenSince=-Infinity;
      if(b.retreatAt===null&&approaching&&range<2.45)b.retreatAt=time;
      const t=b.retreatAt===null?0:Math.min(1,(time-b.retreatAt)/.41);
      const f=t*(2-t),side=.045*Math.sin(2*Math.PI*t);
      const x=b.rx+(b.x-b.rx)*f+side*b.dz,z=b.rz+(b.z-b.rz)*f-side*b.dx;
      b.mesh.position.set(x,sample(x,z)+.005,z);
      b.mesh.rotation.y=Math.atan2(-b.dx,-b.dz)+.22*Math.sin(25*t)*Math.sin(Math.PI*t);
      b.mesh.visible=true;
    }
  }
  return {group,update,dispose(){group.removeFromParent();geometry.dispose();material.dispose();}};
}
