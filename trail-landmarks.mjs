// Local metres: east, elevation, south. See assets/national-trails/details/sources.json.
import {routePoint} from './trail-route.mjs';
const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const mix = (a, b, t) => a + (b - a) * t;
const textureRoot = new URL('./assets/national-trails/details/', import.meta.url);

// The mapped tread continues behind the two playable starts. These NPS vertices
// use distance remaining to the same endpoint, so cutting a shorter walk does
// not produce a square end cap directly behind the hiker.
const approach = {
  rainier: [
    [-226.191, -670.323, 238.658], [-227.371, -675.237, 233.605],
    [-228.103, -680.193, 228.594], [-228.916, -685.578, 223.148],
    [-230.313, -691.688, 216.881], [-230.824, -696.321, 212.219]
  ],
  anacapa: [
    [-102.025, -28.348, 187.213], [-104.258, -29.409, 184.671],
    [-111.855, -30.924, 176.925], [-117.910, -30.613, 170.852],
    [-122.592, -29.151, 165.947], [-125.862, -29.808, 162.422],
    [-127.745, -29.877, 160.538]
  ]
};

function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function routeFrame(id, route) {
  const end = route.at(-1)[3];
  const length = end - route[0][3];
  const points = approach[id].filter(point => point[2] > length + .15)
    .map(([x, z, remaining]) => [x, 0, z, end - remaining]).concat(route);
  const start = points[0][3];
  const relative = points.map(([x,y,z,s]) => [x,y,z,s-start]);
  function point(station) {
    const p = routePoint(relative,station-start);
    return [p[0],p[2]];
  }
  function at(station, offset = 0) {
    const p = point(station);
    if (!offset) return p;
    const a = point(station - 1.4), b = point(station + 1.4);
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    // Positive offset is on the hiker's right when walking towards the point.
    return [p[0] - dz / len * offset, p[1] + dx / len * offset];
  }
  return {start, end, length, at};
}

class Surface {
  constructor(T, withUV = false, withAlpha = false) {
    this.T = T;
    this.positions = [];
    this.colors = [];
    this.indices = [];
    this.uv = withUV ? [] : null;
    this.withAlpha = withAlpha;
  }
  vertex(p, color, brightness = 1, u = 0, v = 0, alpha = 1) {
    const i = this.positions.length / 3;
    this.positions.push(...p);
    this.colors.push(color.r * brightness, color.g * brightness, color.b * brightness);
    if (this.withAlpha) this.colors.push(alpha);
    if (this.uv) this.uv.push(u, v);
    return i;
  }
  triangle(a, b, c) { this.indices.push(a, b, c); }
  quad(a, b, c, d) { this.indices.push(a, b, d, b, c, d); }
  geometry() {
    const T = this.T, geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, this.withAlpha ? 4 : 3));
    if (this.uv) geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const lookout = {x: -278.55, z: -898.15, bearing: -.21, room: 2.135, deck: 3.0};
const houseCos = Math.cos(lookout.bearing), houseSin = Math.sin(lookout.bearing);

function houseXZ(x, z) {
  return [lookout.x + houseCos * x - houseSin * z, lookout.z + houseSin * x + houseCos * z];
}

export function isTrailLandmarkClear(id, x, z, padding = .28) {
  if (id !== 'rainier') return true;
  const dx = x - lookout.x, dz = z - lookout.z;
  const localX = dx * houseCos + dz * houseSin, localZ = -dx * houseSin + dz * houseCos;
  const inside = (x1, x2, z1, z2) =>
    localX > x1 - padding && localX < x2 + padding && localZ > z1 - padding && localZ < z2 + padding;
  return !inside(-3, 3, -3, 3) && !inside(-3.05, -1.98, 2.85, 6.65);
}

function treadWidth(s, island, side) {
  const shift = side > 0 ? 1.7 : .2;
  return (island ? .93 : .71) + .11 * Math.sin(s * .21 + shift)
    + .07 * Math.sin(s * .72 + shift * 3) + .03 * Math.sin(s * 2.4 + shift);
}

function makeTread(T, frame, sample, island) {
  const surface = new Surface(T, true, true);
  const white = new T.Color(0xffffff);
  const cross = [-1.55, -1.22, -.93, -.54, 0, .54, .93, 1.22, 1.55];
  const opacity = [0, .28, .8, .98, 1, .98, .8, .28, 0];
  const steps = Math.ceil((frame.end - frame.start) / .66);
  for (let i = 0; i <= steps; i++) {
    const s = mix(frame.start, frame.end, i / steps);
    const tip = clamp(Math.min((s - frame.start) / 2.1, (frame.end - s) / 1.5), 0, 1);
    for (let j = 0; j < cross.length; j++) {
      const side = cross[j], w = treadWidth(s, island, side);
      const [x, z] = frame.at(s, side * w);
      const shade = .94 + .04 * Math.sin(s * .39 + j * .35) - .055 * Math.abs(side);
      const v = surface.vertex([x, sample(x, z) + .027, z], white, shade,
        (x + z * .18) / 2.1, (z - x * .18) / 2.1, opacity[j] * tip);
      if (i && j) surface.quad(v - cross.length - 1, v - cross.length, v, v - 1);
    }
  }
  return surface;
}

