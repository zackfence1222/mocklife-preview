import {surveyBuffer} from './survey-buffer.mjs';
import {getTrail,isNewTrail,hasTenWorldContext} from './national-trails.mjs';
// Terrain contract: metres in the route's east/up/south frame, with authored 1:1 vertical scale.
import * as T from './assets/snow-trek-pr7/vendor/three.module.js';

const degrees = Math.PI / 180;
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
// Registered photography supplies the broad hue; these small swatches supply
// centimetre-scale material. They are simulated, not sample surveys of the sites.
const mineralSite=Object.freeze({
  saolourenco:{tile:'basalt',span:2.2,face:12,shore:true},
  riffelsee:{tile:'talus',span:2.45,face:6.8},
  thingvellir:{tile:'basalt',span:2.1,face:9.5},
  lowerfalls:{tile:'talus',span:1.85,face:8.6},
  milford:{tile:'basalt',span:1.95,face:7.2},
  rainier:{tile:'talus',span:2.4,face:8.5},
  crissy:{tile:'basalt',span:1.9,face:7.5}
});
function smooth(lo, hi, value) {
  const t = clamp((value - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

function projection(m) {
  const [lon, lat] = m.originLonLat;
  const radius = m.earthRadiusM;
  const northScale = radius * degrees;
  const sin = Math.sin(lat * degrees), cos = Math.cos(lat * degrees);
  const eastScale = northScale * cos;
  function box(raster) {
    const [west, south, east, north] = raster.extentLonLat;
    return [(west - lon) * eastScale, (lat - north) * northScale,
      (east - lon) * eastScale, (lat - south) * northScale];
  }
  function world(east, height, south, out, offset) {
    const w = smooth(1800, 12500, Math.hypot(east, south));
    if (w === 0) {
      out[offset] = east; out[offset + 1] = height; out[offset + 2] = south;
      return;
    }
    const latRad = lat * degrees - south / radius;
    const deltaLon = east / (radius * cos);
    const s = Math.sin(latRad), c = Math.cos(latRad), meridian = c * Math.cos(deltaLon);
    const r = radius + height;
    out[offset] = east + (r * c * Math.sin(deltaLon) - east) * w;
    out[offset + 1] = height + (r * (sin * s + cos * meridian) - radius - height) * w;
    out[offset + 2] = south + (r * (sin * meridian - cos * s) - south) * w;
  }
  return {lon, lat, radius, eastScale, northScale, box, world};
}

function readGrid(meta, data, frame, nodata) {
  const {width, height} = meta;
  if (data.length !== width * height) throw Error('地形栅格尺寸不符');
  const [left, top, right, bottom] = meta.extentMetres || frame.box(meta);
  function read(x, z) {
    const u = (x - left) / (right - left) * width - .5;
    const v = (z - top) / (bottom - top) * height - .5;
    const i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || i + 1 >= width || j < 0 || j + 1 >= height) return NaN;
    const n = i + j * width, a = data[n], b = data[n + 1], c = data[n + width], d = data[n + width + 1];
    if (a === nodata || b === nodata || c === nodata || d === nodata) return NaN;
    const tx = u - i, tz = v - j;
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  }
  function weight(x, z) {
    return smooth(.005, .065, Math.min((x - left) / (right - left), (right - x) / (right - left),
      (z - top) / (bottom - top), (bottom - z) / (bottom - top)));
  }
  return {read, weight, width, height, box:[left, top, right, bottom]};
}

function shoreOverview(meta,frame) {
  if (!meta) return null;
  const bytes=Uint8Array.from(atob(meta.runs),c=>c.charCodeAt(0));
  const samples=new Float32Array(meta.width*meta.height);
  for (let i=0;i<bytes.length;) {
    const start=bytes[i]+256*bytes[i+1], count=bytes[i+2];
    i+=3;
    if (!count || start+count>samples.length || i+count>bytes.length) throw Error('岛岸数据不完整');
    for (let j=0;j<count;j++) samples[start+j]=bytes[i++]*meta.unitM;
  }
  return readGrid(meta,samples,frame,-32768);
}

function rasterSurface(local, region, shore, peak) {
  return function height(x, z) {
    const wide = region.read(x, z);
    let base = Number.isFinite(wide) ? wide * region.weight(x, z) : 0;
    if (shore) {
      const h=shore.read(x,z);
      if (Number.isFinite(h)) base += (h-base)*shore.weight(x,z);
    }
    if(peak){const h=peak.read(x,z);if(Number.isFinite(h))base+=(h-base)*peak.weight(x,z);}
    const nearby = local.read(x, z);
    if (shore && nearby===0) return 0;
    return Number.isFinite(nearby) ? base + (nearby - base) * local.weight(x, z) : base;
  };
}

function makeCorridor(route, metres, local) {
  const cell = Math.max(24, metres * 3), buckets = new Map();
  const key = (x, z) => x + z * 65536;
  for (let i = 1; i < route.length; i++) {
    const [x,,z] = route[i - 1], [endX,,endZ] = route[i];
    const dx = endX - x, dz = endZ - z;
    const segment = {x, z, dx, dz, denominator:dx * dx + dz * dz || 1};
    for (let iz = Math.floor((Math.min(z, endZ) - metres) / cell); iz <= Math.floor((Math.max(z, endZ) + metres) / cell); iz++) {
      for (let ix = Math.floor((Math.min(x, endX) - metres) / cell); ix <= Math.floor((Math.max(x, endX) + metres) / cell); ix++) {
        const k = key(ix, iz);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(segment);
      }
    }
  }
  return function allow(_oldX, _oldZ, x, z) {
    if (!Number.isFinite(local.read(x, z))) return false;
    const list = buckets.get(key(Math.floor(x / cell), Math.floor(z / cell)));
    if (!list) return false;
    for (const s of list) {
      const t = clamp(((x - s.x) * s.dx + (z - s.z) * s.dz) / s.denominator, 0, 1);
      if ((x - s.x - s.dx * t) ** 2 + (z - s.z - s.dz * t) ** 2 <= metres ** 2) return true;
    }
    return false;
  };
}

async function decodeTin(response) {
  // Static servers may transparently remove Content-Encoding. Accept both representations.
  const source = await response.arrayBuffer();
  let buffer = source;
  const bytes = new Uint8Array(source);
  if (bytes[0] === 31 && bytes[1] === 139) {
    const stream = new Blob([source]).stream().pipeThrough(new DecompressionStream('gzip'));
    buffer = await new Response(stream).arrayBuffer();
  }
  if (buffer.byteLength < 12) throw Error('地表网格不完整');
  const header = new Uint32Array(buffer, 0, 3);
  const [, count, faces] = header;
  if (header[0] !== 0x314e4954 || !count || !faces || buffer.byteLength !== 12 + 12 * (count + faces)) throw Error('地表网格尺寸不符');
  const deltas = new Int32Array(buffer, 12, count * 3);
  const field = new Float32Array(count * 3);
  let e = 0, h = 0, s = 0;
  for (let i = 0; i < deltas.length; i += 3) {
    e += deltas[i]; h += deltas[i + 1]; s += deltas[i + 2];
    field[i] = e / 100; field[i + 1] = h / 100; field[i + 2] = s / 100;
  }
  const faceDeltas = new Int32Array(buffer, 12 + count * 12);
  const indices = count < 65536 ? new Uint16Array(faceDeltas.length) : new Uint32Array(faceDeltas.length);
  let last = 0;
  for (let i = 0; i < indices.length; i++) {
    last += faceDeltas[i];
    if (last < 0 || last >= count) throw Error('地表索引越界');
    indices[i] = last;
  }
  return {field, indices};
}

// Used for cities and as an offline fallback when a dense survey derivative is unavailable.
function geographicGrid(frame, local, region, height, coastal, shore, peak, registered=false) {
  // Spend extra samples on the observed summit, not on every metre to the planet's edge.
  function peakAxis(axis,column) {
    if(!peak)return axis;
    const span=peak.box[column+2]-peak.box[column],count=column===0?peak.width:peak.height;
    const stride=Math.max(1,Math.floor(count/45));
    for(let k=0;k<count;k+=stride)axis.push(peak.box[column]+(k+.5)*span/count);
    axis.push(peak.crown[column]);
    return axis.sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>.05);
  }
  function axis(lo, hi, innerLo, innerHi, outerLo, outerHi) {
    const result = [];
    const innerSteps=coastal?16:84, outerSteps=coastal?16:registered?54:28;
    const intervals = [[lo, outerLo, 25], [outerLo, innerLo, outerSteps], [innerLo, innerHi, innerSteps],
      [innerHi, outerHi, outerSteps], [outerHi, hi, 25]];
    for (const [a,b,n] of intervals) for (let i = 0; i < n; i++) result.push(a + (b - a) * i / n);
    result.push(hi);
    return result;
  }
  const a = local.box, b = region.box;
  const xs = peakAxis(axis(-180 * frame.eastScale, 180 * frame.eastScale, a[0], a[2], b[0], b[2]),0);
  const zs = peakAxis(axis((frame.lat - 90) * frame.northScale, (frame.lat + 90) * frame.northScale, a[1], a[3], b[1], b[3]),1);
  const n = xs.length, field = new Float32Array(n * zs.length * 3), indices = [];
  for (let j = 0; j < zs.length; j++) for (let i = 0; i < n; i++) {
    const x = xs[i], z = zs[j], v = i + j * n;
    field[v * 3] = x; field[v * 3 + 1] = coastal ? 0 : height(x,z); field[v * 3 + 2] = z;
    if (i + 1 < n && j + 1 < zs.length) indices.push(v, v + n, v + 1, v + 1, v + n, v + n + 1);
  }
  if (!coastal) return {field, indices:Uint32Array.from(indices)};
  // The coarse planet supplies connected, level sea. Use *all* original coastline
  // samples for land. A resampled regional triangle can otherwise span a channel.
  const startLand = indices.length;
  const packed = Array.from(field);
  function sampledAxis(j) {
    const lo=local.box[j],hi=local.box[j+2],out=[];
    const layers=shore?[region,shore,local]:[region,local];
    for (const grid of layers) {
      const cells=j===0?grid.width:grid.height;
      const low=grid.box[j],span=grid.box[j+2]-low;
      for (let i=0;i<cells;i++) {
        const v=low+(i+.5)*span/cells;
        if (grid!==local && v>=lo && v<=hi)continue;
        if (grid===region && shore && v>shore.box[j] && v<shore.box[j+2])continue;
        out.push(v);
      }
    }
    return peakAxis(out.sort((a,b)=>a-b),j);
  }
  const ex=sampledAxis(0),sz=sampledAxis(1),cols=ex.length,rows=sz.length;
  const elevation=new Float32Array(cols*rows),vertices=new Int32Array(cols*rows).fill(-1);
  function use(i) {
    if(vertices[i]>=0)return vertices[i];
    const number=packed.length/3;vertices[i]=number;
    packed.push(ex[i%cols],elevation[i],sz[Math.floor(i/cols)]);
    return number;
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)elevation[j*cols+i]=Math.max(0,height(ex[i],sz[j]));
  for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const a=j*cols+i,b=a+1,c=a+cols,d=c+1;
    if(Math.max(elevation[a],elevation[b],elevation[c],elevation[d])<.05)continue;
    indices.push(use(a),use(c),use(b),use(b),use(c),use(d));
  }
  return {field:Float32Array.from(packed),indices:Uint32Array.from(indices),startLand};
}

