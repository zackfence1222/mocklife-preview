// Dune 45's mapped northern ridge advances south. The GLO-30 surface supplies
// absolute height. Only the sub-cell wind edge, ripples and prints are modelled.
import {Batch,clamp} from './ten-trail-scenes-geometry.mjs';

const smooth = (t) => {const a=clamp(t,0,1);return a*a*(3-2*a);};

function centreline(route){
  // The final few metres turn from the ridge onto the summit point.
  const ridge=route.filter(p=>p[3]<route.at(-1)[3]-2), first=ridge[0], last=ridge.at(-1);
  const north=first[2], south=last[2];
  function eastAt(z){
    let lo=0,hi=ridge.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(ridge[mid][2]>z)hi=mid;else lo=mid;}
    const a=ridge[lo],b=ridge[hi];
    return a[0]+(b[0]-a[0])*(z-a[2])/(b[2]-a[2]);
  }
  const start=Math.floor(north)-88, end=Math.ceil(south)+88;
  const east=new Float64Array(end-start+1), normalScale=new Float64Array(east.length);
  for(let i=0;i<east.length;i++){
    const z=start+i;
    const dx=(eastAt(z+4)-eastAt(z-4))/8;
    normalScale[i]=Math.hypot(1,dx);
    // Walkers generally use a shoulder of the sharp edge. Keep their mapped
    // line on that shoulder, and allow the wind edge to meander across it.
    east[i]=(eastAt(z-3)+2*eastAt(z)+eastAt(z+3))*.25
      -normalScale[i]*(1.05+.76*Math.sin((z-north)*.032)+.34*Math.sin((z-north)*.088));
  }
  function frame(z){
    const index=clamp(z-start,0,east.length-1),lo=Math.min(east.length-2,Math.floor(index)),mix=index-lo;
    return [east[lo]+mix*(east[lo+1]-east[lo]),normalScale[lo]+mix*(normalScale[lo+1]-normalScale[lo])];
  }
  return {frame,north,south,start,end};
}

const vertexShader=`
  attribute float opacity;
  varying float cover;
  varying vec3 ground, face;
  varying vec2 ridge;
  void main(){
    ground=position;face=normal;ridge=uv;cover=opacity;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  precision highp float;
  varying float cover;varying vec3 ground,face;varying vec2 ridge;
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
  void main(){
    vec2 p=ground.xz;vec3 n=normalize(face);
    // West light grazes the mapped east-facing slip face. The actual mesh
    // normal determines the light break and exposes each change of bearing.
    float sun=max(0.,dot(n,normalize(vec3(-.86,.44,.23))));
    float aspect=smoothstep(.05,.66,sun);
    vec3 sand=mix(vec3(.665,.362,.210),vec3(.861,.607,.388),aspect);
    float broad=noise(p*.075)+.55*noise(p*.19);
    vec2 wind=vec2(.84,.38);
    float wave=dot(p,wind)*33.+4.1*noise(p*.58)+1.8*noise(p*1.34)+4.*sin(p.y*.094+p.x*.045);
    float ripple=sin(wave)+.27*sin(2.*wave+.65);
    float resolvable=1.-smoothstep(.72,3.15,fwidth(wave));
    float slip=smoothstep(.08,.45,n.x);
    float grain=(noise(p*66.)-.5)*(1.-smoothstep(.30,1.4,max(fwidth(p.x),fwidth(p.y))*66.));
    float trampling=1.-.48*exp(-.5*pow((ridge.x-1.1)/.8,2.));
    sand*=1.+.061*(broad-.77)+.060*ripple*resolvable*(1.-.66*slip)*trampling+.058*grain;
    gl_FragColor=vec4(sand,cover);
  }`;

export function makeDuneGround(ctx){
  const line=centreline(ctx.route);
  function lift(side,z){
    const endFade=smooth((z-line.start)/48)*smooth((line.end-z)/49);
    const width=side<0?20:14.5;
    const r=(Math.sqrt(side*side+.18)-Math.sqrt(.18))/width;
    return (2.60+.38*Math.sin((z-line.north)*.031)+.20*Math.sin((z-line.north)*.066))
      *Math.max(0,1-r)**2*endFade;
  }
  function support(x,z){
    const base=ctx.sample(x,z);
    if(z<=line.start||z>=line.end)return base;
    const [centre,norm]=line.frame(z);
    return base+lift((x-centre)/norm,z);
  }
  const b=new Batch(),offsets=[-100,-84,-68,-53,-39,-29,-23,-19,-15,-12,-9,-6,-4,-2.6,-1.6,-.85,-.4,0,.4,.85,1.6,2.6,4,6,9,12,15,19,23,29,39,53,68,84,100];
  let previous;
  const rows=Math.ceil((line.end-line.start)/1.45);
  for(let j=0;j<=rows;j++){
    const z=line.start+(line.end-line.start)*j/rows,[centre,norm]=line.frame(z),row=[];
    for(const side of offsets){
      const x=centre+side*norm;
      const cover=smooth((100-Math.abs(side))/40)*smooth((z-line.start)/45)*smooth((line.end-z)/45);
      row.push(b.vertex([x,ctx.sample(x,z)+lift(side,z)+.025,z],0xffffff,0,side,z,cover));
    }
    if(previous)for(let i=1;i<row.length;i++)b.quad(previous[i-1],row[i-1],row[i],previous[i]);
    previous=row;
  }
  const material=new ctx.T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new ctx.T.Mesh(b.geometry(ctx.T),material);
  mesh.name='Dune 45 · sub-cell wind edge on surveyed sand';mesh.renderOrder=1;
  ctx.resources.push(material);ctx.attach(mesh,6400);

  // Stay in the local DEM's full-weight interior, before its regional crossfade.
  const [w,s,e,n]=ctx.manifest.raster.local.extentLonLat;
  const [west,,north]=ctx.geo(w,n,0),[east,,south]=ctx.geo(e,s,0);
  const dx=.065*(east-west),dz=.065*(south-north);
  function allows(x,z){return x>west+dx&&x<east-dx&&z>north+dz&&z<south-dz;}
  return {support,allows};
}