// Each split rock has its own cut planes, stratification, buried toe and UV
// coordinates. Every perimeter vertex meets the sampled slope under that vertex.
function stone(surface, palette, sample, rng, x, z, rx, rz, height, angle) {
  const sides = rx > .65 ? 9 : 6;
  const shape = [], layers = [[], [], []];
  const cosine = Math.cos(angle), sine = Math.sin(angle);
  const originY = sample(x, z), uvShift = rng() * 19;
  for (let i = 0; i < sides; i++) {
    const a = TAU * (i + .24 * (rng() - .5)) / sides;
    const radius = .73 + rng() * .35;
    shape.push([Math.cos(a) * rx * radius, Math.sin(a) * rz * radius, rng()]);
  }
  for (let band = 0; band < layers.length; band++) {
    for (const [sx, sz, fracture] of shape) {
      const scale = band === 0 ? 1 : band === 1 ? .94 : .54 + .22 * fracture;
      const ax = sx * scale + (band === 2 ? rx * .13 : 0);
      const az = sz * scale;
      const px = x + cosine * ax - sine * az, pz = z + sine * ax + cosine * az;
      const ground = sample(px, pz);
      const h = band === 0 ? ground - Math.min(.16, .24 * height)
        : mix(ground, originY, band === 2 ? .66 : .32)
          + height * (band === 1 ? .27 + .17 * fracture : .68 + .18 * fracture + .12 * sx / rx);
      const brightness = (band === 0 ? .63 : band === 1 ? .79 : .91) * (.89 + .14 * fracture);
      layers[band].push(surface.vertex([px, h, pz], palette, brightness,
        (ax + .24 * az + (h - originY) * .5) / 1.32 + uvShift,
        (az - .24 * ax + (h - originY) * .35) / 1.32));
    }
  }
  const lid = surface.vertex([x + rx * .07 * cosine, originY + height * .94, z + rx * .07 * sine],
    palette, .92, rx * .07 / 1.32 + uvShift, height * .35 / 1.32);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    surface.quad(layers[0][i], layers[1][i], layers[1][j], layers[0][j]);
    surface.quad(layers[1][i], layers[2][i], layers[2][j], layers[1][j]);
    surface.triangle(layers[2][i], lid, layers[2][j]);
  }
}

// An oriented, tapered twig. The trunk and branches remain round in a full turn.
function stem(surface, a, b, radius, endRadius, color, sides = 4) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < .001) return;
  const nx = dx / len, ny = dy / len, nz = dz / len;
  const h = Math.hypot(nx, nz);
  const ux = h > .001 ? nz / h : 1, uz = h > .001 ? -nx / h : 0;
  const vx = ny * uz, vy = nz * ux - nx * uz, vz = -ny * ux;
  const bottom = [], top = [];
  for (let i = 0; i < sides; i++) {
    const angle = TAU * i / sides, c = Math.cos(angle), s = Math.sin(angle);
    const ox = c * ux + s * vx, oy = s * vy, oz = c * uz + s * vz;
    bottom.push(surface.vertex([a[0] + ox * radius, a[1] + oy * radius, a[2] + oz * radius], color, .82));
    top.push(surface.vertex([b[0] + ox * endRadius, b[1] + oy * endRadius, b[2] + oz * endRadius], color));
  }
  for (let i = 0; i < sides; i++) surface.quad(bottom[i], top[i], top[(i + 1) % sides], bottom[(i + 1) % sides]);
}

function grass(surface, colors, rng, x, y, z, scale, island) {
  const blades = island ? 16 : 12;
  const warm = rng();
  const dominant = island ? (warm > .55 ? colors.straw : colors.oat) : (warm > .5 ? colors.sedge : colors.fescue);
  const drift = island ? .14 : .065;
  for (let i = 0; i < blades; i++) {
    const direction = TAU * rng(), c = Math.cos(direction), s = Math.sin(direction);
    const reach = scale * (.17 + .64 * rng()), height = scale * (.41 + .65 * rng());
    const w = scale * (.009 + rng() * .018), spread = scale * rng() * .11;
    const bx = x + c * spread, bz = z + s * spread;
    const mid = [bx + c * reach * .31 - drift * scale * .42, y + height * .7, bz + s * reach * .31];
    const tip = [bx + c * reach - drift * scale, y + height * (.65 + .35 * rng()), bz + s * reach];
    const col = i % 6 === 0 ? (island ? colors.sage : colors.lichen) : dominant;
    const l = surface.vertex([bx - s * w, y, bz + c * w], col, .43);
    const r = surface.vertex([bx + s * w, y, bz - c * w], col, .6);
    const ml = surface.vertex([mid[0] - s * w * .46, mid[1], mid[2] + c * w * .46], col, .96);
    const mr = surface.vertex([mid[0] + s * w * .46, mid[1], mid[2] - c * w * .46], col, .96);
    const t = surface.vertex(tip, col, 1.12);
    surface.quad(l, r, mr, ml);
    surface.triangle(ml, mr, t);
    if (island && i % 6 === 1) {
      // Narrow, drooping panicle; its grain heads catch light above the curled blades.
      const grain = surface.vertex([tip[0] - .017 * scale, tip[1] + height * .15, tip[2] + .01], colors.seed);
      const end = surface.vertex([tip[0] + .025 * scale, tip[1] + height * .28, tip[2] - .015], colors.seed, .83);
      surface.triangle(t, grain, end);
    }
  }
}

