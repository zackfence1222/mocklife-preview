// Short-period swell at a registered waterline. Local shape and wave timing are illustrative.
const period=8.4;
export function swellPhase(seconds){
  const t=seconds+2.4,cycle=Math.floor(t/period),fraction=t/period-cycle;
  return {cycle,fraction,phase:fraction>=.37&&fraction<.55?'break':fraction>=.74&&fraction<.98?'ebb':null};
}

export function makeReefSwell(T,scene,step,ground=()=>0){
  const [x,,z]=step.aim.point,[nx,nz]=step.shoreNormal;
  const waterLevel=step.waterLevelM??0;
  function shelfHeight(side,shoreward){
    const terrain=ground(x+side*nz+shoreward*nx,z-side*nx+shoreward*nz);
    return Number.isFinite(terrain)?Math.max(0,terrain-waterLevel):0;
  }
  const group=new T.Group();
  group.name='Wave breaking and retreating on the registered rock shelf';
  group.position.set(x,waterLevel,z);group.rotation.y=Math.atan2(nx,nz);scene.add(group);
  const stone=new T.MeshStandardMaterial({color:0xffffff,roughness:.77,flatShading:true,vertexColors:true});
  const rockShape=new T.IcosahedronGeometry(1,2),positions=rockShape.getAttribute('position'),colors=[];
  const underwater=new T.Color(0x303d3e),dry=new T.Color(0x626158),tone=new T.Color();
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const joint=.085*Math.sin(x*7.5+z*6)+.045*Math.cos(z*11-x*5);
    const height=Math.min(y*(1.02+joint),.58+.17*x-.11*z+joint);
    positions.setXYZ(i,x*(1+joint),height,z*(1+.5*joint));
    tone.copy(underwater).lerp(dry,Math.max(0,Math.min(1,(height+.08)*1.6))).multiplyScalar(.95+joint*.7);
    colors.push(tone.r,tone.g,tone.b);
  }
  rockShape.setAttribute('color',new T.Float32BufferAttribute(colors,3));rockShape.computeVertexNormals();
  const rocks=new T.InstancedMesh(rockShape,stone,8),o=new T.Object3D();
  const ledges=[[-4.6,1.1,3.5,1.16,1.9],[-1.6,.4,2.15,1.0,1.8],[1.72,.8,2.68,.89,1.9],[4.1,2.1,2.75,1.14,1.6],[-6.5,2.8,2.6,.78,1.9],[.3,3.1,2.7,1.33,2.3],[6.5,-.8,1.55,.62,1.2],[3.6,-1.7,1.28,.53,1.45]];
  ledges.forEach(([east,south,w,h,d],i)=>{
    o.position.set(east,shelfHeight(east,south)-.18,south);o.scale.set(w,h,d);
    o.rotation.set(i*.085,i*.78,Math.cos(i)*.14);o.updateMatrix();rocks.setMatrixAt(i,o.matrix);
    rocks.setColorAt(i,new T.Color().setScalar(.75+(i%4)*.08));
  });
  group.add(rocks);
  const geom=new T.PlaneGeometry(32,24,40,32);
  geom.rotateX(-Math.PI/2);
  const vertices=geom.getAttribute('position');
  // A local DEM need not put intertidal rocks exactly at zero. Register the
  // thin wash to the real rendered shelf so the crest does not pass beneath it.
  for(let i=0;i<vertices.count;i++)vertices.setY(i,shelfHeight(vertices.getX(i),vertices.getZ(i)));
  geom.computeBoundingSphere();
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{phase:{value:0}},
    vertexShader:`
      uniform float phase; varying vec2 water; varying float lift; varying float flooded;
      void main(){
        vec3 p=position;water=p.xz;
        float tongue=.52*sin(.59*p.x)+.37*sin(1.37*p.x)+.28*cos(.27*p.x);
        flooded=1.-smoothstep(1.05,2.15,p.y);
        float advancing=mix(-10.,2.5,smoothstep(0.,.54,phase))-4.0*smoothstep(.58,.95,phase);
        float cross=p.z-advancing-tongue;float crest=exp(-cross*cross/4.4);
        lift=crest*(1.-smoothstep(.59,.85,phase));
        p.y+=.055+1.15*lift+.025*sin(.9*p.x+phase*6.283);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float phase; varying vec2 water; varying float lift; varying float flooded;
      float hash(vec2 p){return fract(sin(dot(p,vec2(37.7,23.9)))*1291.37);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      void main(){
        vec2 p=water;
        float envelope=(1.-smoothstep(8.,15.,abs(p.x)))*(1.-smoothstep(7.,11.5,abs(p.y)));
        float between=1.-smoothstep(.1,1.65,abs(p.y+.75+1.3*sin(.38*p.x)));
        float draining=smoothstep(.47,.56,phase)*(1.-smoothstep(.57,.89,phase))*between;
        float streak=noise(p*vec2(.8,1.8)+vec2(0.,-phase*5.1));
        float bubbles=noise(p*vec2(3.,4.7)+vec2(phase*.8,-phase*4.8));
        // Narrow, broken remnants of the previous wash remain behind the crest.
        // They drift seaward as the fresh sheet drains off the dark rock lip.
        float backwash=1.-smoothstep(.16,.9,abs(p.y-mix(1.1,-4.8,phase)+.8*sin(.6*p.x+2.*phase)+1.6*streak));
        backwash*=smoothstep(.47,.65,phase)*(1.-smoothstep(.77,1.,phase));
        float foam=smoothstep(.10,.82,lift*(.47+.70*streak)+.70*draining+.32*backwash)*(.56+.44*bubbles);
        float alpha=envelope*flooded*(foam*.93+lift*.23+.11*backwash);
        if(alpha<.025)discard;
        vec3 col=mix(vec3(.075,.24,.26),vec3(.78,.85,.81),smoothstep(.08,.83,foam));
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`});
  const water=new T.Mesh(geom,mat);group.add(water);
  const point=[x,waterLevel+1.04,z];
  return {tick(seconds,foot,zoom){
    group.visible=zoom<1400&&Math.hypot(x-foot[0],z-foot[2])<1250;
    const state=swellPhase(seconds);mat.uniforms.phase.value=state.fraction;
    const range=Math.hypot(x-foot[0],waterLevel-foot[1],z-foot[2]);
    const crest=Math.max(0,1-Math.abs(state.fraction-.47)/.20);
    return {id:step.id,cycle:state.cycle,phase:state.phase,point:group.visible?point:null,
      surf:range<150?{bearing:Math.atan2(x-foot[0],z-foot[2]),rangeM:range,focus:crest*.42*(1-range/150)}:null};
  },dispose(){scene.remove(group);rocks.dispose();stone.dispose();rockShape.dispose();mat.dispose();geom.dispose();}};
}
