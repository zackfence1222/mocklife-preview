import {points,replaced} from './anacapa-cover-data.mjs';
// Species are representative. The aerial distinguishes denser crowns from open
// straw/bare ground; it does not resolve individual gumplants or flower heads.
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export function plateauCover(T,sample){
  const packed=bytes(points),v=new DataView(packed.buffer),mask=bytes(replaced),tiles=new Map();
  const tex=new T.TextureLoader().load(new URL('./assets/national-trails/anacapa-crossing/terrace-sprays.webp',import.meta.url).href);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,map:tex,alphaTest:.27,alphaToCoverage:true});
  const meshes=[],shadeMat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  for(let off=0;off<v.byteLength;off+=7){
    const x=v.getInt16(off,true)/10,z=v.getInt16(off+2,true)/10,kind=v.getUint8(off+4),size=v.getUint8(off+5)/120;
    let seed=81123+v.getUint8(off+6)*731;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const ix=Math.floor(x/54),iz=Math.floor(z/54),key=ix+':'+iz;
    if(!tiles.has(key))tiles.set(key,{x:(ix+.5)*54,z:(iz+.5)*54,pos:[],uv:[],col:[],idx:[],shP:[],shC:[],shI:[]});
    const b=tiles.get(key),y=sample(x,z);if(!Number.isFinite(y))continue;
    if(kind!==0 || size>.69){
      const phi=random()*6.283,ra=size*(kind===0?.28:.53),rb=ra*(.62+.20*random()),ox=x+.13*size,oz=z+.12*size;
      const base=b.shP.length/3,poly=10;
      b.shP.push(ox,sample(ox,oz)+.041,oz);b.shC.push(.14,.105,.062,.32);
      for(let j=0;j<poly;j++){
        const a=j*2*Math.PI/poly,l=ra*(.83+.22*random()),u=Math.cos(a)*l,v=Math.sin(a)*rb;
        const px=ox+Math.cos(phi)*u-Math.sin(phi)*v,pz=oz+Math.sin(phi)*u+Math.cos(phi)*v;
        b.shP.push(px,sample(px,pz)+.042,pz);b.shC.push(.16,.12,.075,0);
        b.shI.push(base,base+1+j,base+1+(j+1)%poly);
      }
    }
    const angle=random()*Math.PI*2,n=kind===0?3+Math.floor(random()*2):5+Math.floor(random()*4);
    const green=kind===1&&random()<.35,dry=kind===1?!green:kind===2?random()<.65:random()<.5;
    const c=kind===1&&dry&&random()<.65?3:kind,col=c*.25,row=dry?0:.5;
    const height=size*(kind===0?.82:kind===1?.85:.99),spread=size*(kind===0?.66:kind===1?.95:.72);
    for(let j=0;j<n;j++){
      const a=angle+j*2.399+random()*.7,dx=Math.cos(a),dz=Math.sin(a);
      const base=.015+.065*random(),out=(j===0?.17:.38+.23*random())*spread,high=height*((j===0?.93:.63)+.34*random());
      const w=spread*(kind===0?.54:.57)*(.76+.36*random());
      // A bowed spray rises from the ground and fans out. Its lower and upper
      // rows don't share a plane or face the camera; thin space remains between branches.
      const start=b.pos.length/3,shade=.78+.17*random()+.12*(dx*.55-dz*.42),flip=random()<.5;
      for(let k=0;k<3;k++){
        const t=k*.5,bend=base+out*(t+.26*t*t),rx=x+dx*bend,rz=z+dz*bend;
        const hw=w*(.76+.24*t);const lean=.10*high*t*t;const hue=k===0?.89:k===1?.96:1.03;
        for(const side of [-1,1]){
          const u=(side===1)!==flip;
          b.pos.push(rx+side*dz*hw+lean,y-.05+high*t,rz-side*dx*hw+lean*.24);
          b.uv.push(col+(u?.2485:.0015),row+.003+t*.494);b.col.push(shade*hue,shade*hue,shade*hue*(.96+.04*random()));
        }
      }
      for(let k=0;k<2;k++){const i=start+k*2;b.idx.push(i,i+1,i+3,i,i+3,i+2);}
    }
  }
  for(const b of tiles.values()){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(b.col,3));g.setIndex(b.idx);g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,mat);mesh.name='East Anacapa · mixed dry terrace';mesh.visible=false;
    mesh.userData.fieldCell=[b.x,b.z];meshes.push(mesh);
    if(b.shI.length){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.shP,3));g.setAttribute('color',new T.Float32BufferAttribute(b.shC,4));g.setIndex(b.shI);g.computeBoundingSphere();
      const m=new T.Mesh(g,shadeMat);m.name='Terrace vegetation contact';m.userData.fieldCell=[b.x,b.z];m.visible=false;meshes.push(m);
    }
  }
  return {meshes,replaces(i){return !!(mask[i>>3]&(1<<(i&7)));},update(foot,zoom){
    for(const mesh of meshes){const [x,z]=mesh.userData.fieldCell;mesh.visible=zoom<245 && (x-foot[0])**2+(z-foot[2])**2<(mesh.material===shadeMat?78:142)**2;}
  },dispose(){for(const mesh of meshes)mesh.geometry.dispose();shadeMat.dispose();mat.dispose();tex.dispose();}};
}
