import {installParkWater} from './park-water.mjs';
import {addSurveyTrees} from './park-trees.mjs';
import {makeContext, pathTread, randomSequence, surface, colorScale} from './ten-trail-scenes-geometry.mjs';
import {beech, canopy, tuft} from './ten-trail-scenes-flora.mjs';

const palette = {planting:[0x57613f,surface.earth],lawn:[0x6e8048,surface.earth],
  path:[0xb4ada0,surface.gravel],plaza:[0xb1aea4,surface.paving],water:[0x3c5856,surface.water],
  structure:[0x82796c,surface.wall]};
function contains(x,z,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}
// Subdivide broad footprints so the visible tread follows the sampled terrain under the soles.
function drawFootprint(T,ctx,f,height){
  const b=ctx.batch('Registered park surfaces',2200),[tint,kind]=palette[f.kind];
  const outline=f.ring.map(([x,z])=>new T.Vector2(x,z));
  const faces=T.ShapeUtils.triangulateShape(outline,[]);
  const isPaved=f.kind==='path'||f.kind==='plaza';
  const top=(f.kind==='structure'?f.heightM||0:0);
  const lift=isPaved?.052:f.kind==='planting'?.062:.032;
  const maxChord=isPaved?1.6:f.kind==='lawn'?2.6:3.8;
  const vertex=p=>{
    const dapple=(f.kind==='lawn'||f.kind==='planting')
      ?.88+.20*(.5+.5*Math.sin(p[0]*.13+p[1]*.09)*Math.cos(p[0]*.05-p[1]*.08))+.055*Math.sin(p[0]*.62-p[1]*.47)
      :.96+.055*Math.sin(p[0]*.27+p[1]*.21);
    return b.vertex([p[0],height(p[0],p[1])+lift+top,p[1]],colorScale(tint,dapple),kind);
  };
  const stack=faces.map(face=>face.map(i=>f.ring[i]));
  while(stack.length){
    const tri=stack.pop();
    const lengths=tri.map((p,i)=>Math.hypot(p[0]-tri[(i+1)%3][0],p[1]-tri[(i+1)%3][1]));
    const longest=Math.max(...lengths);
    if(longest<=maxChord){b.triangle(...tri.map(vertex));continue;}
    const i=lengths.indexOf(longest),a=tri[i],c=tri[(i+1)%3],d=tri[(i+2)%3],mid=[(a[0]+c[0])/2,(a[1]+c[1])/2];
    stack.push([a,mid,d],[mid,c,d]);
  }
  if(top)for(let i=0;i<f.ring.length;i++){
    const a=f.ring[i],c=f.ring[(i+1)%f.ring.length],base=p=>b.vertex([p[0],height(...p),p[1]],colorScale(tint,.82),kind);
    b.quad(base(a),base(c),vertex(c),vertex(a));
  }
}
export async function addParkScene(T,scene,opts,base){
  const response=await fetch('./assets/park-walks/'+opts.id+'.json',{signal:opts.signal}).catch(()=>null);
  let data=null;
  if(response?.ok){
    data=await response.json();opts.signal.throwIfAborted();
    if(data.id!==opts.id||data.originLonLat.some((v,i)=>Math.abs(v-opts.manifest.originLonLat[i])>1e-7))throw Error('公园的空间基准不符');
  }else{
    opts.signal.throwIfAborted();
    data={id:opts.id,originLonLat:opts.manifest.originLonLat,features:[],landmarks:[],treeSurvey:{points:[]}};
  }
  const height=base?.support||opts.sample,ctx=makeContext(T,scene,{...opts,sample:height});
  try{
    if(!response?.ok&&!base)pathTread(ctx,{width:2.2,color:0x8f8779});
    const blades=ctx.batch('Herbaceous cover',160),mown=ctx.batch('Mown turf',45);
    let leaves=null;
    if(!base)installParkWater(T,ctx,data.features,opts.terrainMaterials);
    for(const f of data.features){
      const seed=Array.from(opts.id+'/'+f.id).reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,1307);
      const random=randomSequence(seed);
      // An existing detailed deck already supplies the timber/paving and correct stepped contact.
      if((!base&&f.kind!=='water')||(base&&['planting','lawn'].includes(f.kind)))drawFootprint(T,ctx,f,height);
      for(const [x,z] of f.plants){
        const p=[x,height(x,z)+.055,z],h=random();
        if(f.appearance==='trees'){
          leaves??=canopy(ctx,true);beech(ctx,leaves,p,4.5+h*3.8,random);
        }else if(f.appearance==='shrubs'){
          tuft(blades,p,.42+h*.42,random,h>.5?0x66784c:0x7e864f,17,true);
        }else if(f.kind==='lawn'){
          tuft(mown,p,.058+h*.068,random,h>.5?0x809459:0x738651,8);
        }else{
          tuft(blades,p,.22+h*.30,random,h>.55?0x89934e:0x677c48,17);
        }
      }
    }
    for(const m of data.landmarks||[]){
      const [x,baseY,z]=ctx.geo(...m.lonLat),stone=ctx.batch('Surveyed skyline monuments',65000);
      const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
      const vertex=(index,section,tint)=>stone.vertex([x+corners[index][0]*section[1],baseY+section[0],z+corners[index][1]*section[1]],tint,surface.wall);
      for(let j=1;j<m.sections.length;j++)for(let side=0;side<4;side++){
        const next=(side+1)%4,low=m.sections[j-1],top=m.sections[j];
        const tint=colorScale(j===1?0xc5bcaa:0xd9cdb6,[.94,.82,.88,1][side]);
        stone.quad(vertex(side,low,tint),vertex(side,top,tint),vertex(next,top,tint),vertex(next,low,tint));
      }
    }
    leaves?.finish();addSurveyTrees(T,ctx,data.treeSurvey?.points,opts.route,height);ctx.finish();
    const barriers=data.features.filter(f=>['water','structure','planting'].includes(f.kind));
    return {...base,hideContact:true,support:height,cameraGround:base?.cameraGround||height,
      allows(x,z){return (base?.allows?.(x,z)??true)&&!barriers.some(f=>contains(x,z,f.ring));},
      update(state){base?.update(state);ctx.update(state);},
      dispose(){ctx.dispose();base?.dispose();}};
  }catch(e){ctx.dispose();throw e;}
}
