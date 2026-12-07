import {clamp} from './cwm-walk-state.mjs';
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const CAMERA_RANGE={min:.30,max:8500000,start:4.4};
export function wholeEarthDistance(aspect) {
 const halfAngle=Math.atan(Math.tan(33*Math.PI/180)*Math.min(1,Math.max(.1,aspect))*.84);
 return Math.max(CAMERA_RANGE.max,6371008.8*(1/Math.sin(halfAngle)-1));
}
const PROBE_DIRS=[[1,0],[-1,0],[0,1],[0,-1],[0.7071,0.7071],[-0.7071,0.7071],[0.7071,-0.7071],[-0.7071,-0.7071]];
const _clearanceCache={valid:false,sample:null,useRay:false,x:0,y:0,z:0,cx:0,cz:0,eyeY:0,minPerp:0,probeR:0,outerR:0,rayMargin:0,rayAnchorY:0,maxLiftY:Infinity,maxSpikeH:Infinity,safeY:0};
const _walkRayCache={valid:false,sample:null,raySteps:0,x:0,y:0,z:0,cx:0,cz:0,eyeY:0,sightAnchor:0,action:0,eyeClear:0,closeWalkCapY:Infinity,outY:0};
export function invalidateCameraCache(){
 _clearanceCache.valid=false;
 _walkRayCache.valid=false;
}
// Guarantee camera near-plane frustum NEVER clips inside steep 45-70 deg mountain walls!
// Computes slope-aware vertical clearance = minPerp * sqrt(1 + slope^2) plus 8-direction 2D disk probes
// and a 6-step sightline ray-march between target and eye (cached when pose shifts < 5 mm).
function enforceCameraClearance(x,y,z,cx,cz,eyeY,sample,{minPerp=1.15,rayMargin=0.75,probeR=1.15,outerR=2.5,rayAnchorY=y+1.4,useRay=true,maxLiftY=Infinity,maxSpikeH=Infinity}={}){
 const c=_clearanceCache;
 const sameCap=(a,b)=>a===b||(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<0.005);
 if(c.valid&&c.sample===sample&&c.useRay===useRay&&
  Math.abs(x-c.x)<0.005&&Math.abs(y-c.y)<0.005&&Math.abs(z-c.z)<0.005&&
  Math.abs(cx-c.cx)<0.005&&Math.abs(cz-c.cz)<0.005&&Math.abs(eyeY-c.eyeY)<0.005&&
  Math.abs(minPerp-c.minPerp)<0.005&&Math.abs(probeR-c.probeR)<0.005&&Math.abs(outerR-c.outerR)<0.005&&
  Math.abs(rayMargin-c.rayMargin)<0.005&&Math.abs(rayAnchorY-c.rayAnchorY)<0.005&&
  sameCap(maxLiftY,c.maxLiftY)&&sameCap(maxSpikeH,c.maxSpikeH)){
  return c.safeY;
 }
 const validH=h=>Number.isFinite(h)&&h<=maxSpikeH;
 let safeY=eyeY;
 const hCenterRaw=sample(cx,cz);
 const hCenter=validH(hCenterRaw)?hCenterRaw:NaN;
 let maxNear=Number.isFinite(hCenter)?hCenter:-Infinity;
 let maxSlope=0;
 for(let k=0;k<8;k++){
  const dx=PROBE_DIRS[k][0],dz=PROBE_DIRS[k][1];
  const h1=sample(cx+dx*probeR,cz+dz*probeR);
  if(validH(h1)){
   if(h1>maxNear)maxNear=h1;
   if(Number.isFinite(hCenter)){
    const sl=Math.abs(h1-hCenter)/probeR;
    if(sl>maxSlope)maxSlope=sl;
   }
  }
  if(outerR>probeR){
   const h2=sample(cx+dx*outerR,cz+dz*outerR);
   if(validH(h2)){
    // Blend outer ring slightly so approaching a sharp cliff lifts smoothly before frustum hits
    const hOut=h2-outerR*0.18;
    if(hOut>maxNear)maxNear=hOut;
    if(Number.isFinite(hCenter)){
     const sl2=Math.abs(h2-hCenter)/outerR;
     if(sl2>maxSlope)maxSlope=sl2;
    }
   }
  }
 }
 if(Number.isFinite(maxNear)){
  const secSlope=Math.min(3.4,Math.hypot(1,maxSlope));
  const nearLift=maxNear+minPerp*secSlope;
  safeY=Math.max(safeY,Number.isFinite(maxLiftY)?Math.min(nearLift,maxLiftY):nearLift);
 }
 if(useRay){
  const hPlayer=sample(x,z);
  const anchorY=Number.isFinite(hPlayer)?Math.max(rayAnchorY,hPlayer+1.15):rayAnchorY;
  const steps=7;
  for(let i=2;i<=steps;i++){
   const t=i/steps;
   const rx=x+(cx-x)*t,rz=z+(cz-z)*t;
   const h=sample(rx,rz);
   if(validH(h)){
    const m=rayMargin*(0.45+0.55*t);
    const liftY=anchorY+(h+m-anchorY)/Math.max(t,0.38);
    safeY=Math.max(safeY,liftY,h+rayMargin*0.85);
   }
  }
 }
 c.valid=true;c.sample=sample;c.useRay=useRay;
 c.x=x;c.y=y;c.z=z;c.cx=cx;c.cz=cz;c.eyeY=eyeY;
 c.minPerp=minPerp;c.probeR=probeR;c.outerR=outerR;c.rayMargin=rayMargin;c.rayAnchorY=rayAnchorY;c.maxLiftY=maxLiftY;c.maxSpikeH=maxSpikeH;c.safeY=safeY;
 return safeY;
}
export function placeCamera(camera,position,view,sample){
 const d=view.zoom,yaw=view.yaw,sy=Math.sin(yaw),cy=Math.cos(yaw),p=view.pitch;
 const x=position[0],z=position[2],y=position[1];

 // Dedicated dynamic chase & GoPro First-Person framing for Summit Skiing & Paragliding
 if(view.descentMode==='glide'&&d<85){
  const speedFrac=clamp(((view.descentSpeed||16)-12)/28,0,1);
  const prox=clamp(view.descentProximity??view.proximityFrac??0,0,1);
  const boostFrac=clamp(view.descentBoost??view.boostFrac??0,0,1);
  const tNow=view.clock||0;
  const isPortrait=camera.aspect<0.85;
  const bankRoll=clamp((view.descentEdge||0)*0.30,-0.30,0.30);
  // Subtle high-speed & proximity wind buffet shake
  const buffetAmp=(speedFrac>0.55?((speedFrac-0.55)/0.45)*0.045:0)+(prox>0.25?((prox-0.25)/0.75)*0.055:0);
  const buffetX=buffetAmp>0?(Math.sin(tNow*31.0)*0.6+Math.sin(tNow*53.0)*0.4)*buffetAmp:0;
  const buffetY=buffetAmp>0?(Math.cos(tNow*37.0)*0.6+Math.sin(tNow*61.0)*0.4)*buffetAmp:0;
  if(view.fpv){
   // GoPro Pilot Harness POV: overhead 18-cell canopy rim, slim outer risers & cockpit brake handles
   const vfov=(isPortrait?92:86)+speedFrac*7.5+boostFrac*3.0;
   if(Math.abs(camera.fov-vfov)>.015){camera.fov=vfov;camera.updateProjectionMatrix();}
   const backOff=isPortrait?0.36:0.25;
   const eyeX=x-sy*backOff+cy*buffetX*0.35, eyeZ=z-cy*backOff-sy*buffetX*0.35;
   const eyeY=enforceCameraClearance(x,y,z,eyeX,eyeZ,y+1.56+buffetY*0.35,sample,{minPerp:1.05,probeR:0.9,outerR:1.8,useRay:false});
   camera.position.set(eyeX,eyeY,eyeZ);
   const lookAhead=42;
   const lookX=eyeX+sy*lookAhead+cy*buffetX*1.6, lookY=eyeY+Math.sin(p)*lookAhead*0.36-0.45+buffetY*1.4, lookZ=eyeZ+cy*lookAhead-sy*buffetX*1.6;
   camera.up.set(-cy*Math.sin(bankRoll),Math.cos(bankRoll),sy*Math.sin(bankRoll));
   camera.lookAt(lookX,lookY,lookZ);
   camera.up.set(0,1,0);
   const clip=0.16,far=260000;
   if(Math.abs(camera.near-clip)>.01||Math.abs(camera.far-far)>1000){camera.near=clip;camera.far=far;camera.updateProjectionMatrix();}
   camera.updateMatrixWorld();
   return;
  }
  const vfov=isPortrait?(68+speedFrac*14+boostFrac*2.5):(62+speedFrac*17+boostFrac*4.0);
  if(Math.abs(camera.fov-vfov)>.015){camera.fov=vfov;camera.updateProjectionMatrix();}
  const portraitBoost=isPortrait?(1+(0.85-Math.max(0.42,camera.aspect))*1.48):1;
  const dist=(Math.max(12.2,d*1.24)+speedFrac*2.2+boostFrac*0.6)*portraitBoost;
  const rightOff=-2.25*(1-smooth(26,70,d))*smooth(0.44,0.92,camera.aspect);
  const cx=x-sy*dist+cy*(rightOff+buffetX), cz=z-cy*dist-sy*(rightOff+buffetX);
  const idealEyeY=y+4.45+(isPortrait?0.75:0)-Math.sin(p)*dist*.58+buffetY;
  const eyeY=enforceCameraClearance(x,y,z,cx,cz,idealEyeY,sample,{minPerp:1.85,rayMargin:1.4,probeR:1.6,outerR:3.6,rayAnchorY:y+1.8,useRay:true});
  camera.position.set(cx,eyeY,cz);
  const slopeLift=Math.max(0,eyeY-idealEyeY);
  const centerBias=clamp((slopeLift-0.6)/8.5,0,0.82);
  const lookAhead=34*(1-centerBias*0.85);
  const lookX=x+sy*lookAhead+cy*(rightOff*(1-centerBias*0.75)*1.05+buffetX*1.8);
  const lookY=y+2.55+Math.sin(p)*lookAhead*.46+centerBias*0.45+buffetY*1.5;
  const lookZ=z+cy*lookAhead-sy*(rightOff*(1-centerBias*0.75)*1.05+buffetX*1.8);
  const chaseRoll=bankRoll*0.88;
  camera.up.set(-cy*Math.sin(chaseRoll),Math.cos(chaseRoll),sy*Math.sin(chaseRoll));
  camera.lookAt(lookX,lookY,lookZ);
  camera.up.set(0,1,0);
  const clip=0.65,far=260000;
  if(Math.abs(camera.near-clip)>.01||Math.abs(camera.far-far)>1000){camera.near=clip;camera.far=far;camera.updateProjectionMatrix();}
  camera.updateMatrixWorld();
  return;
 }

 if(view.descentMode==='ski'&&d<42){
  const spd=view.descentSpeed||0;
  const speedFrac=clamp((spd-10)/24,0,1);
  const boostFrac=clamp(view.descentBoost??view.boostFrac??0,0,1);
  const stomp=clamp(view.stompRecoil??0,0,1);
  const shake=clamp(view.impactShake??0,0,1);
  const tuck=clamp(view.descentTuck??view.tuck??0,0,1);
  const edge=view.descentEdge||0;
  const tNow=view.clock||0;
  const isPortrait=camera.aspect<0.85;
  // Multi-frequency high-speed snow-chatter vibration + rock/landing impact shake
  const chatter=(view.grounded!==false&&spd>10
   ?(Math.sin(tNow*43)*0.65+Math.sin(tNow*73)*0.35)*0.028*speedFrac*speedFrac*(0.65+Math.abs(edge)*0.75)
   :0)+(shake>0.01?(Math.sin(tNow*67)*0.6+Math.cos(tNow*109)*0.4)*0.22*shake:0);
  const shakeX=shake>0.01?(Math.cos(tNow*59)*0.65+Math.sin(tNow*97)*0.35)*0.24*shake:0;
  if(view.fpv){
   // GoPro Helmet First-Person Ski POV looking cleanly down the mountain (rockered ski tips along bottom 10%)
   const vfov=82+speedFrac*14+boostFrac*3;
   if(Math.abs(camera.fov-vfov)>.015){camera.fov=vfov;camera.updateProjectionMatrix();}
   const eyeX=x+sy*0.16+cy*shakeX*0.35, eyeZ=z+cy*0.16-sy*shakeX*0.35;
   const fpvDrop=-tuck*0.24-stomp*0.26;
   const eyeY=enforceCameraClearance(x,y,z,eyeX,eyeZ,y+1.56+fpvDrop+chatter*1.4,sample,{minPerp:0.85,probeR:0.8,outerR:1.5,useRay:false});
   camera.position.set(eyeX,eyeY,eyeZ);
   const lookAhead=26+speedFrac*18;
   const lookLead=-edge*1.35;
   const lookX=eyeX+sy*lookAhead+cy*lookLead, lookZ=eyeZ+cy*lookAhead-sy*lookLead;
   const gAhead=sample(lookX,lookZ);
   const slopeLookDrop=Number.isFinite(gAhead)?clamp((gAhead-eyeY)*0.20,-3.2,0.8):-1.0;
   const lookY=eyeY-1.15+slopeLookDrop+Math.sin(p)*lookAhead*0.44;
   const fpvRoll=clamp(edge*0.13,-0.14,0.14);
   camera.up.set(-cy*Math.sin(fpvRoll),Math.cos(fpvRoll),sy*Math.sin(fpvRoll));
   camera.lookAt(lookX,lookY,lookZ);
   camera.up.set(0,1,0);
   const clip=0.14,far=260000;
   if(Math.abs(camera.near-clip)>.01||Math.abs(camera.far-far)>1000){camera.near=clip;camera.far=far;camera.updateProjectionMatrix();}
   camera.updateMatrixWorld();
   return;
  }
  const vfov=65+speedFrac*21+boostFrac*4.5;
  if(Math.abs(camera.fov-vfov)>.015){camera.fov=vfov;camera.updateProjectionMatrix();}
  const dist=(isPortrait?Math.max(4.5,d*0.84):Math.max(3.4,d*0.70))-tuck*0.46+speedFrac*0.82+boostFrac*0.42;
  // Swing camera gently toward outside of turn while leading sightline INTO the apex (zero opposite whip!)
  const carveOff=edge*0.62*(1-smooth(14,38,d));
  const cx=x-sy*dist+cy*(carveOff+shakeX), cz=z-cy*dist-sy*(carveOff+shakeX);
  const tuckDrop=tuck*0.44+speedFrac*0.28;
  const dynamicY=-tuckDrop-stomp*0.36+chatter;
  const rawEyeY=y+(isPortrait?1.86:1.56)+dist*(isPortrait?0.17:0.14)-Math.sin(p)*dist*0.44+dynamicY;
  const eyeY=enforceCameraClearance(x,y,z,cx,cz,rawEyeY,sample,{minPerp:(isPortrait?1.08:0.88)-tuck*0.14,rayMargin:(isPortrait?0.80:0.66)-tuck*0.10,probeR:0.78,outerR:1.45,rayAnchorY:y+1.26,useRay:true});
  const clearanceLift=Math.max(0,eyeY-rawEyeY);
  camera.position.set(cx,eyeY,cz);
  const lookAhead=15+speedFrac*14;
  const lookLead=-edge*1.10;
  const lookX=x+sy*lookAhead+cy*(lookLead+shakeX*1.5);
  const lookZ=z+cy*lookAhead-sy*(lookLead+shakeX*1.5);
  const gAhead=sample(lookX,lookZ);
  const slopeDrop=Number.isFinite(gAhead)?clamp((gAhead-y)*0.22,-3.8,1.2):-1.0;
  const lookY=y+(isPortrait?1.05:1.24)+slopeDrop-Math.min(7.0,clearanceLift*0.72)+Math.sin(p)*lookAhead*0.40+(view.grounded===false?0.55:0);
  // Subtle natural horizon bank INTO the carve (±6.6 deg max, zero disorienting whip!)
  const chaseRoll=clamp(edge*0.115*(0.35+0.65*speedFrac),-0.12,0.12);
  camera.up.set(-cy*Math.sin(chaseRoll),Math.cos(chaseRoll),sy*Math.sin(chaseRoll));
  camera.lookAt(lookX,lookY,lookZ);
  camera.up.set(0,1,0);
  const clip=0.38,far=260000;
  if(Math.abs(camera.near-clip)>.01||Math.abs(camera.far-far)>1000){camera.near=clip;camera.far=far;camera.updateProjectionMatrix();}
  camera.updateMatrixWorld();
  return;
 }

 // Walk First-Person Eye POV (V key / V3 shell 第一人称 toggle)
 if(!view.descentMode&&view.fpv&&!view.panoramaMode&&!view.gazeMode&&d<42){
  const isPortrait=camera.aspect<0.85;
  const vfov=isPortrait?72:68;
  if(Math.abs(camera.fov-vfov)>.015){camera.fov=vfov;camera.updateProjectionMatrix();}
  const bracingFrac=clamp(view.bracingFrac||0,0,1);
  const strideBob=Number.isFinite(view.strideBob)?view.strideBob*0.75:0;
  const eyeX=x+sy*0.18,eyeZ=z+cy*0.18;
  const eyeY=enforceCameraClearance(x,y,z,eyeX,eyeZ,y+1.62-bracingFrac*0.42+strideBob,sample,{minPerp:0.42,probeR:0.55,outerR:1.1,useRay:false});
  camera.position.set(eyeX,eyeY,eyeZ);
  const lookPitch=clamp(p,-0.95,0.95);
  const lookDist=24;
  const lh=Math.cos(lookPitch)*lookDist;
  const lookX=eyeX+sy*lh,lookY=eyeY+Math.sin(lookPitch)*lookDist,lookZ=eyeZ+cy*lh;
  const walkRoll=clamp((Number.isFinite(view.windRoll)?view.windRoll:0)*0.65,-0.045,0.045);
  if(Math.abs(walkRoll)>0.0002){
   camera.up.set(-cy*Math.sin(walkRoll),Math.cos(walkRoll),sy*Math.sin(walkRoll));
   camera.lookAt(lookX,lookY,lookZ);
   camera.up.set(0,1,0);
  }else{
   camera.lookAt(lookX,lookY,lookZ);
  }
  const clip=0.14,far=260000;
  if(Math.abs(camera.near-clip)>.01||Math.abs(camera.far-far)>1000){camera.near=clip;camera.far=far;camera.updateProjectionMatrix();}
  camera.updateMatrixWorld();
  return;
 }

 // A gentle dolly back and correspondingly narrower single lens on open ground.
 // Keep the climber's size and full near-action field of view. Navigation/zoom stay continuous.
 const format=1-smooth(.70,1.45,camera.aspect),groundLens=camera.userData.traverseFrame?
    smooth(1.1,3.1,d)*(1-smooth(11.,75.,d))*smooth(14.,50.,camera.userData.openGroundM??80):0;
 const local=smooth(1.1,3.3,d)*(1-smooth(8.,22.,d));
 const bridge=local*(view.bridgeFrame||0),ridge=local*(view.ridgeFrame||0),wall=local*(view.wallFrame||0),action=bridge+ridge+wall;
 const blend=smooth(6,62,d),space=smooth(30000,450000,d);
 const nearWalk=(1-blend)*(view.gazeMode?0:1);
 const isPortrait=camera.aspect<0.85;
 const crestW=clamp(view.crestWeight||0,0,1)*nearWalk;
 const crestZoom=(Number.isFinite(view.crestZoomBoost)?view.crestZoomBoost:0)*nearWalk;
 const crestShoulder=(Number.isFinite(view.crestShoulderBoost)?view.crestShoulderBoost:0)*nearWalk;
 const crestFov=(Number.isFinite(view.crestFovBoost)?view.crestFovBoost:0)*nearWalk;
 const crestPitch=(Number.isFinite(view.crestPitchBoost)?view.crestPitchBoost:0)*nearWalk;
 const flowFov=(Number.isFinite(view.flowFov)?view.flowFov:0)*nearWalk;
 const pitonFov=(Number.isFinite(view.pitonKickFov)?view.pitonKickFov:0)*nearWalk;
 const wonderFocus=clamp(view.wonderFocus||0,0,1)*nearWalk;
 const bracingFrac=clamp(view.bracingFrac||0,0,1)*nearWalk;
 const summitHeroic=clamp(view.summitHeroic||0,0,1)*nearWalk;
 const baseFov=66-(3.2+5.9*format)*groundLens;
 const vfov=clamp(baseFov+bridge*2.+ridge*10.+wall*3.+crestFov+flowFov+pitonFov-wonderFocus*3.5,40,82);
 if(Math.abs(camera.fov-vfov)>.012){camera.fov=vfov;camera.updateProjectionMatrix();}
 const lensRatio=Math.tan(33*Math.PI/180)/Math.tan(baseFov*Math.PI/360);
 const panoAerial=view.panoramaMode?smooth(140,620,d)*(1-smooth(14000,48000,d)):0;
 const baseOrbit=clamp(.47-p*.42+.51*smooth(150,45000,d)+.48*space,.17,1.51);
 const orbit=baseOrbit*(1-panoAerial)+clamp(0.36-p*0.25,0.22,0.85)*panoAerial;
 const followLift=1.76+.11*d-.48*Math.sin(p);
 const rawWalkDist=Math.max(1.2,d*lensRatio+.70*bridge+2.25*ridge+.65*wall+crestZoom-wonderFocus*0.55);
 const distance=rawWalkDist*(1-blend)+d*Math.cos(orbit)*blend;
 const closeWalkMask=(1-smooth(6,14,d))*smooth(.9,2.3,d);
 const goldenShoulder=(isPortrait?0.12:0.28)*(1-clamp(action,0,1))*(1-crestW)*(1-summitHeroic)*closeWalkMask*(view.gazeMode?0:1);
 const summitShoulder=(isPortrait?0.28:0.52)*summitHeroic;
 const strideSway=(Number.isFinite(view.strideSway)?view.strideSway:0)*nearWalk*(1-smooth(6,16,d));
 const shoulder=(view.shoulder||0)*closeWalkMask+goldenShoulder+summitShoulder+.92*bridge+1.32*wall+(view.ridgeSide||0)*ridge+crestShoulder+strideSway;
 const cx=x-sy*distance+cy*shoulder,cz=z-cy*distance-sy*shoulder;
 let eyeY=y+(1.55+(followLift-1.55)*lensRatio+1.05*bridge+3.7*ridge-.28*wall+crestW*0.42-bracingFrac*0.26-summitHeroic*0.22)*(1-blend)+(1.55+d*Math.sin(orbit))*blend;
 // Test the physical ground along the sight line; never close a forbidden camera azimuth.
 const sightAnchor=y+1.55-.72*bridge-1.45*ridge-.52*wall-bracingFrac*0.22;
 // A boot-sized margin is sufficient at shoulder height, not at kilometre range.
 // Low-LOD terrain triangles can sit above the walking sampler. Leave a view
 // corridor round the target ray that widens near the eye. Orientation and pan
 // remain entirely under player control, including when a ridge lifts the eye.
 const aerial=smooth(22,84,d),eyeClear=aerial*Math.min(170,.056*d);
 const raySteps=d>100?28:16;
 const closeWalkCapY=d<24?y+Math.max(11.0,d*2.15):Infinity;
 const closeWalkSpikeH=d<24?y+Math.max(16,d*2.2):Infinity;
 const wc=_walkRayCache;
 const sameWalkCap=wc.closeWalkCapY===closeWalkCapY||(Number.isFinite(closeWalkCapY)&&Number.isFinite(wc.closeWalkCapY)&&Math.abs(closeWalkCapY-wc.closeWalkCapY)<0.005);
 if(wc.valid&&wc.sample===sample&&wc.raySteps===raySteps&&
  Math.abs(x-wc.x)<0.005&&Math.abs(y-wc.y)<0.005&&Math.abs(z-wc.z)<0.005&&
  Math.abs(cx-wc.cx)<0.005&&Math.abs(cz-wc.cz)<0.005&&
  Math.abs(eyeY-wc.eyeY)<0.005&&Math.abs(sightAnchor-wc.sightAnchor)<0.005&&
  Math.abs(action-wc.action)<0.005&&Math.abs(eyeClear-wc.eyeClear)<0.005&&sameWalkCap){
  eyeY=wc.outY;
 }else{
  const inEyeY=eyeY;
  for(let i=1;i<=raySteps;i++){
   const t=i/raySteps,h=sample(x+(cx-x)*t,z+(cz-z)*t);
   if(!Number.isFinite(h))continue;
   if(d<24&&h>closeWalkSpikeH)continue;
   const margin=.55-action*.16*(1.-t*t)+eyeClear*t*t;
   const tEff=Math.max(t,0.42);
   const liftY=sightAnchor+(h+margin-sightAnchor)/tEff;
   eyeY=Math.max(eyeY,liftY);
  }
  if(d<24)eyeY=Math.max(inEyeY,Math.min(eyeY,closeWalkCapY));
  wc.valid=true;wc.sample=sample;wc.raySteps=raySteps;
  wc.x=x;wc.y=y;wc.z=z;wc.cx=cx;wc.cz=cz;wc.eyeY=inEyeY;wc.sightAnchor=sightAnchor;wc.action=action;wc.eyeClear=eyeClear;wc.closeWalkCapY=closeWalkCapY;wc.outY=eyeY;
 }
 // Also enforce slope-aware 8-direction 2D frustum clearance around the eye so steep 50+ deg ridges never slice the near plane!
 eyeY=enforceCameraClearance(x,y,z,cx,cz,eyeY,sample,{minPerp:0.95+aerial*2.8,probeR:Math.max(1.0,Math.min(12,d*0.045)),outerR:Math.max(2.2,Math.min(38,d*0.11)),useRay:false,maxLiftY:closeWalkCapY,maxSpikeH:closeWalkSpikeH});
 if(aerial>0){const radius=aerial*Math.min(28,d*.012);
  for(const side of [-1,1]){const h=sample(cx+side*cy*radius,cz-side*sy*radius);
   if(Number.isFinite(h))eyeY=Math.max(eyeY,h+eyeClear);}}
 const microY=nearWalk*((Number.isFinite(view.strideBob)?view.strideBob:0)+(Number.isFinite(view.pitonKickY)?view.pitonKickY:0)+(Number.isFinite(view.rumbleY)?view.rumbleY:0));
 const microX=nearWalk*(Number.isFinite(view.rumbleX)?view.rumbleX:0);
 camera.position.set(cx+cy*microX,eyeY+microY,cz-sy*microX);
 const lookDistance=Math.max(d,2),close=smooth(1.1,3,d)*(1-smooth(6,18,d)),compact=camera.userData.compactGround?.073:0;
 let framedPitch=p-compact*Math.exp(-Math.pow(p/.38,2))*close+crestPitch+summitHeroic*0.045;
 // On a descent the ground behind the camera may lift its eye by metres.
 // Compose from that real eye position. Keep the soles on screen at neutral pitch;
 // an intentional look upward/downward or a wide aerial view takes over smoothly.
 if(camera.userData.traverseFrame&&summitHeroic<0.5){
  const soleAngle=Math.atan2(y-eyeY,Math.max(.01,distance));
  const safeHalfAngle=Math.atan(.76*Math.tan(camera.fov*Math.PI/360));
  const excess=Math.max(0,(.075-compact)-soleAngle-safeHalfAngle);
  framedPitch-=Math.min(.94,excess)*close*(1-smooth(.14,.55,Math.abs(p-.055)))*(1-summitHeroic);
 }
 // Measure the frame from the actual eye after terrain clearance. At a ladder
 // the soles leave space for rungs; on the ridge the wider view includes both slopes.
 // Looking or pitching by hand remains free; this only adjusts the neutral composition.
 if(action>.0001){
  const manual=1-smooth(.18,.72,Math.abs(p-.075));
  const legRoom=(.49*bridge+.50*ridge+.26*wall)/action;
  const neutral=Math.atan2(y-eyeY,Math.hypot(distance,shoulder))+Math.atan(legRoom*Math.tan(camera.fov*Math.PI/360));
  framedPitch+=action*manual*(neutral+p-.075-framedPitch)+wall*manual*0.11;
 }
 const horiz=Math.cos(framedPitch);
 const actionInward=action>0?shoulder*.96/(distance+bridge*.35+ridge*.18):0;
 const crestInward=crestW>0.001?(crestShoulder*0.62)/Math.max(4,distance):0;
 const summitInward=summitHeroic>0.001?(summitShoulder*0.58)/Math.max(3,distance):0;
 const inward=actionInward+crestInward+summitInward;
 const horizontalLength=lookDistance*horiz/Math.hypot(1,inward);
 const nearX=cx+(sy-cy*inward)*horizontalLength,nearY=eyeY+microY*0.55+Math.sin(framedPitch)*lookDistance,nearZ=cz+(cy+sy*inward)*horizontalLength;
 const globeFrame=camera.userData.framePlanet?smooth(4500000,8500000,d):0;
 let tx=nearX*(1-blend)+x*blend*(1-globeFrame);
 let ty=nearY*(1-blend)+((y+1.54)*(1-globeFrame)-6371008.8*globeFrame)*blend;
 let tz=nearZ*(1-blend)+z*blend*(1-globeFrame);
 if(panoAerial>0.0001){
  // Frame sweeping Himalayan massif & Khumbu horizon instead of looking straight down at Base Camp's moraine skirt
  const panPitch=clamp(p*0.72,-0.82,0.48);
  const panDist=Math.max(d*2.5,2400);
  const ph=Math.cos(panPitch)*panDist;
  tx=tx*(1-panoAerial)+(cx+sy*ph)*panoAerial;
  ty=ty*(1-panoAerial)+(eyeY+Math.sin(panPitch)*panDist)*panoAerial;
  tz=tz*(1-panoAerial)+(cz+cy*ph)*panoAerial;
 }
 const walkRoll=view.gazeMode?0:clamp(((Number.isFinite(view.windRoll)?view.windRoll:0)+(Number.isFinite(view.pitonKickRoll)?view.pitonKickRoll:0))*(1-blend),-0.055,0.055);
 if(Math.abs(walkRoll)>0.0002){
  camera.up.set(-cy*Math.sin(walkRoll),Math.cos(walkRoll),sy*Math.sin(walkRoll));
  camera.lookAt(tx,ty,tz);
  camera.up.set(0,1,0);
 }else{
  camera.lookAt(tx,ty,tz);
 }
 const alt=Math.max(0,Math.hypot(cx,6371008.8+eyeY,cz)-6371008.8);
 const clip=Math.max(d<1.5?.12:.35,d*.0012),far=d<1500&&alt<12000?260000:Math.max(260000,d*2.4+500000,1.12*Math.sqrt(alt*(2*6371008.8+alt))+15000);
 if(Math.abs(camera.near-clip)>clip*.01||Math.abs(camera.far-far)>far*.01){camera.near=clip;camera.far=far;camera.updateProjectionMatrix();}
 camera.updateMatrixWorld();
}
export function adjustZoom(view,multiplier){
 const minZ=view.descentMode==='glide'?10.5:view.descentMode==='ski'?3.5:1.8;
 const defaultMax=view.descentMode==='glide'?28:view.descentMode==='ski'?11.5:view.inBaseCamp?16:34;
 const maxZ=view.panoramaMode?(view.maxZoom??CAMERA_RANGE.max):Math.min(view.maxZoom??CAMERA_RANGE.max,defaultMax);
 view.targetZoom=clamp(view.targetZoom*multiplier,minZ,maxZ);
}

