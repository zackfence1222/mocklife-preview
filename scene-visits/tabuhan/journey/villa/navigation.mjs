const CELL = 6;
const RADIUS = .22;
const PROBES = [[0,0], [1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]];

function indexPolygons(polygons, accessor) {
  const cells = new Map();
  for (const polygon of polygons) {
    const points = accessor(polygon);
    const minX = Math.floor(Math.min(...points.map(p => p[0])) / CELL);
    const maxX = Math.floor(Math.max(...points.map(p => p[0])) / CELL);
    const minZ = Math.floor(Math.min(...points.map(p => p[1])) / CELL);
    const maxZ = Math.floor(Math.max(...points.map(p => p[1])) / CELL);
    for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
      const key = `${x},${z}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(polygon);
    }
  }
  return (x, z) => cells.get(`${Math.floor(x/CELL)},${Math.floor(z/CELL)}`) || [];
}

export function inPolygon(points, x, z) {
  let inside = false;
  for (let i = 0, j = points.length-1; i < points.length; j = i++) {
    const [ax, az] = points[i], [bx, bz] = points[j];
    if (Math.abs((x-ax)*(bz-az)-(z-az)*(bx-ax)) < 1e-7 &&
        x >= Math.min(ax,bx)-1e-7 && x <= Math.max(ax,bx)+1e-7 &&
        z >= Math.min(az,bz)-1e-7 && z <= Math.max(az,bz)+1e-7) return true;
    if ((az > z) !== (bz > z) && x < (bx-ax)*(z-az)/(bz-az)+ax) inside = !inside;
  }
  return inside;
}

export function navigation(data) {
  const surfaces = indexPolygons(data.surfaces, s => s.points);
  const blockers = indexPolygons(data.blockers, s => s);
  function support(x,z) {
    if (blockers(x,z).some(p => inPolygon(p,x,z))) return null;
    let result = null;
    for (const surface of surfaces(x,z)) {
      if (inPolygon(surface.points,x,z)) result = Math.max(result ?? -Infinity,surface.height);
    }
    return result;
  }
  function canStand(x,z) {
    return PROBES.every(([a,b]) => support(x+a*RADIUS,z+b*RADIUS) !== null);
  }
  function move(x,z,dx,dz) {
    const steps = Math.max(1,Math.ceil(Math.hypot(dx,dz)/.11));
    dx /= steps; dz /= steps;
    for (let i=0; i<steps; i++) {
      if (canStand(x+dx,z+dz)) { x+=dx; z+=dz; }
      else if (canStand(x+dx,z)) x+=dx;
      else if (canStand(x,z+dz)) z+=dz;
    }
    return [x, support(x,z) ?? data.height, z];
  }
  return { support, canStand, move };
}
