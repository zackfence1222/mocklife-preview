// West 17th Street, local east/up/south metres. NYC roofs and plan outlines:
// assets/national-trails/highline/sources.json. Exterior finishes, individual
// plantings, viaduct structure and traffic are an illustrative reconstruction.
// Friends of the High Line venue plan p.68 gives the 12.62 m x 1.70 m stage.
import {nearestTrail, routePoint} from './trail-route.mjs';

const blocksURL = new URL('./assets/national-trails/highline/blocks.json',import.meta.url);
const clamp = (v,a,b) => Math.max(a,Math.min(v,b));
const mix = (a,b,t) => a+(b-a)*t;
function smooth(lo,hi,v){const t=clamp((v-lo)/(hi-lo),0,1);return t*t*(3-2*t);}
const TAU = Math.PI*2;
const paletteCache = new Map();
function paint(T, color) {
  if (!paletteCache.has(color)) paletteCache.set(color,new T.Color(color));
  return paletteCache.get(color);
}
function random(seed) {
  return () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296; };
}

// Facades and structural surfaces use per-face normals. Physical UVs continue
// over adjacent faces with the same material rather than stretching by polygon.
class Batch {
  constructor(T,buildings=false) {
    this.T=T; this.p=[]; this.c=[]; this.uv=[]; this.idx=[];
    this.foundation=buildings?[]:null;this.baseHeight=0;
  }
  point(pos,color=0xffffff,u=0,v=0,shade=1) {
    const i=this.p.length/3, rgb=paint(this.T,color);
    this.p.push(...pos); this.c.push(rgb.r*shade,rgb.g*shade,rgb.b*shade); this.uv.push(u,v);
    if(this.foundation)this.foundation.push(this.baseHeight);
    return i;
  }
  face(corners,color,uv,shade=1) {
    const ids=corners.map((p,i)=>this.point(p,color,uv?.[i]?.[0],uv?.[i]?.[1],shade));
    this.idx.push(ids[0],ids[1],ids[2]);
    if (ids.length===4) this.idx.push(ids[0],ids[2],ids[3]);
  }
  box(corners,bottom,top,color,capColor=color) {
    const lower=corners.map(([x,z],i)=>[x,Array.isArray(bottom)?bottom[i]:bottom,z]);
    const upper=corners.map(([x,z],i)=>[x,Array.isArray(top)?top[i]:top,z]);
    for(let i=0;i<4;i++){const j=(i+1)%4;this.face([lower[i],upper[i],upper[j],lower[j]],color);}
    this.face(upper,capColor); this.face(lower.slice().reverse(),color);
  }
  beam(a,b,width,depth,color) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
    if(len<.001)return;
    const h=Math.hypot(dx,dz), n=h>.001?[dz/h,0,-dx/h]:[1,0,0];
    const m=[dy/len*n[2],(dz*n[0]-dx*n[2])/len,-dy/len*n[0]];
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
      p.map((val,i)=>val+n[i]*u*width/2+m[i]*v*depth/2));
    const near=ring(a),far=ring(b);
    for(let i=0;i<4;i++){const j=(i+1)%4;this.face([near[i],near[j],far[j],far[i]],color);}
    this.face(near,color);this.face(far.slice().reverse(),color);
  }
  geometry(needsNormals=true) {
    const T=this.T, g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    if(this.foundation)g.setAttribute('cityBaseHeight',new T.Float32BufferAttribute(this.foundation,1));
    g.setIndex(this.idx);if(needsNormals)g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
}

function texture(T, width, draw) {
  if (typeof document==='undefined') return null;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=width;
  draw(canvas.getContext('2d'),width);
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

async function observedTexture(T,name,signal) {
  if(typeof Image==='undefined')return null;
  const url=name instanceof URL?name:new URL('./assets/national-trails/details/chelsea-'+name+'.webp',import.meta.url);
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('Chelsea material '+response.status);
  const src=URL.createObjectURL(await response.blob());
  try{
    const image=new Image();image.src=src;await image.decode();
    signal?.throwIfAborted();
    const map=new T.Texture(image);map.wrapS=map.wrapT=T.RepeatWrapping;
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;
    return map;
  }finally{URL.revokeObjectURL(src);}
}

function facadeTile(T,kind) {
  return texture(T,512,(c,w)=>{
    const rng=random(170+kind), palettes=[
      ['#9b6656','#ae7c66','#795443'],['#b6a698','#d0c2aa','#948776'],
      ['#a29480','#b2a38d','#80725f'],['#697a83','#87999f','#62717b'],
      ['#a6abad','#b9c0bc','#88989c']
    ], colors=palettes[kind], glassBuilding=kind>=3;
    c.fillStyle=colors[0];c.fillRect(0,0,w,w);
    if(!glassBuilding){
      c.fillStyle=colors[2];c.fillRect(0,0,w,w);
      const unit=kind===0?9:24,brick=kind===0?31:97;
      for(let y=0;y<w;y+=unit){
        for(let x=-brick;x<w;x+=brick){
          const off=(Math.floor(y/unit)%2)*brick*.5;
          c.globalAlpha=.72+.27*rng();c.fillStyle=colors[rng()>.74?1:0];c.fillRect(x+off,y+1,brick-1,unit-1);
        }
      }
      c.globalAlpha=1;
    }
    const rows=4,cols=glassBuilding?6:4,dy=w/rows,dx=w/cols;
    for(let row=0;row<rows;row++){
      const top=row*dy;
      for(let column=0;column<cols;column++){
        const wx=column*dx+dx*(glassBuilding?.025:.16),wy=top+dy*(glassBuilding?.035:.14);
        const ww=dx*(glassBuilding?.95:.66),wh=dy*(glassBuilding?.89:.70);
        c.fillStyle=glassBuilding?'#4e6069':'#605951';c.fillRect(wx-2,wy-3,ww+5,wh+7);
        const grad=c.createLinearGradient(wx,wy,wx+ww*.55,wy+wh);
        const tone=rng();
        grad.addColorStop(0,tone>.6?'#84959a':'#657883');grad.addColorStop(.48,tone>.6?'#788889':'#536976');
        grad.addColorStop(1,tone>.6?'#424b4a':'#394954');c.fillStyle=grad;c.fillRect(wx,wy,ww,wh);
        c.save();c.beginPath();c.rect(wx,wy,ww,wh);c.clip();
        c.fillStyle='rgba(176,180,167,.18)';
        c.beginPath();c.moveTo(wx-13,wy+wh*.86);c.lineTo(wx+ww*.62,wy+wh*.39);c.lineTo(wx+ww*1.27,wy+wh*.48);
        c.lineTo(wx+ww*1.1,wy+wh);c.lineTo(wx,wy+wh);c.fill();
        if(!glassBuilding && rng()<.36){
          const shade=wh*(.15+.45*rng());c.fillStyle=rng()<.6?'#a69f8f':'#6f7470';c.fillRect(wx,wy,ww,shade);
        }
        c.restore();
        c.fillStyle=glassBuilding?'#546069':'#77726b';c.fillRect(wx+ww*.49,wy,2.5,wh);c.fillRect(wx,wy+wh*.53,ww,2.5);
        if(!glassBuilding){
          c.fillStyle=colors[1];c.fillRect(wx-4,wy+wh+2,ww+8,4);c.fillRect(wx-4,wy-5,ww+8,3);
        }
      }
      c.fillStyle=glassBuilding?'#54626a':colors[2];c.fillRect(0,top+dy-5,w,3);
      c.fillStyle=colors[1];c.fillRect(0,top+dy-2,w,2);
    }
  });
}

function pavingTile(T,timber) {
  return texture(T,512,(c,w)=>{
    const rng=random(timber?92:195),rowH=timber?32:42;
    c.fillStyle=timber?'#655b52':'#77776f';c.fillRect(0,0,w,w);
    for(let y=0;y<w;y+=rowH){
      const span=timber?340:443,offset=rng()*span;
      for(let x=-span+offset;x<w;x+=span){
        const g=Math.round((timber?143:171)+(timber?23:11)*rng());c.fillStyle=timber?`rgb(${g+5} ${g} ${g-7})`:`rgb(${g+3} ${g+2} ${g})`;
        c.fillRect(x+1,y+1,span-2,rowH-2);
        const lines=timber?35:14;
        for(let i=0;i<lines;i++){
          c.strokeStyle=rng()<.48?'rgba(46,41,35,.13)':'rgba(245,235,213,.13)';
          const px=x+rng()*span,py=y+2+rng()*(rowH-4);
          c.beginPath();c.moveTo(px,py);c.bezierCurveTo(px+10,py-1,px+22,py+1,Math.min(x+span-2,px+(timber?82:3)*rng()),py);c.stroke();
        }
      }
    }
    for(let i=0;i<6500;i++){
      c.fillStyle=rng()>.5?'rgba(247,238,219,.13)':'rgba(45,43,38,.15)';c.fillRect(rng()*w,rng()*w,1,1);
    }
  });
}

function siteFrame(route) {
  const last=route.at(-1), upper=route[0][1], low=last[1], length=last[3];
  // Tenth Avenue grid axis comes from the adjacent NYC building/kerb alignment.
  const laneLength=Math.hypot(.481,-.877),fx=.481/laneLength,fz=-.877/laneLength,rx=-fz,rz=fx;
  const groundPoint=(back,right)=>[last[0]-back*fx+right*rx,last[2]-back*fz+right*rz];
  const local=(x,z)=>({back:-((x-last[0])*fx+(z-last[2])*fz),right:(x-last[0])*rx+(z-last[2])*rz});
  const position=(back,right,y)=>{const [x,z]=groundPoint(back,right);return[x,y,z];};
  const at=(s,right)=>{
    const anchor=clamp(s,0,length);
    const p=routePoint(route,anchor),a=routePoint(route,anchor-2.6),b=routePoint(route,anchor+2.6);
    let dx=b[0]-a[0],dz=b[2]-a[2];const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
    const over=s<0?s:s>length?s-length:0;
    return [p[0]+dx*over-dz*right,p[2]+dz*over+dx*right];
  };
  // The low stage is fixed by the venue plan. The upper entry flares to meet
  // the registered promenade. The same edges build treads, guardrails and access.
  const tierLow=1.38,tierHigh=12.88,stepCount=14,landingBack=16.4;
  const leftStage=-1.74,leftUpper=-4.18,rightStage=11.06,aisleRight=1.37;
  function aisleLeft(back) {return mix(leftStage,leftUpper,smooth(tierLow,9.0,back));}
  function aisleLeftOnTread(back) {
    const pitch=(tierHigh-tierLow)/stepCount;
    const start=tierLow+pitch*clamp(Math.floor((back-tierLow)/pitch),0,stepCount-1);
    return back<=tierLow?leftStage:back>=tierHigh?leftUpper:
      mix(aisleLeft(start),aisleLeft(start+pitch),(back-start)/pitch);
  }
  const step=(back)=>back<=tierLow?low:back>=tierHigh?upper:
    low+(upper-low)*Math.ceil((back-tierLow)*stepCount/(tierHigh-tierLow))/stepCount;
  function support(x,z) {
    const {back,right}=local(x,z);
    return right>=aisleLeftOnTread(back) && right<=rightStage ? step(back) : upper;
  }
  function allowed(x,z) {
    const {back,right}=local(x,z);
    if(back<-.58) return false;
    if(back<tierLow) return right>=leftStage+.27 && right<=rightStage-.34;
    if(back<=tierHigh) return right>=aisleLeftOnTread(back)+.27 && right<=aisleRight-.17;
    if(back<=landingBack) return right>=leftUpper+.27 && right<=aisleRight-.17+1.25*smooth(tierHigh,landingBack,back);
    const nearest=nearestTrail(route,x,z);
    const start=route[0],next=route[1];
    const ahead=(x-start[0])*(next[0]-start[0])+(z-start[2])*(next[2]-start[2]);
    return nearest.distance<2.15 && ahead>=-.3 && nearest.station<length;
  }
  return {upper,low,length,fx,fz,rx,rz,local,position,groundPoint,at,step,support,allowed,stepCount,tierLow,tierHigh,
    landingBack,leftStage,leftUpper,rightStage,aisleRight,aisleLeft:aisleLeftOnTread};
}

function pointInside(ring,x,z) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,zi]=ring[i],[xj,zj]=ring[j];
    if((zi>z)!==(zj>z) && x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;
  }
  return inside;
}