function dryGrassFan(surface,colors,rng,sample,x,z,height) {
  const spin=rng()*TAU;
  // Three permanently oriented, bent blade fans carry fine seed heads down
  // to standing distance. They stay rooted when the player circles a patch.
  for(let i=0;i<3;i++){
    const a=spin+i*Math.PI/3+rng()*.22,c=Math.cos(a),s=Math.sin(a),width=height*(1.03+rng()*.55);
    const h=height*(.83+.21*rng()),col=colors.grassFan;
    const v=[];
    for(const t of [-1,0,1]){
      const px=x+t*c*width, pz=z+t*s*width,ground=sample(px,pz);
      const leafHeight=h*(1-.15*Math.abs(t));
      v.push([surface.vertex([px,ground-.065,pz],col,.65,(t+1)*.5,0),
        surface.vertex([px-.11*h+s*.11*h*t,ground+leafHeight,pz+c*.13*h*t],col,.96,(t+1)*.5,1)]);
    }
    surface.quad(v[0][0],v[0][1],v[1][1],v[1][0]);
    surface.quad(v[1][0],v[1][1],v[2][1],v[2][0]);
  }
}

function coastalShrub(surface, colors, rng, x, y, z, size, bare) {
  const forks = bare ? 3 + Math.floor(rng() * 3) : 5 + Math.floor(rng() * 4);
  for (let i = 0; i < forks; i++) {
    const a = TAU * (i + rng() * .6) / forks, c = Math.cos(a), s = Math.sin(a);
    const base = [x + .07 * size * c, y - .04, z + .07 * size * s];
    const knee = [x + size * (.12 + rng() * .11) * c, y + size * (.28 + .15 * rng()), z + size * .18 * s];
    const top = [knee[0] + size * .25 * c, knee[1] + size * (.15 + .19 * rng()), knee[2] + size * .25 * s];
    const bark = bare ? colors.dryStem : colors.sageBark;
    stem(surface, base, knee, size * (bare ? .031 : .015), size * .018, bark, 5);
    stem(surface, knee, top, size * .018, size * .01, bark);
    for (let j = 0; j < (bare ? 3 : 5); j++) {
      const branch = a + (rng() - .5) * 2.7, reach = (.13 + rng() * .19) * size;
      const tip = [top[0] + Math.cos(branch) * reach, top[1] + size * (.13 + rng() * .20), top[2] + Math.sin(branch) * reach];
      stem(surface, top, tip, size * (bare ? .012 : .006), size * .003, bark);
      if (bare) continue;
      const leafColor = rng() < .68 ? colors.sage : colors.sageLight;
      for (let k = 0; k < 6; k++) {
        const t = .24 + k * .11, phi = branch + k * 2.4;
        const lx = mix(top[0], tip[0], t), ly = mix(top[1], tip[1], t), lz = mix(top[2], tip[2], t);
        const a0 = surface.vertex([lx, ly, lz], leafColor, .7);
        const a1 = surface.vertex([lx + size * (.037 * Math.cos(phi) - .014 * Math.sin(phi)), ly + size * .022, lz + size * (.037 * Math.sin(phi) + .014 * Math.cos(phi))], leafColor);
        const a2 = surface.vertex([lx + Math.cos(phi) * size * .092, ly + size * .049, lz + Math.sin(phi) * size * .092], leafColor, 1.15);
        surface.triangle(a0, a1, a2);
      }
    }
  }
}

// Stunted conifers are sparse on the exposed ridge. Branches are flattened
// into uneven, swept sprays, and leave views through to the rock beneath.
function windPrunedFir(surface, colors, rng, x, y, z, height) {
  const sway = .18 + rng() * .24;
  const base = [x, y - .045, z], top = [x + height * sway, y + height, z + height * .06];
  stem(surface, base, top, height * .031, height * .005, colors.bark, 5);
  for (let i = 0; i < 27; i++) {
    const t = .15 + i / 34, direction = i * 2.4 + .45 * rng();
    const c = Math.cos(direction), s = Math.sin(direction);
    const reach = height * ((1 - t) * (.52 + .42 * rng()) + .055);
    const start = [mix(x, top[0], t), mix(y, top[1], t), mix(z, top[2], t)];
    const end = [start[0] + c * reach + .11 * height, start[1] + (.10 - .17 * (1 - t)) * height, start[2] + s * reach];
    stem(surface, start, end, height * .017, height * .004, colors.bark, 3);
    for (let j = 0; j < 6; j++) {
      const progress = .15 + j * .145;
      const bx = mix(start[0], end[0], progress), by = mix(start[1], end[1], progress), bz = mix(start[2], end[2], progress);
      for (const sign of [-1, 1]) {
        const width = reach * (.12 + .10 * rng()) * (1.15 - progress);
        const tx = bx - sign * width * s + c * width * .7, tz = bz + sign * width * c + s * width * .7;
        const a = surface.vertex([bx - .022 * height * c, by, bz - .022 * height * s], colors.needleDark);
        const b = surface.vertex([bx + .075 * height * c, by + .036 * height, bz + .075 * height * s], colors.needle);
        const d = surface.vertex([tx, by + height * (.025 + .075 * rng()), tz], colors.needleTip);
        surface.triangle(a, b, d);
      }
    }
  }
}

