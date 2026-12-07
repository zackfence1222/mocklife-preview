// App-owned navigation intent only. Camera motion and requestToken stay in the
// existing continuous-world controller. An accepted command is not an arrival.
const actions=new Set(['select','top','closer','mode','reset']);
export function createWorldCameraNavigation({context,onChange=()=>{}}={}){
 if(typeof context!=='function')throw new TypeError('World camera context is required');
 let intent=null,serial=0,runningSerial=null,lastError='';
 const snapshot=()=>{
  const state=context(),active=state.active===true,available=active&&!!state.controller;
  return {active,available,blocked:state.blocked===true,pending:intent?{...intent}:null,running:intent?.serial===runningSerial,error:lastError};
 };
 const changed=()=>onChange(snapshot());
 function cancel(){serial++;intent=null;runningSerial=null;lastError='';changed();}
 function suspend(){if(intent)intent={...intent,serial:++serial};runningSerial=null;changed();}
 function method(controller,name,...args){
  if(typeof controller[name]!=='function')throw new Error('这个地球视角暂时无法使用，请重试或浏览地点');
  return controller[name](...args);
 }
 async function flush(){
  if(!intent)return {accepted:false,reason:'empty'};
  const state=context();
  if(state.active!==true){cancel();return {accepted:false,reason:'inactive'};}
  if(state.blocked||!state.controller)return {accepted:true,queued:true};
  const command=intent,controller=state.controller;
  if(runningSerial===command.serial)return {accepted:true,pending:true};
  runningSerial=command.serial;changed();
  const current=()=>{
   const next=context();return intent===command&&next.active===true&&!next.blocked&&next.controller===controller;
  };
  try{
   // A view pressed after choosing a new place while loading is about that place,
   // even if this controller was constructed with the earlier initial ID.
   const view=typeof controller.getView==='function'?controller.getView():null;
   if(command.action!=='select'&&command.placeId&&view?.selectedId&&view.selectedId!==command.placeId){
    const accepted=await method(controller,'select',command.placeId);
    if(!current())return {accepted:false,reason:'superseded-or-suspended'};
    if(accepted===false)throw new Error('这个地点尚未展开，可先浏览其他地点');
   }
   if(!current())return {accepted:false,reason:'superseded-or-suspended'};
   let accepted;
   if(command.action==='select')accepted=method(controller,'select',command.placeId,command.detail?{detail:true}:undefined);
   else if(command.action==='top')accepted=method(controller,'setView','top');
   else if(command.action==='closer')accepted=method(controller,'zoomIn');
   else if(command.action==='mode')accepted=method(controller,'setMode',command.mode);
   else accepted=method(controller,'reset');
   const result=await accepted;
   if(!current())return {accepted:false,reason:'superseded-or-suspended'};
   if(result===false)throw new Error('镜头尚未展开，可重试或先浏览地点');
   intent=null;lastError='';return {accepted:true,settled:false};
  }catch(error){
   const applies=current();if(applies){intent=null;lastError=error?.message||'镜头暂未展开，可重试';}
   return {accepted:false,reason:applies?'camera-error':'superseded-or-suspended'};
  }finally{
   if(runningSerial===command.serial)runningSerial=null;
   changed();
  }
 }
 function request(command){
  if(!command||!actions.has(command.action)||typeof command.placeId!=='string'||!command.placeId)throw new TypeError('Invalid world camera command');
  if(command.action==='mode'&&!['orbit','overview'].includes(command.mode))throw new TypeError('Invalid world camera mode');
  if(context().active!==true)return Promise.resolve({accepted:false,reason:'inactive'});
  intent={action:command.action,placeId:command.placeId,...(command.action==='mode'?{mode:command.mode}:{}),...(command.detail?{detail:true}:{}),serial:++serial};
  lastError='';changed();return flush();
 }
 return {request,flush,cancel,suspend,snapshot};
}
