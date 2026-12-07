// Fitted to the existing public PR7 clothed mesh, in its original bind-space metres.
// All moving parts share the person's rig. No new character texture or user data is loaded.
const TAU = 2 * Math.PI;

function curvedSurface(T, columns, rows, positionAt, colorAt) {
  const positions = [], colors = [], uvs = [], indices = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns, v = j / rows;
      positions.push(...positionAt(u, v));
      uvs.push(u, v);
      if (colorAt) colors.push(...colorAt(u, v));
      if (i < columns && j < rows) {
        const start = j * (columns + 1) + i, next = start + columns + 1;
        indices.push(start, start + 1, next, start + 1, next + 1, next);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  if (colorAt) geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function skinMount(T, skin, bone, name, slot, owner) {
  const index = skin.skeleton.bones.indexOf(bone);
  if (index < 0) throw new Error('登山装备的骨架挂点不存在。');
  const mount = new T.Group();
  mount.name = name;
  mount.userData.appearanceSlot = slot;
  skin.updateWorldMatrix(true, false);
  bone.updateWorldMatrix(true, false);
  // Equivalent to applying a 100%-weighted rigid skin vertex at the current pose.
  mount.matrix.copy(bone.matrixWorld).invert().multiply(skin.matrixWorld)
    .multiply(skin.bindMatrixInverse).multiply(bone.matrixWorld)
    .multiply(skin.skeleton.boneInverses[index]).multiply(skin.bindMatrix);
  mount.matrixAutoUpdate = false;
  bone.add(mount);
  owner.userData.attached.push(mount);
  return mount;
}

function ovalBand(T, rx, rz, cy, cz, width, frontDrop = 0, frontGap = 0) {
  const band=curvedSurface(T, 40, 1, (u, v) => {
    const t = TAU * u, front = Math.cos(t);
    return [rx * Math.sin(t), cy + (v - .5) * width - frontDrop * front, cz + rz * front];
  });
  if(frontGap){
    const keep=[],indices=band.index.array;
    for(let col=0;col<40;col++){
      const angle=Math.min(col+.5,40-col-.5)*TAU/40;
      if(angle<frontGap)continue;
      for(let n=0;n<6;n++)keep.push(indices[col*6+n]);
    }
    band.setIndex(keep);
  }
  return band;
}

function ring(T, path, radius, segments = 28) {
  const points = path.map(p => new T.Vector3(...p));
  return new T.TubeGeometry(new T.CatmullRomCurve3(points, true), segments, radius, 5, true);
}

function lensGeometry(T, raised, rim) {
  const columns=24,rows=rim?12:5;
  const surface=curvedSurface(T, columns, rows, (u, v) => {
    const t = 2 * u - 1;
    // Turn the lens edge back at each temple; the strap clips to the rim.
    const x = t * (rim ? .107 : .101) * (1 - .057 * ((2*v - 1) ** 2));
    const yLow = 1.728 + .019 * Math.exp(-((t / .18) ** 2)) + .018 * t*t;
    const yHigh = 1.783 + .002 * Math.cos(t*1.8) - .010*t*t;
    const margin = rim ? 0 : .005;
    const y = (1 - v) * (yLow + margin) + v * (yHigh - margin) + (raised ? .062 : 0);
    const body = Math.sqrt(Math.max(.045, 1 - (x / (raised ? .125 : .119)) ** 2));
    const z = -.019 + (raised ? .151 : .154) * body + (rim ? 0 : .005)
      + .005 * Math.sin(Math.PI * v);
    return [x, y, z];
  }, rim ? null : (u, v) => {
    // The upper lens stays cool and the lower lens bronze; direct light still acts on the surface.
    const shine = Math.max(0, 1 - Math.abs(v - .71 + u * .12) * 12);
    return [.064 + .065 * (1 - v) + shine * .12, .077 + .045 * v + shine * .13, .056 + .096 * v + shine * .15];
  });
  if(rim&&!raised){
    const open=[],indices=surface.index.array;
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      if(row>1&&row<rows-2&&col>0&&col<columns-1)continue;
      const offset=(row*columns+col)*6;for(let i=0;i<6;i++)open.push(indices[offset+i]);
    }
    surface.setIndex(open);
  }
  return surface;
}

export function fitAlpineSafetyKit(T, {skins, bones, appearance, owner, shelteredPortrait=false}) {
  const skin = skins.find(s => s.skeleton?.bones.includes(bones.Head) && s.skeleton.bones.includes(bones.Hips));
  if (!skin) return;
  const mats = new Map();
  function material(color, roughness = .85, metallic = 0, vertices = false) {
    const key = [color, roughness, metallic, vertices].join('|');
    if (!mats.has(key)) mats.set(key, new T.MeshStandardMaterial({color, roughness, metalness:metallic,
      vertexColors:vertices, side:T.DoubleSide}));
    return mats.get(key);
  }
  function mesh(parent, geometry, mat, name) {
    const part = new T.Mesh(geometry, mat);
    part.name = name;
    part.castShadow = part.receiveShadow = true;
    part.userData.appearanceSlot = parent.userData.appearanceSlot;
    parent.add(part);
    return part;
  }
  const helmet = skinMount(T, skin, bones.Head, 'expedition-headwear', 'shell', owner);
  const belt = skinMount(T, skin, bones.Hips, 'expedition-harness', 'safety', owner);
  const raised = shelteredPortrait || appearance.slots.shell === 'light-shell';
  const faceCovered = !shelteredPortrait && appearance.slots.shell === 'expedition-shell';
  const darkWebbing = material('#313b3e'), edging = material('#24313a', .55);
  mesh(helmet, ovalBand(T, .118, .141, raised ? 1.809 : 1.751, -.018, .022, raised ? -.006 : -.012,1.04), darkWebbing, 'goggle-strap');
  mesh(helmet, lensGeometry(T, raised, true), edging, 'goggle-rim');
  const snowGlass=material('#ffffff',.22,.16,true);
  if(!raised){snowGlass.transparent=true;snowGlass.opacity=.57;snowGlass.depthWrite=false;snowGlass.side=T.FrontSide;}
  const visor=mesh(helmet,lensGeometry(T,raised,false),snowGlass,'snow-goggle-lens');
  visor.castShadow=false;
  if (faceCovered) {
    // Neoprene breath panel below the glasses, open above the nose.
    const faceCover = curvedSurface(T, 28, 8, (u, v) => {
      const t = (u - .5) * Math.PI * 1.38, c = Math.cos(t);
      const y = 1.609 + v * (.094 + .021 * Math.pow(Math.max(0, c), 8));
      return [(.074 + .033*v) * Math.sin(t), y,
        -.017 + (.105 + .044 * v) * c + .012 * v * Math.pow(Math.max(0, c), 7)];
    }, (u, v) => {
      const crease = .73 + .19 * Math.cos((v * 2 + Math.abs(u - .5)) * Math.PI * 3);
      return [.032 * crease, .041 * crease, .050 * crease];
    });
    mesh(helmet, faceCover, material('#ffffff', .88, 0, true), 'expedition-face-cover');
  }
  const caseMat = material('#485256', .62);
  const shape = new T.Shape();
  shape.moveTo(-.021,-.014);shape.quadraticCurveTo(-.028,-.014,-.028,-.005);
  shape.lineTo(-.028,.007);shape.quadraticCurveTo(-.028,.014,-.019,.014);
  shape.lineTo(.019,.014);shape.quadraticCurveTo(.028,.014,.028,.007);
  shape.lineTo(.028,-.005);shape.quadraticCurveTo(.028,-.014,.021,-.014);shape.closePath();
  const housing = mesh(helmet, new T.ExtrudeGeometry(shape,{depth:.015,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:1,curveSegments:3}), caseMat, 'headlamp-housing');
  housing.position.set(0,1.849,.101);
  const rim = mesh(helmet,new T.CylinderGeometry(.010,.012,.005,16),edging,'lamp-reflector');
  rim.rotation.x=Math.PI/2;rim.position.set(-.004,1.849,.119);
  const glass = mesh(helmet,new T.CylinderGeometry(.0085,.0085,.002,16),material('#a9b8b8',.32),'headlamp-glass');
  glass.rotation.x=Math.PI/2;glass.position.set(-.004,1.849,.122);
  // The scanned body already has waist/leg webbing and hardware at each side.
  // Lanyard attaches at one asymmetric locking connector on its existing centre loop.
  mesh(belt,ring(T,[[-.008,1.047,.145],[-.017,1.031,.154],[-.014,1.009,.153],[.002,1.00,.148],[.014,1.011,.156],[.010,1.039,.149],[.004,1.048,.144]],.0032),material('#948770',.51,.40),'harness-tie-in');
  const gate=mesh(belt,new T.CylinderGeometry(.0045,.0045,.017,7),material('#a5abad',.48,.43),'harness-lock');
  gate.position.set(.012,1.024,.153);gate.rotation.z=.12;
  owner.userData.alpineHelmet = helmet;
  owner.userData.alpineLampGlass = glass.material;
  owner.userData.alpineHarness = belt;
  owner.userData.goggles = raised ? 'stowed' : 'worn';
  owner.userData.faceCover = faceCovered;
}

export function readKitAnchors(T, owner) {
  const helmet = owner?.userData.alpineHelmet, harness = owner?.userData.alpineHarness;
  if (!helmet || !harness) return null;
  const point = (mount, x, y, z) => mount.localToWorld(new T.Vector3(x,y,z));
  const position = point(helmet,-.004,1.849,.124);
  const forward = point(helmet,-.004,1.849,.224).sub(position).normalize();
  return {
    head:{position:position.toArray(), forward:forward.toArray(), up:[0,1,0], mountedLamp:true, reference:'mounted-helmet-headlamp'},
    harness:{position:point(harness,-.002,1.008,.153).toArray(), reference:'front-harness-tie-in'}
  };
}

export function setKitLamp(owner, strength) {
  const glass = owner?.userData.alpineLampGlass;
  if (!glass) return;
  glass.emissive.setHex(0xdfe9ef);
  glass.emissiveIntensity = Math.max(0, Math.min(2, Number(strength) || 0));
}

// The lamp is mounted to the helmet. The environment supplies the demand; orbiting
// the camera never moves the lamp behind the player or turns it into a studio light.
export function syncFieldHeadlamp(light,climber,level,position,bodyYaw) {
  const strength=level===true?1:Math.max(0,Math.min(1,Number(level)||0));
  light.intensity=62*Math.pow(strength,1.86);
  climber?.setHeadlamp?.(strength);
  if(strength===0)return;
  const head=climber?.getAttachmentAnchors?.()?.head;
  const forward=head?.mountedLamp?head.forward:[Math.sin(bodyYaw),0,Math.cos(bodyYaw)];
  if(head?.mountedLamp)light.position.fromArray(head.position);
  else light.position.set(position[0],position[1]+1.60,position[2]);
  const horizontal=Math.max(.0001,Math.hypot(forward[0],forward[2]));
  const pitch=Math.max(-1.24,Math.min(1.12,Math.atan2(forward[1],horizontal)-.235));
  const reach=6.6,flat=reach*Math.cos(pitch)/horizontal;
  light.target.position.set(light.position.x+forward[0]*flat,light.position.y+reach*Math.sin(pitch),light.position.z+forward[2]*flat);
  light.target.updateMatrixWorld();
}
