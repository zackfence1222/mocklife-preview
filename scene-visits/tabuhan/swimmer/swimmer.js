// Locomotion for the registered, Z-up Tabuhan reef. Distances are metres.
const modelURL = new URL('./meshy-diver-rigged.glb', import.meta.url).href;
const strokeURL = new URL('./swim-stroke.json', import.meta.url).href;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const signedAngle = x => Math.atan2(Math.sin(x), Math.cos(x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export async function createSwimmer(THREE, options = {}) {
  const Loader = options.GLTFLoader || (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader;
  const loader = typeof Loader === 'function' ? new Loader() : Loader;
  const [gltf, strokeClip] = await Promise.all([
    loader.loadAsync(options.modelUrl || modelURL),
    fetch(strokeURL).then(response => {
      if (!response.ok) throw new Error('Meshy swim clip could not be loaded.');
      return response.json();
    }),
  ]);
  const root = new THREE.Group();
  const mount = new THREE.Group();
  root.name = 'Swimming diver';
  mount.rotation.order = 'YXZ';
  root.add(mount);
  mount.add(gltf.scene);
  const body = gltf.scene.getObjectByName('DiverBody');
  const eye = gltf.scene.getObjectByName('EyeAnchor');
  const neck = gltf.scene.getObjectByName('Head');
  const arms = ['Left', 'Right'].map(name => ({
    joints: ['Shoulder', 'Elbow', 'Wrist'].map(joint => gltf.scene.getObjectByName(name + joint)),
    tracks: strokeClip.arms[name]?.rotations,
  }));
  if (!body || !eye || !neck || !arms.every(arm => arm.joints.every(Boolean) && arm.tracks)) {
    throw new Error('The diving rig is missing required joints.');
  }
  gltf.scene.traverse(obj => {
    if (obj.isMesh) {
      obj.frustumCulled = false;
      obj.receiveShadow = true;
      obj.castShadow = true;
    }
  });
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const clips = new Map(gltf.animations.map(clip => {
    const action = mixer.clipAction(clip);
    action.play();
    action.paused = true;
    return [clip.name, action];
  }));
  const actionNames = ['Hover', 'Cruise', 'TurnLeft', 'TurnRight', 'Ascend', 'Descend','Glide'];
  if (!actionNames.every(name => clips.has(name))) throw new Error('Incomplete diving motion library');
  const up = new THREE.Vector3(0, 0, 1);
  const left = new THREE.Vector3(), heading = new THREE.Vector3(), eyeOffset = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const toRad = Math.PI / 180;
  let yaw, phase = 0.07, effort = 0, vertical = 0, steering = 0, elevation = 0, elapsed = 0;
  let glide = 0, previousSpeed = 0, strokeFrame = strokeClip.restFrame;
  let prevOverrides = [];
  let debug = {};
  const strokeQ = new THREE.Quaternion(), nextStrokeQ = new THREE.Quaternion();

  function record(bone) {
    // Restore the sampled pose before every mixer evaluation, including paused/repeated time values.
    prevOverrides.push([bone, bone.quaternion.clone()]);
  }

  function animateArms(activity) {
    const frame = Math.floor(strokeFrame);
    const next = (frame + 1) % strokeClip.frames;
    const mix = strokeFrame - frame;
    const amount = (.32 + .68 * activity) * (1 - .36 * glide);
    for (const { joints, tracks } of arms) {
      for (let i = 0; i < joints.length; i++) {
        const track = tracks[i], joint = joints[i];
        record(joint);
        strokeQ.fromArray(track, frame * 4).normalize();
        nextStrokeQ.fromArray(track, next * 4).normalize();
        joint.quaternion.fromArray(track, strokeClip.restFrame * 4).normalize();
        joint.quaternion.slerp(strokeQ.slerp(nextStrokeQ, mix), amount);
      }
    }
  }

  function update(dt, state) {
    if (!state || !state.eye || !state.forward) return;
    dt = clamp(Number(dt) || 0, 0, .09);
    elapsed += dt;
    for (const [bone, rotation] of prevOverrides) bone.quaternion.copy(rotation);
    prevOverrides = [];
    const forward = state.forward;
    const horiz = Math.hypot(forward.x, forward.y);
    const aim = horiz > .01 ? Math.atan2(forward.y, forward.x) : (yaw ?? 0);
    if (yaw === undefined) yaw = state.travelYaw ?? aim;
    const speed = Math.abs(state.speed || 0);
    const release = dt > .0001 && speed > .055 && (speed - previousSpeed) / dt < -.22;
    const glideTarget = release ? Math.min(.92, Math.max(glide, effort)) : 0;
    glide += (glideTarget - glide) * (1 - Math.exp(-dt * (release ? 6.5 : 1.35)));
    previousSpeed = speed;
    effort += (smooth(.025, 1.1, speed) - effort) * (1 - Math.exp(-dt * 3.0));
    vertical += (clamp((state.verticalSpeed || 0) / .53, -1, 1) - vertical) * (1 - Math.exp(-dt * 2.8));
    const gap = signedAngle((state.travelYaw ?? aim) - yaw);
    const follow = .49 + 2.4 * effort + .9 * smooth(.35, 1.05, Math.abs(gap));
    const bodyTurn = clamp(gap * follow, -1.02 - .7 * effort, 1.02 + .7 * effort);
    yaw += bodyTurn * dt;
    const turning = clamp(.70 * bodyTurn + .48 * (state.turnRate || 0), -1, 1);
    steering += (turning - steering) * (1 - Math.exp(-dt * 3.6));
    const pitch = Math.atan2(forward.z, Math.max(.01, horiz));
    elevation += (clamp(pitch, -1.16, .85) - elevation) * (1 - Math.exp(-dt * 2.1));
    const cadence = (.84 + .22 * effort + .065 * Math.abs(vertical)) / 5.2;
    phase = (phase + dt * cadence) % 1;
    const activity = clamp(Math.max(effort, Math.abs(vertical) * .78, Math.abs(steering) * .48), 0, 1);
    strokeFrame = (strokeFrame + dt * strokeClip.fps * (.58 + .42 * activity)) % strokeClip.frames;
    const turnShare = .73 * Math.abs(steering), verticalShare = .86 * Math.abs(vertical);
    const free = 1 / Math.max(1, turnShare + verticalShare);
    const tw = turnShare * free * activity, vw = verticalShare * free * activity;
    const weights = [1 - activity, activity - tw - vw, steering > 0 ? tw : 0,
                     steering < 0 ? tw : 0, vertical > 0 ? vw : 0, vertical < 0 ? vw : 0];
    for (let i=0;i<weights.length;i++) weights[i]*=1-glide;
    weights.push(glide);
    for (let i = 0; i < actionNames.length; i++) {
      const action = clips.get(actionNames[i]);
      action.time = phase * action.getClip().duration;
      action.setEffectiveWeight(Math.max(0, weights[i]));
    }
    mixer.update(0);
    root.position.copy(state.eye);
    heading.set(Math.cos(yaw), Math.sin(yaw), 0);
    left.crossVectors(up, heading);
    root.quaternion.setFromRotationMatrix(basis.makeBasis(left, up, heading));
    const bank = -steering * (4.5 + 5.5 * effort) + (.3 + .40 * effort) * Math.sin(2 * Math.PI * phase);
    const trim = 78 + 6 * effort - 16 * Math.max(0, vertical) + 13 * Math.max(0, -vertical);
    mount.position.set(0, 0, 0);
    mount.rotation.set(trim * toRad, 0, bank * toRad, 'YXZ');
    record(neck);
    neck.rotateY(clamp(signedAngle(aim - yaw), -.66, .66) * .83);
    neck.rotateX(clamp(-elevation - .53, -.45, .38) * .68);
    root.updateMatrixWorld(true);
    eye.getWorldPosition(eyeOffset);
    root.worldToLocal(eyeOffset);
    mount.position.copy(eyeOffset).multiplyScalar(-1);
    // Both views share the same skeleton and motion. Hide the head/torso mesh
    // at the eye camera to keep it clear of the diver's mask and body.
    body.visible = !state.firstPerson;
    animateArms(activity);
    root.updateMatrixWorld(true);
    debug = { effort, vertical, steering, glide, phase, bodyHeading: yaw, bodyTrimDegrees: trim, elapsed };
  }

  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(gltf.scene);
    const materials = new Set(), geometries = new Set(), textures = new Set();
    gltf.scene.traverse(obj => {
      if (!obj.isMesh) return;
      geometries.add(obj.geometry);
      for (const material of [].concat(obj.material)) materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) {
      for (const property of Object.values(material)) if (property?.isTexture) textures.add(property);
      material.dispose();
    }
    for (const texture of textures) texture.dispose();
    root.removeFromParent();
  }
  return { root, update, dispose, get state() { return debug; } };
}
