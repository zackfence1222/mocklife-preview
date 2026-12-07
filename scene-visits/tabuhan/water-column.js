// Display RGB in and out. Attenuation and in-scattering are added in linear
// light. Coefficients describe a clear tropical water preset, in inverse metres.
export const OCEAN_COLUMN_GLSL = `
uniform bool reefAbsorptionEnabled;
uniform bool reefFogEnabled;
uniform float reefCaptureRangeM;
vec3 openWater(vec3 viewRay){
  float upper=smoothstep(-.76,.82,viewRay.z);
  vec3 water=mix(vec3(.058,.305,.425),vec3(.195,.645,.755),upper);
  float sunward=pow(max(0.,dot(viewRay,normalize(vec3(-.18,-.12,1.)))),7.5);
  return water+sunward*vec3(.07,.078,.072);
}
vec3 throughWater(vec3 displayRgb,float dist,vec3 viewRay){
  float dAbsorb=reefAbsorptionEnabled?max(0.,dist-reefCaptureRangeM):0.;
  float dFog=reefFogEnabled?max(0.,dist-max(reefCaptureRangeM,1.35)):0.;
  vec3 T_absorb=exp(-dAbsorb*vec3(.088,.033,.021));
  vec3 T_fog=reefFogEnabled?exp(-dFog*vec3(.055,.028,.022)):vec3(1.);
  vec3 sceneLinear=pow(clamp(displayRgb,0.,1.),vec3(2.2));
  vec3 scattered=pow(openWater(viewRay),vec3(2.2));
  vec3 absorbed=sceneLinear*T_absorb;
  vec3 outLinear=mix(scattered,absorbed,T_fog);
  return pow(max(vec3(0.),outLinear),vec3(1./2.2));
}`;

export function makeWaterBackground(T){
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthTest:false,depthWrite:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;}`,
    fragmentShader:`varying vec3 ray;
      ${OCEAN_COLUMN_GLSL}
      void main(){gl_FragColor=vec4(openWater(normalize(ray)),1.);}`
  });
  const mesh=new T.Mesh(new T.SphereGeometry(1,32,16),material);
  mesh.frustumCulled=false;mesh.renderOrder=-1000;
  return mesh;
}
