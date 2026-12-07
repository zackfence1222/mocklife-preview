// Adapt only the existing walking canvas. All metrics are real presented-frame intervals, never simulation ticks.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const round3=v=>+v.toFixed(3);
export function fieldPixelBudget(dpr,compact){
 const rawDpr=Math.max(0.5,Number.isFinite(dpr)?dpr:1);
 let mode='auto';
 let width=0,height=0,sized=false;
 let limit=round3(Math.min(rawDpr,compact?1.55:1.38));
 let minRatio=round3(compact?Math.min(limit,1.15):clamp(Math.min(limit,0.85),Math.min(limit,0.72),limit));
 let ratio=limit;
 let history=[],cool=0,time=0,ups=0,downs=0,slowStreaks=0,extremeSlowRun=0,severeSlow=false,lastEvent='budget';

 function computeBounds(w,h){
  const maxPx=compact
   ?(mode==='cinema'?1_100_000:mode==='fast'?740_000:900_000)
   :(mode==='cinema'?3_200_000:mode==='fast'?1_450_000:2_600_000);
  const capDpr=Math.min(rawDpr,compact
   ?(mode==='cinema'?1.68:mode==='fast'?1.48:1.58)
   :(mode==='cinema'?1.85:mode==='fast'?1.25:1.65));
  if(w>0&&h>0){
   const budgetDpr=Math.sqrt(maxPx/Math.max(w*h,1));
   const lowBound=Math.min(capDpr,compact?1.15:0.85);
   limit=round3(clamp(Math.min(capDpr,budgetDpr),lowBound,capDpr));
  }else{
   limit=round3(capDpr);
  }
  minRatio=round3(compact?Math.min(limit,1.15):clamp(Math.min(limit,0.92),Math.min(limit,0.78),limit));
 }

 function resize(w,h){
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return;
  if(sized&&w===width&&h===height)return;
  const first=!sized;
  width=w;height=h;sized=true;
  computeBounds(w,h);
  ratio=first?limit:round3(clamp(ratio,minRatio,limit));
  history=[];cool=0;extremeSlowRun=0;
 }

 function setMode(nextMode){
  const normalized=(nextMode==='fast'||nextMode==='cinema')?nextMode:'auto';
  if(normalized===mode)return mode;
  mode=normalized;
  computeBounds(width,height);
  ratio=limit;
  history=[];cool=0;time=0;ups=0;downs=0;slowStreaks=0;extremeSlowRun=0;severeSlow=false;
  lastEvent='mode:'+mode;
  return mode;
 }

 function reset(){
  history=[];extremeSlowRun=0;
 }

 function observe(ms){
  if(!Number.isFinite(ms)||ms<=0||ms>4500)return ratio;
  time+=ms;
  extremeSlowRun=ms>120?extremeSlowRun+1:0;
  history.push(ms);
  if(history.length>16)history.shift();
  if(time<cool)return ratio;
  if(extremeSlowRun>=6){
   severeSlow=true;
   if(ratio>minRatio+0.01){
    ratio=round3(Math.max(minRatio,+(ratio-0.18).toFixed(3)));
    downs++;
   }
   slowStreaks+=2;lastEvent='severe-slow';cool=time+2200;
   history=[];extremeSlowRun=0;
   return ratio;
  }
  if(history.length<12)return ratio;
  const a=history.slice().sort((x,y)=>x-y);
  const med=a[Math.floor(.50*(a.length-1))];
  const p90=a[Math.floor(.90*(a.length-1))];
  const was=ratio;
  if(med>55){
   severeSlow=true;
   if(ratio>minRatio+0.01){
    ratio=round3(Math.max(minRatio,+(ratio-0.18).toFixed(3)));
    downs++;
   }
   slowStreaks+=2;lastEvent='severe-slow';cool=time+2200;
   history=[];extremeSlowRun=0;
  }else if(history.length>=16&&(med>22||p90>30)){
   if(ratio>minRatio+0.01){
    ratio=round3(Math.max(minRatio,+(ratio-0.10).toFixed(3)));
    downs++;slowStreaks++;lastEvent='backoff';cool=time+2600;
   }else{
    slowStreaks++;lastEvent='floor-slow';cool=time+2600;
   }
   history=[];
  }else if(history.length>=16&&med<14.5&&p90<18.5){
   severeSlow=false;
   slowStreaks=0;
   if(ratio<limit-0.01){
    ratio=round3(Math.min(limit,+(ratio+0.06).toFixed(3)));
    ups++;lastEvent='probe';cool=time+4000;
    if(was!==ratio)history=[];
   }
  }
  return ratio;
 }

 return {
  get base(){return ratio;},
  resize,
  observe,
  setMode,
  reset,
  value:()=>ratio,
  stats:()=>({ratio,base:limit,minRatio,limit,mode,ups,downs,severeSlow,lastEvent}),
  sustainedSlow:()=>severeSlow||((downs>=2||slowStreaks>=2)&&ratio<=minRatio+0.02),
 };
}
