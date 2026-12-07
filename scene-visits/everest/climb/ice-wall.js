import * as T from 'three';
import {PHOTO_REGIONS,focusedCoordinate,sourceUV,snowProjection} from './photo-projection.mjs';
import {terraceRelief} from './terrace.js';
export const LIP_HEIGHT=4.95;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const fract=x=>x-Math.floor(x);
const noise=(x,y)=>Math.sin(x*1.7+y*.8)*.45+Math.sin(x*4.3-y*1.5)*.24+Math.sin(x*9.7+y*3.2)*.12;
export function createIceWall(scene,material,sourceTexture){
 // The source photograph drives small surface relief as well as albedo. This is
 // a conservative appearance reconstruction, not monocular depth measurement.
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(sourceTexture.image,0,0,256,256);const pixels=ctx.getImageData(0,0,256,256).data;
 function luminance(x,y){const ix=Math.floor(fract(x/2.7)*255),iy=Math.floor(fract(-y/2.7)*255),k=(iy*256+ix)*4;return (pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722)/255;}
 function face(x,y){const route=1-.65*Math.exp(-x*x/.7);return .30*y+.12*Math.sin(y*1.4)+route*(.20*noise(x,y)+.14*Math.sin(x*2.7+y*.18))+(luminance(x,y)-.55)*.14;}
 function crest(x){return LIP_HEIGHT+.16*Math.sin(x*.72)+.13*Math.sin(x*1.77)+1.1*(1-Math.exp(-x*x/20))+.35*Math.sin(x*.26);}
 function normal(x,y){const e=.015,dzdx=(face(x+e,y)-face(x-e,y))/(2*e),dzdy=(face(x,y+e)-face(x,y-e))/(2*e);return new T.Vector3(dzdx,dzdy,-1).normalize();}
 function add(geometry,mat=material,projection='wall',axis='x'){
  if(mat===material&&!geometry.attributes.surfacePhotoUv){
   geometry.computeBoundingBox();const box=geometry.boundingBox,p=geometry.attributes.position,uv=[],snow=[],sideUv=[];
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),horizontal=axis==='z'?z:x;
    const center=projection==='wall'||projection==='rear'||axis==='z'?0:(box.min[axis]+box.max[axis])*.5;
    const u=focusedCoordinate(horizontal,box.min[axis],box.max[axis],Math.max(box.min[axis]+.01,axis==='z'?-6:center-(projection==='wall'?4.2:5.5)),Math.min(box.max[axis]-.01,axis==='z'?8:center+(projection==='wall'?4.2:5.5)));
    const v=focusedCoordinate(y,box.min.y,box.max.y,Math.max(box.min.y+.01,0),Math.min(box.max.y-.01,projection==='wall'?5.2:12));
    const front=sourceUV(PHOTO_REGIONS[projection],u,v);
    // The opening's right screen edge hits the FRONT wall at world X<-4.2,
    // not a side-facing mesh. Continue the same source photograph at the core
    // texel density instead of compressing nine metres into its last 12%.
    // The adjacent pixels to the left of this crop exist in the full photograph.
    if(projection==='wall'&&axis==='x'&&x< -4.2)front[0]=PHOTO_REGIONS.wall[0]+PHOTO_REGIONS.wall[2]*(.5+x*.76/8.4);
    uv.push(...front);snow.push(...snowProjection(x,z));
    const sideU=focusedCoordinate(z,box.min.z,box.max.z,Math.max(box.min.z+.01,-6),Math.min(box.max.z-.01,8));
    sideUv.push(...(axis==='z'?front:sourceUV(PHOTO_REGIONS[projection==='wall'?'right':projection],sideU,v)));
   }
   geometry.setAttribute('surfacePhotoUv',new T.Float32BufferAttribute(uv,2));geometry.setAttribute('sidePhotoUv',new T.Float32BufferAttribute(sideUv,2));geometry.setAttribute('snowPhotoUv',new T.Float32BufferAttribute(snow,2));
  }
  if(mat===material&&!geometry.attributes.sidePhotoUv)geometry.setAttribute('sidePhotoUv',geometry.attributes.surfacePhotoUv.clone());
  if(mat===material&&!geometry.attributes.apronDetail)geometry.setAttribute('apronDetail',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count),1));
  if(mat===material&&!geometry.attributes.crownFrost)geometry.setAttribute('crownFrost',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count),1));
  if(!geometry.attributes.cavity)geometry.setAttribute('cavity',new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(.83),1));geometry.computeVertexNormals();const m=new T.Mesh(geometry,mat);m.name=mat===material?`Glacier ${projection} ${scene.children.length}`:'Glacier attachment';m.userData.photoProjection=mat===material?{projection,axis}:null;m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
 function ridge(width,rows,cols,offset,scale=1,seed=0,projection='wall'){const pos=[],uv=[],indices=[];
  const total=rows+45;
  for(let j=0;j<=total;j++){const v=j/rows;for(let i=0;i<=cols;i++){const x=(i/cols-.5)*width,xx=x+seed,h=crest(xx)*scale,back=clamp((v-.77)/.23);let y,z;
   if(v<=.77){y=h*v/.77;z=face(xx,y)-seed*.30;}else{
    z=face(xx,h)-seed*.30+back*10+Math.max(0,j-rows)*.31;
    const drift=.18*Math.sin(xx*.68+back*9)+.10*noise(xx*.68,z*.45);
    const rim=T.MathUtils.smoothstep(back,.07,.4);
    y=h+.12*Math.sin(back*5+xx*.25)*Math.sin(back*Math.PI)+drift*rim;
    // Behind the protected lip, connect the landing to a continuous, broken
    // icefall. Broad troughs reveal real side faces between snow shoulders.
    const behind=z-face(xx,h);
    const transition=T.MathUtils.smoothstep(behind,1.6,4.6);
    const sink=1.25*T.MathUtils.smoothstep(behind,6.0,15.5)+2.5*T.MathUtils.smoothstep(behind,16,24);
    y+=transition*(terraceRelief(xx,z)-sink+.12*noise(xx*.86,z*.81));
   }
   // Outer edge merges down into the glacier rather than a rectangular cut.
   const taper=1-.56*Math.pow(Math.abs(x)/(width*.5),5);y*=taper;
   pos.push(x+offset[0],y+offset[1],z+offset[2]);uv.push(i/cols,v);
   if(i<cols&&j<total){const a=j*(cols+1)+i;indices.push(a,a+cols+1,a+1,a+1,a+cols+1,a+cols+2);}
  }}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);return add(g,material,projection);}
 // Preserve the five-metre climb used for contact sampling and the landing.
 // The background in backdrop.js shares the Khumbu icefall photograph.
 const primary=ridge(27,160,330,[0,-.02,0]);
 // Snow grain follows the contiguous top surface across the lip.
 const powder=primary.geometry.attributes.apronDetail;
 for(let j=123;j<=160;j++)for(let i=0;i<=330;i++)powder.setX(j*331+i,.25*T.MathUtils.smoothstep(j,123,127));
 powder.needsUpdate=true;
 // The reference scene in backdrop.js now supplies the full icefall behind the
 // playable shelf. Keep its silhouette and UVs independent of the climb mesh.
 const geo = primary.geometry, positions = geo.attributes.position;
 geo.setAttribute('sidePhotoUv',geo.attributes.surfacePhotoUv.clone());
 const crownFrost = new Float32Array(positions.count);
 for (let i = 0; i < positions.count; i++) {
   const x = positions.getX(i), y = positions.getY(i);
   const top = crest(x)*(1-.56*Math.pow(Math.abs(x)/13.5,5))-.02;
   const drift = .14*Math.sin(x*.62)+.09*Math.sin(x*2.1);
   const crown = T.MathUtils.smoothstep(y-top+drift,-.56,.04);
   const shelf = T.MathUtils.smoothstep(Math.floor(i/331),123,125);
   crownFrost[i] = Math.max(crown,shelf);
 }
 geo.setAttribute('crownFrost', new T.Float32BufferAttribute(crownFrost,1));
 const ground=new T.PlaneGeometry(95,80,230,200);ground.rotateX(-Math.PI/2);const gp=ground.attributes.position;
 function terrainNoise(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=T.MathUtils.smoothstep(fract(x),0,1),fz=T.MathUtils.smoothstep(fract(z),0,1),h=(a,b)=>fract(Math.sin(a*127.1+b*311.7)*43758.5453);return T.MathUtils.lerp(T.MathUtils.lerp(h(ix,iz),h(ix+1,iz),fx),T.MathUtils.lerp(h(ix,iz+1),h(ix+1,iz+1),fx),fz);}
 function scour(x,z){const warp=terrainNoise(x*.13+8,z*.18)*2.2;return Math.pow(terrainNoise(x*.48+warp,z*.25+4),4);}
 function groundY(x,z){
  const cut=scour(x,z),rough=-.26+.25*(terrainNoise(x*.44,z*.32)-.5)+.22*(terrainNoise(x*.12+3,z*.17)-.5)-.26*cut+.11*terrainNoise(x*.83,z*.68);
  // A broad continuous frost shoulder rises to the actual opening soles
  // (~7–9 cm world Y). Its soft 3 m / 1.8 m falloff is part of the apron,
  // not two rectangular footholds or a floating landing pad.
  const entry=Math.exp(-x*x/3.0-(z+.03)*(z+.03)/1.8);
  const shoulder=.081+.055*x+.003*noise(x,z);
  return rough*(1-entry)+shoulder*entry;
 }
 // Bury the open bottom edge of the front wall beneath the actual apron.
 // Only its lowest vertex row changes; the calibrated hand/boot sampling rows
 // remain untouched. This removes under-wall slivers rather than hiding them
 // with coplanar decals or stacked patches.
 const primaryPositions=primary.geometry.attributes.position;
 for(let i=0;i<=330;i++){
  const x=primaryPositions.getX(i),y=Math.min(-.02,groundY(x,0)-.12);
  primaryPositions.setY(i,y);primaryPositions.setZ(i,face(x,y+.02));
 }
 primaryPositions.needsUpdate=true;primary.geometry.computeVertexNormals();primary.geometry.computeBoundingBox();primary.geometry.computeBoundingSphere();
 // The visible apron now terminates just inside the wall instead of spanning
 // its back face. Parameterising whole rows keeps a single continuous mesh.
 const apronWeights=new Float32Array(gp.count);
 for(let i=0;i<gp.count;i++){
  const x=gp.getX(i),t=(gp.getZ(i)+40)/80;
  const wallFootY=groundY(x,0),edge=face(x,wallFootY+.02)+.045;
  const z=-40+t*(edge+40);gp.setZ(i,z);gp.setY(i,groundY(x,z));
  apronWeights[i]=T.MathUtils.smoothstep(edge-z,.10,.55);
 }
 ground.setAttribute('apronDetail',new T.Float32BufferAttribute(apronWeights,1));
 add(ground);
 // Melt-rounded, half-buried debris follows the apron. Continuous coordinate
 // deformation avoids the obvious faceted blue-polyhedron field of the draft.
 for(let i=0;i<17;i++){
  const angle=i*2.39996,x=Math.sin(angle)*(2.2+fract(i*.71)*11),z=-1.8-fract(i*.37)*11;
  if(Math.abs(x)<1.4&&z>-5)continue;
  const r=.15+fract(i*.413)*.62,g=new T.SphereGeometry(1,20,12),p=g.attributes.position;
  for(let k=0;k<p.count;k++){const xx=p.getX(k),yy=p.getY(k),zz=p.getZ(k),shape=1+.18*noise(xx*4+i,zz*5+yy*2)+.06*Math.sin(xx*13+yy*7+i);p.setXYZ(k,xx*r*shape,yy*r*.46*(1+.12*Math.sin(xx*5+zz*3+i)),zz*r*shape*(.72+.3*fract(i*.27)));}
  g.computeBoundingBox();const pUv=[],sUv=[],bounds=g.boundingBox;for(let k=0;k<p.count;k++){const u=(p.getX(k)-bounds.min.x)/(bounds.max.x-bounds.min.x),v=(p.getY(k)-bounds.min.y)/(bounds.max.y-bounds.min.y);pUv.push(.58+fract(i*.137)*.18+u*.035,.20+fract(i*.271)*.13+v*.035);sUv.push(...snowProjection(x+p.getX(k),z+p.getZ(k)));}g.setAttribute('surfacePhotoUv',new T.Float32BufferAttribute(pUv,2));g.setAttribute('snowPhotoUv',new T.Float32BufferAttribute(sUv,2));const b=add(g);b.position.set(x,groundY(x,z)-r*.18,z);b.rotation.y=i*1.7;
 }
 // Protection follows the changing surface instead of hanging on a straight box.
 const rope=[];for(let y=.12;y<LIP_HEIGHT+.12;y+=.10)rope.push(new T.Vector3(.48,y,face(.48,y)-.12));rope.push(new T.Vector3(.48,LIP_HEIGHT+.2,face(.48,LIP_HEIGHT)+.6));
 const ropeMat=new T.MeshStandardMaterial({color:0xa9855a,roughness:.95});add(new T.TubeGeometry(new T.CatmullRomCurve3(rope),100,.009,6,false),ropeMat);
 for(const y of [.65,2.2,3.75,4.85]){const p=new T.Vector3(.48,y,face(.48,y)-.025),m=add(new T.TorusGeometry(.035,.006,6,14),new T.MeshStandardMaterial({color:0xa9b7bd,metalness:.78,roughness:.25}));m.position.copy(p);m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal(p.x,p.y));}
 // Exact local support samples from the same triangles sent to WebGL. This
 // avoids a fine photograph displacement function putting hands in a trough
 // which was smoothed over by the finite render grid.
 const grid=primary.geometry.attributes.position;
 function renderedFace(x,y){
  const col=clamp((x/27+.5)*330,0,329.999),i=Math.floor(col),fx=col-i;
  const h0=(crest((i/330-.5)*27))*(1-.56*Math.pow(Math.abs((i/330-.5)*27)/13.5,5));
  const h1=(crest(((i+1)/330-.5)*27))*(1-.56*Math.pow(Math.abs(((i+1)/330-.5)*27)/13.5,5));
  const row=(y+.02)*160*.77/(h0+(h1-h0)*fx),j=Math.floor(row);
  if(j<0||j>=123)return face(x,y+.02);
  for(let r=Math.max(0,j-1);r<=Math.min(122,j+1);r++)for(const ids of [[r*331+i,(r+1)*331+i,r*331+i+1],[r*331+i+1,(r+1)*331+i,(r+1)*331+i+1]]){
   const a=ids[0],b=ids[1],c=ids[2],ax=grid.getX(a),ay=grid.getY(a),bx=grid.getX(b),by=grid.getY(b),cx=grid.getX(c),cy=grid.getY(c),det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
   const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det,v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det;
   if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)return u*grid.getZ(a)+v*grid.getZ(b)+(1-u-v)*grid.getZ(c);
  }return face(x,y+.02);
 }
 function landingHeight(x,z){
  const column=(x/27+.5)*330, i=Math.floor(column);
  if(i<0||i>=330)return null;
  const f=column-i;
  function rowZ(j){const a=j*331+i;return grid.getZ(a)*(1-f)+grid.getZ(a+1)*f;}
   let lo=123,hi=grid.count/331-1;
  if(z<rowZ(lo)||z>rowZ(hi))return null;
  while(hi-lo>1){const m=(lo+hi)>>1;if(z<rowZ(m))hi=m;else lo=m;}
  const a=lo*331+i,b=a+331;
  for(const [j,k,l] of [[a,b,a+1],[a+1,b,b+1]]){
    const ax=grid.getX(j),az=grid.getZ(j),bx=grid.getX(k),bz=grid.getZ(k),cx=grid.getX(l),cz=grid.getZ(l);
    const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
    if(Math.abs(det)<1e-10)continue;
    const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det;
    if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)return u*grid.getY(j)+v*grid.getY(k)+(1-u-v)*grid.getY(l);
  }
  return null;
 }
 return {face:renderedFace,normal,crest,groundY,landingHeight,anchor:new T.Vector3(.48,LIP_HEIGHT+.15,face(.48,LIP_HEIGHT)+.55),geometrySource:'calibrated climb shelf and apron, firn-topped landing, depth-shaped Khumbu photographic background'};
}
