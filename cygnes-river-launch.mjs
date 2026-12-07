// Simulated passenger launch. Distances are metres in the registered east/up/south frame.
import {Batch,beam,tube,box} from './ten-trail-scenes-geometry.mjs';
import {WATER} from './cygnes-bank.mjs';

const speedMps=3.45, nearEnd=-58, farEnd=897, outward=-33, inward=47;
const radius=(inward-outward)/2, middle=(inward+outward)/2, straight=farEnd-nearEnd, bend=Math.PI*radius;
const circuit=2*(straight+bend), start=64-nearEnd;
export const launchCircuitSeconds=circuit/speedMps;

// Two tangential half-circles outside the island. Arc length is the parameter,
// so speed and heading remain continuous across the four joins, including the loop seam.
export function launchCourse(frame) {
  const a=frame(25),z=frame(730),l=Math.hypot(z.x-a.x,z.z-a.z);
  const ax=(z.x-a.x)/l,az=(z.z-a.z)/l;
  return function position(seconds,out={}) {
    let d=((seconds*speedMps+start)%circuit+circuit)%circuit,s,t,ds,dt;
    if(d<straight){s=nearEnd+d;t=outward;ds=1;dt=0;}
    else if((d-=straight)<bend){const u=d/radius;ds=Math.cos(u);dt=Math.sin(u);s=farEnd+radius*dt;t=middle-radius*ds;}
    else if((d-=bend)<straight){s=farEnd-d;t=inward;ds=-1;dt=0;}
    else{const u=(d-straight)/radius;ds=-Math.cos(u);dt=-Math.sin(u);s=nearEnd+radius*dt;t=middle-radius*ds;}
    out.x=a.x+(s-25)*ax+t*az;out.z=a.z+(s-25)*az-t*ax;
    out.dx=ds*ax+dt*az;out.dz=ds*az-dt*ax;
    return out;
  };
}