function halfPlane(poly,measure,positive) {
  const result=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=measure(...a),db=measure(...b);
    if(positive?da>=0:da<=0)result.push(a);
    if(da*db<0){const t=da/(da-db);result.push([mix(a[0],b[0],t),mix(a[1],b[1],t)]);}
  }
  return result;
}

function addBlocks(T, blocks, frame, sample, assets) {
  const walls=assets.facades.map(()=>new Batch(T,true)),roofs=new Batch(T,true),trim=new Batch(T),shops=new Batch(T,true),solids=[];
  const known={1080359:0,1090682:5,1089807:5,1091605:6,1012545:0,1012544:1,1012278:1};
  function mass(id,year,outer,holes,wallLow,roofHeight,kind,near) {
    if(outer.length<3 || roofHeight-wallLow<.05)return;
    const all=[outer,...holes], vertices=all.flat();
    const contours=all.map(ring=>ring.map(([x,z])=>new T.Vector2(x,z)));
    const faces=T.ShapeUtils.triangulateShape(contours[0],contours.slice(1));
    roofs.baseHeight=walls[kind].baseHeight=shops.baseHeight=Math.min(wallLow,frame.low-6);
    const roofColor=kind>=3?0xa19e93:0x8e867a;
    const top=vertices.map(([x,z])=>roofs.point([x,roofHeight,z],roofColor));
    const floor=wallLow>frame.upper?vertices.map(([x,z])=>trim.point([x,wallLow,z],0x837d73)):null;
    for(const [i,j,k] of faces){roofs.idx.push(top[k],top[j],top[i]);if(floor)trim.idx.push(floor[i],floor[j],floor[k]);}
    const phase=(id%53)*.117,cell=[6.8,10.4,8.7,12.8,4.4,11.4,12.5][kind],storeys=[7.4,7.6,7.2,15.6,3.85,7.7,11.3][kind];
    for(const ring of all){let perimeter=0;for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len<.025)continue;
      const unitX=dx/len,unitZ=dz/len;
      const u=perimeter/cell+phase,v=(wallLow+phase)/storeys;
      perimeter+=len;
      const v1=(roofHeight+phase)/storeys;
      walls[kind].face([[a[0],wallLow,a[1]],[a[0],roofHeight,a[1]],[b[0],roofHeight,b[1]],[b[0],wallLow,b[1]]],
        0xffffff,[[u,v],[u,v1],[u+len/cell,v1],[u+len/cell,v]],.87+.12*((id%17)/17));
      if(!near || len<3.2)continue;
      trim.beam([a[0],roofHeight-.15,a[1]],[b[0],roofHeight-.15,b[1]],.28,.30,kind>=3?0x879294:0x8b8175);
      const outward=[unitZ,-unitX],center=frame.local((a[0]+b[0])*.5,(a[1]+b[1])*.5);
      const place=(metres,height,offset=.10)=>[a[0]+unitX*metres+outward[0]*offset,wallLow+height,a[1]+unitZ*metres+outward[1]*offset];
      if(kind===5){
        for(let h=4.15;h<roofHeight-wallLow-.4;h+=3.84)
          trim.beam(place(0,h),place(len,h),.30,.37,0xc0b398);
      }
      if(kind===6&&ring===outer&&len>4.3){
        const bays=Math.max(1,Math.round(len/4.4)),width=len/bays;
        for(let floor=4.3;floor+6.85<Math.min(roofHeight-wallLow,58);floor+=7.08){
          for(let k=0;k<bays;k++){
            const left=k*width+.32, right=(k+1)*width-.32;
            const stations=[left,mix(left,right,.20),mix(left,right,.81),right];
            for(let face=0;face<3;face++){
              const l=stations[face],r=stations[face+1],dl=face===0?.045:.56,dr=face===2?.045:.56;
              const low=floor+.35,high=floor+6.56;
              const uv=(p,y)=>[.035+(p-left)/(right-left)*.255,.05+y*.40];
              walls[6].face([place(l,low,dl),place(l,high,dl),place(r,high,dr),place(r,low,dr)],0xe9e6dc,
               [uv(l,0),uv(l,1),uv(r,1),uv(r,0)],face===1?1.06:.88);
              trim.beam(place(l,high,dl),place(r,high,dr),.08,.10,0x8b7560);
            }
          }
        }
      }
      if(ring===outer && wallLow<frame.low-2 && len>6.8 && Math.abs(center.right)<60){
        const bays=Math.max(1,Math.round(len/4.3)),shopHeight=Math.min(4.0,roofHeight-wallLow-.12);
        for(let k=0;k<bays;k++){
          const l=len*k/bays+.27,r=len*(k+1)/bays-.27,glass=kind<3?0xa5a197:0xa4b7bb;
          shops.face([place(l,.26),place(l,shopHeight-.42),place(r,shopHeight-.42),place(r,.26)],glass,[[0,0],[0,1],[1,1],[1,0]]);
          trim.beam(place(l,shopHeight-.28),place(r,shopHeight-.28),.18,.26,kind<3?0x755d51:0x7a7770);
          trim.beam(place(l,.12),place(r,.12),.18,.21,0x817568);
        }
      }
      if(kind<3 && len>9) {
        for(let y=wallLow+10.5;y<roofHeight-2.5;y+=13.8){
          trim.beam([a[0],y,a[1]],[b[0],y,b[1]],.16,.19,kind===0?0x956f59:0xaba18d);
        }
      }
    }}
    if(near) {
      const xs=outer.map(p=>p[0]),zs=outer.map(p=>p[1]);
      solids.push({outer,holes,y0:wallLow,y1:roofHeight,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)});
    }
  }
  for(const [id,height,year,outer,holes] of blocks){
    const mean=outer.reduce((p,q)=>[p[0]+q[0]/outer.length,p[1]+q[1]/outer.length],[0,0]);
    const base=sample(...mean)-.38;
    const near=outer.some(([x,z])=>Math.hypot(x+39,z-28)<115);
    // The three adjacent published projects have distinct envelopes:
    // iron-spotted brick, bronze-framed travertine, and double-height bay glass.
    const kind=known[id]??(year>=1975?(id%2?3:4):(id%5<2?0:id%5<4?1:2));
    if(id!==1080359){mass(id,year,outer,holes,base,base+height,kind,near);continue;}
    // The city outline records one maximum roof height for the whole lot.
    // NAIP shows an open linear park on the west fringe. Preserve the original
    // footprint below the railway and step the occupied volumes to its east.
    const westEdge=(x,z)=>x-(-36+.11*(z-56)),eastSetback=(x,z)=>x-(-15+.11*(z-56));
    const west=halfPlane(outer,westEdge,false),east=halfPlane(outer,eastSetback,true);
    const middle=halfPlane(halfPlane(outer,westEdge,true),eastSetback,false);
    mass(id,year,east,[],base,base+height,kind,true);
    mass(id,year,middle,[],base,frame.upper+8.3,kind,true);
    mass(id,year,west,[],base,frame.upper-1.4,2,true);
    const besidePark=halfPlane(west,(x,z)=>x-(-39.3+.11*(z-56)),true);
    mass(id,year,besidePark,[],frame.upper-1.4,frame.upper+5.2,kind,true);
  }
  walls.forEach((g,i)=>assets.add(g,assets.facades[i],'Municipal building façades',8300));
  assets.add(shops,assets.facades[4],'West Chelsea street-level shopfronts',590);
  assets.add(roofs,assets.roof,'Surveyed roofs with registered NAIP',8300);assets.add(trim,assets.plain,'Street-scale cornices',540);
  return solids;
}

