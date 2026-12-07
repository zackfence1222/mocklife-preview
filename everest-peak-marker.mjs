import {createSummitSpindrift} from './everest-summit-spindrift.mjs?build=khumbu-field-30';
import {CAMERA_RANGE} from './cwm-camera.mjs?build=khumbu-field-30';
/* A registered summit inscription and its off-screen reference on the walking instrument. */
const EARTH_M=6371008.8, LIMIT=49000,DEG=Math.PI/180;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const compassNames=['北','东北','东','东南','南','西南','西','西北'];
const bearingHints={ridge:'山脊后',earth:'地平线外',dark:'夜间',unregistered:'方位'};

/** A camera below the summit can see the mountain. Only the solid Earth lying BETWEEN eye and target is a globe occluder. */
export function earthBetween(eye,peak,radius=EARTH_M){
  const dx=peak.x-eye.x,dy=peak.y-eye.y,dz=peak.z-eye.z,dd=dx*dx+dy*dy+dz*dz;
  if(dd<.01)return false;
  const k=clamp(-(eye.x*dx+(eye.y+radius)*dy+eye.z*dz)/dd,0,1);
  const x=eye.x+k*dx,y=eye.y+radius+k*dy,z=eye.z+k*dz;
  return x*x+y*y+z*z<(radius-.5)*(radius-.5);
}
/** Trace a fixed summit toward the eye. More than 80% of the resolution is devoted to the first few nearby ridges.
 * Only sampled after the view changes, when the summit is inside the camera, the landform is large enough and in daylight. */