function buildLaunch(T){
  const b=new Batch(), body=0, glass=1, wood=2;
  // Loft symmetrical sections from stern to stem. Sheer rises, chines draw
  // together and the topsides flare at the rounded bow. All deck faces are solid.
  const stations=[[-9.1,1.10,.81],[-8.93,1.65,.83],[-8.46,2.04,.84],[-7.6,2.17,.85],
    [-5.2,2.24,.86],[-2,2.27,.88],[1.8,2.27,.90],[4.7,2.19,.94],[6.45,1.97,1.0],
    [7.60,1.60,1.12],[8.55,1.09,1.23],[9.2,.57,1.31],[9.49,.23,1.34],[9.55,.035,1.34]];
  let prev;
  for(const [z,w,h] of stations){
    const col=[0x384b50,0x284450,0xb3bfc0,0x344850,0xe0dace,0xa28f73];
    const half=[[.51,-.64],[.84,-.34],[.984,.19],[1.002,.265],[1.015,.35],[1,h-.08],[.965,h]];
    const row=half.map(([f,y])=>[f*w,y,z]);const mirror=(p,sign)=>[p[0]*sign,p[1],p[2]];
    if(prev)for(const sign of [-1,1]){
      for(let k=1;k<row.length;k++){
        const m=(r,i)=>mirror(r[i],sign);
        b.face(m(prev,k-1),m(row,k-1),m(row,k),m(prev,k),col[k-1],body);
      }
      b.face(mirror(prev.at(-1),sign),mirror(row.at(-1),sign),[0,h+.015,z],[0,prev.at(-1)[1]+.015,prev[0][2]],0x9e8870,wood);
    }
    if(z===stations[0][0]||z===stations.at(-1)[0]){
      for(let i=1;i<row.length;i++)b.face(mirror(row[i],-1),row[i],row[i-1],mirror(row[i-1],-1),col[i-1],body);
    }
    prev=row;
  }
  // A low glazed saloon: continuous angled windscreen, arched shoulders,
  // narrow roof ridge and individual window mullions. Open seating behind it.
  const cabin=[[-4.85,1.70,2.39],[-4.58,1.92,2.62],[-3.3,1.95,2.69],[-1.84,1.96,2.71],
    [-.34,1.96,2.72],[1.15,1.96,2.72],[2.6,1.94,2.70],[3.93,1.90,2.66],[5.05,1.77,2.56],[5.92,1.52,2.29],[6.58,1.32,1.72]];
  let before;
  for(const [z,w,h] of cabin){
    const row=[[w,.91,z],[w,1.30,z],[w*.97,h-.52,z],[w*.80,h-.11,z],[w*.65,h,z],[0,h+.07,z]];
    if(before)for(const sign of [-1,1]){
      const p=(r,k)=>[r[k][0]*sign,r[k][1],r[k][2]];
      for(const [i,color,kind] of [[0,0xe5e0d0,body],[1,0x50676c,glass],[2,0x8eaaad,glass],[3,0xc6d3d0,glass],[4,0xd6d6c6,body]]){
        b.face(p(before,i),p(row,i),p(row,i+1),p(before,i+1),color,kind);
      }
      for(const i of [1,2,3])beam(b,p(row,i),p(row,i+1),.065,.063,0xc6ccbe,body);
      beam(b,p(before,1),p(row,1),.046,.07,0xc1c8c0,body);
      beam(b,p(before,3),p(row,3),.055,.05,0xbabeb0,body);
    }
    if(z===cabin[0][0]||z===cabin.at(-1)[0]){
      for(let k=1;k<5;k++){
        const edge=(i,sign)=>[row[i][0]*sign,row[i][1],z];
        b.face(edge(k-1,-1),edge(k-1,1),edge(k,1),edge(k,-1),k===1?0xb1ae9d:0x799296,k===1?body:glass);
      }
      beam(b,[0,1.28,z],[0,h+.04,z],.075,.078,0xc6cbbe,body);
    }
    before=row;
  }
  // Stainless handrail follows each curved open deck; a few people are seated,
  // kept at a real seated eye height rather than billboard figures.
  for(const sign of [-1,1]){
    for(const portion of [stations.slice(0,5),stations.slice(8)]){
      let prev;
      for(const [z,w,h] of portion){
        const base=[sign*w*.90,h,z],top=[base[0],h+.76,z];
        tube(b,base,top,.025,.024,0xb5b9ae,body,5);
        if(prev){beam(b,prev,top,.046,.044,0xcbd1c4,body);beam(b,[prev[0],prev[1]-.32,prev[2]],[top[0],top[1]-.32,z],.025,.026,0xa6afa7,body);}
        prev=top;
      }
    }
  }
  function buoy(sign){
    // A torus with its open centre visible against the cabin side.
    const point=(u,v)=>[(1.94+.052*Math.cos(v))*sign,1.32+(.242+.052*Math.sin(v))*Math.cos(u),-4.15+(.242+.052*Math.sin(v))*Math.sin(u)];
    for(let i=0;i<20;i++)for(let j=0;j<6;j++){
      const a=i*Math.PI/10,z=(i+1)*Math.PI/10,v=j*Math.PI/3,w=(j+1)*Math.PI/3;
      b.face(point(a,v),point(z,v),point(z,w),point(a,w),i%5<2?0xe4daca:0xb65c38,body);
    }
  }
  for(const sign of [-1,1])buoy(sign);
  for(const z of [-7.56,-6.26]){
    box(b,[0,1.22,z],2.88,.085,.43,0,0x997755,wood);
    box(b,[0,1.26,z-.17],2.88,.31,.075,0,0x947454,wood);
  }
  // Six-sided swept contours avoid a sphere-on-cylinder silhouette for the shoulders/head.
  function person(x,z,jacket,skin,hair,lean){
    const p=(w,y,fore)=>[x+w,y,z+fore];
    for(const side of [-1,1]){
      const hip=p(.105*side,1.30,0),knee=p(.13*side,1.26,.32),foot=p(.13*side,.94,.34);
      tube(b,hip,knee,.081,.072,0x535a59,body,7);tube(b,knee,foot,.067,.05,0x535a59,body,7);
      tube(b,p(.18*side,1.73,lean),p(.245*side,1.48,.04),.070,.054,jacket,body,7);
      tube(b,p(.245*side,1.48,.04),p(.14*side,1.43,.26),.051,.040,skin,body,7);
    }
    let last;
    for(const [y,rx,rz,f,tone] of [[1.28,.157,.125,0,jacket],[1.42,.175,.133,.01,jacket],
      [1.69,.207,.12,lean,jacket],[1.78,.135,.09,lean,jacket],[1.80,.076,.065,lean,skin],
      [1.85,.094,.092,lean+.018,skin],[1.99,.111,.108,lean+.01,skin],[2.065,.077,.080,lean,hair],[2.09,.015,.016,lean,hair]]){
      const ring=Array.from({length:9},(_,k)=>p(rx*Math.sin(k*Math.PI/4),y,f+rz*Math.cos(k*Math.PI/4)));
      if(last)for(let k=0;k<8;k++)b.face(last[k],ring[k],ring[k+1],last[k+1],tone,body);
      last=ring;
    }
  }
  person(-.82,-7.45,0x945f51,0xc19378,0x59493d,.045);
  person(.62,-7.47,0x707e84,0xd6ad8d,0x635844,-.045);
  person(-.29,-6.18,0x617366,0xb58d72,0x403e38,.03);
  return b.geometry(T);
}