// The terrain owns the two USGS imagery textures, including their sampler,
// lifetime and NoColorSpace setting. Decode the original sRGB imagery locally.
function cityBuildingShader(material,uniforms,{roof=false,outer=false}={}) {
  material.customProgramCacheKey=()=>'city-survey-'+Number(roof)+'-'+Number(outer);
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    const vary='varying vec2 cityXZ; varying float cityKeep; uniform float cityZoom;';
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+vary+' attribute float cityBaseHeight;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
       cityXZ=position.xz;
       cityKeep=(1.-smoothstep(2400.,8100.,cityZoom))${outer?'*smoothstep(13.,55.,cityZoom)*(1.-smoothstep(3000.,4780.,length(cityXZ)))':''};
       transformed.y=mix(cityBaseHeight-1.6,transformed.y,cityKeep);`);
    const decl=vary+' uniform sampler2D cityNear,cityWide,cityClose; uniform float cityNearOn,cityWideOn,cityCloseOn;';
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+decl);
    if(roof){
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec2 geo=vec2(cityXZ.x,-cityXZ.y);
        float distanceFromOrigin=max(abs(geo.x),abs(geo.y));
        vec3 original=diffuseColor.rgb;
        if(cityWideOn>.5){
          vec2 panel=distanceFromOrigin<1140.?vec2(0.,.5):distanceFromOrigin<3150.?vec2(.5,.5):vec2(0.);
          float metres=distanceFromOrigin<1140.?1280.:distanceFromOrigin<3150.?3450.:8700.;
          vec3 nasa=texture2D(cityWide,panel+.5*(.5+geo/(2.*metres))).rgb;
          diffuseColor.rgb=mix(original,sRGBTransferEOTF(vec4(nasa,1.)).rgb,smoothstep(.025,.08,max(nasa.r,max(nasa.g,nasa.b))));
        }
        if(cityNearOn>.5&&distanceFromOrigin<550.){
          vec3 ortho=texture2D(cityNear,.5+geo/1100.).rgb;
          diffuseColor.rgb=mix(diffuseColor.rgb,sRGBTransferEOTF(vec4(ortho,1.)).rgb,1.-smoothstep(490.,550.,distanceFromOrigin));
        }
        if(cityCloseOn>.5){
          vec2 crop=(geo-vec2(-166.636593,-161.783656))/vec2(307.99968,308.);
          float edge=min(min(crop.x,1.-crop.x),min(crop.y,1.-crop.y));
          if(edge>0.)diffuseColor.rgb=mix(diffuseColor.rgb,sRGBTransferEOTF(texture2D(cityClose,crop)).rgb,smoothstep(0.,.08,edge));
        }`);
    }
    // Subpixel buildings meet their own registered orthophoto as regional
    // LOD takes over, avoiding stippled single-pixel roofs over the river.
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphahash_fragment>',
      'if(cityKeep<.015)discard;');
  };
  return material;
}

