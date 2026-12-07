import {colorScale} from './ten-trail-scenes-geometry.mjs';
import {buildingRegister,measuredRoofs,quayTrees,plantedDecks} from './cygnes-roof-survey.mjs';

const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const register=bytes(buildingRegister);
// Keep quantized parcels as read-only views. Layout uses half metres in the same
// east/up/south, IGN69 frame as the path. No per-frame triangulation or requests.
function unpack(){
  const data=new DataView(bytes(measuredRoofs).buffer),records=new Map();
  let cursor=0;
  const u16=()=>{const n=data.getUint16(cursor,true);cursor+=2;return n;};
  while(cursor<data.byteLength){
    const index=u16(),nv=u16(),nt=u16(),nr=data.getUint8(cursor++);
    const rings=Array.from({length:nr},u16),vertices=[];
    for(let i=0;i<nv;i++,cursor+=6)vertices.push([data.getInt16(cursor,true)/2,data.getInt16(cursor+4,true)/2,data.getInt16(cursor+2,true)/2]);
    const faces=Array.from({length:nt*3},()=>nv<256?data.getUint8(cursor++):u16());
    records.set(index,{vertices,faces,rings});
  }
  return records;
}
const roofs=unpack();
const decks=new Set(plantedDecks);
const gardenSurfaces=plantedDecks.map(index=>{
  const {vertices,faces}=roofs.get(index),x=vertices.map(v=>v[0]),z=vertices.map(v=>v[2]);
  return {vertices,faces,bounds:[Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)]};
});
export function quayTreeGround(x,z,ground){
  for(const {bounds,vertices,faces} of gardenSurfaces){
    if(x<bounds[0]||z<bounds[1]||x>bounds[2]||z>bounds[3])continue;
    for(let i=0;i<faces.length;i+=3){
      const a=vertices[faces[i]],b=vertices[faces[i+1]],c=vertices[faces[i+2]];
      const ax=b[0]-a[0],az=b[2]-a[2],bx=c[0]-a[0],bz=c[2]-a[2],den=ax*bz-az*bx;
      if(!den)continue;
      const u=((x-a[0])*bz-(z-a[2])*bx)/den,v=(ax*(z-a[2])-az*(x-a[0]))/den;
      if(u>=0&&v>=0&&u+v<=1)return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
    }
  }
  return ground;
}
export function forQuayTree(visitor){
  const view=new DataView(bytes(quayTrees).buffer);
  for(let i=0;i<view.byteLength;i+=7)visitor(view.getInt16(i,true)/2,view.getInt16(i+2,true)/2,view.getUint8(i+4)/2,view.getUint8(i+5)*2,view.getUint8(i+6));
}
const stone=[0xd5c5a9,0xc2ad90,0xe2d7be,0xd5c9b8,0xe4dbc6,0xb8a18a];
const concrete=[0xd2cfc0,0xa9aba4,0xdfd9ca,0xb8ada1,0xc0c2bc];
const metal=[0x9ca7a4,0xa2afae,0xb8aa91,0xb6bfc2];
function appearance(index,height,usage){
  const year=register[index*2+1]?1799+register[index*2+1]:0,levels=register[index*2];
  const noise=((index*2654435761)>>>0)/4294967296;
  const postwar=year>=1946||height>=38;
  let kind=postwar?(usage==='Résidentiel'?19:20):18;
  const palette=postwar?(height>60?metal:concrete):stone;
  let tint=palette[Math.min(palette.length-1,Math.floor(noise*palette.length))];
  if(index===32){kind=21;tint=0xa05142;} // Hotel at 61 quai de Grenelle, mapped tower footprint.
  if(index===31){kind=20;tint=0x82989b;} // Tour Totem glass over its in-situ concrete core.
  if(index===46){kind=20;tint=0x7392a0;} // Tour Cristal, faceted curtain wall.
  if(index===1646){kind=22;tint=0xb1bdc1;} // Maison de la Radio's administrative tower.
  // The Paris PLU heritage entry gives two stone base floors and upper
  // horizontal marble/loggia bands at 76–104 avenue du Président Kennedy.
  if(index===1526){kind=23;tint=0xd8d1bf;}
  const floor=levels&&height/levels>2.35&&height/levels<4.9?height/levels:postwar?3.03:3.17+.18*noise;
  return {kind,tint,floor,bay:(kind===18?2.65:kind===19||kind===23?4.15:kind===21?3.02:2.0)*(1.+noise*.11),postwar};
}
function stretch(batch,p,q,y0,style,origin,eave=Infinity){
  const [ax,ay,az]=p,[bx,by,bz]=q,L=Math.hypot(ax-bx,az-bz);
  // Build one complete facade bay at each end, including on a sloping eave.
  const u=origin/style.bay,v=(origin+L)/style.bay;
  // Register floor lines on the horizontal eave. A gable, parapet or stepped
  // headwall can slope above it without putting a diagonal through glazing.
  // Flat terraces may sit above the main eave on a stepped parcel. Retain
  // their occupied floors, applying the eave cap only at a genuinely sloping end.
  const localTop=Math.min(ay,by),sloping=Math.abs(ay-by)>.85;
  const cap=sloping?Math.min(localTop,eave):localTop,levels=(cap-y0)/style.floor;
  // Use one vertical datum over all subdivided edges. Cropping the last
  // incomplete bay at its sill prevents both a sliced pane and wavy floor bands.
  const fraction=levels-Math.floor(levels);
  const courses=style.kind!==25&&Number.isFinite(eave)&&fraction>.09&&fraction<.88?Math.floor(levels)+.08:levels;
  const wallTop=y0+courses*style.floor;
  const pa=[ax,wallTop,az],pb=[bx,wallTop,bz];
  if(wallTop>y0+.02)batch.face([ax,y0,az],pa,pb,[bx,y0,bz],style.tint,style.kind,[[u,0],[u,courses],[v,courses],[v,0]]);
  if(ay>wallTop+.02||by>wallTop+.02)batch.face(pa,p,q,pb,style.tint,style.kind===25?25:26);
  return L;
}
function balconies(batch,ring,base,height,style,centre,distance){
  if(distance>330||height<12)return;
  const signed=ring.reduce((acc,a,i)=>{const b=ring[(i+1)%ring.length];return acc+a[0]*b[1]-b[0]*a[1];},0)>0?1:-1;
  for(let i=0;i<ring.length;i++){
    const [ax,az]=ring[i],[bx,bz]=ring[(i+1)%ring.length],L=Math.hypot(bx-ax,bz-az);
    if(L<(style.kind===23?2.5:7.5))continue;
    const nx=(bz-az)/L*signed,nz=(ax-bx)/L*signed;
    const eye=[centre.x-(ax+bx)*.5,centre.z-(az+bz)*.5];
    if(nx*eye[0]+nz*eye[1]<Math.hypot(...eye)*.22)continue;
    const pt=(t,off,y)=>[ax+(bx-ax)*t+nx*off,y,az+(bz-az)*t+nz*off];
    const ledge=(y,depth,fascia,colour)=>{
      const a=pt(.015,depth,y),b=pt(.985,depth,y);
      batch.face(pt(.015,0,y),a,b,pt(.985,0,y),colorScale(colour,1.10),9);
      batch.face(a,pt(.015,depth,y-fascia),pt(.985,depth,y-fascia),b,colour,9);
    };
    if(style.kind===19||style.kind===23){
      // Recessed glazing and projecting floor edges are typological, not a
      // cadastral survey of balconies. Keep them inside the source facade span.
      for(let h=style.floor*2;h<height-.7;h+=style.floor)ledge(base+h,style.kind===23?1.1:.65,style.kind===23?.61:.32,colorScale(style.tint,.91));
    }else if(style.kind===18){
      for(const level of [2,5])if(height>style.floor*(level+.75))ledge(base+level*style.floor,.64,.26,colorScale(style.tint,.94));
      ledge(base+height-.18,.32,.33,colorScale(style.tint,1.02));
    }
  }
}
export function urbanBlock(ctx,index,building,batch){
  const [poly,base,height,usage]=building,ring=poly.slice(0,-1);
  const mx=ring.reduce((s,p)=>s+p[0],0)/ring.length,mz=ring.reduce((s,p)=>s+p[1],0)/ring.length;
  const style=appearance(index,height,usage),roof=roofs.get(index),near=ctx.near(mx,mz);
  const garden=decks.has(index);
  if(garden){style.kind=25;style.tint=0xa89e87;}
  if(roof){
    const {vertices,faces,rings}=roof;
    const boundary=vertices.slice(0,rings.reduce((s,n)=>s+n,0)).map(v=>v[1]).sort((a,b)=>a-b);
    const eave=garden?Infinity:Math.min(base+height,boundary[Math.floor(boundary.length*.20)]);
    if(!garden&&eave>base+2)style.floor=(eave-base)/Math.max(1,Math.round((eave-base)/style.floor));
    const v=vertices.map(p=>batch.vertex(p,0x919398,24,p[0],p[2]));
    for(let i=0;i<faces.length;i+=3)batch.triangle(v[faces[i]],v[faces[i+2]],v[faces[i+1]]);
    let start=0;
    for(const count of rings){
      let distance=0;
      for(let j=0;j<count;j++)distance+=stretch(batch,vertices[start+j],vertices[start+(j+1)%count],base,style,distance,eave);
      start+=count;
    }
  }else{
    const top=base+height,cap=ring.map(([x,z])=>[x,top,z]);
    let distance=0;
    for(let j=0;j<ring.length;j++)distance+=stretch(batch,cap[j],cap[(j+1)%ring.length],base,style,distance);
    const xy=ring.map(([x,z])=>new ctx.T.Vector2(x,z)),v=cap.map(p=>batch.vertex(p,0x91949a,24,p[0],p[2]));
    for(const [a,b,c] of ctx.T.ShapeUtils.triangulateShape(xy,[]))batch.triangle(v[a],v[c],v[b]);
  }
  if(!garden&&near.distance<330)balconies(batch,ring,base,height,style,ctx.frame(near.station),near.distance);
}
