import {fieldSenses} from './field-sensory-profiles.mjs';
// Registered emitters use the same east/up/south metres as the walking feet.
// The public source identity is the stream/fall; these aren't microphone sites.
export function makeTrailSoundField(pack){
  const unique=new Map();
  for(const step of pack.steps.filter(s=>s.kind==='listen')){
    const key=JSON.stringify(step.soundLine||step.soundPoint);
    if(key&&!unique.has(key))unique.set(key,step);
  }
  const sources=[...unique.values()];
  let x0=Infinity,z0=Infinity,result=null;
  return p=>{
    if(!sources.length)return null;
    if(Math.hypot(p[0]-x0,p[2]-z0)<.12)return result;
    x0=p[0];z0=p[2];let best=Infinity,azimuth=0;
    function consider(x,z,y=p[1]+1.55){
      const dx=x-p[0],dz=z-p[2],d=Math.hypot(dx,y-(p[1]+1.55),dz);
      if(d<best){best=d;azimuth=Math.atan2(dx,dz);}
    }
    for(const step of sources){
      if(step.soundLine?.length>1){
        const line=step.soundLine;
        for(let i=1;i<line.length;i++){
          const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1];
          const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[1])*dz)/(dx*dx+dz*dz||1)));
          consider(a[0]+dx*t,a[1]+dz*t);
        }
      }else if(step.soundPoint){const [x,y,z]=step.soundPoint;consider(x,z,y);}
    }
    return result=Number.isFinite(best)?{rangeM:best,azimuth}:null;
  };
}
// A gait contact, including the side of the foot, triggers a recorded material sound.
export function createTrailAudio(id,signal){
  const base=new URL('./assets/national-trails/sound/',import.meta.url),buffers=new Map(),loading=new Map(),instances=new Set();
  const {step:family,bed}=fieldSenses(id);
  const preference='mocklife-everest-audio-muted-v1';
  let ctx=null,master=null,wind=null,bedLevel=null,bedFilter=null,bedPan=null,on=true,active=false,dead=false,tick=0,distance=4,approach=0;
  let focus=0,sourceFront=0,sourceSide=0,sourceReach=0,located=false;
  let rolling=null,railRetryAt=0,bird=null,callCycle=null,birdRetryAt=0;
  // Natural breaths between different short passages of the NPS field recording.
  const gullPassages=[[.012,1.22],[1.545,.905],[3.366,1.17]];
  try{on=localStorage.getItem(preference)!=='1';}catch{}
  function buffer(key){
    if(buffers.has(key))return Promise.resolve(buffers.get(key));
    if(!loading.has(key)){
      const path=key==='wind'?new URL('./assets/audio/wind-field.flac',import.meta.url):new URL(key+(key==='western-gull'?'.mp3':['surf','traffic'].includes(key)?'.flac':['creek','falls','rail-bridge'].includes(key)?'.m4a':'.wav'),base);
      loading.set(key,fetch(path,{signal}).then(r=>{if(!r.ok)throw Error('Sound unavailable');return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{if(!dead)buffers.set(key,b);return b;}).catch(()=>null).finally(()=>loading.delete(key)));
    }
    return loading.get(key);
  }
  function windOff(){if(wind){try{wind.stop();}catch{}wind.disconnect();wind=null;bedLevel=null;bedFilter=null;bedPan=null;}}
  function birdOff(){
    if(!bird)return;
    const playing=bird;bird=null;
    try{playing.source.stop();}catch{}
  }
  function perchedCall(event,foot,yaw){
    if(!on||!active||!ctx||dead||distance>120){birdOff();return;}
    const [x,h,z]=event.point,dx=x-foot[0],dz=z-foot[2];
    const range=Math.hypot(dx,h-foot[1]-1.55,dz);
    if(range>58){birdOff();return;}
    const sample=buffers.get('western-gull');
    if(!sample){
      if(ctx.currentTime>=birdRetryAt&&!loading.has('western-gull')){birdRetryAt=ctx.currentTime+12;buffer('western-gull');}
      return;
    }
    const azimuth=Math.atan2(dx,dz)-yaw;
    const gain=.40/(1+(range/11)**1.65)*Math.min(1,(58-range)/15);
    const pan=-.82*Math.sin(azimuth);
    if(bird){
      bird.gain.gain.setTargetAtTime(gain,ctx.currentTime,.065);
      bird.pan?.pan.setTargetAtTime(pan,ctx.currentTime,.07);
      return;
    }
    if(event.take<0||event.ageS<0||event.ageS>.38||callCycle===event.cycle)return;
    const [offset,length]=gullPassages[event.take];
    const source=ctx.createBufferSource(),level=ctx.createGain(),fade=ctx.createGain(),panner=ctx.createStereoPanner?.();
    const now=ctx.currentTime,duration=length-event.ageS;
    source.buffer=sample;source.connect(fade).connect(level);level.gain.value=gain;
    if(panner){panner.pan.value=pan;level.connect(panner).connect(master);}else level.connect(master);
    fade.gain.setValueAtTime(0,now);fade.gain.linearRampToValueAtTime(1,now+.025);
    fade.gain.setValueAtTime(1,now+duration-.055);fade.gain.linearRampToValueAtTime(0,now+duration);
    const playing={source,gain:level,pan:panner};bird=playing;callCycle=event.cycle;
    source.onended=()=>{if(bird===playing)bird=null;source.disconnect();fade.disconnect();level.disconnect();panner?.disconnect();};
    source.start(now,offset+event.ageS,duration);
  }
  function railOff(){
    if(!rolling)return;
    rolling.source.stop();rolling.source.disconnect();rolling.gain.disconnect();rolling.pan?.disconnect();
    rolling.tone.disconnect();rolling.delay.disconnect();rolling.reflection.disconnect();rolling=null;
  }
  function railPassage(event,viewYaw,shelter=0){
    if(!event||!on||!active||!ctx||dead||distance>180){railOff();return;}
    const rail=buffers.get('rail-bridge');
    if(!rail){
      if(ctx.currentTime>=railRetryAt&&!loading.has('rail-bridge')){railRetryAt=ctx.currentTime+8;buffer('rail-bridge');}
      return;
    }
    if(!rolling){
      const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.();
      const tone=ctx.createBiquadFilter(),delay=ctx.createDelay(.1),reflection=ctx.createGain();
      // One short masonry reflection of the same moving train. The open bank stays dry.
      tone.type='lowpass';tone.Q.value=.67;delay.delayTime.value=.037;reflection.gain.value=0;
      source.buffer=rail;source.loop=true;source.connect(tone).connect(gain);gain.gain.value=0;
      const spatial=pan?gain.connect(pan):gain;
      spatial.connect(master);spatial.connect(delay).connect(reflection).connect(master);
      source.start(0,event.phase*rail.duration);rolling={source,gain,pan,tone,delay,reflection,shelter:-1};
    }
    if(Math.abs(rolling.shelter-shelter)>.015){
      rolling.shelter=shelter;
      rolling.tone.frequency.setTargetAtTime(12000-9400*shelter,ctx.currentTime,.09);
      rolling.reflection.gain.setTargetAtTime(.17*shelter,ctx.currentTime,.09);
    }
    rolling.gain.gain.setTargetAtTime(.86/(1+(event.rangeM/31)**1.7),ctx.currentTime,.11);
    rolling.pan?.pan.setTargetAtTime(-.77*Math.sin(event.bearing-viewYaw),ctx.currentTime,.13);
  }
  function mix(){if(master&&ctx)master.gain.setTargetAtTime(active&&on?Math.max(0,1-Math.log10(Math.max(1,distance/22))*.50):0,ctx.currentTime,.09);}
  function soundAtFoot(){
    if(!bedLevel)return;
    const floor=bed==='traffic'?.24+.30*approach:bed==='surf'?.31+.25*approach:bed==='falls'?.22+.61*approach:bed==='creek'?(located?.20+.33*approach:.48):.22;
    const normalHz=bed==='traffic'?900+3300*approach:bed==='surf'?1900+2700*approach:bed==='falls'?1100+7800*approach:bed==='creek'?(located?2200+8200*approach:10000):10000;
    const detail=sourceReach*(.22+.78*sourceFront);
    const close=Math.min(.94,(floor+.32)*(.46+.78*detail));
    const hz=1400+Math.min(14500,normalHz+6100)*(.16+.84*detail);
    bedLevel.gain.setTargetAtTime(floor+(close-floor)*focus,ctx.currentTime,.16);
    bedFilter.frequency.setTargetAtTime(normalHz+(hz-normalHz)*focus,ctx.currentTime,.19);
    bedPan?.pan.setTargetAtTime(sourceSide*((located?.19*approach:0)*(1-focus)+.76*focus),ctx.currentTime,.13);
  }
  function ambience(){
    if(!ctx||wind||!active||!on||dead)return;
    buffer(bed).then(b=>{if(!b||wind||!active||!on||dead)return;wind=ctx.createBufferSource();wind.buffer=b;wind.loop=true;wind.loopStart=bed==='wind'?.6:0;
      const level=ctx.createGain(),filter=ctx.createBiquadFilter();level.gain.value=0;filter.type='lowpass';filter.Q.value=.55;
      const pan=ctx.createStereoPanner?.();bedLevel=level;bedFilter=filter;bedPan=pan;
      wind.connect(filter).connect(level);if(pan)level.connect(pan).connect(master);else level.connect(master);soundAtFoot();
      wind.onended=()=>{filter.disconnect();level.disconnect();pan?.disconnect();};wind.start();});
  }
  function unlock(){
    if(dead)return;
    try{if(!ctx){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;ctx=new Audio();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);}
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
      for(const k of [0,1,2]){
        buffer(family+'-'+k);
        if(id==='highline')buffer('timber-'+k);
        if(id==='cygnes')buffer('scree-'+k);
      }
      mix();ambience();
    }catch{}
  }
  return {unlock,railPassage,perchedCall,get on(){return on;},get decoded(){return [...buffers.keys()];},
    get levels(){return {active,on,registered:located,approach,focus,pan:bedPan?.pan.value??null,lowpassHz:bedFilter?.frequency.value??null,gain:bedLevel?.gain.value??null};},
    get ready(){return Boolean(active&&on&&wind&&ctx?.state==='running'&&distance<350);},
    listen(amount,relativeYaw=0,rangeM=null){
      // In the shared east/up/south frame, positive yaw turns camera-left.
      const front=.5+.5*Math.cos(relativeYaw),side=-Math.sin(relativeYaw);
      const reach=Number.isFinite(rangeM)?1/(1+Math.max(0,rangeM)/37):.55+.45*approach;
      if(Math.abs(focus-amount)<.015&&((!amount&&!located)||(Math.abs(front-sourceFront)<.02&&Math.abs(side-sourceSide)<.025&&Math.abs(reach-sourceReach)<.012)))return;
      focus=amount;sourceReach=reach;sourceFront=front;sourceSide=side;soundAtFoot();
    },
    enable(value){on=Boolean(value);try{localStorage.setItem(preference,on?'0':'1');}catch{}if(on)unlock();else {windOff();railOff();birdOff();}mix();},
    play(value){active=value;if(!value){focus=0;windOff();railOff();birdOff();for(const p of instances){try{p.stop();}catch{}}}else ambience();mix();},
    zoom(d){if(Math.abs(Math.log(d/distance))<.10)return;distance=d;mix();},
    approach(metres,registered=false){
      located=registered;
      // A whole waterfall carries across the valley; the quieter creek fades
      // over tens of metres. Both keep a distant bed and lose upper detail.
      const reach=registered?(bed==='falls'?640:bed==='creek'?56:110):(bed==='traffic'?40:bed==='falls'?230:90);
      const a=(1-Math.min(1,metres/reach))**(registered?1.15:1);
      if(Math.abs(a-approach)>.012){approach=a;soundAtFoot();}
    },
    step(type=family){if(!active||!on||dead||!ctx||distance>350)return;const buf=buffers.get(type+'-'+(tick++%3));if(!buf)return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();gain.gain.value=.60*(1-.30*focus);source.buffer=buf;source.playbackRate.value=.96+(tick%5)*.018;source.connect(gain).connect(master);instances.add(source);
      source.onended=()=>{instances.delete(source);source.disconnect();gain.disconnect();};source.start();},
    dispose(){if(dead)return;dead=true;active=false;windOff();railOff();birdOff();for(const a of instances){try{a.stop();}catch{}}master?.disconnect();ctx?.close().catch(()=>{});buffers.clear();}};
}