// Read the district only when the camera leaves the walking scale. Parse in
// short tasks and submit the geographically nearest streets first.
function districtBuildings(T,assets,sample) {
  const url=new URL('./assets/national-trails/highline/district-buildings.gz',import.meta.url);
  const abort=new AbortController(),schedule=(callback)=>window.requestIdleCallback?
    window.requestIdleCallback(callback,{timeout:80}):setTimeout(callback,0);
  let active=false,disposed=false,requested=false,task=null,view=null,index=8,remaining=0,inBatch=0;
  let roofs=null,walls=null;
  const stopTask=()=>{if(task===null)return;if(window.cancelIdleCallback)window.cancelIdleCallback(task);else clearTimeout(task);task=null;};
  function commit(){
    if(!inBatch)return;
    assets.add(roofs,assets.outerRoof,'Manhattan district · measured roofs',8200,17);
    assets.add(walls,assets.outerWall,'Manhattan district · measured walls',8200,17);
    inBatch=0;roofs=null;walls=null;
  }
  function readFootprint(){
    const id=view.getUint32(index,true),height=view.getUint16(index+4,true)/2,year=view.getUint16(index+6,true),
      count=view.getUint16(index+8,true);index+=10;
    const rings=[];
    for(let r=0;r<count;r++){
      const size=view.getUint16(index,true);index+=2;
      const ring=[];
      for(let i=0;i<size;i++){
        ring.push(new T.Vector2(view.getInt16(index,true),view.getInt16(index+2,true)));index+=4;
      }
      rings.push(ring);
    }
    const outer=rings[0],center=outer.reduce((sum,p)=>sum.add(p),new T.Vector2()).multiplyScalar(1/outer.length);
    const base=sample(center.x,center.y)-.24,high=base+height;
    if(!roofs){roofs=new Batch(T,true);walls=new Batch(T,true);}
    roofs.baseHeight=walls.baseHeight=base;
    const faces=T.ShapeUtils.triangulateShape(outer,rings.slice(1)),points=rings.flat();
    const roofPoints=points.map(p=>roofs.point([p.x,high,p.y],year>1960?0xa7a5a0:0x98928a));
    for(const [a,b,c] of faces)roofs.idx.push(roofPoints[c],roofPoints[b],roofPoints[a]);
    const tones=year>1970?[0x92a0a3,0xa6acac,0xb4aaa0]:[0x9e8274,0xb6a995,0xb59784,0xa39688];
    const colour=tones[id%tones.length];
    for(const ring of rings){
      for(let j=0;j<ring.length;j++){
        const a=ring[j],b=ring[(j+1)%ring.length],len=a.distanceTo(b);
        if(len===0)continue;
        const shade=.84+.16*((b.y-a.y)*.78-(b.x-a.x)*.62)/len;
        walls.face([[a.x,base,a.y],[a.x,high,a.y],[b.x,high,b.y],[b.x,base,b.y]],colour,
          [[0,0],[0,height/15.2],[len/11.8,height/15.2],[len/11.8,0]],shade);
      }
    }
    inBatch++;
  }
  function build(){
    task=null;if(disposed||!active||!view)return;
    const at=performance.now();
    try{
      do{
        readFootprint();remaining--;
        if(inBatch>=1100 || !remaining){commit();break;}
      }while(performance.now()-at<4.5);
      if(remaining)task=schedule(build);else view=null;
    }catch{view=null;remaining=0;roofs=null;walls=null;inBatch=0;}
  }
  async function load(){
    requested=true;
    try{
      const r=await fetch(url,{signal:abort.signal});if(!r.ok)throw Error('NYC footprint archive');
      let buf=await r.arrayBuffer();if(disposed)return;
      const bytes=new Uint8Array(buf);
      if(bytes[0]===31&&bytes[1]===139)
        buf=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      if(disposed)return;
      const data=new DataView(buf);
      if(data.getUint32(0)!==0x4e594431)throw Error('NYC footprint encoding');
      view=data;remaining=view.getUint32(4,true);
      if(active&&remaining)task=schedule(build);
    }catch{view=null;remaining=0;}
  }
  return {update(distance){
    const needed=distance>13&&distance<8200;
    if(disposed||active===needed)return;
    active=needed;
    if(!active){stopTask();return;}
    if(!requested)load();else if(view&&remaining&&task===null)task=schedule(build);
  },dispose(){disposed=true;stopTask();abort.abort();view=null;roofs=null;walls=null;}};
}

