// The surveyed tread stays open. Off the tread, test the support under a
// person's next stance and the short lookout distance in all eight directions.
export function makeTrailFooting(height,{dropGrade=.60,riseGrade=.95}={}){
  const tested=new Map(),cell=.4,radius=1.65;
  const directions=Array.from({length:8},(_,n)=>[Math.sin(n*Math.PI/4)*radius,Math.cos(n*Math.PI/4)*radius]);
  return function safe(x,z,offset){
    if(offset<=1.05)return true;
    const ix=Math.round(x/cell),iz=Math.round(z/cell),key=ix+','+iz;
    if(tested.has(key))return tested.get(key);
    const cx=ix*cell,cz=iz*cell,h=height(cx,cz);
    const ok=Number.isFinite(h)&&directions.every(([u,v])=>{
      const dy=height(cx+u,cz+v)-h;
      return Number.isFinite(dy)&&dy>=-radius*dropGrade&&dy<=radius*riseGrade;
    });
    tested.set(key,ok);return ok;
  };
}