function buildGeometry({field, indices, startLand=0}, frame, material, localBox, fallbackHeight) {
  const positions = new Float32Array(field.length), fieldAttr = new T.BufferAttribute(field, 3);
  for (let p = 0; p < field.length; p += 3) frame.world(field[p], field[p + 1], field[p + 2], positions, p);
  const all = new T.BufferGeometry();
  const pos = new T.BufferAttribute(positions, 3);
  all.setAttribute('position', pos);
  all.setIndex(new T.BufferAttribute(indices, 1));
  all.computeVertexNormals();
  const normals = all.getAttribute('normal');
  const group = new T.Group(), draws = new Map();
  const sizes = [8, 40, 200, 1000, 6000];
  const lookup = sizes.map(size => ({size, cells:new Map()}));
  const cellKey = (x, z) => x + z * 65536;
  const [left, top, right, bottom] = localBox;
  const radius = Math.max(1200, -left, -top, right, bottom) + 100;
  for (let face = 0; face < indices.length; face += 3) {
    const i = indices[face] * 3, j = indices[face + 1] * 3, k = indices[face + 2] * 3;
    const x = (field[i] + field[j] + field[k]) / 3, z = (field[i + 2] + field[j + 2] + field[k + 2]) / 3;
    const r = Math.max(Math.abs(x), Math.abs(z));
    const section = r < 2200 ? 700 : r < 18000 ? 6500 : r < 108000 ? 55000 : Infinity;
    const drawKey = Number.isFinite(section) ? section+'_'+Math.floor(x / section)+'_'+Math.floor(z / section) : 'planet';
    if (!draws.has(drawKey)) draws.set(drawKey, []);
    draws.get(drawKey).push(indices[face], indices[face+1], indices[face+2]);
    // Underfoot and camera clearance use the identical rendered triangles.
    if (face < startLand || r > radius + 1800) continue;
    const x0 = Math.min(positions[i],positions[j],positions[k]), x1 = Math.max(positions[i],positions[j],positions[k]);
    const z0 = Math.min(positions[i+2],positions[j+2],positions[k+2]), z1 = Math.max(positions[i+2],positions[j+2],positions[k+2]);
    if (x1 < -radius || x0 > radius || z1 < -radius || z0 > radius) continue;
    const span = Math.max(x1-x0,z1-z0);
    const level = lookup.find(l => span <= l.size * 1.35);
    if (!level) continue;
    for (let zz = Math.floor(z0/level.size); zz <= Math.floor(z1/level.size); zz++) {
      for (let xx = Math.floor(x0/level.size); xx <= Math.floor(x1/level.size); xx++) {
        const key = cellKey(xx,zz);
        if (!level.cells.has(key)) level.cells.set(key, []);
        level.cells.get(key).push(face);
      }
    }
  }
  for (const [name, faces] of draws) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',pos); g.setAttribute('normal',normals); g.setAttribute('field',fieldAttr);
    g.setIndex(new T.BufferAttribute(indices instanceof Uint16Array ? Uint16Array.from(faces) : Uint32Array.from(faces), 1));
    const bounds = new T.Box3(), v = new T.Vector3();
    for (const index of faces) bounds.expandByPoint(v.fromBufferAttribute(pos,index));
    g.boundingBox = bounds;
    g.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
    const mesh = new T.Mesh(g, material);
    mesh.name = 'Survey '+name;
    group.add(mesh);
  }
  let lastFace = -1;
  function onTriangle(face,x,z) {
    const a=indices[face]*3, b=indices[face+1]*3, c=indices[face+2]*3;
    const abx=positions[b]-positions[a], abz=positions[b+2]-positions[a+2];
    const acx=positions[c]-positions[a], acz=positions[c+2]-positions[a+2];
    const dx=x-positions[a], dz=z-positions[a+2], det=abx*acz-abz*acx;
    if (Math.abs(det)<1e-10) return NaN;
    const u=(dx*acz-dz*acx)/det, v=(abx*dz-abz*dx)/det;
    if (u < -1e-5 || v < -1e-5 || u+v > 1.00001) return NaN;
    lastFace=face;
    return positions[a+1]+u*(positions[b+1]-positions[a+1])+v*(positions[c+1]-positions[a+1]);
  }
  const world = new Float64Array(3);
  function sample(x,z) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x)>105000 || Math.abs(z)>105000) return NaN;
    if (Math.max(Math.abs(x),Math.abs(z)) < radius) {
      if (lastFace>=0) {const h=onTriangle(lastFace,x,z);if (Number.isFinite(h)) return h;}
      for (const level of lookup) {
        const faces=level.cells.get(cellKey(Math.floor(x/level.size),Math.floor(z/level.size)));
        if (!faces) continue;
        for (const face of faces) {const h=onTriangle(face,x,z);if (Number.isFinite(h)) return h;}
      }
    }
    frame.world(x,fallbackHeight(x,z),z,world,0);
    return world[1];
  }
  return {group, sample, dispose() {
    for (const child of group.children) child.geometry.dispose();
    group.clear(); all.dispose();
    for (const l of lookup) l.cells.clear();
  }};
}

const vertexShader = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  #ifndef BOOT_PATCH
    attribute vec3 field;
  #endif
  varying vec3 survey;
  varying vec3 groundNormal;
  varying float eyeDistance;
  varying float viewIncidence;
  varying float solarIncidence;
  void main() {
    #ifdef BOOT_PATCH
      survey=position;
    #else
      survey=field;
    #endif
    groundNormal=normal;
    vec4 eye=modelViewMatrix*vec4(position,1.);
    eyeDistance=length(eye.xyz);
    vec3 up=normalize(position+vec3(0.,6371008.8,0.));
    viewIncidence=max(0.,dot(normalize(cameraPosition-position),up));
    solarIncidence=dot(up,normalize(vec3(-.57,.67,.48)));
    gl_Position=projectionMatrix*eye;
    #include <logdepthbuf_vertex>
  }
