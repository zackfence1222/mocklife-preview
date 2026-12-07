import * as THREE from 'three';

export function bakedGroundOcclusion(root, texture, settings, enabled) {
  const bounds = new THREE.Vector4(...settings.bounds);
  const indirect = new THREE.Vector3(...(settings.indirectGain ?? [1, 1, 1]));
  const patched = new Set();
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!material.isMeshStandardMaterial || patched.has(material)) continue;
      patched.add(material);
      const previous = material.onBeforeCompile.bind(material);
      const key = material.customProgramCacheKey() + '-rome-ground-ao';
      material.customProgramCacheKey = () => key;
      material.onBeforeCompile = (shader, renderer) => {
        previous(shader, renderer);
        shader.uniforms.groundAO = { value: texture };
        shader.uniforms.groundBounds = { value: bounds };
        shader.uniforms.groundHeight = { value: settings.height };
        shader.uniforms.useGroundAO = enabled;
        shader.uniforms.romeIndirect = { value: indirect };
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 groundWorld;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\ngroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 groundWorld;
          uniform sampler2D groundAO;
          uniform vec4 groundBounds;
          uniform vec3 romeIndirect;
          uniform float groundHeight, useGroundAO;
        `).replace('#include <aomap_fragment>', `#include <aomap_fragment>
          vec2 groundUV = (vec2(groundWorld.x, -groundWorld.z) - groundBounds.xy) / (groundBounds.zw - groundBounds.xy);
          vec2 groundBorder = min(groundUV, 1.0 - groundUV);
          float groundCoverage = smoothstep(0.0, 0.04, min(groundBorder.x, groundBorder.y));
          float elevationMask = 1.0 - smoothstep(0.07, 0.18, abs(groundWorld.y - groundHeight));
          float horizontalMask = smoothstep(0.68, 0.90, inverseTransformDirection(normal, viewMatrix).y);
          float visibility = mix(1.0, texture2D(groundAO, groundUV).r, useGroundAO * elevationMask * horizontalMask * groundCoverage);
          reflectedLight.indirectDiffuse *= visibility * romeIndirect;
          reflectedLight.indirectSpecular *= mix(1.0, visibility, 0.68);
        `);
      };
      material.needsUpdate = true;
    }
  });
}

// Reuse the main color pass and its depth buffer. The contact radius is in metres.
export function contactShadows(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });
  const uniforms = {
    sceneColor: { value: target.texture }, sceneDepth: { value: target.depthTexture },
    viewport: { value: new THREE.Vector2() }, focal: { value: new THREE.Vector2() },
    clipping: { value: new THREE.Vector2() }, radius: { value: 0.65 }, strength: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 screenUV;
      void main() { screenUV = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: `
      uniform sampler2D sceneColor, sceneDepth;
      uniform vec2 viewport, focal, clipping;
      uniform float radius, strength;
      varying vec2 screenUV;

      vec3 viewPoint(vec2 p, float depth) {
        float z = clipping.x * clipping.y / (clipping.y - (clipping.y - clipping.x) * depth);
        return vec3((p * 2.0 - 1.0) * z / focal, -z);
      }

      void main() {
        vec3 color = texture2D(sceneColor, screenUV).rgb;
        float depth = texture2D(sceneDepth, screenUV).r;
        if (depth < 0.999995) {
          vec3 center = viewPoint(screenUV, depth);
          vec3 n = cross(dFdx(center), dFdy(center));
          // The derivative becomes large on silhouettes. Fade there to prevent dark halos.
          float reliable = 1.0 - smoothstep(radius * 0.2, radius, abs(dFdx(center.z)) + abs(dFdy(center.z)));
          n /= max(length(n), 0.00000001);
          vec2 reach = min(focal * radius / max(-center.z * 2.0, 0.01), 46.0 / viewport);
          float occlusion = 0.0;
          for (int i = 0; i < 8; ++i) {
            float angle = float(i) * 0.785398163 + 0.13;
            vec2 direction = vec2(cos(angle), sin(angle));
            vec2 p1 = screenUV + reach * direction * 0.32;
            vec2 p2 = screenUV + reach * direction * 0.79;
            vec3 a = viewPoint(p1, texture2D(sceneDepth, p1).r) - center;
            vec3 b = viewPoint(p2, texture2D(sceneDepth, p2).r) - center;
            float da = length(a), db = length(b);
            float first = max(0.0, dot(n, a) / max(da, 0.001) - 0.10) * max(0.0, 1.0 - da / radius);
            float second = max(0.0, dot(n, b) / max(db, 0.001) - 0.14) * max(0.0, 1.0 - db / radius);
            occlusion += max(first, second);
          }
          color *= 1.0 - min(0.48, occlusion * (strength / 8.0) * reliable);
        }
        gl_FragColor = vec4(color, 1.0);
        if (depth < 1.0) {
          #include <tonemapping_fragment>
        }
        #include <colorspace_fragment>
      }
    `,
  });
  const screen = new THREE.Scene();
  screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  const screenCamera = new THREE.Camera();

  return {
    resize(width, height) {
      target.setSize(width, height);
      uniforms.viewport.value.set(width, height);
    },
    render(scene, camera, settings) {
      uniforms.clipping.value.set(camera.near, camera.far);
      uniforms.focal.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]);
      uniforms.radius.value = settings.radius;
      uniforms.strength.value = settings.strength;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      const { calls, triangles } = renderer.info.render;
      renderer.setRenderTarget(null);
      renderer.render(screen, screenCamera);
      return { calls: calls + renderer.info.render.calls, triangles: triangles + 2 };
    },
  };
}
