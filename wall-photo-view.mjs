// Authored interaction anchors on the existing Lhotse POV photograph. These are
// visible ice/footprint locations, not measured holds or a reconstructed wall.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
const point=(u,v)=>Object.freeze({u,v});
export const WALL_PHOTO_SIZE=Object.freeze({width:1200,height:1600});
// Each choice climbs beside the same photographed blue fixed rope. Group ends
// coincide; only the number and reach of the intervening movements differ.
export const WALL_PHOTO_ANCHORS=Object.freeze([
 Object.freeze({entry:point(.68,.40),near:Object.freeze([point(.62,.32),point(.735,.29),point(.68,.27)]),far:Object.freeze([point(.73,.305),point(.68,.27)])}),
 Object.freeze({entry:point(.68,.27),near:Object.freeze([point(.735,.25),point(.67,.23),point(.72,.21)]),far:Object.freeze([point(.64,.24),point(.72,.21)])}),
 Object.freeze({entry:point(.72,.21),near:Object.freeze([point(.66,.195),point(.735,.18),point(.69,.165)]),far:Object.freeze([point(.745,.1875),point(.69,.165)])}),
]);
export function projectWallPoint(anchor,transform){return {x:transform.x+anchor.u*transform.width,y:transform.y+anchor.v*transform.height,u:anchor.u,v:anchor.v};}

export function wallPhotoView(run,{width=390,height=844,direction=0,bearingSeconds=.5}={}){
 const w=Math.max(1,width),h=Math.max(1,height),local=run.local||{},group=clamp(Math.floor(local.group||0),0,2),plan=WALL_PHOTO_ANCHORS[group],path=['near','far'].includes(local.path)?local.path:null;
 const step=path?clamp(Math.floor(local.step||0),0,plan[path].length-1):0,previous=path&&step>0?plan[path][step-1]:plan.entry,next=path?plan[path][step]:null;
 const amount=path==='far'?run.config.wallFarAmount:run.config.wallNearAmount,progress=path?clamp((local.amount||0)/Math.max(.001,amount||1),0,1):0;
 const travel=path?(step+progress)/plan[path].length:0,cover=Math.max(w/WALL_PHOTO_SIZE.width,h/WALL_PHOTO_SIZE.height);
 // An upward-looking crop makes the ice corridor and the team the subject.
 // Equipment is confined to the lower-left edge. Choice never pans sideways.
 const zoom=Math.max(1.85,.61/plan.entry.v)+travel*.035,sw=WALL_PHOTO_SIZE.width*cover*zoom,sh=WALL_PHOTO_SIZE.height*cover*zoom,focusV=mix(plan.near[0].v,plan.near.at(-1).v,travel),centerU=.69-group*.01-travel*.01;
 const transform={x:clamp(w*.5-centerU*sw,w-sw,0),y:clamp(h*.48-focusV*sh,h-sh,0),width:sw,height:sh,zoom};
 const target=next?projectWallPoint(next,transform):null,stable=projectWallPoint(previous,transform),ruleDirection=Math.sign(direction),photoDirection=next?Math.sign(next.u-previous.u):0;
 return {transform,group,path,step,progress,stable,target,ruleDirection,photoDirection,directionMatches:!path||ruleDirection===photoDirection,phase:local.phase||'select',bearing:clamp((local.bearing||0)/Math.max(.001,bearingSeconds),0,1),candidates:path?[]:['near','far'].map(path=>({path,points:plan[path].map(anchor=>projectWallPoint(anchor,transform))}))};
}

