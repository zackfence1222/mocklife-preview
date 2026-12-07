import {makeSurveyWindowRender} from './survey-window-render.mjs?build=khumbu-field-30';
// The additional 4 m surface is a moving, world-locked survey window. Its vertices
// and the boots consume the same ground function, including local physical features.
import {makeZoneMaterials} from './traverse-zone-material.mjs?build=khumbu-camera-33';
import {installTraverseSurface} from './traverse-material.mjs?build=khumbu-field-30';
const HALF=192, STRIDE=32;
const OFF=Array.from({length:129},(_,i)=>i<=32?-192+4*i:i<=96?-64+2*(i-32):64+4*(i-96));
// Keep boots and the 180–240m measured mounds at their original resolution. Increase
// the four-metre survey footprint past the visually conspicuous old 400m threshold.
const GLACIER_OUTER_M=[250,264,280,298,322,350,384,426,478,542,622,722];
const BASECAMP_OFF=OFF.map((_,i)=>{
  const k=Math.abs(i-64),r=k<=16?2*k:k<=20?32+4*(k-16):k<=52?48+6*(k-20):GLACIER_OUTER_M[k-53];
  return Math.sign(i-64)*r;
});
const SIDE=OFF.length;
const gridIndex=m=>m<=128?m/4:m<=256?32+(m-128)/2:96+(m-256)/4;
const sealCount=4*(SIDE-1);
const clamp=n=>Math.max(0,Math.min(1,n));
function edgeWeight(edge){const t=clamp(edge/44);return t*t*(3-2*t);}
function triangles(a,width,i,j,fx,fz){
  const k=(j*width+i)*3+1,A=a[k],B=a[k+3],C=a[k+width*3],D=a[k+width*3+3];
  return fx+fz<=1?A+(B-A)*fx+(C-A)*fz:D+(C-D)*(1-fx)+(B-D)*(1-fz);
}
export async function makeTraverseSurface({T,scene,survey,terrain,ground,signal,surface,sky,camp,matsPromise=null}) {
  const mats=matsPromise?await matsPromise:await makeZoneMaterials(T,sky,signal);
  installTraverseSurface(T,mats.ring,surface);
  installTraverseSurface(T,mats.foot,surface);
  if(camp){camp.applyMaterial(mats.ring);camp.applyMaterial(mats.foot);}
  const geometry=new T.BufferGeometry(),positions=new Float32Array(3*SIDE*SIDE);
  const attr=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',attr);
  const ix=new Uint16Array(6*(SIDE-1)*(SIDE-1));
  for(let j=0;j<SIDE-1;j++)for(let i=0;i<SIDE-1;i++){
    const k=j*SIDE+i;ix.set([k,k+SIDE,k+1,k+1,k+SIDE,k+SIDE+1],6*(j*(SIDE-1)+i));
  }
  geometry.setIndex(new T.BufferAttribute(ix,1));
  const ring=new T.Mesh(geometry,mats.ring);
  ring.name='1:1 registered Khumbu survey field';ring.receiveShadow=true;ring.frustumCulled=false;scene.add(ring);
  const border=[],sealIndices=new Uint16Array(sealCount*12);
  for(let i=0;i<SIDE-1;i++)border.push(i);
  for(let j=0;j<SIDE-1;j++)border.push(j*SIDE+SIDE-1);
  for(let i=SIDE-1;i>0;i--)border.push((SIDE-1)*SIDE+i);
  for(let j=SIDE-1;j>0;j--)border.push(j*SIDE);
  for(let i=0;i<sealCount;i++){
    const a=2*i,b=2*((i+1)%sealCount);
    sealIndices.set([a,a+1,b,b,a+1,b+1,b,a+1,a,b+1,a+1,b],12*i);
  }
  const sgeo=new T.BufferGeometry(),spos=new Float32Array(6*sealCount),snormal=new Float32Array(6*sealCount);
  sgeo.setAttribute('position',new T.BufferAttribute(spos,3).setUsage(T.DynamicDrawUsage));sgeo.setAttribute('normal',new T.BufferAttribute(snormal,3).setUsage(T.DynamicDrawUsage));
  sgeo.setIndex(new T.BufferAttribute(sealIndices,1));
  const seal=new T.Mesh(sgeo,mats.ring);seal.name='Registered surveyed field edge';seal.receiveShadow=true;seal.frustumCulled=false;scene.add(seal);
  const appearance=makeSurveyWindowRender(T,scene,terrain,mats,ring,seal);
  const tempN=[0,1,0],pitch=197,slots=pitch*pitch,records=new Float32Array(5*slots),keys=new Int32Array(slots).fill(-2147483648);
  const substrateNormals=new Float32Array(3*SIDE*SIDE);let steps=OFF,span=HALF,site=0;
  let minX=NaN,minZ=NaN,lastX=NaN,lastZ=NaN,active=false,oldKey='';
  const bounds={minX:0,minZ:0,maxX:0,maxZ:0};
  function rebuild(x,z){
    const distance=Math.hypot(x+3954.,z-66.);
    const baseWeight=clamp((1350.-distance)/900.);
    // Outside the immediate col the normal moving survey resumes. The real C4 skyline
    // is 144–743 m away: keep its source elevation in the same vertex and draw budget.
    const colWeight=clamp((1430.-Math.hypot(x-3951.,z-2938.))/600.);
    const t=Math.max(baseWeight,colWeight);site=t*t*(3-2*t);
    steps=site>.999?BASECAMP_OFF:site>.001?OFF.map((v,i)=>2*Math.round((v+site*(BASECAMP_OFF[i]-v))/2)):OFF;
    span=steps[SIDE-1];minX=x-span;minZ=z-span;
    Object.assign(bounds,{minX,minZ,maxX:x+span,maxZ:z+span});
    for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++){
      const xx=x+steps[i],zz=z+steps[j],xi=xx/2,zi=zz/2,slot=((xi%pitch+pitch)%pitch)+pitch*((zi%pitch+pitch)%pitch),tag=xi+65536*zi,k=3*(j*SIDE+i),at=5*slot;
      if(keys[slot]!==tag){
        keys[slot]=tag;
        records[at]=ground(xx,zz);
        records[at+1]=terrain.substrate(xx,zz,tempN);records[at+2]=tempN[0];records[at+3]=tempN[1];records[at+4]=tempN[2];
      }
      substrateNormals[k]=records[at+2];substrateNormals[k+1]=records[at+3];substrateNormals[k+2]=records[at+4];
      const r=Math.hypot(xx-x,zz-z),w=edgeWeight(Math.min(44,169+site*489-r));
      const subY=Number.isFinite(records[at+1])?records[at+1]:records[at];
      const grdY=Number.isFinite(records[at])?records[at]:subY;
      positions[k]=xx;positions[k+1]=Number.isFinite(subY)?subY+(grdY-subY)*w:0;positions[k+2]=zz;
    }
    attr.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const ns=geometry.attributes.normal.array;
    for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++){
      const k=3*(j*SIDE+i);
      const w=edgeWeight(Math.min(44,169+site*489-Math.hypot(steps[i],steps[j])));
      if(w>=1)continue;
      const nx=substrateNormals[k]*(1-w)+ns[k]*w,ny=substrateNormals[k+1]*(1-w)+ns[k+1]*w,nz=substrateNormals[k+2]*(1-w)+ns[k+2]*w,il=1/Math.hypot(nx,ny,nz);
      ns[k]=nx*il;ns[k+1]=ny*il;ns[k+2]=nz*il;
    }
    geometry.attributes.normal.needsUpdate=true;
    for(let i=0;i<sealCount;i++){
      const a=border[i]*3,at=6*i;
      for(let k=0;k<3;k++){
        spos[at+k]=positions[a+k];spos[at+3+k]=positions[a+k]-(k===1?36:0);
        snormal[at+k]=snormal[at+3+k]=ns[a+k];
      }
    }
    sgeo.attributes.position.needsUpdate=true;sgeo.attributes.normal.needsUpdate=true;sgeo.computeBoundingSphere();
  }
  const coord=n=>{if(steps===OFF)return gridIndex(n);const t=n-span;let lo=0,hi=SIDE-1;
      while(hi-lo>1){const mid=(hi+lo)>>1;if(steps[mid]<=t)lo=mid;else hi=mid;}return lo+(t-steps[lo])/(steps[hi]-steps[lo]);};
  function substrateIfActive(x,z){
    if(!active||x<minX||z<minZ||x>=minX+2*span||z>=minZ+2*span)return NaN;
    const u=coord(x-minX),v=coord(z-minZ),i=Math.floor(u),j=Math.floor(v);
    return triangles(positions,SIDE,i,j,u-i,v-j);
  }
  function substrate(x,z){
    const h=substrateIfActive(x,z);
    return Number.isFinite(h)?h:terrain.substrate(x,z);
  }
  // Decide the local ground before constructing the 60 m boot mesh. Cold load, a restored
  // save, a test jump and an ordinary recenter use the identical sequence.
  function legacyDistance(x,z){
    const dx=1506.239,dz=1119.549,px=x-891.729,pz=z-2069.663;
    const t=clamp((px*dx+pz*dz)/(dx*dx+dz*dz));
    return Math.hypot(px-t*dx,pz-t*dz);
  }
  let suspended=false;
  function prepare(x,z){
    const cx=Math.round(x/STRIDE)*STRIDE,cz=Math.round(z/STRIDE)*STRIDE;
    const next=survey.insideCwm(x,z)<HALF+25||legacyDistance(x,z)>215||Boolean(surface.microRelief?.hasNear?.(x,z,HALF+24));
    ring.visible=seal.visible=next&&!suspended;
    if(next&&(!active||cx!==lastX||cz!==lastZ)){rebuild(cx,cz);lastX=cx;lastZ=cz;}
    active=next;
  }
  function setSuspended(flag){
    const next=Boolean(flag);
    if(next===suspended)return;
    suspended=next;
    ring.visible=seal.visible=active&&!suspended;
    appearance.setSuspended(suspended);
    if(suspended){
      mats.clip.value.set(0,0,0,0);
      terrain.updateClip({minX:0,minZ:0,maxX:0,maxZ:0},0);
    }
  }
  function update(patch,x,z,zoom=4.4,useBootCut=true){
    if(suspended){
      ring.visible=seal.visible=false;
      appearance.setSuspended(true);
      terrain.updateClip({minX:0,minZ:0,maxX:0,maxZ:0},0);
      return;
    }
    const revision=terrain.footMaterial.customProgramCacheKey();
    if(revision!==oldKey){mats.foot.needsUpdate=mats.ring.needsUpdate=true;oldKey=revision;}
    if(useBootCut){
      mats.clip.value.set(patch.minX+2.4,patch.minZ+2.4,patch.maxX-2.4,patch.maxZ-2.4);
    }else{
      mats.clip.value.set(0,0,0,0);
    }
    // Keep a generous 12 m bedrock overlap beneath the survey window perimeter skirt so steep oblique views never see sky through cracks.
    terrain.updateClip(active?bounds:(useBootCut?patch:{minX:0,minZ:0,maxX:0,maxZ:0}),active?12.0+site*64.:(useBootCut?2.4:0));
    appearance.update(patch,x,z,zoom,active,bounds,useBootCut);
  }
  ring.visible=seal.visible=false;
  return {footMaterial:mats.foot,maskGround(apply){apply(mats.ring);apply(mats.foot);},substrate,substrateIfActive,prepare,setSuspended,update,bindContact:appearance.bind,walkingMaterial(){return mats.foot;},dispose(){appearance.dispose();scene.remove(ring,seal);geometry.dispose();sgeo.dispose();mats.dispose();}};
}
