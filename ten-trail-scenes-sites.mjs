import {mappedSite} from './ten-trail-scenes-map.mjs';
import {add,Batch,beam,box,colorScale,surface} from './ten-trail-scenes-geometry.mjs';

// Map features are local decimetres relative to each mapped WGS84 origin.
export function localFeatures(ctx,kind){
  const m=mappedSite[ctx.id],shapes=m?.[kind];if(!shapes)return [];
  const origin=ctx.geo(...m.origin,0),point=([x,z])=>[origin[0]+x*.1,origin[2]+z*.1];
  if(kind==='buildings')return shapes.map(([h,ring])=>[h,ring.map(point)]);
  if(kind==='water')return shapes.map(rings=>rings.map(ring=>ring.map(point)));
  return shapes.map(line=>line.map(point));
}
function smoothWaterRing(ring,passes=3){
  let pts=ring.slice();
  if(pts.length>2&&Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.05)pts.pop();
  if(pts.length<4)return ring;
  for(let p=0;p<passes;p++){
    const next=[];
    for(let i=0;i<pts.length;i++){
      const a=pts[i],z=pts[(i+1)%pts.length];
      next.push([a[0]*.75+z[0]*.25,a[1]*.75+z[1]*.25],[a[0]*.25+z[0]*.75,a[1]*.25+z[1]*.75]);
    }
    pts=next;
  }
  const refined=[];
  for(let i=0;i<pts.length;i++){
    const a=pts[i],z=pts[(i+1)%pts.length];
    const segLen=Math.hypot(z[0]-a[0],z[1]-a[1]),steps=Math.min(6,Math.max(1,Math.ceil(segLen/2.6)));
    for(let s=0;s<steps;s++){
      const t=s/steps;
      refined.push([a[0]+(z[0]-a[0])*t,a[1]+(z[1]-a[1])*t]);
    }
  }
  return refined;
}
export function mappedWater(ctx,height,color,name,{smoothShore=false}={}){
  const T=ctx.T,b=ctx.batch(name,22000,smoothShore?1:false),rawPolygons=localFeatures(ctx,'water');
  const polygons=smoothShore?rawPolygons.map(rings=>rings.map(r=>smoothWaterRing(r,3))):rawPolygons;
  for(const rings of polygons){
    const contours=rings.map(ring=>ring.map(([x,z])=>new T.Vector2(x,z)));
    const indices=T.ShapeUtils.triangulateShape(contours[0],contours.slice(1));
    const ids=rings.flat().map(([x,z])=>{
      const rawA=smoothShore?Math.max(0,Math.min(1,(height+.24-ctx.sample(x,z))/.38)):1;
      const alpha=smoothShore?rawA*rawA*(3-2*rawA):1;
      return b.vertex([x,height,z],color,surface.water,0,0,alpha);
    });
    for(const [i,j,k] of indices)b.triangle(ids[i],ids[k],ids[j]);
  }
  return polygons;
}
function parisWindowMaterial(ctx){
  const material=new ctx.T.ShaderMaterial({side:ctx.T.DoubleSide,vertexShader:`
    attribute vec3 tint;attribute float kind;varying vec3 colour,faceNormal,world;varying vec2 metres;varying float style;
    void main(){colour=tint;faceNormal=normal;world=position;metres=uv;style=kind;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`precision highp float;
    varying vec3 colour,faceNormal,world;varying vec2 metres;varying float style;
    float hash(vec2 xy){vec3 p=fract(vec3(xy.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    float rect(vec2 p,vec2 center,vec2 halfsize){vec2 d=abs(p-center)-halfsize,aa=max(fwidth(p),vec2(.003));return (1.-smoothstep(-aa.x,aa.x,d.x))*(1.-smoothstep(-aa.y,aa.y,d.y));}
    void main(){
      vec2 bay=fract(metres);float kind=floor(style+.001),seed=fract(style)*112.;
      float floorID=floor(metres.y),phase=hash(floor(metres)+seed),odd=mod(floor(metres.x+seed),4.);
      vec3 stone=colour;vec3 window=mix(vec3(.24,.30,.31),vec3(.47,.53,.52),phase);
      vec3 c=stone;float cornice=rect(bay,vec2(.5,.022),vec2(.51,.022));
      if(kind<2.5){
        float width=kind<.5?.175:kind<1.5?.205:.228;
        float height=kind<.5?.292:.31;vec2 center=vec2(.5,.548),size=vec2(width,height);
        if(floorID<=.1){
          c=mix(stone,stone*.76,.40);float shop=rect(bay,vec2(.50,.479),vec2(.325,.37));
          c=mix(c,mix(vec3(.22,.26,.25),vec3(.34,.40,.39),phase),shop);
          c=mix(c,stone*.78,rect(bay,vec2(.5,.158),vec2(.344,.037))+rect(bay,vec2(.5,.81),vec2(.344,.028)));
          c=mix(c,stone*.79,rect(bay,vec2(.50,.48),vec2(.014,.31)));
        }else{
          c=mix(c,stone*.76,rect(bay,center+vec2(.012,.004),size+vec2(.05,.042)));
          c=mix(c,stone*1.058,rect(bay,center-vec2(.008,.007),size+vec2(.033,.021)));
          const vec3 curtain=vec3(.72,.67,.56);if(phase>.62)window=mix(window,curtain,kind<1.5?.62:.40);
          c=mix(c,window,rect(bay,center,size));
          c=mix(c,stone*.78,rect(bay,center,vec2(.009,height))+rect(bay,center+vec2(0.,.149),vec2(width,.012)));
          if(phase>.73)c=mix(c,stone*.85,rect(bay,center+vec2(0.,height*.70),vec2(width,height*.30)));
          c=mix(c,stone*1.08,rect(bay,center-vec2(0.,height+.041),vec2(width+.062,.021)));
          if((floorID==2.||floorID==5.)&&kind<1.5){float guard=rect(bay,vec2(.5,.303),vec2(width+.052,.099));float bars=rect(fract(bay*vec2(19.,1.)),vec2(.5,.5),vec2(.13,.5));c=mix(c,vec3(.26,.28,.26),guard*(.11+.71*max(bars,smoothstep(.365,.377,bay.y))));}
          if(kind>1.5&&odd<1.&&phase>.26)c=mix(c,stone*.72,rect(bay,center+vec2(width+.092,0.),vec2(.048,height)));
        }
        c*=1.-.078*cornice;
      }else{
        vec2 broad=kind<3.5?vec2(.422,.353):vec2(.367,.325);c=mix(stone*.82,window,rect(bay,vec2(.5,.54),broad));
        c=mix(c,stone,rect(bay,vec2(.5,.012),vec2(.51,.048)));
        c=mix(c,stone*.86,rect(bay,vec2(.50,.54),vec2(.013,broad.y)));
        if(kind>3.5)c=mix(c,stone*.76,rect(bay,vec2(.50,.292),vec2(broad.x,.023)));
      }
      float d=distance(world,cameraPosition),sun=max(0.,dot(normalize(faceNormal),normalize(vec3(-.56,.70,.45))));
      c*=.855+.18*sun;c=mix(c,vec3(.71,.78,.81),1.-exp(-max(0.,d-150.)*.000055));gl_FragColor=vec4(c,1.);
    }`});ctx.resources.push(material);return material;
}
export function parisQuays(ctx,rng,floorAt){
  const T=ctx.T,b=ctx.batch('Zinc rooftops, projecting cornices and Paris balconies',12800),walls=new Batch();
  const wallsClassic=[0xc6b9a3,0xc7bbab,0xb8ac99,0xc8bca8,0xb4a28f,0xc8c1b3],wallsModern=[0xc3c0b4,0xaaa59a,0xc1b8ab,0xb5b4a8],roofs=[0x747b80,0x6f757d,0x7d8080,0x686f75];
  const pick=list=>list[Math.floor(rng()*list.length)];
  for(const [mappedHeight,ring] of localFeatures(ctx,'buildings')){
    if(ring.length<3)continue;
    const [cx,cz]=ring.reduce((sum,p)=>[sum[0]+p[0]/ring.length,sum[1]+p[1]/ring.length],[0,0]);
    const ground=Math.max(28.15,Math.min(...ring.map(([x,z])=>floorAt(x,z)))),height=mappedHeight>=8?mappedHeight:8+rng()*6;
    const modern=height>39||height>28&&rng()>.55,style=(modern?3+Math.floor(rng()*2):Math.floor(rng()*3))+rng()*.72;
    const base=colorScale(pick(modern?wallsModern:wallsClassic),.95+rng()*.082),roof=pick(roofs),mansard=modern?.62:Math.min(3.7,1.86+height*.042);
    const upper=ring.map(([x,z])=>[x,ground+height,z]),crown=ring.map(([x,z])=>{const dx=cx-x,dz=cz-z,l=Math.hypot(dx,dz)||1,n=Math.min(l*.16,modern?.26:1.78);return[x+dx/l*n,ground+height+mansard,z+dz/l*n];});
    const indices=T.ShapeUtils.triangulateShape(ring.map(([x,z])=>new T.Vector2(x,z)),[]),ids=crown.map(p=>b.vertex(p,roof,surface.iron));for(const [i,j,k]of indices)b.triangle(ids[i],ids[k],ids[j]);
    const floors=Math.max(2,Math.round(height/(modern?3.02:3.24))),bayWidth=modern?1.71+rng()*.58:2.98+rng()*.69,near=ctx.near(cx,cz).distance<210;
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length,p=upper[i],q=upper[j],len=Math.hypot(q[0]-p[0],q[2]-p[2]);if(len<.10)continue;
      const bays=Math.max(1,Math.round(len/bayWidth)),footP=add(p,0,-height-2.3,0),footQ=add(q,0,-height-2.3,0),uvBottom=-2.3/height*floors;
      walls.face(footP,p,q,footQ,base,style,[[0,uvBottom],[0,floors],[bays,floors],[bays,uvBottom]]);
      b.face(p,crown[i],crown[j],q,roof,surface.iron);
      if(len<4.8)continue;
      beam(b,add(p,0,-.11,0),add(q,0,-.11,0),modern?.29:.47,.25,0xb0a595,surface.wall);
      if(!near||len<7)continue;
      const offset=(u,h)=>[p[0]+(q[0]-p[0])*u,ground+h,p[2]+(q[2]-p[2])*u];
      if(!modern&&height>12){
        for(const floor of [2,5])if(floor<floors)beam(b,offset(.012,height*floor/floors+.12),offset(.988,height*floor/floors+.12),.77,.17,0xaea495,surface.wall);
        if(height>17&&len>14&&i%2===0){
          const yaw=Math.atan2(q[0]-p[0],q[2]-p[2]),top=crown[i],stop=crown[j];
          for(let n=1,count=Math.min(5,Math.floor(len/5.4));n<=count;n++){
            const u=n/(count+1),x=top[0]+(stop[0]-top[0])*u,z=top[2]+(stop[2]-top[2])*u;
            box(b,[x,top[1]-.72,z],.89,1.09,1.18,yaw,0xa6a399,surface.wall);box(b,[x,top[1]+.33,z],1.06,.16,1.34,yaw,roof,surface.iron);
          }
        }
      }
    }
  }
  const facades=new T.Mesh(walls.geometry(T),parisWindowMaterial(ctx));facades.name='Registered riverbank facades, storefronts and window reveals';ctx.attach(facades,12800);
}
export function closestLine(lines,x,z){
  let best=Infinity;
  for(const line of lines)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
    const d=(x-a[0]-dx*t)**2+(z-a[1]-dz*t)**2;if(d<best)best=d;
  }
  return Math.sqrt(best);
}
export function timberBridge(ctx,a,z,width,{name='Timber footbridge above the creek',rail=true}={}){
  const b=ctx.batch(name,2400),l=Math.hypot(z[0]-a[0],z[2]-a[2]),dx=(z[0]-a[0])/l,dz=(z[2]-a[2])/l;
  const p=(s,t,h)=>[a[0]+dx*s+dz*t,a[1]+(z[1]-a[1])*s/l+h,a[2]+dz*s-dx*t];
  for(let s=0;s<l;s+=.17){const e=Math.min(l,s+.17);b.face(p(s,-width/2,0),p(e,-width/2,0),p(e,width/2,0),p(s,width/2,0),s%1<.5?0x8f806c:0x978b77,surface.plank,[[0,0],[0,.16],[width,.16],[width,0]]);}
  for(const side of [-width/2,width/2]){
    beam(b,p(0,side,-.20),p(l,side,-.20),.20,.35,0x645746,surface.plank);
    if(!rail)continue;
    for(const h of [.49,1.0])beam(b,p(0,side,h),p(l,side,h),.13,.11,0x766a58,surface.plank);
    for(let s=0;s<=l+.01;s+=l/Math.ceil(l/2.0))beam(b,p(s,side,-.16),p(s,side,1.1),.13,.13,0x706450,surface.plank);
  }
}
