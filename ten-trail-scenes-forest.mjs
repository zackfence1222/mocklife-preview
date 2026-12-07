import {add,beam,boulder,clamp,colorScale,framePoint,lerp,pathTread,randomSequence,surface,terrainStrip,tube} from './ten-trail-scenes-geometry.mjs';
import {beech,canopy,evergreen,fern,snag,tuft} from './ten-trail-scenes-flora.mjs';
import {closestLine,localFeatures,mappedWater,timberBridge} from './ten-trail-scenes-sites.mjs';

function sampleForest(ctx,spacing,reach,rng,visit){
  const xs=ctx.route.map(p=>p[0]),zs=ctx.route.map(p=>p[2]);
  for(let z=Math.min(...zs)-reach;z<Math.max(...zs)+reach;z+=spacing){
    for(let x=Math.min(...xs)-reach;x<Math.max(...xs)+reach;x+=spacing){
      const px=x+rng()*spacing*.84,pz=z+rng()*spacing*.84,along=ctx.near(px,pz);
      if(along.distance>reach)continue;visit([px,ctx.sample(px,pz),pz],along);
    }
  }
}
function creekBand(ctx,line,width,rand){
  const b=ctx.batch('Flowing Redwood Creek and gravel bars',1600),stone=ctx.batch('Creek-bed cobbles and moss',880);
  let previous,start=0;
  for(let i=1;i<line.length;i++){
    const a=line[i-1],z=line[i],dx=z[0]-a[0],dz=z[1]-a[1],length=Math.hypot(dx,dz);if(length<.01)continue;
    const split=Math.ceil(length/2.0);
    for(let j=i===1?0:1;j<=split;j++){
      const q=lerp(a,z,j/split),station=start+length*j/split,span=width*(1+.18*Math.sin(station*.103));
      const centerH=ctx.sample(...q),row=[];
      for(const lateral of [-1,-.86,-.58,0,.58,.86,1]){
        const x=q[0]+dz/length*span*lateral,y=q[1]-dx/length*span*lateral,floor=ctx.sample(x,y),h=Math.max(centerH+.12,floor+.13);
        const c=Math.abs(lateral)>.85?0x818272:Math.abs(lateral)>.5?0x526e66:0x3e625d;
        row.push(b.vertex([x,h,y],c,surface.water));
        if(Math.abs(lateral)===1&&rand()>.45){const size=.13+rand()**2*.58;boulder(stone,[x,h-.02,y],size,size*.59,size*.72,0x6b7263,rand);}
      }
      if(previous)for(let c=1;c<row.length;c++)b.quad(previous[c-1],row[c-1],row[c],previous[c]);previous=row;
    }
    start+=length;
  }
}
export function muirWoods(ctx){
  const rng=randomSequence(617896),water=localFeatures(ctx,'creek'),foliage=canopy(ctx),fernBed=ctx.batch('Sword ferns and shaded forest floor',650);
  const trailWidth=2.65;
  terrainStrip(ctx,{name:'Forest duff under the redwood canopy',start:-15,end:ctx.length+24,step:2,offsets:[-25,-14,-7,-3.5,0,3.5,7,14,25],point:(s,t)=>ctx.survey(s,t,.024),color:(s,t)=>colorScale(0x655841,.91+.12*Math.sin(s*.26+t)*Math.sin(s*.078-t*.21)),kind:surface.litter});
  pathTread(ctx,{width:trailWidth,color:0x817b6f,kind:surface.paving,lift:.078,fray:.06});
  for(const line of water)creekBand(ctx,line,2.0,rng);
  const planted=[];
  function plant(p,d,force=false){
    if(!Number.isFinite(p[1])||d.distance<2.85||closestLine(water,p[0],p[2])<3.3)return;
    const near=d.distance<25,redwood=force||rng()>.19,r=redwood?(.65+rng()**1.5*(near?1.45:1.6)):(.32+rng()*.66),h=redwood?25+r*16+rng()*12:16+r*14+rng()*12;
    if(d.distance<r+1.9||planted.some(q=>(q[0]-p[0])**2+(q[1]-p[2])**2<(r+q[2]+.75)**2))return;
    planted.push([p[0],p[2],r]);evergreen(ctx,foliage,p,{radius:r,height:h,redwood,detail:near},rng);
    if(near&&redwood){
      // Organic root-collar sorrel, duff mound and sword ferns softening trunk-to-slope contact
      for(let k=0;k<5;k++){
        const ca=rng()*Math.PI*2,cd=r*(.92+rng()*.68),cx=p[0]+Math.cos(ca)*cd,cz=p[2]+Math.sin(ca)*cd;
        if(ctx.near(cx,cz).distance<1.48||closestLine(water,cx,cz)<1.9)continue;
        const cy=ctx.sample(cx,cz)+.035;
        if(k%2===0)fern(fernBed,[cx,cy,cz],.28+rng()*.42,rng,k===0?0x506c42:0x617644);
        else tuft(fernBed,[cx,cy,cz],.14+rng()*.22,rng,0x586b42,8);
      }
    }
    if(near)ctx.block(p[0],p[2],r*1.13);
  }
  // Large trunks alternate with openings onto the creek. No tree is planted in
  // its channel or on the measured main trail, including on the far side of bends.
  for(let s=8;s<ctx.length;s+=13+rng()*13){const side=rng()>.55?1:-1,p=ctx.survey(s,side*(3+rng()*5));plant(p,ctx.near(p[0],p[2]),true);}
  sampleForest(ctx,13.9,82,rng,(p,n)=>plant(p,n));foliage.finish();
  for(let i=0;i<550;i++){
    const s=rng()*ctx.length,offset=(rng()<.5?-1:1)*(1.65+rng()**1.65*15),p=ctx.survey(s,offset,.05);
    if(ctx.near(p[0],p[2]).distance<1.53||closestLine(water,p[0],p[2])<2.0)continue;
    if(i%3===0)fern(fernBed,p,.29+rng()*.53,rng,i%2?0x657846:0x49704a);else tuft(fernBed,p,.11+rng()*.26,rng,0x65734c,6);
  }
  for(let i=0;i<13;i++){
    const s=16+(i+.22)*ctx.length/14,side=i%2?1:-1,p=ctx.survey(s,side*(4+rng()*5),.4),q=ctx.survey(s+3+rng()*9,side*(4+rng()*5),.25);
    if(ctx.near((p[0]+q[0])/2,(p[2]+q[2])/2).distance>2.7)snag(ctx,p,q,.21+rng()*.39,rng);
  }
  const a=ctx.geo(-122.575284,37.897775),z=ctx.geo(-122.575391,37.897695);a[1]+=.16;z[1]=a[1];timberBridge(ctx,a,z,1.85,{name:'Bridge Three across Redwood Creek'});
  return {allows(x,z){return closestLine(water,x,z)>1.8||ctx.near(x,z).distance<1.32;}};
}
function waterfall(ctx){
  const rng=randomSequence(928125),b=ctx.batch('Lower Yosemite Fall, white water over the surveyed granite face',14000,3),site=ctx.geo(-119.596555,37.751314),observer=ctx.route.at(-1),dx=observer[0]-site[0],dz=observer[2]-site[2],distance=Math.hypot(dx,dz),toward=[dx/distance,dz/distance];
  // The 98 m drop is anchored to the mapped fall. Find the corresponding
  // descending granite face in the DEM instead of floating a vertical card in front of it.
  function place(t,side=0,lift=0){const x=site[0]+toward[0]*t+toward[1]*side,z=site[2]+toward[1]*t-toward[0]*side;return [x,ctx.sample(x,z)+lift,z];}
  const lip=place(0)[1],drop=98;
  let lo=0,hi=104;for(let j=0;j<18;j++){const mid=(lo+hi)/2;if(place(mid)[1]>lip-drop)lo=mid;else hi=mid;}
  const baseStation=(lo+hi)/2;
  const wall=ctx.batch('Granite amphitheatre at the lower fall',10000,true);
  let previousWall;
  // Lay the granite material over the whole headwall; both the broad weathered
  // rock and its wet streaks share the actual DEM contact and fade into the valley.
  for(let s=-53;s<=126;s+=2.25){const row=[];
    for(let off=-79;off<=79;off+=2.75){
      const q=place(s,off,.12),wet=Math.exp(-Math.abs(off-Math.sin(s*.052)*1.8)/8.9),damp=.78+.22*(1-wet),tone=(.95+.065*Math.sin(off*.14+s*.053))*damp;
      const fade=clamp(Math.min((s+53)/25,(126-s)/32,(79-Math.abs(off))/27),0,1);
      row.push(wall.vertex(q,colorScale(0xa7a59a,tone),surface.granite,off,s,fade*.91));
    }
    if(previousWall)for(let j=1;j<row.length;j++)wall.quad(previousWall[j-1],row[j-1],row[j],previousWall[j]);previousWall=row;
  }
  const offsets=[-1,-.85,-.62,-.35,0,.32,.65,.86,1];let prevCurtain;
  for(let i=0;i<=83;i++){
    const t=i/83,s=-10+(baseStation+39)*t,progress=clamp(s/baseStation,0,1),tail=clamp((s-baseStation)/26,0,1),release=clamp((s+10)/13,0,1);
    const mid=(Math.sin(s*.063)*1.1+Math.sin(s*.127)*.29)*Math.sin(t*Math.PI),width=(1.42+2.7*progress+1.2*progress**4)*(1-.64*tail);
    const row=offsets.map((u,j)=>{
      const off=u*width*(1+.047*Math.sin(s*.7+j*1.9))+mid,q=place(s,off,.26);
      const alpha=clamp((1-Math.abs(u))/.22,0,1)*release*(1-.62*tail),tint=Math.abs(u)>.8?0xaebeba:j%3===0?0xc6d6d3:0xe5ece7;
      return b.vertex(q,tint,surface.falls,off,q[1]-lip,alpha);
    });
    if(prevCurtain)for(let j=1;j<row.length;j++)b.quad(prevCurtain[j-1],row[j-1],row[j],prevCurtain[j]);prevCurtain=row;
  }
  const bridgeA=ctx.geo(-119.595803,37.749859),bridgeB=ctx.geo(-119.595549,37.750047);
  bridgeA[1]=ctx.route.at(-1)[1]+.10;bridgeB[1]=bridgeA[1]+.16;timberBridge(ctx,bridgeA,bridgeB,2.65,{name:'Lower Yosemite Fall footbridge'});
  const bed=ctx.batch('Water-worn granite at Yosemite Creek',2000),stream=ctx.batch('Yosemite Creek below the fall',4200,3);
  const base=lerp(bridgeA,bridgeB,.54),foot=place(baseStation+20,0,.11),below=add(base,26,-2,58);let prev,previousCenter,previousAcross=0,previousWidth=1.8;
  for(let i=0;i<=72;i++){
    const t=i/72,through=i<52?lerp(foot,base,i/52):lerp(base,below,(i-52)/20),normal=[toward[1],-toward[0]];
    const search=Math.min(1,i/9,Math.abs(i-52)/8),spread=9*search;let best=Infinity,across=0;
    for(let j=-1;j<=1.01;j+=.125){const off=j*spread,h=ctx.sample(through[0]+normal[0]*off,through[2]+normal[1]*off),cost=h+Math.abs(off-previousAcross)*.28+Math.abs(off)*.12;if(cost<best){best=cost;across=off;}}
    previousAcross=across;const x=through[0]+normal[0]*across,z=through[2]+normal[1]*across,y=ctx.sample(x,z),point=[x,y,z];
    const slope=previousCenter?Math.abs(y-previousCenter[1])/(Math.hypot(x-previousCenter[0],z-previousCenter[2])||1):1;
    const steep=slope>.46,wanted=(steep?1.05:Math.min(3.7,1.75+2*t))*(1+.12*Math.sin(i*.61)),half=previousWidth*.69+wanted*.31;previousWidth=half;
    const row=[];
    for(const u of [-1,-.72,-.29,0,.29,.72,1]){
      const xx=x+normal[0]*u*half,zz=z+normal[1]*u*half,h=ctx.sample(xx,zz)+.105;
      const c=steep?(Math.abs(u)>.7?0x839592:0xc1cec9):Math.abs(u)>.7?0x73877f:0x618078;
      row.push(stream.vertex([xx,h,zz],c,surface.stream,u,t,clamp((1-Math.abs(u))/.28,0,1)*.93));
    }
    if(prev)for(let j=1;j<row.length;j++)stream.quad(prev[j-1],row[j-1],row[j],prev[j]);prev=row;previousCenter=point;
    if(steep||i<18)continue;
    for(let j=0;j<3;j++){
      const side=(rng()<.5?-1:1)*half*(.72+rng()*2.3),xx=x+normal[0]*side,zz=z+normal[1]*side,n=ctx.near(xx,zz);
      const size=.20+rng()**1.7*1.45;if(n.distance<size+2.1)continue;
      const levels=[[0,0],[size,0],[-size,0],[0,size],[0,-size]].map(([vx,vz])=>ctx.sample(xx+vx,zz+vz));
      if(Math.max(...levels)-Math.min(...levels)>size*.66)continue;
      boulder(bed,[xx,Math.min(...levels)-size*.06,zz],size,size*(.51+rng()*.25),size*.89,0x9b988d,rng,surface.granite);
    }
  }

}
export function lowerFalls(ctx){
  const rng=randomSequence(317522),foliage=canopy(ctx),bed=ctx.batch('Granite talus and the Yosemite valley floor',1500);
  terrainStrip(ctx,{name:'Granite gravel, needles and duff around the lower fall trail',start:-24,end:ctx.length+12,step:1.65,offsets:[-22,-14,-8,-4,-2,0,2,4,8,14,22],point:(s,t)=>ctx.survey(s,t,.028),color:(s,t)=>colorScale(0x827c66,.94+.1*Math.sin(s*.18+t*.33)),fade:(s,t)=>.60*clamp(Math.min((s+24)/18,(ctx.length+12-s)/12,(22-Math.abs(t))/11),0,1),kind:surface.litter});
  pathTread(ctx,{width:2.95,color:0x8f8b81,kind:surface.paving,fray:.065});waterfall(ctx);
  const fall=ctx.geo(-119.596555,37.751314),bridge=ctx.route.at(-1),viewDx=fall[0]-bridge[0],viewDz=fall[2]-bridge[2],viewLength=Math.hypot(viewDx,viewDz);
  sampleForest(ctx,15,68,rng,(p,n)=>{
    const vx=p[0]-bridge[0],vz=p[2]-bridge[2],along=(vx*viewDx+vz*viewDz)/viewLength,lateral=Math.abs(vx*viewDz-vz*viewDx)/viewLength;
    if(along>-35&&along<viewLength+20&&lateral<16+Math.max(0,along)*.13)return;
    if(n.distance<5.3||n.station>ctx.length*.82&&Math.abs(n.side)<28||p[2]<ctx.route.at(-1)[2]+6&&n.distance<30)return;
    if(rng()<.27)return;const size=.38+rng()*.64;evergreen(ctx,foliage,p,{radius:size,height:14+size*10+rng()*13,detail:n.distance<24},rng);if(n.distance<17)ctx.block(p[0],p[2],size);
  });foliage.finish();
  for(let i=0;i<310;i++){
    const s=rng()*ctx.length,side=(rng()<.5?-1:1)*(2.15+rng()**1.6*17),p=ctx.survey(s,side),size=.14+rng()**2*(s>ctx.length*.6?2.55:1.15);
    if(ctx.near(p[0],p[2]).distance<size+1.65)continue;
    const heights=[[0,0],[size,0],[-size,0],[0,size],[0,-size]].map(([x,z])=>ctx.sample(p[0]+x,p[2]+z));
    if(Math.max(...heights)-Math.min(...heights)>size*.8)continue;p[1]=Math.min(...heights)-size*.05;boulder(bed,p,size,size*(.50+rng()*.44),size*(.65+rng()*.5),i%4?0xa4a093:0x86897d,rng,surface.granite);if(size>.6&&Math.abs(side)<13)ctx.block(p[0],p[2],size*.8);
  }
  return {};
}
export function milford(ctx){
  const rng=randomSequence(49781),green=canopy(ctx,true),b=ctx.batch('Tidal margin, driftwood, sedge hummocks and shore',1100);
  const bridges=localFeatures(ctx,'bridge'),bridge=bridges[0],nearEnds=bridge.map(([x,z])=>ctx.near(x,z).station),first=Math.min(...nearEnds),last=Math.max(...nearEnds);
  const startY=ctx.survey(first,0)[1]+.12,endY=ctx.survey(last,0)[1]+.12,deck=s=>startY+(endY-startY)*clamp((s-first)/(last-first),0,1);
  const isDeck=n=>n.station>=first&&n.station<=last&&n.distance<1.48;
  const support=(x,z)=>{const n=ctx.near(x,z);return isDeck(n)?Math.max(ctx.sample(x,z),deck(n.station)):ctx.sample(x,z);};
  pathTread(ctx,{width:2.34,color:0x99917d,kind:surface.gravel,start:-29,end:first,lift:.052});
  pathTread(ctx,{width:2.04,color:0x948d7e,kind:surface.gravel,start:last,end:ctx.length+24,lift:.052});
  for(let i=1;i<bridge.length;i++){
    const q=([x,z])=>[x,Math.max(ctx.sample(x,z),deck(ctx.near(x,z).station))+.022,z];timberBridge(ctx,q(bridge[i-1]),q(bridge[i]),2.68,{name:'Mapped Milford foreshore footbridge'});
  }
  const polygons=mappedWater(ctx,.07,0x3f646d,'Fiord water and the mapped tidal inlet',{smoothShore:true});
  function inWater(p){return polygons.some(rings=>{
    let inside=false;const ring=rings[0];for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [x,z]=ring[i],[xx,zz]=ring[j];if((z>p[2])!==(zz>p[2])&&p[0]<(xx-x)*(p[2]-z)/(zz-z)+x)inside=!inside;
    }return inside;
  });}
  terrainStrip(ctx,{name:'Damp beech litter, moss and tidal gravel',start:-37,end:ctx.length+34,step:1.7,offsets:[-26,-16,-9,-5,-2.8,0,2.8,5,9,16,26],
    point:(s,t)=>ctx.survey(s,t,.024),color:(s,t)=>colorScale(Math.abs(t)<4?0x79745d:0x667050,.89+.13*Math.sin(s*.095+t*.71)*Math.sin(s*.23-t*.36)),
    fade:(s,t)=>{const q=ctx.survey(s,t);return inWater(q)?0:.80*clamp(Math.min((s+37)/28,(ctx.length+34-s)/26,(26-Math.abs(t))/13),0,1);},kind:surface.litter});
  sampleForest(ctx,8.5,47,rng,(p,n)=>{
    if(n.distance<2.9||inWater(p)||p[1]<.6)return;
    const chance=n.station<first*.82?.81:n.side>6?.39:.11;
    if(rng()>=chance)return;beech(ctx,green,p,4+rng()**.76*10,rng);if(n.distance<15)ctx.block(p[0],p[2],.27);
  });green.finish();
  for(let i=0;i<700;i++){
    const s=rng()*ctx.length,t=(rng()<.5?-1:1)*(1.6+rng()**1.35*21),p=ctx.survey(s,t,.04);
    if(inWater(p)||ctx.near(p[0],p[2]).distance<1.28)continue;
    if(i%9===0){const size=.19+rng()*.49;boulder(b,p,size,size*.5,size*.82,0x847f6c,rng);}
    else tuft(b,p,.15+rng()*.68,rng,i%3?0x788157:0x929065,8);
  }
  for(let i=0;i<7;i++){
    const s=last+((i+.5)/7)*(ctx.length-last),p=ctx.survey(s,-3.5-rng()*2.6,.15),q=ctx.survey(s+3.5+rng()*2,-3.8-rng()*3.2,.10);
    if(!inWater(p)&&ctx.near((p[0]+q[0])/2,(p[2]+q[2])/2).distance>2)snag(ctx,p,q,.13+rng()*.2,rng);
  }
  return {support,cameraGround:support,hideContact:true,surfaceAt(x,z){return isDeck(ctx.near(x,z))?'boardwalk':'gravel';},allows(x,z){const n=ctx.near(x,z);if(n.distance<1.05||isDeck(n))return true;return !inWater([x,0,z]);}};
}
