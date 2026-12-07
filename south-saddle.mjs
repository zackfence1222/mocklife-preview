// All coordinates use the shared Khumbu frame: metres east, elevation, metres south.
// The terrain and the transparent walk observation share one camera record per route session.
const sessions=new WeakMap();
export function saddleMaterialRecord(signal){
  let record=sessions.get(signal);
  if(!record){record={atlas:{value:null},ready:{value:0}};sessions.set(signal,record);}
  return record;
}
export function publishSaddleRecord(signal,texture,weight=texture?1:0){
  const record=saddleMaterialRecord(signal);
  record.atlas.value=texture;record.ready.value=texture?weight:0;
}
const saddleField=`
float saddleHash(vec2 cell,float seed){return fract(sin(dot(cell+seed,vec2(45.73,173.61)))*15291.943);}
vec4 saddleCell(sampler2D archive,vec3 world,vec2 cell,vec3 dx,vec3 dy){
  vec2 origin=cell*24.;
  vec2 tile=(origin-vec2(3370.,2440.))/vec2(1215.2,879.2);
  vec2 atlasUV=(vec2(40.,1036.)+clamp(tile,0.,1.)*vec2(434.,314.))/vec2(1671.,1556.);
  vec4 recorded=textureLod(archive,atlasUV,2.);
  vec2 gradient=tan(clamp((recorded.rg*255.-128.)/87.,-1.39,1.39));
  vec3 n=normalize(vec3(-gradient.x,1.,-gradient.y));
  float s=length(n.xz),g=s/max(.1,n.y),id=saddleHash(cell,1.91);
  vec2 facing=s>.06?-n.xz/s:vec2(.857,.515);
  vec3 across=vec3(-facing.y,0.,facing.x),up=normalize(vec3(facing.x*n.y,s,facing.y*n.y));
  float a=(saddleHash(cell,4.1)-.5)*1.2;
  vec3 u=cos(a)*across-sin(a)*up,v=sin(a)*across+cos(a)*up;
  float snow=smoothstep(.41,.78,(recorded.a*255.-6.)/244.);
  bool snowFace=id<snow,rock=!snowFace&&id<smoothstep(.30,1.08,g)*.85;
  // The choice and tangent plane are constant for a geographic cell; only the bilinear field weights vary.
  vec2 d=snowFace?vec2(9.+5.*id,6.+3.*id):(rock?vec2(9.+8.*id,7.+4.*id):vec2(2.4+2.9*id,2.+2.2*id));
  vec3 q=world-vec3(origin.x,7930.,origin.y);
  vec2 sampleUV=fract(vec2(dot(q,u),dot(q,v))/d+vec2(saddleHash(cell,2.7),saddleHash(cell,7.2)));
  vec2 start=vec2(40.5+(snowFace?314.:(rock?157.:0.)),1364.5);
  vec2 finalUV=(start+sampleUV*vec2(137.,95.))/vec2(1671.,1556.);
  vec2 mx=vec2(dot(dx,u),dot(dx,v))/d*vec2(137./1671.,95./1556.);
  vec2 my=vec2(dot(dy,u),dot(dy,v))/d*vec2(137./1671.,95./1556.);
  vec3 detail=textureGrad(archive,finalUV,mx,my).rgb;
  vec2 tilt=(detail.rg*255.-128.)/92.;
  return vec4(u.xz*tilt.x+v.xz*tilt.y,(detail.b*255.-128.)/75.,snowFace?1.:0.);
}
vec4 saddleGrain(sampler2D archive,vec3 world,vec3 dx,vec3 dy){
  vec2 q=world.xz/24.,cell=floor(q),f=fract(q),b,c;vec3 w;
  if(f.x+f.y<=1.){b=cell+vec2(1.,0.);c=cell+vec2(0.,1.);w=vec3(1.-f.x-f.y,f.x,f.y);}
  else{cell+=1.;b=cell-vec2(1.,0.);c=cell-vec2(0.,1.);w=vec3(f.x+f.y-1.,1.-f.x,1.-f.y);}
  w=w*w*(3.-2.*w);w/=dot(w,vec3(1.));
  vec4 s=saddleCell(archive,world,cell,dx,dy)*w.x;
  s+=saddleCell(archive,world,b,dx,dy)*w.y;s+=saddleCell(archive,world,c,dx,dy)*w.z;
  s.xyz/=max(.68,length(w));return s;
}
float existingSaddleCamera(sampler2D archive,vec3 world,vec3 n){
  vec3 ray=world-vec3(3940.,7893.7251,2952.);
  float depth=dot(ray,vec3(-.17803211,.15586304,-.97160243));
  if(depth<60.||depth>4300.||world.y<7915.)return 0.;
  vec2 coord=vec2(320.,240.)+512.5773557*vec2(dot(ray,vec3(.98332531,-.00904038,-.18163040)),-dot(ray,vec3(.03709313,.98773730,.15165460)))/depth;
  vec2 roi=(coord-vec2(4.,8.))/vec2(633.,271.);
  float edge=min(min(roi.x,1.-roi.x),min(roi.y,1.-roi.y));if(edge<=.002)return 0.;
  vec2 uv=vec2(1128.+roi.y*508.,20.+(1.-roi.x)*1184.)/vec2(1671.,1556.);
  vec4 source=texture2D(archive,uv);float first=(source.r*65280.+source.g*255.)*.25;
  float tol=max(5.,depth*.006),facing=dot(n,-normalize(ray));
  return source.a*smoothstep(0.,.022,edge)*smoothstep(.08,.33,facing)*smoothstep(7917.,7950.,world.y)
    *(1.-smoothstep(tol,tol+max(14.,depth*.013),abs(first-depth)));
}

// Isolated shallow wind-packed lenses on snow. Static geographic orientation follows the prevailing
// westerly exposure. Measurements determine slope and snow occupancy; each centimetric ripple is inferred.
vec3 saddleSnowRidge(vec2 point,float snow,float footprint,float distanceM){
  if(snow<.45||footprint>4.||distanceM>560.)return vec3(0.);
  vec2 along=normalize(vec2(.96,.28)),across=vec2(-along.y,along.x);
  vec2 uv=vec2(dot(point,along)/18.,dot(point,across)/6.6);
  vec2 cell=floor(uv),f=fract(uv),s=vec2(saddleHash(cell,9.4),saddleHash(cell,1.72));
  vec2 p=(f-vec2(.36+.21*s.x,.34+.28*s.y))/vec2(.24+.09*s.y,.16+.09*s.x);
  float mask=max(0.,1.-p.x*p.x),crest=p.y-.19*(1.-p.x*p.x);
  float w=exp(-crest*crest*4.)*mask*mask;
  float maskSnow=smoothstep(.48,.90,snow)*(1.-smoothstep(.65,3.2,footprint))*(1.-smoothstep(230.,560.,distanceM));
  float height=.035+.16*s.y;vec2 dp=maskSnow*height*w*vec2(-4.*p.x/(max(.12,mask)*5.5),-8.*crest/1.46);
  return vec3(dp.x*along+dp.y*across,w*maskSnow);
}

void shadeSaddle(sampler2D archive,vec3 world,vec3 geoN,float archiveConfidence,float fadeWeight,inout vec3 colour,inout vec3 viewNormal){
  vec2 uv=(world.xz-vec2(3370.,2440.))/vec2(1215.2,879.2);
  float edge=min(min(uv.x,1.-uv.x)*1215.2,min(uv.y,1.-uv.y)*879.2);
  if(edge<=0.||world.y<7590.||world.y>8420.)return;
  float dist=distance(world,cameraPosition);
  float area=fadeWeight*smoothstep(5.,110.,edge)*(1.-smoothstep(1100.,1850.,dist))*smoothstep(7590.,7760.,world.y)
    *(1.-smoothstep(8250.,8420.,world.y))*smoothstep(4.,19.,dist);
  if(area<.004)return;
  vec4 rec=texture2D(archive,(vec2(40.,1036.)+uv*vec2(434.,314.))/vec2(1671.,1556.));
  vec2 grad=tan(clamp((rec.rg*255.-128.)/87.,-1.39,1.39));
  float snow=clamp((rec.a*255.-6.)/244.,0.,1.),signal=clamp((rec.b*255.-128.)/106.,-1.1,1.06);
  float informed=max(archiveConfidence,existingSaddleCamera(archive,world,normalize(geoN)));
  area*=1.-smoothstep(.06,.68,informed);
  if(area<.003)return;
  vec3 dx=dFdx(world),dy=dFdy(world);float footprint=max(length(dx),length(dy));
  float fine=(1.-smoothstep(3.,10.,footprint))*(1.-smoothstep(330.,750.,dist));
  vec4 grain=fine>.012?saddleGrain(archive,world,dx,dy):vec4(0.);
  // Grain is illustrative; rock/snow occupancy, regional form and solar incidence come from the registered surface.
  vec3 stone=mix(vec3(.128,.115,.109),vec3(.162,.165,.168),smoothstep(.26,.85,length(grad)));
  vec3 firn=vec3(.572,.632,.694);
  float broken=snow*(1.-snow)*clamp(grain.z,-.9,.9)*fine*.15;
  snow=smoothstep(.11,.89,snow+broken);
  vec3 windSkin=saddleSnowRidge(world.xz,snow,footprint,dist);
  firn*=1.+.06*windSkin.z;
  vec3 base=mix(stone,firn,snow)*exp2(signal*1.23+mix(.80,.28,snow)*grain.z*fine);
  colour=mix(colour,base,area*.93);
  grad+=windSkin.xy+grain.xy*fine*mix(.13,.07,snow);
  vec3 native=normalize(vec3(-grad.x,1.,-grad.y));
  viewNormal=normalize(mix(viewNormal,normalize(mat3(viewMatrix)*native),area*.94));
}`;
export function shadeSaddleMaterial(shader,{world,normal,atlas,ready,prior}){
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+saddleField);
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`if(${ready}>.001){
    shadeSaddle(${atlas},${world},${normal},${prior},clamp(${ready},0.,1.),diffuseColor.rgb,normal);}
    #include <lights_physical_fragment>`);
}
