import * as T from 'three';
import {mergeGeometries} from '../vendor/utils/BufferGeometryUtils.js';
// Thin-wall profile and D-shaped treads reused from the earlier approved ladder module.
export function createLadder(parent,slope,crossSlope=0){
 const metal=new T.MeshStandardMaterial({color:0xc7cdd1,metalness:.72,roughness:.70,envMapIntensity:1.8}),steel=new T.MeshStandardMaterial({color:0x6f7f87,metalness:.8,roughness:.45});
 const railPhoto=new T.TextureLoader().load('photo-patch/aged-rail-r15-color.webp');railPhoto.colorSpace=T.SRGBColorSpace;railPhoto.wrapS=T.RepeatWrapping;railPhoto.anisotropy=8;
 const normalPhoto=new T.TextureLoader().load('photo-patch/aged-rail-r15-normal.webp'),roughPhoto=new T.TextureLoader().load('photo-patch/aged-rail-r15-roughness.webp');normalPhoto.wrapS=roughPhoto.wrapS=T.RepeatWrapping;
 const plate=new T.MeshStandardMaterial({map:railPhoto,normalMap:normalPhoto,normalScale:new T.Vector2(.25,.25),roughnessMap:roughPhoto,color:new T.Color(1.55,1.6,1.65),roughness:1,metalness:.36,envMapIntensity:2.1,side:T.DoubleSide});
 const treadPhoto=new T.TextureLoader().load('photo-patch/aged-treads-r15-color.webp');treadPhoto.colorSpace=T.SRGBColorSpace;treadPhoto.anisotropy=8;
 const treadRough=new T.TextureLoader().load('photo-patch/aged-treads-r15-roughness.webp');
 const treadMaterial=new T.MeshStandardMaterial({map:treadPhoto,roughnessMap:treadRough,color:0xe3e6e8,roughness:1,metalness:.30,envMapIntensity:1.5,side:T.DoubleSide});
 const group=new T.Group();group.name='WornFieldAluminiumLadderR15';parent.add(group);
 function add(name,g,mat=metal){const o=new T.Mesh(g,mat);o.name=name;o.castShadow=o.receiveShadow=true;group.add(o);return o;}
 const profile=[[-.018,.050],[.018,.050],[.018,.156],[-.018,.156],[-.018,.143],[-.015,.143],[-.015,.1525],[.015,.1525],[.015,.0535],[-.015,.0535],[-.015,.063],[-.018,.063]];
 function tilt(g){const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+slope*p.getZ(i)+crossSlope*p.getX(i));g.computeVertexNormals();return g;}
 for(const sign of [-1,1]){const shape=new T.Shape(profile.map(([x,y])=>new T.Vector2(x,y))),g=new T.ExtrudeGeometry(shape,{depth:3.08,steps:1,bevelEnabled:true,bevelThickness:.001,bevelSize:.001,bevelSegments:2});g.translate(sign*.32,0,-1.54);add('Continuous aluminium C rail '+sign,tilt(g));}
 const outer=[[-.0275,.022],[.0275,.022],[.0275,.003],[.021,-.014],[.011,-.022],[-.011,-.022],[-.021,-.014],[-.0275,.003]],inner=[[-.0245,.019],[-.0245,.003],[-.0185,-.012],[-.01,-.019],[.01,-.019],[.0185,-.012],[.0245,.003],[.0245,.019]],fittings=[];
 for(let n=-5;n<=5;n++){const z=n*.28,shape=new T.Shape(outer.map(([x,y])=>new T.Vector2(x,y)));shape.holes.push(new T.Path(inner.map(([x,y])=>new T.Vector2(x,y))));const g=new T.ExtrudeGeometry(shape,{depth:.6,steps:1,bevelEnabled:true,bevelThickness:.001,bevelSize:.001,bevelSegments:2});g.rotateY(Math.PI/2);g.translate(-.30,.127,z);add('D-shaped tread '+n,tilt(g));
 const cap=new T.PlaneGeometry(.596,.053);cap.rotateX(-Math.PI/2);cap.translate(0,.1492,z);const uv=cap.attributes.uv;for(let i=0;i<uv.count;i++){if(n%2)uv.setX(i,1-uv.getX(i));uv.setY(i,1-((n+5)+(1-(.015+.97*uv.getY(i))))/11);}const photographedTread=add('Real crossing photograph tread '+n,tilt(cap),treadMaterial);photographedTread.castShadow=false;for(const offset of [-.018,-.006,.006,.018]){const rib=new T.CylinderGeometry(.001,.001,.60,8);rib.rotateZ(Math.PI/2);rib.translate(0,.1486,z+offset);add('Worn tread grip ridge',tilt(rib),steel);}for(const sign of [-1,1]){const b=new T.BoxGeometry(.043,.038,.063);b.translate(sign*.3155,.130+slope*z+crossSlope*sign*.3155,z);fittings.push(b);const bolt=new T.CylinderGeometry(.004,.004,.007,8);bolt.rotateZ(Math.PI/2);bolt.translate(sign*.343,.12+slope*z+crossSlope*sign*.343,z);add('Rung rivet',bolt,steel);}}
 for(const sign of [-1,1]){const x=sign*.3402,z0=-1.54,z1=1.54,y0=.054,y1=.153,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([x,y0+slope*z0+crossSlope*x,z0,x,y0+slope*z1+crossSlope*x,z1,x,y1+slope*z1+crossSlope*x,z1,x,y1+slope*z0+crossSlope*x,z0],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const side=add('Photographed worn aluminium side '+sign,g,plate);side.castShadow=false;}
 for(const sign of [-1,1]){const top=new T.PlaneGeometry(.034,3.08);top.rotateX(-Math.PI/2);top.translate(sign*.32,.1565,0);const uv=top.attributes.uv;for(let i=0;i<uv.count;i++){const u=uv.getX(i),v=uv.getY(i);uv.setXY(i,v,.84+u*.12);}const o=add('Photographed weathered top flange '+sign,tilt(top),plate);o.castShadow=false;}
 const sockets=mergeGeometries(fittings);add('Pressed rung sockets',sockets);for(const g of fittings)g.dispose();
 return {group,diagnostics:()=>({version:'r15',base:'R13 photo-based aluminium',finish:'Authored oxide, grime and 11 different scuffed treads; no measured-age claim'}),surface(x,z){if(Math.abs(x)>.30||Math.abs(z)>1.43)return null;const rung=Math.round(z/.28)*.28;return Math.abs(z-rung)<.031?.149+slope*z+crossSlope*x:null;},heightAtRung(z,x=0){return .149+slope*z+crossSlope*x;},rungPitch:.28,rungCount:11,length:3.08};
}

// Return to the previously accepted photographic composite response.
export function applyHardwareDisplayResponse(renderer,scene){renderer.toneMapping=T.NoToneMapping;renderer.toneMappingExposure=1;}
