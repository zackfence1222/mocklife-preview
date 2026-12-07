// A fixed rope lies on the slope when unloaded. On attachment only the short span
// between its existing supports deforms to the two actual gloved palms. Stations
// are metres along the same route. Original anchors and other climbers stay put.
export function bendWorkingSpan({stations,pins,center,setShift,flush}){
 const n=stations.length,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));let affected=null,report=null,last=null;
 function index(s){let a=0,b=n-1;while(b-a>1){const m=(a+b)>>1;if(stations[m]<s)a=m;else b=m;}return Math.abs(stations[a]-s)<Math.abs(stations[b]-s)?a:b;}
 function reset(){if(!affected)return;for(let i=affected[0];i<=affected[1];i++)setShift(i,0,0,0);affected=null;last=null;report=null;flush();}
 function hold(s,hands){
   if(!hands||!Number.isFinite(s)){reset();return;}
   const upper=hands.upper,lower=hands.lower;if(!upper||!lower){reset();return;}
   if(last&&Math.abs(last.s-s)<.0002&&upper.every((v,i)=>Math.abs(v-last.up[i])<.0002)&&lower.every((v,i)=>Math.abs(v-last.low[i])<.0002))return report;
   if(affected){for(let i=affected[0];i<=affected[1];i++)setShift(i,0,0,0);affected=null;}
   let p=1;while(p<pins.length-1&&stations[pins[p]]<s)p++;
   let left=pins[p-1],right=pins[p];if(right-left<4){last=null;report=null;flush();return;}
   left=Math.max(left,index(s-3.5));right=Math.min(right,index(s+3.5));if(right-left<4){last=null;report=null;flush();return;}
   let li=clamp(index(s-.24),left+1,right-2),hi=clamp(index(s+.40),li+1,right-1);
   // For a traveller passing a fixed anchor the free strand loads on one side;
   // it never lifts the anchor off the ice.
   const zero=[0,0,0],ld=center(li).map((v,k)=>lower[k]-v),hd=center(hi).map((v,k)=>upper[k]-v);
   const keys=[[left,zero],[li,ld],[hi,hd],[right,zero]];let j=0;
   for(let i=left;i<=right;i++){while(j<2&&i>keys[j+1][0])j++;const [a,aa]=keys[j],[b,bb]=keys[j+1],t=(stations[i]-stations[a])/Math.max(1e-5,stations[b]-stations[a]);setShift(i,aa[0]+t*(bb[0]-aa[0]),aa[1]+t*(bb[1]-aa[1]),aa[2]+t*(bb[2]-aa[2]));}
   affected=[left,right];last={s,up:upper.slice(),low:lower.slice()};report={upper,lower,lowerKnotM:stations[li],upperKnotM:stations[hi],anchorsHeld:true};flush();return report;
 }
 return {hold,reset,stats:()=>report};
}
export function rigWorkingTube(tube,thin,points,stations,pins,sides){
 const base=tube.array.slice(),thinBase=thin?.array.slice();let lo=Infinity,hi=-1;
 function center(i){return points[i];}
 function setShift(i,x,y,z){
   for(let j=0;j<sides;j++){const k=(i*sides+j)*3;tube.array[k]=base[k]+x;tube.array[k+1]=base[k+1]+y;tube.array[k+2]=base[k+2]+z;}
   if(thin){const k=i*3;thin.array[k]=thinBase[k]+x;thin.array[k+1]=thinBase[k+1]+y;thin.array[k+2]=thinBase[k+2]+z;}
   lo=Math.min(lo,i);hi=Math.max(hi,i);
 }
 function flush(){if(hi<0)return;tube.addUpdateRange?.(lo*sides*3,(hi-lo+1)*sides*3);tube.needsUpdate=true;if(thin){thin.addUpdateRange?.(lo*3,(hi-lo+1)*3);thin.needsUpdate=true;}lo=Infinity;hi=-1;}
 const bend=bendWorkingSpan({stations,pins,center,setShift,flush});
 return {...bend,rebase(){base.set(tube.array);if(thin)thinBase.set(thin.array);}};
}
