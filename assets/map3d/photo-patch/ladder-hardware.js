import * as T from '../vendor/three.module.js';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';

// Field-reference thin aluminium rails. The established foot-contact surfaces stay fixed.
export function createLadder(parent,slope,crossSlope=0,options={}){
 const load=(file,srgb=false)=>{const t=new T.TextureLoader(options.manager).load(new URL(file,import.meta.url).href);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;};
 const color=load('aluminium-r14-color.webp',true),normal=load('aluminium-r14-normal.png'),orm=load('aluminium-r14-orm.webp');
 const metal=new T.MeshPhysicalMaterial({map:color,color:0xffffff,normalMap:normal,normalScale:new T.Vector2(.35,.35),roughnessMap:orm,metalnessMap:orm,roughness:1.2,metalness:.76,anisotropy:.42,anisotropyRotation:0,envMapIntensity:3.0});
 const oxide=metal.clone();oxide.metalness=.35;oxide.roughness=1.3;oxide.envMapIntensity=1.8;oxide.anisotropy=.20;
 const edge=metal.clone();edge.color.set(0xe8edf0);edge.roughness=.85;edge.metalness=.94;edge.envMapIntensity=2.5;edge.anisotropy=.60;
 const socket=metal.clone();socket.color.set(0xb7bfc3);socket.roughness=1.32;socket.metalness=.65;socket.anisotropy=.25;
 const boltMaterial=new T.MeshStandardMaterial({color:0xc5ced1,metalness:.96,roughness:.30,envMapIntensity:3.5});
 const snow=new T.MeshStandardMaterial({color:0xd7e5e9,roughness:.94});
 const group=new T.Group();group.name='FieldReferenceAluminiumLadderR14';parent.add(group);
 let holeCount=0;const merged={edges:[],sockets:[],bolts:[],snow:[]};
 function tilt(g,kind='rail',offset=0){const p=g.attributes.position,uv=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);uv[i*2]=kind==='tread'?(x+.3)/.6+offset:(z+1.54)/3.08+offset;uv[i*2+1]=kind==='tread'?(z/.055)%1:kind==='top'?(x%(.64)+.34)/.036:(y-.05)/.106;p.setY(i,y+slope*z+crossSlope*x);}g.setAttribute('uv',new T.BufferAttribute(uv,2));g.computeVertexNormals();return g;}
 function add(name,g,mat=metal){const m=new T.Mesh(g,mat);m.name=name;m.userData.ladderHardware=true;m.castShadow=m.receiveShadow=true;group.add(m);return m;}
 function roundedPath(path,x,y,w,h,r){path.moveTo(x+r,y);path.lineTo(x+w-r,y);path.quadraticCurveTo(x+w,y,x+w,y+r);path.lineTo(x+w,y+h-r);path.quadraticCurveTo(x+w,y+h,x+w-r,y+h);path.lineTo(x+r,y+h);path.quadraticCurveTo(x,y+h,x,y+h-r);path.lineTo(x,y+r);path.quadraticCurveTo(x,y,x+r,y);return path;}
 function bevelBox(w,h,d,x,y,z,b=.00065){const shape=roundedPath(new T.Shape(),-w/2,-h/2,w,h,Math.min(b,w/4,h/4));const g=new T.ExtrudeGeometry(shape,{depth:d,steps:1,bevelEnabled:true,bevelThickness:b*.4,bevelSize:b*.4,bevelSegments:1,curveSegments:3});g.translate(x,y,z-d/2);return g;}
 // Cut real slots through the thin web, with bevelled edges and a visible inner wall.
 for(const sign of [-1,1]){
  const shape=roundedPath(new T.Shape(),-1.54,.050,3.08,.106,.004);
  for(let n=-5;n<=5;n++){const hole=roundedPath(new T.Path(),-n*.28-.009,.085,.018,.021,.003);shape.holes.push(hole);holeCount++;}
  const web=new T.ExtrudeGeometry(shape,{depth:.003,steps:1,bevelEnabled:true,bevelThickness:.00035,bevelSize:.0005,bevelSegments:2,curveSegments:4});web.rotateY(Math.PI/2);web.translate(sign*.3375-.0015,0,0);add('Slotted 3 mm aluminium web '+sign,tilt(web,'rail',sign<0?.13:0),oxide);
  // Top/bottom return flanges: formed metal rather than a solid square bar.
  for(const [y,w] of [[.154,.035],[.052,.035]]){const g=bevelBox(w,.003,3.08,sign*.320,y,0);add('Formed return flange '+sign+' '+y,tilt(g,'top',sign<0?.17:0),edge);}
  for(const y of [.059,.147]){const lip=bevelBox(.003,.010,3.075,sign*.304,y,0,.0004);merged.edges.push(tilt(lip,'rail'));}
 }
 // Same D-section and rung pitch used by the existing skinned boot solver.
 const outer=[[-.0275,.022],[.0275,.022],[.0275,.003],[.021,-.014],[.011,-.022],[-.011,-.022],[-.021,-.014],[-.0275,.003]],inner=[[-.0245,.019],[-.0245,.003],[-.0185,-.012],[-.01,-.019],[.01,-.019],[.0185,-.012],[.0245,.003],[.0245,.019]];
 for(let n=-5;n<=5;n++){
  const z=n*.28,shape=new T.Shape(outer.map(([x,y])=>new T.Vector2(x,y)));shape.holes.push(new T.Path(inner.map(([x,y])=>new T.Vector2(x,y))));
  const g=new T.ExtrudeGeometry(shape,{depth:.60,steps:1,bevelEnabled:true,bevelThickness:.00055,bevelSize:.00055,bevelSegments:2});g.rotateY(Math.PI/2);g.translate(-.30,.127,z);
  const tread=metal.clone();tread.color.setRGB(.91+.03*Math.sin(n*3),.93+.025*Math.sin(n*3),.94+.02*Math.sin(n*3));tread.roughness=1.18+.15*Math.cos(n*5);tread.anisotropy=.47;tread.envMapIntensity=1.25;add('Worn hollow D tread '+n,tilt(g,'tread',n*.137),tread);
  // Fine longitudinal tread ribs, not raised round tubes across the foot surface.
  for(const off of [-.019,-.010,0,.010,.019]){const rib=bevelBox(.597,.0008,.0013,0,.14855,z+off,.0002);merged.edges.push(tilt(rib,'tread',n*.137));}
  for(const sign of [-1,1]){
   // Crimped socket follows the D-section; avoid the old oversized square blocks.
   const collar=new T.ExtrudeGeometry(shape,{depth:.016,steps:1,bevelEnabled:true,bevelThickness:.0006,bevelSize:.001,bevelSegments:2});collar.rotateY(Math.PI/2);collar.translate(sign*.300-.008,.127,z);merged.sockets.push(tilt(collar,'tread',n*.137));
   for(const dz of [-.020,.020]){const rivet=new T.SphereGeometry(.0043,10,6);rivet.scale(.36,1,1);rivet.translate(sign*.340,.123,z+dz);merged.bolts.push(tilt(rivet));}
   // Tiny snow/frost accumulates at socket edges, away from the boot bearing area.
   if((n+sign)%3===0){const frost=new T.SphereGeometry(.013,8,5);frost.scale(1.4,.11,.6);frost.translate(sign*.277,.1493,z+.013);merged.snow.push(tilt(frost));}
  }
 }
 // Minor snow traces on the two ends, no continuous white strip or obstructed tread.
 for(const sign of [-1,1])for(const end of [-1,1])for(let i=0;i<7;i++){const z=end*(1.45+i*.011),g=new T.SphereGeometry(.010,7,4);g.scale(1.25,.12,.65);g.translate(sign*(.316+.006*Math.sin(i*4)),.156,z);merged.snow.push(tilt(g));}
 for(const [key,mat] of Object.entries({edges:edge,sockets:socket,bolts:boltMaterial,snow})){if(merged[key].length){const g=mergeGeometries(merged[key]);add('Merged ladder '+key,g,mat);for(const a of merged[key])a.dispose();}}
 const geometryStats=()=>{let triangles=0,meshes=0;group.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});return {version:'r14',meshes,triangles,actualWebHoles:holeCount,material:'Photographic variation plus authored brushed aluminium PBR; not scanned'};};
 return {group,diagnostics:geometryStats,surface(x,z){if(Math.abs(x)>.30||Math.abs(z)>1.43)return null;const rung=Math.round(z/.28)*.28;return Math.abs(z-rung)<.031?.149+slope*z+crossSlope*x:null;},heightAtRung(z,x=0){return .149+slope*z+crossSlope*x;},rungPitch:.28,rungCount:11,length:3.08};
}

// Match reflective hardware to the LDR photo. Other approved composite assets retain
// their existing display response. ACES rolls off highlights instead of clipping.
export function applyHardwareDisplayResponse(renderer,scene){
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.70;
 scene.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){m.toneMapped=!!o.userData.ladderHardware;m.needsUpdate=true;}});
}