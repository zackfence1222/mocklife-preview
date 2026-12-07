import * as T from "three";
import { sampleMountain } from "./photo-sample.js";

export function photoSector(scene, redraw) {
  const loader = new T.TextureLoader();
  const shell = new T.Mesh(
    new T.SphereGeometry(108000, 120, 64),
    new T.ShaderMaterial({
      uniforms: {
        picture: { value: null },
        detailed: { value: null },
        repaired: { value: null },
        repairReady: { value: 0 },
        hdReady: { value: 0 },
        grade: { value: new T.Color(1, 1, 1) },
        azimuth: { value: 0 },
        span: { value: 0 },
        top: { value: 0 },
        bottom: { value: 0 },
      },
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `varying vec3 local;void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 local;\n${sampleMountain}\nvoid main(){gl_FragColor=mountainPhoto(normalize(local));\n#include <colorspace_fragment>\n}`,
    }),
  );
  let enabled = false,
    method = "video",
    generation = 0;
  const cache = new Map();
  shell.visible = false;
  shell.renderOrder = 4;
  scene.add(shell);
  function refresh() {
    const request = ++generation;
    shell.visible = false;
    redraw();
    if (!enabled || method === "dem") return;
    const banner = method === "banner";
    const url = banner ? "./banner-mountains.webp" : "./ring-detail.webp";
    if (!cache.has(url)) cache.set(url, loader.loadAsync(url));
    const patch = "./north-matched-v2.webp";
    if (!banner) {
      if (!cache.has(patch)) cache.set(patch, loader.loadAsync(patch));
      cache
        .get(patch)
        .then((tex) => {
          if (request !== generation) return;
          tex.colorSpace = T.SRGBColorSpace;
          shell.material.uniforms.repaired.value = tex;
          shell.material.uniforms.repairReady.value = 1;
          redraw();
        })
        .catch(() => cache.delete(patch));
    }
    const hd = "./summit-hd.webp";
    if (!cache.has(hd)) cache.set(hd, loader.loadAsync(hd));
    cache
      .get(hd)
      .then((tex) => {
        if (request !== generation) return;
        tex.colorSpace = T.SRGBColorSpace;
        shell.material.uniforms.detailed.value = tex;
        shell.material.uniforms.hdReady.value = 1;
        redraw();
      })
      .catch(() => {
        cache.delete(hd);
      });
    cache
      .get(url)
      .then((texture) => {
        if (request !== generation) return;
        texture.colorSpace = T.SRGBColorSpace;
        if (!banner) texture.wrapS = T.RepeatWrapping;
        const u = shell.material.uniforms;
        u.picture.value = texture;
        for (const [key, value] of Object.entries(
          banner
            ? { azimuth: 178, span: 198, top: 34, bottom: -33 }
            : { azimuth: 180, span: 360, top: 5, bottom: -40 },
        ))
          u[key].value = T.MathUtils.degToRad(value);
        shell.visible = true;
        redraw();
      })
      .catch(() => {
        cache.delete(url);
        if (request === generation)
          document.querySelector("#caption").textContent =
            "照片未加载，当前显示三维地形";
      });
  }
  return {
    uniforms: shell.material.uniforms,
    active: { value: 1 },
    setMode(value) {
      method = value;
      this.active.value = value === "dem" ? 0 : 1;
      refresh();
    },
    setEnabled(value) {
      if (enabled === value) return;
      enabled = value;
      refresh();
    },
    positionForView(camera) {
      shell.position.copy(camera.position);
    },
  };
}
