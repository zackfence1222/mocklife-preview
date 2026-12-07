import * as THREE from "three";
const mapping = `
vec2 uvA(vec2 p){return p/2.5+.12*vec2(sin(p.y*.37+p.x*.13),cos(p.x*.27-p.y*.11));}
vec2 uvB(vec2 p){return vec2(.819648*p.x-.572867*p.y,.572867*p.x+.819648*p.y)/3.1+vec2(.31,.73);}
float weightAt(vec2 p){return smoothstep(.43,.57,.5+.32*sin(p.x*.37+p.y*.19)*cos(p.y*.43));}
`;
const fusion = `uniform sampler2D fusionMap;uniform float fused;varying vec3 vSurface;
vec3 gainAt(vec3 p){return mix(vec3(1.),texture2D(fusionMap,clamp((p.xz+vec2(256.))/512.,vec2(0.),vec2(1.))).rgb*.5+.75,fused);}
`;
function worldVertex(shader) {
  shader.vertexShader = "varying vec3 vSurface;\n" + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace(
    "#include <project_vertex>",
    `vec4 surfaceWorld=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 surfaceWorld=instanceMatrix*surfaceWorld;
 #endif
 vSurface=(modelMatrix*surfaceWorld).xyz;
 #include <project_vertex>`,
  );
}
export function groundMaterial(textures, fusionUniform) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      colorA: { value: textures.rubble },
      colorB: { value: textures.icebed },
      heightA: { value: textures.heightA },
      heightB: { value: textures.heightB },
      fusionMap: { value: textures.fusion },
      fused: fusionUniform,
    });
    worldVertex(s);
    s.vertexShader =
      "attribute float snowCover; attribute float microHeight; varying float vSnow; varying float vMicro;\n" +
      s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvSnow=snowCover;vMicro=microHeight;",
    );
    s.fragmentShader =
      fusion +
      mapping +
      "uniform sampler2D colorA,colorB,heightA,heightB;varying float vSnow;varying float vMicro;\n" +
      s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 p=vec2(vSurface.x,-vSurface.z);vec2 a=uvA(p),b=uvB(p);float w=weightAt(p);
 vec3 terrainColor=mix(texture2D(colorA,a).rgb,texture2D(colorB,b).rgb,w);
 float maxC=max(terrainColor.r,max(terrainColor.g,terrainColor.b));terrainColor=(vec3(maxC)+(terrainColor-vec3(maxC))*.90)*1.03;
 diffuseColor.rgb=mix(terrainColor,vec3(.72,.79,.82),vSnow)*gainAt(vSurface);`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
 float h=(mix(texture2D(heightA,a).r,texture2D(heightB,b).r,w)-vMicro)*(1.-vSnow);
 vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);
 // Residual height restores detail between the 5 cm vertices without doubling their slope.
 float microFade=1.-smoothstep(12.,28.,length(vViewPosition));
 normal=normalize(abs(det)*normal-sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*microFade*.45);`,
    );
  };
  return m;
}
export function rockMaterial(textures, fusionUniform) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.91 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      rockColor: { value: textures.rock },
      fusionMap: { value: textures.fusion },
      fused: fusionUniform,
    });
    worldVertex(s);
    s.fragmentShader =
      fusion + "uniform sampler2D rockColor;\n" + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `vec3 p=vSurface/2.7;
 vec3 n=abs(normalize(cross(dFdx(vSurface),dFdy(vSurface))));vec3 w=pow(n,vec3(4.));w/=max(dot(w,vec3(1.)),.0001);
 vec3 rc=texture2D(rockColor,p.yz).rgb*w.x+texture2D(rockColor,p.xz).rgb*w.y+texture2D(rockColor,p.xy).rgb*w.z;
 float mx=max(rc.r,max(rc.g,rc.b));diffuseColor.rgb=(vec3(mx)+(rc-vec3(mx))*.28)*gainAt(vSurface);`,
    );
  };
  return m;
}
export function farMaterial(textures) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthWrite: true,
    toneMapped: false,
    uniforms: { atlas: { value: textures.completeFar } },
    vertexShader: `varying vec3 farWorld;void main(){farWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D atlas;varying vec3 farWorld;
 void main(){vec3 d=normalize(farWorld-cameraPosition);vec2 uv=vec2(atan(d.x,-d.z)/6.283185307+.5,asin(clamp(d.y,-1.,1.))/3.141592654+.5);
 gl_FragColor=vec4(texture2D(atlas,uv).rgb,1.);
 #include <colorspace_fragment>
 }`,
  });
}
