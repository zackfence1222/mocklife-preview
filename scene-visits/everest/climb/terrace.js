// Profiles are local, authored serac shoulders behind the fixed climbing lip.
// Each has a wind-packed rounded side and a shorter, steeper exposed ice face.
const shoulders=[
  [-6.2,5.1,4.1,1.0,.58,-.29], [3.6,6.3,3.0,.91,.76,.38],
  [-1.0,9.1,3.4,.81,.63,.09], [-8.4,10.0,3.0,1.1,.82,.32],
  [7.8,11.5,4.8,1.3,1.10,-.28], [-4.4,13.1,4.4,1.3,1.04,-.47],
  [2.4,15.2,3.7,.91,.92,.30], [-7.3,17.4,4.5,1.4,1.32,.21],
  [6.4,19.0,5.4,1.45,1.15,-.34],
];
// Broken, leaning slabs interrupt the longer wind shoulders in small groups.
// Heights merge into the same mesh as the snow under each slab.
const slabs=[
  [-3.8,7.1,1.03,.75,.53,-.38],[-4.95,7.85,.85,.59,.49,-.06],
  [-3.17,8.40,.62,.49,.34,.48], [2.6,8.0,1.38,.85,.72,.27],
  [4.0,7.55,.80,.67,.46,.53],[3.4,9.72,1.00,.64,.45,-.26],
  [-.85,13.7,1.65,1.00,.69,-.18],[6.1,13.1,1.39,.8,.81,-.54],
];
export function terraceRelief(x,z) {
  let h=0;
  for(const [cx,cz,length,depth,rise,angle] of shoulders) {
    const dx=x-cx,dz=z-cz,cs=Math.cos(angle),sn=Math.sin(angle);
    const along=(dx*cs+dz*sn)/length;
    if(Math.abs(along)>1.32)continue;
    const across=(-dx*sn+dz*cs)/depth+.19*Math.sin(2.8*along+.5*cx)+.12*along*along;
    const support=Math.max(0,1-Math.abs(along/1.32)**3);
    const face=across/(across<0?.58:1.35);
    h+=rise*support*support*Math.exp(-face*face);
  }
  for(const [cx,cz,w,d,rise,angle] of slabs){
    const dx=x-cx,dz=z-cz;
    if(Math.abs(dx)>w+d || Math.abs(dz)>w+d)continue;
    const cs=Math.cos(angle),sn=Math.sin(angle),u=(dx*cs+dz*sn)/w,v=(-dx*sn+dz*cs)/d;
    const a=Math.abs(u+.12*v),b=Math.abs(v-.13*u);
    const outline=Math.max(a,b,.64*a+.60*b);
    const edge=Math.min(1,Math.max(0,(1.05-outline)/.48));
    h+=rise*edge*edge*(3-2*edge)*Math.max(.2,1+.24*u+.12*v);
  }
  return h;
}
