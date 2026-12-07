import * as T from "three";
import { moveGrounded, turnTowardHeading } from "../shared/ground-walk.js";
import { createCrownMotionBlend } from "./crown-motion-blend.js";

const firstGripZ = 4.02;
const anchorZ = 1.72;
const summitZ = -0.12;
const crestHalfWidth = 0.64;
const crestReach = 0.14;
const total = 5;
const stride = (firstGripZ - anchorZ) / total;
const pullSeconds = 1.04;
const sides = ["Left", "Right"];
// The load-bearing hip rises by these amounts between secure footholds.
const hipRise = [0, 0.045, 0.102, 0.164, 0.22, 0.278];

export function summitTracks(model) {
  const attribute =
    model.getObjectByName("Summit_Details").geometry.attributes.position;
  const original = attribute.array.slice();
  const ringSize = 8;
  const rings = attribute.count / (2 * ringSize);
  const sample = new T.Vector3();
  function center(ring, line) {
    const center = new T.Vector3();
    const first = (line * rings + ring) * ringSize;
    for (let i = 0; i < ringSize; i++)
      center.add(sample.fromArray(original, (first + i) * 3));
    return center.multiplyScalar(1 / ringSize);
  }
  // The tube's first vertex is offset from the cross-section centre.
  const origin = center(0, 0).z;
  const spacing = center(rings - 1, 0).z - origin;
  const pointAt = (z, line) => {
    const index = T.MathUtils.clamp(
      ((z - origin) / spacing) * (rings - 1),
      0,
      rings - 1,
    );
    const ring = Math.min(rings - 2, Math.floor(index));
    return center(ring, line).lerp(center(ring + 1, line), index - ring);
  };
  const affected = [[], []];
  const point = new T.Vector3();
  function movedCenter(ring,line) {
    const c = new T.Vector3();
    const first = (line * rings + ring) * ringSize;
    for (let i = 0; i < ringSize; i++) c.add(sample.fromBufferAttribute(attribute, first + i));
    return c.multiplyScalar(1 / ringSize);
  }
  return {
    pointAt,
    stationAt(z, line) {
      // Attach to a real rope cross-section. An apex between rings is otherwise
      // replaced by the straight mesh edge between its two neighbouring rings.
      const nearest = Math.round((z - origin) / spacing * (rings - 1));
      const ring = T.MathUtils.clamp(nearest, 1, rings - 2);
      return center(ring, line);
    },
    deform(pulls) {
      for (let line = 0; line < 2; line++) {
        const restore = affected[line];
        for (const ring of restore) {
          const offset = (line * rings + ring) * ringSize * 3;
          attribute.array.set(
            original.subarray(offset, offset + ringSize * 3),
            offset,
          );
        }
        restore.length = 0;
        const pull = pulls[line];
        if (!pull) continue;
        const upper = origin + Math.max(0, pull.z - origin - 5.2);
        const lower = pull.z + 5.6;
        const start = Math.max(
          1,
          Math.floor(((upper - origin) / spacing) * (rings - 1)),
        );
        const end = Math.min(
          rings - 2,
          Math.ceil(((lower - origin) / spacing) * (rings - 1)),
        );
        const topPoint = pointAt(upper, line);
        const bottomPoint = pointAt(lower, line);
        const grip = pointAt(pull.z, line);
        grip.x += pull.dx;
        grip.y += pull.dy;
        for (let ring = start; ring <= end; ring++) {
          const offset = (line * rings + ring) * ringSize * 3;
          const rest = center(ring, line);
          const before = rest.z < pull.z;
          const endPoint = before ? topPoint : bottomPoint;
          const legLength = before ? pull.z - upper : lower - pull.z;
          const along = Math.abs(rest.z - pull.z);
          const leg = 1 - T.MathUtils.clamp(along / legLength, 0, 1);
          const tension =
            T.MathUtils.smoothstep(leg, 0, before ? 0.14 : 0.72) * pull.load;
          point.lerpVectors(endPoint, grip, leg);
          if (before)
            point.y -= Math.min(0.12, legLength * 0.05) * 4 * leg * (1 - leg);
          const dx = (point.x - rest.x) * tension;
          const dy = Math.max(0, point.y - rest.y) * tension;
          for (let vertex = 0; vertex < ringSize; vertex++) {
            const index = offset + vertex * 3;
            attribute.array[index] = original[index] + dx;
            attribute.array[index + 1] = original[index + 1] + dy;
          }
          restore.push(ring);
        }
        // During a sliding hold the glove can fall between two tube rings.
        // Constrain the rendered segment, so it still passes through the hand.
        const index = T.MathUtils.clamp((pull.z - origin) / spacing * (rings - 1), 1, rings - 2.001);
        const lowerRing = Math.floor(index);
        const actual = movedCenter(lowerRing, line).lerp(movedCenter(lowerRing + 1, line), index - lowerRing);
        const adjust = grip.sub(actual);
        for (let ring = Math.max(start, lowerRing - 2); ring <= Math.min(end, lowerRing + 3); ring++) {
          const edge = Math.max(0, lowerRing - ring, ring - lowerRing - 1);
          const weight = 1 - T.MathUtils.smoothstep(edge, 0, 3);
          for (let vertex = 0; vertex < ringSize; vertex++) {
            const i = ((line * rings + ring) * ringSize + vertex) * 3;
            attribute.array[i] += adjust.x * weight;
            attribute.array[i + 1] += adjust.y * weight;
          }
        }
      }
      attribute.needsUpdate = true;
    },
  };
}

