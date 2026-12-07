import * as T from "three";

export function braidedSheath(rope, rings) {
  const g = rope.geometry,
    coordinates = new Float32Array(g.attributes.position.count * 3);
  for (let n = 0; n < 2; n++)
    for (let r = 0; r < rings; r++)
      for (let j = 0; j < 8; j++) {
        const k = ((n * rings + r) * 8 + j) * 3,
          a = (j * Math.PI) / 4;
        coordinates.set([Math.cos(a), Math.sin(a), r * 0.07655], k);
      }
  g.setAttribute("weave", new T.BufferAttribute(coordinates, 3));
  const mat = rope.material;
  mat.roughness = 0.83;
  mat.metalness = 0;
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      "attribute vec3 weave;varying vec3 fiber;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfiber=weave;",
      );
    s.fragmentShader =
      "varying vec3 fiber;\n" +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
      float turn=atan(fiber.y,fiber.x)*.15915494;
      float t=fiber.z*58.;
      vec2 phase=vec2(turn*8.+t,turn*8.-t);
      vec2 ridge=cos(6.2831853*phase);
      float strand=max(ridge.x,ridge.y);
      float vis=1.-smoothstep(.18,.60,fwidth(t));
      float tracer=smoothstep(.36,.9,cos(6.2831853*(turn*2.+t*.25)))*smoothstep(-.1,.7,ridge.x-ridge.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.33,.24),vis*.55*tracer);
      diffuseColor.rgb*=1.+vis*(strand*.21-.12);`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
      vec3 ddx=dFdx(-vViewPosition),ddy=dFdy(-vViewPosition);
      vec3 a=cross(ddy,normal),b=cross(normal,ddx);float det=dot(ddx,a);
      float h=strand*.00068*vis;
      normal=normalize(abs(det)*normal-sign(det)*(dFdx(h)*a+dFdy(h)*b)+normal*1.e-14);`,
        );
  };
  mat.needsUpdate = true;
}

export function compactedSnow(material) {
  const width = 512,
    height = 1024,
    pixels = new Uint8Array(width * height);
  const texture = new T.DataTexture(pixels, width, height, T.RedFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const orig = material.onBeforeCompile;
  material.onBeforeCompile = function (s, ...rest) {
    orig.call(this, s, ...rest);
    s.uniforms.pressure = { value: texture };
    s.fragmentShader =
      "uniform sampler2D pressure;\n" +
      s.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
      vec2 pressUV=(summitP.xz-vec2(-3.,1.))/vec2(6.,12.);float dent=texture2D(pressure,pressUV).r;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.79,.89),dent);roughnessFactor=mix(roughnessFactor,.60,dent);`,
        )
        .replace(
          "#include <lights_fragment_begin>",
          `float gx=texture2D(pressure,pressUV+vec2(1./512.,0.)).r-texture2D(pressure,pressUV-vec2(1./512.,0.)).r;
      float gz=texture2D(pressure,pressUV+vec2(0.,1./1024.)).r-texture2D(pressure,pressUV-vec2(0.,1./1024.)).r;
      normal=normalize(normal+mat3(viewMatrix)*vec3(gx*.34,0.,gz*.34));
      #include <lights_fragment_begin>`,
        );
  };
  material.customProgramCacheKey = () => "summit-snow-pressure-v1";
  material.needsUpdate = true;
  return (x, z, force) => {
    const u = ((x + 3) * width) / 6 - 0.5,
      v = ((z - 1) * height) / 12 - 0.5;
    for (
      let j = Math.max(1, Math.floor(v) - 4);
      j < Math.min(height - 1, v + 5);
      j++
    )
      for (
        let i = Math.max(1, Math.floor(u) - 4);
        i < Math.min(width - 1, u + 5);
        i++
      ) {
        const w = Math.max(0, 1 - ((i - u) ** 2 + (j - v) ** 2) / 14);
        const k = j * width + i;
        const value = Math.round(Math.min(255, force * 255 * w * w));
        if (value > pixels[k]) {
          pixels[k] = value;
          texture.needsUpdate = true;
        }
      }
  };
}
