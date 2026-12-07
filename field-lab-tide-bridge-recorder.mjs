// Explicit local QA only. Records the real WebGL canvas continuously, no audio/HUD.
export function installBridgeRecorder(host){
 const params=new URLSearchParams(location.search),name=params.get('case');
 if(params.get('qa')!=='1'||params.get('record')!=='1'||!['A','B','C'].includes(name))return;
 let recorder,chunks=[],stopped=false;
 document.addEventListener('click',event=>{
  const action=event.target.closest('[data-ee]')?.dataset.ee;
  if(action==='resume'&&!recorder){
   const canvas=host.querySelector('canvas');if(!canvas||!canvas.captureStream||!window.MediaRecorder)return;
   recorder=new MediaRecorder(canvas.captureStream(20),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:2200000});
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   recorder.onstop=async()=>{const response=await fetch('/__qa-recording/'+name+'.webm',{method:'POST',body:new Blob(chunks,{type:'video/webm'})});host.dataset.qaRecording=response.ok?'saved-'+name:'failed-'+response.status;};
   recorder.start(1000);host.dataset.qaRecording='recording-'+name;
  }
  if(action==='pause'&&recorder?.state==='recording'&&!stopped){stopped=true;recorder.stop();}
 },{capture:true});
}
