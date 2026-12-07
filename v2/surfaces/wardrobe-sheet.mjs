import { createDisposableScope } from '../core/disposable.mjs';
import { icon, esc } from '../design-system/icons.mjs';
import { showToast } from '../design-system/lightbox.mjs';
import {
  renderNakedTabRail,
  renderEtchedMetaLine,
} from '../design-system/v3/v3-primitives.mjs';
import {
  ALPINE_SLOTS,
  ALPINE_ITEMS,
  DIVE_KIT_SCHEMA,
  describeAlpineLoadout,
  describeDiveLoadout,
} from '../domain/loadout-model.mjs';

const SWATCH_BY_ID = Object.freeze({
  'light-shell': '#627a73',
  'storm-shell': '#a34232',
  'expedition-shell': '#314d62',
  'snow-soles': '#b59c54',
  'light-traction': '#747a67',
  'technical-crampons': '#b68a36',
  'dexterity-gloves': '#353e3d',
  'insulated-gloves': '#59636a',
  'expedition-mitts': '#8d6542',
  'compact-axe': '#899a8a',
  'basic-axe': '#9b6551',
  'technical-axe': '#b79b58',
  'compact-oxygen': '#a6b5ac',
  'standard-oxygen': '#8799a5',
  'reserve-oxygen': '#a79e77',
});

const SWATCH_PALETTE = Object.freeze({
  shell: ['#627a73', '#a34232', '#314d62'],
  footwear: ['#b59c54', '#747a67', '#b68a36'],
  gloves: ['#353e3d', '#59636a', '#8d6542'],
  iceTool: ['#899a8a', '#9b6551', '#b79b58'],
  oxygen: ['#a6b5ac', '#8799a5', '#a79e77'],
  mask: ['#5e95a8', '#c89652'],
  fins: ['#4a8599', '#c9a66b'],
  camera: ['#36434d', '#73808a'],
});

let diverGlbPromise = null;
function fetchDiverGlbArrayBuffer(modelUrl) {
  if (!diverGlbPromise) {
    diverGlbPromise = fetch(modelUrl, { cache: 'force-cache' }).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    }).catch((err) => {
      diverGlbPromise = null;
      throw err;
    });
  }
  return diverGlbPromise;
}

function pickSwatchColor(slotId, idx, itemId = '') {
  if (itemId && SWATCH_BY_ID[itemId]) return SWATCH_BY_ID[itemId];
  const list = SWATCH_PALETTE[slotId] || ['#8ea1b2', '#e5b776'];
  return list[idx % list.length];
}

function buildSensoryPhrases(kind, info, profile) {
  if (kind === 'dive') {
    const { mask, fins, camera } = info.loadout;
    const buoyancy = fins === 'agile' ? '深潜灵活 · 转身轻巧' : '长距省力 · 浮力平衡';
    const vision = mask === 'tinted' ? '柔光消眩' : '珊瑚原色高透';
    const carry = camera ? '微单随行' : '空手潜游';
    return [buoyancy, vision, carry];
  }
  const { weightKg, insulation, iceGripBonus, oxygenSeconds } = info.evaluation.totals;
  const isWinter = profile?.everestVariant === 'winter';
  const windPhrase = insulation >= 82
    ? (isWinter ? '严冬锁温' : '抗风充裕')
    : insulation >= 65
      ? '防风适中'
      : '轻暖透气';
  const weightPhrase = weightKg <= 9.5
    ? '轻装长距'
    : weightKg <= 12.2
      ? '步伐稳健'
      : '高寒锁温 · 步伐偏沉';
  const gripPhrase = iceGripBonus >= 12 ? '冰壁咬合紧' : '雪坡稳走';
  const oxyPhrase = oxygenSeconds >= 200 ? '供氧从容' : '';
  return [windPhrase, weightPhrase, gripPhrase, oxyPhrase].filter(Boolean);
}

/**
 * Full-Bleed 3D Atelier Wardrobe Studio (Cinema #0A0C0F Polarity).
 * - Upper 56–58% rotatable 3D avatar with floating `V3EtchedMetaLine` sensory phrases (zero progress bars)
 * - Lower 42–44% borderless `V3NakedTabRail` + horizontal tonal swatches + single `V3LiquidPill` CTA
 */
