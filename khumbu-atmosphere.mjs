// The sky, the colour of distant air and the terrain all share the expedition's sun.
import {solarGeometry} from './alpine-solar-field.mjs?build=everest-interaction-20261109-f4';

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function createKhumbuAtmosphere(T) {
  const uniforms={
    sunDir:{value:new T.Vector3()}, zenith:{value:new T.Color()},
    horizon:{value:new T.Color()}, sunlight:{value:new T.Color()},
    direct:{value:1}, daylightLevel:{value:1}, travelTime:{value:0}, airDensity:{value:.0005},
  };
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,depthTest:false,uniforms,
    vertexShader:`
      varying vec3 sight;
      void main() {
        sight=position;
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      varying vec3 sight;
      uniform vec3 sunDir, zenith, horizon, sunlight;
      uniform float direct, daylightLevel, travelTime;
      float hash(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise2(vec2 x) {
        vec2 i=floor(x), w=fract(x); w=w*w*(3.-2.*w);
        return mix(mix(hash(i),hash(i+vec2(1,0)),w.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),w.x),w.y);
      }
      void main() {
        vec3 d=normalize(sight);
        float h=max(0.,d.y), sun=max(0.,dot(d,sunDir));
        float vertical=1.-exp(-3.9*pow(h,.83));
        vec3 sky=mix(horizon,zenith,vertical);
        sky+=sunlight*(.22*pow(sun,8.)+.36*pow(sun,95.))*direct;
        // Sparse high ice-cloud streaks stay in geographic directions as the camera turns.
        vec2 cloudUV=d.xz/(.18+h)*2.25;
        cloudUV=mat2(.8,-.6,.6,.8)*cloudUV;
        cloudUV.y*=2.8;
        cloudUV.x+=travelTime*.0009;
        float sheets=noise2(cloudUV)*.56+noise2(cloudUV*2.1+6.)*.29+noise2(cloudUV*5.4)*.15;
        float veil=smoothstep(.56,.83,sheets)*smoothstep(.018,.15,h)*(1.-smoothstep(.65,.95,h));
        vec3 cloud=mix(horizon*.82+zenith*.12,sunlight*(1.05+.75*pow(sun,3.)),direct*.76);
        sky=mix(sky,cloud,veil*(.58+.17*daylightLevel));
        sky+=sunlight*(1.-smoothstep(.000011,.000034,1.-sun))*direct*3.3;
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome=new T.Mesh(new T.SphereGeometry(100,32,16),mat);
  dome.frustumCulled=false;
  dome.renderOrder=-100;
  const blue=new T.Color('#6487b6'), deep=new T.Color('#285686'), warm=new T.Color('#e7c3a5');
  const dayAir=new T.Color('#c1d8ec'), dawnAir=new T.Color('#c8bac3');
  const duskTint=new T.Color('#ffb278'), sunHigh=new T.Color('#fff1dc');
  const nightAir=new T.Color('#26394d'), nightSky=new T.Color('#111c35');
  function update(view,light,wind) {
    const {sunAzimuth:az,sunAltitude:el}=solarGeometry(view);
    uniforms.sunDir.value.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
    const day=clamp(light.daylight,0,1), lowSun=clamp((.43-el)/.37,0,1);
    const night=light.night, twilight=light.twilight;
    uniforms.zenith.value.copy(night?nightSky:blue).lerp(deep,night?0:.38+day*.30);
    uniforms.horizon.value.copy(night?nightAir:dayAir);
    if(!night)uniforms.horizon.value.lerp(dawnAir,lowSun*.9).lerp(warm,lowSun*.15);
    uniforms.sunlight.value.copy(sunHigh).lerp(duskTint,lowSun*.9);
    uniforms.direct.value=night?0:twilight?.56+day*.32:.8+day*.2;
    uniforms.daylightLevel.value=night?.08:twilight?.64+day*.3:.88+day*.12;
    uniforms.travelTime.value=Number(view.activeSeconds)||0;
    // Existing forecast supplies wind, not measured cloud cover. Wind softens distant contrast modestly.
    uniforms.airDensity.value=.00062+clamp(wind/48,0,1)*.00045;
  }
  return {dome,uniforms,update};
}
