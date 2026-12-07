// Small landforms that belong to the slope. Metres, deterministic over the same journey in both directions.
// Coordinates describe simulated examples on the surveyed substrate; the underlying route never moves.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function random(key){let n=(key^0x9058f)>>>0;return()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);}
export function planFieldWalk(g){
 let gen=random(590),out=[];for(let s=29,i=0;s<g.lengthM-19;i++){s+=14+gen()*13+Math.sin(i*.78)*2.3;
  const p=g.at(s),ahead=g.at(Math.min(g.lengthM,s+9)),back=g.at(Math.max(0,s-9));const curve=Math.sin(ahead.yaw-back.yaw);
  const side=Math.abs(curve)>.15?(curve>0?-1:1):(gen()<.54?-1:1);const off=side*(3.6+gen()*4.7);
  out.push({id:i,s,x:p.x+Math.cos(p.yaw)*off,z:p.z-Math.sin(p.yaw)*off,yaw:p.yaw,seed:Math.round(gen()*1e7),side:Math.sign(off),grade:(ahead.y-back.y)/18});
 }return out;
}
function choose(i,surface,alt,grade,seed){
 const k=(seed%7+7)%7;
 if(surface==='ice')return ['ice-eye','ice-ribs','snow-tongue','ice-eye','ice-vein','ice-ribs','ice-vein'][k];
 if(surface==='snow')return ['wind-snow','snow-tongue','wind-snow','lee-ripple','lee-ripple','snow-tongue','wind-snow'][k];
 if(surface==='limestone'||alt>8300)return k%2?'strata':'shard-fan';
 if(surface==='scree'||surface==='schist'||grade>.35&&surface==='moraine')return ['strata','rib-rock','shard-fan','strata','shard-fan','rib-rock','strata'][k];
 return ['split-rock','shard-fan','rib-rock','strata','shard-fan','split-rock','rib-rock'][k];
}
const Rock=new Set(['split-rock','rib-rock','strata','shard-fan']);
function createPatch(T,site,kind,ground,material,nearest){
 const rng=random(site.seed),p=[],col=[],indices=[],obstacles=[],baseY=ground(site.x,site.z);
 const tint=new T.Color(); const v=(x,y,z,color,tone)=>{p.push(x,y-baseY,z);const c=tint.set(color).multiplyScalar(tone);col.push(c.r,c.g,c.b);return p.length/3-1;};
 const earth=(x,z)=>ground(site.x+x,site.z+z);
 function knoll(cx,cz,rx,rz,hi,rot,base,style){
  if(nearest(site.x+cx,site.z+cz).acrossM<Math.max(rx,rz)+1.65)return;
  const lift=earth(cx,cz);
  const slopeX=(earth(cx+.55,cz)-earth(cx-.55,cz))/1.1,slopeZ=(earth(cx,cz+.55)-earth(cx,cz-.55))/1.1;
  // Never spawn flat oval slabs on steep mountain faces (> 25 deg), where downhill edges jut into mid-air!
  if(!Number.isFinite(lift)||!Number.isFinite(slopeX)||!Number.isFinite(slopeZ)||Math.hypot(slopeX,slopeZ)>.47)return;
  const cs=Math.cos(rot),sn=Math.sin(rot),n=style==='rock'?10:13,ring=style==='rock'?[[1,-.13],[1,.19],[.83,.72],[.50,1],[.13,1.03]]:[[1,-.08],[.80,.37],[.52,.74],[.17,1]];
  const start=p.length/3,rough=Array.from({length:n},()=>.83+rng()*.31);
  for(let j=0;j<ring.length;j++)for(let i=0;i<n;i++){
   const a=i/n*2*Math.PI,rx0=rx*rough[i]*ring[j][0]*Math.cos(a),rz0=rz*rough[i]*ring[j][0]*Math.sin(a),lean=style==='snow'?.22*(j/3):style==='ice'?.10*(j/3):0;
   const x=cx+cs*rx0+sn*rz0+lean,z=cz-sn*rx0+cs*rz0;
   const gLocal=earth(x,z);
   const groundRef=Number.isFinite(gLocal)?gLocal:(lift+(slopeX*(x-cx)+slopeZ*(z-cz)));
   const y=groundRef+hi*(ring[j][1]+.065*Math.sin(i*2.65+j*.78))-.035;
   v(x,y,z,base, (.85+j*.04)*(.91+rng()*.13));
   if(j){const a0=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n;indices.push(a0,a0+n,b,b,a0+n,b+n);}
  }
  const last=start+(ring.length-1)*n;for(let i=1;i<n-1;i++)indices.push(last,last+i+1,last+i);
  if(hi>.19)obstacles.push({x:site.x+cx,z:site.z+cz,rx:rx+.20,rz:rz+.20,cs,sn,h:hi});
 }
 const rock=Rock.has(kind),high=baseY>7800,stone=high?0x77756a:0x817c70,ice=0x91b3c0,snow=0xd3ddda;
 const rot=rock?site.yaw+(rng()-.5)*1.6:1.57+(rng()-.5)*.40;
 if(kind==='split-rock'){const large=rng()>.44;knoll(-.78,.30,large?1.48:1.06,large?1.01:.69,large?1.55+rng()*.53:.70+rng()*.51,rot,stone,'rock');knoll(1.45,-.29,.87,.70,.46+rng()*.39,rot+.28,0x74716b,'rock');}
 if(kind==='strata'||kind==='rib-rock'){for(let i=0,n=2+Math.floor(3*rng());i<n;i++)knoll((i-(n-1)/2)*.72,(rng()-.5)*1.1,1.05+rng()*.56,.25+rng()*.23,.16+rng()*.65,rot,kind==='strata'&&i%2?0x989183:stone,'rock');}
 if(kind==='shard-fan'){for(let i=0;i<10;i++){const d=Math.sqrt(rng())*1.9,t=rng()*6.28;knoll(d*Math.cos(t),d*Math.sin(t),.12+rng()*.54,.16+rng()*.42,.07+rng()*.32,rot+.45*rng(),stone,'rock');}}
 if(kind==='ice-eye'){knoll(0,0,1.55,.68,.38,rot,0x789eaa,'ice');knoll(.42,-.42,1.51,.31,.44,rot,0xcddee0,'snow');}
 if(kind==='ice-ribs'||kind==='ice-vein'){for(let i=0;i<3;i++)knoll(i*.39-.50,i*.46-.52,1.2+rng()*.93,kind==='ice-vein'?.15:.28,.15+rng()*.31,rot+.10*i,i===1?0x7999a7:ice,'ice');}
 if(kind==='wind-snow'||kind==='lee-ripple'){for(let i=0,n=3+Math.floor(3*rng());i<n;i++)knoll((i-(n-1)/2)*.83,(rng()-.5)*.7,1.16+rng()*.92,.28+rng()*.24,.10+rng()*.29,rot, i%2?0xc5d0d0:snow,'snow');}
 if(kind==='snow-tongue'){knoll(-.36,0,1.90,.57,.49,rot,snow,'snow');knoll(.93,-.56,1.1,.28,.22,rot,0xb5cbd0,'ice');}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
 const mesh=new T.Mesh(geo,material);mesh.position.set(site.x,baseY,site.z);mesh.castShadow=mesh.receiveShadow=true;mesh.name='地表近景 · '+kind;
 return {mesh,obstacles,kind,site,y:baseY};
}
export function createFieldRhythm({T,scene,trip,atlas}){
 const plan=planFieldWalk(trip.g),parent=new T.Group();parent.name='昆布沿路地表';scene.add(parent);
 // Bind the existing CC-credited PR7/camp photo grain from the facies atlas. No additional image download.
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:.01});if(atlas){
 mat.onBeforeCompile=sh=>{sh.uniforms.grain={value:atlas};sh.uniforms.sheet={value:new T.Vector2(trip.surface.facies.width,trip.surface.facies.height)};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 lpos;varying vec3 ln;').replace('#include <begin_vertex>','#include <begin_vertex>\nlpos=position;ln=normal;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
  varying vec3 lpos;varying vec3 ln;uniform sampler2D grain;uniform vec2 sheet;
  float grit(vec2 uv,float column){vec2 d=max(abs(dFdx(uv)),abs(dFdy(uv)))*216.;float l=clamp(log2(max(1.,max(d.x,d.y))),0.,4.75);float guard=1.5*exp2(ceil(l));vec2 cell=clamp(fract(uv)*216.,vec2(guard),vec2(216.-guard));return textureLod(grain,(vec2(216.*column,470.)+cell)/sheet,l).r-.5;}`).replace('#include <color_fragment>',`#include <color_fragment>
  vec3 w=pow(abs(normalize(ln))+.001,vec3(3.));w/=w.x+w.y+w.z;float src=step(.4,vColor.b);
  float f=w.x*grit(lpos.zy/2.0,src)+w.y*grit(lpos.xz/2.1,src)+w.z*grit(lpos.xy/1.4,src);diffuseColor.rgb*=exp2(f*1.8);`);};
 mat.customProgramCacheKey=()=>'south-col-near-landform-1';}
 const chunks=new Map();let lastX=Infinity,lastZ=Infinity;const pocket=g=>Math.abs(g-2380)<16||trip.rules.gates.some(b=>g>b.startM-18&&g<b.endM+15)||trip.g.stations.some(b=>Math.abs(b.stationM-g)<18);
 function ensure(pos,station){
   if(Math.hypot(pos[0]-lastX,pos[2]-lastZ)<6)return;lastX=pos[0];lastZ=pos[2];
   for(const [id,v] of chunks)if(Math.hypot(v.site.x-pos[0],v.site.z-pos[2])>107){parent.remove(v.mesh);v.mesh.geometry.dispose();chunks.delete(id);}
   if(station==null)station=trip.rules.nearest(pos[0],pos[2]).stationM;
   let l=0,h=plan.length;while(l<h){const m=(l+h)>>1;if(plan[m].s<station-135)l=m+1;else h=m;}
   for(let n=l;n<plan.length&&plan[n].s<station+135;n++){
    const a=plan[n];if(chunks.has(n)||pocket(a.s)||Math.hypot(a.x-pos[0],a.z-pos[2])>96||trip.camp?.ownsRockDressing(a.x,a.z))continue;
    const y=trip.ground(a.x,a.z);if(!Number.isFinite(y))continue;
    const kind=choose(n,trip.surface.materialAt(a.x,a.z,y,a.grade).id,y,a.grade,a.seed);
    if(y>6500&&!Rock.has(kind))continue;
    const c=createPatch(T,a,kind,trip.ground,mat,trip.rules.nearest);chunks.set(n,c);parent.add(c.mesh);
   }
 }
 function solidAt(x,z){for(const c of chunks.values()){if(Math.abs(x-c.site.x)>5||Math.abs(z-c.site.z)>5)continue;for(const o of c.obstacles){const dx=x-o.x,dz=z-o.z;if(((dx*o.cs-dz*o.sn)/o.rx)**2+((dx*o.sn+dz*o.cs)/o.rz)**2<1)return true;}}return false;}
 // A standing person gets a perceptible wind break only behind genuinely tall rock. No shelter from tiny sastrugi.
 function exposureAt(x,z){
  let exposure=1;
  for(const c of chunks.values()){if(!Rock.has(c.kind)||Math.abs(c.site.x-x)>13||Math.abs(c.site.z-z)>7)continue;
   for(const o of c.obstacles){if(o.h<1.35)continue;const east=x-o.x,side=Math.abs(z-o.z),reach=o.h*4.2;
    if(east<=0||east>reach+o.rx||side>o.rz*1.25+.15*east)continue;
    const shade=clamp((east+.25)/o.rx,0,1)*clamp((reach+o.rx-east)/reach,0,1)*clamp(1-side/(o.rz*1.25+.15*east),0,1)*clamp((o.h-.85)/1.1,0,1);
    exposure=Math.min(exposure,1-.62*shade);
   }
  }return exposure;
 }
 return {windbreaks:()=>Array.from(chunks.values()).flatMap(c=>c.obstacles.filter(o=>o.h>=1.35&&Rock.has(c.kind)).map(o=>({s:c.site.s,x:o.x,z:o.z,width:Math.max(o.rx,o.rz),h:o.h}))),ensure,update(pos,zoom,descentMode='walk'){const active=descentMode==='walk'&&zoom<320;parent.visible=active;if(active)ensure(pos);},solidAt,exposureAt,sites:()=>Array.from(chunks.values(),c=>({s:c.site.s,x:c.site.x,z:c.site.z,y:c.y,kind:c.kind})),dispose(){for(const c of chunks.values())c.mesh.geometry.dispose();mat.dispose();chunks.clear();scene.remove(parent);}};
}
