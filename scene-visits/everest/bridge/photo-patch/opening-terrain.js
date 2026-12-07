import * as T from "three";
import {createGlacierDetail} from "./glacier-detail.js?v=bridge-valley";
import {openingEye} from "./opening-layout.mjs";

const folder = new URL("./opening/", import.meta.url);

async function read(file, Type) {
  const response = await fetch(new URL(file, folder));
  if (!response.ok) throw new Error("冰缝环境加载失败");
  return new Type(await response.arrayBuffer());
}

export async function loadOpeningTerrain(renderer, center, rotation, lighting, projection) {
  const [vertices, faces, solid] = await Promise.all([
    read("vertices.bin", Float32Array),
    read("indices.bin", Uint32Array),
    read("opaque.bin", Uint32Array),
  ]);
  if (vertices.length % 5 || faces.length % 3) throw new Error("冰缝环境数据无效");
  const albedo = projection.openingPlate.value;
  const projectionMask = projection.openingCoverage.value;
  const count = vertices.length / 5;
  const points = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const point = new T.Vector3();
  for (let index = 0; index < count; index++) {
    point.fromArray(vertices,index*5).applyQuaternion(rotation).add(center);
    point.toArray(points,index*3);
    uv[index*2] = vertices[index*5+3];
    uv[index*2+1] = vertices[index*5+4];
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position",new T.BufferAttribute(points,3));
  geometry.setAttribute("uv",new T.BufferAttribute(uv,2));
  geometry.setIndex(new T.BufferAttribute(faces,1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const photoCamera = new T.Vector3(...openingEye).applyQuaternion(rotation).add(center);
  const material = await createGlacierDetail(renderer,albedo,center.toArray(),lighting.profile.sunDirection,photoCamera,{
    crop:true,
    projectionMask,
    openingProjection:projection,
  });
  const surface = new T.Mesh(geometry,material);
  surface.name = "H3 registered phototerrain";
  surface.renderOrder = 2;
  const depthGeometry = new T.BufferGeometry();
  depthGeometry.setAttribute("position",geometry.attributes.position);
  depthGeometry.setIndex(new T.BufferAttribute(solid,1));
  depthGeometry.computeBoundingSphere();
  const depth = new T.Mesh(depthGeometry,new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide}));
  depth.renderOrder = -1;
  const shadow = new T.Mesh(depthGeometry,lighting.shadowMaterial());
  shadow.receiveShadow = true;
  shadow.renderOrder = 3;
  const layer = new T.Group();
  layer.add(depth, surface, shadow);
  layer.userData.source = albedo;
  return layer;
}
