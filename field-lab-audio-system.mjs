// Local game foley; all motion inputs are virtual model data. No device sensors.
export const AUDIO_STORAGE_KEY='mocklife-everest-audio-muted-v1';
export const AUDIO_ASSET_FILES=Object.freeze({'snow-a':'snow-a.flac','snow-b':'snow-b.flac','snow-c':'snow-c.flac','rung-a':'rung-a.ogg','rung-b':'rung-b.ogg','ice-pick':'ice-contact.flac','cloth':'cloth.wav','rope':'rope.wav','rope-tight':'rope-tight.wav','wind-field':'wind-field.flac'});
export const AUDIO_SAMPLE_FILES=Object.freeze(Object.keys(AUDIO_ASSET_FILES));
const WALK_STAGES=new Set(['approach','basin','snow','ridge']);
const SUMMIT_BEATS=new Set(['arrival','reveal','settled','return']);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const assetURL=name=>new URL(`./assets/audio/${AUDIO_ASSET_FILES[name]}`,import.meta.url).href;
function safeStorage(){try{return globalThis.localStorage;}catch{return null;}}
function seeded(seed=787){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
function param(p,value,time,fade=.1){
  if(!p)return;
  // Scheduling the same target every render frame is audible and wasteful.
  if(p._expeditionTarget===value)return;
  p._expeditionTarget=value;
  // The tracked ramp also makes OfflineAudioContext scheduling faithful: its
  // currentTime stays zero until rendering, even while the QA clock advances.
  const ramp=p._expeditionRamp;
  const current=ramp?time>=ramp.end?ramp.to:time<=ramp.start?ramp.from:ramp.from+(ramp.to-ramp.from)*(time-ramp.start)/(ramp.end-ramp.start):Number.isFinite(p.value)?p.value:value;
  p.cancelScheduledValues(time);p.setValueAtTime(current,time);
  p.linearRampToValueAtTime(value,time+fade);
  p._expeditionRamp={from:current,to:value,start:time,end:time+fade};
}
function makeWindBuffer(ctx){
  const b=ctx.createBuffer(2,Math.round(ctx.sampleRate*10),ctx.sampleRate),random=seeded();
  for(let channel=0;channel<2;channel++){
    const data=b.getChannelData(channel);let low=0,mid=0;
    for(let i=0;i<data.length;i++){
      const white=random()*2-1;low=.997*low+.003*white;mid=.96*mid+.04*white;
      // Shared reusable, filtered broadband texture, with a long cyclic gust.
      const t=i/ctx.sampleRate,gust=.78+.13*Math.sin(t*Math.PI*.2+channel*.9)+.09*Math.sin(t*Math.PI*.6);
      data[i]=(low*3.2+mid*1.2+white*.13)*gust;
    }
    // Crossfade the loop seam; no changing random source per render frame.
    const seam=Math.min(2048,Math.floor(data.length/4));
    for(let i=0;i<seam;i++){const f=i/seam;data[data.length-seam+i]=data[data.length-seam+i]*(1-f)+data[i]*f;}
  }return b;
}
function prepareSample(ctx,buffer,name){
  if(name==='wind-field')return buffer;
  // Packs have different original levels and leading silence. Align physical
  // contact to the event and normalize only peaks, preserving natural dynamics.
  let peak=0;for(let c=0;c<buffer.numberOfChannels;c++)for(const v of buffer.getChannelData(c))peak=Math.max(peak,Math.abs(v));
  if(!peak)return buffer;
  let start=buffer.length,end=0;
  for(let c=0;c<buffer.numberOfChannels;c++){
    const d=buffer.getChannelData(c);for(let i=0;i<d.length;i++)if(Math.abs(d[i])>peak*.012){start=Math.min(start,i);end=Math.max(end,i);}
  }
  start=Math.max(0,start-Math.round(ctx.sampleRate*.003));end=Math.min(buffer.length,end+Math.round(ctx.sampleRate*.035));
  const out=ctx.createBuffer(buffer.numberOfChannels,Math.max(1,end-start),buffer.sampleRate),gain=.65/peak;
  for(let c=0;c<out.numberOfChannels;c++){
    const src=buffer.getChannelData(c),dst=out.getChannelData(c);for(let i=0;i<dst.length;i++)dst[i]=src[start+i]*gain;
  }return out;
}
async function loadSamples(ctx,fetcher,bank,failed){
  await Promise.all(AUDIO_SAMPLE_FILES.map(async name=>{
    try{const response=await fetcher(assetURL(name));if(!response.ok)throw new Error(`HTTP ${response.status}`);bank.set(name,prepareSample(ctx,await ctx.decodeAudioData(await response.arrayBuffer()),name));}
    catch{failed.add(name);}
  }));
}

/**
 * update({run,environment,active,summitBeat}) is deliberately model-agnostic.
 * Bind once at run start. A new run skips its historical events. Inactive/muted
 * updates consume events and position, so recovery never replays a backlog.
 * Call unlock synchronously inside the first real pointer/key gesture.
 */
export function createExpeditionAudio(options={}){
  const storage=options.storage===undefined?safeStorage():options.storage;
  const doc=options.documentTarget===undefined?globalThis.document:options.documentTarget;
  const fetcher=options.fetcher??globalThis.fetch?.bind(globalThis);
  let muted=false;try{muted=storage?.getItem(AUDIO_STORAGE_KEY)==='1';}catch{}
  let ctx=null,master=null,windGain=null,windLow=null,windHigh=null,windNotch=null,windDuck=null,windSource=null,foley=null,limiter=null;
  let unlocked=false,disposed=false,loading=null,suspendTimer=null,runRef=null,previous=null,cursor=0,distance=0,foot=0;
  let latest={run:null,environment:null,active:false,summitBeat:null},visible=doc?.visibilityState!=='hidden';
  let windTarget=0,lastBeat=null,wasAudible=false,duckEnvelope=null;
  const bank=new Map(),failed=new Set(),voices=new Set(),bridgeKeys=new Set(),summitSeen=new Set();
  const counts={},recent=[],beats=[];
  const stats={voicesStarted:0,windStarts:0,maxConcurrent:0,dropped:0,eventCursor:0,lastCue:null,windUpdates:0,ducks:0};
  const time=()=>options.clock?options.clock():ctx?.currentTime??0;
  const offline=()=>!!ctx?.startRendering;
  function diagnostics(){return {muted,unlocked,supported:!!(options.audioContextFactory||globalThis.AudioContext||globalThis.webkitAudioContext),
    contextState:ctx?.state??'locked',active:latest.active,visible,windTarget,windSources:windSource?1:0,
    activeVoices:voices.size,maxConcurrent:stats.maxConcurrent,voicesStarted:stats.voicesStarted,windStarts:stats.windStarts,
    buffers:bank.size,ready:AUDIO_SAMPLE_FILES.every(n=>bank.has(n)),failed:[...failed],cues:{...counts},
    summitBeats:[...beats],eventCursor:cursor,dropped:stats.dropped,lastCue:stats.lastCue,recent:[...recent],windUpdates:stats.windUpdates,ducks:stats.ducks,
    mixVersion:3,windOrigin:bank.has('wind-field')?'Utah mountain field recording':failed.has('wind-field')?'synthetic fallback (field decode failed)':'not loaded',monitor:options.monitor??'mix',sampleDurations:Object.fromEntries(AUDIO_SAMPLE_FILES.filter(n=>bank.has(n)).map(n=>[n,+bank.get(n).duration.toFixed(3)]))};}
  function report(){
    if(!options.diagnosticElement&&!options.onState)return;
    const d=diagnostics(),element=options.diagnosticElement;
    if(element){element.textContent=JSON.stringify(d,null,2);element.dataset.state=disposed?'disposed':muted?'muted':!unlocked?'waiting-for-gesture':d.ready?'ready':failed.size?'sample-decode-failed':'loading';}
    options.onState?.(d);
  }
  const summitActive=()=>SUMMIT_BEATS.has(latest.summitBeat);
  const audible=()=>!!ctx&&unlocked&&!disposed&&!muted&&visible&&(latest.active&&!latest.run?.paused||summitActive());
  // The registered summit stays walkable during the reveal. Its boot and rope
  // contacts are real inputs even while the wind mix changes with the camera.
  const gameplay=()=>audible()&&latest.active&&!latest.run?.paused&&(options.walkableSummit===true||!summitActive());
  function stopVoices(){
    const now=time();for(const voice of voices){try{voice.source.stop(now+.012);}catch{}
      try{const envelope=voice.volume*Math.min(1,Math.max(0,(now-voice.start)/.002))*Math.min(1,Math.max(0,(voice.end-now)/.035));
        voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setValueAtTime(envelope,now);voice.gain.gain.linearRampToValueAtTime(0,now+.008);}catch{}}
    voices.clear();
    if(windDuck){windDuck.gain.cancelScheduledValues(now);windDuck.gain.setValueAtTime(1,now+.008);duckEnvelope=null;}
  }
  function reap(){for(const voice of voices)if(voice.end<=time()){voices.delete(voice);}}
  function play(name,{volume=.2,rate=1,pan=0,delay=0,cutoff=7000,highpass=50}={}){
    if(!audible())return false;
    const buffer=bank.get(name);if(!buffer){stats.dropped++;return false;}
    reap();
    if(voices.size>=8){stats.dropped++;return false;}
    const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter(),high=ctx.createBiquadFilter();
    source.buffer=buffer;source.playbackRate.value=rate;filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=.4;
    const start=time()+delay,end=start+buffer.duration/rate;
    high.type='highpass';high.frequency.value=highpass;high.Q.value=.5;
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(volume,start+.002);
    gain.gain.setValueAtTime(volume,Math.max(start+.008,end-.035));gain.gain.linearRampToValueAtTime(0,end);
    source.connect(high);high.connect(filter);filter.connect(gain);
    const panner=ctx.createStereoPanner?.();if(panner){panner.pan.value=pan;gain.connect(panner);panner.connect(foley);}else gain.connect(foley);
    const voice={source,gain,start,end,volume};voices.add(voice);source.onended=()=>{voices.delete(voice);source.disconnect();high.disconnect();filter.disconnect();gain.disconnect();panner?.disconnect();};
    source.start(start);stats.voicesStarted++;stats.maxConcurrent=Math.max(stats.maxConcurrent,voices.size);return true;
  }
  function duck(value=.4,hold=.25,release=.3){
    if(!windDuck)return;const now=time(),e=duckEnvelope;
    const current=!e||now>=e.end?1:now<e.hold?e.value:e.value+(1-e.value)*(now-e.hold)/(e.end-e.hold);
    const target=Math.min(value,current),until=Math.max(now+hold,e?.hold??0),end=until+release;
    windDuck.gain.cancelScheduledValues(now);windDuck.gain.setValueAtTime(current,now);
    windDuck.gain.linearRampToValueAtTime(target,now+.012);windDuck.gain.setValueAtTime(target,until);windDuck.gain.linearRampToValueAtTime(1,end);
    duckEnvelope={value:target,hold:until,end};stats.ducks++;
  }
  function cue(id,action){
    if(!audible())return;
    const before=stats.voicesStarted;action();
    if(stats.voicesStarted>before){counts[id]=(counts[id]??0)+1;stats.lastCue=id;recent.push({cue:id,at:+time().toFixed(3)});if(recent.length>16)recent.shift();}
  }
  function snow(kind='snowStep',quiet=1){
    const n=foot++,pan=n%2?.08:-.08;
    cue(kind,()=>{if(play(['snow-a','snow-b','snow-c'][n%3],{volume:.31*quiet,rate:.985+(n%3)*.012,pan,cutoff:6200,highpass:80}))duck(.78,.08,.2);});
  }
  function bridgePlant(event){
    const key=`${event.activeTime??event.time}|${event.landingNumber??event.step}|${event.footSide??''}`;
    if(bridgeKeys.has(key))return;bridgeKeys.add(key);if(bridgeKeys.size>64)bridgeKeys.delete(bridgeKeys.values().next().value);
    const side=event.footSide==='right'?1:-1;
    cue('bridgePlant',()=>{if(play(side>0?'rung-b':'rung-a',{volume:.29,rate:1,cutoff:6500,highpass:130,pan:side*.1}))duck(.65,.17,.28);});
  }
  function eventSound(e){
    switch(e.type){
      case 'fieldLadder':cue('fieldLadder',()=>play('rung-a',{volume:.14,rate:1.08,cutoff:4800,highpass:160}));break;
      case 'bridgeFootPlant':bridgePlant(e);break;
      // A recorded crusted-snow contact is a provisional material proxy for
      // tool placement, not a claimed recording of an ice axe on glacier ice.
      case 'footholdContact':cue('iceGrip',()=>{if(play('ice-pick',{volume:.23,rate:1.02,cutoff:7200,highpass:600,pan:-.1}))duck(.6,.16,.28);});break;
      case 'footholdSaved':cue('icePlant',()=>{if(play('snow-c',{volume:.27,rate:.95,cutoff:4400,highpass:75,pan:.08}))duck(.68,.18,.3);});break;
      case 'wallAimMiss':case 'earlyRelease':case 'withdraw':cue('retract',()=>{if(play('rope',{volume:.24,rate:1,cutoff:6800,highpass:180,pan:-.04}))duck(.6,.32,.32);});break;
      case 'bridgeGrip':cue('handlineLoad',()=>{if(play('rope-tight',{volume:.14,rate:1,cutoff:4200,highpass:100}))duck(.72,.18,.25);});break;
      case 'bridgeRelease':cue('handlineRelease',()=>play('rope',{volume:.09,rate:1,cutoff:3200,highpass:130}));break;
      case 'bridgeWindRising':cue('fabricWind',()=>play('cloth',{volume:.13,rate:1.05,cutoff:5000,highpass:150}));break;
      case 'protection':cue('safetyRope',()=>{if(play('rope-tight',{volume:.28,rate:1,cutoff:6000,highpass:100}))duck(.55,.4,.4);});break;
      case 'restStarted':case 'restEnded':case 'campBenefit':cue(e.type,()=>play('cloth',{volume:.075,rate:.9,cutoff:1600}));break;
      // summit/returnStarted are intentionally driven by the visual four beats.
    }
  }
  function beatSound(beat){
    if(!SUMMIT_BEATS.has(beat)||summitSeen.has(beat))return;
    summitSeen.add(beat);beats.push(beat);
    if(!audible())return;
    if(beat==='arrival'){stopVoices();snow('summitArrival',.85);duck(.58,.28,.65);}
    if(beat==='reveal')cue('summitReveal',()=>play('cloth',{volume:.075,cutoff:4300,highpass:180}));
    // Settled is a quiet environmental beat, deliberately without a UI chime.
    if(beat==='return')cue('summitReturn',()=>{play('rope',{volume:.18,rate:1,cutoff:5400,highpass:200});duck(.72,.22,.4);});
  }
  function syncWind(){
    if(!ctx)return;
    const env=latest.environment??{},run=latest.run;
    const sheltered=run?.pending?.kind==='rest'?.32:run?.pending?.kind==='camp'||run?.stage==='camp'?.16:1;
    const speed=clamp(Math.abs(Number(env.wind)||0)/45,0,1),exposure=clamp(Number(env.ridgeExposure??0),0,1);
    const exposed=clamp(Number(env.exposure??.6),.05,1);
    const beat=latest.summitBeat,openAir=beat==='reveal'||beat==='settled';
    const beatGain=beat==='arrival'?.23:beat==='reveal'?.6:beat==='settled'?.8:beat==='return'?.85:1;
    const target=audible()?(0.045+speed*.095+exposure*.025)*(.55+exposed*.45)*sheltered*beatGain:0;
    windTarget=+target.toFixed(4);
    // Quantization avoids cancelling an AudioParam ramp on every animation frame.
    const quantized=Math.round(target*200)/200;
    if(windGain.gain._expeditionTarget!==quantized)stats.windUpdates++;
    param(windGain.gain,quantized,time(),target===0?.045:beat==='arrival'?.18:openAir?.8:.45);
    param(windLow.frequency,Math.round((openAir?7000:2800+speed*1200+exposure*400)/50)*50,time(),.65);
    param(windHigh.frequency,openAir?230:85,time(),openAir?.7:.3);
    param(master.gain,audible()?.72:0,time(),audible()?.035:.008);
    if(audible()){
      if(suspendTimer){clearTimeout(suspendTimer);suspendTimer=null;}
      if(!offline()&&ctx.state==='suspended')ctx.resume().then(report).catch(()=>{});
    }else if(!offline()&&options.autoSuspend!==false&&!suspendTimer){
      suspendTimer=setTimeout(()=>{suspendTimer=null;if(!audible())ctx?.suspend?.().then(report).catch(()=>{});},150);
    }
  }
  function update(state={}){
    const previouslyPlaying=gameplay();
    latest={...latest,...state};visible=doc?.visibilityState!=='hidden';
    const run=latest.run,newRun=run!==runRef;
    if(newRun){runRef=run;cursor=run?.events?.length??0;previous=null;distance=0;bridgeKeys.clear();summitSeen.clear();beats.length=0;lastBeat=null;stopVoices();}
    const canPlay=gameplay();
    if(!audible()&&wasAudible)stopVoices();wasAudible=audible();
    const events=run?.events??[];
    if(events.length<cursor)cursor=events.length;
    // A UI may stop calling us while its modal is open. Resume still drops the
    // interval, even if no inactive animation frames were delivered.
    if(canPlay&&!previouslyPlaying){cursor=events.length;distance=0;previous=null;}
    // Even while locked/paused/muted, advance the cursor. No delayed queue.
    for(;cursor<events.length;cursor++){
      if(canPlay)eventSound(events[cursor]);
      else if(events[cursor].type==='bridgeFootPlant'){
        const e=events[cursor];bridgeKeys.add(`${e.activeTime??e.time}|${e.landingNumber??e.step}|${e.footSide??''}`);
      }
    }
    if(canPlay&&previous&&run&&WALK_STAGES.has(run.stage)&&run.stage===previous.stage&&!run.pending&&run.phase==='playing'){
      const dp=run.p-previous.p,dt=run.time-previous.time;
      if(dp>0&&dp<1.2&&dt>0&&dt<=.35){distance+=dp;if(distance>=.46){distance%=.46;snow();}}
      else if(dp<0||dp>=1.2||dt>.35)distance=0;
    }else distance=0;
    previous=run?{stage:run.stage,p:run.p,time:run.time}:null;
    if(latest.summitBeat!==lastBeat){lastBeat=latest.summitBeat;beatSound(lastBeat);}
    syncWind();reap();report();
  }
  async function unlock(){
    if(disposed)return false;
    if(!ctx){
      try{
        const Factory=globalThis.AudioContext||globalThis.webkitAudioContext;
        ctx=options.audioContextFactory?options.audioContextFactory():new Factory({latencyHint:'interactive'});
        master=ctx.createGain();master.gain.value=0;
        limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-6;limiter.knee.value=3;limiter.ratio.value=20;limiter.attack.value=.003;limiter.release.value=.18;
        foley=ctx.createGain();foley.gain.value=options.monitor==='wind'?0:1;windGain=ctx.createGain();windGain.gain.value=0;
        windDuck=ctx.createGain();windDuck.gain.value=1;
        const windMonitor=ctx.createGain();windMonitor.gain.value=options.monitor==='actions'?0:1;
        windLow=ctx.createBiquadFilter();windLow.type='lowpass';windLow.frequency.value=1300;windLow.Q.value=.45;
        windHigh=ctx.createBiquadFilter();windHigh.type='highpass';windHigh.frequency.value=90;windHigh.Q.value=.55;
        windNotch=ctx.createBiquadFilter();windNotch.type='peaking';windNotch.frequency.value=1800;windNotch.Q.value=.65;windNotch.gain.value=-9;
        windHigh.connect(windLow);windLow.connect(windNotch);windNotch.connect(windGain);windGain.connect(windDuck);windDuck.connect(windMonitor);windMonitor.connect(master);foley.connect(master);master.connect(limiter);limiter.connect(ctx.destination);

      }catch{report();return false;}
    }
    unlocked=true;
    // resume is called before any asynchronous fetch, inside the user gesture.
    if(!offline())try{await ctx.resume();}catch{}
    loading??=loadSamples(ctx,fetcher,bank,failed);
    syncWind();report();await loading;
    if(!windSource&&!disposed){windSource=ctx.createBufferSource();windSource.buffer=bank.get('wind-field')??makeWindBuffer(ctx);windSource.loop=true;
      if(bank.has('wind-field'))windSource.loopStart=.6;windSource.connect(windHigh);windSource.start(time(),bank.has('wind-field')?.6:0);stats.windStarts++;}
    report();return true;
  }
  function setMuted(value){cursor=latest.run?.events?.length??0;previous=null;distance=0;muted=!!value;try{storage?.setItem(AUDIO_STORAGE_KEY,muted?'1':'0');}catch{}
    if(muted){stopVoices();distance=0;}update({});return muted;}
  function pause(){update({active:false,summitBeat:null});stopVoices();distance=0;}
  function visibility(){cursor=latest.run?.events?.length??0;previous=null;distance=0;visible=doc?.visibilityState!=='hidden';if(!visible)stopVoices();update({});}
  function dispose(){disposed=true;if(suspendTimer)clearTimeout(suspendTimer);doc?.removeEventListener?.('visibilitychange',visibility);pause();try{windSource?.stop();}catch{}windSource=null;if(!offline())ctx?.close?.().catch(()=>{});report();}
  doc?.addEventListener?.('visibilitychange',visibility);report();
  return {unlock,update,setMuted,toggleMuted:()=>setMuted(!muted),pause,dispose,diagnostics};
}

/** Public QA: a 20 s offline mix made by this exact graph and event consumer. */
export async function renderExpeditionAudioPreview(options={}){
  const sampleRate=options.sampleRate??32000,duration=20;
  const Offline=options.OfflineAudioContextClass??globalThis.OfflineAudioContext??globalThis.webkitOfflineAudioContext;
  if(!Offline)throw new Error('This browser has no OfflineAudioContext');
  const context=new Offline(2,duration*sampleRate,sampleRate);let clock=0;
  const engine=createExpeditionAudio({storage:null,documentTarget:null,fetcher:options.fetcher,monitor:options.monitor,audioContextFactory:()=>context,clock:()=>clock});
  const run={stage:'snow',p:0,time:0,phase:'playing',events:[],local:{},pending:null};
  engine.update({run,environment:{wind:14,exposure:1},active:true});await engine.unlock();
  if(!engine.diagnostics().ready)throw new Error(`Audio decode failed: ${engine.diagnostics().failed.join(', ')}`);
  for(let i=1;i<400;i++){
    clock=i*.05;const t=clock;let beat=null,active=true;
    run.time=t;
    if(t<4.5){run.stage='snow';if(t>1)run.p+=.7*.05;}
    else if(t<5){active=false;}
    else if(t<7){run.stage='snow';run.p+=.7*.65*.05;}
    else if(t<9.3){run.stage='bridge';run.p+=.9*.05;}
    else if(t<12){run.stage='wall';}
    else {run.stage='ridge';run.time=12;active=false;beat=t<13.3?'arrival':t<15.3?'reveal':t<17.3?'settled':'return';}
    if([146,165,182].includes(i))run.events.push({type:'bridgeFootPlant',time:t,activeTime:t,landingNumber:i,footSide:i===165?'right':'left'});
    if(i===189)run.events.push({type:'footholdContact',time:t});
    if(i===197)run.events.push({type:'footholdSaved',time:t});
    if(i===207)run.events.push({type:'wallAimMiss',time:t});
    if(i===219)run.events.push({type:'protection',time:t});
    engine.update({run,environment:{wind:t<12?14:27,exposure:1,ridgeExposure:t<12?0:.8},active,summitBeat:beat});
  }
  clock=19.8;engine.pause();const buffer=await context.startRendering();return {buffer,diagnostics:engine.diagnostics()};
}

/** Public material comparison, rendered by the production graph/event path.
 * First seven seconds are action-only; the next seven repeat in strong wind.
 * The quiet and windy sections have identical foley, not hand-mixed substitutes.
 */
export async function renderExpeditionAudioAB(options={}){
  const sampleRate=options.sampleRate??32000,Offline=options.OfflineAudioContextClass??globalThis.OfflineAudioContext??globalThis.webkitOfflineAudioContext;
  if(!Offline)throw new Error('This browser has no OfflineAudioContext');
  async function render(monitor){
    const context=new Offline(2,7*sampleRate,sampleRate);let clock=0;
    const engine=createExpeditionAudio({storage:null,documentTarget:null,fetcher:options.fetcher,monitor,audioContextFactory:()=>context,clock:()=>clock});
    const run={stage:'snow',p:0,time:0,phase:'playing',events:[],local:{},pending:null};
    engine.update({run,environment:{wind:32,exposure:1,ridgeExposure:.8},active:true});await engine.unlock();
    if(!engine.diagnostics().ready)throw new Error('Sample decode failed');
    for(let i=1;i<140;i++){
      clock=i*.05;run.time=clock;
      if(i===13){run.p=.47;}
      if(i===33){run.stage='bridge';run.events.push({type:'bridgeFootPlant',time:clock,activeTime:clock,landingNumber:1,footSide:'right'});}
      const types={53:'footholdContact',73:'footholdSaved',93:'wallAimMiss',113:'protection'};
      if(types[i]){run.stage='wall';run.events.push({type:types[i],time:clock});}
      engine.update({run,environment:{wind:32,exposure:1,ridgeExposure:.8},active:true});
    }
    return {buffer:await context.startRendering(),diagnostics:engine.diagnostics()};
  }
  const solo=await render('actions'),mixed=await render('mix'),wind=await render('wind');
  const out=new Offline(2,14*sampleRate,sampleRate).createBuffer(2,14*sampleRate,sampleRate);
  for(let c=0;c<2;c++){out.getChannelData(c).set(solo.buffer.getChannelData(c));out.getChannelData(c).set(mixed.buffer.getChannelData(c),7*sampleRate);}
  const windows=[['雪步',.65],['金属梯档',1.65],['冰镐抓牢',2.65],['脚点承重',3.65],['收绳',4.65],['安全绳绷紧',5.65]];
  function measure(buffer,at,band=false){
    let squares=0,peak=0,count=0;const sr=buffer.sampleRate;
    // Two cascaded first-order filters, documented diagnostic 700–6000 Hz band.
    const hp=Math.exp(-2*Math.PI*700/sr),lp=Math.exp(-2*Math.PI*6000/sr);
    for(let c=0;c<buffer.numberOfChannels;c++){
      const d=buffer.getChannelData(c);let x0=0,h=0,l=0;
      for(let i=Math.max(0,Math.floor((at-.05)*sr));i<Math.min(d.length,Math.floor((at+.45)*sr));i++){
        const raw=d[i];h=hp*(h+raw-x0);x0=raw;l=(1-lp)*h+lp*l;const v=band?l:raw;
        if(i<at*sr)continue;squares+=v*v;peak=Math.max(peak,Math.abs(v));count++;
      }
    }return {rms:Math.sqrt(squares/count),peak};
  }
  const db=v=>+(20*Math.log10(Math.max(v,1e-9))).toFixed(1);
  const metrics=windows.map(([cue,at])=>{const a=measure(solo.buffer,at),w=measure(wind.buffer,at),b=measure(solo.buffer,at,true),wb=measure(wind.buffer,at,true);
    return {cue,at,windowSeconds:.45,actionRmsDbFS:db(a.rms),windRmsDbFS:db(w.rms),actionOverWindDb:db(a.rms/w.rms),actionPeakDbFS:db(a.peak),band700to6000ActionOverWindDb:db(b.rms/wb.rms)};});
  return {buffer:out,metrics,diagnostics:mixed.diagnostics};
}

export function audioBufferToWav(buffer){
  const channels=buffer.numberOfChannels,frames=buffer.length,out=new ArrayBuffer(44+frames*channels*2),v=new DataView(out);
  const word=(offset,text)=>{for(let i=0;i<text.length;i++)v.setUint8(offset+i,text.charCodeAt(i));};
  word(0,'RIFF');v.setUint32(4,out.byteLength-8,true);word(8,'WAVE');word(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);word(36,'data');v.setUint32(40,frames*channels*2,true);
  const data=Array.from({length:channels},(_,c)=>buffer.getChannelData(c));let offset=44;
  for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){const value=clamp(data[c][i],-1,1);v.setInt16(offset,Math.round(value*(value<0?32768:32767)),true);offset+=2;}
  return out;
}
