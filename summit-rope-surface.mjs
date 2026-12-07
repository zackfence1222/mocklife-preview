// Adapted from scene_asset summit/contact-materials.js. Coordinates are metres in
// the summit mesh. The close-up material belongs to the appearance controller.
function extendMaterial(material, key, editShader) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey;
  const baseKey = previousKey.call(material);
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    editShader(shader);
  };
  material.customProgramCacheKey = () => baseKey + '/' + key;
  material.needsUpdate = true;
  return () => {
    material.onBeforeCompile = previous;
    material.customProgramCacheKey = previousKey;
    material.needsUpdate = true;
  };
}

export function installRopeSheath(mesh, rings) {
  const oldRoughness = mesh.material.roughness;
  mesh.material.roughness = .83;
  const restore = extendMaterial(mesh.material, 'summit-braid', shader => {
    // The source's weave and flecks depend only on indexed vertex identity.
    // WebGL2 provides that index directly for both eight-sided tubes.
    shader.vertexShader = 'varying vec3 summitFiber;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        int ring = (gl_VertexID / 8) % ${rings}, side = gl_VertexID % 8;
        float angle = float(side) * .7853981634;
        summitFiber = vec3(cos(angle), sin(angle), float(ring) * .07655);
        #ifdef USE_COLOR
          vec3 baseFiber = gl_VertexID < ${rings * 8} ? vec3(.38,.066,.028) : vec3(.22,.19,.13);
          float shade = .84 + .13 * sin(float(ring)*.6 + float(side)*1.7);
          vColor.rgb = (ring+2*side)%11 < 2 ? baseFiber*.52+.16 : baseFiber*shade;
        #endif`);
    shader.fragmentShader = 'varying vec3 summitFiber;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float turn = atan(summitFiber.y, summitFiber.x) * .15915494;
        float t = summitFiber.z * 58.;
        vec2 ridge = cos(6.2831853 * vec2(turn * 8. + t, turn * 8. - t));
        float strand = max(ridge.x, ridge.y);
        float vis = 1. - smoothstep(.18, .60, fwidth(t));
        float tracer = smoothstep(.36,.9,cos(6.2831853*(turn*2.+t*.25))) * smoothstep(-.1,.7,ridge.x-ridge.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.38,.33,.24), vis*.55*tracer);
        diffuseColor.rgb *= 1. + vis * (strand*.21-.12);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 braidDx = dFdx(-vViewPosition), braidDy = dFdy(-vViewPosition);
        vec3 braidA = cross(braidDy, normal), braidB = cross(normal, braidDx);
        float braidDet = dot(braidDx, braidA), braidH = strand * .00068 * vis;
        normal = normalize(abs(braidDet)*normal - sign(braidDet)*(dFdx(braidH)*braidA + dFdy(braidH)*braidB) + normal*1.e-14);`);
  });
  return () => {
    restore();
    mesh.material.roughness = oldRoughness;
  };
}

// Restrict both Rapier's fixed triangle mesh and the pressure map to the
// authored moving span. The two simulated end pins bound its possible motion.
export function createRopeSnowBed(T, crown, origins) {
  const minX = Math.min(...origins.map(p => p.x)) - .28;
  const maxX = Math.max(...origins.map(p => p.x)) + .28;
  const minZ = Math.min(...origins.map(p => p.z)) - .28;
  const maxZ = Math.max(...origins.map(p => p.z)) + .28;
  const terrain = crown.geometry.getAttribute('position');
  const index = crown.geometry.index.array;
  const vertices = [], triangles = [], lookup = new Map(), buckets = new Map();
  const bucketSize = .12;
  const bucketKey = (i, j) => i + ',' + j;
  function include(id) {
    if (lookup.has(id)) return lookup.get(id);
    const local = vertices.length / 3;
    const x = terrain.getX(id), y = terrain.getY(id), z = terrain.getZ(id);
    vertices.push(x, y, z);
    lookup.set(id, local);
    const key = bucketKey(Math.floor(x / bucketSize), Math.floor(z / bucketSize));
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push({id, x, y, z});
    return local;
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    const ax = terrain.getX(a), bx = terrain.getX(b), cx = terrain.getX(c);
    if (Math.max(ax, bx, cx) < minX || Math.min(ax, bx, cx) > maxX) continue;
    const az = terrain.getZ(a), bz = terrain.getZ(b), cz = terrain.getZ(c);
    if (Math.max(az, bz, cz) < minZ || Math.min(az, bz, cz) > maxZ) continue;
    triangles.push(include(a), include(b), include(c));
  }
  if (!triangles.length) throw new Error('峰顶绳下缺少接触面');

  // Preserve the source texture's 11.72 mm texel pitch, with no need to
  // allocate or upload the full 6 × 12 m close-up for just this moving span.
  const texelM = 12 / 1024;
  const width = Math.ceil((maxX - minX) / texelM);
  const height = Math.ceil((maxZ - minZ) / texelM);
  const pixels = new Uint8Array(width * height);
  const texture = new T.DataTexture(pixels, width, height, T.RedFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const restore = extendMaterial(crown.material, 'summit-rope-snow', shader => {
    shader.uniforms.ropePressure = {value: texture};
    shader.uniforms.ropePressureBox = {value: new T.Vector4(minX, minZ, width * texelM, height * texelM)};
    shader.uniforms.ropePressureTexel = {value: new T.Vector2(1 / width, 1 / height)};
    shader.vertexShader = 'varying vec2 ropeSnowXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nropeSnowXZ=position.xz;');
    shader.fragmentShader = 'varying vec2 ropeSnowXZ; uniform sampler2D ropePressure; uniform vec4 ropePressureBox; uniform vec2 ropePressureTexel;\n' +
      shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec2 ropeUV = (ropeSnowXZ - ropePressureBox.xy) / ropePressureBox.zw;
        float ropeDent = texture2D(ropePressure,ropeUV).r;
        diffuseColor.rgb *= mix(vec3(1.),vec3(.69,.79,.89),ropeDent);
        roughnessFactor = mix(roughnessFactor,.60,ropeDent);`)
      .replace('#include <lights_fragment_begin>', `
        float ropeGx = texture2D(ropePressure,ropeUV+vec2(ropePressureTexel.x,0.)).r-texture2D(ropePressure,ropeUV-vec2(ropePressureTexel.x,0.)).r;
        float ropeGz = texture2D(ropePressure,ropeUV+vec2(0.,ropePressureTexel.y)).r-texture2D(ropePressure,ropeUV-vec2(0.,ropePressureTexel.y)).r;
        normal = normalize(normal + mat3(viewMatrix)*vec3(ropeGx*.34,0.,ropeGz*.34));
        #include <lights_fragment_begin>`);
  });

  let touchedPixels = 0, pixelDirty = false, maxDepth = 0;
  let firstVertex = Infinity, lastVertex = -1;
  function pressure(x, z, force) {
    const u = (x - minX) / texelM - .5, v = (z - minZ) / texelM - .5;
    for (let j = Math.max(1, Math.floor(v) - 4); j < Math.min(height - 1, v + 5); j++) {
      for (let i = Math.max(1, Math.floor(u) - 4); i < Math.min(width - 1, u + 5); i++) {
        const w = Math.max(0, 1 - ((i-u)**2 + (j-v)**2) / 14);
        const value = Math.round(force * 255 * w * w), k = j * width + i;
        if (value <= pixels[k]) continue;
        if (!pixels[k]) touchedPixels++;
        pixels[k] = value;
        pixelDirty = true;
      }
    }
  }
  function stamp(p) {
    const i0 = Math.floor(p.x / bucketSize), j0 = Math.floor(p.z / bucketSize);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      const bucket = buckets.get(bucketKey(i, j));
      if (!bucket) continue;
      for (const {id, x, y, z} of bucket) {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d >= .052 || Math.abs(p.y - y) > .043) continue;
        const next = Math.fround(y - .008 * (1 - d / .052)**2);
        if (next >= terrain.getY(id)) continue;
        terrain.setY(id, next);
        maxDepth = Math.max(maxDepth, y - next);
        firstVertex = Math.min(firstVertex, id);
        lastVertex = Math.max(lastVertex, id);
      }
    }
  }
  function flush() {
    if (pixelDirty) texture.needsUpdate = true;
    if (lastVertex >= firstVertex) {
      terrain.addUpdateRange(firstVertex * 3, (lastVertex - firstVertex + 1) * 3);
      terrain.needsUpdate = true;
    }
    pixelDirty = false;
    firstVertex = Infinity;
    lastVertex = -1;
  }
  return {
    vertices: new Float32Array(vertices), indices: new Uint32Array(triangles),
    pressure, stamp, flush,
    stats: () => ({snowPressurePixels: touchedPixels, pressureBytes: pixels.length, maxSnowDepthM: maxDepth}),
    dispose() {
      for (const bucket of buckets.values()) for (const {id, y} of bucket) {
        if (terrain.getY(id) !== y) {
          terrain.setY(id, y);
          firstVertex = Math.min(firstVertex, id);
          lastVertex = Math.max(lastVertex, id);
        }
      }
      flush();
      restore();
      texture.dispose();
    }
  };
}
