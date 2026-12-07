// Fixed browse anchors are authored positions inside named geographic regions.
// They are neither centroids of nearby screen dots nor route counts.
export const GLOBE_REGIONS=Object.freeze([
 {id:'asia',name:'亚洲',lat:35,lon:100},
 {id:'europe',name:'欧洲',lat:50,lon:12},
 {id:'africa',name:'非洲',lat:3,lon:20},
 {id:'north-america',name:'北美洲',lat:42,lon:-105},
 {id:'south-america',name:'南美洲',lat:-18,lon:-60},
 {id:'oceania',name:'大洋洲',lat:-20,lon:145},
 {id:'polar',name:'极地',lat:76,lon:-35},
].map(Object.freeze));
export const isGlobePointDiscovered=(point,hasPassport=false)=>point.visible!==false&&(hasPassport||!point.country||point.country==='CN');
export function globeRegionsFor(points,{hasPassport=false,ids=null}={}){
 const filter=ids?new Set(ids):null,eligible=points.filter(p=>isGlobePointDiscovered(p,hasPassport)&&(!filter||filter.has(p.id)));
 return GLOBE_REGIONS.map(region=>({...region,type:'region',label:region.name,ids:eligible.filter(p=>(p.continent||p.regionCode)===region.id).map(p=>p.id).sort()})).filter(region=>region.ids.length);
}
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const bounds=r=>({left:r.left??0,top:r.top??0,right:r.right??((r.left??0)+r.width),bottom:r.bottom??((r.top??0)+r.height)});
const overlaps=(a,b,pad=0)=>a.left<b.right+pad&&a.right>b.left-pad&&a.top<b.bottom+pad&&a.bottom>b.top-pad;
export function globeLabelClear(label,host,obstacles=[],padding=10){
 const box=bounds(label),frame=bounds(host);
 if(box.left<frame.left+padding||box.right>frame.right-padding||box.top<frame.top+padding||box.bottom>frame.bottom-padding)return false;
 return !obstacles.some(value=>{if(!value)return false;const r=bounds(value);return r.right>r.left&&r.bottom>r.top&&overlaps(box,r);});
}
// Stable editorial priority: selected, playable, photographed, then catalog ID.
export function compareGlobePoints(a,b){return Number(!!b.selected)-Number(!!a.selected)||Number(!!b.playable)-Number(!!a.playable)||Number(!!b.photo)-Number(!!a.photo)||a.id.localeCompare(b.id);}
// Coordinates retain their true projection. Crowded points are omitted rather
// than displaced or merged. The complete discovered catalog remains in browse.
export function layoutGlobeMarkers(projected,{width,height,obstacles=[],maxMarkers=6,labelBudget=3,maxRegions=4,previousIds=[]}={}){
 const host={left:0,top:0,width,height},candidates=projected.filter(p=>p&&p.visible!==false&&finite(p.x)&&finite(p.y)&&typeof p.id==='string').map(p=>({...p,label:p.label||p.name||p.id,ids:p.ids||[p.id],cluster:false}));
 const prior=new Set(previousIds);
 const ordered=[...candidates].sort((a,b)=>a.type==='region'&&b.type==='region'?Number(prior.has(b.id))-Number(prior.has(a.id))||Math.hypot(a.x-width/2,a.y-height/2)-Math.hypot(b.x-width/2,b.y-height/2)||a.id.localeCompare(b.id):Number(!!b.selected)-Number(!!a.selected)||Number(!!b.playable)-Number(!!a.playable)||Number(prior.has(b.id))-Number(prior.has(a.id))||compareGlobePoints(a,b));
 const markers=[],suppressed=[],markerBoxes=[],labels=[];let regions=0,places=0,used=0;
 const markerBox=point=>({left:point.x-22,right:point.x+22,top:point.y-22,bottom:point.y+22});
 function findLabel(point,avoid){
  if(used>=labelBudget)return null;
  const textWidth=value=>[...value].reduce((n,c)=>n+(c.charCodeAt(0)>255?12:6.5),0);
  const labelWidth=Math.min(150,Math.max(54,Math.max(textWidth(point.label),textWidth(point.labelSecondary||''))+16)),h=point.labelSecondary?42:28;
  for(const [side,box] of [
   ['right',{left:point.x+12,top:point.y-h/2,width:labelWidth,height:h}],
   ['left',{left:point.x-12-labelWidth,top:point.y-h/2,width:labelWidth,height:h}],
   ['above',{left:point.x-labelWidth/2,top:point.y-28-h,width:labelWidth,height:h}],
   ['below',{left:point.x-labelWidth/2,top:point.y+28,width:labelWidth,height:h}],
  ]){const rect=bounds(box);if(globeLabelClear(rect,host,obstacles,10)&&!labels.some(other=>overlaps(rect,other,6))&&!avoid.some(other=>overlaps(rect,other,4)))return {side,rect};}
  return null;
 }
 function assignLabel(marker,label){marker.showLabel=true;marker.labelSide=label.side;labels.push(label.rect);used++;}
 for(const point of ordered){const box=markerBox(point);
  if((point.type==='region'?regions>=maxRegions:places>=maxMarkers)||!globeLabelClear(box,host,obstacles,10)||markerBoxes.some(other=>overlaps(box,other,5))||labels.some(other=>overlaps(box,other,4))){suppressed.push(point);continue;}
  const marker={...point,showLabel:false,labelSide:'right'};
  // Commit each region's hit target and name together. Rejected markers never
  // leave invisible rectangles blocking all remaining geographic entrances.
  if(point.type==='region'){const label=findLabel(point,markerBoxes);if(!label){suppressed.push(point);continue;}assignLabel(marker,label);regions++;}else places++;
  markers.push(marker);markerBoxes.push(box);
 }
 // True-place hit targets get priority over optional neighbouring labels.
 for(const marker of markers.filter(p=>p.type!=='region')){const own=markerBox(marker),avoid=markerBoxes.filter(box=>!overlaps(box,own)),label=findLabel(marker,avoid);if(label)assignLabel(marker,label);}
 return {markers,suppressed,groups:candidates,counts:{projected:candidates.length,markers:markers.length,regions,places,clusters:0,textLabels:used,suppressed:suppressed.length,selectedVisible:markers.some(marker=>marker.selected)}};
}
