import {add,beam,box,clamp,colorScale,framePoint,surface,tube} from './ten-trail-scenes-geometry.mjs';
import {localFeatures} from './ten-trail-scenes-sites.mjs';
import {cityTrees,quayStreets} from './ten-trail-scenes-paris-map.mjs';
import {canopy} from './ten-trail-scenes-flora.mjs';

const TIDE=26.36;
const BANK_START=-350,BANK_END=370,STEP=6,ROWS=(BANK_END-BANK_START)/STEP+1;
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};

export function parisBridgeFrame(ctx){
  const a=ctx.frame(42),b=ctx.frame(190),l=Math.hypot(a.x-b.x,a.z-b.z),dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;
  return {x:a.x-dx*42,z:a.z-dz*42,y:a.y,dx,dz,yaw:Math.atan2(dx,dz)};
}
function project(frame,x,z){const ex=x-frame.x,sz=z-frame.z;return [ex*frame.dx+sz*frame.dz,ex*frame.dz-sz*frame.dx];}
function waterCrossings(ctx,frame){
  const rings=localFeatures(ctx,'water').flat().map(ring=>ring.map(([x,z])=>project(frame,x,z)));
  const records=[];
  for(let shore=BANK_START;shore<=BANK_END;shore+=STEP){
    const edges=[];
    for(const ring of rings)for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];if((a[1]>shore)===(b[1]>shore))continue;
      edges.push(a[0]+(b[0]-a[0])*(shore-a[1])/(b[1]-a[1]));
    }
    edges.sort((a,b)=>a-b);
    const left=edges[0],right=edges.at(-1),middle=clamp(122.1-shore*.24,left,right);
    records.push([left,right,edges.length===4?edges[1]:middle,edges.length===4?edges[2]:middle]);
  }
  return records;
}
function hideRebuiltGround(ctx,frame,records){
  const values=records.map(row=>new ctx.T.Vector4(...row));
  const {x,z,dx,dz}=frame,decl=`uniform vec4 parisBanks[${ROWS}];`;
  const code=`if(lensMetres<8000.){vec2 delta=xz-vec2(${x.toFixed(5)},${z.toFixed(5)});vec2 fwd=vec2(${dx.toFixed(8)},${dz.toFixed(8)});float side=dot(delta,vec2(fwd.y,-fwd.x));float station=dot(delta,fwd);
    if(side>${(BANK_START+3).toFixed(1)}&&side<${(BANK_END-3).toFixed(1)}){float index=(side - (${BANK_START.toFixed(2)}))/${STEP.toFixed(1)};int j=int(floor(index));vec4 banks=mix(parisBanks[j],parisBanks[j+1],fract(index));if(station>banks.x-41.&&station<banks.y+41.)discard;}}`;
  // The exposed water, island and two complete dock-to-street sections replace
  // this exact patch of the bare-earth model. Restore it at regional scale.
  const groups=new Set();
  for(const mat of new Set(ctx.terrainMaterials.filter(Boolean))){
    if(!mat.fragmentShader?.includes('vec2 xz=survey.xz;'))continue;
    const before=mat.fragmentShader;mat.uniforms.parisBanks={value:values};groups.add(mat.uniforms);
    mat.fragmentShader=mat.fragmentShader.replace('void main() {',decl+'\nvoid main() {').replace('vec2 xz=survey.xz;','vec2 xz=survey.xz;'+code);
    mat.needsUpdate=true;ctx.resources.push({dispose(){mat.fragmentShader=before;mat.needsUpdate=true;}});
  }
  ctx.resources.push({dispose(){for(const u of groups)delete u.parisBanks;}});
}
export function parisWaterfront(ctx,frame,rand,footing){
  const records=waterCrossings(ctx,frame);hideRebuiltGround(ctx,frame,records);
  const b=ctx.batch('Quai de Grenelle, port de Suffren and Passy landings',10800),pave=ctx.batch('Named approach streets and kerbs on both riverbanks',9400);
  const world=(s,t,h)=>{const p=framePoint(frame,t,0,s);p[1]=h;return p;};
  const raw=(s,t)=>{const p=world(s,t,0);return ctx.sample(p[0],p[2]);};
  function banks(t){const u=clamp((t-BANK_START)/STEP,0,ROWS-1.00001),i=Math.floor(u);return records[i].map((v,j)=>mix(v,records[i+1][j],u-i));}
  const deckAt=s=>ctx.frame(clamp(s,0,ctx.length)).y;
  function upper(t,edge,sign){
    const h=(raw(edge+sign*24,t)+raw(edge+sign*26,t+3)+raw(edge+sign*24,t-3))/3;
    return mix(deckAt(edge+sign*19),clamp(h,31,48),smooth(23,73,Math.abs(t-10)));
  }
  function cityHeight(s,t){
    const [l,r,a,z]=banks(t),sign=s<(l+r)/2?-1:1,edge=sign<0?l:r,d=(s-edge)*sign,H=upper(t,edge,sign);
    if(s>a-.08&&s<z+.08&&z-a>.1)return TIDE+3.15;
    if(d<=0)return TIDE;
    if(d<=6.3)return TIDE+2.06+.10*d/6.3;
    if(d<=8.3)return mix(TIDE+2.16,H,smooth(6.3,8.3,d));
    return mix(H,raw(s,t),smooth(33,45,d));
  }
  const colorStone=0xab9c86;
  let previous;
  for(let t=BANK_START;t<=BANK_END;t+=2){
    const [l,r,a,z]=banks(t),row=[];
    for(const [sign,edge] of [[-1,l],[1,r]]){
      const h=upper(t,edge,sign);
      for(const [d,y] of [[0,TIDE-.45],[0,TIDE+1.87],[-.065,TIDE+2.02],[.27,TIDE+2.09],[5.95,TIDE+2.15],[6.27,TIDE+2.17],[6.4,TIDE+2.51],[8.15,h-.26],[7.98,h-.21],[7.98,h+.04],[8.44,h+.065],[17,h+.042],[32,h+.04],[40,cityHeight(edge+sign*40,t)+.045],[46,raw(edge+sign*46,t)+.06]]){
        row.push(world(edge+sign*d,t,y));
      }
    }
    // The elevated tree-lined island has two vertical embankments and a real
    // point at the upstream end. Avoid generating a sliver across the river there.
    if(z-a>.10){row.push(world(a,t,TIDE-.45),world(a,t,TIDE+2.92),world(a+.34,t,TIDE+3.16),world(z-.34,t,TIDE+3.16),world(z,t,TIDE+2.92),world(z,t,TIDE-.45));}
    if(previous){
      for(let sign=0;sign<2;sign++)for(let j=1;j<15;j++){
        const i=15*sign+j;
        const c=j===4?0xb2a58d:j===7?0xa3937e:j===11?0xb7aea0:j>11?0xaba398:j===1?0x938773:colorStone;
        const q=[previous[i-1],row[i-1],row[i],previous[i]];
        b.face(...q,c,j===4||j>=11?surface.paving:surface.rock);
        if(j>=11)footing.quad(...q);
      }
      if(previous.length===36&&row.length===36)for(let j=31;j<36;j++)b.face(previous[j-1],row[j-1],row[j],previous[j],j===33?0x918b73:colorStone,j===33?surface.gravel:surface.rock);
      if(previous.length!==row.length){const long=previous.length===36?previous:row,tip=world((a+z)/2,t-(long===previous?0:1.94),TIDE+3.11);
        for(let j=31;j<36;j++)b.triangle(b.vertex(long[j-1],colorStone,surface.rock),b.vertex(long[j],colorStone,surface.rock),b.vertex(tip,colorStone,surface.rock));}
    }
    previous=row;
  }
  // The waterside quay passes below the bridge deck. On each bank the asphalt at
  // street level is a separate continuous surface meeting the bridge's pavement.
  for(const [width,lower,line] of quayStreets){let prev;
    for(let q=1;q<line.length;q++){
      const a=line[q-1],z=line[q],ds=z[0]-a[0],dt=z[1]-a[1],span=Math.hypot(ds,dt),count=Math.ceil(span/2.2);
      for(let j=q===1?0:1;j<=count;j++){
        const f=j/count,s=a[0]+ds*f,t=a[1]+dt*f,[left,right]=banks(t),inset=s<(left+right)/2?left-s:s-right;
        if(!lower&&inset<8.5){prev=null;continue;}
        if(lower&&(inset<.5||inset>13)){prev=null;continue;}
        const row=[];
        for(const offset of [-width/2-2.2,-width/2-.28,-width/2-.05,-width/2,0,width/2,width/2+.05,width/2+.28,width/2+2.2]){
          const xx=s+dt/span*offset,tt=t-ds/span*offset,H=lower?TIDE+2.22:cityHeight(xx,tt);
          const high=Math.abs(offset)>width/2,state=lower?.025:high?.15:.065;
          row.push(world(xx,tt,H+state));
        }
        if(prev)for(let k=1;k<row.length;k++){
          const c=k<=3||k>=6?0xb7afa2:0x777671,q=[prev[k-1],row[k-1],row[k],prev[k]];pave.face(...q,c,surface.paving);
          if(!lower)footing.quad(...q);
        }
        prev=row;
      }
    }
  }
  const assets=ctx.batch('Quay steps, bollards and bridge abutments',5800);
  for(const [sign,at] of [[-1,-30],[1,43]]){
    // Rise parallel to the river so the stair remains below the upper road.
    const E=t=>banks(t)[sign<0?0:1],top=upper(at,E(at),sign),bot=TIDE+2.2,n=Math.ceil((top-bot)/.17),length=n*.32;
    const point=(s,width,y)=>world(E(at+s)+sign*(5.1+width),at+s,y);
    for(let i=0;i<n;i++){
      const lo=bot+(top-bot)*i/n,hi=bot+(top-bot)*(i+1)/n,t0=i*length/n,t1=(i+1)*length/n;
      assets.face(point(t0,-1.17,lo),point(t0,1.17,lo),point(t0,1.17,hi),point(t0,-1.17,hi),0xb6ab98,surface.rock);
      assets.face(point(t0,-1.17,hi),point(t0,1.17,hi),point(t1,1.17,hi),point(t1,-1.17,hi),0xb9b09f,surface.paving);
    }
    for(const side of [-1.2,1.2]){beam(assets,point(0,side,bot+.95),point(length,side,top+.95),.06,.07,0x515957);for(let i=0;i<n;i+=6)tube(assets,point(length*i/n,side,bot+(top-bot)*i/n),point(length*i/n,side,bot+(top-bot)*i/n+.97),.031,.031,0x515957);}
  }
  for(let t=-190;t<205;t+=17.3)for(const [sign,k] of [[-1,0],[1,1]]){
    const s=banks(t)[k]+sign*.62,q=world(s,t,TIDE+2.13);tube(assets,q,add(q,0,.35,0),.15,.105,0x53534b,surface.iron,8);tube(assets,add(q,0,.25,0),add(q,0,.35,0),.18,.15,0x53534b,surface.iron,8);
  }
  // Actual surveyed street trees. The crown is an explicitly approximate volume;
  // keep the foreground on the two shore promenades and the Île aux Cygnes.
  const crowns=canopy(ctx,true);
  for(const [s,t,treeHeight,girth]of cityTrees){
    const distance=Math.hypot(s-clamp(s,0,259),t),near=distance<120;
    if(distance>220||(!near&&rand()>.48)||t>-3&&t<26&&s>0&&s<258)continue;
    const [l,r,a,z]=banks(t);if(s>l&&s<r&&(s<a||s>z))continue;
    const p=world(s,t,cityHeight(s,t)),h=clamp(treeHeight,4,23),radius=clamp(girth/628,.11,.48),randYaw=rand()*Math.PI*2;
    footing.barrier(p,p,radius*1.14);
    const collar=add(p,0,h*.32,0),centralCrown=add(p,Math.cos(randYaw)*h*.045,h*.78,Math.sin(randYaw)*h*.045);
    tube(assets,add(p,0,-.32,0),add(p,0,.41,0),radius*1.62,radius,0x776e5c,surface.bark,8);
    tube(assets,add(p,0,.30,0),collar,radius*1.02,radius*.79,0x7b715e,surface.bark,7);
    tube(assets,collar,centralCrown,radius*.78,radius*.16,0x766b56,surface.bark,7);
    for(let j=0;j<5;j++){
      const a=randYaw+j*2.4,l=h*(.14+rand()*.12),limb=add(collar,Math.cos(a)*l,h*(.30+rand()*.14),Math.sin(a)*l);
      tube(assets,collar,limb,radius*.50,radius*.15,0x7a7661,surface.bark,5);
      for(let k=0;k<(near?8:5);k++){
        const ang=k*2.4+a,span=h*(.14+.11*rand()),tip=add(limb,Math.cos(ang)*span,span*(rand()-.38),Math.sin(ang)*span);
        crowns.spray(add(limb,0,-span*.24,0),tip,span*.62,(rand()-.5)*1.34,.78+rand()*.29);
      }
    }
  }
  crowns.finish();
  return {world,banks,cityHeight,deckAt,project:(x,z)=>project(frame,x,z)};
}
