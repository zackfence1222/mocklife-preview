// Minimum horizontal share of the documentary frame that must remain visible on a phone.
// Read the photograph first. The Manta Point tail, a reef slope and a whole court
// need different compositions. Applied to flat photographs, never to a geographic camera.
const fullSubject=new Set(['nusa-penida-manta-point','belize-great-blue-hole','maaya-thila','palau-blue-corner','gordon-rocks','kuda-huraa-tennis','galapagos','sipadan-barracuda-point']);
const spans={tennis:.89,diving:.70,surfing:.70,mountaineering:.59,hiking:.58,skiing:.62};
export function photoStartWidth(id,activity,ratio,w,h){
  const fill=Math.max(w,h*ratio);
  if(w>=h*.91||ratio<.86)return fill;
  // Architectural portraits have an authored focal point; retain the original full-height view.
  if(activity==='citywalk'&&ratio<2.6)return fill;
  const margin=fullSubject.has(id)||ratio>3?1:spans[activity]??.62;
  const width=w/margin;
  // Snow ridges and broad two-exposure panoramas can be explored horizontally. Leave
  // enough scale in a portrait view to see the rocks. A single animal or court keeps its silhouette.
  const landscape=['mountaineering','hiking','skiing'].includes(activity);
  return Math.min(fill,landscape&&!fullSubject.has(id)?Math.max(width,h*ratio*.71):width);
}
// Sample only the tone of the photograph. The margins are a viewing mount;
// no synthetic scenery or second copy of the animal/court is produced.
export function photoTones(image){
  try{
    const cv=document.createElement('canvas');cv.width=48;cv.height=32;
    const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,48,32);
    const p=ctx.getImageData(0,0,48,32).data, plate=document.createElement('canvas');plate.width=48;plate.height=64;
    const mount=plate.getContext('2d'),rgba=mount.createImageData(48,64);
    function band(x,y0,y1){let n=0,channels=[0,0,0];for(let y=y0;y<y1;y++)for(let k=Math.max(0,x-10);k<=Math.min(47,x+10);k++){const j=(y*48+k)*4;for(let c=0;c<3;c++)channels[c]+=p[j+c];n++;}return channels.map(c=>c/n);}
    const upper=Array.from({length:48},(_,x)=>band(x,0,6)),lower=Array.from({length:48},(_,x)=>band(x,26,32));
    for(let y=0;y<64;y++){const q=y/63,v=Math.max(0,Math.min(1,(q-.27)/.43)),l=.39+.55*Math.sin(Math.PI*q);
      for(let x=0;x<48;x++){const i=4*(y*48+x);for(let c=0;c<3;c++)rgba.data[i+c]=(upper[x][c]*(1-v)+lower[x][c]*v)*l;rgba.data[i+3]=255;}}
    mount.putImageData(rgba,0,0);return 'url('+plate.toDataURL('image/png')+')';
  }catch{return 'linear-gradient(#1c3740,#0b1d26)';}
}