export async function mountDiveAvatarPreview(host, { loadout, focusSlot = 'mask' } = {}) {
  let destroyed = false;
  let raf = 0;
  let renderer = null;
  let scene = null;
  let camera = null;
  let root = null;
  let model = null;
  let mixer = null;
  let camPropGroup = null;
  let maskVisorGroup = null;
  let maskLensMat = null;
  let maskFrameMat = null;
  let resizeObs = null;
  const listeners = [];
  let yaw = -0.34;
  let targetYaw = -0.34;
  let activeSlot = focusSlot || 'mask';
  let currentLoadout = { ...(loadout || {}) };

  const listen = (el, ev, fn, opts) => {
    el.addEventListener(ev, fn, opts);
    listeners.push(() => el.removeEventListener(ev, fn, opts));
  };

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    resizeObs?.disconnect();
    listeners.forEach((fn) => fn());
    if (model && mixer) {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    }
    const geos = new Set();
    const mats = new Set();
    const texs = new Set();
    if (scene) {
      scene.traverse((o) => {
        if (o.geometry) geos.add(o.geometry);
        const mList = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of mList) {
          mats.add(m);
          for (const v of Object.values(m)) {
            if (v?.isTexture) texs.add(v);
          }
        }
      });
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => {
      t.dispose();
      t.image?.close?.();
    });
    renderer?.renderLists?.dispose?.();
    renderer?.dispose?.();
    renderer?.forceContextLoss?.();
    renderer?.domElement?.remove?.();
    renderer = null;
    scene = null;
    camera = null;
    root = null;
    model = null;
    mixer = null;
  }

  try {
    if (typeof window.WebGL2RenderingContext !== 'function') return null;
    const [T, loaderMod] = await Promise.all([
      import('../../vendor/three/three.module.min.js'),
      import('../../assets/map3d/vendor/loaders/GLTFLoader.js'),
    ]);
    if (destroyed || !host.isConnected) return null;
    const modelUrl = new URL('../../scene-visits/tabuhan/swimmer/meshy-diver-rigged.glb', import.meta.url).href;
    const rawBuf = await fetchDiverGlbArrayBuffer(modelUrl);
    if (destroyed || !host.isConnected) return null;
    const gltf = await new loaderMod.GLTFLoader().parseAsync(rawBuf.slice(0), modelUrl);
    if (destroyed || !host.isConnected) {
      gltf.scene?.traverse((o) => {
        o.geometry?.dispose?.();
      });
      return null;
    }

    scene = new T.Scene();
    root = new T.Group();
    model = gltf.scene;
    root.add(model);
    scene.add(root);

    const bonesByName = {};
    model.traverse((o) => {
      if (o.name) bonesByName[o.name] = o;
    });
    if (bonesByName.LeftShoulder) bonesByName.LeftShoulder.rotation.set(0.04, 0.06, -0.42);
    if (bonesByName.RightShoulder) bonesByName.RightShoulder.rotation.set(0.04, -0.06, 0.42);
    if (bonesByName.LeftElbow) bonesByName.LeftElbow.rotation.set(-0.18, 0.12, -0.08);
    if (bonesByName.RightElbow) bonesByName.RightElbow.rotation.set(-0.18, -0.12, 0.08);
    if (bonesByName.Head) bonesByName.Head.rotation.set(-0.04, 0.05, 0);

    model.updateMatrixWorld(true);
    let box = new T.Box3().setFromObject(model, true);
    const rawSize = box.getSize(new T.Vector3());
    model.scale.multiplyScalar(1.74 / Math.max(0.01, rawSize.y));
    model.updateMatrixWorld(true);
    box = new T.Box3().setFromObject(model, true);
    const center = box.getCenter(new T.Vector3());
    model.position.add(new T.Vector3(-center.x, -box.min.y, -center.z));
    root.updateMatrixWorld(true);

    const eyeWorld = new T.Vector3(0, 1.59, 0.09);
    if (bonesByName.EyeAnchor) {
      bonesByName.EyeAnchor.getWorldPosition(eyeWorld);
      root.worldToLocal(eyeWorld);
    }

    const diverUniforms = {
      finTint: { value: new T.Color(0x62d2e3) },
      finStrength: { value: 0.55 },
      maskTint: { value: new T.Color(0x8be8f5) },
      maskStrength: { value: 0.42 },
      eyePos: { value: eyeWorld.clone() },
    };
    const oldDiverMats = new Set();
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const nextMats = mats.map((old) => {
        oldDiverMats.add(old);
        const m = old.clone();
        m.onBeforeCompile = (sh) => {
          sh.uniforms.finTint = diverUniforms.finTint;
          sh.uniforms.finStrength = diverUniforms.finStrength;
          sh.uniforms.maskTint = diverUniforms.maskTint;
          sh.uniforms.maskStrength = diverUniforms.maskStrength;
          sh.uniforms.eyePos = diverUniforms.eyePos;
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vDiverLocalPos;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvDiverLocalPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vDiverLocalPos;\nuniform vec3 finTint;\nuniform float finStrength;\nuniform vec3 maskTint;\nuniform float maskStrength;\nuniform vec3 eyePos;')
            .replace(
              '#include <map_fragment>',
              `#include <map_fragment>
              float finMask = (1.0 - smoothstep(0.055, 0.145, vDiverLocalPos.y)) * smoothstep(-0.02, 0.09, vDiverLocalPos.z);
              diffuseColor.rgb = mix(diffuseColor.rgb, finTint * (0.45 + dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)) * 0.85), finMask * finStrength);
              float lensY = (1.0 - smoothstep(0.026, 0.044, abs(vDiverLocalPos.y - (eyePos.y - 0.004))));
              float lensX = (1.0 - smoothstep(0.055, 0.078, abs(vDiverLocalPos.x - eyePos.x)));
              float lensZ = smoothstep(eyePos.z - 0.025, eyePos.z + 0.008, vDiverLocalPos.z);
              float maskRegion = lensY * lensX * lensZ;
              diffuseColor.rgb = mix(diffuseColor.rgb, maskTint * (0.52 + dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2)) * 0.72), maskRegion * maskStrength);`,
            );
        };
        m.customProgramCacheKey = () => 'mocklife-dive-fin-mask-tint-v2';
        return m;
      });
      o.material = Array.isArray(o.material) ? nextMats : nextMats[0];
    });
    oldDiverMats.forEach((m) => m.dispose?.());

    camPropGroup = new T.Group();
    const housingMat = new T.MeshStandardMaterial({ color: 0x1d242b, roughness: 0.34, metalness: 0.72 });
    const lensMat = new T.MeshStandardMaterial({ color: 0x1c3a47, roughness: 0.08, metalness: 0.92, emissive: 0x0d2833, emissiveIntensity: 0.38 });
    const trimMat = new T.MeshStandardMaterial({ color: 0xc9ab6e, roughness: 0.32, metalness: 0.82 });
    const bodyMesh = new T.Mesh(new T.BoxGeometry(0.118, 0.078, 0.064), housingMat);
    const gripL = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.102, 12), housingMat);
    gripL.position.set(-0.074, 0.004, 0);
    const gripR = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.102, 12), housingMat);
    gripR.position.set(0.074, 0.004, 0);
    const domeRing = new T.Mesh(new T.TorusGeometry(0.029, 0.004, 10, 24), trimMat);
    domeRing.position.z = 0.035;
    const lensMesh = new T.Mesh(new T.CylinderGeometry(0.026, 0.029, 0.040, 20), lensMat);
    lensMesh.rotation.x = Math.PI / 2;
    lensMesh.position.z = 0.045;
    camPropGroup.add(bodyMesh, gripL, gripR, domeRing, lensMesh);
    camPropGroup.position.set(-0.18, 0.98, 0.15);
    camPropGroup.rotation.set(-0.04, -0.20, 0.05);
    root.add(camPropGroup);

    const ring = new T.Mesh(
      new T.RingGeometry(0.44, 0.46, 64),
      new T.MeshBasicMaterial({ color: 0xc8a464, transparent: true, opacity: 0.28, side: T.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    scene.add(ring);

    scene.add(new T.HemisphereLight(0xdff8ff, 0x1a4a5a, 2.85));
    const key = new T.DirectionalLight(0xfff6e5, 2.75);
    key.position.set(-1.8, 4.8, 3.0);
    scene.add(key);
    const aquaRim = new T.DirectionalLight(0x7be3f2, 1.85);
    aquaRim.position.set(2.6, 2.6, -2.2);
    scene.add(aquaRim);

    camera = new T.PerspectiveCamera(32, 1, 0.05, 20);
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x0a0c0f, 0);
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const canvas = renderer.domElement;
    canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:pan-y;outline:none;';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', '三维潜水分身预览，左右拖动旋转');
    host.append(canvas);
    host.dataset.state = 'ready';

    function applyLoadoutVisuals() {
      if (camPropGroup) {
        camPropGroup.visible = currentLoadout.camera !== false;
      }
      const isTinted = currentLoadout.mask === 'tinted';
      diverUniforms.maskTint.value.setHex(isTinted ? 0xebba63 : 0x8be8f5);
      diverUniforms.maskStrength.value = isTinted ? 0.68 : 0.36;
      aquaRim.color.setHex(isTinted ? 0xf2cb82 : 0x7be3f2);
      const isCruiseFins = currentLoadout.fins === 'cruise';
      for (const boneKey of ['LeftToe', 'RightToe']) {
        if (bonesByName[boneKey]) {
          bonesByName[boneKey].scale.set(isCruiseFins ? 1.06 : 0.94, 1, isCruiseFins ? 1.38 : 0.88);
        }
      }
      diverUniforms.finTint.value.setHex(isCruiseFins ? 0xe8cf9b : 0x5dd4e6);
      diverUniforms.finStrength.value = isCruiseFins ? 0.72 : 0.56;
      const tintColor = isTinted ? 0xd8b56c : 0x8be4f0;
      ring.material.color.setHex(isCruiseFins ? 0xe8cf9b : tintColor);
    }

    function applySlotFraming(slotId) {
      activeSlot = slotId || 'mask';
      if (activeSlot === 'mask') targetYaw = -0.22;
      else if (activeSlot === 'fins') targetYaw = -0.38;
      else targetYaw = 0.28;
    }

    applyLoadoutVisuals();
    applySlotFraming(activeSlot);

    let dragging = false;
    let pointerId = null;
    let lastX = 0;
    listen(canvas, 'pointerdown', (e) => {
      if (e.button > 0) return;
      dragging = true;
      pointerId = e.pointerId;
      lastX = e.clientX;
      try { canvas.setPointerCapture(pointerId); } catch {}
    });
    listen(canvas, 'pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      yaw += dx * 0.012;
      targetYaw = yaw;
      scheduleFrame();
    });
    const endDrag = () => {
      if (pointerId !== null) {
        try { canvas.releasePointerCapture(pointerId); } catch {}
      }
      dragging = false;
      pointerId = null;
    };
    listen(canvas, 'pointerup', endDrag);
    listen(canvas, 'pointercancel', endDrag);

    let lastClock = performance.now();
    function renderFrame(now = performance.now()) {
      raf = 0;
      if (destroyed || !renderer || !host.isConnected) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastClock) / 1000));
      lastClock = now;
      const rect = host.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.85);
      renderer.setDrawingBufferSize(w, h, dpr);
      camera.aspect = w / h;

      const diff = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
      if (!dragging && Math.abs(diff) > 0.004) {
        yaw += diff * Math.min(1, dt * 9);
      }

      if (activeSlot === 'full') {
        camera.position.set(0.06, 0.92, 3.55);
        camera.lookAt(0, 0.85, 0.02);
      } else if (activeSlot === 'mask') {
        camera.position.set(0.02, 1.42, 1.82);
        camera.lookAt(0, 1.32, 0.02);
      } else if (activeSlot === 'fins') {
        camera.position.set(0.06, 0.36, 1.28);
        camera.lookAt(0, 0.11, 0.06);
      } else {
        camera.position.set(-0.10, 1.26, 2.32);
        camera.lookAt(-0.04, 1.16, 0.02);
      }
      camera.updateProjectionMatrix();
      root.rotation.y = yaw;
      renderer.render(scene, camera);

      if (!dragging && Math.abs(diff) > 0.004) {
        scheduleFrame();
      }
    }

    function scheduleFrame() {
      if (!destroyed && !raf) raf = requestAnimationFrame(renderFrame);
    }

    resizeObs = typeof ResizeObserver === 'function' ? new ResizeObserver(scheduleFrame) : null;
    resizeObs?.observe(host);
    scheduleFrame();

    return {
      setLoadout(next) {
        currentLoadout = { ...(next || {}) };
        applyLoadoutVisuals();
        scheduleFrame();
      },
      focusSlot(slotId) {
        applySlotFraming(slotId);
        scheduleFrame();
      },
      destroy: cleanup,
    };
  } catch {
    cleanup();
    return null;
  }
}

