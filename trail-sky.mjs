import {fieldSenses} from './field-sensory-profiles.mjs';
// A direction-only sky keeps one horizon from standing height to orbit. Ground haze is owned by the terrain.
export function trailSun(T,id){
  return new T.Vector3(...(['anacapa','crissy','milford'].includes(id)?[-.60,.55,-.58]:['highline','birhakeim'].includes(id)?[-.64,.63,.43]:id==='dune45'?[.76,.42,.32]:[-.57,.64,.51])).normalize();
}
export function makeTrailSky(T,scene,id) {
  const {light:family,ground,zenith,cloud}=fieldSenses(id),city=family==='city';
  const sun=trailSun(T,id);
  const uniforms={sunDir:{value:sun},air:{value:1},tide:{value:cloud},zenith:{value:new T.Color(zenith)}};
  const sky=new T.Mesh(new T.SphereGeometry(1,24,14),new T.ShaderMaterial({uniforms,side:T.BackSide,depthTest:false,depthWrite:false,
    vertexShader:`varying vec3 ray;void main(){ray=position;vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);gl_Position=clip.xyww;}`,
    fragmentShader:`varying vec3 ray;uniform vec3 sunDir,zenith;uniform float air,tide;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.13,311.71)))*43758.5453);}
    float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(ray);float y=max(0.,d.y),s=max(0.,dot(d,sunDir));vec3 horizon=vec3(.75,.80,.81);
    vec3 day=mix(horizon,zenith,pow(min(y*1.3,1.),.48));day+=vec3(.24,.16,.075)*pow(s,12.);
    vec2 p=d.xz/max(y+.07,.085)*vec2(2.3,3.1);float layer=noise2(p)*.57+noise2(p*2.06+.7)*.29+noise2(p*4.13+1.7)*.14;
    float cloud=smoothstep(.57,.80,layer)*smoothstep(.015,.17,y)*(1.-smoothstep(.67,1.,y))*tide;
    day=mix(day,vec3(.94,.94,.90),cloud);day+=vec3(1.,.83,.54)*smoothstep(.99970,.99996,s);
    gl_FragColor=vec4(mix(vec3(.0012,.0024,.0045),day,air),1.);
    #include <colorspace_fragment>
    }`}));
  sky.frustumCulled=false;sky.renderOrder=-1000;scene.add(sky);
  const hemi=new T.HemisphereLight(0xe3eef2,ground,1.75),light=new T.DirectionalLight(city?0xffe7c6:0xffefca,2.05);
  scene.add(hemi,light,light.target);
  return {update(zoom,foot){uniforms.air.value=1-T.MathUtils.smoothstep(zoom,15000,440000);light.position.set(foot[0]+sun.x*90,foot[1]+sun.y*90,foot[2]+sun.z*90);light.target.position.fromArray(foot);},
    dispose(){scene.remove(sky,hemi,light,light.target);sky.geometry.dispose();sky.material.dispose();light.dispose();}};
}