function lookoutSurfaces(T, sample) {
  const structure = new Surface(T), glass = new Surface(T);
  const clapboards = new Surface(T,true), shingles = new Surface(T,true), apron = new Surface(T,true);
  const room = lookout.room, deck = lookout.deck, rng = randomStream(134);
  const color = hex => new T.Color(hex);
  const slab = color(0x8d8778), siding = color(0x735d4c), boards = color(0x796653);
  const eaves = color(0x4f4339), roofLip = color(0x52483c);
  const sash = color(0x594a3d), recess = color(0x4f4538), glassColor = color(0xa4bcc0),white=color(0xffffff);
  const corners = [[-room,-room],[-room,room],[room,room],[room,-room]];
  const ground = (x, z) => sample(...houseXZ(x, z));
  const cornerHeights=corners.map(([x,z])=>ground(x,z)).sort((a,b)=>a-b);
  const base=(cornerHeights[1]+cornerHeights[2])*.5+.075;
  const point = ([x, y, z]) => {
    const [gx, gz] = houseXZ(x, z);
    return [gx, base + y, gz];
  };
  function face(points, mat, brightness = 1, destination = structure) {
    const indices = points.map(p => destination.vertex(point(p), mat, brightness));
    if (indices.length === 4) destination.quad(...indices);
    else destination.triangle(...indices);
  }
  function box(x0, y0, z0, x1, y1, z1, mat, brightness = 1) {
    const a = [x0,y0,z0], b = [x1,y0,z0], c = [x1,y0,z1], d = [x0,y0,z1];
    const e = [x0,y1,z0], f = [x1,y1,z0], g = [x1,y1,z1], h = [x0,y1,z1];
    for (const quad of [[e,h,g,f],[a,b,c,d],[a,e,f,b],[d,c,g,h],[b,f,g,c],[a,d,h,e]]) face(quad, mat, brightness);
  }
  function beam(a, b, width, mat) { stem(structure, point(a), point(b), width * .72, width * .72, mat); }
  const balcony = 2.56, sill = 3.40, ceiling = 5.02;
  for (let side = 0; side < 4; side++) {
    const [ax, az] = corners[side], [bx, bz] = corners[(side + 1) % 4];
    const outwardX = (ax + bx) / (2 * room), outwardZ = (az + bz) / (2 * room);
    const along = (u, height, out = 0) =>
      [mix(ax, bx, u) + out * outwardX, height, mix(az, bz, u) + out * outwardZ];
    face([along(0, ground(ax, az) - base - .04), along(1, ground(bx, bz) - base - .04), along(1,.18), along(0,.18)], slab);
    // Bare-earth elevation has no masonry/fill under the actual roof. Tie the
    // plinth into a rocky toe wholly inside the protected gallery footprint.
    const shoulder=(t,out,inner)=>{
      const px=mix(ax,bx,t)*(1+out/room), pz=mix(az,bz,t)*(1+out/room);
      const [wx,wz]=houseXZ(px,pz), terrain=ground(px,pz);
      const h=inner?Math.max(terrain-.03,base+.015):terrain-.045;
      return apron.vertex([wx,h,wz],white,.91,wx/1.42,wz/1.42+(h-base)*.31);
    };
    for(let k=0;k<9;k++)
      apron.quad(shoulder(k/9,.025,true),shoulder((k+1)/9,.025,true),
        shoulder((k+1)/9,.83,false),shoulder(k/9,.83,false));
    const rows = 17, step = (sill - .18) / rows;
    for (let i = 0; i < rows; i++) {
      const y = .18 + i * step;
      const shade=(.75+.19*rng())*(y>1.85&&y<balcony?.60:1);
      const list=[along(0,y,.025),along(1,y,.025),along(1,y+step),along(0,y+step)];
      const shift=rng()*5;
      const ids=list.map((p,j)=>clapboards.vertex(point(p),white,shade,shift+(j===1||j===2?4.7:0),j>=2?.92:.02));
      clapboards.quad(...ids);
      face([along(0,y,.026),along(1,y,.026),along(1,y+.012,.022),along(0,y+.012,.022)],eaves,.57);
    }
    for (const u of [0, .2, .4, .6, .8, 1]) {
      const half = u === 0 || u === 1 ? .011 : .0075;
      face([along(u-half,sill,.034),along(u+half,sill,.034),along(u+half,ceiling,.034),along(u-half,ceiling,.034)], sash);
    }
    for (const y of [sill, sill+.86, ceiling - .065]) {
      face([along(0,y,.038),along(1,y,.038),along(1,y+.065,.038),along(0,y+.065,.038)], sash);
    }
    face([along(0,sill+.06,-.012),along(1,sill+.06,-.012),along(1,ceiling-.06,-.012),along(0,ceiling-.06,-.012)], glassColor, .91, glass);
    const edge = deck - room;
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      const railPoint = (u, h) => {
        const pos = along(u, h, edge);
        return [pos[0] + (bx - ax) / (2 * room) * (u * 2 - 1) * edge, h,
          pos[2] + (bz - az) / (2 * room) * (u * 2 - 1) * edge];
      };
      const post = railPoint(t, balcony);
      box(post[0]-.045,balcony,post[2]-.045,post[0]+.045,balcony+.9,post[2]+.045,boards);
      if (k === 4) continue;
      // The stair reaches the southwest corner of the gallery.
      if (!(side === 1 && k === 0)) {
        for (const h of [balcony + .38, balcony + .88]) beam(railPoint(t,h), railPoint(t+.25,h), .075, boards);
      }
      const anchor = along(t + .125, balcony - .68);
      beam(anchor, along(t + .125, balcony - .13, edge - .06), .11, eaves);
    }
  }
  // Board lines at the gallery lip, openable panels only on the lower storage facade.
  box(-deck,balcony-.16,-deck,deck,balcony,deck,boards,.82);
  // Closed storage shutter on the front, separate storage entry on the side.
  box(-.36,1.32,room+.028,.36,1.88,room+.051,recess);
  box(-.32,1.36,room+.054,.32,1.83,room+.064,siding,.79);
  box(room+.026,.14,-.32,room+.065,1.93,.54,recess);
  for(let i=0;i<5;i++)box(room+.065,.19,-.27+i*.155,room+.076,1.88,-.128+i*.155,siding,.82+.035*i);
  box(-room,ceiling-.03,-room,room,ceiling+.08,room,eaves);
  const lip = 3.0, ridgeH = 6.12, roofCorners = [[-lip,-lip],[lip,-lip],[lip,lip],[-lip,lip]];
  for (let side = 0; side < 4; side++) {
    const a = roofCorners[side], b = roofCorners[(side + 1) % 4];
    const line = (p,t,h) => [p[0]*(1-t), h, p[1]*(1-t)];
    face([line(a,0,ceiling),line(b,0,ceiling),line(b,0,ceiling+.13),line(a,0,ceiling+.13)],roofLip);
    for (let row = 0; row < 9; row++) {
      const t0 = row / 9, t1 = (row+1)/9;
      const y0 = mix(ceiling+.13,ridgeH,t0), y1 = mix(ceiling+.13,ridgeH,t1);
      const shade = .85 + .11 * rng();
      const facePoints=row===8?[line(a,t0,y0),line(b,t0,y0),[0,ridgeH,0]]:
        [line(a,t0,y0),line(b,t0,y0),line(b,t1,y1),line(a,t1,y1)];
      const indices=facePoints.map(p=>shingles.vertex(point(p),white,shade,(side%2?p[2]:p[0])/1.14,(p[1]-ceiling)*4.4));
      if(indices.length===3)shingles.triangle(...indices);
      else shingles.quad(...indices);
    }
  }
  // Visible on the south pitch in the 2015 reference photograph.
  const roofY=z=>ridgeH-(ridgeH-ceiling-.13)*z/lip+.025;
  face([[-.49,roofY(1.65),1.65],[.49,roofY(1.65),1.65],[.49,roofY(.95),.95],[-.49,roofY(.95),.95]],color(0x515862));
  for (let c=0;c<4;c++) {
    const x0=-.465+c*.24,x1=x0+.219;
    face([[x0,roofY(1.62)+.006,1.62],[x1,roofY(1.62)+.006,1.62],[x1,roofY(.99)+.006,.99],[x0,roofY(.99)+.006,.99]],color(0x314655));
  }
  const sx0 = -3.01, sx1 = -2.02, footZ = 6.63, headZ = 2.86;
  const stairGround = ground((sx0 + sx1) * .5, footZ) - base;
  for (const x of [sx0+.06,sx1-.06]) {
    beam([x,stairGround-.025,footZ],[x,balcony-.12,headZ],.13,eaves);
    beam([x,stairGround+.82,footZ],[x,balcony+.88,headZ],.075,boards);
    for (const t of [0,.5,1]) {
      const z = mix(footZ,headZ,t), y = mix(stairGround,balcony,t);
      box(x-.035,y-.06,z-.035,x+.035,y+.88,z+.035,boards);
    }
  }
  const numSteps = Math.max(13, Math.round((balcony-stairGround)/.18));
  for (let i = 0; i < numSteps; i++) {
    const a = (i+1)/numSteps, y = mix(stairGround,balcony,a);
    box(sx0,y-.065,mix(footZ,headZ,a)-.035,sx1,y,mix(footZ,headZ,i/numSteps)+.025,boards,.85+.15*rng());
  }
  return [structure, glass, clapboards, shingles, apron];
}

