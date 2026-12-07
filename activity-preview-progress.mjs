// Presentation facts only. No camera movement, tile-level heuristics or timers.
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const count=value=>finite(value)&&value>=0?value:null;
export function geographicFocusMatches(actual,desired){
 if(!actual||!desired||![actual.lat,actual.lon,desired.lat,desired.lon].every(finite))return false;
 const longitude=Math.abs(((actual.lon-desired.lon+540)%360)-180);
 return Math.abs(actual.lat-desired.lat)<=1e-5&&longitude<=1e-5;
}

// A paused retained tween is accepted even though pause invalidates requestId.
// An anchor that never produced a tween is a pending intent, not an arrival.
export function previewCameraAcceptance({accepted,expected,currentRequestId,tweenRequestId,selectedId,placeId,paused=false,pausedBeforeAcceptance=false,aborted=false,destroyed=false}){
 if(aborted||destroyed)return {accepted:false,reason:'cancelled'};
 if(selectedId!==placeId)return {accepted:false,reason:'place-mismatch'};
 if(accepted&&(tweenRequestId===expected||currentRequestId===expected))return {accepted:true,settled:false,suspended:paused,requestToken:expected};
 return {accepted:false,reason:paused||pausedBeforeAcceptance?'paused-before-acceptance':'unavailable'};
}

export function activityPresentationProgress(view,intent,{engineState='idle',baselineFailures={}}={}){
 if(engineState==='error')return {state:'failure',arrived:false,retry:true,message:'地理画面暂未展开，可重试走近。'};
 if(!intent)return {state:'idle',arrived:false,retry:false,message:''};
 if(intent.phase==='failed')return {state:'failure',arrived:false,retry:true,message:'这个视角尚未展开，可重试走近。'};
 if(!view)return {state:'moving',arrived:false,retry:false,message:'正在走近，等待地理画面…'};
 const transport=view?.presentationProgress;
 const pending=transport?.camera?.pending===true;
 if(!intent.accepted||view?.flight===true||pending)return {state:'moving',arrived:false,retry:false,message:intent.pending?'返回观察后将继续走近这里…':'正在走近这里…'};
 const samePlace=view?.selectedId===intent.placeId;
 const atFocus=geographicFocusMatches(view?.target,intent.focus);
 // A still, registered overview is a valid geographic reference while its close
 // image is unavailable. The same camera can refine once that image is drawn.
 const ranges=[intent.camera?.range,transport?.camera?.regionalPoseRange];
 const atRange=finite(view?.range)&&ranges.some(range=>finite(range)&&view.range>=range*.85&&view.range<=range*1.15);
 const arrived=samePlace&&(intent.arrived===true||atFocus&&atRange);
 if(!arrived)return {state:'partial',arrived:false,retry:true,message:'镜头尚未抵达这个地点，可重试走近。'};
 const source=view.sourceStats||{},networkActive=count(source.networkActive),networkQueued=count(source.networkQueued),geometry=count(source.geometryInFlight),tiles=count(transport?.tileQueue);
 const failed=Math.max(0,(source.failed||0)-(baselineFailures.terrain||0))+Math.max(0,(view.imageryErrors||0)-(baselineFailures.imagery||0));
 if(failed>0||engineState==='degraded')return {state:'partial',arrived:true,retry:false,message:'已抵达地理参照，部分地形或影像暂未载入。'};
 const known=[networkActive,networkQueued,geometry,tiles].every(value=>value!==null);
 if(!known)return {state:'partial',arrived:true,retry:false,message:'已抵达地理参照，载入进度暂不可用。'};
 if(networkActive+networkQueued+geometry+tiles>0||transport.tilesLoaded!==true||transport.camera?.posePresented!==true)return {state:'refining',arrived:true,retry:false,message:'已抵达，地形与影像仍在细化…'};
 // Public queue completion describes this geographic reference, never visual
 // fidelity, high resolution, surveyed coverage, or a complete real scene.
 return {state:'settled-geographic-reference',arrived:true,retry:false,message:''};
}
