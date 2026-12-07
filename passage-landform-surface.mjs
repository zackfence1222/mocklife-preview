// Finer cells use the same square triangulation as the static draw/collision index buffer.
export function physicalSurfaceHeight(manifest, positions, coarseSample) {
 const {terrain}=manifest;
 if(!terrain.refinement)return coarseSample;
 const {size,bounds,refinement:{divisions,starts}}=terrain;
 const stepX=(bounds.maxX-bounds.minX)/(size-1), stepZ=(bounds.maxZ-bounds.minZ)/(size-1);
 return function height(x,z){
  if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)return null;
  const gu=(x-bounds.minX)/stepX, gv=(z-bounds.minZ)/stepZ;
  const c=Math.min(size-2,Math.floor(gu)),r=Math.min(size-2,Math.floor(gv));
  const start=starts[r*size+c];if(start===undefined)return coarseSample(x,z);
  const fu=(gu-c)*divisions,fv=(gv-r)*divisions;
  const i=Math.min(divisions-1,Math.floor(fu)),j=Math.min(divisions-1,Math.floor(fv));
  const u=fu-i,v=fv-j,stride=divisions+1,a=(start+j*stride+i)*3+1;
  const h0=positions[a],h1=positions[a+3],h2=positions[a+stride*3],h3=positions[a+(stride+1)*3];
  return u+v<=1?h0+u*(h1-h0)+v*(h2-h0):h3+(1-u)*(h2-h3)+(1-v)*(h1-h3);
 };
}

// Real local ice/snow image samples in world axes avoid stretching the archive's
// overhead colours across near-vertical cut faces. Daylight and fog still come
// from the regular production material.
export {applyCrossingSurface} from './passage-crossing-material.mjs?build=everest-required-passages-v1';