export function openWardrobeSheet({
  kind = 'alpine',
  allowKitSwitch = true,
  storage,
  onConfirmDepart,
  onSaveOnly,
  onClose,
} = {}) {
  const scope = createDisposableScope();
  const profile = storage.loadProfile();
  let currentKind = kind === 'dive' ? 'dive' : 'alpine';
  let draftProfile = structuredClone(profile);
  let activeSlot = currentKind === 'alpine' ? 'shell' : 'mask';
  let avatarCtrl = null;
  let avatarMounting = false;

  const backdrop = document.createElement('div');
  backdrop.className = 'v3-atelier-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', currentKind === 'dive' ? '潜水行前试衣' : '高海拔行前试衣');

  function destroyAvatar() {
    avatarCtrl?.destroy?.();
    avatarCtrl = null;
    avatarMounting = false;
  }

  function close() {
    document.body.classList.remove('v3-overlay-atelier-open');
    destroyAvatar();
    scope.dispose();
    backdrop.remove();
    onClose?.();
  }

  function renderTopBarHtml() {
    const kitTabs = allowKitSwitch
      ? `
        <div class="v3-avatar-look-switch v3-atelier-kit-switch" role="tablist" aria-label="切换装备主题">
          <button type="button" class="v3-avatar-look-pill${currentKind === 'alpine' ? ' is-active' : ''}" data-switch-kit="alpine" role="tab" aria-selected="${currentKind === 'alpine'}">远征装</button>
          <button type="button" class="v3-avatar-look-pill${currentKind === 'dive' ? ' is-active' : ''}" data-switch-kit="dive" role="tab" aria-selected="${currentKind === 'dive'}">潜游装</button>
        </div>
      `
      : `<span class="v3-atelier-title">${currentKind === 'dive' ? '潜游试衣间' : '远征试衣间'}</span>`;

    const seasonCtrl = currentKind === 'alpine'
      ? `
        <button type="button" class="v3-atelier-season-pill${draftProfile.everestVariant === 'winter' ? ' is-winter' : ''}" data-season="${draftProfile.everestVariant === 'winter' ? 'summer' : 'winter'}" aria-pressed="${draftProfile.everestVariant === 'winter'}">
          ${draftProfile.everestVariant === 'winter' ? '顶峰冬季 -46°C' : '顶峰夏季 -28°C'}
        </button>
      `
      : `<span style="width:38px"></span>`;

    return `
      <header class="v3-atelier-topbar">
        <button type="button" class="v3-atelier-close-btn" data-close aria-label="收起试衣间">${icon('back', 18)}</button>
        ${kitTabs}
        ${seasonCtrl}
      </header>
    `;
  }

  function renderAtelierFooterHtml(departDisabled = false, departIconName = 'cube3d') {
    const showSaveBtn = typeof onSaveOnly === 'function';
    const showDepartBtn = typeof onConfirmDepart === 'function';
    if (showSaveBtn && showDepartBtn) {
      return `
        <button type="button" class="v3-atelier-save-btn" data-save-only ${departDisabled ? 'disabled' : ''}>保存穿搭</button>
        <button type="button" class="v3-atelier-depart-btn" data-confirm-depart ${departDisabled ? 'disabled' : ''}>
          ${icon(departIconName, 15)}
          <span>穿这套出发</span>
        </button>
      `;
    }
    if (showSaveBtn) {
      return `
        <button type="button" class="v3-atelier-depart-btn" data-save-only ${departDisabled ? 'disabled' : ''}>
          <span>保存当前穿搭</span>
        </button>
      `;
    }
    return `
      <button type="button" class="v3-atelier-depart-btn" data-confirm-depart ${departDisabled ? 'disabled' : ''}>
        ${icon(departIconName, 15)}
        <span>穿这套出发</span>
      </button>
    `;
  }

  function renderAtelierStructure() {
    destroyAvatar();
    backdrop.setAttribute('aria-label', currentKind === 'dive' ? '潜水行前试衣' : '高海拔行前试衣');
    backdrop.innerHTML = `
      <div class="v3-atelier-stage-wrap">
        ${renderTopBarHtml()}
        <div class="ml-avatar-stage v3-atelier-stage" ${currentKind === 'dive' ? 'data-dive-avatar' : 'data-wardrobe-avatar'} aria-label="可旋转三维穿搭分身"></div>
        <div class="v3-atelier-telemetry" data-atelier-telemetry></div>
      </div>
      <div class="v3-atelier-tray">
        <div class="v3-atelier-tray-scroll" data-atelier-tray-body></div>
        <footer class="v3-atelier-footer" data-atelier-footer></footer>
      </div>
    `;
  }

  function updateAlpinePanels({ inspectActiveSlot = false } = {}) {
    const info = describeAlpineLoadout(draftProfile);
    const currentSlots = info.loadout.slots;
    const slotItems = Object.values(ALPINE_ITEMS).filter((item) => item.slotId === activeSlot);
    const sensory = buildSensoryPhrases('alpine', info, draftProfile);

    const seasonBtn = backdrop.querySelector('[data-season]');
    if (seasonBtn) {
      const isWinter = draftProfile.everestVariant === 'winter';
      seasonBtn.dataset.season = isWinter ? 'summer' : 'winter';
      seasonBtn.classList.toggle('is-winter', isWinter);
      seasonBtn.setAttribute('aria-pressed', String(isWinter));
      seasonBtn.textContent = isWinter ? '顶峰冬季 -46°C' : '顶峰夏季 -28°C';
    }

    const telEl = backdrop.querySelector('[data-atelier-telemetry]');
    if (telEl) {
      telEl.innerHTML = `
        <div class="v3-atelier-sensory-pill">${renderEtchedMetaLine(sensory)}</div>
        ${info.warnings.length ? `<span class="v3-atelier-warn-pill">${esc(info.warnings[0])}</span>` : ''}
      `;
    }

    const trayBody = backdrop.querySelector('[data-atelier-tray-body]');
    if (trayBody) {
      trayBody.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
          ${renderNakedTabRail({
            items: ALPINE_SLOTS.map((s) => ({
              id: s.id,
              label: s.label,
              attrs: `data-slot="${esc(s.id)}"`,
            })),
            activeId: activeSlot,
            className: 'has-baseline',
          })}
        </div>
        <div class="v3-atelier-swatches" role="radiogroup" aria-label="当前部位装备选项">
          ${slotItems.map((item, idx) => {
            const selected = currentSlots[activeSlot] === item.id;
            const avail = info.evaluation.itemAvailability[item.id];
            const color = pickSwatchColor(activeSlot, idx, item.id);
            if (!avail?.allowed) {
              return `
                <label class="v3-atelier-swatch is-locked" data-unlock-pro-profile="${esc(item.id)}" aria-pressed="false" tabindex="0">
                  <input type="radio" name="v3-alpine-swatch" class="v3-sr-only" tabindex="-1">
                  <span class="v3-swatch-head">
                    <span class="v3-swatch-dot" style="background:${color}"></span>
                    <strong>${esc(item.name)}</strong>
                  </span>
                  <small style="color:var(--v3-warn)">点按切至进阶体能即可穿戴</small>
                </label>
              `;
            }
            return `
              <label class="v3-atelier-swatch" data-item="${esc(item.id)}" aria-pressed="${selected}" tabindex="0">
                <input type="radio" name="v3-alpine-swatch" class="v3-sr-only" ${selected ? 'checked' : ''} tabindex="-1">
                <span class="v3-swatch-head">
                  <span class="v3-swatch-dot" style="background:${color}"></span>
                  <strong>${esc(item.name)}</strong>
                  ${selected ? `<span class="v3-atelier-check" aria-hidden="true">${icon('check', 13)}</span>` : ''}
                </span>
                <small>${esc(item.benefit)}</small>
              </label>
            `;
          }).join('')}
        </div>
      `;
    }

    const footerEl = backdrop.querySelector('[data-atelier-footer]');
    if (footerEl) {
      footerEl.innerHTML = renderAtelierFooterHtml(!info.allowed, 'cube3d');
    }

    if (avatarCtrl) {
      avatarCtrl.focusSlot?.(activeSlot);
      avatarCtrl.setLoadout?.(info.loadout);
      if (inspectActiveSlot && (activeSlot === 'iceTool' || activeSlot === 'oxygen' || activeSlot === 'footwear')) {
        avatarCtrl.inspectSlot?.(activeSlot);
      } else if (inspectActiveSlot) {
        avatarCtrl.inspectSlot?.(null);
      }
    } else if (!avatarMounting) {
      const stage = backdrop.querySelector('[data-wardrobe-avatar]');
      if (stage) {
        avatarMounting = true;
        import('../../avatar-viewer.mjs')
          .then(({ mountAvatar }) => {
            if (scope.disposed || currentKind !== 'alpine' || !stage.isConnected) return null;
            const latest = describeAlpineLoadout(draftProfile);
            return mountAvatar(stage, {
              theme: 'expedition',
              loadout: latest.loadout,
            });
          })
          .then((ctrl) => {
            if (ctrl && !scope.disposed && currentKind === 'alpine') {
              avatarCtrl = ctrl;
              avatarCtrl.focusSlot?.(activeSlot);
              if (activeSlot === 'iceTool' || activeSlot === 'oxygen' || activeSlot === 'footwear') {
                avatarCtrl.inspectSlot?.(activeSlot);
              }
            } else {
              ctrl?.destroy?.();
            }
          })
          .catch(() => {})
          .finally(() => {
            avatarMounting = false;
          });
      }
    }
  }

  function updateDivePanels() {
    const info = describeDiveLoadout(draftProfile.diveLoadout);
    const activeSchemaSlot = DIVE_KIT_SCHEMA.slots.find((s) => s.id === activeSlot) || DIVE_KIT_SCHEMA.slots[0];
    activeSlot = activeSchemaSlot.id;
    const sensory = buildSensoryPhrases('dive', info, draftProfile);

    const telEl = backdrop.querySelector('[data-atelier-telemetry]');
    if (telEl) {
      telEl.innerHTML = `<div class="v3-atelier-sensory-pill">${renderEtchedMetaLine(sensory)}</div>`;
    }

    const trayBody = backdrop.querySelector('[data-atelier-tray-body]');
    if (trayBody) {
      trayBody.innerHTML = `
        ${renderNakedTabRail({
          items: DIVE_KIT_SCHEMA.slots.map((s) => ({
            id: s.id,
            label: s.label,
            attrs: `data-dive-tab="${esc(s.id)}"`,
          })),
          activeId: activeSlot,
          className: 'has-baseline',
        })}
        <div class="v3-atelier-swatches" role="radiogroup" aria-label="当前潜游装备选项">
          ${activeSchemaSlot.options.map((opt, idx) => {
            const curVal = draftProfile.diveLoadout?.[activeSchemaSlot.id] ?? (activeSchemaSlot.id === 'camera' ? true : activeSchemaSlot.options[0].id);
            const selected = curVal === opt.id;
            const color = pickSwatchColor(activeSchemaSlot.id, idx);
            return `
              <label class="v3-atelier-swatch" data-dive-slot="${esc(activeSchemaSlot.id)}" data-dive-val="${String(opt.id)}" aria-pressed="${selected}" tabindex="0">
                <input type="radio" name="v3-dive-swatch" class="v3-sr-only" ${selected ? 'checked' : ''} tabindex="-1">
                <span class="v3-swatch-head">
                  <span class="v3-swatch-dot" style="background:${color}"></span>
                  <strong>${esc(opt.name)}</strong>
                  ${selected ? `<span class="v3-atelier-check" aria-hidden="true">${icon('check', 13)}</span>` : ''}
                </span>
                <small>${esc(opt.summary)}</small>
              </label>
            `;
          }).join('')}
        </div>
      `;
    }

    const footerEl = backdrop.querySelector('[data-atelier-footer]');
    if (footerEl) {
      footerEl.innerHTML = renderAtelierFooterHtml(false, 'waves');
    }

    if (avatarCtrl) {
      avatarCtrl.focusSlot?.(activeSlot);
      avatarCtrl.setLoadout?.(info.loadout);
    } else if (!avatarMounting) {
      const stage = backdrop.querySelector('[data-dive-avatar]');
      if (stage) {
        avatarMounting = true;
        mountDiveAvatarPreview(stage, { loadout: info.loadout, focusSlot: activeSlot })
          .then((ctrl) => {
            if (ctrl && !scope.disposed && currentKind === 'dive') {
              avatarCtrl = ctrl;
            } else {
              ctrl?.destroy?.();
            }
          })
          .finally(() => {
            avatarMounting = false;
          });
      }
    }
  }

  scope.listen(backdrop, 'keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const swatch = e.target.closest?.('.v3-atelier-swatch');
    if (swatch) {
      e.preventDefault();
      swatch.click();
    }
  });

  scope.listen(backdrop, 'click', (e) => {
    if (e.target.closest('[data-close]')) {
      close();
      return;
    }
    const switchBtn = e.target.closest('[data-switch-kit]');
    if (switchBtn) {
      const nextKind = switchBtn.dataset.switchKit === 'dive' ? 'dive' : 'alpine';
      if (nextKind !== currentKind) {
        currentKind = nextKind;
        activeSlot = currentKind === 'alpine' ? 'shell' : 'mask';
        renderAtelierStructure();
        if (currentKind === 'dive') updateDivePanels();
        else updateAlpinePanels({ inspectActiveSlot: false });
      }
      return;
    }
    const unlockBtn = e.target.closest('[data-unlock-pro-profile]');
    if (unlockBtn) {
      const targetItemId = unlockBtn.dataset.unlockProProfile;
      draftProfile.bodyId = 'endurance';
      draftProfile.techniqueId = 'practiced';
      if (targetItemId && ALPINE_ITEMS[targetItemId]) {
        const info = describeAlpineLoadout(draftProfile);
        const slotId = ALPINE_ITEMS[targetItemId].slotId;
        draftProfile.everestLoadout = {
          id: 'custom',
          name: '自选远征方案',
          slots: { ...info.loadout.slots, [slotId]: targetItemId },
        };
      }
      showToast('已切换进阶体能并换上该装备');
      updateAlpinePanels({ inspectActiveSlot: true });
      return;
    }
    const seasonBtn = e.target.closest('[data-season]');
    if (seasonBtn) {
      draftProfile.everestVariant = seasonBtn.dataset.season;
      updateAlpinePanels({ inspectActiveSlot: false });
      return;
    }
    const slotBtn = e.target.closest('[data-slot]');
    if (slotBtn) {
      activeSlot = slotBtn.dataset.slot;
      updateAlpinePanels({ inspectActiveSlot: true });
      return;
    }
    const itemBtn = e.target.closest('[data-item]');
    if (itemBtn && !itemBtn.disabled) {
      const info = describeAlpineLoadout(draftProfile);
      const nextSlots = { ...info.loadout.slots, [activeSlot]: itemBtn.dataset.item };
      draftProfile.everestLoadout = {
        id: 'custom',
        name: '自选远征方案',
        slots: nextSlots,
      };
      updateAlpinePanels({ inspectActiveSlot: false });
      return;
    }
    const diveTabBtn = e.target.closest('[data-dive-tab]');
    if (diveTabBtn) {
      activeSlot = diveTabBtn.dataset.diveTab;
      updateDivePanels();
      return;
    }
    const diveBtn = e.target.closest('[data-dive-slot]');
    if (diveBtn) {
      const sId = diveBtn.dataset.diveSlot;
      const rawVal = diveBtn.dataset.diveVal;
      const val = rawVal === 'true' ? true : rawVal === 'false' ? false : rawVal;
      draftProfile.diveLoadout = { ...draftProfile.diveLoadout, [sId]: val };
      updateDivePanels();
      return;
    }
    if (e.target.closest('[data-save-only]')) {
      storage.saveProfile(draftProfile);
      showToast('已保存当前穿搭');
      onSaveOnly?.(draftProfile, currentKind);
      close();
      return;
    }
    if (e.target.closest('[data-confirm-depart]')) {
      storage.saveProfile(draftProfile);
      const snapshot = currentKind === 'alpine' ? describeAlpineLoadout(draftProfile).loadout : draftProfile.diveLoadout;
      const selectedKind = currentKind;
      close();
      onConfirmDepart?.(snapshot, draftProfile, selectedKind);
    }
  });

  scope.listen(window, 'keydown', (e) => {
    if (document.querySelector('.ml-lightbox')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    }
  }, { capture: true });

  document.body.append(backdrop);
  document.body.classList.add('v3-overlay-atelier-open');
  renderAtelierStructure();
  if (currentKind === 'dive') {
    updateDivePanels();
  } else {
    updateAlpinePanels({ inspectActiveSlot: false });
  }
  return { close };
}