`;
const fragmentShader = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform vec2 regionalAtlasOffset;
  uniform vec4 geographic, localBox, regionalBox, vistaBox, footBox, horizonBox, contactBox;
  uniform sampler2D earth, localPhoto, regionalPhoto, footPhoto, vistaPhoto, horizonPhoto, detailGrain, observedRock, shoreline, regionalAtlas;
  uniform vec4 shoreBox;
  uniform float rockOn, rockMetres, shoreOn, atlasOn, lensMetres;
  uniform float earthOn, localOn, regionalOn, footOn, vistaOn, horizonOn, grainOn, grainMetres;
  uniform float coastal, urban, haze, seconds;
  #ifdef ANACAPA_COAST
    uniform sampler2D anacapaTread;
    uniform vec4 anacapaTreadBox;
    uniform float treadOn, westShoreOn, coastTime;
    uniform sampler2D westShore;
    uniform vec4 westShoreBox, islandLightBox;
    uniform sampler2D islandLight;
    uniform float islandLightOn;
  #endif
  #ifdef SURVEYED_PARK
    uniform sampler2D parkLakeMap;
    uniform vec4 parkLakeExtent;
    uniform float parkLakeReady;
  #endif
  #ifdef URBAN_SURVEY
    uniform vec4 urbanRadii;
  #endif
  varying vec3 survey;
  varying vec3 groundNormal;
  varying float eyeDistance;
  varying float viewIncidence;
  varying float solarIncidence;

  #ifdef ANACAPA_COAST
  // Smooth gradients of a world-space noise field describe the orientations
  // of small wave facets. Random height at each corner breaks uniform rows.
  float seaHeightSeed(vec2 cell) {
    vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  vec2 seaSlope(vec2 p) {
    vec2 cell=floor(p), t=fract(p), s=t*t*(3.-2.*t);
    float a=seaHeightSeed(cell), b=seaHeightSeed(cell+vec2(1.,0.));
    float c=seaHeightSeed(cell+vec2(0.,1.)), d=seaHeightSeed(cell+vec2(1.));
    return 6.*t*(1.-t)*vec2(mix(b-a,d-c,s.y),mix(c-a,d-b,s.x));
  }
  #endif
  vec2 uvBox(vec2 xz,vec4 box) {
    vec2 q=(xz-box.xy)/max(box.zw-box.xy,vec2(.01));
    return vec2(q.x,1.-q.y);
  }
  float coverage(vec2 uv) {
    return smoothstep(.006,.067,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
  }
  vec3 ortho(vec3 below,sampler2D photo,vec4 box,float ready,vec2 xz) {
    if(ready<.5)return below;
    vec2 uv=uvBox(xz,box);
    float w=coverage(uv);
    if(w<=0.)return below;
    vec3 observed=texture2D(photo,clamp(uv,0.,1.)).rgb;
    // NAIP is delivered with black ocean/no-data outside the photographed footprint.
    float valid=smoothstep(.012,.067,dot(observed,vec3(.26,.55,.19)));
    return mix(below,observed,w*valid);
  }
  #ifdef URBAN_SURVEY
    // Each 1024px panel is an independently registered, north-up NAIP export.
    // The radial overlap spans city blocks on both banks. At an oblique angle the
    // projected ground footprint also eases detail into the next coarser survey.
    vec3 cityPanel(vec3 below,vec2 axis,float radius,vec2 corner,float distanceM,float pixelM) {
      float spatial=1.-smoothstep(radius*.50,radius*.95,distanceM);
      float texel=radius/512.;
      float weight=spatial*(1.-smoothstep(2.*texel,5.5*texel,pixelM));
      if(weight<.0001)return below;
      vec2 panelUV=.5+axis/(2.*radius);
      vec3 observed=texture2D(vistaPhoto,corner+.5*panelUV).rgb;
      float valid=smoothstep(.010,.059,dot(observed,vec3(.26,.55,.19)));
      return mix(below,observed,weight*valid);
    }
    vec3 cityOrtho(vec3 base,vec2 xz) {
      vec2 axis=vec2(xz.x,-xz.y);
      float r=length(xz);
      float pixelM=sqrt(length(dFdx(xz))*length(dFdy(xz)));
      vec3 c=base;
      if(vistaOn>.5){
        c=cityPanel(c,axis,urbanRadii.w,vec2(.5,0.),r,pixelM);
        c=cityPanel(c,axis,urbanRadii.z,vec2(0.,0.),r,pixelM);
        c=cityPanel(c,axis,urbanRadii.y,vec2(.5,.5),r,pixelM);
        c=cityPanel(c,axis,urbanRadii.x,vec2(0.,.5),r,pixelM);
      }
      float localRadius=.5*min(localBox.z-localBox.x,localBox.w-localBox.y);
      float localWeight=1.-smoothstep(localRadius*.49,localRadius*.96,r);
      return mix(c,ortho(c,localPhoto,localBox,localOn,xz),localWeight);
    }
  #endif
  // The unused corners of the two radial photographs carry the same global land mask.
  // This applies the regional ocean colour response to the open sea on the globe too.
  vec3 oceanOnGlobe(vec2 earthUV,vec3 globe) {
    vec2 ll=vec2(fract(earthUV.x),clamp(earthUV.y,0.,.999999))*vec2(4.,2.);
    vec2 block=floor(ll);
    vec2 corner=vec2(floor(block.x*.5)*1024.+mod(block.x,2.)*892.,block.y*892.);
    vec2 maskUV=(corner+2.+128.*fract(ll))/vec2(2048.,1024.);
    float ocean=clamp(2.-2.*texture2DLodEXT(regionalAtlas,maskUV,0.).a,0.,1.);
    float l=dot(globe,vec3(.26,.54,.20));
    // At a mixed coastal pixel, the higher-resolution source RGB preserves shore detail.
    float offshore=smoothstep(-.015,.045,globe.b-max(globe.r,globe.g))*(1.-smoothstep(.12,.33,l));
    float water=smoothstep(.06,.98,ocean)*mix(offshore,1.,smoothstep(.83,.995,ocean));
    return mix(globe,vec3(.066,.160,.222)+l*vec3(.39,.59,.64),water);
  }
  #ifdef FIELD_SURVEY
  vec3 fieldOrtho(vec3 below,sampler2D layer,vec4 box,float ready,vec2 xz){
    if(ready<.5)return below;
    vec2 uv=uvBox(xz,box);float radius=length(2.*uv-1.),span=min(box.z-box.x,box.w-box.y);
    float fade=(1.-smoothstep(.60,1.,radius))*(1.-smoothstep(1.15*span,3.8*span,lensMetres));
    return fade>0.?mix(below,ortho(below,layer,box,ready,xz),fade):below;
  }
  #endif
  // Both panels use local east/south metres and the same cartographic land mask.
  vec4 regionalContext(vec2 xz,vec2 earthUV,vec3 globe) {
    vec4 result=vec4(globe,1.);
    if(atlasOn<.5) return result;
    float radius=length(xz);
    vec2 axis=vec2(xz.x,-xz.y)+regionalAtlasOffset;
    float outer=1.-smoothstep(385000.,629000.,radius);
    #ifndef FIELD_SURVEY
      // Legacy regional atlases include a second packed global ocean mask in the unused corners.
      if(outer<1. && earthOn>.5)result.rgb=oceanOnGlobe(earthUV,globe);
    #else
      // The new NASA panels have ordinary geospatial alpha; they are not a global ocean mask.
      if(lensMetres>1800000.)return result;
      outer*=1.-smoothstep(200000.,1800000.,lensMetres);
    #endif
    if(outer>0.) {
      vec2 q=clamp(.5+axis/1264000.,vec2(.0005),vec2(.9995));
      vec4 tex=texture2D(regionalAtlas,vec2(.5+.5*q.x,q.y));
      result=mix(result,vec4(tex.rgb,clamp(2.*tex.a-1.,0.,1.)),outer);
    }
    float inner=1.-smoothstep(93000.,154000.,radius);
    #ifdef FIELD_SURVEY
      inner*=1.-smoothstep(140000.,660000.,lensMetres);
    #endif
    if(inner>0.) {
      vec2 q=clamp(.5+axis/312000.,vec2(.0005),vec2(.9995));
      vec4 tex=texture2D(regionalAtlas,vec2(.5*q.x,q.y));
      result=mix(result,vec4(tex.rgb,clamp(2.*tex.a-1.,0.,1.)),inner);
    }
    return result;
  }
  void main() {
    #include <logdepthbuf_fragment>
    vec2 xz=survey.xz;
    #ifndef BOOT_PATCH
      if(all(greaterThanEqual(xz,contactBox.xy))&&all(lessThanEqual(xz,contactBox.zw))) discard;
    #endif
    vec2 ll=vec2(geographic.x+xz.x/geographic.z,geographic.y-xz.y/geographic.w);
    vec2 earthUV=vec2((ll.x+180.)/360.,(ll.y+90.)/180.);
    vec3 n=normalize(groundNormal);
    float slope=1.-clamp(n.y,0.,1.);
    vec3 alpine=mix(vec3(.32,.37,.28),vec3(.52,.50,.46),smoothstep(1500.,2300.,survey.y+slope*410.));
    alpine=mix(alpine,vec3(.83,.86,.86),smoothstep(2550.,3320.,survey.y-slope*350.));
    vec3 site=mix(alpine,mix(vec3(.55,.52,.38),vec3(.46,.42,.38),slope),coastal);
    site=mix(site,vec3(.43,.44,.43),urban);
    vec3 globe=mix(mix(site,vec3(.38,.45,.41),.38),texture2D(earth,earthUV).rgb,earthOn);
    float nearRegion=coverage(uvBox(xz,regionalBox));
    vec4 context=regionalContext(xz,earthUV,globe);
    vec3 base=mix(context.rgb,site,nearRegion*(1.-max(earthOn,atlasOn)));
    vec3 c=base;
    float localLens=1.-smoothstep(5500.,32000.,lensMetres);
    float localReach=1.-smoothstep(12000.,57000.,eyeDistance);
    if(localLens*localReach>.0001) {
      #ifdef FIELD_SURVEY
        c=fieldOrtho(c,regionalPhoto,regionalBox,regionalOn,xz);
        c=fieldOrtho(c,horizonPhoto,horizonBox,horizonOn,xz);
      #else
        c=ortho(c,horizonPhoto,horizonBox,horizonOn,xz);
        c=ortho(c,regionalPhoto,regionalBox,regionalOn,xz);
      #endif
      #ifdef URBAN_SURVEY
        c=cityOrtho(c,xz);
      #else
        #ifdef FIELD_SURVEY
          c=fieldOrtho(c,vistaPhoto,vistaBox,vistaOn,xz);
          c=fieldOrtho(c,localPhoto,localBox,localOn,xz);
        #else
          c=ortho(c,vistaPhoto,vistaBox,vistaOn,xz);
          c=ortho(c,localPhoto,localBox,localOn,xz);
        #endif
      #endif
      c=ortho(c,footPhoto,footBox,footOn,xz);
      // Close to the hiker the more precise 3DEP shore and its stacks take over.
      // Beyond that, only actual land receives airplane photography.
      float land=mix(1.,context.a,atlasOn*smoothstep(3200.,9800.,length(xz)));
      #ifdef URBAN_SURVEY
        // The city surveys already carry corrected, hydrographically registered
        // water on both banks. Keep that observed river through the detailed city footprint.
        land=mix(land,1.,vistaOn*(1.-smoothstep(urbanRadii.z,urbanRadii.w*.94,length(xz))));
      #endif
      c=mix(base,c,localLens*localReach*land);
    }
    float phase=seconds;
    vec2 shoreUV=uvBox(xz,shoreBox);
    float coastCoverage=shoreOn*coverage(shoreUV);
    vec2 coastData=vec2(1.,0.);
    if(coastCoverage>0.) coastData=texture2D(shoreline,clamp(shoreUV,0.,1.)).rg;
    float shoreDistance=coastData.r*165.;
    float wet=(1.-smoothstep(.05,1.35,survey.y))*coastal
      *(1.-smoothstep(19500.,42000.,max(abs(xz.x),abs(xz.y))));
    wet*=mix(1.,max(1.-smoothstep(.02,.40,survey.y),smoothstep(.05,.90,coastData.g)),coastCoverage);
    // Even below the coastal atlas scale, connected measured water receives the
    // same ocean basis on either side of an airborne survey's acquisition edge.
    c=mix(c,base,wet);
    if(rockOn>.5 && eyeDistance<26000. && wet<.9) {
      // Note: slope = 1 - n.y = 1 - cos(theta), so 20° = 0.06, 30° = 0.134, 40° = 0.234!
      float shoreWall=coastal*smoothstep(.038,.22,slope);
      float talus=(1.-coastal)*smoothstep(.035,.22,slope);
      float nearTalus=(1.-coastal)*(1.-smoothstep(18.,62.,eyeDistance));
      float rockWeight=max(shoreWall,max(talus,nearTalus*.55));
      // Distance-adaptive dual-octave triplanar cliff mapping prevents WebGL mipmap collapse at 1.5-8 km
      // and replaces smeared nadir satellite green on steep fjord/alpine gneiss cliffs.
      float horizontal=max(.001,abs(n.x)+abs(n.z));
      float distScale=mix(1.,15.5,smoothstep(130.,6400.,eyeDistance));
      vec2 westA=vec2(xz.y,survey.y)/(rockMetres*distScale*.58), northA=vec2(xz.x,survey.y)/(rockMetres*distScale*.58);
      vec2 westB=vec2(xz.y*.72+survey.y*.18,survey.y*1.35)/(rockMetres*distScale*2.05), northB=vec2(xz.x*.72-survey.y*.18,survey.y*1.35)/(rockMetres*distScale*2.05);
      float nxWeight=abs(n.x)/horizontal;
      vec3 wallFine=mix(texture2D(observedRock,northA).rgb,texture2D(observedRock,westA).rgb,nxWeight);
      vec3 wallMacro=mix(texture2D(observedRock,northB).rgb,texture2D(observedRock,westB).rgb,nxWeight);
      vec3 wall=mix(wallFine,wallMacro,.44);
      vec2 broad=xz/(rockMetres*1.25*distScale);
      vec3 ground=texture2D(observedRock,mat2(.906,.423,-.423,.906)*broad).rgb;
      vec3 grain=mix(ground,wall,smoothstep(.045,.24,slope));
      float l=dot(grain,vec3(.26,.54,.20));
      float fissure=dot(wallFine,vec3(.30,.50,.20));
      rockWeight*=(1.-smoothstep(12500.,26000.,eyeDistance));
      c*=1.+rockWeight*clamp((l-.485)*2.35+(fissure-.49)*1.08,-.50,.60);
      c+=rockWeight*.28*(grain-l);
      // Aerial daylight on steep fjord/alpine cliffs exposes dark weathered gneiss & granite rather than nadir crest foliage
      float cliffExpose=max(shoreWall*.64*smoothstep(18.,135.,survey.y),smoothstep(.12,.34,slope)*smoothstep(25.,160.,survey.y)*.58)*(1.-smoothstep(11000.,24000.,eyeDistance));
      vec3 rockTone=mix(vec3(.23,.24,.24),vec3(.48,.46,.41),clamp((l-.28)*1.85,0.,1.));
      c=mix(c,rockTone*(.70+.62*fissure),cliffExpose);
    }
    if(grainOn>.5 && eyeDistance<180. && wet<.96) {
      // Photographed material-scale contrast is modulated by the local orthophoto.
      // A second rotated footprint breaks up repeating stones or grass tufts.
      vec2 fine=xz/grainMetres;
      vec2 rot=mat2(.78,.626,-.626,.78)*fine*.64+vec2(9.8,5.2);
      vec3 grain=texture2D(detailGrain,fine).rgb;
      vec3 mixedGrain=mix(grain,texture2D(detailGrain,rot).rgb,.32);
      float l=dot(mixedGrain,vec3(.26,.53,.21));
      float detail=clamp((l-.43)*1.08,-.31,.32);
      float weight=(1.-smoothstep(48.,170.,eyeDistance))*(1.-wet);
      c*=1.+detail*weight;
      c+=weight*(mixedGrain-l)*.13;
    }
    #ifdef FIELD_GROUND
    if(grainOn>.5 && rockOn>.5 && eyeDistance<5400. && wet<.99){
      float groundWeight=(1.-smoothstep(25.,170.,eyeDistance))*(1.-wet);
      float scree=texture2D(detailGrain,xz/grainMetres).g;
      float soil=texture2D(detailGrain,mat2(.92,.39,-.39,.92)*xz/(grainMetres*3.15)).r;
      vec2 wallUV=vec2(dot(xz,vec2(.76,.65)),survey.y)*vec2(.040,.068);
      float rock=texture2D(observedRock,wallUV).g;
      float block=texture2D(observedRock,xz*.012).g;
      float grass=smoothstep(.28,.72,block+.14*sin(xz.x*.04-xz.y*.037))*(1.-smoothstep(.055,.37,slope));
      vec3 floorMat=mix(vec3(.37,.36,.34),vec3(.49,.49,.35),grass);
      #ifdef VOLCANIC_CAPE
        floorMat=mix(vec3(.39,.277,.203),vec3(.45,.391,.247),grass);
      #endif
      #ifdef ICELAND_RIFT
        floorMat=mix(vec3(.30,.309,.279),vec3(.40,.445,.288),grass);
      #endif
      float stones=clamp((scree-.425)*2.18+(soil-.40)*.36,-.46,.68);
      c=mix(c,mix(floorMat,c,.24)*(1.+stones),.83*groundWeight);
      float middle=(1.-smoothstep(850.,5400.,eyeDistance))*smoothstep(20.,160.,eyeDistance)*(1.-wet)*localLens;
      float face=smoothstep(.055,.38,slope);
      c*=1.+middle*((rock-.47)*.62*face+(block-.44)*.31);
      #ifdef ICELAND_RIFT
        vec3 heath=mix(vec3(.26,.279,.246),vec3(.40,.422,.295),grass);
        c=mix(c,heath*(.87+.31*block),.32*middle);
      #endif
    }
    #endif
    float sunDot=dot(n,normalize(vec3(-.54,.73,-.42)));
    float coastalAlpine=mix(1.-coastal,1.,smoothstep(18.,140.,survey.y));
    float alpineRelief=smoothstep(.038,.22,slope)*coastalAlpine*smoothstep(120.,950.,eyeDistance)*(1.-smoothstep(18000.,34000.,eyeDistance));
    float daylight=mix(.90+.16*sunDot,.72+.46*sunDot,alpineRelief);
    // Non-periodic multi-scale rock strata & vertical glacial chutes on distant alpine & fjord slopes
    if(rockOn>.5 && alpineRelief>.01 && wet<.5){
      vec2 macroUV=mat2(.84,.54,-.54,.84)*xz*.0032+vec2(survey.y*.0048,-survey.y*.0035);
      float macroRock=texture2D(observedRock,macroUV).g;
      float strata=texture2D(observedRock,vec2(dot(xz,vec2(.0062,.0046)),survey.y*.0185)).r;
      float chute=texture2D(observedRock,vec2(dot(xz,vec2(.0145,-.0112)),survey.y*.0028)).b;
      c*=1.+alpineRelief*clamp((macroRock-.485)*.64+(strata-.49)*.58-(.50-chute)*.44,-.38,.46);
    }
    #ifdef ANACAPA_COAST
      // This light field is registered to the same 3DEP slopes as the island TIN.
      // R: direct ground light or swell exposure; G: sky obstruction or coastal
      // shadow on water; B: metres-to-shore/64. All three vary in world space.
      vec2 chainUV=uvBox(xz,islandLightBox);
      float chainWeight=islandLightOn*coverage(chainUV)*localLens;
      vec3 chain=vec3(.65,0.,1.);
      if(chainWeight>.001)chain=texture2D(islandLight,clamp(chainUV,0.,1.)).rgb;
      vec2 westUV=uvBox(xz,westShoreBox);
      float westWeight=westShoreOn*coverage(westUV)*localLens*(1.-smoothstep(1600.,4800.,eyeDistance));
      vec3 coastShape=vec3(1.,0.,.55);
      if(westWeight>.001)coastShape=texture2D(westShore,clamp(westUV,0.,1.)).rgb;
      // Two neighbouring measured walls receive different light. The narrow
      // runnels at their feet stay in shade even when the far ridge is sunlit.
      float cliff=westWeight*smoothstep(.045,.35,slope)*(1.-wet);
      daylight*=1.+cliff*(1.-chainWeight)*((coastShape.b-.55)*.69-coastShape.g*.28);
      float islandWall=chainWeight*(1.-wet)*(1.-smoothstep(-160.,-25.,xz.x))
        *mix(smoothstep(.015,.16,slope),1.,smoothstep(24.,85.,eyeDistance));
      if(islandWall>.001){
        // Lit slopes retain their NAIP hue. On the opposite face a skylit wall
        // is still readable, while a measured ravine receives less hemispheric fill.
        vec3 shade=vec3(.60,.72,.83)*(1.-.32*chain.g);
        float sun=smoothstep(.045,.94,chain.r);
        vec3 irradiance=mix(shade,vec3(1.30,1.22,1.09),sun);
        vec3 rockLight=c*irradiance+vec3(.019,.027,.034)*(1.-sun);
        c=mix(c,rockLight,islandWall);
        daylight=mix(daylight,1.,islandWall);
      }
      float damp=(1.-smoothstep(.75,5.6,survey.y))*cliff;
      c=mix(c,c*vec3(.53,.60,.63),damp);
      if(treadOn>.5 && wet<.25 && eyeDistance<580.){
        vec2 uv=uvBox(xz,anacapaTreadBox);
        float strip=texture2D(anacapaTread,clamp(uv,0.,1.)).r;
        float noise=grainOn>.5?texture2D(detailGrain,xz*.49).g:.45;
        float weight=smoothstep(.08,.9,strip+(.16*noise-.08));
        vec3 earth=mix(c,mix(vec3(.566,.479,.355),vec3(.68,.585,.445),westWeight),.64)*(1.+.78*(noise-.45));
        float broadSoil=texture2D(detailGrain,xz*.23).r;
        float lip=smoothstep(.08,.38,strip)*(1.-smoothstep(.44,.76,strip));
        vec3 pale=vec3(.65,.548,.412)*(1.+.75*(noise-.46)+.27*(broadSoil-.46));
        earth=mix(earth,pale,westWeight*.60);
        c*=1.-lip*westWeight*smoothstep(.36,.56,broadSoil)*.11;
        c=mix(c,earth,weight*.94*(1.-smoothstep(170.,580.,eyeDistance)));
      }
      // Real rock and soil swatches in vertical coordinates prevent a nadir
      // photograph smearing down the cliff. Fade the fine grains before aliasing.
      if(rockOn>.5 && grainOn>.5 && wet<.9 && eyeDistance<1850.){
        float profile=smoothstep(.038,.41,slope);
        vec2 face=vec2(dot(xz,vec2(.78,.63)), survey.y*.88+dot(xz,vec2(.06,-.04)));
        float faceGrain=texture2D(observedRock,face*.31).g;
        float seams=texture2D(observedRock,face*.075+vec2(.33,.71)).r;
        float soil=texture2D(detailGrain,xz*.72).g;
        float scale=(1.-smoothstep(180.,1850.,eyeDistance))*localLens;
        c*=1.+scale*(profile*((faceGrain-.45)*.54+(seams-.46)*.41)
            +(1.-profile)*(soil-.42)*.42*(1.-smoothstep(18.,175.,eyeDistance)));
      }
    #endif
    #ifdef VOLCANIC_CAPE
      // Colour still follows the photographed headland. Material variation below
      // the satellite pixel is representative tuff, dark lava and dry turf.
      float faceWeight=(1.-wet)*(1.-smoothstep(2100.,7300.,eyeDistance))*localLens;
      if(rockOn>.5 && faceWeight>.001){
        vec2 axis=vec2(.83,.55);
        vec2 faceUV=vec2(dot(xz,axis)*.020,survey.y*.058+dot(xz,vec2(.0014,-.0019)));
        float fracture=texture2D(observedRock,faceUV).g;
        float rubble=texture2D(detailGrain,mat2(.81,-.59,.59,.81)*xz*.11).g;
        float relief=smoothstep(.024,.35,slope);
        float faults=sin(survey.y*.213+dot(xz,vec2(.012,-.007))+fracture*2.55+.44*sin(xz.x*.034));
        float flow=smoothstep(.48,.83,faults)*relief;
        float undercut=smoothstep(.72,.96,faults)*relief;
        float lee=smoothstep(-.1,.7,dot(n,normalize(vec3(-.76,.36,.51))));
        float dry=smoothstep(.33,.68,rubble+.13*sin(dot(xz,vec2(.037,.043))))*(1.-relief);
        vec3 outcrop=mix(vec3(.27,.188,.143),vec3(.56,.365,.246),fracture);
        outcrop=mix(outcrop,vec3(.245,.224,.206)*(.78+.45*fracture),flow);
        outcrop*=.85+.23*lee-.09*undercut;
        vec3 mineral=mix(c*(.78+.38*rubble)+dry*vec3(.080,.084,.030),outcrop,.63*relief);
        c=mix(c,mineral,faceWeight);
        daylight=mix(daylight,.79+.27*dot(n,normalize(vec3(-.76,.62,.45))),faceWeight*.62);
      }
    #endif
    // A near-horizontal gaze crosses the lower atmosphere. Looking down to the
    // sea from above the coast has a much shorter optical path through that air.
    float opticalDistance=max(0.,eyeDistance-160.)*mix(1.,.065,smoothstep(.06,.86,viewIncidence));
    float atmosphere=haze*(1.-exp(-opticalDistance*mix(.000020,.000029,coastal)));
    float regionalLight=localLens*(1.-smoothstep(115000.,340000.,eyeDistance));
    c*=mix(1.,daylight,regionalLight);
    if(wet>.001) {
      float fetch=sin(dot(xz,vec2(.009,.012)))+sin(dot(xz,vec2(-.014,.004)))*.65;
      float longWave=sin(dot(xz,vec2(.028,.04))+phase*.48+fetch*2.3);
      float ripple=sin(dot(xz,vec2(.11,.14))+phase*.76+longWave*1.6+fetch);
      float visible=1.-smoothstep(480.,4400.,eyeDistance);
      vec3 water=mix(vec3(.145,.32,.415),vec3(.31,.49,.57),smoothstep(250.,9800.,eyeDistance));
      float shallows=coastCoverage*(1.-smoothstep(3.,78.,shoreDistance));
      water=mix(water,vec3(.22,.42,.445),shallows*.68);
      water+=visible*(.005*longWave+.006*ripple)+(.004*fetch);
      float fringe=coastCoverage*(1.-smoothstep(2.,15.,shoreDistance));
      float wash=fringe*smoothstep(.30,.94,longWave+.20*ripple);
      water=mix(water,vec3(.67,.73,.71),wash*.38);
      #ifdef VOLCANIC_CAPE
        float surfBand=fringe*coastData.g*(.28+.72*smoothstep(-.6,.85,longWave+.28*ripple));
        water=mix(water,vec3(.78,.85,.82),surfBand*.77);
      #endif
      #ifdef ANACAPA_COAST
        // NAIP resolves dark kelp / pale shoals around the surveyed cove. At
        // water level use their registered colour as a base for moving swells.
        vec2 localUV=uvBox(xz,footBox);
        vec3 photographed=texture2D(footPhoto,clamp(localUV,0.,1.),2.45).rgb;
        float nautical=smoothstep(.004,.061,photographed.b-photographed.r)
          *smoothstep(.036,.19,dot(photographed,vec3(.26,.55,.19)));
        float aerial=coverage(localUV)*footOn*nautical;
        float gleam=smoothstep(.23,.88,ripple)*smoothstep(-.35,.85,longWave);
        float wisp=sin(dot(xz,vec2(.58,.41))+phase*1.02+1.9*longWave);
        float bay=smoothstep(.075,.43,dot(photographed,vec3(.21,.56,.23)));
        vec3 waterTint=mix(vec3(.066,.205,.239),vec3(.20,.383,.405),bay);
        water=mix(water,waterTint,aerial*.79);
        if(westShoreOn>.5){
          // Swell arrives in groups. Vary both phase and cross-chop with a
          // continuous, world-locked field so crests never cross the channel
          // as evenly spaced parallel stripes at a walker's eye level.
          vec2 shelter=vec2(sin(xz.y*.019+xz.x*.006),sin(xz.x*.014-xz.y*.009));
          vec2 surface=xz+shelter*9.;
          float group=.5+.5*sin(dot(surface,vec2(.032,-.022))+.29*phase);
          float chop=sin(dot(surface,vec2(.13,-.089))-.53*phase+1.7*shelter.y);
          float facets=texture2D(detailGrain,surface*vec2(.021,.034)+vec2(phase*.002,0.)).g-.5;
          float grazingView=1.-smoothstep(.035,.40,viewIncidence);
          float textureNear=visible*(1.-.55*grazingView);
          water+=textureNear*(longWave*.013+ripple*.005+chop*.016+facets*.042);
          water+=textureNear*gleam*(.20+.80*group)*vec3(.020,.029,.031);
          water=mix(water,vec3(.35,.48,.54),grazingView*.23);
          // Reflect the actual sky light off small tilted facets. Suppress the
          // high-frequency term once a pixel spans several metres of chop.
          float facetLOD=1.-smoothstep(1.5,13.,max(length(dFdx(xz)),length(dFdy(xz))));
          if(facetLOD>.005){
            mat2 windFrame=mat2(.87,.49,-.49,.87);
            vec2 windCoords=windFrame*surface;
            vec2 setSlope=seaSlope(windCoords*vec2(.052,.10)+vec2(.04,-.09)*coastTime);
            vec2 capillary=seaSlope(vec2(-windCoords.y,windCoords.x)*vec2(.17,.29)+vec2(.12,.21)*coastTime);
            vec2 chopNormal=windFrame[0]*(setSlope.x*.17+capillary.y*.10)
                +windFrame[1]*(setSlope.y*.27-capillary.x*.08);
            chopNormal+=vec2(.06*chop,.055*ripple)+vec2(.44,-.3)*facets;
            vec3 halfVector=normalize(normalize(cameraPosition-survey)+normalize(vec3(-.57,.64,.51)));
            float flash=pow(max(0.,dot(normalize(vec3(chopNormal.x,1.,chopNormal.y)),halfVector)),118.);
            water+=facetLOD*(.24+.66*group)*flash*vec3(.23,.27,.26);
          }
        }else{
          water+=visible*(.026*longWave+.013*ripple+.011*wisp)+visible*gleam*vec3(.036,.045,.049);
        }
        water=mix(water,vec3(.69,.77,.74),fringe*smoothstep(.54,.93,ripple*.45+longWave*.68)*.40);
        if(chainWeight>.001 && chain.b<.998){
          float metres=64.*chain.b;
          float exposure=smoothstep(.37,.86,chain.r);
          // A set of crests shoals and breaks on separate portions of a headland.
          // The crest travels toward the actual shoreline, leaves aerated water
          // behind it and drains back. No circle around a rock, camera-facing card
          // or horizontal stripe across the strait.
          float surfaceNoise=texture2D(detailGrain,xz*.027+vec2(coastTime*.001,0.)).g;
          float run=dot(xz,vec2(.049,.038))+.8*sin(xz.x*.095+xz.y*.036)+1.4*surfaceNoise;
          float group=.5+.5*sin(run+.79*sin(run*.73-.31)+.44*coastTime);
          float beat=fract(coastTime/7.8+.22*sin(run)+.085*sin(run*2.31));
          float reach=5.+14.*exposure;
          float front=mix(reach,.5,smoothstep(.025,.62,beat));
          float aa=clamp(.46*fwidth(metres),.32,2.1);
          float coming=smoothstep(.02,.23,beat)*(1.-smoothstep(.58,.75,beat));
          float crest=(1.-smoothstep(.25,1.65+aa,abs(metres-front)))*coming;
          float lace=clamp(1.-abs(metres-(front+2.4))/(4.1+aa),0.,1.)*coming;
          float retreat=smoothstep(.48,.68,beat)*(1.-smoothstep(.7,1.,beat));
          float runback=(1.-smoothstep(.7,3.2+aa,abs(metres-mix(1.,7.8,beat))))*retreat;
          float turbulence=texture2D(detailGrain,xz*.047+vec2(coastTime*.008,-coastTime*.004)).r;
          float broken=smoothstep(.24,.69,group*.63+.52*turbulence);
          float shelf=smoothstep(14.,26.,distance(xz,vec2(-191.2,-63.3)));
          float white=clamp(crest+.38*lace+.43*runback,0.,1.)*broken*exposure*shelf;
          float mist=exp(-.12*metres)*(.11+.46*group)*(.28+.72*exposure);
          vec3 nearWater=mix(water,vec3(.19,.46,.48),mist);
          nearWater*=1.-.26*chain.g;
          water=mix(water,mix(nearWater,vec3(.82,.90,.87),.90*white),chainWeight);
        }
      #endif
      float surfaceView=1.-smoothstep(2500.,22000.,max(lensMetres,eyeDistance*.36));
      c=mix(c,water,wet*surfaceView);
    }
    #ifdef SURVEYED_PARK
      float parkDetail=1.-smoothstep(1200.,4800.,max(eyeDistance,lensMetres));
      // Tree shadows in an overhead photograph can look like charcoal mud when viewed horizontally;
      // lift dark ground texels smoothly toward shaded verdant park lawn while keeping sunlit paths intact.
      float parkLuma=dot(c,vec3(.24,.63,.13));
      float shadow=(1.-smoothstep(.11,.36,parkLuma))*parkDetail;
      vec3 shadedLawn=mix(vec3(.24,.30,.18),vec3(.31,.38,.23),clamp(parkLuma*3.1,0.,1.));
      c=mix(c,mix(shadedLawn,c*.64+vec3(.13,.17,.10),.32),shadow*.92);
      if(grainOn>.5 && eyeDistance<360.){
        float nearTurf=1.-smoothstep(45.,350.,eyeDistance);
        float turfA=texture2D(detailGrain,xz*1.35).g;
        float turfB=texture2D(detailGrain,mat2(.64,.77,-.77,.64)*xz*.36+vec2(3.7,1.9)).r;
        float greenness=smoothstep(-.01,.08,c.g-max(c.r*.84,c.b*.95));
        c*=1.+nearTurf*(.32+.68*greenness)*((turfA-.46)*.34+(turfB-.47)*.24);
      }
      if(parkLakeReady>.5 && parkDetail>.001){
        vec2 lakeUV=(xz-parkLakeExtent.xy)/(parkLakeExtent.zw-parkLakeExtent.xy);
        if(all(greaterThanEqual(lakeUV,vec2(0.)))&&all(lessThanEqual(lakeUV,vec2(1.)))){
          float mask=texture2D(parkLakeMap,lakeUV).r;
          float wave=sin(dot(xz,vec2(2.4,.84))+.77*seconds+sin(xz.x*.24+xz.y*.19))*.48+sin(dot(xz,vec2(-1.4,2.7))-.55*seconds)*.32;
          float grazing=1.-smoothstep(.04,.6,viewIncidence);
          vec3 lake=mix(vec3(.19,.29,.27),vec3(.34,.43,.43),grazing);
          lake+=vec3(.017,.021,.021)*wave*(1.-smoothstep(35.,200.,eyeDistance));
          c=mix(c,lake,parkDetail*mask);
        }
      }
      // Dissolve flat park ground beyond the local survey smoothly into verdant park haze (prevents dark Blue Marble horizon strip)
      float farPark=smoothstep(520.,2600.,eyeDistance)*(1.-smoothstep(.06,.45,viewIncidence))*localLens;
      c=mix(c,vec3(.56,.63,.57),farPark*.92);
    #endif
    #ifdef URBAN_SURVEY
      float farUrban=smoothstep(1600.,5600.,eyeDistance)*(1.-smoothstep(.04,.32,viewIncidence))*localLens;
      c=mix(c,vec3(.66,.72,.76),farUrban*.86);
    #endif
    vec3 air=mix(vec3(.72,.79,.83),vec3(.73,.80,.84),coastal);
    air=mix(air,vec3(.85,.89,.90),smoothstep(18000.,125000.,eyeDistance));
    #ifdef ANACAPA_COAST
      // Horizontal paths across several kilometres of ocean cross the marine
      // boundary layer. Close cliff and high-angle map views keep their contrast.
      float coastRange=max(0.,opticalDistance-80.);
      float seaAir=localLens*(1.-exp(-.000112*coastRange))*haze;
      c=mix(c,vec3(.49,.66,.76),min(.72,seaAir));
    #endif
    c=mix(c,air,clamp(atmosphere,0.,.98));
    float orbit=smoothstep(500000.,2300000.,lensMetres);
    if(orbit>0.){
      float sunlight=smoothstep(-.16,.78,solarIncidence);
      float limb=pow(1.-clamp(viewIncidence,0.,1.),3.8);
      c=mix(c,c*mix(.27,1.11,sunlight)+vec3(.17,.40,.60)*limb*mix(.16,.96,sunlight),orbit);
    }
    gl_FragColor=vec4(c,1.);
  }
`;