function contactPrint(ctx,p,{scale=1,opacity=1,load=1}={}){
 // A pressed-snow / crampon trace, not an invented visible boot or 3D climber.
 ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-.12);ctx.scale(scale,scale);ctx.globalAlpha=opacity;
 for(const side of [-1,1]){
  ctx.save();ctx.translate(side*11,side===-1?3:-2);ctx.rotate(side===-1?-.16:.11);
  // Translucent multiplication keeps the photograph's ice grain visible. There
  // is no solid sole fill, closed white outline or regular tread pattern.
  ctx.globalCompositeOperation='multiply';const hollow=ctx.createRadialGradient(0,-1,1,0,-1,23);hollow.addColorStop(0,`rgba(40,55,57,${.18+load*.05})`);hollow.addColorStop(.65,'rgba(48,63,66,.13)');hollow.addColorStop(1,'rgba(48,63,66,0)');ctx.fillStyle=hollow;
  ctx.beginPath();ctx.moveTo(-5,-21);ctx.lineTo(3,-20);ctx.lineTo(8,-14);ctx.lineTo(7,-5);ctx.lineTo(9,3);ctx.lineTo(6,16);ctx.lineTo(1,20);ctx.lineTo(-6,17);ctx.lineTo(-8,8);ctx.lineTo(-6,-1);ctx.lineTo(-9,-10);ctx.closePath();ctx.fill();
  const pits=[[-5,-17,1.7,1.1],[3,-19,1.3,1.5],[7,-10,1.2,.9],[-7,-6,1.5,1.1],[7,3,1.2,1.4],[-6,8,1.5,.8],[4,15,1.4,1],[-2,17,1.3,.9]];
  for(let i=0;i<pits.length;i++){const [x,y,rx,ry]=pits[i];ctx.fillStyle=`rgba(28,45,49,${.24+(i%3)*.05+load*.05})`;ctx.beginPath();ctx.ellipse(x,y,rx,ry,i*.31,0,Math.PI*2);ctx.fill();}
  ctx.globalCompositeOperation='source-over';ctx.lineWidth=1;ctx.strokeStyle='rgba(223,230,221,.28)';
  for(const line of [[-6,12,-4,17],[2,19,5,16],[8,1,7,7],[-8,-11,-7,-15]]){ctx.beginPath();ctx.moveTo(line[0],line[1]);ctx.lineTo(line[2],line[3]);ctx.stroke();}
  ctx.restore();
 }
 ctx.restore();
}
function nextPatch(ctx,p,{far=false,opacity=1}={}){
 ctx.save();ctx.globalAlpha=opacity;ctx.translate(p.x,p.y);ctx.rotate(-.12);const hollow=ctx.createRadialGradient(0,0,1,0,0,11);hollow.addColorStop(0,'rgba(33,57,62,.18)');hollow.addColorStop(1,'rgba(33,57,62,0)');ctx.fillStyle=hollow;ctx.beginPath();ctx.ellipse(0,0,11,7,.1,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=far?'rgba(33,67,74,.7)':'rgba(239,221,169,.9)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(-9,2);ctx.lineTo(-7,-3);ctx.lineTo(-2,-5);ctx.moveTo(3,-5);ctx.lineTo(8,-2);ctx.moveTo(9,1);ctx.lineTo(6,4);ctx.stroke();
 ctx.fillStyle='rgba(28,49,54,.4)';for(const [x,y] of [[-5,-1],[1,-2],[5,1]]){ctx.beginPath();ctx.ellipse(x,y,1.1,.8,.2,0,Math.PI*2);ctx.fill();}ctx.restore();
}
function connection(ctx,a,b,{progress=0,far=false,opacity=1,active=false}={}){
 ctx.save();ctx.globalAlpha=opacity;
 const distance=Math.hypot(b.x-a.x,b.y-a.y),trim=active?Math.min(.22,24/Math.max(1,distance)):0,start={x:mix(a.x,b.x,trim),y:mix(a.y,b.y,trim)},end={x:mix(a.x,b.x,1-trim),y:mix(a.y,b.y,1-trim)};
 ctx.setLineDash(active?[3,5]:far?[2,6]:[3,5]);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(end.x,end.y);
 if(active){ctx.lineWidth=3;ctx.strokeStyle='rgba(17,43,49,.42)';ctx.stroke();}
 ctx.lineWidth=active?1.1:1;ctx.strokeStyle=active?'rgba(243,220,170,.9)':far?'rgba(28,65,73,.62)':'rgba(238,224,186,.7)';ctx.stroke();
 if(progress>0){ctx.setLineDash([]);ctx.strokeStyle='rgba(243,232,195,.9)';ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(mix(start.x,end.x,progress),mix(start.y,end.y,progress));ctx.stroke();}ctx.restore();
}
function interactionFocus(ctx,p,bearing=0){
 // A single small interaction focus sits over the photographic ice patch. It
 // is deliberately a UI cue, separate from the translucent snow contact trace.
 const r=16;ctx.save();ctx.lineCap='round';ctx.setLineDash([]);ctx.beginPath();
 for(let i=0;i<4;i++){const center=(i+.5)*Math.PI/2,from=center-Math.PI*.17,to=center+Math.PI*.17;ctx.moveTo(p.x+Math.cos(from)*r,p.y+Math.sin(from)*r);ctx.arc(p.x,p.y,r,from,to);}
 ctx.lineWidth=3.5;ctx.strokeStyle='rgba(15,39,47,.68)';ctx.stroke();ctx.lineWidth=1.6;ctx.strokeStyle='rgba(246,220,171,.98)';ctx.stroke();
 if(bearing>0){ctx.beginPath();ctx.arc(p.x,p.y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*bearing);ctx.lineWidth=4;ctx.strokeStyle='rgba(15,39,47,.7)';ctx.stroke();ctx.lineWidth=2.1;ctx.strokeStyle='#dce7c1';ctx.stroke();}
 ctx.restore();
}
export function drawWallPhotoInteraction(ctx,view){
 const bearing=view.phase==='bearing'?view.bearing:0;
 contactPrint(ctx,view.stable,{opacity:1-bearing*.58});
 if(!view.path){for(const candidate of [...view.candidates].reverse()){let previous=view.stable;for(const p of candidate.points){connection(ctx,previous,p,{far:candidate.path==='far',opacity:.8});nextPatch(ctx,p,{far:candidate.path==='far'});previous=p;}}return;}
 if(!view.directionMatches||!view.target)return;
 connection(ctx,view.stable,view.target,{progress:view.progress,active:true});
 if(bearing>0)contactPrint(ctx,view.target,{scale:.45+bearing*.45,opacity:.55+bearing*.45,load:bearing});else nextPatch(ctx,view.target);
 interactionFocus(ctx,view.target,bearing);
}