function addViaduct(T,f,sample,A) {
  const steel=new Batch(T),web=new Batch(T),stone=new Batch(T),timber=new Batch(T),glass=new Batch(T);
  const black=0x41494a, edge=0x596263, weathered=0x8b8276,rail=0x90918c;
  const neutral=0xffffff,upper=f.upper,low=f.low,at=f.position;
  const corners=(b0,b1,r0,r1)=>[[b0,r0],[b1,r0],[b1,r1],[b0,r1]].map(([b,r])=>f.groundPoint(b,r));
  function plank(batch,b0,b1,r0,r1,height,col=neutral) {
    const pts=corners(b0,b1,r0,r1);
    batch.face(pts.map(([x,z])=>[x,height,z]),col,[[r0/3.5,b0/3.5],[r0/3.5,b1/3.5],[r1/3.5,b1/3.5],[r1/3.5,b0/3.5]]);
  }
  function sill(b,r0,r1,y0,y1,col) {
    timber.face([at(b,r0,y0),at(b,r1,y0),at(b,r1,y1),at(b,r0,y1)],col,[[r0/3.5,y0/3.5],[r1/3.5,y0/3.5],[r1/3.5,y1/3.5],[r0/3.5,y1/3.5]]);
  }
  function extrusion(batch,b0,b1,r0,r1,y0,y1,color) {batch.box(corners(b0,b1,r0,r1),y0,y1,color);}
  const approachEnd=50;
  function cross(station,right,height) {
    const [x,z]=f.at(station,right);
    if(station<=45)return [x,height,z];
    // Each terminal paving strip ends on the transverse back edge of the
    // timber landing. The previous skewed end spanned the tops of several steps.
    const original=f.local(x,z), centre=f.at(station,0),end=f.at(approachEnd,0);
    const aligned=f.local(...centre).back+f.landingBack-f.local(...end).back;
    return at(mix(original.back,aligned,smooth(45,approachEnd,station)),original.right,height);
  }
  function strip(s0,s1,lo0,lo1,hi0,hi1,height,batch,shade=neutral) {
    batch.face([cross(s0,lo0,height),cross(s1,lo1,height),cross(s1,hi1,height),cross(s0,hi0,height)],shade,
      [[s0/3.15,lo0/3.15],[s1/3.15,lo1/3.15],[s1/3.15,hi1/3.15],[s0/3.15,hi0/3.15]]);
  }
  // Deck envelope reconstructed around registered planting and the venue plan.
  // Varying extents are in metres from the traced path; rail alignment is illustrative.
  const sections=[[-15,7.65,5.6],[0,7.55,5.7],[8,7.22,5.86],[20,6.82,6.15],
    [32,6.35,6.34],[39,6.26,6.4],[44,7.43,6.7],[48,8.45,7.3],[53.2,8.72,8.35]];
  function width(station,sign){
    const i=sections.findIndex(row=>row[0]>=station);
    if(i<=0) return sections[i<0?sections.length-1:0][sign<0?1:2];
    const a=sections[i-1],b=sections[i],k=sign<0?1:2;
    return mix(a[k],b[k],(station-a[0])/(b[0]-a[0]));
  }
  for(let s=-15;s<approachEnd;s+=1.8){
    const n=Math.min(approachEnd,s+1.8);

    strip(s,n,-width(s,-1),-width(n,-1),width(s,1),width(n,1),upper,stone);
    for(const sign of [-1,1]){
      const a=width(s,sign)*sign,b=width(n,sign)*sign;
      const e0=cross(s,a,upper+.045),e1=cross(n,b,upper+.045);
      steel.beam(e0,e1,.26,.22,edge);
      steel.beam(cross(s,a,upper-.46),cross(n,b,upper-.46),.30,.78,black);
      steel.beam(cross(s,a,upper-.98),cross(n,b,upper-.98),.53,.13,black);
      steel.beam(cross(s,a,upper+.96),cross(n,b,upper+.96),.075,.065,rail);
      for(const h of [.39,.68])steel.beam(cross(s,a,upper+h),cross(n,b,upper+h),.022,.022,rail);
      steel.beam(cross(s,a,upper+.04),cross(s,a,upper+.96),.060,.056,edge);

    }
    const t=Math.round((s+15)/1.8);
    if(t%5===0)steel.beam(cross(s,-width(s,-1),upper-.83),cross(s,width(s,1),upper-.83),.22,.53,black);
    if(t%9===2){
      for(const offset of [-3.4,4.54]){
        const [x,z]=f.at(s,offset),foot=sample(x,z);
        steel.beam([x,foot-.16,z],[x,upper-.62,z],.50,.53,black);
        steel.beam([x,upper-2.1,z],cross(s+1.4,offset,upper-.74),.15,.16,edge);
        steel.beam([x,upper-2.1,z],cross(s-1.4,offset,upper-.74),.15,.16,edge);
      }
    }
  }
  // The registered aisle moves down beside four deep seating tiers. Each low
  // tread and its visible riser use exactly the same profile as support().
  const rightWall=f.rightStage,leftWall=f.leftStage,aisleEdge=f.aisleRight;
  function aisleTread(b0,b1,y,tint=neutral){
    const r0=f.aisleLeft(b0),r1=f.aisleLeft(b1);
    const uv=(r,b)=>[r/3.5,b/3.5];
    timber.face([at(b0,r0,y),at(b1,r1,y),at(b1,aisleEdge,y),at(b0,aisleEdge,y)],tint,
      [uv(r0,b0),uv(r1,b1),uv(aisleEdge,b1),uv(aisleEdge,b0)]);
  }
  plank(timber,-.91,f.tierLow,leftWall,rightWall,low);
  const pitch=(f.tierHigh-f.tierLow)/f.stepCount;
  for(let i=0;i<f.stepCount;i++){
    const b0=f.tierLow+i*pitch,b1=b0+pitch,y=f.step((b0+b1)/2);
    // The narrow leading strip owns this part of the surface. The board begins
    // at its back edge; two overlapping triangles no longer share a tread.
    aisleTread(b0+.046,b1,y);
    aisleTread(b0,b0+.046,y,0xeae9dc);
    sill(b0,f.aisleLeft(b0),aisleEdge,y-(upper-low)/f.stepCount,y,0x93897b);
  }
  // Front edges are timber-boarded seat faces with a recess below each lip.
  const seats=5,spacing=(f.tierHigh-f.tierLow)/seats;
  for(let i=0;i<seats;i++){
    const b0=f.tierLow+i*spacing,b1=b0+spacing,y=low+(upper-low)*(i+1)/seats;
    const right=rightWall-.06;
    plank(timber,b0+.07,b1,aisleEdge+.01,right,y);
    sill(b0,aisleEdge,right,y-(upper-low)/seats,y-.07,weathered);
    extrusion(steel,b0-.037,b0+.07,aisleEdge,right,y-.085,y,0xaa9d87);
    for(let k=1;k<4;k++)sill(b0-.007,aisleEdge,right,y-(upper-low)/seats+.07*k,y-(upper-low)/seats+.07*k+.008,0x655d53);
  }
  plank(timber,f.tierHigh,f.landingBack,f.leftUpper,rightWall,upper);
  // Close the exposed concrete edge on the outside of the aisle. Only the
  // supported wooden opening remains in front of the player.
  function edgeRail(b,l,r){
    if(r-l<.08)return;
    for(const h of [.42,.96])steel.beam(at(b,l,upper+h),at(b,r,upper+h),.078,.072,rail);
    steel.beam(at(b,l,upper-.08),at(b,r,upper-.08),.19,.29,edge);
    const count=Math.ceil((r-l)/1.7);
    for(let i=0;i<=count;i++){const x=mix(l,r,i/count);steel.beam(at(b,x,upper),at(b,x,upper+.96),.065,.065,black);}
  }
  const west=cross(approachEnd,-width(approachEnd,-1),upper),east=cross(approachEnd,width(approachEnd,1),upper);
  edgeRail(f.landingBack,f.local(west[0],west[2]).right,f.leftUpper-.05);
  edgeRail(f.landingBack,f.local(east[0],east[2]).right,rightWall+.08);
  // Outer floor / box section below the bleachers. The stage rear remains open
  // to 10th Avenue only through panes, with solid steel below sill height.
  extrusion(steel,-1.18,13.4,leftWall-.30,rightWall+.30,low-1.02,low-.10,black);
  extrusion(steel,-1.19,-.91,leftWall-.15,rightWall+.18,low-.25,low+.40,edge);
  const paneBase=low+.38,paneTop=low+2.26, girderTop=paneTop+.66;
  const span=rightWall-leftWall, numPanes=4;
  for(let i=0;i<numPanes;i++){
    const l=leftWall+span*i/numPanes,r=leftWall+span*(i+1)/numPanes;
    glass.face([at(-1.02,l+.105,paneBase),at(-1.02,r-.105,paneBase),at(-1.02,r-.105,paneTop),at(-1.02,l+.105,paneTop)],0xaac2c5);
    for(const x of i===0?[l,r]:[r])extrusion(steel,-1.26,-.91,x-.096,x+.096,paneBase-.05,paneTop+.34,black);
  }
  function girder(back,farBack,y0,y1) {
    const l=leftWall-.13,r=rightWall+.13, thickness=.026;
    const rivet=(right,y)=>{
      // Shallow domed heads with a lit shoulder, in the connected steel batch.
      const peak=steel.point(at(back+.048,right,y),0x92a0a5);
      const rim=[];
      for(let i=0;i<8;i++){
        const a=i*TAU/8,ry=.022*Math.sin(a);
        rim.push(steel.point(at(back+.028,right+.022*Math.cos(a),y+ry),ry>0?0x839198:0x40494d));
      }
      rim.forEach((j,i)=>steel.idx.push(peak,j,rim[(i+1)%rim.length]));
    };
    const count=7;
    for(let i=0;i<count;i++){
      const a=mix(l,r,i/count),end=mix(l,r,(i+1)/count);
      const u0=i*.38+.02,u1=u0+.36;
      web.face([at(back+.005,a,y0),at(back+.005,end,y0),at(back+.005,end,y1),at(back+.005,a,y1)],
       i%3===1?0xe0e7e9:0xf8fbfa,[[u0,0],[u1,0],[u1,1],[u0,1]]);
      if(i>0){
        extrusion(steel,back,back+.027,a-.036,a+.036,y0,y1,0x63747e);
        for(let y=y0+.065;y<y1-.04;y+=.103)rivet(a,y);
      }
      for(let j=0;j<7;j++){
        const rr=mix(a+.10,end-.10,j/6);
        rivet(rr,y1-.050);
        if(y1-y0>.20)rivet(rr,y0+.050);
      }
    }
    extrusion(steel,farBack-.025,back+.047,l,r,y1-.008,y1+thickness,0x83929a);
    extrusion(steel,farBack-.023,back+.045,l,r,y0-thickness,y0+.008,0x485760);
  }
  for(const [y,w,h] of [[paneTop,.38,.24],[girderTop,.43,.13],[paneBase,.23,.10]]){
    const front=-1.05+w/2,rear=-1.05-w/2;
    extrusion(steel,rear,front,leftWall-.13,rightWall+.13,y-.06,y+h,edge);
    girder(front,rear,y-.06,y+h);
  }
  girder(-.91,-1.19,low-.22,low+.395);
  // Low perforated viaduct parapet above the glazing, visible on both sides.
  for(let i=0;i<=32;i++){
    const r=mix(leftWall,rightWall,i/32);
    steel.beam(at(-1.02,r,paneTop+.20),at(-1.02,r,girderTop),.045,.055,black);
    if(i%2===0 && i<32)steel.beam(at(-1.02,r,paneTop+.20),at(-1.02,r+span/32,girderTop),.035,.045,edge);
  }
  for(const leftSide of [true,false]){
    const sideAt=b=>leftSide?f.aisleLeft(b)-.08:rightWall+.08;
    // Match the edges of the 14 actual treads exactly, including their flare.
    const joins=[-.89,f.tierLow,...Array.from({length:f.stepCount},(_,i)=>f.tierLow+(i+1)*pitch),f.landingBack];
    for(let i=1;i<joins.length;i++){
      const b0=joins[i-1],b1=joins[i],r0=sideAt(b0),r1=sideAt(b1);
      const y0=f.step((b0+b1)/2);
      for(const [height,thickness] of [[upper+.90,.074],[upper+.38,.04],[low-.10,.074]]){
        steel.beam(at(b0,r0,height),at(b1,r1,height),thickness,thickness,rail);
      }
      if(i===1||i%2===0||i===joins.length-1)steel.beam(at(b0,r0,low-.10),at(b0,r0,upper+.92),.078,.075,black);
      timber.face([at(b0,r0,y0-.16),at(b1,r1,y0-.16),at(b1,r1,upper+.21),at(b0,r0,upper+.21)],0xd1c7ba,
        [[y0/3.5,b0/3.5],[y0/3.5,b1/3.5],[(upper+.21)/3.5,b1/3.5],[(upper+.21)/3.5,b0/3.5]]);
    }
  }
  A.add(steel,A.plain,'Park steelwork, timber seats and cut-out window',1250);
  A.add(web,A.steel,'Painted girder plates at the viewing glass',740);
  A.add(timber,A.wood,'Weathered timber treads and audience terraces',970);
  A.add(stone,A.paver,'High Line precast concrete walking planks',1100);
  A.add(glass,A.glass,'Street-facing glazing',610);
}

