import {add,beam,box,clamp,colorScale,framePoint,lerp,randomSequence,surface,tube} from './ten-trail-scenes-geometry.mjs';
import {field} from './cygnes-field.mjs';
import {urbanBlock,forQuayTree,quayTreeGround} from './cygnes-roof-model.mjs';
import {horizon} from './cygnes-horizon.mjs';
import {deciduousCrowns} from './cygnes-canopy.mjs';
export const WATER=26.36;
export const outsideGround=(s)=>31.8+.4*clamp((s-17)/735,0,1)-4.42*clamp((s-749)/40,0,1);
function rayInside(poly,x,z){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
export const onIsland=(x,z)=>rayInside(field.island,x,z);
function triangulate(ctx,b,parts,elevation,col,kind){
  const rings=parts.map(ring=>ring.slice(0,-1).map(([x,z])=>new ctx.T.Vector2(x,z))).filter(r=>r.length>=3);
  const ids=rings.flat().map(({x,y:z})=>b.vertex([x,typeof elevation==='number'?elevation:elevation(x,z),z],col,kind,x,z));
  for(const [a,c,d] of ctx.T.ShapeUtils.triangulateShape(rings[0],rings.slice(1)))b.triangle(ids[a],ids[d],ids[c]);
}
function sectionCrossings(poly,o,axis,side,s){
  const d=([x,z])=>(x-o.x)*axis[0]+(z-o.z)*axis[1]-s;
  const t=([x,z])=>(x-o.x)*side[0]+(z-o.z)*side[1];
  const hit=[];
  for(let i=1;i<poly.length;i++){const a=poly[i-1],b=poly[i],sa=d(a),sb=d(b);
    if((sa>0)!==(sb>0))hit.push(t(a)+(t(b)-t(a))*(-sa)/(sb-sa));}
  return hit.sort((a,b)=>a-b);
}
export function banks(ctx){
  const flood=ctx.batch('Seine · eau et berges',9000);
  for(const p of field.water)triangulate(ctx,flood,p,WATER,0x557879,surface.water);
  const first=ctx.frame(25),last=ctx.frame(730),span=Math.hypot(last.x-first.x,last.z-first.z);
  const axis=[(last.x-first.x)/span,(last.z-first.z)/span],side=[axis[1],-axis[0]];
  const rawS=(x,z)=>(x-first.x)*axis[0]+(z-first.z)*axis[1]+25;
  const p=(s,t,h)=>[first.x+axis[0]*(s-25)+side[0]*t,h,first.z+axis[1]*(s-25)+side[1]*t];
  const heights=(x,z)=>outsideGround(rawS(x,z));
  const earth=ctx.batch('Île · haut de digue, murs et couronnement',8600);
  const barriers=ctx.batch('Verges · garde-corps et bancs',1300);
  const values=field.island.map(([x,z])=>rawS(x,z)),lo=Math.min(...values)+.02,hi=Math.max(...values)-.02;
  let prev=null,prevS=null;
  const isMain=s=>s>=22&&s<=741;
  for(let s=lo;;s=Math.min(s+3,hi)){
    const edges=sectionCrossings(field.island,first,axis,side,s-25);
    if(edges.length>=2){const h=outsideGround(s),l=edges[0],r=edges.at(-1);
      const low=h-(s>746?.12:0);
      const row=[p(s,l,WATER-.6),p(s,l,h-.20),p(s,l+.12,low),p(s,l+(r-l)*.2,low),p(s,l+(r-l)*.8,low),p(s,r-.12,low),p(s,r,h-.20),p(s,r,WATER-.6)];
      if(prev){for(let j=0;j<row.length-1;j++){const stone=j===0||j===6;earth.face(prev[j],row[j],row[j+1],prev[j+1],stone?0x8c8475:j===1||j===5?0xc0b7a2:j===3?0xb7aa8a:0x888464,stone?surface.rock:surface.gravel);}
        for(const index of [2,5]){
          if(isMain(s)||s>805||s<4){const base=row[index],previous=prev[index];if(Math.floor(s/4.8)!==Math.floor(prevS/4.8))tube(barriers,base,add(base,0,.96,0),.036,.033,0x4f5a51,surface.iron,5);
            for(const h of [.44,.95])beam(barriers,add(previous,0,h,0),add(base,0,h,0),.037,.048,0x526055);}
        }}
      prev=row;prevS=s;
    }if(s>=hi)break;
  }
  // The hydrography is tiled. A matching edge between adjacent polygons lies
  // in open water, so it has neither a quay wall nor a raised access road.
  const edgeKey=(a,b)=>a[0]<b[0]||(a[0]===b[0]&&a[1]<=b[1])?a+';'+b:b+';'+a;
  const exterior=new Set();
  for(const [ring] of field.water)for(let j=1;j<ring.length;j++){
    const key=edgeKey(ring[j-1],ring[j]);if(exterior.has(key))exterior.delete(key);else exterior.add(key);
  }
  const neighbours=new Map();
  const link=(a,b)=>{const k=String(a);if(!neighbours.has(k))neighbours.set(k,[]);neighbours.get(k).push(b);};
  for(const [ring] of field.water)for(let j=1;j<ring.length;j++){
    const a=ring[j-1],b=ring[j];if(exterior.has(edgeKey(a,b))){link(a,b);link(b,a);}
  }
  // Seine quay walls on both mainland banks follow the survey boundary; remove the clip rectangle.
  for(const parts of field.water){
    const ring=parts[0].slice(0,-1),count=ring.length;
    const sections=ring.map(([x,z],i)=>{
      // At a tile seam the next actual shore vertex is in the other ring.
      const adjacent=neighbours.get(String(ring[i]));
      if(!adjacent?.length)return null;
      const [a,b]=adjacent.length===2?adjacent:[ring[(i+count-1)%count],ring[(i+1)%count]];
      const len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
      let dx=(b[1]-a[1])/len,dz=-(b[0]-a[0])/len;
      if(field.water.some(([outer,...holes])=>rayInside(outer,x+dx*1.5,z+dz*1.5)&&!holes.some(h=>rayInside(h,x+dx*1.5,z+dz*1.5)))){dx=-dx;dz=-dz;}
      const high=clamp(ctx.sample(x+dx*16,z+dz*16)+.04,31.3,42),low=28.65;
      const pt=(off,h)=>[x+dx*off,h,z+dz*off];
      return [pt(0,WATER-.45),pt(0,low-.17),pt(.12,low),pt(5.85,low+.06),pt(6.05,low+.22),pt(7.6,high-.38),pt(7.56,high),pt(10.9,high),pt(18,Math.max(high-.15,ctx.sample(x+dx*18,z+dz*18))+.07)];
    });
    for(let i=0;i<count;i++){
      const j=(i+1)%count,a=ring[i],b=ring[j],x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5;
      if(!exterior.has(edgeKey(a,b))||ctx.near(x,z).distance<43||Math.abs(x)>=848.5||Math.abs(z)>=898.5)continue;
      const A=sections[i],B=sections[j];for(let k=1;k<A.length;k++){
        const wall=k===1||k===5||k===6;
        flood.face(A[k-1],B[k-1],B[k],A[k],wall?(k===1?0x887d6d:0xa79a85):k===8?0x8e8980:0xb1a793,wall?25:surface.paving);
      }
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      beam(flood,add(A[6],0,.77,0),add(B[6],0,.77,0),.052,.064,0x67706b);
      for(let t=0;t<length;t+=4.1){const p=lerp(A[6],B[6],t/length);beam(flood,p,add(p,0,.78,0),.042,.048,0x687168);}
    }
  }
  // Same island polygon and 12-centimetre rail setback as the rendered
  // crown. Keep feet a body radius landward of the top bar, on both sides.
  function insideRail(x,z,padding){
    if(!onIsland(x,z))return false;
    const clearance=(.12+padding)**2;
    for(let i=1;i<field.island.length;i++){
      const a=field.island[i-1],b=field.island[i],dx=b[0]-a[0],dz=b[1]-a[1];
      const u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
      if((x-a[0]-dx*u)**2+(z-a[1]-dz*u)**2<clearance)return false;
    }
    return true;
  }
  return {heights,rawS,insideRail};
}
export function cityBlocks(ctx){
  const backdrop=ctx.batch('Paris · seconde ligne de toits',24000);
  for(const [geom,base,h] of horizon){
    const x=geom.reduce((total,p)=>total+p[0],0)/geom.length,z=geom.reduce((total,p)=>total+p[1],0)/geom.length;
    const b=ctx.batch('Horizon bâti '+Math.floor(x/800)+' / '+Math.floor(z/800),4200);
    const far=clamp((Math.hypot(x,z)-480)/2100,0,1),tone=0xb7b2a7;
    for(let i=0;i<geom.length;i++){const [ax,az]=geom[i],[bx,bz]=geom[(i+1)%geom.length],L=Math.hypot(bx-ax,bz-az);
      b.face([ax,base,az],[ax,base+h,az],[bx,base+h,bz],[bx,base,bz],tone,surface.facade,[[0,0],[0,h],[L,h],[L,0]]);}
    triangulate(ctx,b,[[...geom,geom[0]]],base+h,0x93969a,surface.wall);
  }
  for(const [poly,base,height] of field.skyline){
    for(let j=1;j<poly.length;j++){
      const [x,z]=poly[j-1],[xx,zz]=poly[j];
      backdrop.face([x,base,z],[x,base+height,z],[xx,base+height,zz],[xx,base,zz],0xc4b9a8,surface.facade,[[0,0],[0,height],[Math.hypot(x-xx,z-zz),height],[Math.hypot(x-xx,z-zz),0]]);
    }
    triangulate(ctx,backdrop,[poly],base+height,0x83878c,surface.wall);
  }
  for(const [index,building] of field.buildings.entries()){
    const [ring]=building,[mx,mz]=ring[0];
    const batch=ctx.batch('Toits de Paris '+Math.floor(mx/330)+' / '+Math.floor(mz/330),19000);
    urbanBlock(ctx,index,building,batch);
  }
}
function bench(b,f,side){
  const p=(out,along,h)=>framePoint(f,side+out,h,along);
  for(const t of [-.68,.68]){for(const u of [-.19,.17])tube(b,p(u,t,.02),p(u,t,.46),.03,.036,0x41534e,surface.iron,6);
    beam(b,p(.22,t,.32),p(.34,t,.89),.048,.046,0x40514a);}
  for(let u=-.20;u<=.22;u+=.11)beam(b,p(u,-.94,.47),p(u,.94,.47),.092,.048,0x8e7455,surface.plank);
  for(const h of [.66,.81])beam(b,p(.27,-.94,h),p(.27,.94,h),.052,.105,0x927755,surface.plank);
}
export function avenue(ctx,{heights}){
  const treeBatch=ctx.batch('Arbres municipaux · troncs et ramures',2500),crown=deciduousCrowns(ctx),rng=randomSequence(719630);
  const furnishings=ctx.batch('Allée · mobilier, accotements et éclairage',1700),sun=ctx.batch('Ombres des arbres sur le gravier',1250);
  for(const [x,z,m,circ,sp,inside] of field.trees){
    const height=clamp(m,3.2,28),r=clamp(circ/(Math.PI*200),.045,.82),base=inside?heights(x,z):quayTreeGround(x,z,ctx.sample(x,z));
    const root=[x,base-.06,z],width=clamp(height*(sp==='Peuplier'?.16:.247),1.15,5.1),lean=(rng()-.5)*.15*width;
    if(inside&&ctx.near(x,z).distance>1.5)ctx.block(x,z,r*.85);
    const fork=add(root,lean,height*.41,lean*.4);
    tube(treeBatch,root,fork,r*1.23,r*.66,sp==='Platane'?0x858174:0x71695c,surface.bark,inside?8:5);
    for(let k=0;k<(inside?6:3);k++){
      const a=k*2.397+rng()*.5,c=Math.cos(a),s=Math.sin(a),h=(.58+.25*rng())*height;
      const tip=add(root,c*width*.72,h,s*width*.72);
      tube(treeBatch,fork,tip,r*.5,r*.13,0x766e60,surface.bark,inside?6:4);
      if(inside)for(const sign of [-1,1]){const b=a+sign*(.44+rng()*.51),start=lerp(fork,tip,.65);
        const sub=add(tip,Math.cos(b)*width*.32,height*(.065+.065*rng()),Math.sin(b)*width*.32);
        tube(treeBatch,start,sub,r*.21,r*.033,0x746e60,surface.bark,5);}
    }
    crown.add(x,z,base,height,width,sp,rng);
    // An irregular broken shadow makes the gravel visibly alternate between tree gaps and canopy.
    if(inside){for(let k=0;k<4;k++){const px=x+height*.16+(rng()-.5)*width,pz=z-height*.10+(rng()-.5)*width,sz=width*(.36+.28*rng());const h=heights(px,pz)+.032;
      const c=sun.vertex([px,h,pz],0x99967b,surface.gravel);let before;
      for(let j=0;j<=9;j++){const a=j*Math.PI*2/9,scope=sz*(.7+.3*Math.cos(j*1.9));const b=sun.vertex([px+Math.cos(a)*scope,h,pz+Math.sin(a)*scope*.67],0xa8a084,surface.gravel);if(j)sun.triangle(c,b,before);before=b;}}}
  }
  for(const [x,z,h] of field.districtTrees)crown.distant(x,z,ctx.sample(x,z),clamp(h,4,27),rng);
  const quayRng=randomSequence(37697);
  forQuayTree((x,z,m,circ,poplar)=>{
    const h=clamp(m||8,3,29),base=quayTreeGround(x,z,ctx.sample(x,z)),r=clamp(circ/(Math.PI*200),.055,.69);
    const root=[x,base-.06,z],fork=add(root,0,h*.44,0),width=h*(poplar?.17:.23)*(.86+.32*quayRng());
    tube(treeBatch,root,fork,r,r*.53,0x756f61,surface.bark,4);
    for(const sign of [-1,1])tube(treeBatch,fork,add(fork,sign*width*.51,h*.22,sign*width*.16),r*.52,r*.10,0x776e60,surface.bark,4);
    crown.quayside(x,z,base,h,width,quayRng);
  });
  crown.finish();
  for(let s=31;s<744;s+=33){if(Math.abs(s-field.railStation)<18)continue;
    const f=ctx.frame(s),side=(Math.round(s/33)%2?1:-1)*3.48;bench(furnishings,f,side);
    for(const a of [-.62,0,.62]){const q=framePoint(f,side,0,a);ctx.block(q[0],q[2],.24);}}
  for(let s=32;s<741;s+=48){if(Math.abs(s-field.railStation)<11)continue;const f=ctx.frame(s),p=framePoint(f,3.95);ctx.block(p[0],p[2],.115);
    tube(furnishings,p,add(p,0,3.53,0),.062,.037,0x4f5852,surface.iron,7);
    tube(furnishings,add(p,0,3.53,0),add(p,0,3.91,0),.085,.16,0xb8b6a2,surface.wall,6);
    tube(furnishings,add(p,0,3.91,0),add(p,0,4.05,0),.19,.025,0x505c58,surface.iron,6);}
}
