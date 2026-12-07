// A pair of ochre webbing wraps and the light keeper on their folded end.
// The camp section and the installed bridge use the same simulated joint.
// Local X crosses the rails, Y is up and Z runs along the ladder in metres.
export function makeLadderLashings(T, {railX, railY, railWidth, railHeight, joints}) {
  const positions = [], colors = [], indices = [];
  const webbing = new T.Color(0xb36132), keeper = new T.Color(0xdac79c);
  function panel(a, b, c, d, cloth) {
    const i = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) colors.push(cloth.r, cloth.g, cloth.b);
    indices.push(i, i+1, i+2, i, i+2, i+3);
  }
  for (const joint of joints) for (const side of [-1, 1]) {
    const halfWidth = railWidth / 2 + .007, halfHeight = railHeight / 2 + .006;
    const point = (x,y,z) => [side*(railX+x), railY+y, joint+z];
    const edge = [[-halfWidth,-halfHeight],[halfWidth,-halfHeight],
      [halfWidth,halfHeight],[-halfWidth,halfHeight]];
    for (const z of [-.057, .045]) {
      for (let k = 0; k < edge.length; k++) {
        const a = edge[k], b = edge[(k+1)%edge.length];
        panel(point(...a,z-.023),point(...b,z-.023),point(...b,z+.023),point(...a,z+.023),webbing);
      }
    }
    // The loose end is folded along the outer face, clear of the boot surface.
    const flap = (z,t,over=0) => point(halfWidth+.004+.033*t+over,halfHeight-.017-.090*t,z+.064*t);
    panel(flap(.023,0),flap(.067,0),flap(.067,1),flap(.023,1),webbing);
    panel(flap(.018,.46,.002),flap(.073,.46,.002),flap(.073,.62,.002),flap(.018,.62,.002),keeper);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.98,side:T.DoubleSide}));
  mesh.name = '梯节双道赭色绑带与浅色收尾'; mesh.receiveShadow = true;
  return mesh;
}
