import { BufferAttribute } from "three";

function splitSnowEdges(geometry, maxLength, inPatch) {
  const position = geometry.getAttribute("position");
  const previousNormals = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  const source = geometry.index.array;
  const edgeVertices = new Map();
  const vertexCount = position.count;
  const key = (a, b) => Math.min(a, b) * vertexCount + Math.max(a, b);
  const maxLength2 = maxLength * maxLength;

  function splitEdge(a, b) {
    const x1 = position.getX(a), z1 = position.getZ(a);
    const x2 = position.getX(b), z2 = position.getZ(b);
    if (!inPatch((x1 + x2) * .5, (z1 + z2) * .5)) return false;
    if ((x2 - x1) ** 2 + (z2 - z1) ** 2 <= maxLength2) return false;
    const edge = key(a, b);
    if (!edgeVertices.has(edge)) edgeVertices.set(edge, vertexCount + edgeVertices.size);
    return true;
  }

  let addedFaces = 0;
  for (let i = 0; i < source.length; i += 3) {
    const a = source[i], b = source[i + 1], c = source[i + 2];
    addedFaces += Number(splitEdge(a, b)) + Number(splitEdge(b, c)) + Number(splitEdge(c, a));
  }
  if (!addedFaces) return;

  const vertices = new Float32Array((vertexCount + edgeVertices.size) * 3);
  const normals = new Float32Array(vertices.length);
  const mapping = new Float32Array((vertexCount + edgeVertices.size) * 2);
  vertices.set(position.array);
  normals.set(previousNormals.array);
  mapping.set(uv.array);
  for (const [edge, index] of edgeVertices) {
    const a = Math.floor(edge / vertexCount), b = edge % vertexCount;
    for (let axis = 0; axis < 3; axis++) {
      vertices[index * 3 + axis] = (vertices[a * 3 + axis] + vertices[b * 3 + axis]) * .5;
    }
    const nx = normals[a * 3] + normals[b * 3];
    const ny = normals[a * 3 + 1] + normals[b * 3 + 1];
    const nz = normals[a * 3 + 2] + normals[b * 3 + 2];
    const length = Math.hypot(nx, ny, nz) || 1;
    normals.set([nx / length, ny / length, nz / length], index * 3);
    mapping[index * 2] = (mapping[a * 2] + mapping[b * 2]) * .5;
    mapping[index * 2 + 1] = (mapping[a * 2 + 1] + mapping[b * 2 + 1]) * .5;
  }

  const faces = new Uint32Array(source.length + addedFaces * 3);
  let write = 0;
  function triangle(a, b, c) {
    faces[write++] = a;
    faces[write++] = b;
    faces[write++] = c;
  }
  // Neighbouring triangles share each split edge. The transition faces stay
  // closed even where the finer mesh tapers out into the original crown.
  for (let i = 0; i < source.length; i += 3) {
    let a = source[i], b = source[i + 1], c = source[i + 2];
    let ab = edgeVertices.get(key(a, b));
    let bc = edgeVertices.get(key(b, c));
    let ca = edgeVertices.get(key(c, a));
    if (!ab && !bc && !ca) {
      triangle(a, b, c);
      continue;
    }
    if (ca && !bc) {
      [a, b, c] = [c, a, b];
      [ab, bc, ca] = [ca, ab, bc];
    }
    if (!ab) {
      [a, b, c] = [b, c, a];
      [ab, bc, ca] = [bc, ca, ab];
    }
    if (!bc) {
      triangle(a, ab, c);
      triangle(ab, b, c);
    } else if (!ca) {
      triangle(a, ab, c);
      triangle(ab, bc, c);
      triangle(ab, b, bc);
    } else {
      triangle(a, ab, ca);
      triangle(ab, b, bc);
      triangle(ca, bc, c);
      triangle(ab, bc, ca);
    }
  }

  geometry.setAttribute("position", new BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new BufferAttribute(mapping, 2));
  geometry.setIndex(new BufferAttribute(faces, 1));
}

export function refineSnowMesh(geometry) {
  splitSnowEdges(geometry, .042, (x, z) => x * x + (z - .55) ** 2 < 4.7 ** 2);
  splitSnowEdges(geometry, .030, (x, z) => x * x + (z - .55) ** 2 < 2.4 ** 2);
}