function gullGeometry(T) {
  const surface = new Surface(T), silver = new T.Color(0xc0c8c7);
  const white = new T.Color(0xf4eee3), grey = new T.Color(0x898f91), tips = new T.Color(0x383d3d);
  const beak = new T.Color(0xb89a58);
  // Forward is +z. Cranked, swept outer primaries give a readable gull silhouette
  // seen both against the sky and from the top of the bluff.
  for (const side of [-1, 1]) {
    const rows = [[.043,.05,.083,-.12],[.23,.084,.17,-.085],[.42,.12,.132,-.066],
      [.59,.095,.022,-.15],[.704,.061,-.112,-.198]];
    const strips = [];
    for (let i = 0; i < rows.length; i++) {
      const [x,y,front,rear] = rows[i], col = i >= 3 ? tips : silver;
      strips.push([surface.vertex([side*x,y,front],col),surface.vertex([side*x,y+.018,(front+rear)*.5],col,1.05),
        surface.vertex([side*x,y-.015,rear],i === 3 ? grey : col,.88)]);
      if (i) for (let k = 1; k < 3; k++) surface.quad(strips[i-1][k-1],strips[i][k-1],strips[i][k],strips[i-1][k]);
    }
    const tip = surface.vertex([side*.765,.038,-.212],white,.88);
    surface.triangle(strips.at(-1)[0], tip, strips.at(-1)[2]);
  }
  const body = [[-.30,.031,.014],[-.14,.072,.039],[.08,.084,.058],[.20,.066,.061],[.253,.054,.043]];
  const rings = body.map(([z,rx,ry]) =>
    Array.from({length:7},(_,i) => {
      const angle = TAU * i / 7;
      return surface.vertex([Math.cos(angle)*rx,.045+Math.sin(angle)*ry,z],Math.sin(angle)>.45&&z<.14?silver:white);
    }));
  for (let i = 1; i < rings.length; i++) {
    for (let j=0;j<7;j++) surface.quad(rings[i-1][j],rings[i][j],rings[i][(j+1)%7],rings[i-1][(j+1)%7]);
  }
  const bill = surface.vertex([0,.03,.329],beak);
  for(let i=0;i<7;i++) surface.triangle(rings.at(-1)[i],bill,rings.at(-1)[(i+1)%7]);
  const tail = [[-.072,.04,-.31],[-.092,.018,-.344],[.085,.018,-.344],[.064,.04,-.24]];
  surface.quad(...tail.map(p=>surface.vertex(p,white)));
  return surface.geometry();
}

