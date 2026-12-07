import * as T from 'three';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {createSwimmer} from './swimmer/swimmer.js';
import {getTerrain,makeTerrainMesh} from './terrain.js';
import {makeSurface} from './ocean-surface.js';
import {makeWaterBackground} from './water-column.js';
import {createFish} from './fish.js';
import {makeFaunaLight} from './fauna-light.js';
import {createDiverEnvironment} from './diver-environment.js';
import {navigation} from './navigation.js';
import {createReefEcology} from './reef-ecology.js';

const el=id=>document.getElementById(id);
const status=el('status');
function message(s,small=false){status.textContent=s;status.hidden=!s;status.classList.toggle('subtle',small)}
function renderer(id,transparent){
  const r=new T.WebGLRenderer({canvas:el(id),alpha:transparent,antialias:true,powerPreference:'high-performance'});
  // Probe 09: lock exposure across all renderers (NoToneMapping, 1.0)
  r.toneMapping=T.NoToneMapping;
  r.toneMappingExposure=1.0;
  r.setClearColor(transparent?0x000000:0x0a0c0f,transparent?0:1);
  return r;
}
function miniMap(s){
  const ctx=el('chart').getContext('2d'),img=new Image();img.src='./data/map.jpg';
  const side=248,scale=10.7;
  const toX=x=>side/2+(x-s.center[0])*scale,toY=y=>side/2-(y-s.center[1])*scale;
  return (eye,yaw,ecology)=>{
    ctx.fillStyle='#102226';ctx.fillRect(0,0,side,side);
    if(img.naturalWidth){const width=(s.side-1)*s.step;ctx.globalAlpha=.62;ctx.drawImage(img,toX(s.origin[0]),toY(s.origin[1]+width),width*scale,width*scale);ctx.globalAlpha=1}
    ctx.strokeStyle='#f5f1e880';ctx.lineWidth=1.8;ctx.setLineDash([4,8]);ctx.beginPath();
    const st=ecology.status();
    const line=ecology.active?st.course.map(node=>node.center):s.route;
    line.forEach((p,i)=>{const x=toX(p[0]),y=toY(p[1]);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.stroke();ctx.setLineDash([]);
    if(ecology.active)st.course.forEach(({center},i)=>{
      ctx.fillStyle=i===st.passed?'#e5b776':i<st.passed?'#76bbac':'#f5f1e8';
      ctx.beginPath();ctx.arc(toX(center[0]),toY(center[1]),i===st.passed?6.5:3.8,0,2*Math.PI);ctx.fill();
    });
    ctx.save();ctx.translate(toX(eye.x),toY(eye.y));ctx.rotate(-yaw);ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(-7,-7);ctx.lineTo(-4,0);ctx.lineTo(-7,7);ctx.closePath();ctx.fillStyle='#f5f1e8';ctx.strokeStyle='#0a0c0f';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.restore();
  };
}
async function start(){
  const terrain=await getTerrain(),background=new T.Scene(),animals=new T.Scene();
  const query=new URLSearchParams(location.search);
  const isStreamMode=query.get('stream')==='1';
  const journey=window.parent!==window&&query.get('journey')==='1';
  const equipment=journey?{
    mask:query.get('mask')==='tinted'?'tinted':'clear',
    fins:query.get('fins')==='agile'?'agile':'cruise',
    camera:query.get('camera')==='true'
  }:null;
  const back=renderer('ocean',false),front=renderer('fauna',true);
  const diverEnvironment=isStreamMode?Promise.resolve(null):createDiverEnvironment(front).catch(error=>{console.warn('Diver environment',error);return null});
  const bottom=makeTerrainMesh(terrain,{streamMode:isStreamMode}),water=makeSurface(T,terrain,bottom.photo);
  background.add(makeWaterBackground(T),water.mesh,bottom.mesh);animals.add(bottom.occluder);
  const ambient=new T.HemisphereLight(0xe0f5eb,0x51665a,1.5),sun=new T.DirectionalLight(0xfff2cd,2.1);
  ambient.position.set(0,0,1);sun.position.set(-2.4,-1.7,10);animals.add(ambient,sun);
  const faunaLight=makeFaunaLight(bottom.atlas,terrain.waterZ);
  const fish=createFish(animals,terrain,faunaLight);
  const camera=new T.PerspectiveCamera(58,1,.035,95),drawMap=isStreamMode?()=>{}:miniMap(terrain);
  const ecology=createReefEcology(animals,terrain,{
    toggle:el('ecology-toggle'),panel:el('ecology-panel'),
    title:el('ecology-title'),progress:el('ecology-progress'),
    breathBar:el('breath-bar'),breathCadence:el('breath-cadence'),breathLabel:el('breath-label'),
    equalizeBtn:el('equalize-btn'),breathWarning:el('breath-vignette'),
    finish:el('ecology-finish'),result:el('ecology-result'),returnBtn:el('ecology-return'),
    marker:el('ecology-marker'),pointer:el('ecology-pointer'),range:el('ecology-range'),
  });
  const look=el('look'),reticle=el('swim-reticle');
  function startEcology(){nav.reset(ecology.begin());look.focus()}
  function stopEcology(){ecology.stop();look.focus()}
  const finSpeed=equipment?.fins==='agile'?1.15:1;
  const nav=navigation(terrain,camera,(route,first,selfie)=>{
    el('route').setAttribute('aria-pressed',String(route));el('route').querySelector('span').textContent=route?'暂停潜游':'沿线潜游';
    el('view').setAttribute('aria-pressed',String(!first));el('view').querySelector('span').textContent=first?'第一人称':'第三人称';
    el('selfie')?.setAttribute('aria-pressed',String(!!selfie));
  },()=>ecology.active?startEcology():nav.reset(),finSpeed);
  if(isStreamMode||query.get('view')==='first')nav.setViewMode('first');
  if(isStreamMode){
    nav.nudgeLook(0,-78);
    ecology.stop();
    for(const ch of animals.children){
      if(ch.name==='tabuhan-ecology-anchors')ch.visible=false;
    }
  }
  const returnButton=el('ecology-return'),photo=el('photo');
  let photoRequested=false,journeyPrepared=false,returning=false;
  if(journey){
    el('mask-filter').hidden=equipment.mask!=='tinted';
    el('ecology-toggle').hidden=true;
    el('ecology-exit').hidden=true;
    returnButton.hidden=false;
    returnButton.onclick=()=>{
      const {passed,total,elapsed,calmness,speciesLog}=ecology.status();
      if(passed<4||returning)return;
      returning=true;
      window.parent.postMessage({type:'reef-journey:dive-completed',mode:'ecology',elapsed,passed,total,calmness,speciesLog},location.origin);
    };
    window.addEventListener('message',event=>{
      if(event.origin===location.origin&&event.source===window.parent&&event.data?.type==='reef-journey:play')look.focus();
    });
  }
  if(equipment?.camera){
    photo.hidden=false;
    photo.onclick=()=>{photoRequested=true;photo.disabled=true;look.focus()};
  }
  el('equalize-btn').onclick=()=>{
    if(!ecology.equalize())ecology.observeNearest();
    look.focus();
  };
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyE'&&!e.repeat){
      if(!ecology.equalize())ecology.observeNearest();
    }
  });
  const probeState={
    absorption:true,
    caustics:true,
    fog:true,
    photoLayer:true,
    gsLayer:true,
    modeledLayer:true,
  };
  let gs=null,diver=null,state=null,warning='',ready=false,notified=false;
  function applyProbe09(){
    bottom.setProbe09({
      absorption:probeState.absorption,
      fog:probeState.fog,
      caustics:probeState.caustics,
      photoLayer:probeState.photoLayer,
    });
    water.setProbe09({
      absorption:probeState.absorption,
      fog:probeState.fog,
    });
    faunaLight.setProbe09({
      absorption:probeState.absorption,
      fog:probeState.fog,
      caustics:probeState.caustics,
    });
    gs?.setProbe09({
      absorption:probeState.absorption,
      fog:probeState.fog,
      caustics:probeState.caustics,
      gsLayer:probeState.gsLayer,
    });
    if(diver?.root)diver.root.visible=probeState.modeledLayer;
    fish?.setVisible?.(probeState.modeledLayer);
    for(const child of animals.children){
      if(child===bottom.occluder||child.name==='tabuhan-ecology-anchors')continue;
      if(child.isMesh||child.isInstancedMesh||child.isGroup)child.visible=probeState.modeledLayer;
    }
    el('light').setAttribute('aria-pressed',String(probeState.caustics));
  }
  window.reefProbe09={
    setState(opts={}){
      for(const k of ['absorption','caustics','fog','photoLayer','gsLayer','modeledLayer']){
        if(opts[k]!==undefined)probeState[k]=!!opts[k];
      }
      applyProbe09();
      return {...probeState,toneMapping:back.toneMapping,toneMappingExposure:back.toneMappingExposure};
    },
    getState(){
      return {...probeState,toneMapping:back.toneMapping,toneMappingExposure:back.toneMappingExposure};
    },
  };
  if(query.has('probe09')){
    if(query.has('absorption'))probeState.absorption=query.get('absorption')!=='0';
    if(query.has('caustics'))probeState.caustics=query.get('caustics')!=='0';
    if(query.has('fog'))probeState.fog=query.get('fog')!=='0';
  }
  el('route').onclick=()=>{nav.toggleRoute();look.focus()};
  el('ecology-toggle').onclick=()=>ecology.active?stopEcology():startEcology();
  el('ecology-retry').onclick=startEcology;
  el('ecology-exit').onclick=stopEcology;
  if(query.has('play')){
    nav.reset(ecology.begin());
    if(!journey)look.focus();
  }
  el('view').onclick=()=>{nav.toggleView();el('look').focus()};
  el('selfie').onclick=()=>{nav.toggleSelfie();el('look').focus()};
  el('light').onclick=()=>{probeState.caustics=!probeState.caustics;applyProbe09();el('look').focus()};
  const instructions=el('instructions'),help=el('help');
  help.onclick=()=>{
    el('keyboard-guide').open=!matchMedia('(pointer: coarse)').matches;
    instructions.querySelector('.reef-credits').open=false;
    instructions.showModal();
    help.setAttribute('aria-expanded','true');
    syncActivity();
  };
  instructions.addEventListener('close',()=>{
    help.setAttribute('aria-expanded',String(instructions.open));
    if(!instructions.open)look.focus({preventScroll:true});
    syncActivity();
  });
  let w,h,physicalW,physicalH;
  function size(){
    w=innerWidth;h=innerHeight;
    const dpr=Math.min(devicePixelRatio||1,1.85,2560/Math.max(1,w),1620/Math.max(1,h));
    physicalW=Math.max(1,Math.round(w*dpr));physicalH=Math.max(1,Math.round(h*dpr));
    back.setSize(physicalW,physicalH,false);front.setSize(physicalW,physicalH,false);
    gs?.resize(physicalW,physicalH);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  size();window.addEventListener('resize',size);
  let diverRequested=false;
  function ensureDiverLoaded(){
    if(diver||diverRequested)return;
    diverRequested=true;
    const envPromise=createDiverEnvironment(front).catch(()=>null);
    createSwimmer(T,{GLTFLoader}).then(model=>{
      diver=model;faunaLight.bindDiver(model.root);animals.add(model.root);
      envPromise.then(probe=>probe?.bind(model.root));
      applyProbe09();
    }).catch(()=>{diverRequested=false;});
  }
  if(!isStreamMode){
    diverRequested=true;
    createSwimmer(T,{GLTFLoader}).then(model=>{
      diver=model;faunaLight.bindDiver(model.root);animals.add(model.root);
      diverEnvironment.then(probe=>probe?.bind(model.root));
      applyProbe09();
    }).catch(e=>{warning='潜水员载入失败';message(warning,true);console.error(e)});
  }
  if(!isStreamMode&&!journey&&query.get('embedded')!=='1'){
    message('正在载入珊瑚礁实景…',true);
  }else{
    message('',true);
  }
  import('./gs/reef-renderer.js').then(async({createReefRenderer})=>{
    gs=await createReefRenderer(el('reef'),{
      streamMode:isStreamMode,
      onStatus:s=>{if(!ready&&typeof s==='string')console.info('[reef]',s)},
    });
    gs.resize(physicalW,physicalH);
    applyProbe09();
  }).catch(e=>{warning='当前显示摄影地形，高斯载入失败';if(!isStreamMode)message(warning,true);console.error(e)});
  applyProbe09();
  const forward=new T.Vector3(),up=new T.Vector3();
  let last=null,t=0,activeMs=0,frameCount=0,dtSmoothed=0,displayTick=0,frameRequest=0;
  let streamActive=isStreamMode;
  function syncActivity(){
    const paused=instructions.open||document.hidden;
    nav.setPaused(paused);
    if(paused){
      cancelAnimationFrame(frameRequest);
      frameRequest=0;last=null;
    }else if(!frameRequest){
      frameRequest=requestAnimationFrame(frame);
    }
  }
  const capture=query.has('capture');
  let nextExposure=null;
  if(capture)window.reefRecordStep=()=>new Promise(done=>{nextExposure=done});
  window.reefStatus=()=>{
    const mode=nav.getMode();
    return {
    eye:state?.eye.toArray(),forward:state?.forward.toArray(),camera:camera.position.toArray(),
    time:t,first:mode.first,selfie:mode.selfie,route:mode.route,
    depth:terrain.waterZ-(state?.eye.z||0),waterZ:terrain.waterZ,
    clearance:state?state.eye.z-terrain.height(state.eye.x,state.eye.y):null,
    caustics:probeState.caustics,probe09:window.reefProbe09.getState(),
    fish:fish.count,swimmer:!!diver,gaussians:gs?.getStats(),
    challenge:ecology.status(),ecology:ecology.status(),
    equipment,frameCount,ms:dtSmoothed*1000,warning,
  };
  };
  function snapshot(){
    photoRequested=false;
    const image=document.createElement('canvas');
    image.width=physicalW;image.height=physicalH;
    const context=image.getContext('2d');
    for(const canvas of [back.domElement,gs?.renderer.domElement,front.domElement]){
      if(canvas)context.drawImage(canvas,0,0,image.width,image.height);
    }
    if(equipment?.mask==='tinted'){
      context.fillStyle='#13608424';context.fillRect(0,0,image.width,image.height);
    }
    image.toBlob(blob=>{
      photo.disabled=false;
      if(!blob)return;
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download='tabuhan-'+Date.now()+'.jpg';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
    },'image/jpeg',.93);
  }
  let streamDisposed=false,streamPauseUntil=0,streamYawAcc=0,reefExpandTimer=0;
  function setPromotedRoam(active){
    const promote=Boolean(active);
    if(promote){
      streamActive=false;
      streamPauseUntil=performance.now()+6000;
      nav.setAnalogMove(0,0);
      nav.nudgeForward(1.3);
      clearTimeout(reefExpandTimer);
      reefExpandTimer=setTimeout(()=>{if(!streamDisposed&&!streamActive)gs?.expandFullReef?.();},650);
      ensureDiverLoaded();
      try{look?.focus?.({preventScroll:true});}catch{}
      return true;
    }
    clearTimeout(reefExpandTimer);
    streamActive=isStreamMode;
    nav.setAnalogMove(0,0);
    if(nav.getMode().route)nav.toggleRoute();
    nav.setViewMode('first');
    streamPauseUntil=performance.now()+1200;
    return true;
  }
  window.tabuhanControl={
    setAnalogMove:(vx,vy)=>nav.setAnalogMove(vx,vy),
    toggleRoute:()=>{nav.toggleRoute();return nav.getMode().route;},
    toggleView:()=>{ensureDiverLoaded();nav.toggleView();return nav.getMode().first?'first':'third';},
    setViewMode:(mode)=>{if(mode==='third')ensureDiverLoaded();nav.setViewMode(mode);return nav.getMode().first?'first':'third';},
    toggleSelfie:(on)=>{ensureDiverLoaded();return nav.toggleSelfie(on);},
    reset:()=>{nav.reset();nav.setViewMode('first');},
    getMode:()=>nav.getMode(),
    setPaused:(v)=>nav.setPaused(Boolean(v)),
    setPromotedRoam,
  };
  if(isStreamMode&&typeof document!=='undefined'){
    const st=document.createElement('style');
    st.textContent='nav,#vertical,aside.map,#hud,#status,#chart,#ecology-panel,#ecology-marker,#ecology-pointer,#ecology-finish,#swim-reticle,#stick,header,.bottom,.controls,#help,#photo,#mask-filter,#breath-vignette{display:none!important}';
    document.head.appendChild(st);
  }
  if(isStreamMode){
    window.addEventListener('message',ev=>{
      if(ev.origin!==location.origin||ev.source!==window.parent)return;
      if(ev.data?.type==='ml-stream-promote-roam'){
        setPromotedRoam(Boolean(ev.data.active));
      }
      if(ev.data?.type==='ml-stream-sync-parallax'){
        const px=Number(ev.data.px)||0,py=Number(ev.data.py)||0;
        if(Math.abs(px)>0.5||Math.abs(py)>0.5){
          nav.nudgeLook(px*3.2,py*2.4);
          streamPauseUntil=performance.now()+2600;
        }
      }
      if(ev.data?.type==='ml-stream-orbit'){
        const rawDx=Number(ev.data.dx)||0,rawDy=Number(ev.data.dy)||0;
        const clampedAcc=T.MathUtils.clamp(streamYawAcc+rawDx,-220,220);
        const appliedDx=clampedAcc-streamYawAcc;
        streamYawAcc=clampedAcc;
        nav.nudgeLook(appliedDx,rawDy*0.85);
        streamPauseUntil=performance.now()+4800;
      }
      if(ev.data?.type==='ml-stream-anchor'&&ev.data.pose){
        nav.nudgeLook((Number(ev.data.pose.yawDelta)||0)*180,(Number(ev.data.pose.pitchDelta)||0)*160);
        streamPauseUntil=performance.now()+5200;
      }
      if(ev.data?.type==='ml-stream-dispose'){
        window.__mlStreamDispose?.();
      }
    });
    window.__mlStreamDispose=()=>{
      streamDisposed=true;
      clearTimeout(reefExpandTimer);
      cancelAnimationFrame(frameRequest);
      frameRequest=0;
      // Stop loops immediately; parent tears down iframe via about:blank + remove without blocking main thread on sync GPU flush
      try{nav.setPaused(true);}catch{}
    };
  }
  let streamLastRenderAt=0,streamLastRenderMs=8;
  function frame(now){
    frameRequest=0;
    if(streamDisposed||instructions.open||document.hidden)return;
    if(streamActive&&frameCount>6&&now>streamPauseUntil){
      const minGap=Math.min(900,Math.max(32,streamLastRenderMs*3.2));
      if(now-streamLastRenderAt<minGap){frameRequest=requestAnimationFrame(frame);return;}
      streamLastRenderAt=now;
    }else if(isStreamMode&&frameCount>6&&(streamLastRenderMs>85||dtSmoothed>0.12)){
      const minGap=Math.min(320,Math.max(120,dtSmoothed*700));
      if(now-streamLastRenderAt<minGap){frameRequest=requestAnimationFrame(frame);return;}
      streamLastRenderAt=now;
    }
    const tRender=performance.now();
    const frameMs=last===null?0:Math.max(0,now-last);
    const realDt=last===null?1/60:Math.min(frameMs/1000,.8);last=now;
    const dt=capture?(nextExposure||!state?1/24:0):Math.min(.1,realDt);
    dtSmoothed=dtSmoothed?dtSmoothed*.94+realDt*.06:realDt;
    frameCount++;
    if(dt>0){
      activeMs+=capture?dt*1000:frameMs;
      t+=dt;
      if(streamActive&&now>streamPauseUntil){
        nav.nudgeLook(Math.cos(t*.42)*dt*24,0);
      }
      state=nav.update(dt);
      const ecoOut=streamActive?{buoyancyAssist:0,calmness:1}:ecology.update(state.eye,camera,activeMs,t,dt);
      nav.setBuoyancyAssist(ecoOut.buoyancyAssist);
      const ecoStat=streamActive?{passed:0,total:0}:ecology.status();
      const showReticle=!streamActive&&!isStreamMode&&state.firstPerson&&ecology.active&&ecoStat.passed<ecoStat.total;
      if(reticle.hidden===showReticle)reticle.hidden=!showReticle;
      diver?.update(dt,state);fish.update(t,state.eye,ecoOut.calmness);
    }
    water.update(t);bottom.update(t,probeState.caustics);faunaLight.update(t,probeState.caustics,probeState);
    camera.getWorldDirection(forward);up.set(0,1,0).applyQuaternion(camera.quaternion);
    back.render(background,camera);
    if(gs){gs.render({eye:camera.position.toArray(),forward:forward.toArray(),up:up.toArray(),fovY:T.MathUtils.degToRad(camera.fov),near:camera.near,far:camera.far,water:true,caustics:probeState.caustics,absorption:probeState.absorption,fog:probeState.fog,waterZ:terrain.waterZ},t);
      ready=!!gs.getStats().ready;if(ready&&!notified){notified=true;if(!isStreamMode&&!journey)message(warning,!!warning)}}
    front.render(animals,camera);
    streamLastRenderMs=performance.now()-tRender;
    if(photoRequested)snapshot();
    const splats=gs?.getStats();
    const streamReadyNow=isStreamMode&&frameCount>=2&&(splats?.residentDrawn||splats?.visibleSplats>=12000||t>2.0);
    const journeyReadyNow=journey&&frameCount>4&&(splats?.residentDrawn||splats?.visibleSplats>=25000||t>4.5);
    if((streamReadyNow||journeyReadyNow)&&!journeyPrepared){
      journeyPrepared=true;
      if(journey)window.parent.postMessage({type:'reef-journey:dive-ready'},location.origin);
      if(isStreamMode)window.parent.postMessage({type:'ml-stream-ready',engine:'tabuhan-reef'},location.origin);
    }
    if(nextExposure){const done=nextExposure;nextExposure=null;done(t)}
    if(!streamActive&&!isStreamMode&&now-displayTick>125){drawMap(state.eye,state.yaw,ecology);el('depth').textContent=(terrain.waterZ-state.eye.z).toFixed(1);el('clearance').textContent=(state.eye.z-terrain.height(state.eye.x,state.eye.y)).toFixed(1);displayTick=now}
    frameRequest=requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',syncActivity);
  syncActivity();
}
start().catch(e=>{message('场景未能启动。'+e.message);console.error(e)});
