// Modelled broadleaf branches anchored at independently located canopy points.
import {nearestTrail} from './trail-route.mjs';
import {randomSequence,tube,surface,lerp} from './ten-trail-scenes-geometry.mjs';

// A shared leaf cluster keeps gaps between twigs at walking distance and in silhouette.
function clusterMap(T){
  const S=256,c=document.createElement('canvas');c.width=c.height=S;
  const g=c.getContext('2d'),rand=randomSequence(77241),mid=S*.5;
  const limbs=[];
  for(let i=0;i<14;i++){
    const a=rand()*Math.PI*2,rad=30+rand()*54,sz=16+rand()*24;
    const x=mid+Math.cos(a)*rad,y=mid-3+Math.sin(a)*rad;
    limbs.push([x,y,sz]);g.strokeStyle='rgba(58,56,36,.92)';g.lineWidth=2.5;
    g.beginPath();g.moveTo(mid,mid+18);g.quadraticCurveTo((mid+x)*.5,(mid+18+y)*.5+6,x,y);g.stroke();
  }
  limbs.push([mid-5,mid-2,32],[mid+6,mid-24,30]);
  for(const [cx,cy,r] of limbs)for(let i=0;i<320;i++){
    const a=rand()*6.283,d=Math.sqrt(rand())*r,x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d;
    const sun=Math.max(0,Math.min(1,(1-y/S)*.52+rand()*.34+(Math.cos(a)-Math.sin(a))*.11));
    const rv=Math.round(46+76*sun),gv=Math.round(68+76*sun),bv=Math.round(38+36*sun);
    g.fillStyle='rgb('+rv+','+gv+','+bv+')';
    const k=2.2+rand()*3.6;g.beginPath();g.ellipse(x,y,k*1.48,k*.74,a,0,Math.PI*2);g.fill();
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
export function addSurveyTrees(T,ctx,points,route,sample){
  if(!points?.length)return;
  const wood=ctx.batch('Park trunks and branch forks',1000),foliage=[];
  for(const [x,z] of points){
    const rand=randomSequence((Math.round(x*100)*73856093)^(Math.round(z*100)*19349663));
    const y=sample(x,z),h=7+rand()*5.4,r=h*(.235+rand()*.115),spin=rand()*6.283;
    const base=[x,y,z],fork=[x+(rand()-.5)*.24,y+h*(.24+rand()*.12),z+(rand()-.5)*.28];
    const lead=[fork[0]+(rand()-.5)*r*.45,y+h*.90,fork[2]+(rand()-.5)*r*.45];
    tube(wood,base,fork,h*.023,h*.015,0x685e50,surface.bark,7);
    tube(wood,fork,lead,h*.016,h*.003,0x756a58,surface.bark,7);
    const shade=.86+rand()*.14;
    const close=nearestTrail(route,x,z).distance<45,branchCount=close?16:10;
    for(let j=0;j<branchCount;j++){
      const t=j/branchCount,a=spin+j*2.399+(rand()-.5)*.72;
      const anchor=lerp(fork,lead,t),reach=r*(.56+.51*rand())*Math.sin((.29+t*.70)*Math.PI);
      const tip=[anchor[0]+Math.cos(a)*reach,y+h*(.50+t*.48)+(rand()-.5)*h*.11,anchor[2]+Math.sin(a)*reach];
      const elbow=lerp(anchor,tip,.54);elbow[1]-=h*.05;
      tube(wood,anchor,elbow,h*.010*(1-t*.63),h*.005,0x695e4b,surface.bark,5);
      tube(wood,elbow,tip,h*.005,h*.0015,0x766c52,surface.bark,4);
      for(let k=0;k<(close?5:3);k++){
        const angle=a+rand()*6.283,span=r*(.39+rand()*.31);
        const p=[tip[0]+Math.cos(angle)*span*.53,tip[1]+(rand()-.38)*span*.92,tip[2]+Math.sin(angle)*span*.53];
        foliage.push([p,span*(2.60+rand()*.8),span*(2.15+rand()*.67),rand()*6.283,(rand()-.5)*.8,shade*(.86+t*.16+rand()*.08)]);
      }
    }
  }
  const tex=clusterMap(T),mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,alphaTest:.30,alphaToCoverage:true});
  mat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vCrownWorld;\nvarying vec3 vCrownNormal;')
      .replace('#include <project_vertex>',`
        vec4 crownWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          crownWp = instanceMatrix * crownWp;
        #endif
        crownWp = modelMatrix * crownWp;
        vCrownWorld = crownWp.xyz;
        vec3 cn = vec3(0.0, 0.55, 0.84);
        #ifdef USE_INSTANCING
          cn = mat3(instanceMatrix) * cn;
        #endif
        vCrownNormal = normalize(mat3(modelMatrix) * cn);
        #include <project_vertex>
      `);
    sh.fragmentShader=sh.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec3 vCrownWorld;\nvarying vec3 vCrownNormal;')
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 sunDir = normalize(vec3(0.54, 0.72, 0.43));
        float sunWrap = clamp(dot(normalize(vCrownNormal), sunDir) * 0.5 + 0.5, 0.0, 1.0);
        float heightLift = smoothstep(2.0, 11.5, vCrownWorld.y);
        vec3 shadeTint = mix(vec3(0.68, 0.76, 0.72), vec3(1.10, 1.08, 0.96), sunWrap * 0.65 + heightLift * 0.35);
        diffuseColor.rgb *= shadeTint;
      `);
  };
  const geometry=new T.PlaneGeometry(1,1),mesh=new T.InstancedMesh(geometry,mat,foliage.length*2);
  mesh.name='Surveyed summer crowns';const obj=new T.Object3D(),tint=new T.Color();
  for(let i=0;i<foliage.length;i++){
    const [p,w,h,angle,tilt,light]=foliage[i];obj.position.fromArray(p);obj.scale.set(w,h,1);
    for(let k=0;k<2;k++){
      obj.rotation.set(tilt,angle+k*Math.PI*.49,tilt*.53,'YXZ');obj.updateMatrix();
      mesh.setMatrixAt(i*2+k,obj.matrix);mesh.setColorAt(i*2+k,tint.setRGB(light*.96,light,light*.88));
    }
  }
  mesh.computeBoundingSphere();ctx.resources.push(tex,mat,{dispose(){mesh.dispose();}});ctx.attach(mesh,1350);
}
