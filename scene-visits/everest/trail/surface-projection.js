import * as T from 'three';

const projectors = [
  { position: [-62, 21, 58], target: [1, 8, 13], span: [66, 40], texture: 'strata', repeats: [9.4, 10.6] },
  { position: [55, 30, 58], target: [1, 8, 13], span: [66, 40], texture: 'fracture', repeats: [8.7, 9.8] },
  { position: [0, 85, 0], target: [0, 0, 0], span: [67, 67], texture: 'snow', repeats: [13.5, 13.5], up: [0, 0, -1] },
];

export async function buildProjections(renderer, surfaces) {
  const loader = new T.TextureLoader();
  const sourceMaps = await Promise.all(projectors.map(spec => loader.loadAsync(`assets/projection/${spec.texture}.webp`)));
  const depthScene = new T.Scene();
  depthScene.background = new T.Color(0xffffff);
  const depthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
  for (const mesh of surfaces) {
    const copy = new T.Mesh(mesh.geometry, depthMaterial);
    copy.matrixAutoUpdate = false;
    mesh.updateMatrixWorld(true);
    copy.matrix.copy(mesh.matrixWorld);
    depthScene.add(copy);
  }

  const before = renderer.getRenderTarget();
  const bakes = projectors.map((spec, index) => {
    const [width, height] = spec.span;
    const camera = new T.OrthographicCamera(-width/2, width/2, height/2, -height/2, 1, 145);
    camera.position.fromArray(spec.position);
    if (spec.up) camera.up.fromArray(spec.up);
    camera.lookAt(new T.Vector3(...spec.target));
    camera.updateMatrixWorld(true);
    const target = new T.WebGLRenderTarget(1024, 1024, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    renderer.setRenderTarget(target);
    renderer.render(depthScene, camera);
    const map = sourceMaps[index];
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return {
      depth: target.texture,
      matrix: new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      direction: new T.Vector3(...spec.position).sub(new T.Vector3(...spec.target)).normalize(),
      repeat: new T.Vector2(...spec.repeats),
      map,
    };
  });
  renderer.setRenderTarget(before);
  depthMaterial.dispose();
  return bakes;
}

export function addSurfaceProjection(shader, projections) {
  for (const [i, p] of projections.entries()) {
    shader.uniforms[`photoDepth${i}`] = { value: p.depth };
    shader.uniforms[`photoMatrix${i}`] = { value: p.matrix };
    shader.uniforms[`photoDirection${i}`] = { value: p.direction };
    shader.uniforms[`photoRepeat${i}`] = { value: p.repeat };
    shader.uniforms[`photoMap${i}`] = { value: p.map };
  }
  const uniforms = projections.map((_, i) => `
    uniform sampler2D photoDepth${i}, photoMap${i};
    uniform mat4 photoMatrix${i};
    uniform vec3 photoDirection${i};
    uniform vec2 photoRepeat${i};`).join('\n');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    ${uniforms}
    float projectedWeight(vec3 uvz, vec3 n, vec3 direction, sampler2D depthMap) {
      vec2 border = min(uvz.xy, 1.-uvz.xy);
      float edge = smoothstep(.015,.08,min(border.x,border.y));
      float facing = smoothstep(.18,.72,dot(n,direction));
      vec4 enc = texture2D(depthMap,clamp(uvz.xy,0.,1.));
      float front = dot(enc, vec4(255./256.,255./65536.,255./16777216.,1./16777216.));
      // Orthographic z tolerance of roughly 10 cm, then fade by 22 cm.
      float visible = 1.-smoothstep(.0007,.00155,uvz.z-front);
      return facing*edge*visible*step(0.,uvz.z)*step(uvz.z,1.);
    }
  `);
  const weights = projections.map((_, i) => `
    vec3 uvz${i}=(photoMatrix${i}*vec4(iceWorld,1.)).xyz*.5+.5;
    float pWeight${i}=projectedWeight(uvz${i},photoN,photoDirection${i},photoDepth${i});
    pWeight${i}*=${i===2 ? 'photoSnow' : '(1.-photoSnow)'};
    vec3 pColor${i}=texture2D(photoMap${i},uvz${i}.xy*photoRepeat${i}).rgb;
    paint+=pColor${i}*pWeight${i};
    strength+=pWeight${i};`).join('\n');

  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    vec3 photoN=normalize(worldIceN);
    float photoSnow=smoothstep(.52,.91,photoN.y);
    vec3 paint=vec3(0.);
    float strength=0.;
    ${weights}
    vec3 photoCoat=paint/max(strength,.001);
    diffuseColor.rgb=mix(diffuseColor.rgb,photoCoat,min(.73,strength*1.03)*mix(1.,.48,photoSnow));
  `);
}
