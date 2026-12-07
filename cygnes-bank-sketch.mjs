import {GLTFLoader} from './assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js';
import {field} from './cygnes-field.mjs';
import {beam,box,framePoint,randomSequence,surface,tube} from './ten-trail-scenes-geometry.mjs';
import {trailSun} from './trail-sky.mjs';

const visitorUrl=new URL('./assets/national-trails/anacapa-crossing/point-visitor.glb',import.meta.url).href;

// The sheet is an unfinished interpretation of the registered façades seen from
// this spot. Select the far shore in the painter’s frame and project its roofs.
function paintBank(T,origin,bearing,sample) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=356;
  const c=canvas.getContext('2d'),rnd=randomSequence(72134),co=Math.cos(bearing),si=Math.sin(bearing);
  c.fillStyle='#e6ddc5';c.fillRect(0,0,512,356);
  function stroke(points,fill,outline){
    c.beginPath();c.moveTo(...points[0]);
    for(const p of points.slice(1))c.lineTo(...p);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(outline){c.strokeStyle=outline;c.stroke();}
  }
  c.save();c.beginPath();c.rect(21,19,470,315);c.clip();
  const wash=c.createLinearGradient(0,55,0,252);
  wash.addColorStop(0,'rgba(144,176,181,.02)');wash.addColorStop(.75,'rgba(146,170,175,.47)');wash.addColorStop(1,'rgba(208,195,163,.12)');
  c.fillStyle=wash;c.fillRect(25,37,452,230);
  const focal=532, horizon=213;
  function project(x,y,z) {
    const dx=x-origin[0],dz=z-origin[2],depth=dx*si+dz*co;
    return {x:256+focal*(-dx*co+dz*si)/depth,y:horizon-focal*(y-origin[1])/depth,depth};
  }
  const faces=[];
  for(const [ring,base,height] of field.buildings){
    const pts=ring.slice(0,-1),centre=pts.reduce((a,p)=>[a[0]+p[0]/pts.length,a[1]+p[1]/pts.length],[0,0]);
    const middle=project(centre[0],base,centre[1]);
    if(middle.depth<52||middle.depth>550||middle.x< -160||middle.x>668)continue;
    const eave=base+height-(height>35?.3:Math.min(height*.12,2.6));
    for(let i=0;i<pts.length;i++){
      const [x,z]=pts[i],[xx,zz]=pts[(i+1)%pts.length];
      const start=project(x,base,z),end=project(xx,base,zz);
      if(Math.min(start.depth,end.depth)<45)continue;
      const top=project(x,eave,z), far=project(xx,eave,zz);
      const roofA=project(x,base+height,z),roofB=project(xx,base+height,zz);
      faces.push({start,end,top,far,roofA,roofB,depth:(start.depth+end.depth)*.5,shade:rnd(),length:Math.hypot(xx-x,zz-z),height:eave-base});
    }
  }
  faces.sort((a,b)=>b.depth-a.depth);
  const pt=p=>[p.x,p.y];
  for(const f of faces){
    const {start:a,end:b,top:e,far:h,roofA:r,roofB:s,shade}=f;
    c.lineWidth=.75;
    stroke([pt(a),pt(b),pt(h),pt(e)],shade>.55?'#a9987e':'#cbbb9b','rgba(76,76,69,.33)');
    stroke([pt(e),pt(h),pt(s),pt(r)],'#75777a',null);
    stroke([pt(r),pt(s)],null,'rgba(60,63,65,.82)');
    if(shade>.72 && Math.abs(r.x-s.x)>14){
      c.lineWidth=.6;stroke([[r.x-1,r.y+.6],[s.x+(rnd()-.5)*3,s.y+1.6]],null,'rgba(70,69,63,.58)');
    }
    const cols=Math.min(21,Math.floor(f.length/4)),floors=Math.min(16,Math.floor(f.height/3.5));
    c.strokeStyle='rgba(57,65,69,.82)';c.lineWidth=1.9;
    for(let k=1;k<=cols;k++)for(let j=1;j<floors;j++){
      const u=k/(cols+1),v=j/(floors+.2),x=a.x+(b.x-a.x)*u;
      if(x<30||x>475||rnd()<.28)continue;
      const y=a.y+(b.y-a.y)*u+((e.y-a.y)*(1-u)+(h.y-b.y)*u)*v;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+.3,y+Math.min(4.6,580/f.depth));c.stroke();
    }
  }
  for(const [x,z,height] of field.trees){
    const top=project(x,sample(x,z)+height*.72,z);
    if(top.depth<90||top.depth>139||top.x<24||top.x>477)continue;
    const size=Math.min(12,focal*height*.21/top.depth);
    const hidden=faces.some(f=>f.depth+5<top.depth&&top.x>Math.min(f.start.x,f.end.x)&&top.x<Math.max(f.start.x,f.end.x)&&top.y>Math.max(f.top.y,f.far.y)&&top.y<Math.min(f.start.y,f.end.y));
    if(hidden)continue;
    c.strokeStyle='#777764';c.lineWidth=1.1;c.beginPath();c.moveTo(top.x,top.y);c.lineTo(top.x-1,top.y+size*2.7);c.stroke();
    for(let j=0;j<9;j++){c.fillStyle=j%2?'rgba(98,114,78,.53)':'rgba(132,142,94,.58)';
      c.beginPath();c.ellipse(top.x+(rnd()-.5)*size,top.y+(rnd()-.5)*size,size*(.27+rnd()*.36),size*(.35+rnd()*.47),rnd()*.5,0,Math.PI*2);c.fill();}
  }
  // Transparent river wash and pencil strokes break off before the paper margins.
  stroke([[23,232],[119,229],[255,225],[436,225],[479,230],[471,235],[32,242]],'#a59379',null);
  // Broken strokes lose their pigment toward the edge of the study; the river
  // is built up in washes rather than filled with an opaque polygon.
  for(let row=0;row<19;row++){
    const y=236+row*3.6,curve=Math.sin(row*.31),left=25+(row%3)*3+rnd()*12+Math.max(0,row-13)*8;
    const right=471-rnd()*12-Math.max(0,row-11)*7;
    const points=[],lower=[];
    for(let i=0;i<=22;i++){
      const x=left+(right-left)*i/22, drift=2.2*Math.sin(x*.016+curve)+rnd()*1.9;
      points.push([x,y+drift]);lower.push([x+rnd()*2,y+4.9+drift+rnd()*2]);
    }
    stroke([...points,...lower.reverse()],'rgba('+(row%4?'75,129,133,.48':'118,149,144,.55')+')',null);
  }
  for(let j=0;j<9;j++){
    const y=236+rnd()*60,x=34+rnd()*353;
    c.lineWidth=.7+rnd()*1.5;stroke([[x,y],[x+5+rnd()*10,y+.4],[x+18+rnd()*15,y-.3]],null,'rgba(238,226,195,.68)');
  }
  for(let i=0;i<86;i++){const x=28+rnd()*429,y=241+rnd()*53;
    c.lineWidth=.42+rnd();stroke([[x,y],[x+4+rnd()*23,y-.3-rnd()]],null,i%4?'rgba(66,107,112,.29)':'rgba(239,231,205,.6)');}
  c.restore();
  for(let i=0;i<9600;i++){
    c.fillStyle=i%3?'rgba(96,83,62,.060)':'rgba(251,245,226,.24)';c.fillRect(rnd()*512,rnd()*356,.55+rnd(),.65+rnd());
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}