export function ridgeBetween(eye,peak,{sample,drawn,referenceElevation=peak.y}){
  if(earthBetween(eye,peak))return {blocked:true,reason:'earth',samples:0};
  const dx=eye.x-peak.x,dz=eye.z-peak.z,flat=Math.hypot(dx,dz),dy=eye.y-peak.y;
  if(flat<3)return {blocked:false,reason:'above',samples:0};
  if(dy/flat>.19&&eye.y>9075)return {blocked:false,reason:'above',samples:0};
  const ux=dx/flat,uz=dz/flat,end=Math.min(flat-1,LIMIT),rise=dy/flat;
  let samples=0,tightest=Infinity;
  for(let r=3;r<end;){
    const x=peak.x+r*ux,z=peak.z+r*uz;
    const observed=sample(x,z);
    const shown=drawn?.(x,z);
    // The straight line is tested against the drawn mesh and the more densely surveyed crest.
    if(Number.isFinite(observed)||Number.isFinite(shown)){
      samples++;
      const along=r/flat;
      const nativeLine=referenceElevation+(eye.y-referenceElevation)*along;
      // A simplified distant mesh renders the peak ~14 m lower than the archived snow-height datum.
      // Compare each terrain product against its OWN source elevation. Their disagreement is not an intervening ridge.
      const nativeClear=Number.isFinite(observed)?nativeLine-observed:Infinity;
      const renderedClear=Number.isFinite(shown)?peak.y+r*rise-shown:Infinity;
      const margin=Math.min(nativeClear,renderedClear);
      tightest=Math.min(tightest,margin);
      if(margin<-.65)return {blocked:true,reason:'ridge',samples,tightest,blockDistanceM:r};
    }
    r+=r<130?4:r<660?8:r<1750?17:r<6200?39:r<14800?84:170;
  }
  return {blocked:false,reason:'clear',samples,tightest};
}
function intersects(a,b){
  return a.x<b.right&&a.x+a.w>b.left&&a.y<b.bottom&&a.y+a.h>b.top;
}
function placeInk(x,y,width,height,avoid,regional,previous){
  const labelWidth=regional?65:38,radius=regional?5:8;
  function fits(side){
    const down=Math.abs(side)>1;
    const left=side>0?x-radius:x-13-labelWidth,right=side>0?x+13+labelWidth:x+radius;
    const top=down?y-radius:y-30,bottom=down?y+31:y+radius;
    const region={x:left,y:top,w:right-left,h:bottom-top};
    return left>=4&&right<=width-4&&top>=4&&bottom<=height-4&&!avoid.some(r=>intersects(region,r));
  }
  // Keep the same leader while panning. Only the label can swap sides; its point stays at the survey coordinate.
  if(previous&&fits(previous))return previous;
  return [1,-1,2,-2].find(fits)??0;
}
function frameDirection(eyeSpace,ndc,reason){
  if(reason==='behind'){
    if(Math.abs(eyeSpace.x)<Math.abs(eyeSpace.z)*.36)return '身后';
    return eyeSpace.x>0?'右后方':'左后方';
  }
  const x=ndc.x,y=ndc.y;
  // On-screen space occupied by an instrument still has a direction from the centre.
  const edge=reason==='occupied'?Math.max(Math.abs(x),Math.abs(y))*.72:1;
  const side=Math.abs(x)>=edge?(x>0?'右':'左'):'';
  const vertical=Math.abs(y)>=edge?(y>0?'上':'下'):'';
  if(vertical)return side+vertical+'方';
  return side?side+'侧':'前方';
}
function addStyle(){
  if(document.querySelector('link[data-everest-peak-label]'))return;
  const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./everest-peak-marker.css?build=everest-ascent-108',import.meta.url).href;
  link.dataset.everestPeakLabel='';document.head.append(link);
}
/** Local metres: x east, y mapped elevation, z south. The optional walking position supplies the mini-map bearing. */
export function createEverestLandmark({T,host,survey,terrain,scene,summitWeather,sampleHeight,sampleDrawn,reservedRects}){
 const summit=survey?.meta?.landmarks?.find(item=>item.id==='everest');
 if(!summit)throw Error('未提供珠峰主峰的归档地理坐标');
 const sample=sampleHeight??survey.sample,drawn=sampleDrawn??terrain?.substrate??sample;
 const x=summit.x,z=summit.z;
 const anchor=new T.Vector3(x,summit.listedHeightM,z),eyeSpace=new T.Vector3(),ndc=new T.Vector3();
 const container=host.closest('.cwm-walk')??host;
 const drift=scene?createSummitSpindrift({T,scene,drawn}):null;
 const instrument=container.querySelector('.sc-instrument');
 const ink=document.createElement('span');ink.className='evt-peak-inscription';ink.hidden=true;
 ink.innerHTML='<i class="evt-peak-point" aria-hidden="true"></i><i class="evt-peak-line" aria-hidden="true"></i><span>珠峰</span>';
 const inkName=ink.lastElementChild;
 const bearing=document.createElement('span');bearing.className='evt-peak-bearing';bearing.hidden=true;
 bearing.innerHTML='<span>珠峰</span><b></b><small></small>';
 const compass=bearing.children[1],cue=bearing.lastElementChild;
 const mini=instrument?.querySelector('.sc-mini');
 const rim=document.createElement('span');rim.className='evt-peak-rim';rim.hidden=true;rim.setAttribute('aria-hidden','true');
 rim.innerHTML='<svg viewBox="0 0 18 14" fill="none"><path d="M1.6 11.4 7.2 2.6 10.6 7.5 13 4.9 16.7 11.4Z" fill="#283e47" stroke="#eeefe3" stroke-width="1.35" stroke-linejoin="round"/><path d="m5.5 5.3 1.6.8 1.3-1" stroke="#eeefe3" stroke-width=".85" stroke-linejoin="round"/></svg>';
 mini?.append(rim);
 addStyle();host.append(ink);(instrument??host).append(bearing);
 let lastWidth=0,lastHeight=0,lastLayout=-Infinity,avoid=[],cached=null,lastCheck=-Infinity,lastSide=0,disposed=false;
 let regional=false;
 const report={phase:'none',displayed:false,bearingVisible:false,reason:'near',azimuthDeg:null,direction:null,queries:0,heightSamples:0,lastSamples:0,source:{longitude:summit.lon,latitude:summit.lat,listedHeightM:summit.listedHeightM},world:[x,summit.listedHeightM,z],screen:null};
 function display(phase,reason){
   if(report.phase!==phase){
     ink.hidden=phase!=='named'&&phase!=='location';
     bearing.hidden=phase!=='bearing';
     if(phase!=='bearing')rim.hidden=true;
     report.phase=phase;report.displayed=!ink.hidden;report.bearingVisible=!bearing.hidden;
   }
   report.reason=reason;
 }
 function showBearing(reason,position,camera){
   // At the summit or end of a walk the route instrument folds away. Keep an explicitly requested bearing at that edge.
   const phase=container.dataset.journeyPhase;
   const dock=instrument&&phase!=='summit'&&phase!=='done'?instrument:host;
   if(bearing.parentNode!==dock)dock.append(bearing);
   const dx=x-(position?.[0]??camera.position.x),dz=z-(position?.[2]??camera.position.z);
   const angle=(Math.atan2(dx,-dz)/DEG+360)%360;
   const nearSummit=Math.hypot(dx,dz)<1;
   const azimuth=nearSummit?'此处':compassNames[Math.round(angle/45)%8]+' '+(Math.round(angle)%360)+'°';
   const hint=nearSummit?'':bearingHints[reason]??frameDirection(eyeSpace,ndc,reason);
   if(compass.textContent!==azimuth)compass.textContent=azimuth;
   if(cue.textContent!==hint)cue.textContent=hint;
   report.azimuthDeg=nearSummit?null:angle;report.direction=hint;
   display('bearing',reason);
   // The inset already draws the player's heading and the route. This separate peak symbol stays upright on its true-north dial.
   const hideRim=!mini||dock!==instrument||nearSummit;
   if(rim.hidden!==hideRim)rim.hidden=hideRim;
   if(!hideRim){
     const turn=angle.toFixed(1)+'deg';
     if(rim.style.getPropertyValue('--peak-azimuth')!==turn)rim.style.setProperty('--peak-azimuth',turn);
     // Leave the printed N and distance scale uncovered near the two vertical ends of the dial.
     const polar=Math.abs(dx)<Math.abs(dz)*.45;
     if(rim.hasAttribute('data-polar')!==polar)rim.toggleAttribute('data-polar',polar);
   }
 }
 function readLayout(w,h,t){
   if(w===lastWidth&&h===lastHeight&&t-lastLayout<550)return;
   const rect=host.getBoundingClientRect();avoid=[];
   const nodes=container.querySelectorAll('.cwm-head>div,.cwm-pause,.sc-mini,.cwm-course,.cwm-foot>*,.cwm-wall-gaze,.sc-task,.sc-cue,.sc-field-tools,.cwm-note,[data-peak-avoid]');
   for(const node of nodes){if(node===instrument||node.hidden||!node.getClientRects().length)continue;
     const r=node.getBoundingClientRect();if(r.width<1||r.height<1)continue;
     avoid.push({left:r.left-rect.left-4,right:r.right-rect.left+4,top:r.top-rect.top-3,bottom:r.bottom-rect.top+3});
   }
   if(reservedRects){for(const r of reservedRects())avoid.push(r);}
   lastHeight=h;lastWidth=w;lastLayout=t;
 }
 function update({camera,position,zoom,targetZoom=zoom,hasPulledBack=true,width,height,solar,active=true,now=performance.now(),seconds,windToDeg=90,pixelRatio=1}){
   if(disposed)return;
   drift?.update({camera,zoom,height,solar,seconds,getWeather:summitWeather,windToDeg,pixelRatio});
   report.screen=null;report.azimuthDeg=null;report.direction=null;
   if(!active||container.dataset.state&&container.dataset.state!=='walking'){display('none','overlay');return;}
   if(!hasPulledBack||Math.max(zoom,targetZoom)<=CAMERA_RANGE.start+.005){display('none','near');return;}
   const ground=drawn(x,z);
   if(!Number.isFinite(ground)){showBearing('unregistered',position,camera);return;}
   // Keep the source's x/z exactly. In a coarser LOD place the point on its visible rendition of that same location.
   anchor.y=ground+.10;report.world[1]=anchor.y;
   eyeSpace.copy(anchor).applyMatrix4(camera.matrixWorldInverse);
   if(eyeSpace.z>=-camera.near){showBearing('behind',position,camera);return;}
   ndc.copy(anchor).project(camera);
   if(ndc.z< -1||ndc.z>1||Math.abs(ndc.x)>1||Math.abs(ndc.y)>1){showBearing('offscreen',position,camera);return;}
   const px=(ndc.x+1)*width*.5,py=(1-ndc.y)*height*.5;
   report.screen=[px,py];
   const eye=camera.position,distance=eye.distanceTo(anchor);
   const apparentPx=height*5200/(Math.max(1,distance)*2*Math.tan(camera.fov*DEG/2));
   // An orbital map locates the coordinates even after the landform has become too small to identify.
   regional=regional?apparentPx<10||zoom>360000:apparentPx<8||zoom>420000;
   if(!regional&&solar?.solarAltitudeDeg< -8){showBearing('dark',position,camera);return;}
   if(earthBetween(eye,anchor)){showBearing('earth',position,camera);return;}
   readLayout(width,height,now);
   const side=placeInk(px,py,width,height,avoid,regional,lastSide);
   if(!side){showBearing('occupied',position,camera);return;}
   const moved=cached?Math.hypot(eye.x-cached.x,eye.y-cached.y,eye.z-cached.z):Infinity;
   const dirty=!cached||Math.abs(cached.h-anchor.y)>.35||moved>Math.max(1,distance*.00038);
   // A large dolly or orbit gets a fresh sightline in the same frame. Smaller movements share the existing terrain budget.
   if(dirty&&(now-lastCheck>=118||moved>Math.max(9,distance*.016))){
     const check=ridgeBetween(eye,anchor,{sample,drawn,referenceElevation:summit.listedHeightM});
     cached={...check,h:anchor.y,x:eye.x,y:eye.y,z:eye.z};lastCheck=now;
     report.queries++;report.heightSamples+=check.samples;report.lastSamples=check.samples;
   }
   if(cached.blocked){showBearing(cached.reason,position,camera);return;}
   const phase=regional?'location':'named';
   if(report.phase!==phase){
     inkName.textContent=regional?'珠峰位置':'珠峰';
     ink.dataset.kind=phase;
   }
   if(lastSide!==side){ink.dataset.side=side>0?'right':'left';ink.dataset.vertical=Math.abs(side)>1?'below':'above';lastSide=side;}
   const transform='translate3d('+px.toFixed(2)+'px, '+py.toFixed(2)+'px, 0px)';
   if(ink.style.transform!==transform)ink.style.transform=transform;
   display(phase,regional?'regional':'visible');
 }
 return {update,stats(){return {...report,spindrift:drift?.stats()??null,world:[...report.world],screen:report.screen&&[...report.screen]};},
   dispose(){if(disposed)return;disposed=true;drift?.dispose();ink.remove();bearing.remove();rim.remove();cached=null;avoid=[];}};
}
