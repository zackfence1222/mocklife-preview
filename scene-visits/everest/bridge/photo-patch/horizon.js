import * as T from "three";
import { sampleMountain } from "../../summit/photo-sample.js";

export const horizonColor = `
  uniform sampler2D valleyRange;
  vec3 horizonColor(vec3 d) {
    float elevation = asin(clamp(d.y,-1.,1.));
    float direction = atan(d.x, -d.z);
    vec3 sky = mix(vec3(.63,.75,.82),vec3(.16,.34,.56),smoothstep(-.02,.58,d.y));
    vec3 haze = vec3(.40,.52,.60);
    vec3 fallback = mix(sky,haze,1.-smoothstep(-.028,.014,d.y));
    float projectedElevation = elevation * .70 + radians(3.);
    float pitch = clamp(projectedElevation, radians(-24.), radians(8.));
    vec3 panorama = vec3(sin(direction)*cos(pitch),sin(pitch),-cos(direction)*cos(pitch));
    vec4 photo = mountainPhoto(panorama);
    float aerial = .16 + .14*smoothstep(radians(-11.),radians(10.),elevation);
    float skyline = 1.-smoothstep(radians(-.8), radians(.9),projectedElevation);
    vec3 range = mix(photo.rgb,haze,aerial);
    vec3 background=mix(fallback,range,photo.a*skyline);
    float hAngle=atan(d.x,-d.z);
    float u=.50+(hAngle-radians(-99.))/radians(92.);
    float v=.87+(elevation-radians(-2.8))/radians(36.);
    vec2 uv=vec2(u,v);
    vec4 bank=texture2D(valleyRange,clamp(uv,vec2(0.),vec2(1.)));
    float coverage=smoothstep(0.,.13,u)*(1.-smoothstep(.80,1.,u))*smoothstep(.0,.09,v)*(1.-smoothstep(.986,1.,v));
    return mix(background,mix(bank.rgb,haze,.20),coverage*bank.a);
  }
`;

export async function createHorizon() {
  const folder = new URL("../../summit/", import.meta.url);
  const loader = new T.TextureLoader();
  const [picture, detailed, repaired] = await Promise.all(
    ["ring-detail.webp", "summit-hd.webp", "north-matched-v2.webp"].map(
      (file) => loader.loadAsync(new URL(file, folder).href),
    ),
  );
  for (const map of [picture, detailed, repaired]) {
    map.colorSpace = T.SRGBColorSpace;
  }
  picture.wrapS = T.RepeatWrapping;
  const valley=await loader.loadAsync(new URL("./khumbu-range.webp",import.meta.url).href);
  valley.colorSpace=T.SRGBColorSpace;
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      valleyRange: {value:valley},
      picture: { value: picture },
      detailed: { value: detailed },
      repaired: { value: repaired },
      repairReady: { value: 1 },
      hdReady: { value: 1 },
      grade: { value: new T.Color(0.97, 1, 1.02) },
      azimuth: { value: Math.PI },
      span: { value: Math.PI * 2 },
      top: { value: T.MathUtils.degToRad(5) },
      bottom: { value: T.MathUtils.degToRad(-40) },
    },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        vec4 projected = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position = projected.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 ray;
      ${sampleMountain}
      ${horizonColor}
      void main() {
        gl_FragColor = vec4(horizonColor(normalize(ray)),1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const backdrop = new T.Mesh(new T.SphereGeometry(2500, 48, 24), material);
  backdrop.renderOrder = -100;
  backdrop.frustumCulled = false;
  return backdrop;
}
