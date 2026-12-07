// Resident herring gulls use the gravel, a measured bench and the Seine. Their
// movement is local to this reach. The birds and their timings are reconstructed.
import {restingGull} from './anacapa-west-point.mjs';
import {framePoint} from './ten-trail-scenes-geometry.mjs';
import {WATER} from './cygnes-bank.mjs';

function wing(T,sign){
  // Broad inner wing, tapered primaries, black tips with small white mirrors.
  const rows=[
    [.065,.055,-.115,.110],[.185,.112,-.169,.145],[.342,.133,-.206,.134],
    [.484,.109,-.223,.093],[.582,.059,-.264,.015],[.661,.024,-.267,-.087],
    [.705,-.014,-.241,-.186]
  ];
  const xyz=[],rgb=[],rest=[],tri=[],color=new T.Color();
  for(const [i,[span,h,back,front]] of rows.entries()){
    for(const [j,t] of [0,.24,.54,1].entries()){
      xyz.push(sign*span,h+.022*Math.sin(t*Math.PI),back+(front-back)*t);
      color.setHex(i<3?(j===0?0xc8c9bd:0x89919b):i===3?(j===0?0xe1e1d1:0x8a929c):
        i===5&&j===1?0xdadcd0:i===6?0xd6d8cc:0x343c45);
      rgb.push(color.r,color.g,color.b);rest.push(span,h+.022*Math.sin(t*Math.PI));
      if(i&&j){const a=i*4+j;tri.push(a-5,a-1,a,a-5,a,a-4);}
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(tri);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));mesh.position.y=.256;
  function articulate(angle){
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=rest[i*2]-.065,y=rest[i*2+1],a=angle*(.67+Math.min(1,x*2)*.33);
      p.setX(i,sign*(.065+x*Math.cos(a)-y*Math.sin(a)));p.setY(i,x*Math.sin(a)+y*Math.cos(a));
    }
    p.needsUpdate=true;
  }
  return {mesh,articulate};
}
export function riverGulls(ctx,banks){
  const {T}=ctx;
  function at(s,side,height){const p=framePoint(ctx.frame(s),side);if(height!=null)p[1]=height;return new T.Vector3(...p);}
  // Upper edge of the surveyed island. A ring touches its actual 0.95 m top bar.
  function edge(s,side){
    let lo=0,hi=23;
    for(let i=0;i<18;i++){const m=(lo+hi)/2,p=at(s,side*m);if(banks.insideRail(p.x,p.z,0))lo=m;else hi=m;}
    const p=at(s,side*lo);p.y=banks.heights(p.x,p.z)+.974;return p;
  }
  const positions=[
    {s:163,side:1,perch:at(163.32,3.75),lift:.866,delay:0},
    {s:178,side:-1,perch:at(178.3,-2.05),lift:0,delay:15.8},
    {s:196,side:-1,perch:edge(196,-1),lift:0,delay:31.4}
  ];
  const group=new T.Group();group.name='Goélands argentés · allée et Seine';ctx.root.add(group);
  const fixtures=positions.map(({s,side,perch,lift,delay},i)=>{
    perch.y+=lift;
    const rail=edge(s,side),roadBird=i===1,flightTime=roadBird?9.1:6.4;
    const nearWater=at(s+(roadBird?27:12),side*30,WATER+.11);
    // The gravel bird takes a few running wingbeats down the open allée before
    // clearing the rail. The two waterside birds have direct takeoff clearance.
    const outbound=roadBird?[perch,at(s+2.5,-1.65,perch.y+.43),at(s+7.9,-1.73,perch.y+1.49),
      at(s+12.4,-3.5,perch.y+2.05),at(s+18.8,-10.4,rail.y+1.65),
      at(s+24,-21.7,rail.y-.32),nearWater]:[perch,at(s+1.5,side*(i===2?12:5),perch.y+1.1),
      at(s+7,side*18,rail.y+1.15),at(s+15,side*25,rail.y-1.2),nearWater];
    const curve=new T.CatmullRomCurve3(outbound,false,'centripetal');
    const back=new T.CatmullRomCurve3([nearWater,at(s+18,side*36,WATER+1.8),at(s+28,side*25,rail.y-1.05),
      at(s+9,side*13,rail.y+1.35),at(s+2,side*(i===2?11:5),perch.y+.90),perch],false,'centripetal');
    const bird=restingGull(T,true);bird.name='Goéland argenté';const wings=[wing(T,-1),wing(T,1)];
    const root=new T.Group();root.add(bird,...wings.map(w=>w.mesh));root.scale.setScalar(.94+.045*i);group.add(root);
    const ring=new T.Mesh(new T.RingGeometry(.93,1,40),new T.MeshBasicMaterial({color:0xa1bfbd,transparent:true,depthWrite:false,side:T.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.position.copy(nearWater);ring.position.y=WATER+.055;group.add(ring);
    for(const m of [bird,ring,...wings.map(w=>w.mesh)])ctx.resources.push(m.geometry,m.material);
    return {s,side,perch,delay,nearWater,flightTime,curve,back,root,bird,wings,ring,depart:null,landed:-Infinity};
  });
  const p=new T.Vector3(),tan=new T.Vector3(),scale=T.MathUtils.smoothstep;
  return function update({foot,elapsed=0,zoom=4}){
    group.visible=zoom<165&&Math.hypot(foot[0]-fixtures[1].perch.x,foot[2]-fixtures[1].perch.z)<135;
    if(!group.visible)return;
    for(const [i,f] of fixtures.entries()){
      const {s,perch,nearWater,flightTime,curve,back,root,bird,wings,ring}=f;
      const dist=Math.hypot(foot[0]-perch.x,foot[2]-perch.z);
      // A passing footstep nearby can start an otherwise unhurried departure.
      // Resting out of reach leaves time to inspect the folded wings and feet.
      if(f.depart===null&&elapsed-f.landed>24&&((dist<3.7&&i===1)||(dist<2.1&&i!==1)||
        (elapsed+f.delay)%83<.6))f.depart=elapsed;
      let age=f.depart===null?-1:elapsed-f.depart;
      if(age>=40){f.depart=null;f.landed=elapsed;age=-1;}
      const airborne=age>=0&&(age<flightTime||age>31.5);
      root.position.copy(perch);root.rotation.set(0,ctx.frame(s).yaw+f.side*(1.5+.22*Math.sin(elapsed*.82+i)),0,'YXZ');
      bird.morphTargetInfluences[0]=age<0?scale(Math.sin(elapsed*.67+i),.35,.83):0;
      bird.scale.set(1,1,1);bird.position.y=0;
      wings.forEach(w=>w.mesh.visible=airborne);ring.visible=false;
      if(age<0)continue;
      if(airborne){
        const out=age<flightTime,u=out?age/flightTime:(age-31.5)/8.5,c=out?curve:back;
        c.getPointAt(u,p);c.getTangentAt(u,tan);root.position.copy(p);root.rotation.y=Math.atan2(tan.x,tan.z);
        root.rotation.z=.12*Math.sin(u*Math.PI*2)*f.side;root.rotation.x=-Math.asin(T.MathUtils.clamp(tan.y,-.39,.39));
        const tuck=Math.min(1,Math.max(.06,u*12),Math.max(.06,(1-u)*15));
        bird.scale.y=1-.19*tuck;bird.position.y=.035*tuck;
        for(const w of wings){w.mesh.scale.set(tuck,tuck,tuck);w.articulate(tuck*(.075+Math.sin(age*12+i)*(.16+.65*(1-scale(u,.16,.55)))));}
      }else{
        const t=age-flightTime;root.position.copy(nearWater);root.position.y=WATER-.085+.035*Math.sin(t*2.3);
        root.rotation.y+=.32*Math.sin(t*.31);root.rotation.z=.046*Math.sin(t*1.27);
        const swell=t%4.8;ring.visible=swell<3.8;ring.scale.setScalar(.30+swell*.38);ring.material.opacity=.29*(1-swell/4.8);
      }
    }
  };
}
