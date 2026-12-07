// Static geometry uses metres in the same east/up/south frame as the walking surface.
import {nearestTrail, routeFrame, routePoint} from './trail-route.mjs';

export const surface = Object.freeze({earth:0, rock:1, bark:2, plank:3, iron:4, leaf:5, sand:6, water:7, falls:8, wall:9, paving:10, snow:11, gypsum:12, gravel:13, facade:14, litter:15, granite:16, stream:17});
const TAU = Math.PI * 2;
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
export function randomSequence(seed) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}
export function colorScale(c, k) {
  const channel = shift => clamp(Math.round((c >> shift & 255) * k), 0, 255);
  return channel(16) * 65536 + channel(8) * 256 + channel(0);
}
export function add(p, x, y, z) { return [p[0] + x, p[1] + y, p[2] + z]; }
export function lerp(a, b, t) { return a.map((p, i) => p + (b[i] - p) * t); }
export function framePoint(f, side = 0, up = 0, along = 0) {
  return [f.x + f.dz * side + f.dx * along, f.y + up, f.z - f.dx * side + f.dz * along];
}
const geometryMaterial = {
  vertexShader:`
    attribute vec3 tint; attribute float kind, opacity; varying float mixOpacity; varying vec3 place, col, norm; varying vec2 tex; varying float matID;
    void main(){mixOpacity=opacity;place=position; col=tint; norm=normal; tex=uv; matID=kind; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
    precision highp float;
    uniform float seconds; varying float mixOpacity; varying vec3 place,col,norm; varying vec2 tex; varying float matID;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float noise(vec2 uv){vec2 i=floor(uv),f=fract(uv);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float band(vec2 uv){float w=min(1.,2./max(.001,max(fwidth(uv.x),fwidth(uv.y))));return (noise(uv)-.5)*w;}
    float line(float n){return .5+.5*sin(n)*(1.-smoothstep(.8,3.15,fwidth(n)));}
    void main(){
      vec3 n=normalize(norm), p=place; float d=distance(cameraPosition,p);
      vec2 plane=abs(n.y)>.65?p.xz:(abs(n.x)>abs(n.z)?p.zy:p.xy);
      float k=matID, broad=band(plane*.14), grain=0., microH=0., bumpAmp=0.;vec3 c=col;
      vec3 sunDir=normalize(vec3(-.56,.70,.45));
      float sun=dot(n,sunDir); float light=.79+.23*max(0.,sun)+.10*max(0.,n.y);
      if(k>16.5){
        float v=line(dot(p.xz,vec2(2.81,1.71))+seconds*1.23+2.*noise(p.xz*.47));
        c+=vec3(.045,.049,.043)*(v-.5);grain=.16*band(plane*1.6)+.16*band(plane*8.);light=1.;
      }else if(k>15.5){
        vec2 uv=vec2(p.x*.95+p.z*.29,p.y);float joint=abs(sin(uv.x*.25+uv.y*.054+1.1*noise(uv*.086)));
        float fracture=abs(sin(uv.x*1.12-uv.y*.42+1.6*noise(plane*.65)));
        float stain=band(uv*vec2(.18,.040))+band(uv*vec2(.75,.13))*.42;
        float seam=1.-smoothstep(.018,.085,joint);
        float microCrack=1.-smoothstep(.025,.11,fracture);
        c*=.96+.20*stain-.15*seam-.07*microCrack;
        grain=.24*band(plane*.28)+.22*band(plane*2.31)+.16*band(plane*27.);
        microH=.058*stain+.034*band(plane*2.9)+.014*band(plane*17.)-.045*seam-.018*microCrack;
        bumpAmp=1.-smoothstep(18.,92.,d);
      }else if(k>14.5){
        float litter=band(plane*vec2(21.,50.))+band(plane.yx*vec2(19.,37.));
        grain=.37*band(plane*.39)+.31*band(plane*4.8)+.20*litter;
        c+=vec3(.044,.036,.009)*smoothstep(.16,.55,litter);
      }else if(k>13.5){
        vec2 bay=fract(tex/vec2(3.4,3.2));float window=smoothstep(.26,.33,bay.x)*(1.-smoothstep(.66,.73,bay.x))*smoothstep(.20,.28,bay.y)*(1.-smoothstep(.77,.85,bay.y));
        c=mix(c,vec3(.32,.36,.38)+.07*noise(floor(tex/vec2(3.4,3.2))),window*.79);c*=.94+.06*smoothstep(.04,.10,bay.y);grain=.07*band(plane*.75);
      }else if(k<.5||k>12.5){
        grain=.22*band(plane*2.1)+.26*band(plane*(k>12.5?31.:14.))+.15*band(plane*101.);
        if(k>12.5)grain+=.12*smoothstep(.13,.32,band(plane*18.));
        else {microH=.015*band(plane*6.5)+.008*band(plane*24.);bumpAmp=.62*(1.-smoothstep(8.,38.,d));}
      }else if(k<1.5||abs(k-11.)<.25){
        float bed=plane.y*.72+.21*plane.x+3.2*noise(plane*.23);
        grain=.26*band(plane*.44)+.21*band(plane*3.6)+.18*band(plane*39.)+.06*line(bed*3.5);
        c+=vec3(.028,.019,.010)*smoothstep(.89,.98,line(bed));
        microH=.044*band(plane*1.35)+.024*band(plane*7.2)+.012*line(bed*3.5);
        bumpAmp=1.-smoothstep(14.,68.,d);
      }else if(k<2.5){
        vec2 v=vec2(tex.x+noise(p.xz*1.6+p.y*.16)*.095,tex.y);
        float ridge=line(v.x*46.+2.1*noise(v*vec2(8.,.34)));
        float fissure=smoothstep(.18,.52,band(v*vec2(18.,.85)));
        grain=.42*band(v*vec2(9.,.47))+.28*band(v*vec2(38.,2.3))+.22*(ridge-.52)-.18*fissure;
        float topMoss=smoothstep(.68,.95,n.y)*smoothstep(.38,.78,noise(p.xz*2.8+v.y*.4));
        c=mix(c,vec3(.31,.35,.23),topMoss*.28);
        c+=vec3(.045,.038,.028)*smoothstep(.76,.97,ridge)*(1.-fissure);
        microH=.034*(ridge-.5)-.026*fissure+.016*band(v*vec2(12.,.8));
        bumpAmp=1.-smoothstep(10.,46.,d);
      }else if(k<3.5){
        grain=.20*band(tex*vec2(4.2,57.))+.11*band(tex*vec2(3.,120.))+.085*band(plane*18.);
      }else if(k<4.5){grain=.105*band(plane*4.5)+.05*band(plane*29.);}
      else if(k<5.5){grain=.19*band(plane*3.)+.14*band(plane*20.);light=.83+.14*abs(sun)+.06*n.y;}
      else if(k<6.5||k>11.5){
        float ripple=dot(p.xz,vec2(32.,13.))+3.1*noise(p.xz*.74)+1.6*noise(p.xz*1.8);
        grain=.095*(line(ripple)-.5)+.09*band(plane*92.)+.07*band(plane*.48);
        light=.70+.33*max(0.,sun)+.1*max(0.,n.y);
      }else if(k<7.5){
        vec2 uv=p.xz;float a=dot(uv,vec2(1.9,3.1))+seconds*1.0+2.8*noise(uv*.22);
        float b=dot(uv,vec2(-4.1,1.6))+seconds*.79+3.2*noise(uv*.42+seconds*.06);
        float ripple=(line(a)-.5)*.60+(line(b)-.5)*.40;
        float grazing=pow(1.-abs(normalize(cameraPosition-p).y),3.);
        c=mix(c,vec3(.45,.59,.65),.45*grazing)+(.085*ripple+.042*band(uv*.21));light=1.;
      }else if(k<8.5){
        vec2 uv=tex;float curtain=noise(vec2(uv.x*.73+sin(uv.y*.14+seconds*.7)*.27,uv.y*.09+seconds*1.84));
        c=mix(c,vec3(.98,.99,1.),smoothstep(.2,.96,curtain));grain=.16*band(vec2(uv.x*3.,uv.y*.6+seconds*6.));light=1.;
      }else if(k<9.5){grain=.14*band(plane*.44)+.08*band(plane*33.);}
      else {grain=.15*band(plane*1.15)+.18*band(plane*85.)+.035*band(plane*13.);}
      if(bumpAmp>.002){
        vec3 dpdx=dFdx(p), dpdy=dFdy(p);
        vec3 r1=cross(dpdy,n), r2=cross(n,dpdx);
        float det=dot(dpdx,r1);
        if(abs(det)>1e-9){
          vec3 surfGrad=sign(det)*(dFdx(microH)*r1+dFdy(microH)*r2);
          n=normalize(abs(det)*n-bumpAmp*surfGrad);
          sun=dot(n,sunDir);
          light=(k>15.5?.78:.77)+(k>15.5?.26:.25)*max(0.,sun)+.09*max(0.,n.y);
          if(k>15.5){
            vec3 halfVec=normalize(normalize(cameraPosition-p)+sunDir);
            c+=vec3(.055,.052,.046)*pow(max(0.,dot(n,halfVec)),26.)*bumpAmp;
          }
        }
      }
      c*=light*(1.+grain+.08*broad);
      float haze=1.-exp(-max(0.,d-150.)*.000055);c=mix(c,vec3(.71,.78,.81),haze);
      gl_FragColor=vec4(c,mixOpacity);
    }`
};

