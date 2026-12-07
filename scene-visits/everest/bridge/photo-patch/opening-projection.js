import * as T from "three";
import { openingEye, openingFocus, openingFov } from "./opening-layout.mjs";

export const registerOpeningTexture = `
uniform sampler2D openingPlate, openingCoverage;
uniform mat4 openingTransform;
uniform vec3 openingSourceCamera;

vec3 registeredIce(vec3 base, vec3 point, vec3 normal, float strength) {
  vec4 clip = openingTransform * vec4(point, 1.);
  vec2 plateUV = .5 + .5 * clip.xy / max(clip.w,.01);
  float board = min(min(plateUV.x,1.-plateUV.x),min(plateUV.y,1.-plateUV.y));
  float within = smoothstep(.006,.15,board) * smoothstep(.15,1.,clip.w);
  float edge = texture2D(openingCoverage,plateUV).r;
  vec3 perspective = normalize(openingSourceCamera - point);
  float trustworthy = smoothstep(.10,.48,abs(dot(perspective,normal)));
  float range = 1. - smoothstep(12.,30.,clip.w);
  float weight = strength * within * edge * trustworthy * range;
  vec3 textureColor = texture2D(openingPlate,plateUV).rgb;
  return mix(base,textureColor,weight);
}

// The opening camera sees beyond the source frame. Continue the far valley
// and right-hand ice face over those rays using the same world projection.
vec3 registeredMargins(vec3 base, vec3 point) {
  vec4 clip = openingTransform * vec4(point, 1.);
  vec2 uv = .5 + .5 * clip.xy / max(clip.w,.01);
  float upperValley = smoothstep(.77,.95,uv.y) * (1.-smoothstep(1.075,1.16,uv.y))
                    * smoothstep(-.10,-.025,uv.x) * (1.-smoothstep(.41,.56,uv.x))
                    * smoothstep(7.,10.,clip.w);
  float rightFlank = smoothstep(.80,.94,uv.x) * (1.-smoothstep(1.055,1.13,uv.x))
                   * smoothstep(.31,.54,uv.y) * (1.-smoothstep(.83,1.025,uv.y))
                   * smoothstep(1.9,2.8,clip.w) * (1.-smoothstep(12.,24.,clip.w));
  vec2 inner = uv;
  inner.x += .077 * (1.-smoothstep(-.077,.21,uv.x));
  inner.x -= .077 * smoothstep(.79,1.077,uv.x);
  inner.y -= .093 * smoothstep(.76,1.093,uv.y);
  float withinImage=smoothstep(.0,.035,min(min(inner.x,1.-inner.x),min(inner.y,1.-inner.y)));
  vec3 registered = texture2D(openingPlate,clamp(inner,.001,.999)).rgb;
  return mix(base,registered,rightFlank*.88*withinImage);
}
`;

export function makeOpeningProjection(color, mask, center, rotation) {
  const photoCamera = new T.PerspectiveCamera(openingFov,1672/941,.04,3000);
  photoCamera.position.set(...openingEye).applyQuaternion(rotation).add(center);
  photoCamera.lookAt(new T.Vector3(...openingFocus).applyQuaternion(rotation).add(center));
  photoCamera.updateMatrixWorld(true);
  return {
    openingPlate: { value: color },
    openingCoverage: { value: mask },
    openingSourceCamera: { value: photoCamera.position },
    openingTransform: { value: photoCamera.projectionMatrix.clone().multiply(photoCamera.matrixWorldInverse) },
  };
}

const folder = new URL("./opening/", import.meta.url);

export async function loadOpeningProjection(renderer, center, rotation) {
  const loader = new T.TextureLoader();
  const [color, mask] = await Promise.all([
    loader.loadAsync(new URL("albedo.webp",folder).href),
    loader.loadAsync(new URL("edge.webp",folder).href),
  ]);
  color.colorSpace = T.SRGBColorSpace;
  color.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return makeOpeningProjection(color,mask,center,rotation);
}
