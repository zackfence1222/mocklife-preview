import {rouelleSection,portalVerge} from './cygnes-rouelle.mjs';
import {rouelleLight} from './cygnes-rouelle-light.mjs';
import {beam,clamp,colorScale,framePoint,surface,tube} from './ten-trail-scenes-geometry.mjs';
import {eiffel} from './ten-trail-scenes-built.mjs';
import {field} from './cygnes-field.mjs';
import {avenue,banks,cityBlocks,onIsland} from './cygnes-bank.mjs';
import {bridges,monument} from './cygnes-structures.mjs';
import {bankSketch} from './cygnes-bank-sketch.mjs';
import {riverLaunch} from './cygnes-river-launch.mjs';
import {walkers} from './cygnes-visitors.mjs';
import {riverGulls} from './cygnes-river-life.mjs';
import {riversideMaterials} from './cygnes-materials.mjs';
function section(station){return field.paths.find(seg=>station<=seg.to+.002)||field.paths.at(-1);}
function width(s){return s<17.5?1.95:s<748?6.05:s<755?1.7:s<800?1.26:s<831?3.05:3.25;}
function stoneStairs(ctx){
  const b=ctx.batch('Allée · escaliers et paliers mesurés',1850);
  for(const seg of field.paths){
    const {from,to,steps,height}=seg;if(!steps&&from>16&&to<753)continue;
    const frames=Math.max(1,steps||Math.ceil((to-from)/1.25));
    let previous;
    for(let j=0;j<frames;j++){
      const s=from+(to-from)*j/frames,e=from+(to-from)*(j+1)/frames;
      const h=steps?height[0]+(height[1]-height[0])*(j+.5)/steps:ctx.frame((s+e)/2).y;
      const a=ctx.frame(s),z=ctx.frame(e),wide=s<18?2.16:s<800?1.43:3.2;
      const pt=(f,t,yy)=>{const p=framePoint(f,t);p[1]=yy;return p;};
      const row=t=>[pt(a,t,h),pt(z,t,h)];
      const [A,B]=row(-wide),[D,C]=row(wide);
      b.face(A,B,C,D,j%3===0?0xb4ada0:0xbcb5a6,surface.paving);
      if(steps){
        if(previous)b.face(previous[0],A,D,previous[1],0x948f83,surface.rock);
        for(const side of [-1,1]){
          const t=wide*side,p=pt(a,t,h),q=pt(z,t,h),gap=.03;
          b.face(p,q,pt(z,t,Math.min(ctx.sample(q[0],q[2]),h)-.13),pt(a,t,Math.min(ctx.sample(p[0],p[2]),h)-.13),0xab9e8d,surface.rock);
          if(j%4===0||j===frames-1)tube(b,p,pt(a,t,h+.91),.029,.029,0x54605a,surface.iron,6);
          beam(b,pt(a,t,a.y+.91),pt(z,t,z.y+.91),.051,.06,0x53615a);
        }
        beam(b,A,D,.047,.019,0xc9c2ac,surface.paving);
      }
      previous=[B,C];
    }
  }
}
export function buildCygnes(ctx){
  const setStreetFade=riversideMaterials(ctx);
  const portal=rouelleSection(ctx);rouelleLight(ctx,portal);
  const banksAt=banks(ctx);cityBlocks(ctx);bridges(ctx,portal);portalVerge(ctx,portal);avenue(ctx,banksAt);stoneStairs(ctx);monument(ctx);eiffel(ctx);
  const moveWalkers=walkers(ctx),moveGulls=riverGulls(ctx,banksAt);
  const moveLaunch=riverLaunch(ctx);
  const sketch=bankSketch(ctx);
  const onWalk=(n)=>n.distance<=width(n.station);
  function support(x,z){
    const n=ctx.near(x,z);
    if(!onWalk(n))return onIsland(x,z)?banksAt.heights(x,z):ctx.sample(x,z);
    const s=section(n.station);
    if(s.steps){const u=clamp((n.station-s.from)/(s.to-s.from),0,.999999);
      return s.height[0]+(s.height[1]-s.height[0])*(Math.floor(s.steps*u)+.5)/s.steps;}
    return n.height;
  }
  const allows=(x,z,pad=.28)=>{const n=ctx.near(x,z);
    // The long level allée is enclosed by the drawn riverside rail. On its
    // stair transitions keep the narrower, raised mapped tread.
    if(n.station>=24&&n.station<=738){
      if(n.distance>16||!banksAt.insideRail(x,z,pad))return false;
      return portal.clear(x,z,pad);
    }
    if(n.distance>width(n.station)-pad)return false;
    return n.station<18||onIsland(x,z);
  };
  return {elevated:true,support,allows,propBlocks:(x,z)=>!ctx.allows(x,z),clipCamera:portal.clipCamera,railShelterAt:portal.shelterAt,update(state){setStreetFade(state.zoom);moveWalkers(state);moveLaunch(state);moveGulls(state);sketch(state);},cameraGround(x,z){const n=ctx.near(x,z);
    if(onWalk(n))return support(x,z);return onIsland(x,z)?banksAt.heights(x,z):ctx.sample(x,z);},
    surfaceAt(x,z){const n=ctx.near(x,z);return n.station>17.5&&n.station<749?'gravel':'paving';}};
}