function addRoad(T,f,sample,A) {
  const street=new Batch(T), sidewalk=new Batch(T), lines=new Batch(T),lights=new Batch(T), rng=random(105);
  const y=(b,r,raise)=>{const [x,z]=f.groundPoint(b,r);return sample(x,z)+raise;};
  const pt=(b,r,h)=>f.position(b,r,y(b,r,h));
  function plane(batch,b0,b1,r0,r1,h,color){
    batch.face([pt(b0,r0,h),pt(b0,r1,h),pt(b1,r1,h),pt(b1,r0,h)],color,
      [[b0/4,r0/4],[b0/4,r1/4],[b1/4,r1/4],[b1/4,r0/4]]);
  }
  const roadMid=4.3,roadLeft=roadMid-7.15,roadRight=roadMid+7.15;
  for(let back=-823;back< -271;back+=12){
    plane(street,back,Math.min(-271,back+12),roadLeft,roadRight,.095,0xb0b0aa);
  }
  if(A.avenue){
    const horizon=new Batch(T),back=-1480,l=roadMid-165,r=roadMid+166;
    const bottom=y(-405,roadMid,-2.2),top=bottom+373;
    horizon.face([f.position(back,l,bottom),f.position(back,r,bottom),f.position(back,r,top),f.position(back,l,top)],
      0xffffff,[[0,0],[1,0],[1,1],[0,1]]);
    A.add(horizon,A.avenue,'Photographed northward skyline beyond the surveyed blocks',88);
  }
  const crossings=[-177,-99,-12,65];
  // The immediately visible block aprons have a finished street-level surface.
  // The DEM and aerial continue beyond these Chelsea blocks.
  for(let back=-247;back<110;back+=4.5){
    for(let right=-42;right<50;right+=4.5)plane(sidewalk,back,back+4.5,right,right+4.5,.032,0xbbb7aa);
  }
  function isIntersection(back) {return crossings.some(station=>Math.abs(back-station)<5.8);}
  for(let back=-271;back<115;back+=3.7){
    const next=back+3.7;
    plane(street,back,next,roadLeft,roadRight,.094,0xb0b0aa);
    for(const [lo,hi] of [[roadLeft-3.2,roadLeft-.03],[roadRight+.03,roadRight+3.15]]){
      if(!isIntersection((back+next)/2))plane(sidewalk,back,next,lo,hi,.19,0xd1cfc4);
    }
    if(isIntersection((back+next)/2))continue;
    for(let lane=1;lane<4;lane++){
      const r=roadLeft+lane*3.575;
      if(Math.floor((back+271)/3.7)%3===0)plane(lines,back,next-.55,r-.04,r+.04,.125,0xd7d5c9);
    }
  }
  for(const cross of crossings) {
    for(let r=-100;r<95;r+=5){plane(street,cross-4.0,cross+4.0,r,r+5,.079,0xaaaba8);}
    for(const back of [cross-5.65,cross+5.15]){
      for(let r=roadLeft+.25;r<roadRight-.3;r+=1.22)plane(lines,back-.94,back+1.13,r,r+.51,.139,0xdeddd4);
    }
    // NYC signal housings hang at the outer lane, clearing the traffic below.
    if(cross< -110 || cross>32)continue;
    const poleR=roadRight+.62,base=y(cross,poleR,.16),hangR=roadRight-1.9;
    lights.beam(f.position(cross,poleR,base),f.position(cross,poleR,base+5.45),.107,.105,0x727d7c);
    lights.beam(f.position(cross,poleR,base+5.36),f.position(cross,hangR,base+5.28),.074,.068,0x777e77);
    const screen=[[cross-.12,hangR-.15],[cross+.12,hangR-.15],[cross+.12,hangR+.15],[cross-.12,hangR+.15]].map(([b,r])=>f.groundPoint(b,r));
    lights.box(screen,base+4.38,base+5.28,0xb98b3e);
    for(let j=0;j<3;j++){
      const lighting=j===2?0x739674:0x4c5047;
      lights.face([f.position(cross+.125,hangR-.08,base+4.47+j*.26),f.position(cross+.125,hangR+.08,base+4.47+j*.26),
        f.position(cross+.125,hangR+.08,base+4.63+j*.26),f.position(cross+.125,hangR-.08,base+4.63+j*.26)],lighting);
    }
  }
  // The One High Line block opens onto a public planted plaza west of Tenth
  // between 17th and 18th. Beds, individual trees and seats are representative.
  const plaza=new Batch(T),trees=new Batch(T);
  for(const [b,r,length,breadth] of [[-36,-13.5,15,4.6],[-57,-17.4,13,5.1],[-77,-11.8,9.4,3.3]]){
    const ring=[];
    for(let i=0;i<22;i++){
      const a=TAU*i/22;
      const bb=b+Math.cos(a)*length,rr=r+Math.sin(a)*breadth;
      ring.push([bb,rr]);
    }
    for(let i=0;i<ring.length;i++){
      const next=ring[(i+1)%ring.length],here=ring[i];
      const p0=pt(...here,.30),p1=pt(...next,.30);
      plaza.face([pt(b,r,.32),p0,p1],i%3?0x77744f:0x818259);
      plaza.face([pt(...here,.038),p0,p1,pt(...next,.038)],0xb2a695);
    }
    for(let i=-1;i<=1;i++){
      const bx=b+i*length*.51,rx=r+(rng()-.5)*breadth*.62;
      const [x,z]=f.groundPoint(bx,rx),base=sample(x,z)+.26,h=3.3+1.5*rng();
      const joint=[x+.14,base+h*.65,z-.06];
      trees.beam([x,base,z],joint,.19,.20,0x665c4c);
      for(let j=0;j<7;j++){
        const a=rng()*TAU,rad=1.0+1.25*rng(),end=[joint[0]+Math.cos(a)*rad,base+h+.62*rng(),joint[2]+Math.sin(a)*rad];
        trees.beam(joint,end,.059,.065,0x74644f);
        for(let k=0;k<13;k++){
          const dx=(rng()-.5)*1.6,dz=(rng()-.5)*1.5,dy=.17+.7*rng();
          const col=[0x92a368,0x89965f,0xa0a873,0x6e8558][k%4],l=[end[0]+dx,end[1]+dy,end[2]+dz];
          trees.face([[l[0]-.20,l[1]-.21,l[2]],[l[0]+.35,l[1],l[2]-.14],[l[0]+.05,l[1]+.34,l[2]+.06]],col);
        }
      }
    }
    for(const bx of [b-length*.40,b+length*.37]){
      const rr=r+breadth+1.4,y0=y(bx,rr,.08);
      const corners=[[bx-1.35,rr-.26],[bx+1.35,rr-.26],[bx+1.35,rr+.26],[bx-1.35,rr+.26]].map(([bb,rv])=>f.groundPoint(bb,rv));
      plaza.box(corners,y0+.37,y0+.49,0x977c5f);
      for(const s of [-.87,.87])plaza.beam(f.position(bx+s,rr,y0),f.position(bx+s,rr,y0+.42),.11,.22,0x5f625a);
    }
  }
  A.add(plaza,A.plain,'Tenth Avenue plaza beds and seating',640);
  A.add(trees,A.plain,'West Chelsea plaza trees',470);
  A.add(sidewalk,A.paver,'Chelsea block pavements',1600);A.add(street,A.asphalt,'Tenth Avenue and cross streets',2200);A.add(lines,A.plain,'Lane dividers and pedestrian crossings',740);
  A.add(lights,A.plain,'Signal masts at West 17th Street',620);
  const body=new Batch(T),bits=new Batch(T),tyres=new Batch(T);
  function shell(batch,rings,colours) {
    const ids=rings.map(([z,w,h,hip])=>[[-w*.94,hip,z],[-w,h-.09,z],[-w*.76,h,z],[w*.76,h,z],[w,h-.09,z],[w*.94,hip,z]]);
    for(let i=1;i<ids.length;i++)for(let k=0;k<5;k++)batch.face([ids[i-1][k],ids[i][k],ids[i][k+1],ids[i-1][k+1]],colours[i-1]);
    for(const side of [ids[0],ids.at(-1)]){
      batch.face([side[0],side[1],side[4],side[5]],colours[0]);batch.face([side[1],side[2],side[3],side[4]],colours[0]);
    }
  }
  // Rounded fenders, sloped greenhouse, lamp faces and dark wheel profiles
  // share geometry across the northbound cars. Forward is +z.
  shell(body,[[-2.13,.77,.74,.34],[-1.68,.88,.89,.31],[-.98,.92,.94,.31],[.93,.91,.91,.30],[1.67,.87,.80,.30],[2.12,.75,.72,.32]],Array(5).fill(0xffffff));
  shell(bits,[[-1.27,.76,.88,.79],[-.64,.71,1.39,.82],[.46,.70,1.41,.82],[1.16,.79,.90,.79]],
    [0x586971,0x77878d,0x647983]);
  // A dark underbody meets the roadway below the four tyres.
  for(let j=0;j<18;j++){
    const a=TAU*j/18,b=TAU*(j+1)/18;
    tyres.face([[0,.035,0],[1.02*Math.cos(a),.035,2.12*Math.sin(a)],[1.02*Math.cos(b),.035,2.12*Math.sin(b)]],0x545550);
  }
  for(const side of [-1,1]){
    for(const z of [-1.29,1.34]){
      const rings=[];
      for(const sideX of [.79,.93]){
        const ring=[];
        for(let j=0;j<10;j++){
          const a=TAU*j/10;ring.push([side*sideX,.35+.31*Math.cos(a),z+.31*Math.sin(a)]);
        }
        rings.push(ring);
      }
      for(let j=0;j<10;j++){
        const k=(j+1)%10;tyres.face([rings[0][j],rings[1][j],rings[1][k],rings[0][k]],0x343634);
        tyres.face([[side*.933,.35,z],rings[1][j],rings[1][k]],j%2?0x727674:0x626765);
      }
    }
    for(const [z,c] of [[2.123,0xe5d9a8],[-2.134,0xb45f50]]){
      bits.face([[side*.70,.63,z],[side*.44,.63,z],[side*.44,.71,z],[side*.70,.71,z]],c);
    }
    bits.beam([side*.735,.86,-.24],[side*.677,1.35,-.24],.035,.052,0x4d5351);
    bits.beam([side*.81,.98,.47],[side*1.01,1.00,.53],.092,.15,0x56636a);
    bits.beam([side*.84,.82,-.58],[side*.86,.82,-.37],.035,.035,0x303a40);
  }
  bits.face([[-.34,.52,2.13],[-.34,.64,2.13],[.34,.64,2.13],[.34,.52,2.13]],0x454746);
  bits.face([[-.19,.49,2.136],[-.19,.59,2.136],[.19,.59,2.136],[.19,.49,2.136]],0xc39957);
  const count=15,carColors=[0xb8babe,0x626a70,0xe2e0d7,0xc19439,0x748188,0x645854,0x454d52];
  const models=[body,bits,tyres].map((batch,i)=>{
    const geometry=batch.geometry(), mesh=new T.InstancedMesh(geometry,A.plain,count);
    mesh.name=['Northbound vehicle paint','Vehicle cabin and lamps','Wheel contact'][i];
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
    A.register(mesh,geometry,1050);return mesh;
  });
  const traffic=Array.from({length:count},(_,i)=>{
    const lane=i%4;models[0].setColorAt(i,paint(T,carColors[(i+Math.floor(rng()*4))%carColors.length]));
    return {lane,phase:i*18.71+rng()*4, speed:[5.3,6.4,5.88,6.02][lane],scale:.92+rng()*.17};
  });
  models[0].instanceColor.needsUpdate=true;
  const car=new T.Object3D(), heading=Math.atan2(f.fx,f.fz);
  function move(seconds){
    traffic.forEach((v,i)=>{
      const back=81-((seconds*v.speed+v.phase)%294+294)%294,r=roadLeft+(v.lane+.5)*3.575;
      const [x,z]=f.groundPoint(back,r);
      car.position.set(x,y(back,r,.104),z);car.rotation.y=heading;
      const frontHeight=y(back-1,r,0),rearHeight=y(back+1,r,0);
      car.rotation.order='YXZ';car.rotation.x=-Math.atan2(frontHeight-rearHeight,2);
      car.scale.set(v.scale,1,v.scale);car.updateMatrix();
      for(const mesh of models)mesh.setMatrixAt(i,car.matrix);
    });
    for(const mesh of models)mesh.instanceMatrix.needsUpdate=true;
  }
  move(0);return move;
}