export function createCrownTraverse(
  { character, surface, canExplore, onFootstep, onRegrip },
  scene,
  rope,
  onProgress,
  onReached,
  arrived = false,
) {
  const ropeAt = rope.pointAt;
  const updateCharacter = createCrownMotionBlend(character);
  function trailX(z) {
    const center = (ropeAt(z, 0).x + ropeAt(z, 1).x) * 0.5;
    return T.MathUtils.lerp(-0.08, center, T.MathUtils.smoothstep(z, 0, 1.75));
  }
  function trailPoint(z, offset = 0) {
    const x = trailX(z) + offset;
    const y = surface(x, z);
    if (y === null) throw new Error("末段雪脊落脚点不在地形网格内");
    return new T.Vector3(x, y, z);
  }
  function bodyHeight(x, z) {
    const offsets = [-0.22, -0.11, 0, 0.11, 0.22];
    const weights = [1, 3, 4, 3, 1];
    const cx = trailX(z);
    const fallback = surface(x, z) ?? 0;
    return offsets.reduce((height, dz, index) => {
      const y = surface(x + trailX(z + dz) - cx, z + dz);
      return height + (weights[index] * (y ?? fallback)) / 12;
    }, 0);
  }
  function walkable(x, z) {
    if (phase === "done") return canExplore?.(x, z) ?? false;
    return (
      z >= -0.63 &&
      z <= anchorZ + 0.25 &&
      Math.abs(x - trailX(z)) < crestHalfWidth
    );
  }
  const position = trailPoint(arrived ? summitZ : firstGripZ);
  const cameraAnchor = position.clone();
  const initialHip = bodyHeight(trailX(firstGripZ), firstGripZ) - 0.14;
  let pelvisFloor = initialHip;
  const pose = { position, facing: Math.PI, speed: 0, grounded: true };
  const target = new T.Group();
  const circle = new T.Mesh(
    new T.TorusGeometry(0.33, 0.024, 6, 36),
    new T.MeshBasicMaterial({ color: 0xf7db9c }),
  );
  circle.rotation.x = Math.PI / 2;
  const crestMarker = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(
      Array.from(
        { length: 12 },
        (_, index) =>
          new T.Vector3(
            (((index + (index % 2 ? -0.22 : 0)) / 11) * 2 - 1) * crestHalfWidth,
            -0.035,
            0,
          ),
      ),
    ),
    new T.LineBasicMaterial({
      color: 0xf7db9c,
      transparent: true,
      opacity: 0.84,
    }),
  );
  const crystal = new T.Mesh(
    new T.OctahedronGeometry(0.13),
    new T.MeshBasicMaterial({ color: 0xffedc8 }),
  );
  crystal.position.y = 0.34;
  target.add(circle, crystal, crestMarker);
  scene.add(target);
  target.visible = false;
  const supports = { Left: -0.17, Right: 0.17 };
  const gripLines = { Left: 0, Right: 1 };
  const neutral = {};
  for (const side of sides) {
    const palm = character.jointPosition(side + "Hand_end").lerp(character.jointPosition(side + "Hand"), .65);
    neutral[side] = {
      palm: character.root.worldToLocal(palm),
      ankle: character.root.worldToLocal(character.jointPosition(side + "Foot")),
    };
  }
  function planGrip(side, z) {
    const line = gripLines[side];
    const original = rope.stationAt(Math.max(1.85, z), line);
    const center = trailX(original.z);
    const inward = side === "Left" ? 1 : -1;
    const target = new T.Vector3(
      center - inward * 0.24,
      bodyHeight(center, original.z) + (side === "Left" ? 0.82 : 0.88),
      original.z,
    );
    return { target, line, inward };
  }
  let grips = {
    Left: planGrip("Left", firstGripZ - 0.18),
    Right: planGrip("Right", firstGripZ - 0.18),
  };
  const feetZ = { Left: firstGripZ - 0.15, Right: firstGripZ + 0.15 };
  const feetX = { Left: null, Right: null };
  let phase = arrived ? "done" : "rope";
  let pulls = arrived ? total : 0;
  let nextHand = "Left";
  let stroke = null;
  let blend = null;
  let distance = 0;
  let crownTime = 0;
  let settling = 0;
  let standAge = 0, standDrop = 0, measuredDrop = 0, standSample = 0;
  const standLegs = sides.map(side=>({
    side,raise:0,target:0,original:null,
    bones:['UpLeg','Leg','Foot'].map(name=>character.root.getObjectByName(side+name)),
  }));
  let soleSamples;
  const vertex = new T.Vector3();
  function findBootUnderside() {
    const cells = new Map();
    character.root.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      const { skinIndex, skinWeight } = mesh.geometry.attributes;
      const bootSide = mesh.skeleton.bones.map(b => /^(Left|Right)(Foot|Toe)/.exec(b.name)?.[1]);
      for (let i = 0; i < skinIndex.count; i++) {
        let left=0,right=0;
        for (let j = 0; j < 4; j++) {
          const side=bootSide[skinIndex.getComponent(i,j)];
          if(side==='Left')left+=skinWeight.getComponent(i,j);
          if(side==='Right')right+=skinWeight.getComponent(i,j);
        }
        const side=left>right?'Left':'Right';
        if(Math.max(left,right)<=.6)continue;
        mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
        const key = side + ',' + Math.floor(vertex.x/.012) + ',' + Math.floor(vertex.z/.012);
        const prior = cells.get(key);
        if (!prior || prior.y > vertex.y) cells.set(key,{mesh,i,y:vertex.y,side});
      }
    });
    return Array.from(cells.values());
  }
  function standingClearance() {
    const gaps={Left:Infinity,Right:Infinity};
    function examine(side,point) {
      const height = surface(point.x,point.z);
      if (height !== null) gaps[side]=Math.min(gaps[side],point.y-height);
    }
    soleSamples ??= findBootUnderside();
    for (const {mesh,i,side} of soleSamples)
      examine(side,mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld));
    // Fitted soles and metal crampon teeth are rigid attachments to the same feet.
    for (const side of sides) {
      const foot = character.root.getObjectByName(side+'Foot');
      for (const slot of foot.children) if (slot.userData.appearanceSlot === 'footwear') {
        slot.traverse(mesh => {
          if (!mesh.isMesh) return;
          const positions=mesh.geometry.attributes.position;
          for(let i=0;i<positions.count;i++) examine(side,vertex.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld));
          const bounds=mesh.geometry.boundingBox;
          if (bounds) {
            bounds.getCenter(vertex);vertex.y=bounds.min.y;examine(side,vertex.applyMatrix4(mesh.matrixWorld));
          }
        });
      }
    }
    return gaps;
  }
  function restoreStandingLegs(){
    for(const leg of standLegs) if(leg.original){
      leg.bones.forEach((bone,i)=>bone.quaternion.copy(leg.original[i]));
      leg.original=null;
    }
  }
  function raiseStandingFoot(leg){
    if(leg.raise<.0001)return;
    const [thigh,shin,foot]=leg.bones, point=b=>b.getWorldPosition(new T.Vector3());
    const hip=point(thigh), knee=point(shin), ankle=point(foot);
    const a=hip.distanceTo(knee), b=knee.distanceTo(ankle);
    const target=ankle.clone();target.y+=leg.raise;
    const dir=target.clone().sub(hip), length=T.MathUtils.clamp(dir.length(),Math.abs(a-b)+.001,a+b-.001);
    dir.normalize();
    const pole=knee.clone().sub(hip);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    const along=(a*a-b*b+length*length)/(2*length);
    const hinge=hip.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    leg.original=leg.bones.map(b=>b.quaternion.clone());
    const footRotation=foot.getWorldQuaternion(new T.Quaternion());
    function orient(bone,world){
      bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
      bone.updateWorldMatrix(false,true);
    }
    function aim(bone,end,to){
      const from=point(bone), rotation=new T.Quaternion().setFromUnitVectors(point(end).sub(from).normalize(),to.clone().sub(from).normalize());
      orient(bone,rotation.multiply(bone.getWorldQuaternion(new T.Quaternion())));
    }
    aim(thigh,shin,hinge);aim(shin,foot,target);orient(foot,footRotation);
  }
  function settleBoots(dt) {
    if (phase !== 'done') return;
    const idle = pose.speed <= .001;
    if (idle) {
      standAge += dt;
      // Wait for the walking clip to give up its weight; refresh the measured
      // support as the boots finish rotating onto the current snow triangles.
      const times = [.10,.26,.48,.70];
      if (standSample < times.length && standAge >= times[standSample]) {
        const gaps=standingClearance();
        if(Number.isFinite(gaps.Left)&&Number.isFinite(gaps.Right)){
          measuredDrop=T.MathUtils.clamp(Math.max(gaps.Left,gaps.Right),-.025,.055);
          for(const leg of standLegs)leg.target=T.MathUtils.clamp(measuredDrop-gaps[leg.side],0,.035);
        }
        standSample++;
      }
    } else {
      standAge=0;standSample=0;measuredDrop=0;
      for(const leg of standLegs)leg.target=0;
    }
    const settle=(a,b)=>{
      const delta=T.MathUtils.clamp(T.MathUtils.damp(a,b,13,dt)-a,-.09*dt,.09*dt);
      return Math.abs(b-a-delta)<.00012?b:a+delta;
    };
    standDrop=settle(standDrop,measuredDrop);
    character.root.position.y-=standDrop;
    character.root.updateMatrixWorld(true);
    for(const leg of standLegs){leg.raise=settle(leg.raise,leg.target);raiseStandingFoot(leg);}
  }
  function settlingBoots() {
    return phase==='done' && ((pose.speed<=.001 && standSample<4) || Math.abs(standDrop-measuredDrop)>.00011 || standLegs.some(leg=>Math.abs(leg.raise-leg.target)>.00011));
  }
  let plantedSide = null;
  let needsPaint = true;
  let visible = false;
  const tension = [];
  const lifted = { Left: false, Right: false };
  const walkedAt = { Left: null, Right: null };

  function footstep(side) {
    const ankle = character.jointPosition(side + "Foot");
    const toe = character.jointPosition(side + "ToeBase");
    const heading = Math.atan2(toe.x - ankle.x, toe.z - ankle.z);
    ankle.lerp(toe, 0.45);
    if (surface(ankle.x, ankle.z) === null) return;
    if (walkedAt[side] && walkedAt[side].distanceToSquared(ankle) < 0.043)
      return;
    walkedAt[side] = ankle;
    onFootstep({ side, x: ankle.x, z: ankle.z, heading });
  }

  function snowContact() {
    if (!onFootstep) return;
    const gaps = character.stats();
    if (plantedSide) {
      const gap = gaps[plantedSide.toLowerCase() + "SoleGap"];
      if (gap <= 0.038) {
        footstep(plantedSide);
        plantedSide = null;
      }
    }
    if (phase !== "done" && phase !== "crown") return;
    for (const side of sides) {
      const gap = gaps[side.toLowerCase() + "SoleGap"];
      if (pose.speed > 0.15 && gaps.walkWeight > 0.45 && gap >= 0.038) {
        lifted[side] = true;
      } else if (lifted[side] && gap <= 0.028) {
        footstep(side);
        lifted[side] = false;
      }
    }
  }

  function frameCamera(dt = Infinity) {
    const targetY = pose.ropeStyle
      ? position.y - pose.ropeStyle.lower + 0.19
      : position.y + 0.19;
    cameraAnchor.x = position.x;
    cameraAnchor.z = position.z;
    cameraAnchor.y = T.MathUtils.damp(cameraAnchor.y, targetY, 11, dt);
  }

  function details() {
    return {
      phase,
      pulls,
      total,
      nextHand,
      busy: Boolean(stroke || blend),
      distance,
      elevationM: 8848.86 + position.y,
    };
  }
  function updateMarker() {
    target.position.copy(trailPoint(summitZ)).y += 0.104;
    target.visible = visible && phase === "crown";
    crestMarker.visible = phase === "crown";
  }
  function mark(nextPhase) {
    phase = nextPhase;
    updateMarker();
    needsPaint = true;
    onProgress(details());
  }
  function footPoint(side, z, clearance) {
    const x = feetX[side] ?? trailX(z) + supports[side];
    const real = new T.Vector3(x, surface(x, z) ?? position.y, z);
    real.y += 0.107 + clearance;
    real.clearance = clearance + .003;
    const dx =
      ((surface(x + 0.14, z) ?? real.y) - (surface(x - 0.14, z) ?? real.y)) /
      0.28;
    const dz =
      ((surface(x, z + 0.14) ?? real.y) - (surface(x, z - 0.14) ?? real.y)) /
      0.28;
    real.heading =
      Math.atan2((trailX(z - 0.24) - trailX(z + 0.24)) * 0.3, -0.48) +
      (side === "Left" ? 0.14 : -0.14);
    real.normal = new T.Vector3(
      -T.MathUtils.clamp(dx, -0.5, 0.5),
      1,
      -T.MathUtils.clamp(dz, -0.62, 0.62),
    ).normalize();
    return real;
  }
  function posture() {
    if (phase !== "rope" && phase !== "anchor") {
      rope.deform([]);
      pose.posture = null;
      pose.handContact = null;
      pose.footContact = null;
      pose.ropeStyle = null;
      return;
    }
    pose.posture = "rope";
    const extension = blend?.progress ?? 1;
    const weightForward = stroke?.weightForward ?? 0;
    const support = stroke?.hand === "Left" ? 1 : -1;
    pose.ropeStyle = {
      lean: extension * (0.31 + weightForward * 0.074),
      lower:
        position.y -
        T.MathUtils.lerp(blend?.standY ?? position.y, pelvisFloor, extension),
      roll: extension * support * (stroke?.reachWeight ?? 0) * 0.052,
      twist: extension * support * (stroke?.reachWeight ?? 0) * 0.08,
    };
    pose.facing = Math.atan2(
      (trailX(position.z - 0.34) - trailX(position.z + 0.34)) * 0.3,
      -0.68,
    );
    tension.length = 0;
    pose.handContact = (side) => {
      const grip = grips[side];
      const changing = stroke?.hand === side;
      const current = changing
        ? grip.target.clone().lerp(stroke.newGrip.target, stroke.reach)
        : grip.target.clone();
      const original = ropeAt(current.z, grip.line);
      const contact = changing ? stroke.gripWeight : 1;
      // The glove slides on its fixed line when opening for the next hold.
      // Finger closure does not release the tension until the anchor handoff.
      const release = blend ? 1 - extension : 0;
      const load = 1 - T.MathUtils.smoothstep(release, side === blend?.lead ? .12 : .34, side === blend?.lead ? .66 : .92);
      current.lerpVectors(original, current.clone(), load);
      tension[grip.line] = {
        z: original.z,
        dx: current.x - original.x,
        dy: current.y - original.y,
        load: 1,
      };
      if (blend?.hands[side])
        current.lerpVectors(blend.hands[side], current.clone(), load);
      // Keep the glove oriented along the line during its short unloaded travel.
      current.grip = { strength: extension * (.72 + .28 * contact), inward: grip.inward };
      return current;
    };
    pose.footContact = (side) => {
      const clearance = stroke?.lifts?.[side] ?? 0;
      const target = footPoint(side, feetZ[side], clearance);
      if (blend) {
        const progress = 1 - extension;
        const lead = side === blend.lead;
        const step = T.MathUtils.smoothstep(progress, lead ? .49 : 0, lead ? .97 : .55);
        const x = T.MathUtils.lerp(target.x, blend.ankles[side].x, step);
        const z = T.MathUtils.lerp(target.z, blend.ankles[side].z, step);
        const lift = Math.sin(step * Math.PI) * .026;
        target.set(x, (surface(x,z) ?? position.y) + .107 + lift, z);
        target.clearance = lift + .003;
      }
      return target;
    };
  }
  const other = (side) => (side === "Left" ? "Right" : "Left");
  function updateHeldRopes() {
    if (phase === "rope") for (const side of sides) {
      const line = gripLines[side];
      const palm = character.jointPosition(side + "Hand_end").lerp(character.jointPosition(side + "Hand"), .65);
      const rest = ropeAt(Math.max(1.75, palm.z), line);
      // The arm solver may shorten the reach. Use the solved palm instead of
      // pulling the line to a point the current pose cannot reach.
      tension[line] = {z:rest.z, dx:palm.x-rest.x, dy:Math.max(0,palm.y-rest.y), load:1};
    }
    rope.deform(tension);
  }
  function pull(hand) {
    if (phase !== "rope" || stroke || blend || hand !== nextHand) return false;
    const advanceZ = firstGripZ - (pulls + 1) * stride;
    const stepSide = other(hand);
    stroke = {
      hand,
      stepSide,
      time: 0,
      from: position.clone(),
      to: trailPoint(advanceZ),
      newGrip: planGrip(hand, advanceZ - 0.14),
      riseFrom: initialHip + hipRise[pulls],
      riseTo: initialHip + hipRise[pulls + 1],
      reach: 0,
      startFeet: Object.fromEntries(sides.map(side => [side, {
        z: feetZ[side],
        x: feetX[side] ?? trailX(feetZ[side]) + supports[side],
      }])),
      lifts: { Left: 0, Right: 0 },
      gripWeight: 1,
      weightForward: 0,
      reachWeight: 0,
    };
    onProgress(details());
    return true;
  }
  function beginRelease() {
    const hands = {};
    const ankles = {};
    const facing = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),pose.facing);
    for (const side of ["Left", "Right"]) {
      hands[side] = neutral[side].palm.clone().applyQuaternion(facing).add(position);
      ankles[side] = neutral[side].ankle.clone().applyQuaternion(facing).add(position);
    }
    blend = {
      time: 0,
      progress: 1,
      hands,
      ankles,
      lead: feetZ.Left < feetZ.Right ? "Left" : "Right",
      standY: Math.max(position.y, pelvisFloor),
    };
    mark("anchor");
  }
  function updateStroke(dt) {
    stroke.time += dt;
    const t = Math.min(1, stroke.time / pullSeconds);
    const reach = T.MathUtils.smoothstep(t, 0.12, 0.8);
    const opens = T.MathUtils.smoothstep(t, 0.03, 0.19);
    const closes = T.MathUtils.smoothstep(t, 0.71, 0.95);
    const settleOnBoot = T.MathUtils.smoothstep(t, 0.60, 1);
    const advance =
      0.3 * T.MathUtils.smoothstep(t, 0.09, 0.58) + 0.7 * settleOnBoot;
    pelvisFloor = T.MathUtils.lerp(stroke.riseFrom, stroke.riseTo, settleOnBoot);
    stroke.reach = reach;
    stroke.gripWeight = 1 - opens * (1 - closes);
    for (const side of sides) {
      const lead = side === stroke.stepSide;
      const step = T.MathUtils.smoothstep(t, lead ? .035 : .56, lead ? .55 : .97);
      const end = stroke.to.z + (lead ? -.057 : .075);
      feetZ[side] = T.MathUtils.lerp(stroke.startFeet[side].z, end, step);
      feetX[side] = T.MathUtils.lerp(stroke.startFeet[side].x, trailX(end) + supports[side], step);
      stroke.lifts[side] = Math.sin(step * Math.PI) * (lead ? .092 : .063);
    }
    stroke.movingSide = t < .555 ? stroke.stepSide : other(stroke.stepSide);
    if (t >= 0.53 && !stroke.landed) {
      plantedSide = stroke.stepSide;
      stroke.landed = true;
    }
    if (t >= .95 && !stroke.trailLanded) {
      plantedSide = other(stroke.stepSide);
      stroke.trailLanded = true;
    }
    if (t >= 0.95 && !stroke.regripped) {
      stroke.regripped = true;
      onRegrip?.(stroke.hand);
    }
    stroke.reachWeight = Math.sin(reach * Math.PI);
    stroke.weightForward = Math.sin(advance * Math.PI);
    const z = T.MathUtils.lerp(stroke.from.z, stroke.to.z, advance);
    position.copy(trailPoint(z, stroke.from.x - trailX(stroke.from.z)));
    if (t < 1) {
      position.x +=
        (stroke.stepSide === "Left" ? 1 : -1) * 0.062 * Math.sin(t * Math.PI);
      position.y = surface(position.x, position.z) ?? position.y;
    }
    if (t === 1) {
      grips[stroke.hand] = stroke.newGrip;
      distance += stroke.from.distanceTo(stroke.to);
      pulls++;
      nextHand = other(nextHand);
      stroke = null;
      if (pulls === total) beginRelease();
      else onProgress(details());
    }
  }
  function updateBlend(dt) {
    blend.time += dt;
    const fraction = T.MathUtils.smoothstep(blend.time, 0, 0.64);
    blend.progress = 1 - fraction;
    if (fraction < 1) return;
    blend = null;
    mark("crown");
  }
  function update(dt, inputX, inputZ) {
    let changed = needsPaint;
    needsPaint = false;
    if (phase === "rope" || phase === "anchor") {
      pose.speed = 0;
      if (blend) {
        updateBlend(dt);
        changed = true;
      } else if (stroke) {
        updateStroke(dt);
        changed = true;
      }
    } else {
      const pace = phase === "done" ? 0.9 : 0.82;
      let dx = inputX * dt * pace;
      let dz = inputZ * dt * pace;
      if (phase === "crown") {
        crownTime += dt;
        const startPace = pace * T.MathUtils.smoothstep(crownTime, 0, 0.38);
        const z = Math.max(summitZ, position.z - startPace * dt);
        dx = T.MathUtils.clamp(trailX(z) - position.x, -dt, dt);
        dz = z - position.z;
      }
      const x = position.x,
        z = position.z;
      let moved = moveGrounded(position, dx, dz, surface, walkable, 0.14);
      if (
        phase === "crown" &&
        dz < 0 &&
        position.z === z &&
        position.z > summitZ
      ) {
        const nextZ = z + dz;
        const center = trailX(nextZ);
        const nextX = T.MathUtils.clamp(
          position.x,
          center - crestHalfWidth + 0.007,
          center + crestHalfWidth - 0.007,
        );
        const nextHeight = surface(nextX, nextZ);
        if (
          nextHeight !== null &&
          Math.abs(nextHeight - position.y) <= 0.14 &&
          Math.abs(nextX - position.x) < 0.024 &&
          walkable(nextX, nextZ)
        ) {
          position.set(nextX, nextHeight, nextZ);
          moved = Math.hypot(nextX - x, nextZ - z);
        }
      }
      const speed = moved / Math.max(dt, 0.001);
      if (speed > 0.001) settling = 0.24;
      else settling = Math.max(0, settling - dt);
      changed ||= pose.speed > 0 || speed > 0 || settling > 0;
      pose.speed = speed;
      changed ||= settlingBoots();
      distance += moved;
      if (moved > 0.001)
        pose.facing = turnTowardHeading(
          pose.facing,
          position.x - x,
          position.z - z,
          dt,
        );
      if (
        phase === "crown" &&
        position.z <= summitZ &&
        Math.abs(position.x - trailX(position.z)) < crestHalfWidth + 0.012 &&
        position.y >= trailPoint(summitZ).y - crestReach &&
        (canExplore?.(position.x, position.z) ?? true)
      ) {
        pose.speed = 0;
        mark("done");
        onReached({ ...details(), elevationM: 8848.86, reachedCrown: true });
      }
    }
    if (changed) {
      posture();
      restoreStandingLegs();
      updateCharacter(pose, dt);
      settleBoots(dt);
      frameCamera(dt);
      snowContact();
      if (pose.handContact) updateHeldRopes();
    }
    return changed;
  }
  posture();
  character.update(pose, 0.16);
  frameCamera();
  if (pose.handContact) updateHeldRopes();
  updateMarker();
  return {
    position,
    cameraAnchor,
    surface,
    update,
    details,
    pull,
    get active() {
      return (
        Boolean(stroke || blend) ||
        phase === "crown" ||
        needsPaint ||
        settling > 0 || settlingBoots()
      );
    },
    get reached() {
      return phase === "done";
    },
    get headingToSummit() {
      return Math.atan2(position.x - trailX(summitZ), position.z - summitZ);
    },
    poseOnRidge(progress, elapsed) {
      const z = 13.4 - 2.15 * progress;
      const point = trailPoint(z);
      character.update(
        { position: point, facing: Math.PI, speed: 0.54, grounded: true },
        elapsed,
      );
      return point;
    },
    restore() {
      posture();
      restoreStandingLegs();
      character.update({ ...pose, speed: 0 }, 0.18);
      if(phase==='done') {
        standSample=0;standAge=0;needsPaint=true;
        character.root.position.y-=standDrop;
        character.root.updateMatrixWorld(true);
        for(const leg of standLegs)raiseStandingFoot(leg);
      }
      frameCamera();
      if (pose.handContact) updateHeldRopes();
    },
    show(value) {
      visible = value;
      updateMarker();
    },
  };
}
