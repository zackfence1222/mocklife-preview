// A short, simulated set of old steps in the current season's fixed line.
// One indexed surface supplies the drawn snow, the physical collider and the sole contacts.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const BOOT_CELL=.625,STEP=BOOT_CELL/24;
export const WALL_ROW_OFFSETS=Object.freeze([2.24,3.37,4.52]);
export function createWallFooting(g,gate){
  if(!gate||gate.aux||gate.endM-gate.startM<8)return null;
  const base=g.at(gate.startM),ahead=g.at(gate.startM+5);
  const span=Math.hypot(ahead.x-base.x,ahead.z-base.z);
  if(span<4.8)return null;
  const fx=(ahead.x-base.x)/span,fz=(ahead.z-base.z)/span;
  const world=(stationM,side)=>{
    const along=stationM-gate.startM;
    return {x:base.x+along*fx+side*fz,z:base.z+along*fz-side*fx};
  };
  const local=(x,z)=>({at:gate.startM+(x-base.x)*fx+(z-base.z)*fz,side:(x-base.x)*fz-(z-base.z)*fx});
  const rows=WALL_ROW_OFFSETS.map((offset,index)=>{
    const station=gate.startM+offset;
    const make=(kind,at,side,foot,rx,rz)=>{
      const p=world(at,side);
      return {kind,at,side,foot,rx,rz,x:p.x,z:p.z,index};
    };
    return {index,at:station,demand:[55,63,58][index],
      deep:make('deep',station-.113,[.51,.55,.49][index],'Left',.183,.253),
      high:make('high',station+.125,[-.108,.105,-.126][index],index===1?'Left':'Right',.115,.161)};
  });
  const marks=rows.flatMap(row=>[row.deep,row.high]);
  const startM=rows[0].at-.50,endM=rows.at(-1).at+.50;
  const lower=values=>Math.floor((Math.min(...values)-.68)/BOOT_CELL)*BOOT_CELL;
  const upper=values=>Math.ceil((Math.max(...values)+.68)/BOOT_CELL)*BOOT_CELL;
  const xs=marks.map(mark=>mark.x),zs=marks.map(mark=>mark.z);
  const minX=lower(xs),maxX=upper(xs),minZ=lower(zs),maxZ=upper(zs);
  const bounds={minX,minZ,maxX,maxZ};
  const width=Math.round((maxX-minX)/STEP)+1,length=Math.round((maxZ-minZ)/STEP)+1;
  let patch=null;
  function wornShape(mark,a,b){
    const toe=b+[-.18,.20,-.07][mark.index]*a+.009*Math.sin(a*19+mark.index*2);
    const nx=toe/(mark.rx*(1+.14*clamp(a/mark.rz,-1,1))),nz=a/mark.rz;
    const irregular=1+.074*Math.sin(3.3*nx+1.8*nz+mark.index)+.052*Math.sin(7.4*nz-1.2*nx);
    return {radial:Math.hypot(nx,nz)/irregular,nx,nz};
  }
  function inSeat(mark,x,z){
    const p=local(x,z);
    return wornShape(mark,p.at-mark.at,p.side-mark.side).radial<.88;
  }
  function sample(x,z){
    if(!patch||x<minX||x>=maxX||z<minZ||z>=maxZ)return null;
    const u=(x-minX)/STEP,v=(z-minZ)/STEP;
    const i=Math.floor(u),j=Math.floor(v);
    if(i<0||j<0||i>=width-1||j>=length-1)return null;
    const k=j*width+i,dx=u-i,dz=v-j,lower=dx+dz<=1;
    const a=patch.positions,k3=3*k+1,A=a[k3],B=a[k3+3],C=a[k3+width*3],D=a[k3+width*3+3];
    return lower?A+(B-A)*dx+(C-A)*dz:D+(C-D)*(1-dx)+(B-D)*(1-dz);
  }
  function build(bootGround){
    // Sample the actual walker's .625 m substrate, including its triangle diagonal.
    for(const hold of marks)hold.base=bootGround(hold.x,hold.z);
    if(marks.some(hold=>!Number.isFinite(hold.base)))return null;
    const positions=new Float32Array(3*width*length),colors=new Float32Array(4*width*length);
    const visible=new Float32Array(width*length),indices=[],tintIndices=[];
    for(let j=0;j<length;j++)for(let i=0;i<width;i++){
      const k=j*width+i,x=minX+i*STEP,z=minZ+j*STEP,{at,side}=local(x,z),bed=bootGround(x,z);
      let y=bed,tint=[.44,.55,.59],alpha=0;
      for(const mark of marks){
        const deep=mark.kind==='deep',a=at-mark.at,b=side-mark.side;
        if(Math.abs(a)>.55||Math.abs(b)>.43)continue;
        const {radial,nx,nz}=wornShape(mark,a,b);
        if(radial>=1.55)continue;
        const floor=1-smooth(.62,1.01,radial);
        // Cut into the supporting slope. The old boot has flattened the seat;
        // a few centimetres of kicked-out snow remain against its lower edge.
        const seat=clamp(.77*(mark.base-bed)-(deep?.072:.031),deep?-.18:-.11,.012);
        const rim=Math.exp(-((radial-1.03)**2)/.052)*(1-smooth(-.54,.84,nz));
        const chipped=.70+.23*Math.sin(nx*5.3+nz*7+mark.index);
        const scratch=(.5+.5*Math.cos(100*(b+.11*a)+mark.index))**4*floor;
        y+=floor*seat+rim*chipped*(deep?.035:.019)-scratch*.004;
        const grain=.030*Math.sin(38*a+23*b)*Math.sin(54*b-11*a);
        const shade=.32+.28*rim+.08*(1-floor)-.04*floor+.04*scratch+grain;
        tint=[shade*.90,shade*1.02+.018,shade*1.09+.028];
        alpha=Math.max(alpha,.55*floor+.33*rim);
      }
      positions.set([x,y,z],3*k);colors.set([...tint,alpha],4*k);visible[k]=alpha;
    }
    for(let j=0;j<length-1;j++)for(let i=0;i<width-1;i++){
      const k=j*width+i,a=k+width,b=k+1,d=a+1;
      indices.push(k,a,b,b,a,d);
      if(Math.max(visible[k],visible[a],visible[b])>.012)tintIndices.push(k,a,b);
      if(Math.max(visible[b],visible[a],visible[d])>.012)tintIndices.push(b,a,d);
    }
    patch={positions,colors,indices:Uint32Array.from(indices),tintIndices:Uint32Array.from(tintIndices)};
    return patch;
  }
  return {gateId:gate.id,startM,endM,rows,bounds,world,local,sample,inSeat,build,release(){patch=null;},get ready(){return !!patch;}};
}