/** Urban street/upper-rail adapter. Player footprint remains inside the upper
 * promenade, stair aisle or stage. Street level is scenery. The supplied sample
 * is the same terrain source as the host. Elapsed time is active session seconds.
 */
export async function makeHighline(T,scene,{route,sample,surfaceImagery,signal}) {
  if(!Array.isArray(route)||route.length<2||typeof sample!=='function')throw Error('城市步道缺少路线或街面高程');
  signal?.throwIfAborted();
  const response=await fetch(blocksURL,{signal});
  if(!response.ok)throw Error('城市实测楼体载入失败 '+response.status);
  const blocks=await response.json();signal?.throwIfAborted();
  const f=siteFrame(route),root=new T.Group(),materials=new Set(),textures=new Set(),geometries=new Set(),objects=[];
  let dead=false,zoom=4,district=null;
  const photoAbort=new AbortController();
  const cityUniforms={cityZoom:{value:4},cityNear:{value:null},cityNearOn:{value:0},cityWide:{value:null},cityWideOn:{value:0},
    cityClose:{value:null},cityCloseOn:{value:0}};
  let closeRequested=false;
  async function loadRoofPhoto(){
    closeRequested=true;
    try{
      const url=new URL('./assets/national-trails/highline/roof-photo.jpg',import.meta.url);
      const tex=await observedTexture(T,url,photoAbort.signal);
      if(!tex)return;if(dead){tex.dispose();return;}
      tex.colorSpace=T.NoColorSpace;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
      textures.add(tex);cityUniforms.cityClose.value=tex;cityUniforms.cityCloseOn.value=1;
    }catch{/* Other registered resolutions continue to cover the roofs. */}
  }
  root.name='The High Line · Tenth Avenue Square';
  function material(texture,params={}){
    if(texture)textures.add(texture);
    const Model=params.shininess?T.MeshPhongMaterial:T.MeshLambertMaterial;
    const m=new Model({vertexColors:true,side:T.DoubleSide,...(texture?{map:texture}:{}),...params});
    materials.add(m);return m;
  }
  function register(mesh,geom,limit,minimum=0){mesh.visible=zoom>=minimum&&zoom<limit;root.add(mesh);geometries.add(geom);objects.push({mesh,limit,minimum});}
  function add(batch,mat,name,limit,minimum=0){
    if(!batch.idx.length)return;
    const g=batch.geometry(!mat.isMeshBasicMaterial),mesh=new T.Mesh(g,mat);mesh.name=name;register(mesh,g,limit,minimum);
  }
  function dispose(){
    if(dead)return; dead=true;root.removeFromParent();district?.dispose();photoAbort.abort();
    for(const {mesh} of objects)if(mesh.isInstancedMesh)mesh.dispose();
    for(const tex of textures)tex.dispose(); for(const m of materials)m.dispose();
    for(const g of geometries)g.dispose(); root.clear();
    signal?.removeEventListener('abort',dispose);
  }
  try {
    const names=['red','stone','ochre','casement','travertine','bay','deck','steel','avenue'];
    const maps={};
    await Promise.all(names.map(async name=>{
      try{const tex=await observedTexture(T,name,signal);if(tex){textures.add(tex);maps[name]=tex;}}
      catch{/* The procedural material remains available if the individual image is unavailable. */}
    }));
    signal?.throwIfAborted();
    maps.deck?.repeat.set(1.3,2.65);
    let avenue=null;
    if(maps.avenue){
      maps.avenue.wrapS=maps.avenue.wrapT=T.ClampToEdgeWrapping;
      avenue=new T.MeshBasicMaterial({map:maps.avenue,vertexColors:true,transparent:true,depthWrite:false,side:T.FrontSide});
      materials.add(avenue);
    }
    const asphalt=texture(T,256,(c,w)=>{
      const noise=random(806);c.fillStyle='#8d9090';c.fillRect(0,0,w,w);
      for(let i=0;i<25000;i++){
        c.fillStyle=noise()<.5?'rgba(44,46,44,.29)':'rgba(210,202,183,.25)';
        c.fillRect(noise()*w,noise()*w,.7+noise()*1.2,.8+noise()*.8);
      }
    });
    const specs=[['red',0],['stone',1],['ochre',2],[null,3],['casement',4],['travertine',2],['bay',4]];
    const roofMat=(outer)=>{
      const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});materials.add(mat);
      return cityBuildingShader(mat,cityUniforms,{roof:true,outer});
    };
    const farGlass=texture(T,128,(c,w)=>{
      c.fillStyle='#eeefeb';c.fillRect(0,0,w,w);
      for(let j=0;j<4;j++)for(let i=0;i<4;i++){
        c.fillStyle=['#76888e','#87979a','#859198','#9ba4a1'][(i+j*3)%4];
        c.fillRect(i*32+6,j*32+5,21,21);
      }
    });
    const distantWall=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,...(farGlass?{map:farGlass}:{})});
    if(farGlass)textures.add(farGlass);materials.add(distantWall);
    const assets={register,add,plain:material(null),wood:material(maps.deck||pavingTile(T,true)),steel:material(maps.steel,{shininess:23,specular:0x364956}),avenue,paver:material(pavingTile(T,false)),asphalt:material(asphalt),
      glass:material(null,{transparent:true,opacity:.17,depthWrite:false,forceSinglePass:true}),
      roof:roofMat(false),outerRoof:roofMat(true),outerWall:cityBuildingShader(distantWall,cityUniforms,{outer:true}),
      facades:specs.map(([name,fallback],i)=>cityBuildingShader(material(maps[name]||facadeTile(T,fallback),
       i>=3?{shininess:i===5?13:29,specular:i===5?0x292722:0x464c50}:{}),cityUniforms))};
    const solids=addBlocks(T,blocks,f,sample,assets);
    district=districtBuildings(T,assets,sample);
    addViaduct(T,f,sample,assets);
    const moveCars=addRoad(T,f,sample,assets);
    signal?.throwIfAborted();scene.add(root);signal?.addEventListener('abort',dispose,{once:true});
    const insideBuilding=(p,x,z)=>x>=p.x0 && x<=p.x1 && z>=p.z0 && z<=p.z1 &&
      pointInside(p.outer,x,z) && !p.holes.some(ring=>pointInside(ring,x,z));
    function cameraGround(x,z) {
      const {back,right}=f.local(x,z),ground=sample(x,z),nearest=nearestTrail(route,x,z);
      let elevation=ground;
      if(back>=-1.1 && back<16.4 && right>=-1.9 && right<=11.3)elevation=Math.max(ground,f.step(back));
      else if(nearest.station>.01 && nearest.station<f.length && nearest.distance<4.25)elevation=Math.max(ground,f.upper);
      return elevation;
    }
    const anchor=new T.Vector3(),desired=new T.Vector3(),delta=new T.Vector3(),point=new T.Vector3(),aim=new T.Vector3();
    function roofEntry(s,dx,dz,max){
      const tx=anchor.x+dx*max,tz=anchor.z+dz*max;
      if(Math.max(anchor.x,tx)<s.x0||Math.min(anchor.x,tx)>s.x1||Math.max(anchor.z,tz)<s.z0||Math.min(anchor.z,tz)>s.z1)return Infinity;
      let nearest=Infinity;
      for(let k=0;k<s.outer.length;k++){
        const a=s.outer[k],b=s.outer[(k+1)%s.outer.length],ex=b[0]-a[0],ez=b[1]-a[1],den=dx*ez-dz*ex;
        if(Math.abs(den)<.00001)continue;
        const qx=a[0]-anchor.x,qz=a[1]-anchor.z,t=(qx*ez-qz*ex)/den,v=(qx*dz-qz*dx)/den;
        if(v>=0&&v<=1&&t>.25&&t<max)nearest=Math.min(nearest,t);
      }
      return nearest;
    }
    function clipCamera(camera,foot) {
      if(zoom>3650)return;
      anchor.set(foot[0],foot[1]+1.54,foot[2]);desired.copy(camera.position);delta.subVectors(desired,anchor);
      const length=delta.length();if(length<.36)return;
      const horizontal=Math.hypot(delta.x,delta.z);
      const blend=smooth(9,34,zoom)*(1-smooth(850,3650,zoom));
      if(blend>0&&horizontal>.08){
        const dx=delta.x/horizontal,dz=delta.z/horizontal,original=Math.atan2(delta.y,horizontal);
        let clearAngle=original;
        for(const solid of solids){
          if(solid.y1<=anchor.y+.2)continue;
          const entry=roofEntry(solid,dx,dz,Math.min(horizontal+4,210));
          if(!Number.isFinite(entry))continue;
          // Clear the measured roof, or keep a short orbit in this street
          // before it reaches the near wall. Both solutions keep its radius.
          const before=Math.acos(clamp((entry-1.1)/length,0,1));
          const over=Math.atan2(solid.y1+1.6-anchor.y,Math.max(.25,entry-.8));
          clearAngle=Math.max(clearAngle,Math.min(1.505,Math.min(before,over)+.055));
        }
        camera.getWorldDirection(aim).multiplyScalar(length).add(desired);
        const a=mix(original,clearAngle,blend),h=length*Math.cos(a);
        camera.position.set(anchor.x+dx*h,anchor.y+length*Math.sin(a),anchor.z+dz*h);
        // A clear centre ray can still leave the lower half of a portrait view
        // inside a nearby roof. Reserve space for the foreground of that lens.
        const rise=smooth(18,60,zoom)*(1-smooth(185,580,zoom));
        if(rise>0){
          const x=camera.position.x,z=camera.position.z,eye=camera.position.y;
          const reach=Math.min(38,zoom*.46),topRoom=clamp(zoom*.66,9,65);
          let foreground=0;
          for(const s of solids){
            if(s.y1<anchor.y+3)continue;
            const gap=Math.hypot(Math.max(0,s.x0-x,x-s.x1),Math.max(0,s.z0-z,z-s.z1));
            if(gap>=reach)continue;
            const pressure=(1-smooth(0,reach,gap))*rise;
            foreground=Math.max(foreground,pressure*smooth(6,30,s.y1-anchor.y));
            const lift=Math.max(0,s.y1+topRoom-eye)*pressure;
            camera.position.y=Math.max(camera.position.y,eye+lift);
          }
          // In the downtown canyon give the avenue room in front of the
          // player's foot, which stays in the lower central part of the frame.
          const lead=Math.min(34,zoom*.38)*foreground;
          aim.x-=lead*dx;aim.z-=lead*dz;
        }
        camera.lookAt(aim);camera.updateMatrixWorld();delta.subVectors(camera.position,anchor);
      }
      if(zoom>35)return;
      // Keep the camera on the viewing deck when the player turns back at the glass.
      // The wall spans the stage width; clear views above and beside it remain free.
      const eye=f.local(anchor.x,anchor.z),wanted=f.local(camera.position.x,camera.position.z);
      const face=-.72;
      if(eye.back>face && wanted.back<face){
        const t=(eye.back-face)/(eye.back-wanted.back);
        const lateral=mix(eye.right,wanted.right,t),y=anchor.y+delta.y*t;
        if(lateral>=-1.99 && lateral<=11.31 && y>=f.low-.65 && y<=f.low+3.31){
          camera.position.copy(anchor).addScaledVector(delta,Math.max(.035,t-.16/length));
          delta.subVectors(camera.position,anchor);
        }
      }
      const steps=Math.min(92,Math.ceil(delta.length()/.23));
      for(let i=1;i<=steps;i++){
        point.copy(anchor).addScaledVector(delta,i/steps);
        if(solids.some(s=>point.y>s.y0-.10 && point.y<s.y1+.12 && insideBuilding(s,point.x,point.z))){
          camera.position.copy(anchor).addScaledVector(delta,Math.max(.10,(i-1)/steps-.09/length));break;
        }
      }
    }
    return {support:f.support,allows:f.allowed,cameraGround,clipCamera,
      terraceProfile:{front:[f.fx,f.fz],tierLow:f.tierLow,tierHigh:f.tierHigh,stepCount:f.stepCount,
        landingBack:f.landingBack,aisleRight:f.aisleRight,rightStage:f.rightStage,
        aisleEdges:Array.from({length:f.stepCount+1},(_,i)=>{const back=mix(f.tierLow,f.tierHigh,i/f.stepCount);return[back,f.aisleLeft(back)];})},
      update({zoom:distance=4,elapsed=0}) {
        if(dead)return; zoom=distance;
        if(distance>12&&distance<620&&!closeRequested)loadRoofPhoto();
        const maps=surfaceImagery?.();
        cityUniforms.cityNear.value=maps?.local||null;cityUniforms.cityNearOn.value=maps?.local?1:0;
        cityUniforms.cityWide.value=maps?.city||null;cityUniforms.cityWideOn.value=maps?.city?1:0;
        cityUniforms.cityZoom.value=distance;district.update(distance);
        for(const {mesh,limit,minimum} of objects)mesh.visible=distance>=minimum&&distance<limit;
        if(distance<1050)moveCars(elapsed);
      },dispose};
  } catch(error){dispose();throw error;}
}
