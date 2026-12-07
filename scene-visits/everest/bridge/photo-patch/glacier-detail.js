import * as T from "three";
import { registerOpeningTexture } from "./opening-projection.js?v=bridge-valley";

const floatMaps = `
  varying vec3 glacierPosition;
  varying vec3 glacierNormal;
  uniform sampler2D snowDetail;
  uniform sampler2D iceDetail;
  uniform sampler2D iceStrata;
  float value(vec3 rgb) { return dot(rgb, vec3(.2126, .7152, .0722)); }
  vec2 warp(vec2 uv) {
    return uv + vec2(sin(uv.y * .58 + sin(uv.x * .19)), sin(uv.x * .49)) * .21;
  }
  float grain(sampler2D tex, vec2 uv, float spread) {
    vec2 st = warp(uv);
    vec2 rotated = mat2(.78, -.62, .62, .78) * st;
    return mix(value(texture2D(tex, st).rgb), value(texture2D(tex, rotated * .64 + vec2(.37, .84)).rgb), spread);
  }
  vec3 rockColor(sampler2D tex, vec3 p, vec3 w) {
    return texture2D(tex, warp(p.zy)).rgb * w.x
         + texture2D(tex, warp(p.xz)).rgb * w.y
         + texture2D(tex, warp(p.xy)).rgb * w.z;
  }
  float sourceStress(vec2 uv, vec3 position) {
    vec2 u = dFdx(uv), v = dFdy(uv);
    vec3 a = dFdx(position), b = dFdy(position);
    float spatialArea = length(cross(a,b));
    float uvArea = abs(u.x*v.y-u.y*v.x);
    float mappingEnergy = dot(a,a)*dot(v,v) + dot(b,b)*dot(u,u) - 2.*dot(a,b)*dot(u,v);
    return max(1.,mappingEnergy/max(2.*spatialArea*uvArea,1.e-12));
  }
  vec3 detailNormal(vec3 n, float height) {
    vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
    vec3 tx = cross(dy, n), ty = cross(n, dx);
    float determinant = dot(dx, tx);
    return normalize(max(abs(determinant), 1e-6) * n - sign(determinant) * (dFdx(height) * tx + dFdy(height) * ty));
  }
`;

