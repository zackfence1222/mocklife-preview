import {
  ITEMS,
  PRESETS,
  createEquipmentSnapshot,
  evaluateEquipment,
} from "./gear/equipment.mjs";
import {
  createEquipmentAppearance,
  renderEquipmentSvg,
  renderLoadoutSvg,
} from "./gear/equipment-appearance.mjs";

export { createEquipmentSnapshot } from "./gear/equipment.mjs";

const defaultBody = { strength: 60, carryCapacityKg: 14 };
const defaultSkills = { iceTool: 1, fixedRope: 1 };
const appearances = new WeakMap();

export function equipClimber(three, root, loadout) {
  if (!root) return null;
  const snapshot = loadout == null ? null : createEquipmentSnapshot(loadout);
  let appearance = appearances.get(root);
  if (!snapshot && !appearance) return null;
  if (appearance && snapshot && Object.keys(snapshot.slots).every(
    (slot) => snapshot.slots[slot] === appearance.current?.slots[slot],
  )) return appearance;

  const bones = [];
  const skins = [];
  root.traverse((node) => {
    if (node.isBone) bones.push(node);
    if (node.isSkinnedMesh) skins.push(node);
  });
  if (!skins.length || !["Spine2", "LeftHand", "RightHand", "LeftFoot", "RightFoot"].every(
    (name) => bones.some((bone) => bone.name === name),
  )) return null;
  const pose = bones.map((bone) => ({
    bone,
    position: bone.position.clone(),
    rotation: bone.quaternion.clone(),
    scale: bone.scale.clone(),
  }));
  try {
    adoptBindPose(root, skins);
    appearance ??= createEquipmentAppearance(three, { root, model: root });
    appearance.setLoadout(snapshot);
    appearances.set(root, appearance);
    fitMountedSoles(three, root);
    return appearance;
  } finally {
    for (const { bone, position, rotation, scale } of pose) {
      bone.position.copy(position);
      bone.quaternion.copy(rotation);
      bone.scale.copy(scale);
    }
    root.updateMatrixWorld(true);
    skins.forEach((skin) => skin.skeleton.update());
  }
}

function adoptBindPose(root, skins) {
  root.updateMatrixWorld(true);
  const bound = new Set();
  for (const skin of skins) {
    const skeleton = skin.skeleton;
    const target = skin.bindMatrix.clone().premultiply(root.matrixWorld);
    const world = new Map(skeleton.bones.map((bone, index) => [
      bone,
      target.clone().multiply(skeleton.boneInverses[index].clone().invert()),
    ]));
    for (const bone of skeleton.bones) {
      if (bound.has(bone)) continue;
      bound.add(bone);
      const parentWorld = world.get(bone.parent) ?? bone.parent?.matrixWorld;
      const matrix = world.get(bone).clone();
      if (parentWorld) matrix.premultiply(parentWorld.clone().invert());
      matrix.decompose(bone.position, bone.quaternion, bone.scale);
    }
  }
  root.updateMatrixWorld(true);
}

function fitMountedSoles(three, root) {
  const support = { Left: Infinity, Right: Infinity };
  const point = new three.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    mesh.skeleton.update();
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    const sides = mesh.skeleton.bones.map((bone) => {
      return /^(Left|Right)(?:Foot|Toe)/.exec(bone.name)?.[1];
    });
    for (let vertex = 0; vertex < skinIndex.count; vertex++) {
      for (const side of ["Left", "Right"]) {
        let weight = 0;
        for (let joint = 0; joint < 4; joint++) {
          if (sides[skinIndex.getComponent(vertex, joint)] === side) {
            weight += skinWeight.getComponent(vertex, joint);
          }
        }
        if (weight > 0.5) {
          mesh.getVertexPosition(vertex, point).applyMatrix4(mesh.matrixWorld);
          support[side] = Math.min(support[side], point.y);
        }
      }
    }
  });
  for (const side of ["Left", "Right"]) {
    if (!Number.isFinite(support[side])) continue;
    const foot = root.getObjectByName(side + "Foot");
    for (const attachment of foot.children) {
      if (attachment.userData.appearanceSlot !== "footwear") continue;
      const low = new three.Box3().setFromObject(attachment, true).min.y;
      attachment.getWorldPosition(point);
      point.y += Math.max(0, support[side] - low);
      attachment.position.copy(foot.worldToLocal(point));
    }
  }
}