export class Batch {
  constructor(){this.pos=[];this.opacity=[];this.tint=[];this.kind=[];this.uv=[];this.indices=[];}
  vertex(p,c,k,u=0,v=0,opacity=1){
    const i=this.kind.length;
    this.pos.push(...p); this.tint.push((c>>16&255)/255,(c>>8&255)/255,(c&255)/255);
    this.opacity.push(opacity);this.kind.push(k);this.uv.push(u,v);return i;
  }
  triangle(a,b,c){this.indices.push(a,b,c);}
  quad(a,b,c,d){this.indices.push(a,b,d,b,c,d);}
  face(a,b,c,d,color,kind,uvs){
    const uv=uvs||[[0,0],[1,0],[1,1],[0,1]];
    const ids=[a,b,c,d].map((p,i)=>this.vertex(p,color,kind,...uv[i]));this.quad(...ids);
  }
  geometry(T){
    const g=new T.BufferGeometry();
    for(const [name,data,items] of [['position',this.pos,3],['opacity',this.opacity,1],['tint',this.tint,3],['kind',this.kind,1],['uv',this.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,items));
    g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
}
export function makeContext(T, scene, {id,route,sample,manifest,terrainMaterials=[]}){
  if(!manifest?.originLonLat||route.length<2||typeof sample!=='function')throw Error('步道场景缺少米制地形基准');
  const root=new T.Group(),batches=new Map(),resources=[],draws=[],blockers=[];
  root.name='Built and natural landscape · '+id;
  const material=new T.ShaderMaterial({...geometryMaterial,side:T.DoubleSide,uniforms:{seconds:{value:0}},polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const overlay=material.clone();overlay.transparent=true;overlay.depthWrite=false;overlay.forceSinglePass=true;overlay.uniforms=material.uniforms;
  resources.push(material,overlay);
  const length=route.at(-1)[3],degrees=Math.PI/180,perDeg=(manifest.earthRadiusM||6371000)*degrees;
  const [lon,lat]=manifest.originLonLat;
  const cache=new Map();
  function frame(s){
    if(cache.has(s))return cache.get(s);
    const c=clamp(s,0,length),f=routeFrame(route,c);
    if(c<.7||c>length-.7){const a=routePoint(route,Math.max(0,c-4)),b=routePoint(route,Math.min(length,c+4)),span=Math.hypot(b[0]-a[0],b[2]-a[2]);if(span>.25){f.dx=(b[0]-a[0])/span;f.dz=(b[2]-a[2])/span;f.yaw=Math.atan2(f.dx,f.dz);}}
    if(c!==s){f.x+=f.dx*(s-c);f.z+=f.dz*(s-c);}
    if(cache.size<3000)cache.set(s,f);return f;
  }
  function survey(s,lateral=0,lift=0){const f=frame(s),p=framePoint(f,lateral);p[1]=sample(p[0],p[2])+lift;return p;}
  function batch(name,zoom=2600,fade=false){if(!batches.has(name))batches.set(name,{batch:new Batch(),zoom,fade});return batches.get(name).batch;}
  function attach(mesh,zoom){root.add(mesh);draws.push({mesh,zoom});resources.push(mesh.geometry);}
  let disposed=false;
  const ctx={T,id,route,sample,manifest,terrainMaterials,length,root,batch,attach,resources,frame,survey,blockers,material,
    geo(lng,latitude,height){const x=(lng-lon)*perDeg*Math.cos(lat*degrees),z=(lat-latitude)*perDeg;return [x,height??sample(x,z),z];},
    near(x,z){return nearestTrail(route,x,z);},
    block(x,z,r){if(r>.11)blockers.push({x,z,r});},
    finish(){for(const [name,item] of batches){if(!item.batch.indices.length)continue;const m=new T.Mesh(item.batch.geometry(T),item.fade?overlay:material);m.renderOrder=item.fade==='tread'?2:Number(item.fade)||0;m.name=name;attach(m,item.zoom);}batches.clear();scene.add(root);},
    update({zoom=4,elapsed=0}){if(disposed)return;for(const e of draws)e.mesh.visible=zoom<e.zoom;material.uniforms.seconds.value=elapsed%4096;},
    allows(x,z,padding=.28){return blockers.every(b=>(x-b.x)**2+(z-b.z)**2>=(b.r+padding)**2);},
    dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.clear();for(const obj of new Set(resources))obj.dispose();resources.length=0;draws.length=0;cache.clear();blockers.length=0;}
  };return ctx;
}
// A continuous swept cross section. Radius may be elliptical. A taper to zero uses
// a tiny end ring to keep the normal at a branch tip well-defined.
export function tube(b,a,z,r1,r2,col,k=surface.iron,sides=8){
  let dx=z[0]-a[0],dy=z[1]-a[1],dz=z[2]-a[2],len=Math.hypot(dx,dy,dz);if(len<1e-5)return;
  dx/=len;dy/=len;dz/=len;const horizontal=Math.hypot(dx,dz);
  const u=horizontal>.00001?[dz/horizontal,0,-dx/horizontal]:[1,0,0];
  const v=[dy*u[2]-dz*u[1],dz*u[0]-dx*u[2],dx*u[1]-dy*u[0]];
  let lower,upper;
  for(let j=0;j<=sides;j++){
    const t=TAU*j/sides, sn=Math.sin(t),cs=Math.cos(t),offset=u.map((n,i)=>n*cs+v[i]*sn);
    const bottom=b.vertex(a.map((n,i)=>n+offset[i]*r1),col,k,j/sides*TAU*r1,0);
    const top=b.vertex(z.map((n,i)=>n+offset[i]*Math.max(.001,r2)),col,k,j/sides*TAU*r2,len);
    if(j)b.quad(lower,bottom,top,upper);lower=bottom;upper=top;
  }
}
export function beam(b,a,z,width,depth,color,k=surface.iron){
  const dx=z[0]-a[0],dy=z[1]-a[1],dz=z[2]-a[2],len=Math.hypot(dx,dy,dz);if(len<1e-5)return;
  const plan=Math.hypot(dx,dz),u=plan>1e-7?[dz/plan,0,-dx/plan]:[1,0,0];
  const v=[(dy*u[2]-dz*u[1])/len,(dz*u[0]-dx*u[2])/len,(dx*u[1]-dy*u[0])/len];
  const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>p.map((n,d)=>n+u[d]*i*width*.5+v[d]*j*depth*.5));
  const low=ring(a),high=ring(z);
  for(let i=0;i<4;i++){const j=(i+1)%4,span=i%2?depth:width;b.face(low[i],low[j],high[j],high[i],color,k,[[0,0],[0,span],[len,span],[len,0]]);}
  b.face(low[3],low[2],low[1],low[0],color,k);b.face(...high,color,k);
}
export function box(b,p,width,height,depth,yaw,color,k=surface.wall){
  const dx=Math.sin(yaw)*depth/2,dz=Math.cos(yaw)*depth/2;
  beam(b,add(p,-dx,height/2,-dz),add(p,dx,height/2,dz),width,height,color,k);
}
// Weathered glaciated boulder volume with shared indexed ring vertices so
// computeVertexNormals() yields smooth rounded Sierra granite & alpine boulders.
export function boulder(b,p,rx,ry,rz,col,rand,k=surface.rock){
  const localRand=randomSequence(Math.max(1,Math.floor(rand()*2147483646)));
  const smooth=k===surface.granite||k===surface.rock;
  if(!smooth){
    const n=6+Math.floor(localRand()*4),yaw=localRand()*TAU,out=Array.from({length:n},(_,i)=>{
      const a=yaw+(i+(localRand()-.5)*.30)*TAU/n,s=.78+localRand()*.32;return [Math.cos(a)*rx*s,Math.sin(a)*rz*s];});
    const rings=[[-.32,.71],[.12,.98],[.64,.78],[.92,.39]].map(([h,scale],j)=>out.map(([x,z])=>add(p,x*scale+(j===3?rx*.12:0),ry*(h+(localRand()-.5)*.19),z*scale)));
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const m=(i+1)%n; b.face(rings[j-1][i],rings[j][i],rings[j][m],rings[j-1][m],colorScale(col,.94+localRand()*.10),k);
    }
    const high=add(p,rx*.13,ry*.96,0);
    for(let i=0;i<n;i++){const j=(i+1)%n;b.triangle(b.vertex(high,col,k),b.vertex(rings[3][j],col,k),b.vertex(rings[3][i],col,k));}
    return;
  }
  const n=12,yaw=localRand()*TAU,lobeA=localRand()*TAU,lobeB=localRand()*TAU;
  const out=Array.from({length:n},(_,i)=>{
    const a=yaw+(i+(localRand()-.5)*.16)*TAU/n;
    const swell=1+.13*Math.sin(a*2+lobeA)+.08*Math.cos(a*3+lobeB)+(localRand()-.5)*.09;
    return [Math.cos(a)*rx*swell,Math.sin(a)*rz*swell,a];
  });
  const profile=[[-.34,.74,-.06],[.02,.99,-.02],[.36,.94,.02],[.69,.73,.06],[.91,.36,.09]];
  const vid=profile.map(([h,scale,ao],j)=>out.map(([x,z,a],i)=>{
    const undul=(localRand()-.5)*.08+.04*Math.sin(a*2+j*.9);
    const pos=add(p,x*scale+(j>=3?rx*.06*(j-2):0),ry*(h+undul),z*scale);
    const tone=clamp(.88+ao+.08*(localRand()-.5)+.05*(h+.34),0.72,1.10);
    return b.vertex(pos,colorScale(col,tone),k,i/n*rx*3.2,(h+.35)*ry*2.1);
  }));
  for(let j=1;j<vid.length;j++)for(let i=0;i<n;i++){
    const m=(i+1)%n;
    b.quad(vid[j-1][i],vid[j][i],vid[j][m],vid[j-1][m]);
  }
  const crown=b.vertex(add(p,rx*.08,ry*.99,rz*.03),colorScale(col,1.03),k,.5,ry*2.5);
  const topRow=vid[vid.length-1];
  for(let i=0;i<n;i++){
    const m=(i+1)%n;
    b.triangle(crown,topRow[m],topRow[i]);
  }
}
export function pathTread(ctx,{width=2.4,color=0x817666,kind=surface.earth,start=-4,end=ctx.length+4,step=1.1,fray=.08,lift=.043,heightAt=ctx.sample}={}){
  const b=ctx.batch('Compacted trail, shoulders and weathering',2100,'tread'),columns=[-1,-.86,-.54,0,.54,.86,1];let prev;
  const count=Math.ceil((end-start)/step);
  for(let i=0;i<=count;i++){
    const s=start+(end-start)*i/count, f=ctx.frame(s), row=[];
    for(const t of columns){const half=typeof width==='number'?width/2:width(s)/2;
      const off=t*half+Math.abs(t)**2*fray*(Math.sin(s*1.18+t*3.1)*.64+Math.sin(s*.29-t*18.4)*.36);
      const p=framePoint(f,off);p[1]=heightAt(p[0],p[2])+lift;
      const tone=1-.12*Math.abs(t)**4+.025*Math.sin(s*.37+t*1.6);
      const shoulder=clamp((1-Math.abs(t))/.23,0,1);
      const ends=Math.min(start<0?clamp((s-start)/Math.max(1,Math.min(-start,14)),0,1):1,end>ctx.length?clamp((end-s)/Math.max(1,Math.min(end-ctx.length,12)),0,1):1);
      row.push(b.vertex(p,colorScale(color,tone),kind,off,s,(.05+.93*shoulder)*ends));}
    if(prev)for(let j=1;j<row.length;j++)b.quad(prev[j-1],row[j-1],row[j],prev[j]);prev=row;
  }
}
export function terrainStrip(ctx,{name,start,end,step,offsets,point,color,kind,zoom=2600,fade}){
  const b=ctx.batch(name,zoom,!!fade);let prev;
  const count=Math.max(1,Math.ceil((end-start)/step));
  for(let i=0;i<=count;i++){
    const s=start+(end-start)*i/count,row=offsets.map((t,j)=>b.vertex(point(s,t,j),typeof color==='function'?color(s,t,j):color,kind,t,s,fade?fade(s,t):1));
    if(prev)for(let j=1;j<row.length;j++)b.quad(prev[j-1],row[j-1],row[j],prev[j]);prev=row;
  }
}