function makeSurfaceMaterials(m, frame) {
  const blank = new T.DataTexture(new Uint8Array([96,119,130,255]),1,1);
  blank.needsUpdate = true;
  const value = v => ({value:v});
  const uniforms = {
    geographic:value(new T.Vector4(frame.lon,frame.lat,frame.eastScale,frame.northScale)),
    contactBox:value(new T.Vector4(1,1,-1,-1)),
    localBox:value(new T.Vector4(...frame.box(m.raster.photo||m.raster.local))),
    regionalBox:value(new T.Vector4(...frame.box(m.raster.regionphoto || m.raster.region))),
    vistaBox:value(new T.Vector4()), footBox:value(new T.Vector4()), horizonBox:value(new T.Vector4()),
    rockOn:value(0), rockMetres:value(4), shoreOn:value(0), shoreBox:value(new T.Vector4()),
    observedRock:value(blank), shoreline:value(blank), regionalAtlas:value(blank), atlasOn:value(0), lensMetres:value(4),
    earth:value(blank), localPhoto:value(blank), regionalPhoto:value(blank), footPhoto:value(blank),
    vistaPhoto:value(blank), horizonPhoto:value(blank), detailGrain:value(blank),
    regionalAtlasOffset:value(m.id==='cygnes'
      ?new T.Vector2((frame.lon-2.28768958)*frame.eastScale,(frame.lat-48.85577708)*frame.northScale)
      :new T.Vector2()),
    earthOn:value(0), localOn:value(0), regionalOn:value(0), footOn:value(0), vistaOn:value(0),
    horizonOn:value(0), grainOn:value(0), grainMetres:value(2), coastal:value(m.medium==='coastal-land'?1:0),
    urban:value(m.id==='highline'?1:0), haze:value(1), seconds:value(0)
  };
  const city=m.raster.urbanAerial;
  const defines=city?{URBAN_SURVEY:1}:(isNewTrail(m.id)||m.id==='cygnes')?{FIELD_SURVEY:1}:{};
  if(m.parkWalk){
    defines.SURVEYED_PARK=1;
    uniforms.parkLakeMap=value(blank);uniforms.parkLakeExtent=value(new T.Vector4(-1,-1,1,1));uniforms.parkLakeReady=value(0);
  }
  if(mineralSite[m.id])defines.FIELD_GROUND=1;
  if(m.id==='anacapa-crossing'){
    defines.ANACAPA_COAST=1;
    uniforms.westShore=value(blank);uniforms.westShoreBox=value(new T.Vector4());
    uniforms.islandLight=value(blank);uniforms.islandLightBox=value(new T.Vector4());uniforms.islandLightOn=value(0);
    uniforms.westShoreOn=value(0);uniforms.coastTime=value(0);
    uniforms.anacapaTread=value(blank);uniforms.anacapaTreadBox=value(new T.Vector4());uniforms.treadOn=value(0);
  }
  if(m.id==='thingvellir')defines.ICELAND_RIFT=1;
  if(m.id==='saolourenco')defines.VOLCANIC_CAPE=1;
  if(city)uniforms.urbanRadii=value(new T.Vector4(...city.panelHalfExtentM));
  const standard = new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines});
  const patch = new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines:{...defines,BOOT_PATCH:1},
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1});
  return {uniforms,standard,patch,blank};
}

