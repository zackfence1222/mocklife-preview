import * as T from 'three';
const clamp=T.MathUtils.clamp,up=new T.Vector3(0,0,1);
const shortestAngle = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
const maxPitch = 1.49;
const axes = ['x','y','z'];

export function navigation(terrain,camera,onMode,onReset,finSpeed=1){
  const keys=new Set(),stick={x:0,y:0},eye=new T.Vector3(),fwd=new T.Vector3(),vel=new T.Vector3();
  const look=document.querySelector('#look'),stickEl=document.querySelector('#stick'),knob=stickEl.firstElementChild;
  const face=new T.Vector3(),old=new T.Vector3(),target=new T.Vector3(),actual=new T.Vector3(),offset=new T.Vector3();
  const cameraGoal=new T.Vector3(),probe=new T.Vector3(),swimTarget=new T.Vector3();
  let yaw,pitch,lookYaw=0,lookPitch=0,first=true,route=false,selfie=false,elapsed=0,latestYaw=0,paused=false;
  let followDistance=3.15,bodyYaw=0,cameraClearance=1,buoyancyAssist=0;
  function setRoute(v){route=v;lookPitch=lookYaw=0;onMode(route,first,selfie)}
  function reset(spawn){
    const r=terrain.route[0];
    eye.fromArray(r);face.fromArray(r,3);
    if(spawn){eye.copy(spawn.position);face.subVectors(spawn.lookAt,eye).normalize();}
    first=false;selfie=false;
    yaw=Math.atan2(face.y,face.x);pitch=Math.asin(face.z);latestYaw=bodyYaw=yaw;
    vel.set(0,0,0);elapsed=0;followDistance=3.15;cameraClearance=1;setRoute(false);
  }
  function toggleView(){
    if(selfie){selfie=false;first=true;}
    else{first=!first;}
    onMode(route,first,selfie);
  }
  function setViewMode(mode){
    selfie=false;
    first=(mode==='first');
    onMode(route,first,selfie);
  }
  function toggleSelfie(next){
    selfie=next===undefined?!selfie:!!next;
    if(selfie){first=false;followDistance=2.05;}
    else{followDistance=3.15;}
    onMode(route,first,selfie);
    return selfie;
  }
  function setBuoyancyAssist(v){buoyancyAssist=Math.max(0,Number(v)||0);}
  function toggleRoute(){
    if(!route){
      let best=Infinity;
      for(let i=0;i<terrain.route.length;i++){const r=terrain.route[i],d=eye.distanceToSquared(target.fromArray(r));if(d<best){best=d;elapsed=i/terrain.routeHz}}
      if(elapsed>(terrain.route.length-2)/terrain.routeHz)elapsed=0;
    }
    setRoute(!route);
  }
  const controls=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyC','ShiftLeft','ShiftRight','KeyV','KeyF','KeyR']);
  window.addEventListener('keydown',e=>{
    if(paused||e.ctrlKey||e.metaKey||e.altKey||!controls.has(e.code))return;
    if(e.repeat&&!keys.has(e.code))return;
    if(e.code==='Space'&&e.target.closest?.('button'))return;
    e.preventDefault();
    if(!e.repeat&&e.code==='KeyV')toggleView();
    if(!e.repeat&&e.code==='KeyF')toggleSelfie();
    if(!e.repeat&&e.code==='KeyR')onReset();
    keys.add(e.code);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  const verticalButtons=[document.getElementById('rise'),document.getElementById('sink')];
  const verticalPointers=verticalButtons.map(()=>new Set());
  let drag=null,stickPointer=null;
  function clearStick(){
    stickPointer=null;stick.x=stick.y=0;knob.style.transform='';
  }
  function release(element,id){
    if(id!=null&&element.hasPointerCapture(id))element.releasePointerCapture(id);
  }
  const clear=()=>{
    keys.clear();vel.set(0,0,0);
    release(look,drag?.id);drag=null;
    release(stickEl,stickPointer);clearStick();
    verticalPointers.forEach((held,i)=>{
      for(const id of held)release(verticalButtons[i],id);
      held.clear();verticalButtons[i].removeAttribute('data-held');
    });
  };
  function setPaused(value){
    if(value===paused)return;
    paused=value;clear();
    if(paused&&route)setRoute(false);
  }
  window.addEventListener('blur',clear);
  function turn(horizontal,vertical){
    if(route){
      lookYaw=shortestAngle(lookYaw+horizontal);
      lookPitch=clamp(lookPitch+vertical,-1.9,2.8);
    }else{
      yaw=shortestAngle(yaw+horizontal);
      pitch=clamp(pitch+vertical,-maxPitch,maxPitch);
    }
  }
  look.onpointerdown=e=>{
    if(paused||drag!==null||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    look.setPointerCapture(e.pointerId);look.focus({preventScroll:true});
  };
  look.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;
    const touch=e.pointerType==='touch';
    turn(-dx*(touch?.006:.0048),-dy*(touch?.0064:.005));
  };
  look.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
  function moveStick(e){
    const rect=stickEl.getBoundingClientRect();
    const x=(e.clientX-rect.left-rect.width/2)/(rect.width*.34);
    const y=(rect.top+rect.height/2-e.clientY)/(rect.height*.34);
    const length=Math.hypot(x,y);
    const radial=clamp((length-.12)/.88,0,1);
    const scale=length>.12?radial*(.6+.4*radial)/length:0;
    stick.x=x*scale;stick.y=y*scale;
    const travel=rect.width*.29;
    knob.style.transform='translate('+stick.x*travel+'px,'+(-stick.y*travel)+'px)';
  }
  stickEl.onpointerdown=e=>{
    if(paused||stickPointer!==null||e.button!==0)return;
    stickPointer=e.pointerId;stickEl.setPointerCapture(e.pointerId);moveStick(e);
  };
  stickEl.onpointermove=e=>{if(e.pointerId===stickPointer)moveStick(e)};
  stickEl.onlostpointercapture=e=>{if(e.pointerId===stickPointer)clearStick()};
  verticalButtons.forEach((button,i)=>{
    button.onpointerdown=e=>{
      if(paused||e.button!==0)return;
      e.preventDefault();button.setPointerCapture(e.pointerId);
      verticalPointers[i].add(e.pointerId);button.dataset.held='';
    };
    button.onlostpointercapture=e=>{
      verticalPointers[i].delete(e.pointerId);
      if(!verticalPointers[i].size)button.removeAttribute('data-held');
    };
  });
  function constrain(p,gap){
    const dx=p.x-terrain.center[0],dy=p.y-terrain.center[1],r=Math.hypot(dx,dy);
    if(r>terrain.radius){
      const nx=dx/r,ny=dy/r;
      p.x=terrain.center[0]+nx*terrain.radius;p.y=terrain.center[1]+ny*terrain.radius;
      const outward=Math.max(0,vel.x*nx+vel.y*ny);
      vel.x-=outward*nx;vel.y-=outward*ny;
    }
    const bounded=clamp(p.z,terrain.height(p.x,p.y)+gap,terrain.waterZ-.32);
    if(bounded!==p.z&&Math.sign(vel.z)===Math.sign(p.z-bounded))vel.z=0;
    p.z=bounded;
  }
  reset();
  if(new URLSearchParams(location.search).get('view')==='diver'){
    first=false;elapsed=Math.min(4,(terrain.route.length-1)/terrain.routeHz);
    eye.fromArray(terrain.route[Math.floor(elapsed*terrain.routeHz)]);
    setRoute(true);lookYaw=2.24;lookPitch=.62;followDistance=2.25;
  }
  look.addEventListener('wheel',e=>{
    if(paused||first)return;
    e.preventDefault();
    followDistance=clamp(followDistance*Math.exp(clamp(e.deltaY,-200,200)*.0016),1.55,4.6);
  },{passive:false});
  function update(dt){
    old.copy(eye);
    const pressed=code=>Number(keys.has(code));
    turn((pressed('ArrowLeft')-pressed('ArrowRight'))*1.95*dt,(pressed('ArrowUp')-pressed('ArrowDown'))*1.55*dt);
    const side=pressed('KeyD')-pressed('KeyA')+stick.x;
    const go=pressed('KeyW')-pressed('KeyS')+stick.y;
    const upHeld=keys.has('Space')||verticalPointers[0].size>0;
    const downHeld=keys.has('KeyC')||verticalPointers[1].size>0;
    const rise=Number(upHeld)-Number(downHeld);
    if(route&&(side||go||rise))setRoute(false);
    if(route){
      elapsed=Math.min(elapsed+dt,(terrain.route.length-1)/terrain.routeHz);
      const k=elapsed*terrain.routeHz,i=Math.min(Math.floor(k),terrain.route.length-2);
      const a=terrain.route[i],b=terrain.route[i+1],f=k-i;
      eye.fromArray(a).lerp(target.fromArray(b),f);
      face.fromArray(a,3).lerp(target.fromArray(b,3),f).normalize();
      yaw=Math.atan2(face.y,face.x)+lookYaw;pitch=clamp(Math.asin(face.z)+lookPitch,-maxPitch,maxPitch);
      if(k>=terrain.route.length-1)setRoute(false);
    }else{
      const speed=finSpeed*(keys.has('ShiftLeft')||keys.has('ShiftRight')?2.20:1.42);
      const magnitude=Math.max(1,Math.hypot(go,side));
      const forward=go/magnitude,strafe=side/magnitude;
      const horizontal=forward*Math.cos(pitch),vertical=forward*Math.sin(pitch);
      swimTarget.set(
        speed*(horizontal*Math.cos(yaw)+strafe*Math.sin(yaw)),
        speed*(horizontal*Math.sin(yaw)-strafe*Math.cos(yaw)),
        (upHeld||downHeld?rise*1.34*finSpeed:vertical*speed)+buoyancyAssist
      );
      for(const axis of axes){
        const goal=swimTarget[axis];
        // Integrate the velocity curve over the frame for consistent keyboard taps across refresh rates.
        const difference=vel[axis]-goal;
        const response=Math.abs(goal)<.001?20:13;
        const decay=Math.exp(-response*dt);
        eye[axis]+=goal*dt+difference*(1-decay)/response;
        vel[axis]=Math.abs(goal+difference*decay)<.001?0:goal+difference*decay;
      }
    }
    constrain(eye,.62);
    actual.copy(eye).sub(old).multiplyScalar(1/Math.max(.001,dt));
    const speed=Math.hypot(actual.x,actual.y);
    const travelYaw=speed>.15?Math.atan2(actual.y,actual.x):bodyYaw;
    bodyYaw+=shortestAngle(travelYaw-bodyYaw)*(1-Math.exp(-7*dt));
    fwd.set(Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch));
    camera.up.copy(up);
    if(first){camera.position.copy(eye);camera.lookAt(target.copy(eye).add(fwd))}
    else if(selfie){
      const distance=followDistance;
      offset.set(Math.cos(bodyYaw)*distance+Math.sin(bodyYaw)*.38,
                 Math.sin(bodyYaw)*distance-Math.cos(bodyYaw)*.38,
                 .26);
      let available=1;
      for(let n=1;n<=12;n++){
        const fraction=n/12;
        probe.copy(eye).addScaledVector(offset,fraction);
        if(probe.z<terrain.height(probe.x,probe.y)+.22||probe.z>terrain.waterZ-.18){
          available=Math.max(.18,(n-.75)/12);break;
        }
      }
      cameraClearance=Math.min(available,cameraClearance+(1-cameraClearance)*(1-Math.exp(-9*dt)));
      cameraGoal.copy(eye).addScaledVector(offset,cameraClearance);
      const maxHeight=terrain.waterZ-.18;
      const minHeight=Math.min(maxHeight,terrain.height(cameraGoal.x,cameraGoal.y)+.22);
      cameraGoal.z=clamp(cameraGoal.z,minHeight,maxHeight);
      camera.position.copy(cameraGoal);
      target.set(eye.x-.18*Math.cos(bodyYaw),eye.y-.18*Math.sin(bodyYaw),eye.z-.06);
      camera.lookAt(target);
    }
    else{
      const orbitPitch=clamp(.34-pitch*.67,-.35,1.22);
      const distance=followDistance*Math.cos(orbitPitch);
      offset.set(-Math.cos(yaw)*distance+Math.sin(yaw)*.34,
                 -Math.sin(yaw)*distance-Math.cos(yaw)*.34,
                 followDistance*Math.sin(orbitPitch));
      let available=1;
      for(let n=1;n<=12;n++){
        const fraction=n/12;
        probe.copy(eye).addScaledVector(offset,fraction);
        if(probe.z<terrain.height(probe.x,probe.y)+.22||probe.z>terrain.waterZ-.18){
          available=Math.max(.12,(n-.75)/12);break;
        }
      }
      cameraClearance=Math.min(available,cameraClearance+(1-cameraClearance)*(1-Math.exp(-9*dt)));
      cameraGoal.copy(eye).addScaledVector(offset,cameraClearance);
      const maxHeight=terrain.waterZ-.18;
      const minHeight=Math.min(maxHeight,terrain.height(cameraGoal.x,cameraGoal.y)+.22);
      cameraGoal.z=clamp(cameraGoal.z,minHeight,maxHeight);
      camera.position.copy(cameraGoal);
      target.set(eye.x-.57*Math.cos(bodyYaw),eye.y-.57*Math.sin(bodyYaw),eye.z-.12);
      // Bring the framing point closer to the head when the camera retracts at a reef or the surface.
      target.lerp(eye,(1-cameraClearance)*.8);
      camera.lookAt(target);
    }
    camera.updateMatrixWorld(true);
    const turnRate=clamp(shortestAngle(yaw-latestYaw)/Math.max(.001,dt),-3,3);latestYaw=yaw;
    return {eye,forward:fwd,speed,travelYaw,verticalSpeed:actual.z,turnRate,firstPerson:first,selfie,camera,yaw,route,elapsed};
  }
  return {
    update,toggleView,setViewMode,toggleSelfie,setBuoyancyAssist,
    nudgeLook(dx,dy){turn(-(Number(dx)||0)*.005,-(Number(dy)||0)*.0038);},
    setAnalogMove(vx,vy){
      stick.x=clamp(Number(vx)||0,-1,1);
      stick.y=clamp(Number(vy)||0,-1,1);
      if((Math.abs(stick.x)>.04||Math.abs(stick.y)>.04)&&route)setRoute(false);
    },
    nudgeForward(speedImpulse=1.35){
      const impulse=clamp(Number(speedImpulse)||0,-2.5,2.5);
      vel.x+=Math.cos(yaw)*Math.cos(pitch)*impulse;
      vel.y+=Math.sin(yaw)*Math.cos(pitch)*impulse;
    },
    getMode:()=>({first,selfie,route}),toggleRoute,reset,setPaused,
  };
}

