import {add,beam,boulder,clamp,colorScale,framePoint,pathTread,randomSequence,surface,terrainStrip,tube} from './ten-trail-scenes-geometry.mjs';
import {makeDuneGround} from './dune-crest.mjs';
import {tuft} from './ten-trail-scenes-flora.mjs';
import {localFeatures,timberBridge} from './ten-trail-scenes-sites.mjs';

export function dune45(ctx){
  const {support,allows}=makeDuneGround(ctx),rng=randomSequence(722439);
  const prints=ctx.batch('Wind-softened footprints on the northern crest',320,'tread');
  // Irregular groups disappear on exposed shoulders. Alternate heel and toe
  // across a narrow tread, with a shaded hollow and a small sunlit toe lip.
  const sole=[[-.066,-.137],[-.084,-.065],[-.060,.028],[-.079,.091],[-.050,.160],[.028,.169],[.077,.123],[.082,.068],[.051,-.015],[.054,-.118],[.019,-.151]];
  let step=0;
  for(let s=-6;s<ctx.length+2;s+=.57+rng()*.18,step++){
    const worn=.5+.5*Math.sin(s*.098+.55*Math.sin(s*.18));
    if((worn<.13&&s>13)||rng()<.13)continue;
    const f=ctx.frame(s),foot=step%2?1:-1;
    const drift=.40*Math.sin(s*.062)+.20*Math.sin(s*.17)+.16;
    const offset=drift+foot*(.15+.035*rng()),scale=.93+.17*rng();
    const twist=foot*(.075+.12*rng())+(rng()-.5)*.13;
    function imprint(x,z,colour,opacity){
      const u=(x*Math.cos(twist)-z*Math.sin(twist))*scale,v=(x*Math.sin(twist)+z*Math.cos(twist))*scale;
      const p=framePoint(f,offset+u,0,v);
      p[1]=support(p[0],p[2])+.065;
      return prints.vertex(p,colour,surface.earth,u,v,opacity);
    }
    const strength=.48+.35*worn;
    const middle=imprint(0,.033,0x945735,strength);
    const inner=sole.map(([x,z])=>imprint(x*.63,z*.74,z>.03?0xa76c44:0x9c623e,strength));
    const rim=sole.map(([x,z])=>imprint(x,z,z>.06?0xe7ac74:0xcb8956,strength*.87));
    const outside=sole.map(([x,z])=>imprint(x*1.14,z*1.09,0xd09b69,0));
    for(let i=0;i<sole.length;i++){
      const j=(i+1)%sole.length;
      prints.triangle(middle,inner[i],inner[j]);prints.quad(inner[i],rim[i],rim[j],inner[j]);prints.quad(rim[i],outside[i],outside[j],rim[j]);
    }
  }
  return {support,allows,cameraGround:support,hideContact:true};
}
function rockScatter(ctx,rng,{color,count,reach,maxSize,minOffset=1.7,vegetation=0}){
  const b=ctx.batch('Fractured rock and locally rooted plants',1400);
  for(let i=0;i<count;i++){
    const s=rng()*ctx.length,sign=rng()<.5?-1:1,off=sign*(minOffset+rng()**1.45*reach),p=ctx.survey(s,off,.016),size=.095+rng()**2.7*maxSize;
    const d=ctx.near(p[0],p[2]).distance;if(d<size*.8+minOffset)continue;
    if(rng()<vegetation){tuft(b,p,.14+rng()*.36,rng,i%3?0x8a8e60:0x9c9164,9);continue;}
    boulder(b,p,size,size*(.48+rng()*.53),size*(.65+rng()*.66),colorScale(color,.84+rng()*.26),rng);
    if(d<15&&size>.54)ctx.block(p[0],p[2],size*.77);
  }
}
export function thingvellir(ctx){
  const rng=randomSequence(227747),b=ctx.batch('Exposed basalt along the Almannagjá fault',4800),lines=localFeatures(ctx,'cliff');
  // Heath and broken lava are drawn directly by the geographic ground material.
  // A second swept surface would cross the terrain triangles at bends and draw a seam.
  pathTread(ctx,{width:s=>s<38?4.1:3.1,color:0x877b69,kind:surface.gravel,fray:.15});
  // Cartographic cliff lines provide the position. A section through the local
  // ground provides each wall's foot, crown and orientation toward the gorge.
  const linePoints=lines.flat();
  function mappedSide(f,sign,fallback){
    let best=Infinity,off=fallback;
    for(const q of linePoints){const x=q[0]-f.x,z=q[1]-f.z,along=x*f.dx+z*f.dz,side=(x*f.dz-z*f.dx)*sign;
      if(side<1||side>40||Math.abs(along)>22)continue;const distance=Math.abs(along)+Math.abs(side-fallback)*.48;
      if(distance<best){best=distance;off=side;}}
    return clamp(off,fallback*.59,fallback*1.48);
  }
  for(const sign of [-1,1]){
    const whole=sign===1,end=whole?ctx.length*.91:ctx.length*.67;let prev,lastOffset=whole?7:8;
    for(let s=53;s<=end;s+=1.5){
      const f=ctx.frame(s),expected=whole?6.8+2.8*Math.sin(s*.038)**2:8.6+4.6*Math.sin(s*.027)**2;
      lastOffset+=(mappedSide(f,sign,expected)-lastOffset)*.24;
      const frac=s/ctx.length,shoulder=sign*(lastOffset+.65*Math.sin(s*.39)),floor=ctx.survey(s,shoulder),back=ctx.survey(s,shoulder+sign*8);
      const rise=clamp(Math.max(back[1]-floor[1],(whole?8.9:3.6)+(whole?3.7:1.6)*Math.sin(s*.032)+1.3*Math.sin(s*.10))*(.78+.22*Math.sin(Math.max(0,frac)*3.0)),2,17);
      const h0=Math.max(ctx.survey(s,sign*2.3)[1]-.38,floor[1]-2.1),transition=clamp((s-53)/28,0,1),cap=h0+(Math.max(h0+rise,back[1]+.3)-h0)*transition,row=[];
      const j=Math.floor(s/1.5),edge=.36*Math.sin(s*.75)+.34*Math.sin(s*.23),fissure=.5+.5*Math.sin(s*.41+Math.sin(s*.13)*1.6);
      for(const [t,w,shade] of [[0,0,.68],[.17,-.38,.82],[.39,.16,.88],[.55,-.09,.91],[.71,.42,.85],[.90,.72,.91],[1,1.08,.97],[1.01,2.7,.92]]){
        const q=framePoint(f,shoulder+sign*(w+edge+Math.sin(s*.74+t*6.2)*.42));
        q[1]=h0+(cap-h0)*t+Math.sin(s*.52+t*2.7)*(.08+.28*t)-(fissure>.78&&t>.62?.26*(fissure-.78)/.22:0);
        const c=t>1.002?colorScale(0x5b604e,shade+.045*Math.sin(s*.43)):colorScale(0x585751,(.92+.08*fissure)*shade*(.96+.07*Math.sin(s*.22+t)));
        row.push(b.vertex(q,c,t>1.002?surface.litter:surface.rock));
      }
      if(prev)for(let j=1;j<row.length;j++)b.quad(prev[j-1],row[j-1],row[j],prev[j]);prev=row;
      if(s>66&&s<ctx.length&&whole&&ctx.near(floor[0],floor[2]).distance>2.0)ctx.block(floor[0],floor[2],.92);
      if(s>65&&j%4===1){const q=ctx.survey(s,shoulder-sign*.58);if(ctx.near(q[0],q[2]).distance>3.8){const height=1.0+rng()*1.1;boulder(b,q,.60+rng()*.49,height,.64+rng()*.42,0x57564e,rng);}}
    }
  }
  // Named Almannagjá cliff, OpenStreetMap / OpenFreeMap 2026-11-01. At the
  // turn to Lögberg the trail leaves the fissure but the escarpment continues north.
  const rim=[[-21.1249095,64.2583059],[-21.1247456,64.2584305],[-21.1245525,64.2586052],[-21.1242950,64.2587310],[-21.1240643,64.2588685],[-21.1238337,64.2590432],[-21.1236996,64.2591993],[-21.1237961,64.2593717],[-21.1236298,64.2597142],[-21.1232060,64.2602989],[-21.1229263,64.2607890]].map(ll=>ctx.geo(...ll));
  let previous,station=0;
  for(let i=1;i<rim.length;i++){
    const a=rim[i-1],z=rim[i],dx=z[0]-a[0],dz=z[2]-a[2],length=Math.hypot(dx,dz),count=Math.ceil(length/1.8);
    const nx=-dz/length,nz=dx/length;
    for(let j=i===1?0:1;j<=count;j++){
      const t=j/count,x=a[0]+dx*t,y=a[2]+dz*t,s=station+length*t;
      const low=ctx.sample(x+nx*13,y+nz*13)-.38,high=ctx.sample(x-nx*10,y-nz*10)+.40;
      const seam=Math.sin(s*.87)+.53*Math.sin(s*.38),cracked=seam<-.55;
      const row=[];
      for(const [h,off,col] of [[0,13.3,0x595b50],[.13,7.6,0x5e6055],[.37,4.4,0x676760],[.59,2.8,0x535651],[.74,2.4,0x60605b],[.95,.4,0x67675d],[1,-.3,0x737654],[1,-7.0,0x777b58]]){
        const width=off+.77*Math.sin(s*.76+h*5)+(cracked&&h>.4?-.66:0),height=low+(high-low)*h+(h>.85?Math.sin(s*.27)*.42:0);
        row.push(b.vertex([x+nx*width,height,y+nz*width],colorScale(col,cracked?.79:.98+.055*Math.sin(h*13+s*.40)),h>=1?surface.litter:surface.rock));
      }
      if(previous)for(let k=1;k<row.length;k++)b.quad(previous[k-1],row[k-1],row[k],previous[k]);previous=row;
    }
    station+=length;
  }
  rockScatter(ctx,rng,{color:0x5d5e56,count:440,reach:12,maxSize:1.4,minOffset:1.9,vegetation:.37});
  return {};
}
export function saoLourenco(ctx){
  const rng=randomSequence(421519),b=ctx.batch('PR8 timber risers, footbridge and volcanic rock',1500);
  pathTread(ctx,{width:s=>2.1+.34*Math.sin(s*.028),color:0x9b7d5d,kind:surface.earth,fray:.11});
  // Small bridge on the first descent between Baía d’Abra and the first shoulder.
  const start=ctx.geo(-16.70072,32.74449),end=ctx.geo(-16.70076,32.74465);
  const first=ctx.near(start[0],start[2]).station,last=ctx.near(end[0],end[2]).station;
  const a=ctx.survey(first,0,.07),z=ctx.survey(last,0,.07);timberBridge(ctx,a,z,1.76,{name:'Footbridge over the first dry gully'});
  for(let s=2;s<ctx.length-3;s+=.80){
    const f=ctx.frame(s),p=ctx.survey(s,0),before=ctx.survey(s-.60,0),after=ctx.survey(s+.60,0);
    if(Math.abs(after[1]-before[1])<.16||s>Math.min(first,last)-.8&&s<Math.max(first,last)+.8)continue;
    const left=ctx.survey(s,1),right=ctx.survey(s,-1);left[1]+=.065;right[1]+=.065;
    beam(b,left,right,.135,.12,iColor(s),surface.plank);
  }
  function iColor(s){return Math.sin(s*7.2)>.55?0x958467:0x817256;}
  // Coast escarpments are reconstructed exactly along the mapped cliff lines. The
  // crowns and toes follow surveyed elevations, beyond the walkable trail.
  const cliffs=localFeatures(ctx,'cliff');
  for(const line of cliffs){let prev;
    for(let i=0;i<line.length;i++){
      const q=line[i],next=line[Math.min(line.length-1,i+1)],previous=line[Math.max(0,i-1)],vx=next[0]-previous[0],vz=next[1]-previous[1],length=Math.hypot(vx,vz)||1,nx=vz/length,nz=-vx/length;
      const y=ctx.sample(...q),neg=ctx.sample(q[0]-nx*12,q[1]-nz*12),pos=ctx.sample(q[0]+nx*12,q[1]+nz*12),sign=neg<pos?-1:1,top=Math.max(y,Math.max(neg,pos)-1),low=Math.max(.16,Math.min(neg,pos));
      if(top-low<6){prev=null;continue;}
      const row=[];for(const [t,offset]of [[0,7],[.24,5.8],[.46,4],[.54,4.3],[.73,2],[1,0]]){
        const x=q[0]+nx*sign*offset,z=q[1]+nz*sign*offset,h=Math.max(ctx.sample(x,z)+.13,low+(top-low)*t);
        const base=t>.44&&t<.56?0x6b5748:t>.70?0x987958:0x806553;row.push(b.vertex([x,h,z],base,surface.rock));}
      if(prev)for(let j=1;j<row.length;j++)b.quad(prev[j-1],row[j-1],row[j],prev[j]);prev=row;
    }
  }
  rockScatter(ctx,rng,{color:0x8a7058,count:1050,reach:28,maxSize:1.05,minOffset:1.4,vegetation:.69});
  return {};
}
function clipLakebed(ctx,ring,visibleUntil){
  // The aerial surface's coarse triangles can interpolate high shore vertices
  // across the true water polygon. Both shore and reflection must own exactly
  // the same footprint. The terrain alone resumes coverage above the local LOD.
  const testName='registeredRiffelsee';
  const edges=ring.map(([x,z],i)=>{
    const [xx,zz]=ring[(i+1)%ring.length];if(Math.abs(zz-z)<.00001)return '';
    const f=n=>n.toFixed(5);
    return `if((p.y > ${f(z)}) != (p.y > ${f(zz)})) { if(p.x < ${f(x)} + (p.y - ${f(z)}) * ${f((xx-x)/(zz-z))}) inside = !inside; }`;
  }).join('\n');
  const body=`bool ${testName}(vec2 p){bool inside=false;${edges}return inside;}`;
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  const cut=`if(lensMetres<${visibleUntil.toFixed(1)} && xz.x>${minX.toFixed(4)} && xz.x<${maxX.toFixed(4)} && xz.y>${minZ.toFixed(4)} && xz.y<${maxZ.toFixed(4)} && ${testName}(xz)) discard;`;
  for(const mat of new Set(ctx.terrainMaterials.filter(Boolean))){
    if(!mat.fragmentShader?.includes('vec2 xz=survey.xz;'))continue;
    const original=mat.fragmentShader;
    mat.fragmentShader=original.replace('void main() {',body+'\nvoid main() {').replace('vec2 xz=survey.xz;','vec2 xz=survey.xz;'+cut);
    mat.needsUpdate=true;ctx.resources.push({dispose(){mat.fragmentShader=original;mat.needsUpdate=true;}});
  }
}
function reflectiveLake(ctx,polygons){
  const T=ctx.T,selected=polygons.find(poly=>poly[0].length>18)||polygons[0];if(!selected)return;
  const ring=selected[0],mean=ring.reduce((s,p)=>[s[0]+p[0]/ring.length,s[1]+p[1]/ring.length],[0,0]);
  const waterY=2757.035,visibleUntil=13000;clipLakebed(ctx,ring,visibleUntil);
  // Sample the visible terrain in cylindrical angular coordinates from the
  // lake centre. Every filled texel belongs to the first survey surface reached
  // by that reflected ray. Snow slopes and rock then appear *inside* the peak.
  const width=720,height=192,minAngle=-.035,range=.61,data=new Uint8Array(width*height*4);
  for(let i=0;i<width;i++){
    const bearing=(i+.5)/width*2*Math.PI-Math.PI,dx=Math.sin(bearing),dz=Math.cos(bearing);let row=0;
    function fill(limit,r,g,b){for(;row<limit;row++){const at=(row*width+i)*4;data[at]=r;data[at+1]=g;data[at+2]=b;data[at+3]=255;}}
    for(let d=7;d<20500&&row<height;d=d*1.035+3.5){
      const x=mean[0]+d*dx,z=mean[1]+d*dz,h=ctx.sample(x,z);if(!Number.isFinite(h))continue;
      const top=clamp(Math.round((Math.atan2(h-waterY,d)-minAngle)/range*height),0,height);if(top<=row)continue;
      const span=clamp(d*.013,1.4,41),gx=(ctx.sample(x+span,z)-h)/span,gz=(ctx.sample(x,z+span)-h)/span;
      const direct=clamp((.57*gx+.64-.51*gz)/Math.hypot(gx,1,gz),0,1),light=.67+.33*direct;
      const snow=clamp((h-3070)/720-.23*Math.hypot(gx,gz)+.10,0,1),haze=clamp(d/42000,0,.32);
      const mix=(rock,ice,air)=>clamp(Math.round((rock+(ice-rock)*snow)*light*(1-haze)+air*haze),0,255);
      fill(top,mix(82,218,160),mix(87,228,178),mix(77,234,187));
    }
    fill(height,157,183,190);
  }
  const tex=new T.DataTexture(data,width,height);tex.minFilter=tex.magFilter=T.LinearFilter;tex.wrapS=T.RepeatWrapping;tex.needsUpdate=true;
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{profile:{value:tex},seconds:ctx.material.uniforms.seconds},vertexShader:`varying vec3 point;void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 point;uniform sampler2D profile;uniform float seconds;
      void main(){vec3 ray=normalize(point-cameraPosition);float sine=sin(dot(point.xz,vec2(1.27,.69))+seconds*.51+1.3*sin(point.z*.37));float wave=sine+.49*sin(dot(point.xz,vec2(-.68,1.6))+seconds*.71+sine);
      float az=atan(ray.x,ray.z)/6.283185+.5+.00083*wave;float angle=(asin(clamp(-ray.y,-1.,1.))+.035+.0045*wave)/.61;
      vec3 reflection=texture2D(profile,vec2(az,clamp(angle,0.,1.))).rgb;float fresnel=pow(1.-abs(ray.y),3.1);
      vec3 c=mix(vec3(.18,.32,.27),reflection,.21+.68*fresnel)+.0035*wave;gl_FragColor=vec4(c,1.);}`});
  const points=ring.map(([x,z])=>new T.Vector2(x,z)),geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(ring.flatMap(([x,z])=>[x,waterY,z]),3));geo.setIndex(T.ShapeUtils.triangulateShape(points,[]).flat());geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,mat);mesh.name='Riffelsee and its surveyed skyline reflection';ctx.resources.push(tex,mat);ctx.attach(mesh,visibleUntil);
  const edge=ctx.batch('Rock and moraine at the measured lake rim',visibleUntil);
  for(let i=0;i<ring.length;i++){
    const left=ring[i],right=ring[(i+1)%ring.length],length=Math.hypot(right[0]-left[0],right[1]-left[1]),count=Math.max(1,Math.ceil(length/1.5));
    let last;for(let j=0;j<=count;j++){
      const t=j/count,x=left[0]+(right[0]-left[0])*t,z=left[1]+(right[1]-left[1])*t,h=ctx.sample(x,z);
      const row=[edge.vertex([x,waterY-.18,z],0x627061,surface.rock),edge.vertex([x,Math.max(waterY-.09,h+.016),z],0x898c75,surface.rock)];
      if(last)edge.quad(last[0],row[0],row[1],last[1]);last=row;
    }
  }
}
export function riffelsee(ctx){
  const rng=randomSequence(529043),polygons=localFeatures(ctx,'water');reflectiveLake(ctx,polygons);
  pathTread(ctx,{width:1.42,kind:surface.gravel,color:0xa29882,fray:.17});
  rockScatter(ctx,rng,{color:0x999789,count:680,reach:23,maxSize:1.21,minOffset:1.02,vegetation:.54});
  const near=ctx.batch('Riffelsee waterline stones and alpine sedges',1250),ring=polygons[0]?.[0]||[];
  for(let i=1;i<ring.length;i++){
    const a=ring[i-1],z=ring[i];for(let t=.2;t<1;t+=.39){const x=a[0]+(z[0]-a[0])*t,sz=a[1]+(z[1]-a[1])*t,size=.16+rng()*.54;
      if(ctx.near(x,sz).distance<1.4)continue;boulder(near,[x,Math.max(2756.96,ctx.sample(x,sz)),sz],size,size*.49,size*.81,0x898c7e,rng);}
  }
  return {};
}