export function bankSketch(ctx) {
  const {T}=ctx,frame=ctx.frame(141),standing=framePoint(frame,4.45);
  // The work surface is turned away from the upstream approach, toward an open
  // view across the channel. The easel and artist are simulated visitors.
  const subject=frame.yaw+1.98,yaw=subject+.23,c=Math.cos(yaw),s=Math.sin(yaw);
  const p=(x,y,z)=>[standing[0]+x*c+z*s,standing[1]+y,standing[2]-x*s+z*c];
  const drawing=ctx.batch('Étude de la berge · chevalet de campagne',165);
  const baton=(a,b,width,depth,tint,kind=surface.plank)=>beam(drawing,p(...a),p(...b),width,depth,tint,kind);
  const panel=(points,tint,kind)=>drawing.face(...points.map(args=>p(...args)),tint,kind);
  const wood=0xa2774a,endGrain=0x805d3c,brass=0x88744e,iron=0x555b56;
  const bottom=.97,top=1.62,half=.445;
  const zAt=y=>.04+(y-bottom)*.12;
  for(const side of [-1,1]){
    baton([side*.37,.01,-.25],[side*.25,1.17,.22],.048,.046,wood);
    baton([side*.18,.43,.08],[side*.05,1.65,.15],.043,.039,endGrain);
  }
  baton([.01,.005,.49],[0,1.22,.12],.052,.044,wood);
  baton([-.30,.66,-.12],[.30,.66,-.12],.062,.045,endGrain);
  baton([-.48,bottom-.025,zAt(bottom)-.025],[.48,bottom-.025,zAt(bottom)-.025],.092,.046,wood);
  baton([0,.73,.12],[0,.96,.14],.052,.054,endGrain);
  baton([0,1.62,.18],[0,1.76,.19],.052,.054,endGrain);
  const corners=[[-half,bottom,zAt(bottom)],[half,bottom,zAt(bottom)],[half,top,zAt(top)],[-half,top,zAt(top)]];
  panel(corners.map(([x,y,z])=>[x,y,z+.027]),0xaf926e,surface.plank);
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4];
    baton([a[0],a[1],a[2]+.043],[b[0],b[1],b[2]+.043],.035,.032,wood);
  }

  for(const x of [-.30,.28]){
    box(drawing,p(x,top-.014,zAt(top)-.018),.058,.034,.027,yaw,iron,surface.iron);
    baton([x-.020,top+.004,zAt(top)-.012],[x-.011,top+.040,zAt(top)-.009],.005,.005,brass,surface.iron);
    baton([x-.011,top+.040,zAt(top)-.009],[x+.013,top+.040,zAt(top)-.009],.005,.005,brass,surface.iron);
  }
  // A tied reserve roll and a flat carrying case lie against the rear leg.
  const rollA=p(.27,.08,.30),rollB=p(.32,.72,.16);
  tube(drawing,rollA,rollB,.047,.047,0xcfbf9e,surface.wall,12);
  for(const t of [.30,.70]){
    const at=h=>rollA.map((v,j)=>v+(rollB[j]-v)*h);
    tube(drawing,at(t-.013),at(t+.013),.049,.049,0x72634d,surface.plank,12);
  }
  box(drawing,p(.43,.005,.23),.40,.12,.24,yaw+.17,0x6c5946,surface.plank);
  baton([.32,.12,.24],[.54,.12,.24],.025,.035,0x443e34);
  const artist=p(-.285,0,-.385);
  ctx.block(standing[0],standing[2],.36);ctx.block(artist[0],artist[2],.25);
  const actor=new T.Group();actor.position.fromArray(artist);actor.rotation.y=yaw+.22;ctx.root.add(actor);
  const paperGroup=new T.Group();paperGroup.position.fromArray(standing);paperGroup.rotation.y=yaw;ctx.root.add(paperGroup);
  const own=[];
  function add(group,geometry,material){
    own.push(geometry,material);const mesh=new T.Mesh(geometry,material);group.add(mesh);return mesh;
  }
  const paperGeo=new T.PlaneGeometry(half*2,Math.hypot(top-bottom,zAt(top)-zAt(bottom)));
  const paperMat=new T.MeshBasicMaterial({color:0xfff8e9});
  // The rear stretcher presents only its back face. Inner braces must never
  // imprint a stray diagonal on the drawing at glancing viewing angles.
  const rail=new T.BufferGeometry(),ends=[[-.41,1.012],[-.397,.991],[.412,1.566],[.398,1.588]];
  rail.setAttribute('position',new T.Float32BufferAttribute(ends.flatMap(([x,y])=>[x,y,zAt(y)+.044]),3));
  rail.setIndex([0,1,2,0,2,3]);rail.computeVertexNormals();
  add(paperGroup,rail,new T.MeshLambertMaterial({color:0x88683f,side:T.FrontSide}));
  const paper=add(paperGroup,paperGeo,paperMat);paper.rotation.set(-Math.atan(.12),Math.PI,0,'YXZ');
  paper.position.set(0,(top+bottom)*.5,zAt((top+bottom)*.5)-.008);
  const felt=new T.MeshLambertMaterial({color:0x42454d,side:T.DoubleSide});
  const cap=add(actor,new T.LatheGeometry([[.012,.035],[.08,.034],[.11,.014],[.117,.001],[.104,-.017],[.081,-.025]].map(([x,y])=>new T.Vector2(x,y)),26),felt);
  cap.position.set(-.01,1.67,-.044);cap.scale.z=1.07;cap.rotation.z=.11;
  const tray=add(actor,new T.CylinderGeometry(.105,.105,.011,16),new T.MeshLambertMaterial({color:0x997b57}));tray.scale.z=.72;
  const paintColors=[0xb39a66,0x8a9895,0x596b6b,0xb9a594];
  for(let i=0;i<4;i++){
    const d=add(tray,new T.SphereGeometry(.016,7,4),new T.MeshLambertMaterial({color:paintColors[i]}));
    d.position.set((i-1.5)*.036,.008,.010+Math.sin(i)*.034);d.scale.set(1,.23,.85);
  }
  const brush=new T.Group();actor.add(brush);
  const shaft=add(brush,new T.CylinderGeometry(.003,.005,.209,7),new T.MeshLambertMaterial({color:0x876044}));
  shaft.rotation.x=Math.PI/2;shaft.position.z=.077;
  const tuft=add(brush,new T.ConeGeometry(.006,.026,6),new T.MeshLambertMaterial({color:0x58483b}));
  tuft.rotation.x=Math.PI/2;tuft.position.z=.192;
  const shadow=ctx.batch('Chevalet et peintre · ombres au sol',95,true),sun=trailSun(T,'cygnes');
  function shade(a,b,width){
    const ground=[a,b].map(v=>[v[0]-(v[1]-standing[1])*sun.x/sun.y,standing[1]+.047,v[2]-(v[1]-standing[1])*sun.z/sun.y]);
    const dx=ground[1][0]-ground[0][0],dz=ground[1][2]-ground[0][2],length=Math.hypot(dx,dz)||1,ix=dz/length*width,iz=-dx/length*width;
    const edges=ground.flatMap(([x,y,z])=>[[x+ix,y,z+iz],[x-ix,y,z-iz]]);
    shadow.face(edges[0],edges[1],edges[3],edges[2],0x847c65,surface.gravel);
  }
  shade(p(-.37,.01,-.25),p(-.25,1.17,.10),.024);shade(p(.37,.01,-.25),p(.25,1.17,.10),.024);
  shade(p(.0,.005,.49),p(0,1.30,.12),.025);
  function groundShadow(points,alpha){
    const ids=points.map(v=>shadow.vertex([v[0]-(v[1]-standing[1])*sun.x/sun.y,standing[1]+.049,v[2]-(v[1]-standing[1])*sun.z/sun.y],0x665f4c,surface.gravel,0,0,alpha));
    for(let i=2;i<ids.length;i++)shadow.triangle(ids[0],ids[i-1],ids[i]);
  }
  groundShadow(corners.map(a=>p(...a)),.45);
  const sunLength=Math.hypot(sun.x,sun.z),across=[sun.z/sunLength,-sun.x/sunLength];
  const profile=[[.03,.105],[.52,.14],[.76,.155],[1.12,.23],[1.39,.21],[1.49,.11],[1.64,.106],[1.68,.04]];
  const bodyEdge=(h,w)=>[artist[0]+across[0]*w,standing[1]+h,artist[2]+across[1]*w];
  groundShadow([...profile.map(([h,w])=>bodyEdge(h,w)),...profile.slice().reverse().map(([h,w])=>bodyEdge(h,-w))],.39);
  let body=null,loading=false,dead=false,retryAt=0;
  async function loadBody(){
    loading=true;
    try{
      const model=await new GLTFLoader().loadAsync(visitorUrl),source=model.scene.getObjectByName('Photographer');
      if(dead){source.geometry.dispose();source.material.dispose();return;}
      const g=source.geometry,tint=g.attributes.color,v=new T.Color(),pos=g.attributes.position;
      for(let i=0;i<pos.count;i++){
        const y=pos.getY(i);v.fromBufferAttribute(tint,i);
        if(y>.78&&y<1.46&&v.r>1.30*v.b){
          const luminance=.60+.58*Math.max(v.r,v.g);v.setHex(0x7f8896).multiplyScalar(luminance);tint.setXYZ(i,v.r,v.g,v.b);
        }
      }
      body=add(actor,g,source.material);body.updateMorphTargets();
    }catch{retryAt=performance.now()+15000;}finally{loading=false;}
  }
  ctx.resources.push({dispose(){dead=true;actor.removeFromParent();paperGroup.removeFromParent();for(const r of new Set(own))r.dispose();}});
  return function update({foot,elapsed=0,zoom=4}){
    const d=Math.hypot(foot[0]-standing[0],foot[2]-standing[2]),near=d<95&&zoom<165;
    if(near&&!paperMat.map){
      const map=paintBank(T,[artist[0],standing[1]+1.58,artist[2]],subject,ctx.sample);
      own.push(map);paperMat.map=map;paperMat.needsUpdate=true;
    }
    if(near&&!body&&!loading&&performance.now()>retryAt)loadBody();
    paperGroup.visible=near;actor.visible=Boolean(near&&body);
    if(!actor.visible)return;
    const cycle=elapsed%13.1;
    const t=cycle<8.2 ? .64+.18*Math.sin(cycle*2.4) : .64-.53*Math.sin((cycle-8.2)*Math.PI/4.9);
    body.morphTargetInfluences[0]=1-Math.abs(2*t-1);body.morphTargetInfluences[1]=Math.max(0,2*t-1);
    const y=.94+.54*t,z=.223+.105*(1-Math.abs(2*t-1))-.017*t;
    brush.position.set(.063,y+.011,z+.010);brush.rotation.x=.04*Math.sin(cycle*2.4);
    tray.position.set(-.096,y-.047,z+.006);tray.rotation.z=-.15;
  };
}
