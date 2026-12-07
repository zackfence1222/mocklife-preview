import * as T from "three";
import { farRail } from "../opening-layout.mjs";

export function farSnowShelf(parent, sample, ladderSlope, crossSlope, source, lighting) {
  const edgeGrid = new T.PlaneGeometry(1.16, 2.5, 36, 52);
  const scan = edgeGrid.attributes.position;
  const uv = edgeGrid.attributes.uv;
  for (let index = 0; index < scan.count; index++) {
    const across = scan.getX(index);
    const level = (scan.getY(index) + 1.25) / 2.5;
    const rough = Math.sin(across * 8.4) * .018 + Math.sin(across * 15.3 + 2.1) * .011;
    const taper = T.MathUtils.smoothstep(Math.abs(across), .34, 1.21);
    const lip = farRail + rough - taper * .31 + .03;
    const z = lip - level * 2.5;
    const measured = sample(across,z);
    // Outside the bearing, converge into the bank; a missing upper ray hit
    // can be metres below on the opposite side of the crevasse.
    const edge = T.MathUtils.smoothstep(Math.abs(across),.35,.58);
    const inner = edge>0 ? sample(Math.sign(across)*.35,z) : measured;
    const railSupport = .05 + ladderSlope * z + crossSlope * across - .004;
    const base = measured ?? -.21 + crossSlope * across + (z - farRail) * .19;
    const weight = (1 - T.MathUtils.smoothstep(level, 0, .09)) * (1 - taper);
    const edgeHeight = T.MathUtils.lerp(base, railSupport, weight);
    const irregularity = Math.sin(across * 13.2 + z * 8.1) * .007 + Math.sin(across * 33.5 - z * 29) * .004;
    const trim = .045 * Math.max(taper, T.MathUtils.smoothstep(level,.66,1));
    scan.setXYZ(index, across, T.MathUtils.lerp(edgeHeight,inner??edgeHeight,edge) + .012 + irregularity - trim - .18*edge, z);
    uv.setXY(index, .155 + (across+1.25)*.088, 1 - (.204 + (.89-level) * .108));
  }
  edgeGrid.computeVertexNormals();
  const material = new T.MeshBasicMaterial({ map:source, side:T.DoubleSide, toneMapped:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 });
  const mesh = new T.Mesh(edgeGrid,material);
  mesh.name = "Snow shelf beneath far ladder bearing";
  mesh.renderOrder = 1;
  const shadow = new T.Mesh(edgeGrid,lighting.shadowMaterial());
  shadow.receiveShadow = true;
  shadow.renderOrder = 3;
  parent.add(mesh,shadow);
}
