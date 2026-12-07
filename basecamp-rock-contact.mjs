const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

function convexFootprint(points) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = order => {
    const edge = [];
    for (const p of order) {
      while (edge.length > 1 && cross(edge.at(-2), edge.at(-1), p) <= 0) edge.pop();
      edge.push(p);
    }
    return edge.slice(0, -1);
  };
  return [...half(points), ...half(points.slice().reverse())];
}

// Geometry and matrix are those of the registered high-detail GLB instance,
// expressed in camp-local metres. Low, partly buried layers remain walkable.
export function rockFootprint(T, geometry, instance, frame) {
  const p = new T.Vector3();
  const vertices = [];
  let top = -Infinity;
  const positions = geometry.getAttribute('position');
  for (let v = 0; v < positions.count; v++) {
    p.fromBufferAttribute(positions, v).applyMatrix4(instance);
    top = Math.max(top, p.y + frame.y0);
    vertices.push([p.x, p.z, p.y + frame.y0 - frame.walkingHeight(p.x, p.z) - .18]);
  }
  const exposed = vertices.filter(a => a[2] > 0).map(a => a.slice(0, 2));
  const indices = geometry.index;
  for (let i = 0; i < indices.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = vertices[indices.getX(i + j)], b = vertices[indices.getX(i + (j + 1) % 3)];
      if ((a[2] > 0) === (b[2] > 0)) continue;
      const t = a[2] / (a[2] - b[2]);
      exposed.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    }
  }
  const outline = convexFootprint(exposed);
  if (outline.length < 3) return null;
  const xs = outline.map(a => a[0]), zs = outline.map(a => a[1]);
  const bounds = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  return { outline, bounds, top };
}

export function rockOccupies(rock, x, z, worldY, radius) {
  const [left, front, right, back] = rock.bounds;
  if (x < left - radius || x > right + radius || z < front - radius || z > back + radius
      || (Number.isFinite(worldY) && worldY > rock.top + radius)) return false;
  const p = [x, z], limit2 = radius * radius;
  let inside = true;
  for (let i = 0; i < rock.outline.length; i++) {
    const a = rock.outline[i], b = rock.outline[(i + 1) % rock.outline.length];
    if (cross(a,b,p) < 0) inside = false;
    const dx = b[0] - a[0], dz = b[1] - a[1], span2 = dx * dx + dz * dz;
    if (!span2) continue;
    const t = Math.max(0, Math.min(1, ((x-a[0])*dx + (z-a[1])*dz) / span2));
    if ((x-a[0]-dx*t)**2 + (z-a[1]-dz*t)**2 <= limit2) return true;
  }
  return inside;
}
