import * as T from 'three';

function reefFish(species) {
  const vertices=[], colors=[];
  const color=new T.Color();
  const triangle=(a,b,c,shade)=>{
    color.set(shade);
    for(const point of [a,b,c]) { vertices.push(...point); colors.push(color.r,color.g,color.b); }
  };
  // Closed elliptical cross sections taper into a narrow caudal peduncle.
  function body(u,a){
    const thick=Math.pow(Math.sin(u*Math.PI),.72)*(.72+.38*u);
    return [(u-.45)*.21,Math.cos(a)*thick*.024,Math.sin(a)*thick*(species?.045:.034)];
  }
  for(let i=0;i<24;i++) for(let j=0;j<20;j++){
    const u=i/24,a=j*2*Math.PI/20,b=(j+1)*2*Math.PI/20;
    const high=Math.sin((a+b)/2),mid=(i+.5)/24;
    const stripe=species&&(Math.abs(mid-.68)<.09||Math.abs(mid-.21)<.055);
    const shade=stripe?'#353c39':species?(high<-.2?'#dcc782':'#e8b84d'):
      (high>.25?'#427d7b':high<-.3?'#c4d6bd':mid<.24?'#74a4a1':'#7fb4af');
    const p=body(u,a),q=body(u,b),r=body((i+1)/24,a),s=body((i+1)/24,b);
    triangle(p,q,r,shade);triangle(q,s,r,shade);
  }
  const fin=species?'#c99740':'#587e77';
  triangle([-.086,0,.005],[-.137,.001,.046],[-.118,0,0],fin);
  triangle([-.086,0,-.005],[-.118,0,0],[-.138,.001,-.04],fin);
  triangle([.027,0,.034],[-.029,0,.055],[-.068,0,.02],fin);
  for(const s of [-1,1]){
    triangle([.044,s*.021,.002],[.003,s*.044,-.019],[.013,s*.018,-.014],fin);
    const eye=[.077,.019*s,.009];
    for(let i=0;i<12;i++){
      const p=(k)=>[eye[0]+.005*Math.cos(k*Math.PI/6),eye[1],eye[2]+.005*Math.sin(k*Math.PI/6)];
      triangle(eye,p(i),p(i+1),'#202a27');
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  return g;
}

export function createFish(scene,terrain,faunaLight){
  const schools=[
    {center:[-6.55,-1.30],z:.85,n:8,r:.80,rate:.29},
    {center:[-3.0,.65],z:1.65,n:10,r:1.1,rate:-.28},
    {center:[.55,6.6],z:1.05,n:14,r:1.3,rate:.27},
    {center:[-7.8,7.3],z:1.7,n:9,r:1.5,rate:.20},
    {center:[-.2,2.1],z:3.8,n:8,r:1.6,rate:-.21}];
  const tUniform={value:0},dummy=new T.Object3D();
  const rand=(i)=>{const x=Math.sin(i*152.59+65.3)*43758.545;return x-Math.floor(x)};
  const all=schools.map((s,idx)=>{
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.7,metalness:.12});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.swimT=tUniform;
      shader.vertexShader='uniform float swimT;attribute float rhythm;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         float tail=clamp((0.05-position.x)/0.18,0.,1.);
         transformed.y+=tail*tail*.029*sin(17.*swimT+rhythm+12.*position.x);`);
    };
    faunaLight?.bind(mat,'fish');
    const g=reefFish(idx%2);
    const fish=new T.InstancedMesh(g,mat,s.n); fish.frustumCulled=false;
    const phases=Float32Array.from({length:s.n},(_,i)=>rand(i+idx*89)*6.28);
    g.setAttribute('rhythm',new T.InstancedBufferAttribute(phases,1));scene.add(fish);
    const positions=Array.from(phases,()=>new T.Vector3());
    return {s,fish,idx,phases,positions};
  });
  function update(t,eye,calmness=0){
    tUniform.value=t;
    const avoid=0.75-0.40*Math.max(0,Math.min(1,calmness));
    for(const {s,fish,idx,phases,positions} of all) for(let i=0;i<s.n;i++){
      const a=t*s.rate+idx*.9+phases[i]*.39;
      const radial=s.r*(.72+.53*rand(i+24));
      let x=s.center[0]+radial*Math.cos(a),y=s.center[1]+radial*.79*Math.sin(a);
      let z=terrain.height(x,y)+s.z+rand(i+11)*.42+Math.sin(t*1.4+phases[i])*.055;
      const d=Math.hypot(x-eye.x,y-eye.y,z-eye.z);
      if(d<avoid&&d>.001){const f=(avoid-d)/d;x+=(x-eye.x)*f;y+=(y-eye.y)*f;z+=(z-eye.z)*f}
      const p=positions[i];
      const yaw=Math.atan2(.79*Math.cos(a)*Math.sign(s.rate),-Math.sin(a)*Math.sign(s.rate));
      dummy.rotation.set(0,Math.max(-.32,Math.min(.32,-(z-p.z)*6)),yaw,'ZYX');
      dummy.position.set(x,y,z);p.copy(dummy.position);
      dummy.scale.setScalar(.73+rand(i+7)*.56);dummy.updateMatrix();
      fish.setMatrixAt(i,dummy.matrix);
      if(i===s.n-1)fish.instanceMatrix.needsUpdate=true;
    }
  }
  return {update,setVisible(v){for(const {fish} of all)fish.visible=!!v;},count:schools.reduce((sum,s)=>sum+s.n,0)};
}