export async function createGlacierDetail(renderer, basePhoto, center, sunDirection, sourceCamera, finish = {}) {
  const folder = new URL("../../trail/assets/", import.meta.url);
  const loader = new T.TextureLoader();
  const [snow, ice, strata] = await Promise.all(
    ["snow-color.jpg", "khumbu-seamless-ice.jpg", "ice-strata.webp"].map(
      (file) => loader.loadAsync(new URL(file, folder).href),
    ),
  );
  for (const map of [snow, ice, strata]) {
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  const material = new T.MeshBasicMaterial({
    map: basePhoto,
    side: T.DoubleSide,
    toneMapped: false,
    transparent: Boolean(finish.legacyFringe || finish.crop),
    depthWrite: !(finish.legacyFringe || finish.crop),
  });
  material.forceSinglePass = true;
  material.customProgramCacheKey = () => `khumbu-photo-deprojection-r5-${finish.crop ? "opening" : finish.legacyFringe ? "legacy-fringe" : finish.legacyFlank ? "legacy" : "plain"}`;
  material.onBeforeCompile = (program) => {
    Object.assign(program.uniforms, {
      snowDetail: { value: snow },
      iceDetail: { value: ice },
      iceStrata: { value: strata },
      photoSun: { value: new T.Vector3(...sunDirection).normalize() },
      terrainCenter: { value: new T.Vector3(...center) },
      photoCamera: { value: sourceCamera.clone() },
      bridgeRight: { value: finish.bridgeRight ?? new T.Vector3(1, 0, 0) },
      bridgeForward: { value: finish.bridgeForward ?? new T.Vector3(0, 0, 1) },
      projectionMask: { value: finish.projectionMask ?? basePhoto },
    }, finish.openingProjection);
    program.vertexShader = program.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 glacierPosition;\nvarying vec3 glacierNormal;\nvarying vec3 vViewPosition;")
      .replace("#include <project_vertex>", `
        #include <project_vertex>
        glacierPosition = (modelMatrix * vec4(transformed, 1.)).xyz;
        glacierNormal = normalize(mat3(modelMatrix) * normal);
        vViewPosition = -mvPosition.xyz;
      `);
    program.fragmentShader = program.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vViewPosition;\n${floatMaps}\nuniform vec3 photoSun,terrainCenter,photoCamera,bridgeRight,bridgeForward;\nuniform sampler2D projectionMask;\n${finish.openingProjection ? registerOpeningTexture : ""}`)
      .replace("#include <map_fragment>", `
        #include <map_fragment>
        vec3 p = glacierPosition - terrainCenter;
        ${finish.legacyFlank ? `
        float lateral = dot(p, bridgeRight);
        float lengthwise = dot(p, bridgeForward);
        float retained = 1. - smoothstep(.47, .98, lateral) *
                         smoothstep(-9., -7., lengthwise) *
                         (1. - smoothstep(1.30, 1.65, lengthwise));
        // End the legacy camera patch on the far side before its lateral cut plane.
        retained *= smoothstep(-12.,-6.8,lengthwise);
        // The legacy reconstruction forms a floating curtain above the right-hand
        // bank when viewed down the ladder. Retain its near support and blend
        // away the unsupported flank into the solid extension.
        retained *= 1.-smoothstep(1.05,2.75,lateral)*(1.-smoothstep(-1.0,1.8,lengthwise));
        if (retained < .002) discard;
        ${finish.legacyFringe
          ? "if (retained >= .995) discard; diffuseColor.a *= retained;"
          : "if (retained < .995) discard;"}
        ` : ""}
        ${finish.crop ? `
        diffuseColor.a *= texture2D(projectionMask,vMapUv).r;
        if (diffuseColor.a < .002) discard;
        ` : ""}
        vec3 macroNormal = normalize(glacierNormal) * (gl_FrontFacing ? 1. : -1.);
        vec3 tri = pow(abs(macroNormal), vec3(4.));
        tri /= max(dot(tri, vec3(1.)), .01);
        float snowCover = smoothstep(.40, .85, macroNormal.y);
        float snowGrain = grain(snowDetail, p.xz / .76, .48);
        vec3 stratum = vec3(p.x + p.y * .29, p.y * .84, p.z - p.y * .18) / 4.8;
        float bands = grain(iceStrata, stratum.zy, .28) * tri.x
                    + grain(iceStrata, stratum.xz, .28) * tri.y
                    + grain(iceStrata, stratum.xy, .28) * tri.z;
        float iceGrain = grain(iceDetail, p.zy / 1.6, .34) * tri.x
                       + grain(iceDetail, p.xz / 1.6, .34) * tri.y
                       + grain(iceDetail, p.xy / 1.6, .34) * tri.z;
        float coverage = 1. - smoothstep(34., 125., length(cameraPosition - glacierPosition));
        vec3 originalRay = normalize(photoCamera - glacierPosition);
        float steepFace = 1. - smoothstep(.47, .76, macroNormal.y);
        float skewed = smoothstep(1.35, 3.7, sourceStress(vMapUv, glacierPosition));
        float grazingPhoto = 1. - smoothstep(.14, .43, abs(dot(originalRay, macroNormal)));
        float deproject = steepFace * max(skewed, grazingPhoto) *
                          (1. - smoothstep(18., 60., length(cameraPosition - glacierPosition)));
        vec3 blurredPhoto = textureLod(map,vMapUv,6.2).rgb;
        vec3 iceLocal = rockColor(iceDetail,p / 1.15,tri);
        vec3 localGrit = rockColor(iceDetail,p / .24 + vec3(.27,.77,1.13),tri);
        float iceRelief = clamp((value(iceLocal)-.38)*.85+(bands-.42)*.28+(value(localGrit)-.38)*.25,-.26,.29);
        vec3 iceMatched = blurredPhoto * (1.+iceRelief);
        diffuseColor.rgb = mix(diffuseColor.rgb,iceMatched,deproject*.93);
        float heightDetail = mix(iceGrain * .014 + bands * .024, snowGrain * .010, snowCover) * coverage;
        heightDetail += (value(localGrit)-.38)*.0032*deproject;
        vec3 baseNormal = normalize(mat3(viewMatrix) * macroNormal);
        vec3 n = detailNormal(baseNormal, heightDetail);
        vec3 sun = normalize(mat3(viewMatrix) * photoSun);
        float lit = max(dot(n, sun), 0.) - max(dot(baseNormal, sun), 0.);
        float localColor = mix((iceGrain - .42) * .26 + (bands - .42) * .16, (snowGrain - .62) * .24, snowCover);
        float roughness = mix(.28, .79, snowCover);
        vec3 eye = normalize(vViewPosition);
        float halfNormal = max(dot(n, normalize(eye + sun)), 0.);
        float reflectance = pow(halfNormal, mix(53., 7., roughness)) * (1. - snowCover);
        diffuseColor.rgb *= clamp(1. + coverage * localColor + lit * .32, .76, 1.27);
        diffuseColor.rgb += vec3(.012, .022, .028) * reflectance * coverage;
        ${finish.openingProjection && !finish.crop ? "diffuseColor.rgb = registeredIce(diffuseColor.rgb,glacierPosition,macroNormal,.66);" : ""}
        ${finish.openingProjection ? "diffuseColor.rgb = registeredMargins(diffuseColor.rgb,glacierPosition);" : ""}
      `);
  };
  return material;
}
