/* Small local transport from snow-bearing, exposed east faces in the historical VENµS image.
 * No precipitation rate, deposition, or cloud is inferred from the image. These are conditional simulated streamers.
 */
const origins=[[3464,1392],[3472,1400],[3472,1352],[3484,1340],[3480,1392]];
const smooth=(a,b,x)=>{const v=Math.max(0,Math.min(1,(x-a)/(b-a)));return v*v*(3-2*v);};
const vertex=`
attribute vec3 phase;
uniform float seconds, windStrength, driftSpeed, imageScale, rangeFade;
uniform vec2 downwind;
varying float density;
varying float fuzz;
void main(){
 float age=fract(seconds*driftSpeed/(66.+windStrength*103.)+phase.x);
 vec2 across=vec2(-downwind.y,downwind.x);
 float j=sin(6.283185*phase.y+age*4.9+seconds*.14)+.39*sin(phase.z*41.+age*10.+seconds*.23);
 float spreading=age*(3.7+windStrength*5.5);
 vec2 displacement=downwind*(age*(66.+windStrength*103.)*(.87+.19*phase.z))+across*(spreading*j);
 vec3 dust=position+vec3(displacement.x,1.1+sin(age*2.09)*(3.8+windStrength*8.4)+spreading*(phase.y-.2)*1.85,displacement.y);
 vec4 eye=modelViewMatrix*vec4(dust,1.);
 gl_Position=projectionMatrix*eye;
 float metres=(3.6+windStrength*2.2)+age*(7.2+windStrength*8.)+phase.z*2.;
 float diameter=metres*imageScale/max(1.,-eye.z);
 gl_PointSize=clamp(diameter,1.,58.);
 density=windStrength*rangeFade*smoothstep(.0,.13,age)*(1.-smoothstep(.42,1.,age))*(.045+.044*phase.y)*smoothstep(.78,2.05,diameter);
 fuzz=phase.z;
}
`;
const fragment=`
uniform vec3 dustTint;
varying float density;
varying float fuzz;
void main(){
 vec2 uv=gl_PointCoord*.2e1-1.;
 uv.x*=.93+.13*fuzz;
 float rr=dot(uv,uv);if(rr>1.)discard;
 float w=exp(-3.65*rr)*(1.-smoothstep(.44,1.,rr));
 float alpha=w*density;
 if(alpha<.0015)discard;
 gl_FragColor=vec4(dustTint,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
function random(n){const v=Math.sin(n*78.233+91.574)*43758.5453;return v-Math.floor(v);}
export function createSummitSpindrift({T,scene,drawn}){
 const pos=[],seed=[],sourceIds=[],baseline=origins.map(([x,z])=>drawn(x,z));
 for(let i=0;i<135;i++){
   const src=origins[i%origins.length],x=src[0]+(random(i*3+1)-.5)*4.0,z=src[1]+(random(i*3+2)-.5)*4.0;
   const y=drawn(x,z);
   if(!Number.isFinite(y))continue;
   sourceIds.push(i%origins.length);pos.push(x,y+.45,z);seed.push(random(i*3+3),random(i*3+4),random(i*5+5));
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('phase',new T.Float32BufferAttribute(seed,3));
 geometry.computeBoundingSphere();if(geometry.boundingSphere)geometry.boundingSphere.radius+=220;
 const uniforms={seconds:{value:0},windStrength:{value:0},driftSpeed:{value:0},imageScale:{value:800},rangeFade:{value:1},downwind:{value:new T.Vector2(1,0)},dustTint:{value:new T.Color()}};
 const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,transparent:true,depthWrite:false,depthTest:true,toneMapped:true});
 const cloud=new T.Points(geometry,mat);cloud.name='峰肩掠过的细雪';cloud.visible=false;cloud.renderOrder=2;scene.add(cloud);
 const cold=new T.Color(.68,.735,.79),sunlit=new T.Color(.92,.93,.92),amber=new T.Color(.98,.81,.67);
 const reduced=typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const info={visible:false,strength:0,windMps:null,temperatureC:null,seconds:null,reason:'weather unavailable',sourceCount:origins.length};
 let lastSurfaceTime=NaN,elapsed=NaN,lastWind=0,lastWeatherAt=-1e6,cached;
 function turnOff(reason){cloud.visible=false;info.visible=false;info.strength=0;info.reason=reason;return info;}
 function update({camera,zoom,height,pixelRatio=1,solar,seconds,getWeather,windToDeg=90}){
   if(reduced)return turnOff('reduce motion');
   if(!Number.isFinite(seconds)||typeof getWeather!=='function')return turnOff('weather unavailable');
   if(seconds<lastWeatherAt||seconds-lastWeatherAt>.26||!cached){cached=getWeather();lastWeatherAt=seconds;}
   if(!cached||!Number.isFinite(cached.wind)||!Number.isFinite(cached.temperature))return turnOff('weather unavailable');
   const aim=origins[0],dist=Math.hypot(camera.position.x-aim[0],camera.position.y-8805,camera.position.z-aim[1]);
   info.windMps=cached.wind;info.temperatureC=cached.temperature;info.seconds=seconds;
   if(!Number.isFinite(elapsed)||Math.abs(seconds-elapsed)>3)lastWind=cached.wind;
   else lastWind+=(cached.wind-lastWind)*(1-Math.exp(-Math.max(0,seconds-elapsed)/1.35));
   elapsed=seconds;
   if(dist>32000||dist<24||zoom>85000)return turnOff('below practical viewing scale');
   const sun=solar?.solarAltitudeDeg;
   if(!Number.isFinite(sun)||sun< -3.5)return turnOff('dark');
   // These are simulation thresholds for a little loose surface snow, not a reconstruction of a high-altitude banner cloud.
   const strength=smooth(10.0,16.5,lastWind)*(1-smooth(-5.,-.6,cached.temperature))*smooth(-3.5,3.5,sun);
   if(strength<.025)return turnOff('calm or warm');
   const dir=windToDeg*Math.PI/180;
   if(Math.sin(dir)<.40)return turnOff('sampled shoulders are sheltered for this direction');
   // The same geographic shoulders can acquire finer visible terrain as the player approaches.
   // Five samples every two game seconds are sufficient; there is no per-frame readback.
   if(!Number.isFinite(lastSurfaceTime)||Math.abs(seconds-lastSurfaceTime)>2){
     lastSurfaceTime=seconds;
     const delta=origins.map(([x,z],i)=>drawn(x,z)-baseline[i]);
     const positions=geometry.attributes.position;let changed=false;
     for(let i=0;i<sourceIds.length;i++){const dy=delta[sourceIds[i]],j=i*3+1;
       if(Number.isFinite(dy)&&Math.abs(positions.array[j]-pos[j]-dy)>.3){positions.array[j]=pos[j]+dy;changed=true;}}
     if(changed)positions.needsUpdate=true;
   }
   uniforms.downwind.value.set(Math.sin(dir),-Math.cos(dir));
   uniforms.dustTint.value.copy(cold).lerp(sun<15?amber:sunlit,smooth(-1,9,sun)*.66);
   uniforms.seconds.value=seconds;uniforms.windStrength.value=strength;uniforms.driftSpeed.value=.60*lastWind;
   uniforms.rangeFade.value=smooth(24,100,dist)*(1-smooth(17000,32000,dist));
   uniforms.imageScale.value=pixelRatio*height/(2*Math.tan(camera.fov*Math.PI/360));
   info.visible=cloud.visible=true;info.strength=strength;info.reason='local blowing snow';return info;
 }
 return {update,stats(){return {...info};},dispose(){scene.remove(cloud);geometry.dispose();mat.dispose();}};
}