// Fixed, irregularly distributed habitat patches. The route station here is
// distance remaining on the mapped spur (metres), not the run's progress.
const alpineCrops = [
  [204,4.8,1.20,.90], [197,6.3,1.75,.99], [184,-5.5,.8,.5],
  [163,-4.3,1.25,.63], [149,8.9,2.1,1.13], [130,4.3,.94,.59],
  [111,-6.8,1.45,.89], [86,6.1,1.52,.82], [55,-5.7,1.87,.92],
  [33,4.4,1.18,.64], [18,-7.0,1.05,.61], [5,4.7,1.12,.68]
];
const islandCrops = [[151,5.5,.65,.29],[126,-5.2,.85,.35],[71,8.8,.91,.47],[31,5.4,1.13,.49],[9,4.9,.84,.40]];
const firPockets = [[198,7.1,.79],[139,-8.6,.84],[98,6.2,.70],[48,8.3,.91],[13,-7.0,.96]];
const coreopsisPockets = [[150,-4.3,1.00], [121,6.5,1.23], [89,4.3,.82], [49,-6.8,1.15], [17,5.1,.76]];
const sagePockets = [[159,7.2],[135,-3.9],[114,4.0],[103,-8.4],[78,-4.7],[62,7.2],[36,4.2],[24,-6.8],[4,-5.0]];

function palette(T) {
  const entries = {rock:0xffffff,chip:0xecebe1,straw:0xb49d6b,oat:0xb9aa72,seed:0xcdbb8c,
    sage:0x787e63,sageLight:0x9d9f7f,sageBark:0x82765d,dryStem:0x958675,
    sedge:0x737f4e,fescue:0x899051,lichen:0x9b9f66,bark:0x6e5e49,grassFan:0xf4eee2,
    needle:0x516644,needleTip:0x73805d,needleDark:0x394f3e};
  return Object.fromEntries(Object.entries(entries).map(([name, value]) => [name,new T.Color(value)]));
}

function fillGround(T, frame, sample, island, colors, blockers) {
  const batches = new Map(), rng = randomStream(island ? 671 : 2467);
  const batchFor = (station) => {
    const key = Math.floor((station - frame.start) / 36);
    if (!batches.has(key)) batches.set(key, {stone:new Surface(T,true), plants:new Surface(T),fans:island?new Surface(T,true):null});
    return batches.get(key);
  };
  // Keep substantial objects off the centreline and out of adjacent bends.
  const centres = [];
  for (let s = frame.start; s < frame.end; s += 1.45) centres.push(frame.at(s));
  centres.push(frame.at(frame.end));
  function corridorClear(x, z, radius) {
    const safe = 1.03 + radius;
    return !centres.some(([px,pz]) => Math.abs(x-px)<safe && Math.abs(z-pz)<safe && (x-px)**2+(z-pz)**2<safe**2);
  }
  function addStone(s, x, z, rx, rz, height, angle, pale = false) {
    if (height > .15 && !corridorClear(x,z,Math.max(rx,rz)*.97)) return;
    if (!island && !isTrailLandmarkClear('rainier',x,z,Math.max(rx,rz)*.8)) return;
    stone(batchFor(s).stone, pale ? colors.chip : colors.rock, sample, rng, x,z,rx,rz,height,angle);
    if (height > .4) blockers.push({x,z,rx:rx*.91,rz:rz*.91,cs:Math.cos(angle),sn:Math.sin(angle)});
  }

  for (const [remaining,offset,radius,height] of island ? islandCrops : alpineCrops) {
    const s = frame.end - remaining;
    if (s < frame.start || s > frame.end) continue;
    const [x,z] = frame.at(s,offset), angle = rng()*TAU;
    addStone(s,x,z,radius,radius*(.63+.19*rng()),height,angle,true);
    const fragments = island ? 11 : 29;
    for (let i=0;i<fragments;i++) {
      const direction = angle + (rng()-.5)*4.3, d = radius*(.55 + 2.3*rng());
      const size = radius*(.06 + .45*rng()**2);
      addStone(s,x+Math.cos(direction)*d,z+Math.sin(direction)*d,size,size*(.4+.56*rng()),size*(.24+.6*rng()),angle+(rng()-.5)*.83);
    }
  }

  // Grass and loose talus occupy areas instead of forming a pair of route lines.
  // The prevailing patch rhythm has several wavelengths and differs by bank.
  for (let s=frame.start+.2; s < frame.end+.1; s += island ? .47 : .70) {
    const remaining = frame.end-s, offsetSign = rng() < .5 ? -1 : 1;
    const patch = .47 + .23*Math.sin(remaining*.12+offsetSign*1.6) + .22*Math.sin(remaining*.037+offsetSign*.45);
    const offset = offsetSign*(1.15 + 26*rng()**1.65), [cx,cz] = frame.at(s,offset);
    const batch = batchFor(s);
    if (rng() < patch + (island ? .32 : .08)) {
      const clumps = 2 + Math.floor(rng()*(island ? 13 : 6));
      for (let i=0;i<clumps;i++) {
        const x = cx+(rng()-.5)*3.4, z = cz+(rng()-.5)*3.0;
        if (!corridorClear(x,z,.09)) continue;
        const ground = sample(x,z);
        if (!Number.isFinite(ground) || (island && ground < 48)) continue;
        const height=(.15+rng()*(island?.41:.29))*(.77+patch*.43);
        grass(batch.plants,colors,rng,x,ground-.055,z,height,island);
        if(island)dryGrassFan(batch.fans,colors,rng,sample,x,z,height*(1.08+.54*patch));
      }
    }
    const fragments = island ? (rng() < .22 ? 1 : 0) : 3 + Math.floor(rng()*5);
    for (let i=0;i<fragments;i++) {
      const x=cx+(rng()-.5)*4.7, z=cz+(rng()-.5)*4.7, size=(.055+.42*rng()**2.5)*(island?.67:1);
      addStone(s,x,z,size,size*(.45+.50*rng()),size*(.28+.43*rng()),.3+TAU*rng(),rng()<.3);
    }
    if (rng() < (island ? .35 : .92)) {
      const [x,z] = frame.at(s,offsetSign*(.12+1.18*rng()));
      const r = .019 + .046*rng();
      addStone(s,x,z,r,r*(.55+.4*rng()),r*(.2+.27*rng()),TAU*rng());
    }
  }
  if (island) {
    for (const [remaining,offset,size] of coreopsisPockets) {
      const s=frame.end-remaining;
      if (s<frame.start) continue;
      for(let i=0;i<3;i++) {
        const [x,z]=frame.at(clamp(s+(rng()-.5)*3,frame.start,frame.end),offset+(rng()-.5)*2.5);
        if (corridorClear(x,z,.6)) coastalShrub(batchFor(s).plants,colors,rng,x,sample(x,z),z,size*(.64+.42*rng()),true);
      }
    }
    for (const [remaining,offset] of sagePockets) {
      const s=frame.end-remaining;
      if (s<frame.start) continue;
      for(let i=0;i<5;i++) {
        const [x,z]=frame.at(clamp(s+(rng()-.5)*4.2,frame.start,frame.end),offset+(rng()-.5)*2);
        if (corridorClear(x,z,.55)) coastalShrub(batchFor(s).plants,colors,rng,x,sample(x,z),z,.36+.47*rng(),false);
      }
    }
  } else {
    for (const [remaining,offset,h] of firPockets) {
      const s=frame.end-remaining;
      if (s<frame.start) continue;
      for (let i=0;i<4;i++) {
        const [x,z]=frame.at(clamp(s+(rng()-.5)*3.3,frame.start,frame.end),offset+(rng()-.5)*1.6);
        if (isTrailLandmarkClear('rainier',x,z,1.15))
          windPrunedFir(batchFor(s).plants,colors,rng,x,sample(x,z),z,h*(.55+rng()*.69));
      }
    }
  }
  return batches.values();
}