export function mountWardrobe(container, {
  loadout = "warm",
  onChange = () => {},
  onDepart = () => {},
  onClose,
  body = defaultBody,
  skills = defaultSkills,
} = {}) {
  let selected = loadout;
  let activeSlot = "shell";
  let report;
  container.classList.add("wardrobe");
  container.innerHTML = `
    <header class="wardrobe-header">
      <h2>营地整备</h2>
      <details class="wardrobe-sets">
        <summary aria-label="整套装备方案">整套<span aria-hidden="true">⌄</span></summary>
        <div class="wardrobe-presets" aria-label="配装预设"></div>
      </details>
      ${onClose ? '<button type="button" data-wardrobe-close aria-label="收起装备">×</button>' : ""}
    </header>
    <div class="wardrobe-slots" aria-label="装备部位"></div>
    <div class="wardrobe-options" aria-label="试穿装备"></div>
    <p class="wardrobe-message" role="status"></p>
    <footer class="wardrobe-footer">
      <div class="wardrobe-stats" aria-live="polite"></div>
      <button type="button" data-wardrobe-depart>确认装备并出发</button>
    </footer>`;
  const presets = container.querySelector(".wardrobe-sets");
  const note = container.querySelector(".wardrobe-message");
  function update(notify) {
    report = evaluateEquipment(body, skills, selected, { sceneTags: ["alpine"] });
    selected = report.loadout;
    container.querySelector(".wardrobe-presets").innerHTML = Object.values(PRESETS).map((preset) => `
      <button type="button" data-wardrobe-preset="${preset.id}" aria-pressed="${selected.presetId === preset.id}">
        ${renderLoadoutSvg(createEquipmentSnapshot(preset.id))}<span>${preset.name}</span>
      </button>
    `).join("");
    const { weightKg, insulation, iceGripBonus, oxygenSeconds, climbEfficiency } = report.totals;
    const property = { shell: `保温 ${insulation}`, gloves: `保温 ${insulation}`,
      footwear: `冰面抓地 +${iceGripBonus}`, oxygen: `供氧 ${oxygenSeconds} 秒`,
      iceTool: `攀爬耗力 ×${climbEfficiency.toFixed(2)}` }[activeSlot];
    container.querySelector(".wardrobe-stats").innerHTML =
      `<strong>负重 ${weightKg.toFixed(2)} kg</strong><span>${property}</span>`;
    container.querySelector(".wardrobe-slots").innerHTML = report.availableSlots.map((slot) => `
      <button type="button" data-wardrobe-slot="${slot.id}" aria-pressed="${activeSlot === slot.id}" aria-label="${slot.name}">
        ${renderEquipmentSvg(selected.slots[slot.id])}<span>${slot.label}</span>
      </button>
    `).join("");
    container.querySelector(".wardrobe-options").innerHTML = report.availableItems
      .filter((item) => item.slotId === activeSlot)
      .map((item) => {
        const availability = report.itemAvailability[item.id];
        return `<button type="button" class="wardrobe-item" data-wardrobe-item="${item.id}" aria-label="${item.name}"
          aria-pressed="${selected.slots[activeSlot] === item.id}" ${availability.allowed ? "" : 'aria-disabled="true"'}>
          ${renderEquipmentSvg(item.id)}<span>${item.name}</span>
        </button>`;
      }).join("");
    note.textContent = [...report.blockers, ...report.warnings].map((warning) => warning.message).join(" ");
    container.querySelector("[data-wardrobe-depart]").disabled = !report.allowed;
    if (notify && report.allowed) onChange(createEquipmentSnapshot(selected));
  }
  function click(event) {
    const control = event.target.closest("button");
    if (!control || !container.contains(control)) return;
    const { wardrobePreset, wardrobeSlot, wardrobeItem } = control.dataset;
    if (Object.hasOwn(control.dataset, "wardrobeClose")) onClose?.();
    if (Object.hasOwn(control.dataset, "wardrobeDepart") && report.allowed) {
      onDepart(createEquipmentSnapshot(selected));
    }
    if (wardrobePreset) {
      selected = wardrobePreset;
      presets.open = false;
    }
    if (wardrobeSlot) activeSlot = wardrobeSlot;
    if (wardrobeItem && !report.itemAvailability[wardrobeItem].allowed) {
      note.textContent = report.itemAvailability[wardrobeItem].reasons.join(" ");
      return;
    }
    if (wardrobeItem) {
      const item = ITEMS[wardrobeItem];
      selected = { slots: { ...selected.slots, [item.slotId]: item.id } };
    }
    if (wardrobePreset || wardrobeSlot || wardrobeItem) {
      update(Boolean(wardrobePreset || wardrobeItem));
      const focus = wardrobePreset ? "preset" : wardrobeSlot ? "slot" : "item";
      const target = wardrobePreset ? presets.querySelector("summary")
        : container.querySelector(`[data-wardrobe-${focus}="${wardrobeSlot ?? wardrobeItem}"]`);
      target?.focus({ preventScroll: true });
    }
  }
  function keydown(event) {
    if (event.key === "Escape" && presets.open) {
      presets.open = false;
      presets.querySelector("summary").focus();
      return;
    }
    if (event.key === "Escape" && onClose) {
      event.preventDefault();
      onClose();
    }
  }
  container.addEventListener("click", click);
  container.addEventListener("keydown", keydown);
  update(false);
  return {
    get loadout() { return report.allowed ? createEquipmentSnapshot(selected) : null; },
    setLoadout(next) {
      presets.open = false;
      selected = next;
      update(false);
    },
    destroy() {
      container.removeEventListener("click", click);
      container.removeEventListener("keydown", keydown);
      container.replaceChildren();
    },
  };
}
