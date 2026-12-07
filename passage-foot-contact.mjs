// Query only when the actual CMU animation reaches a boot strike. The colour
// raster is a tiny CPU copy of the same registered image as the ground shader.
export function createFootSurface(albedo,manifest,height){
 const grid=document.createElement('canvas');grid.width=192;grid.height=144;
 const ctx=grid.getContext('2d',{willReadFrequently:true});ctx.drawImage(albedo,0,0,grid.width,grid.height);
 let pixels=ctx.getImageData(0,0,grid.width,grid.height).data;const b=manifest.terrain.bounds,sites=manifest.challenges;
 const clamp=(v,a,c)=>Math.max(a,Math.min(c,v));
 function label(x,z){
  if(!pixels)return 'unloaded';
  const samples=[[x+.16,z],[x-.16,z],[x,z+.16],[x,z-.16]].map(([a,b])=>height(a,b));
  if(samples.some(h=>!Number.isFinite(h)))return 'outside';const slope=Math.hypot(samples[0]-samples[1],samples[2]-samples[3])/.32;
  let authored=false;
  for(const c of sites){const o=c.localFrame.origin,[rx,,rz]=c.localFrame.right,[fx,,fz]=c.localFrame.forward,dx=x-o[0],dz=z-o[2],u=Math.abs(dx*rx+dz*rz),v=dx*fx+dz*fz;
   if(c.kind==='bridge'&&u<=c.widthM/2+.13&&v>=-.12&&v<=c.lengthM+.12)return 'ladder';
   if(c.kind==='wall'&&u<2.1&&v>=0&&v<=c.lengthM)return 'rope-face';
   if(u<12&&v>=-2&&v<=c.lengthM+2)authored=true;
  }
  if(slope>.98)return 'steep-ice';
  if(authored)return slope<.85?'snow':'hard-ice';
  const i=clamp(Math.floor((x-b.minX)/(b.maxX-b.minX)*grid.width),0,grid.width-1),j=clamp(Math.floor((1-(z-b.minZ)/(b.maxZ-b.minZ))*grid.height),0,grid.height-1);
  const k=4*(i+j*grid.width),r=pixels[k],g=pixels[k+1],blue=pixels[k+2],luma=.213*r+.715*g+.072*blue;
  return luma>142 && r-blue<47 && g-blue<41 && slope<.82?'snow':'exposed-ground';
 }
 return {label,dispose(){pixels=null;grid.width=grid.height=1;}};
}