// The long island route shares the species already modeled on the overlook spur.
export function dryIslandShrub(T) {
  const surface = new Surface(T);
  coastalShrub(surface,palette(T),randomStream(1227),0,0,0,1,true);
  return surface.geometry();
}

function addGulls(T, root, material, flightOverride) {
  // Curving paths follow the air above the north cove and the western bluff.
  // Each gull circles a separate patch of air. Their routes do not follow the player.
  const flights = [
    {x:-184,z:-49,h:65.6,rx:17,rz:12,speed:.31,phase:.4},
    {x:-239,z:18,h:72.5,rx:13,rz:29,speed:-.24,phase:2.8},
    {x:-270,z:50,h:65,rx:18,rz:33,speed:.23,phase:4.2},
    {x:-215,z:-68,h:59,rx:23,rz:13,speed:-.28,phase:.8}
  ];
  const mesh = new T.InstancedMesh(gullGeometry(T),material,flights.length);
  mesh.name = 'Western gulls above the Anacapa bluff';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  root.add(mesh);
  const bird = new T.Object3D();
  const targets=flights.map((_,index)=>({id:'gull-'+index,point:[0,0,0]}));
  return {
    mesh,targets,
    move(seconds) {
      flights.forEach((f,i) => {
        const theta = seconds * f.speed + f.phase, c = Math.cos(theta), s = Math.sin(theta);
        const rise = Math.sin(theta*2 + i);
        bird.position.set(f.x + f.rx*c,f.h + 1.8*rise,f.z+f.rz*s);
        bird.rotation.order = 'YXZ';
        bird.rotation.y = Math.atan2(-f.rx*s*f.speed,f.rz*c*f.speed);
        bird.rotation.x = -.075*Math.cos(theta*2+i);
        bird.rotation.z = Math.sign(f.speed)*(.13+.17*(1+rise)/2);
        bird.scale.setScalar(.91+.057*i);
        flightOverride?.(i,seconds,bird);
        bird.position.toArray(targets[i].point);
        bird.updateMatrix();
        mesh.setMatrixAt(i,bird.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

/** Attach fixed landmarks for the supplied mapped trail. sample returns metres of
 * elevation at local east/south. update receives actor foot [east,height,south]
 * or {x,z}, camera distance in metres and active scene time in seconds.
 * allows(x,z,paddingM) provides the optional plan collision test. dispose is idempotent.
 */
export function makeTrailLandmarks(T, scene, {id, route, sample, flightOverride}) {
  if (!Object.hasOwn(approach,id) || !Array.isArray(route) || route.length < 2 || typeof sample !== 'function') {
    throw new Error('A supported mapped trail and a ground-height sampler are required.');
  }
  const island = id === 'anacapa', frame = routeFrame(id,route), colors = palette(T);
  const root = new T.Group(), visibleBatches = [], textures = new Set(), materials = new Set(), blockers = [];
  const geometries = new Set();
  root.name = island ? 'East Anacapa terrace and gulls' : 'Mount Fremont ridge and lookout';
  let disposed = false;
  function own(material) {
    materials.add(material);
    return material;
  }
  function attach(data, material, name, range, zoomLimit) {
    if (!data.indices.length) return;
    const geo = data.geometry(), mesh = new T.Mesh(geo,material);
    mesh.name = name;
    root.add(mesh);
    geometries.add(geo);
    visibleBatches.push({mesh, sphere:geo.boundingSphere, range, zoomLimit});
    return mesh;
  }
  function photoMaterial(material, filename) {
    // Geometry is ready even when the detail tile is still in flight or fails.
    const loader = new T.TextureLoader();
    loader.load(new URL(filename,textureRoot).href, texture => {
      if (disposed) { texture.dispose(); return; }
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = 4;
      textures.add(texture);
      material.map = texture;
      material.color.set(0xffffff);
      material.needsUpdate = true;
    }, undefined, () => {});
  }
  const treadMaterial = own(new T.MeshBasicMaterial({color:island?0xa39171:0x989184,
    vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,forceSinglePass:true}));
  const stoneMaterial = own(new T.MeshLambertMaterial({color:0x999384,vertexColors:true,side:T.DoubleSide}));
  const vegetation = own(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  let grassMat=null;
  if(island) {
    // Thin dry blades transmit daylight; an opaque Lambert back face would
    // turn broad straw patches nearly black from one of the two walk directions.
    grassMat=own(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.31,alphaToCoverage:true}));
    grassMat.visible=false;
    new T.TextureLoader().load(new URL('terrace-grass.webp',textureRoot).href,texture=>{
      if(disposed){texture.dispose();return;}
      texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;textures.add(texture);
      grassMat.map=texture;grassMat.visible=true;grassMat.needsUpdate=true;
    },undefined,()=>{});
  }
  photoMaterial(treadMaterial,island?'terrace-tread.webp':'ridge-tread.webp');
  photoMaterial(stoneMaterial,'ridge-stone.webp');
  const ground = attach(makeTread(T,frame,sample,island),treadMaterial,'Natural compacted tread',Infinity,1500);
  if (ground) ground.renderOrder = 1;
  for (const batch of fillGround(T,frame,sample,island,colors,blockers)) {
    attach(batch.stone,stoneMaterial,'Embedded stone and scree',130,535);
    attach(batch.plants,vegetation,island?'Dry terrace plants':'Alpine turf and krummholz',93,300);
    if(grassMat)attach(batch.fans,grassMat,'Fine coastal grass and seed heads',76,166);
  }
  let birds = null;
  if (island) {
    birds = addGulls(T,root,vegetation,flightOverride);
    geometries.add(birds.mesh.geometry);
    birds.move(0);
  } else {
    const wood = own(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    const panes = own(new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
      opacity:.32,depthWrite:false,shininess:44,forceSinglePass:true}));
    const sides=own(new T.MeshLambertMaterial({color:0x745c4b,vertexColors:true,side:T.DoubleSide}));
    const roof=own(new T.MeshLambertMaterial({color:0x817362,vertexColors:true,side:T.DoubleSide}));
    photoMaterial(sides,'lookout-plank.webp');photoMaterial(roof,'lookout-shingle.webp');
    const [structure,glass,clapboards,shingles,apron] = lookoutSurfaces(T,sample);
    attach(structure,wood,'Fremont lookout exterior and stair',Infinity,5200);
    attach(clapboards,sides,'Painted clapboards below the lookout windows',Infinity,5200);
    attach(shingles,roof,'Hipped cedar-shingle roof',Infinity,5200);
    attach(apron,stoneMaterial,'Rock shoulder at the lookout footing',Infinity,800);
    const windows = attach(glass,panes,'Lookout glazing on all four sides',Infinity,1400);
    if (windows) windows.renderOrder = 2;
  }
  scene.add(root);
  return {
    watchTargets(group){return group==='gulls'&&birds?.mesh.visible?birds.targets:[];},
    update({foot, zoom = 4, elapsed = 0}) {
      if (disposed) return;
      const x = foot.x ?? foot[0], z = foot.z ?? foot[2];
      for (const {mesh,sphere,range,zoomLimit} of visibleBatches) {
        const dx = x-sphere.center.x, dz = z-sphere.center.z, limit = range+sphere.radius;
        mesh.visible = zoom < zoomLimit && dx*dx+dz*dz < limit*limit;
      }
      if (birds) {
        birds.mesh.visible = zoom < 470;
        if (birds.mesh.visible) birds.move(elapsed);
      }
    },
    allows(x,z,padding=.28) {
      if (!isTrailLandmarkClear(id,x,z,padding)) return false;
      for (const b of blockers) {
        const dx=x-b.x, dz=z-b.z;
        if (Math.abs(dx)>Math.max(b.rx,b.rz)+padding || Math.abs(dz)>Math.max(b.rx,b.rz)+padding) continue;
        const localX=(dx*b.cs+dz*b.sn)/(b.rx+padding), localZ=(-dx*b.sn+dz*b.cs)/(b.rz+padding);
        if (localX*localX+localZ*localZ < 1) return false;
      }
      return true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      birds?.mesh.dispose();
      for (const texture of textures) texture.dispose();
      for (const material of materials) material.dispose();
      for (const geometry of geometries) geometry.dispose();
      root.clear();
    }
  };
}
