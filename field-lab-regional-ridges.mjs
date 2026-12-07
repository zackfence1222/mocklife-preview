// Regional relief for the summit vista. It is outside the walkable mesh, has no
// collider and uses the same east/up/south axes and uniform scale as the ground.
export function makeRegionalRidges(T, meta, binary, imagery){
 const heights=new Uint16Array(binary),{nx,nz,xs,zs,scale,heightOriginM,inner:[lo,hi]}=meta;
 if(heights.length!==nx*nz || xs.length!==nx || zs.length!==nz)throw Error('Unexpected regional relief grid');
 const n=nx*nz,p=new Float32Array(n*3),cols=new Float32Array(n*3),uv=new Float32Array(n*2),tri=[];
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const k=j*nx+i,h=heights[k],i0=Math.max(i-1,0),i1=Math.min(i+1,nx-1),j0=Math.max(j-1,0),j1=Math.min(j+1,nz-1);
   const dx=(heights[j*nx+i1]-heights[j*nx+i0])*scale/(xs[i1]-xs[i0]),dz=(heights[j1*nx+i]-heights[j0*nx+i])*scale/(zs[j1]-zs[j0]);
   p.set([xs[i],(h-heightOriginM)*scale,zs[j]],3*k);
   uv.set([(xs[i]-xs[0])/(xs[nx-1]-xs[0]),1-(zs[j]-zs[0])/(zs[nz-1]-zs[0])],k*2);
   // Broad slope contrast only; the actual rock, ice and valley colour comes from the NASA image.
   const value=.84+.13*T.MathUtils.clamp((.5*dx-.6*dz)/Math.hypot(dx,1,dz),-1,1);cols.set([value*.89,value*.95,value],3*k);
   if(i<nx-1&&j<nz-1&&!(i>=lo&&i<hi&&j>=lo&&j<hi))tri.push(k,k+nx,k+1,k+1,k+nx,k+nx+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(cols,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(tri);g.computeBoundingSphere();
 const mat=new T.MeshBasicMaterial({map:imagery,vertexColors:true,side:T.FrontSide,fog:true});
 // The local walking scene exaggerates near-ground blowing snow. Keep the
 // same changing visibility but use the lighter aerial haze of distant ridges.
 mat.onBeforeCompile=shader=>{const fog=T.ShaderChunk.fog_fragment.replace('fogDensity * fogDensity','0.27 * fogDensity * fogDensity');shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',fog);};
 const mesh=new T.Mesh(g,mat);mesh.name='Regional Himalaya relief · outside the contact mesh';mesh.receiveShadow=false;mesh.castShadow=false;
 mesh.applyDaylight=light=>mat.color.setScalar(.025+.98*Math.max(0,Math.min(1,light.sunIntensity/1.9)));
 return mesh;
}