function launchMaterial(T){
  return new T.ShaderMaterial({side:T.DoubleSide,vertexShader:`
    attribute vec3 tint;attribute float kind;varying vec3 colour,n,w;varying float k;
    void main(){colour=tint;k=kind;w=(modelMatrix*vec4(position,1.)).xyz;
      n=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`precision highp float;
    varying vec3 colour,n,w;varying float k;
    void main(){vec3 norm=normalize(n),v=normalize(cameraPosition-w);
      if(dot(norm,v)<0.)norm=-norm;
      float sun=max(0.,dot(norm,normalize(vec3(-.56,.70,.45))));
      vec3 c=colour*(.78+.21*sun+.085*max(0.,norm.y));
      if(k>.5&&k<1.5){
        vec3 r=reflect(-v,norm);float skyline=smoothstep(.035,.17,r.y+.05*sin(18.*r.x)+.031*sin(22.*r.z));
        vec3 env=mix(vec3(.23,.32,.31),vec3(.71,.80,.81),skyline);
        c=mix(c,env,.32+.40*pow(1.-max(0.,dot(v,norm)),2.));
      }
      float mist=1.-exp(-max(0.,distance(w,cameraPosition)-120.)*.00022);
      gl_FragColor=vec4(mix(c,vec3(.71,.78,.81),mist),1.);}`});
}

function wake(T,course){
  const rows=36,cols=3,strips=[-1,1,0],points=rows*cols*strips.length;
  const g=new T.BufferGeometry(),positions=new Float32Array(points*3),uv=[],style=[],indices=[];
  const position=new T.BufferAttribute(positions,3);position.setUsage(T.DynamicDrawUsage);g.setAttribute('position',position);
  for(let k=0;k<strips.length;k++)for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const n=(k*rows+j)*cols+i;uv.push(i-1,j/(rows-1));style.push(k===2?1:0);
    if(j&&i)indices.push(n-cols-1,n-cols,n,n-cols-1,n,n-1);
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('wash',new T.Float32BufferAttribute(style,1));g.setIndex(indices);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:{seconds:{value:0}},
    vertexShader:`attribute float wash;varying float churn;varying vec2 strip,river;
      void main(){strip=uv;river=position.xz;churn=wash;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`precision highp float;uniform float seconds;varying float churn;varying vec2 strip,river;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float noise(vec2 v){vec2 p=floor(v),f=fract(v);f=f*f*(3.-2.*f);
      return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);}
    void main(){float v=strip.y,t=seconds*.24;
      float z=noise(river*.71+vec2(.22*t,-.12*t))*.65+noise(river*2.2-vec2(.16*t,.19*t))*.35;
      float drift=strip.x+.24*(z-.5),edge=1.-smoothstep(.18,.99,abs(drift));
      float tip=smoothstep(0.,.053,v),fade=pow(1.-v,1.47);
      float crest=1.-smoothstep(.06,.57,abs(drift));
      float broken=smoothstep(.16+.25*v,.76,z);float white=clamp(.18+.61*crest+.38*(z-.5),0.,1.);
      float a=edge*tip*fade*(.18+.65*broken)*mix(.94,.73,churn);
      gl_FragColor=vec4(mix(vec3(.48,.63,.61),vec3(.86,.89,.81),white),a);}`});
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=1;
  const pose={};
  function update(seconds){
    const n0=rows*cols;
    for(let k=0;k<3;k++)for(let j=0;j<rows;j++){
      const u=j/(rows-1),side=strips[k],lag=side?(-6.6+45*u):(8.5+29*u);
      course(seconds-lag/speedMps,pose);
      const base=side?side*(1.83+u*(6.2+3.1*u)):0;
      const half=side?(.14+1.65*Math.sqrt(u)):(.33+1.93*Math.sqrt(u));
      for(let i=0;i<cols;i++){
        const t=base+(i-1)*half,idx=(k*n0+j*cols+i)*3;
        positions[idx]=pose.x+t*pose.dz;positions[idx+1]=WATER+.035;positions[idx+2]=pose.z-t*pose.dx;
      }
    }
    position.needsUpdate=true;mat.uniforms.seconds.value=seconds%3600;
  }
  return {mesh,update};
}

export function riverLaunch(ctx){
  const {T}=ctx,course=launchCourse(ctx.frame),mat=launchMaterial(T);
  const boat=new T.Mesh(buildLaunch(T),mat),foam=wake(T,course),pose={};
  boat.name='Vedette de promenade · Seine';foam.mesh.name='Sillage de la vedette';
  ctx.resources.push(mat,foam.mesh.material);ctx.attach(boat,1420);ctx.attach(foam.mesh,480);
  let last=-Infinity;
  function update({elapsed=0}){
    if(elapsed===last)return;
    course(elapsed,pose);boat.position.set(pose.x,WATER+.027*Math.sin(elapsed*1.31),pose.z);
    boat.rotation.set(.008*Math.sin(elapsed*.94),Math.atan2(pose.dx,pose.dz),.013*Math.sin(elapsed*.73),'YXZ');
    foam.update(elapsed);last=elapsed;
  }
  update({elapsed:0});return update;
}
