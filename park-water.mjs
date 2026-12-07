// A single registered mask shades the terrain fragments themselves. Adjacent water polygons
// share an edge and a depth surface, including at steep viewing angles near the bank.
export function installParkWater(T,ctx,features,materials){
  const lakes=features.filter(f=>f.kind==='water');
  if(!lakes.length)return;
  let left=Infinity,right=-Infinity,north=Infinity,south=-Infinity;
  for(const f of lakes)for(const [x,z] of f.ring){left=Math.min(x,left);right=Math.max(x,right);north=Math.min(z,north);south=Math.max(z,south);}
  left-=2;right+=2;north-=2;south+=2;
  const scale=Math.min(6,1536/Math.max(right-left,south-north)),canvas=document.createElement('canvas');
  canvas.width=Math.ceil((right-left)*scale);canvas.height=Math.ceil((south-north)*scale);
  const g=canvas.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,canvas.width,canvas.height);g.fillStyle='#fff';
  const traceRing=ring=>{
    g.beginPath();
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],u=(x-left)/(right-left)*canvas.width,v=(z-north)/(south-north)*canvas.height;
      i?g.lineTo(u,v):g.moveTo(u,v);
    }
    g.closePath();
  };
  for(const f of lakes){
    traceRing(f.ring);
    g.fill();
  }
  // Mask out paved footpaths, plazas, and structures so shoreline water never bleeds into adjacent walkways
  g.fillStyle='#000';g.strokeStyle='#000';g.lineWidth=Math.max(1.4,scale*.35);
  for(const f of features){
    if(f.kind!=='path'&&f.kind!=='plaza'&&f.kind!=='structure')continue;
    traceRing(f.ring);
    g.fill();
    g.stroke();
  }
  const tex=new T.CanvasTexture(canvas);tex.flipY=false;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;ctx.resources.push(tex);
  for(const m of materials){
    if(!m?.uniforms?.parkLakeMap)continue;
    m.uniforms.parkLakeMap.value=tex;m.uniforms.parkLakeExtent.value.set(left,north,right,south);
    m.uniforms.parkLakeReady.value=1;
  }
}