/**
 * Open a metric land scene. A rejected core request leaves no scene resources behind.
 * Optional imagery can arrive after the first usable terrain, and shares the caller's signal.
 * setContactBounds accepts the live patch returned by makeCwmContact. Keep it unset for elevated decks.
 */
export async function loadTrailTerrain(id,{signal}={}) {
  if (!getTrail(id)) throw Error('未知步道');
  signal?.throwIfAborted();
  const root = new URL('./assets/national-trails/'+id+'/',import.meta.url);
  const controller = new AbortController(), active = controller.signal;
  const resources = new Set(), bitmaps = new Set();
  let geometry, materials, disposed = false, bounds;
  function dispose() {
    if (disposed) return;
    disposed=true;
    signal?.removeEventListener('abort',dispose);
    controller.abort();
    geometry?.group.removeFromParent();
    geometry?.dispose();
    for (const resource of resources) resource.dispose();
    for (const img of bitmaps) img.removeAttribute('src');
    resources.clear(); bitmaps.clear();
  }
  signal?.addEventListener('abort',dispose,{once:true});
  async function get(filename) {
    const url = new URL(filename,root);
    const response = await fetch(url,{signal:active});
    if (!response.ok) throw Error('地形资料 '+url.pathname.split('/').pop()+' · '+response.status);
    return response;
  }
  function check() {active.throwIfAborted();}
  async function texture(file,key,on,{tile=false,box}={}) {
    if (!file) return false;
    let blobURL;
    try {
      const blob=await (await get(file)).blob();
      check();
      blobURL=URL.createObjectURL(blob);
      const img=new Image();
      img.src=blobURL;
      await img.decode();
      check();
      const tex=new T.Texture(img);
      tex.wrapS=tile||key==='earth'?T.RepeatWrapping:T.ClampToEdgeWrapping;
      tex.wrapT=tile?T.RepeatWrapping:T.ClampToEdgeWrapping;
      tex.anisotropy=tile||key==='footPhoto'||key==='localPhoto'||key==='vistaPhoto'?8:4;
      tex.needsUpdate=true;
      bitmaps.add(img);resources.add(tex);
      materials.uniforms[key].value=tex;materials.uniforms[on].value=1;
      if (box) materials.uniforms[box.key].value.fromArray(box.values);
      return true;
    } catch(error) {
      if (!active.aborted) console.warn('步道可选影像未载入',file,error.message);
      return false;
    } finally {if (blobURL) URL.revokeObjectURL(blobURL);}
  }
  try {
    const manifest=(await get('manifest.json')).json();
    const mineral=mineralSite[id];
    const baseDetailPromise=(id==='highline'||id==='cygnes'||isNewTrail(id))
      ?Promise.resolve(null)
      :get(id==='anacapa-crossing'?'terrain-detail.json?shore=2':'terrain-detail.json').then(r=>r.json()).catch(()=>null);
    const detail=Promise.all([manifest,baseDetailPromise]).then(([mDoc,baseDetail])=>{
      if(mDoc?.parkWalk && !mineral){
        return {
          textures:{},
          ...(baseDetail||{}),
          surfaceGrain:baseDetail?.surfaceGrain||{file:'../details/terrace-grass.webp',metres:1.65},
        };
      }
      if(!mineral)return baseDetail;
      return {
        textures:{},
        ...(baseDetail||{}),
        surfaceGrain:baseDetail?.surfaceGrain||{file:'../../ten-world-context/'+mineral.tile+'-ground.webp',metres:mineral.span},
        rockFace:baseDetail?.rockFace||{file:'../details/ridge-stone.webp',metres:mineral.face},
        ...(mineral.shore&&!baseDetail?.shore?{shore:{file:'../../ten-world-context/saolourenco-shore.png'}}:{})
      };
    });
    const [m,extra]=await Promise.all([manifest,detail]);
    check();
    if (m.id!==id || m.heightUnit!=='m' || !m.raster?.local || !m.raster?.region) throw Error('步道数据标识或地形单位不符');
    const frame=projection(m);
    materials=makeSurfaceMaterials(m,frame);
    for (const obj of [materials.standard,materials.patch,materials.blank]) resources.add(obj);
    const localPhotos=Promise.all([
      texture(m.raster.photo?.file,'localPhoto','localOn'),
      extra?.textures.foot?texture(extra.textures.foot.file,'footPhoto','footOn',
        {box:{key:'footBox',values:extra.textures.foot.extentMetres}}):Promise.resolve(false)
    ]);
    let startWide;
    const requestWide=async () => {
      if (active.aborted) return [];
      const city=m.raster.urbanAerial;
      const jobs=city?[texture(city.file,'vistaPhoto','vistaOn')]:[];
      const neighborhood=m.raster.neighborhood;
      if(neighborhood)jobs.push(texture(neighborhood.file,'horizonPhoto','horizonOn',{box:{key:'horizonBox',values:frame.box(neighborhood)}}));
      const summit=m.raster.peakPhoto;
      if(summit&&!city)jobs.push(texture(summit.file,'vistaPhoto','vistaOn',{box:{key:'vistaBox',values:frame.box(summit)}}));
      jobs.push(
        m.parkWalk ? Promise.resolve(false) : texture(m.regionalAtlasFile || (hasTenWorldContext(id)?'../../ten-world-context/'+id+'.webp':(!isNewTrail(id)?'regional-atlas.webp':null)),'regionalAtlas','atlasOn'),
        texture(m.raster.regionphoto?.file,'regionalPhoto','regionalOn'),
        texture('../../world/earth-blue-marble-2048.webp','earth','earthOn')
      );
      for (const name of ['vista','horizon']) {
        const layer=extra?.textures[name];
        if (layer) jobs.push(texture(layer.file,name+'Photo',name+'On',{box:{key:name+'Box',values:layer.extentMetres}}));
      }
      if (extra?.rockFace) {
        materials.uniforms.rockMetres.value=extra.rockFace.metres;
        jobs.push(texture(extra.rockFace.file,'observedRock','rockOn',{tile:true}));
      }
      if (extra?.shore) jobs.push(texture(extra.shore.file,'shoreline','shoreOn',
        {box:{key:'shoreBox',values:extra.shore.extentMetres||frame.box(m.raster.photo)}}));
      if (extra?.islandLight && materials.uniforms.islandLight){
        const {file,extentMetres}=extra.islandLight;
        jobs.push(texture(file,'islandLight','islandLightOn',{box:{key:'islandLightBox',values:extentMetres}}));
      }
      if (extra?.westShore && materials.uniforms.westShore){
        const {file,extentMetres}=extra.westShore;
        jobs.push(texture(file,'westShore','westShoreOn',{box:{key:'westShoreBox',values:extentMetres}}));
      }
      if (extra?.treadMask){
        jobs.push(texture(extra.treadMask.file,'anacapaTread','treadOn',{box:{key:'anacapaTreadBox',values:extra.treadMask.extentMetres}}));
      }
      if (extra?.surfaceGrain) {
        materials.uniforms.grainMetres.value=extra.surfaceGrain.metres;
        jobs.push(texture(extra.surfaceGrain.file,'detailGrain','grainOn',{tile:true}));
      }
      return Promise.all(jobs);
    };
    const beginWide=()=>startWide || (startWide=requestWide());
    const farPhotos=localPhotos.then(beginWide);
    const loadGrid=async name=>{
      const file=m.raster[name].file;
      return new Float32Array(await surveyBuffer(await get(file),file.endsWith('.gz')));
    };
    const meshRequest=extra?.mesh?get(extra.mesh).then(decodeTin).catch(error=>{
      if (!active.aborted) console.warn('采用基础测绘网格',error.message);
      return null;
    }):Promise.resolve(null);
    const [route,localData,wideData,tin,peakData]=await Promise.all([
      get(m.routeFile).then(r=>r.json()),loadGrid('local'),loadGrid('region'),meshRequest,m.raster.peak?loadGrid('peak'):null
    ]);
    check();
    const local=readGrid(m.raster.local,localData,frame,m.heightNoData);
    const regional=readGrid(m.raster.region,wideData,frame,m.heightNoData);
    const shore=tin ? null : shoreOverview(m.shoreOverview,frame);
    const peak=peakData?readGrid(m.raster.peak,peakData,frame,m.heightNoData):null;
    if(peak){
      let k=0;for(let i=1;i<peakData.length;i++)if(peakData[i]>peakData[k])k=i;
      peak.crown=[peak.box[0]+(k%peak.width+.5)*(peak.box[2]-peak.box[0])/peak.width,
        peak.box[1]+(Math.floor(k/peak.width)+.5)*(peak.box[3]-peak.box[1])/peak.height];
    }
    const base=rasterSurface(local,regional,shore,peak);
    const buffer=tin || geographicGrid(frame,local,regional,base,m.medium==='coastal-land',shore,peak,isNewTrail(id));
    geometry=buildGeometry(buffer,frame,materials.standard,local.box,base);
    geometry.group.name='Registered terrain · '+id;
    const allow=makeCorridor(route,m.corridorM,local);
    const u=materials.uniforms;
    const buildingImagery=id==='highline'?Object.freeze({
      get local(){return !disposed && u.localOn.value ? u.localPhoto.value : null;},
      get city(){return !disposed && u.vistaOn.value ? u.vistaPhoto.value : null;}
    }):null;
    return {
      m,route,allow,mesh:geometry.group,patchMat:materials.patch,sample:geometry.sample,substrate:geometry.sample,
      imageryForBuildings:buildingImagery?()=>buildingImagery:undefined,
      photoReady:localPhotos.then(photos=>photos.some(Boolean)),
      imageryReady:Promise.all([localPhotos,farPhotos]),
      triangles:buffer.indices.length/3, enhanced:!!tin,
      setContactBounds(patch) {bounds=patch;},
      updateZoom(distance) {
        if (distance>(buildingImagery?65:1500) && !disposed) beginWide();
        materials.uniforms.lensMetres.value=distance;
        materials.uniforms.haze.value=1-smooth(8500,115000,distance);
        materials.uniforms.seconds.value=(performance.now()/1000)%4096;
        const box=materials.uniforms.contactBox.value;
        if (bounds) box.set(bounds.minX+.002,bounds.minZ+.002,bounds.maxX-.002,bounds.maxZ-.002);
        else box.set(1,1,-1,-1);
      },
      dispose
    };
  } catch(error) {dispose();throw error;}
}
