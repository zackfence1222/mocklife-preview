// On-demand WebGL terrain preview. Geometry comes only from the repository DEM.
// Coordinates are metres: X east, Z south, altitude above sea level. No height exaggeration.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t;
const normalize=v=>{const d=Math.hypot(...v)||1;return v.map(n=>n/d);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function multiply(a,b){const out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out;}
function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]);}
function lookAt(eye,target){const z=normalize(eye.map((n,i)=>n-target[i])),x=normalize(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
const VERTEX=`attribute vec3 aPosition;attribute vec3 aNormal;attribute float aAltitude;uniform mat4 uViewProjection;varying vec3 vNormal;varying vec3 vPosition;varying float vAltitude;void main(){vPosition=aPosition;vNormal=aNormal;vAltitude=aAltitude;gl_Position=uViewProjection*vec4(aPosition,1.0);}`;
// The full source DEM is preserved; only its display perimeter dissolves into
// the same atmospheric color as the sky. No artificial closed block is drawn.
const SURFACE_FRAGMENT=`precision mediump float;varying vec3 vNormal;varying vec3 vPosition;varying float vAltitude;uniform vec3 uEye;uniform vec3 uFogColor;uniform vec2 uUvScale;uniform float uSeason;`;
const SURFACE_LIGHT=`vec3 n=normalize(vNormal);float sun=max(0.0,dot(n,normalize(vec3(-.50,.78,.35))));vec3 rock=mix(vec3(.38,.44,.46),vec3(.58,.63,.65),clamp((vAltitude-5000.0)/3800.0,0.0,1.0));float snow=smoothstep(mix(6100.0,5250.0,uSeason),mix(7450.0,6600.0,uSeason),vAltitude)*smoothstep(.20,.72,n.y);vec3 color=mix(rock,vec3(.96,.98,.995),snow)*(.52+.48*sun);vec2 uv=vec2(vPosition.x*uUvScale.x+.5,vPosition.z*uUvScale.y+.5);`;
const SURFACE_FOG=`float edgeDistance=min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y));float edgeFog=1.0-smoothstep(0.0,.115,edgeDistance);float atmospheric=smoothstep(.66,1.65,distance(uEye,vPosition))*.44;float fog=max(atmospheric,edgeFog*edgeFog);color=mix(color,uFogColor,fog);gl_FragColor=vec4(color,1.0);`;
const FRAGMENT=SURFACE_FRAGMENT+`void main(){`+SURFACE_LIGHT+SURFACE_FOG+`}`;
const ALBEDO_FRAGMENT=SURFACE_FRAGMENT+`uniform sampler2D uAlbedo;uniform sampler2D uCoreMap;uniform vec4 uCoreRect;uniform float uHasCore;uniform float uHasAlbedo;uniform float uDemMin;void main(){`+SURFACE_LIGHT+`vec3 photographed=texture2D(uAlbedo,clamp(uv,0.0,1.0)).rgb;vec2 coreUv=(uv-uCoreRect.xy)/uCoreRect.zw;vec2 coreEdge=min(coreUv,1.0-coreUv);float coreFeather=smoothstep(0.0,.02,min(coreEdge.x,coreEdge.y));vec4 corePixel=texture2D(uCoreMap,clamp(coreUv,0.0,1.0));photographed=mix(photographed,corePixel.rgb,uHasCore*corePixel.a*coreFeather);photographed=mix(photographed,vec3(.80,.89,.96),uSeason*.13)*(.74+.26*sun);float surface=smoothstep(uDemMin-100.0,uDemMin,vAltitude);color=mix(color,photographed,uHasAlbedo*surface*.91);color=mix(color,vec3(.89,.95,.99),uSeason*snow*.20);`+SURFACE_FOG+`}`;
const LINE_VERTEX=`attribute vec3 aPosition;uniform mat4 uViewProjection;uniform float uPointSize;void main(){gl_Position=uViewProjection*vec4(aPosition,1.0);gl_PointSize=uPointSize;}`;
const LINE_FRAGMENT=`precision mediump float;uniform vec4 uColor;void main(){gl_FragColor=uColor;}`;

// Main peak labels are mandatory whenever their true projected point is in view.
// Candidate labels avoid HUDs first; a clamped minimum-overlap fallback never
// hides the only identity of the mountain on a small phone.
export function layoutTerrainSummitLabel(rect,anchorX,anchorY,width,height,reservations=[]){
 const left=Number(rect.left)||0,top=Number(rect.top)||0,margin=8;
 width=Math.min(width,Math.max(32,rect.width-margin*2));height=Math.min(height,rect.height-margin*2);
 const candidates=[[24,-45],[-28,-45],[0,-72],[20,58],[0,90],[-80,20],[80,20]];
 for(const y of [anchorY-100,anchorY+110,rect.height*.38,rect.height*.48,rect.height*.60])for(const x of [anchorX,rect.width*.5,width*.5+margin,rect.width-width*.5-margin])candidates.push([x-anchorX,y-anchorY]);
 let best=null,bestScore=Infinity;
 for(const [dx,dy] of candidates){const sx=clamp(anchorX+dx,margin+width/2,rect.width-margin-width/2),sy=clamp(anchorY+dy,margin+height,rect.height-margin),box={left:left+sx-width/2,right:left+sx+width/2,top:top+sy-height,bottom:top+sy};
  let overlap=0;for(const obstacle of reservations){if(!obstacle)continue;overlap+=Math.max(0,Math.min(box.right,obstacle.right+4)-Math.max(box.left,obstacle.left-4))*Math.max(0,Math.min(box.bottom,obstacle.bottom+4)-Math.max(box.top,obstacle.top-4));}
  const score=overlap*100+Math.hypot(sx-anchorX,sy-height*.5-anchorY);const result={sx,sy,box,dx:sx-anchorX,dy:sy-anchorY};if(!overlap)return result;if(score<bestScore){best=result;bestScore=score;}
 }
 return best;
}

export function buildTerrainMesh(data,maxGrid=193){
 // 255² vertices fit in WebGL 1 Uint16 indices; the archived 257² does not.
 maxGrid=clamp(Math.round(maxGrid)||193,2,255);
 const rows=Number(data.rows),cols=Number(data.cols),heights=data.heights;
 if(!Number.isInteger(rows)||!Number.isInteger(cols)||rows<2||cols<2||!heights||heights.length!==rows*cols)throw new Error('地形网格数据不完整');
 const sx=Number(data.stepX),sz=Number(data.stepZ),ox=Number(data.originX||0),oz=Number(data.originZ||0);
 if(!(sx>0&&sz>0))throw new Error('地形坐标尺度无效');
 const rs=Math.min(rows,maxGrid),cs=Math.min(cols,maxGrid),width=(cols-1)*sx,depth=(rows-1)*sz,scale=Math.max(width,depth),cx=ox+width/2,cz=oz+depth/2;
 let min=Infinity,max=-Infinity;for(const v of heights){if(!Number.isFinite(v))throw new Error('地形存在无效高程');min=Math.min(min,v);max=Math.max(max,v);}
 const base=min-80,positions=[],normals=[],altitudes=[];
 const sample=(x,z)=>{const col=clamp((x-ox)/sx,0,cols-1),row=clamp((z-oz)/sz,0,rows-1),c=Math.min(cols-2,Math.floor(col)),r=Math.min(rows-2,Math.floor(row)),u=col-c,v=row-r;return mix(mix(heights[r*cols+c],heights[r*cols+c+1],u),mix(heights[(r+1)*cols+c],heights[(r+1)*cols+c+1],u),v);};
 const toPosition=(x,z,altitude=sample(x,z),lift=0)=>[(x-cx)/scale,(altitude-base+lift)/scale,(z-cz)/scale];
 for(let r=0;r<rs;r++)for(let c=0;c<cs;c++){const x=ox+width*c/(cs-1),z=oz+depth*r/(rs-1),h=sample(x,z),x0=Math.max(ox,x-sx),x1=Math.min(ox+width,x+sx),z0=Math.max(oz,z-sz),z1=Math.min(oz+depth,z+sz),gx=(sample(x1,z)-sample(x0,z))/(x1-x0),gz=(sample(x,z1)-sample(x,z0))/(z1-z0);positions.push(...toPosition(x,z,h));normals.push(...normalize([-gx,1,-gz]));altitudes.push(h);}
 const indices=[];for(let r=0;r<rs-1;r++)for(let c=0;c<cs-1;c++){const a=r*cs+c,b=a+1,d=a+cs+1,e=a+cs;indices.push(a,e,b,b,e,d);}
 const surfaceIndexCount=indices.length;
 // Preserve only the real sampled surface. Closing a rectangular crop with
 // vertical faces was the source of the block/diorama appearance.
 const interleaved=new Float32Array(altitudes.length*7);for(let i=0;i<altitudes.length;i++){for(let j=0;j<3;j++){interleaved[i*7+j]=positions[i*3+j];interleaved[i*7+3+j]=normals[i*3+j];}interleaved[i*7+6]=altitudes[i];}
 const route=(data.route||[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z));const routePositions=[];const stride=Math.max(1,Math.ceil(route.length/400));for(let i=0;i<route.length;i+=stride)routePositions.push(...toPosition(route[i].x,route[i].z,undefined,18));if(route.length>1&&((route.length-1)%stride))routePositions.push(...toPosition(route.at(-1).x,route.at(-1).z,undefined,18));
 const landmarks=(data.landmarks||[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)).slice(0,12).map(p=>({...p,position:toPosition(p.x,p.z,undefined,32)}));
 const focus=data.summit&&Number.isFinite(data.summit.x)&&Number.isFinite(data.summit.z)?toPosition(data.summit.x,data.summit.z,undefined,0):[0,(max-min)*.48/scale,0];
 // Look slightly below the summit so the full ridge and approach remain in view.
 focus[1]-=.10;
 return {interleaved,indices:new Uint16Array(indices),route:new Float32Array(routePositions),landmarks,focus,rows:rs,cols:cs,vertices:altitudes.length,triangles:indices.length/3,scale,min,max,toPosition,sample,uvScale:[scale/width,scale/depth],surfaceIndexCount};
}

// Rect in overview UV coordinates, north at v=0. Keep the full core extent
// even when it extends beyond the overview crop, so pixels never relocate.
export function terrainCoreRect(overview,core){
 if(!overview||!core)return null;
 const values=[overview.west,overview.east,overview.north,overview.south,core.west,core.east,core.north,core.south];
 if(!values.every(Number.isFinite)||overview.east<=overview.west||overview.north<=overview.south||core.east<=core.west||core.north<=core.south)return null;
 return [(core.west-overview.west)/(overview.east-overview.west),(overview.north-core.north)/(overview.north-overview.south),(core.east-core.west)/(overview.east-overview.west),(core.north-core.south)/(overview.north-overview.south)];
}

async function loadData(options,signal){
 const manifest=options.data||await fetch(options.dataUrl||'./assets/everest-preview.json',{signal,cache:options.reload?'reload':'force-cache'}).then(r=>{if(!r.ok)throw new Error('地形资料暂时未能载入');return r.json();});
 if(Array.isArray(manifest.heights)||ArrayBuffer.isView(manifest.heights))return manifest;
 const source=manifest.heightDataUrl||manifest.heights?.url;
 if(!source)throw new Error('地形高度文件未配置');
 const url=new URL(source,new URL(options.dataUrl||'./assets/everest-preview.json',document.baseURI));
 const buffer=await fetch(url,{signal,cache:options.reload?'reload':'force-cache'}).then(r=>{if(!r.ok)throw new Error('地形高度文件载入失败');return r.arrayBuffer();});
 if(buffer.byteLength!==manifest.rows*manifest.cols*4)throw new Error('地形高度文件长度不匹配');
 return {...manifest,heights:new Float32Array(buffer),downloadBytes:buffer.byteLength};
}
function program(gl,vertex,fragment){const shaders=[];const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error(message||'地形着色器不可用');}shaders.push(shader);return shader;};const p=gl.createProgram();try{gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('地形渲染器初始化失败');return p;}catch(e){gl.deleteProgram(p);throw e;}finally{shaders.forEach(s=>gl.deleteShader(s));}}

export function mountTerrain(element,options={}){
 if(!element)throw new TypeError('需要地形预览容器');
 const started=performance.now(),abort=new AbortController(),events=[],pointers=new Map();
 const low=(navigator.hardwareConcurrency||4)<=4||(navigator.deviceMemory||8)<=4;
 const reducedMotion=typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const high=!low&&(navigator.hardwareConcurrency||0)>=12&&(navigator.deviceMemory||0)>=8;
 const maxGrid=options.maxGrid||(low?129:high?255:193),dprLimit=options.maxDpr||(low?1.25:1.5);
 let destroyed=false,paused=false,inView=true,contextLost=false,gpuReady=false,frame=null,lastFrame=0,mesh=null,data=null,gl=null,buffers=[],programs=[],terrainProgram=null,lineProgram=null,terrainLocations=null,lineLocations=null,mvp=null,canvasCleanup=[];
 let defaultFocus=null,focusTarget=null,selectedLandmarkId=null;
 let albedoImage=null,albedoTexture=null,albedoReady=false,albedoPromise=null;
 let coreImage=null,coreTexture=null,coreReady=false,corePromise=null,coreRect=null;
 let season=options.season==='winter'?'winter':'summer';
 let yaw=-.42,pitch=.20,distance=.72,targetYaw=yaw,targetPitch=pitch,targetDistance=distance,velocityX=0,velocityY=0,pinchDistance=0;
 const stats={state:'loading',quality:low?'balanced':high?'high':'detailed',drawCalls:0,frames:0,vertices:0,triangles:0,gpuBytes:0,bufferBytes:0,downloadBytes:0,loadMs:0,firstFrameMs:0,cpuRenderMs:0,maxCpuRenderMs:0,dpr:1,running:false,albedoState:'none',textureBytes:0,albedoDownloadBytes:0,coreState:'none',coreTextureBytes:0,coreDownloadBytes:0,coreRequests:0,placeholderTextureBytes:0,season,edgeTreatment:'atmospheric-open-surface'};
 const host=document.createElement('div');host.className='terrain-surface';host.style.cssText='position:absolute;inset:0;overflow:hidden;background:#c7d6de';
 const poster=document.createElement('img');poster.className='terrain-poster';poster.alt='源自仓库高程数据的珠峰地形预览';poster.src=options.posterUrl||'./assets/everest-panorama-v6.webp';poster.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none';host.append(poster);
 const labels=document.createElement('div');labels.className='terrain-labels';labels.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';host.append(labels);element.append(host);
 let canvas=null,labelNodes=[],summitPin=null,summitLeader=null;
 const state=(kind,message='')=>{if(destroyed)return;stats.state=kind;host.dataset.state=kind;if(canvas)canvas.dataset.state=kind;options.onState?.({state:kind,message,stats:{...stats}});};
 const listen=(node,type,handler,opts)=>{node.addEventListener(type,handler,opts);const off=()=>node.removeEventListener(type,handler,opts);events.push(off);return off;};
 const stop=()=>{if(frame!==null)cancelAnimationFrame(frame);frame=null;stats.running=false;};
 const active=()=>!destroyed&&!paused&&inView&&!document.hidden&&!contextLost&&gpuReady&&!!gl&&!!mesh;
 const invalidate=()=>{if(active()&&frame===null){stats.running=true;frame=requestAnimationFrame(render);}};
 const updateMemory=()=>{stats.placeholderTextureBytes=(albedoTexture&&!albedoReady?4:0)+(coreTexture&&!coreReady?4:0);stats.gpuBytes=stats.bufferBytes+stats.textureBytes+stats.coreTextureBytes+stats.placeholderTextureBytes;host.dataset.textureBytes=String(stats.textureBytes);host.dataset.coreTextureBytes=String(stats.coreTextureBytes);host.dataset.gpuBytes=String(stats.gpuBytes);};
 const coreState=value=>{stats.coreState=value;host.dataset.coreState=value;};
 const releaseGpu=()=>{gpuReady=false;if(gl){buffers.forEach(b=>gl.deleteBuffer(b));programs.forEach(p=>gl.deleteProgram(p));if(albedoTexture)gl.deleteTexture(albedoTexture);if(coreTexture)gl.deleteTexture(coreTexture);}albedoTexture=coreTexture=null;albedoReady=coreReady=false;stats.textureBytes=stats.coreTextureBytes=stats.bufferBytes=0;if(coreImage&&!destroyed)coreState('decoded');buffers=[];programs=[];terrainProgram=lineProgram=null;terrainLocations=lineLocations=null;updateMemory();};
 const fail=message=>{stop();releaseGpu();stats.gpuBytes=stats.bufferBytes=0;poster.style.display='block';if(canvas)canvas.style.visibility='hidden';labels.style.display='none';state(mesh?'fallback':'error',message);};
 function buildGpu(){
  releaseGpu();terrainProgram=program(gl,VERTEX,data?.albedoUrl?ALBEDO_FRAGMENT:FRAGMENT);programs.push(terrainProgram);lineProgram=program(gl,LINE_VERTEX,LINE_FRAGMENT);programs.push(lineProgram);terrainLocations={matrix:gl.getUniformLocation(terrainProgram,'uViewProjection'),eye:gl.getUniformLocation(terrainProgram,'uEye'),albedo:gl.getUniformLocation(terrainProgram,'uAlbedo'),hasAlbedo:gl.getUniformLocation(terrainProgram,'uHasAlbedo'),core:gl.getUniformLocation(terrainProgram,'uCoreMap'),coreRect:gl.getUniformLocation(terrainProgram,'uCoreRect'),hasCore:gl.getUniformLocation(terrainProgram,'uHasCore'),uvScale:gl.getUniformLocation(terrainProgram,'uUvScale'),demMin:gl.getUniformLocation(terrainProgram,'uDemMin'),season:gl.getUniformLocation(terrainProgram,'uSeason'),fog:gl.getUniformLocation(terrainProgram,'uFogColor'),attributes:[['aPosition',3,0],['aNormal',3,12],['aAltitude',1,24]].map(([name,size,offset])=>({loc:gl.getAttribLocation(terrainProgram,name),size,offset}))};lineLocations={matrix:gl.getUniformLocation(lineProgram,'uViewProjection'),pointSize:gl.getUniformLocation(lineProgram,'uPointSize'),color:gl.getUniformLocation(lineProgram,'uColor'),position:gl.getAttribLocation(lineProgram,'aPosition')};
  const buffer=(target,value)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,value,gl.STATIC_DRAW);buffers.push(b);return b;};
  buffer(gl.ARRAY_BUFFER,mesh.interleaved);buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);buffer(gl.ARRAY_BUFFER,mesh.route);
  stats.vertices=mesh.vertices;stats.triangles=mesh.triangles;stats.gpuBytes=mesh.interleaved.byteLength+mesh.indices.byteLength+mesh.route.byteLength;host.dataset.vertexCount=String(stats.vertices);host.dataset.triangleCount=String(stats.triangles);stats.bufferBytes=stats.gpuBytes;host.dataset.gpuBytes=String(stats.gpuBytes);host.dataset.bufferBytes=String(stats.bufferBytes);canvas.dataset.vertexCount=String(stats.vertices);
  labels.replaceChildren();labelNodes=mesh.landmarks.map(item=>{const node=document.createElement('span');const summit=item.name==='珠峰'||item.id==='164979149';node.className='terrain-landmark'+(summit?' terrain-landmark-summit':'');node.dataset.landmarkId=item.id||'';node.textContent=summit?'珠穆朗玛峰 · 8,848.86 m':item.name||item.id||'';node.style.cssText='position:absolute;left:0;top:0;white-space:nowrap;font:500 '+(summit?'11':'10')+'px -apple-system,BlinkMacSystemFont,sans-serif;color:'+(summit?'#f7df9f':'#dbe6e5')+';background:'+(summit?'rgba(19,42,51,.86)':'rgba(27,50,60,.64)')+';padding:'+(summit?'6px 9px':'4px 7px')+';border:'+(summit?'1px solid rgba(221,189,113,.65)':'1px solid rgba(200,220,222,.13)')+';border-radius:8px;box-shadow:0 3px 16px #10272b35;transform:translate(-1000px,-1000px)';labels.append(node);return node;});summitPin=document.createElement('span');summitPin.className='terrain-summit-pin';summitPin.style.cssText='position:absolute;left:0;top:0;width:8px;height:8px;border-radius:50%;background:#f5d583;border:2px solid #fff2bf;box-shadow:0 0 0 4px #dabb7040,0 0 15px #f5d58380;pointer-events:none;display:none;';summitLeader=document.createElement('span');summitLeader.className='terrain-summit-leader';summitLeader.style.cssText='position:absolute;left:0;top:0;width:1px;background:rgba(239,205,127,.9);transform-origin:bottom center;pointer-events:none;display:none;';labels.append(summitLeader);labels.append(summitPin);gpuReady=true;if(data?.albedoUrl){albedoTexture=placeholder([255,255,255,255]);coreTexture=placeholder([0,0,0,0]);updateMemory();if(albedoImage)try{uploadAlbedo();}catch{stats.albedoState='error';}if(coreImage)try{uploadCore();}catch{coreState('error');}}
 }
 function textureParameters(){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);}
 function placeholder(pixel){const texture=gl.createTexture();if(!texture)throw Error('Imagery placeholder allocation failed');gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixel));textureParameters();return texture;}
 function uploadImage(image){const next=gl.createTexture();if(!next)throw Error('Imagery texture allocation failed');try{gl.bindTexture(gl.TEXTURE_2D,next);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);textureParameters();if(gl.getError()!==gl.NO_ERROR)throw Error('Imagery texture upload failed');return next;}catch(error){gl.deleteTexture(next);throw error;}}
 function uploadAlbedo(){if(!gpuReady||!gl||!albedoImage)return;const next=uploadImage(albedoImage);if(albedoTexture)gl.deleteTexture(albedoTexture);albedoTexture=next;albedoReady=true;stats.albedoState='ready';stats.textureBytes=albedoImage.width*albedoImage.height*4;host.dataset.albedoState='ready';updateMemory();}
 function uploadCore(){if(!gpuReady||!gl||!coreImage)return;const next=uploadImage(coreImage);if(coreTexture)gl.deleteTexture(coreTexture);coreTexture=next;coreReady=true;stats.coreTextureBytes=coreImage.width*coreImage.height*4;coreState('ready');updateMemory();}
 async function decodeImage(blob){if(typeof createImageBitmap==='function')return createImageBitmap(blob,{imageOrientation:'none',premultiplyAlpha:'none'});const objectUrl=URL.createObjectURL(blob);try{return await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=objectUrl;});}finally{URL.revokeObjectURL(objectUrl);}}
 function imageryUrl(name){return new URL(name,new URL(options.dataUrl||'./assets/everest-preview.json',document.baseURI));}
 function loadAlbedo(){if(!data?.albedoUrl||albedoPromise||destroyed)return;stats.albedoState='loading';host.dataset.albedoState='loading';albedoPromise=(async()=>{try{const response=await fetch(imageryUrl(data.albedoUrl),{signal:abort.signal,cache:options.reload?'reload':'force-cache'});if(!response.ok)throw Error('Archived imagery unavailable');const blob=await response.blob();stats.albedoDownloadBytes=blob.size;const decoded=await decodeImage(blob);if(destroyed||abort.signal.aborted){decoded.close?.();return;}albedoImage=decoded;if(gpuReady&&!contextLost)uploadAlbedo();invalidate();}catch(error){if(!destroyed&&error.name!=='AbortError'){stats.albedoState='error';host.dataset.albedoState='error';}}})();}
 // The fine historical image is optional and never delays the overview. It
 // changes photographed color only, not DEM heights, coordinates or draw count.
 function loadCore(){if(!active()||corePromise||!coreRect||!data?.albedoCoreUrl||!(targetDistance<.62||selectedLandmarkId))return;coreState('loading');stats.coreRequests++;corePromise=(async()=>{try{const response=await fetch(imageryUrl(data.albedoCoreUrl),{signal:abort.signal,cache:options.reload?'reload':'force-cache'});if(!response.ok)throw Error('Core imagery unavailable');const blob=await response.blob();stats.coreDownloadBytes=blob.size;const decoded=await decodeImage(blob);if(destroyed||abort.signal.aborted){decoded.close?.();return;}coreImage=decoded;coreState('decoded');if(gpuReady&&!contextLost)uploadCore();invalidate();}catch(error){if(!destroyed&&error.name!=='AbortError'){coreImage?.close?.();coreImage=null;coreState('error');}}})();}
 function resize(){if(!canvas||!gl)return;const rect=element.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height),dpr=Math.min(window.devicePixelRatio||1,dprLimit);stats.dpr=dpr;const px=Math.max(1,Math.round(w*dpr)),py=Math.max(1,Math.round(h*dpr));if(canvas.width!==px||canvas.height!==py){canvas.width=px;canvas.height=py;}gl.viewport(0,0,canvas.width,canvas.height);}
 function draw(){
  if(!active())return;loadCore();resize();const begin=performance.now(),cos=Math.cos(pitch),eye=[mesh.focus[0]+Math.sin(yaw)*cos*distance,mesh.focus[1]+Math.sin(pitch)*distance,mesh.focus[2]+Math.cos(yaw)*cos*distance];
  mvp=multiply(perspective(.84,canvas.width/canvas.height,.02,8),lookAt(eye,mesh.focus));const fog=season==='winter'?[.74,.81,.86]:[.78,.84,.87];gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
  gl.useProgram(terrainProgram);gl.uniformMatrix4fv(terrainLocations.matrix,false,mvp);gl.uniform3fv(terrainLocations.eye,eye);gl.uniform3fv(terrainLocations.fog,fog);gl.uniform1f(terrainLocations.season,season==='winter'?1:0);gl.uniform2f(terrainLocations.uvScale,...mesh.uvScale);if(data?.albedoUrl){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,albedoTexture);gl.uniform1i(terrainLocations.albedo,0);gl.uniform1f(terrainLocations.hasAlbedo,albedoReady?1:0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,coreTexture);gl.uniform1i(terrainLocations.core,1);gl.uniform4fv(terrainLocations.coreRect,coreRect||[0,0,1,1]);gl.uniform1f(terrainLocations.hasCore,coreReady&&albedoReady?1:0);gl.uniform1f(terrainLocations.demMin,mesh.min);}gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);
  for(const {loc,size,offset} of terrainLocations.attributes){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,28,offset);}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[1]);gl.drawElements(gl.TRIANGLES,mesh.surfaceIndexCount,gl.UNSIGNED_SHORT,0);let calls=1;
  if(mesh.route.length){gl.useProgram(lineProgram);gl.uniformMatrix4fv(lineLocations.matrix,false,mvp);gl.uniform1f(lineLocations.pointSize,3*stats.dpr);gl.uniform4f(lineLocations.color,.94,.77,.42,1);gl.bindBuffer(gl.ARRAY_BUFFER,buffers[2]);const loc=lineLocations.position;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,12,0);gl.lineWidth(2*stats.dpr);gl.drawArrays(gl.LINE_STRIP,0,mesh.route.length/3);calls++;}
  stats.drawCalls=calls;if(stats.frames===0)stats.firstFrameMs=+(performance.now()-started).toFixed(1);stats.frames++;stats.cpuRenderMs=+(performance.now()-begin).toFixed(2);stats.maxCpuRenderMs=Math.max(stats.maxCpuRenderMs,stats.cpuRenderMs);canvas.dataset.renderCount=String(stats.frames);canvas.dataset.dpr=String(stats.dpr);canvas.dataset.drawCalls=String(calls);host.dataset.renderCount=String(stats.frames);
  const rect=element.getBoundingClientRect();const reservations=typeof options.labelObstacles==='function'?options.labelObstacles()||[]:[];let placed=[],summitZones=[];
  if(summitPin)summitPin.style.display='none';if(summitLeader)summitLeader.style.display='none';
  const ordered=mesh.landmarks.map((item,i)=>({item,i})).sort((a,b)=>(b.item.name==='珠峰'?10:b.item.id===selectedLandmarkId?9:0)-(a.item.name==='珠峰'?10:a.item.id===selectedLandmarkId?9:0));
  for(const {item,i} of ordered){const p=item.position,x=mvp[0]*p[0]+mvp[4]*p[1]+mvp[8]*p[2]+mvp[12],y=mvp[1]*p[0]+mvp[5]*p[1]+mvp[9]*p[2]+mvp[13],z=mvp[2]*p[0]+mvp[6]*p[1]+mvp[10]*p[2]+mvp[14],w=mvp[3]*p[0]+mvp[7]*p[1]+mvp[11]*p[2]+mvp[15],node=labelNodes[i],summit=item.name==='珠峰',chosen=item.id===selectedLandmarkId;
   const major=summit||chosen||(!selectedLandmarkId&&String(item.name).includes('南坳'));
   const anchorX=(x/w*.5+.5)*rect.width,anchorY=(-y/w*.5+.5)*rect.height;
   let placement=null;
   if(summit){
    const compact=rect.width<360||rect.height<620;node.textContent=compact?'珠峰 · 8,848.86 m':'珠穆朗玛峰 · 8,848.86 m';node.dataset.compact=String(compact);
    // offsetWidth reflects the actual text instead of reserving a fixed 192px.
    const labelWidth=node.offsetWidth||(compact?126:164),labelHeight=node.offsetHeight||28;
    placement=layoutTerrainSummitLabel(rect,anchorX,anchorY,labelWidth,labelHeight,reservations);
   }else{
    const sx=anchorX,sy=anchorY-14,half=(node.offsetWidth||130)/2,box={left:(rect.left||0)+sx-half,right:(rect.left||0)+sx+half,top:(rect.top||0)+sy-28,bottom:(rect.top||0)+sy};const overlap=r=>r&&box.left<r.right&&box.right>r.left&&box.top<r.bottom&&box.bottom>r.top;
    if(box.left>=(rect.left||0)+8&&box.right<=(rect.left||0)+rect.width-8&&box.top>=(rect.top||0)+8&&box.bottom<=(rect.top||0)+rect.height-8&&!reservations.some(overlap)&&!placed.some(overlap)&&!summitZones.some(overlap))placement={sx,sy,box,dx:0,dy:-14};
   }
   const onScreen=w>0&&Math.abs(x/w)<.98&&Math.abs(y/w)<.98&&z/w<1;
   const visible=major&&(summit||placed.length<3)&&onScreen&&!!placement;
   node.style.display=visible?'block':'none';node.dataset.visible=String(visible);
   if(visible){const {sx,sy,box}=placement;node.style.transform=`translate(${sx}px,${sy}px) translate(-50%,-100%)`;placed.push(box);}
   // The point is tied to the real summit, independently of label placement.
   if(summit&&onScreen&&summitPin){const ax=(rect.left||0)+anchorX,ay=(rect.top||0)+anchorY;summitZones.push({left:ax-14,right:ax+14,top:ay-14,bottom:ay+14});summitPin.style.display='block';summitPin.style.transform=`translate(${anchorX}px,${anchorY}px) translate(-50%,-50%)`;}
   if(summit&&visible&&summitLeader){const {box}=placement,leadX=clamp((rect.left||0)+anchorX,box.left,box.right)-(rect.left||0)-anchorX,leadY=clamp((rect.top||0)+anchorY,box.top,box.bottom)-(rect.top||0)-anchorY;const ax=(rect.left||0)+anchorX,ay=(rect.top||0)+anchorY;summitZones.push({left:Math.min(ax,ax+leadX)-4,right:Math.max(ax,ax+leadX)+4,top:Math.min(ay,ay+leadY)-4,bottom:Math.max(ay,ay+leadY)+4});summitLeader.style.display='block';summitLeader.style.height=`${Math.hypot(leadX,leadY)}px`;summitLeader.style.transform=`translate(${anchorX}px,${anchorY}px) translate(-50%,-100%) rotate(${Math.atan2(leadX,-leadY)}rad)`;}


  }

 }
 function render(now){frame=null;if(!active()){stats.running=false;return;}if(now-lastFrame<1000/30){frame=requestAnimationFrame(render);return;}lastFrame=now;
  const moving=pointers.size>0;if(reducedMotion){velocityX=velocityY=0;yaw=targetYaw;pitch=targetPitch;distance=targetDistance;}else if(!moving){targetYaw+=velocityX;targetPitch=clamp(targetPitch+velocityY,.18,1.4);velocityX*=.84;velocityY*=.84;if(Math.abs(velocityX)<.00015)velocityX=0;if(Math.abs(velocityY)<.00015)velocityY=0;}
  const dy=targetYaw-yaw,dp=targetPitch-pitch,dd=targetDistance-distance;yaw+=dy*.3;pitch+=dp*.3;distance+=dd*.3;
  if(Math.abs(dy)<.0002)yaw=targetYaw;if(Math.abs(dp)<.0002)pitch=targetPitch;if(Math.abs(dd)<.0002)distance=targetDistance;
  let focusDelta=0;if(focusTarget)for(let i=0;i<3;i++){const gap=focusTarget[i]-mesh.focus[i];focusDelta+=Math.abs(gap);mesh.focus[i]=reducedMotion?focusTarget[i]:Math.abs(gap)<.0001?focusTarget[i]:mix(mesh.focus[i],focusTarget[i],.3);}
  draw();const unsettled=focusDelta> .0003||Math.abs(targetYaw-yaw)+Math.abs(targetPitch-pitch)+Math.abs(targetDistance-distance)>.0005||Math.abs(velocityX)+Math.abs(velocityY)>.0001;
  if(unsettled)frame=requestAnimationFrame(render);else stats.running=false;
 }
 function initCanvas(){
  stop();canvasCleanup.forEach(fn=>fn());canvasCleanup=[];releaseGpu();gl?.getExtension('WEBGL_lose_context')?.loseContext();gl=null;if(canvas)canvas.remove();canvas=document.createElement('canvas');canvas.className='terrain-canvas';canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','珠峰真实地形预览。单指拖动旋转，双指缩放；也可以使用下方视角按钮。');canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;position:relative;outline-offset:-4px';host.insertBefore(canvas,labels);
  gl=canvas.getContext('webgl',{alpha:false,antialias:!low,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl){fail('当前设备仅显示静态地形预览，可尝试重新加载。');return false;}
  const bind=(type,handler,opts)=>{canvas.addEventListener(type,handler,opts);canvasCleanup.push(()=>canvas.removeEventListener(type,handler,opts));};
  bind('webglcontextlost',e=>{e.preventDefault();contextLost=true;fail('图形资源已暂停，静态预览仍可查看。');});
  bind('webglcontextrestored',()=>{if(destroyed)return;contextLost=false;try{buildGpu();poster.style.display='none';canvas.style.visibility='visible';labels.style.display='';state('ready','');invalidate();}catch(e){fail(e.message);}});
  bind('contextmenu',e=>e.preventDefault());
  bind('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});velocityX=velocityY=0;if(pointers.size===2){const [a,b]=[...pointers.values()];pinchDistance=Math.hypot(a.x-b.x,a.y-b.y);}});
  bind('pointermove',e=>{const previous=pointers.get(e.pointerId);if(!previous)return;e.preventDefault();const dx=e.clientX-previous.x,dy=e.clientY-previous.y;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){const rect=element.getBoundingClientRect();const turn=-dx/Math.max(220,rect.width)*2.9,tilt=dy/Math.max(220,rect.height)*1.9;velocityX=clamp(turn,-.035,.035);velocityY=clamp(tilt,-.025,.025);targetYaw+=turn;targetPitch=clamp(targetPitch+tilt,.18,1.4);}else if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinchDistance>0)targetDistance=clamp(targetDistance*pinchDistance/Math.max(1,d),.42,1.65);pinchDistance=d;velocityX=velocityY=0;}invalidate();});
  const up=e=>{pointers.delete(e.pointerId);pinchDistance=0;if(e.type==='pointercancel'){velocityX=velocityY=0;}invalidate();};bind('pointerup',up);bind('pointercancel',up);
  bind('wheel',e=>{e.preventDefault();velocityX=velocityY=0;targetDistance=clamp(targetDistance*Math.exp(clamp(e.deltaY,-100,100)*.002),.42,1.65);invalidate();},{passive:false});
  bind('keydown',e=>{const keys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'];if(!keys.includes(e.key))return;e.preventDefault();if(e.key==='Home'){setView('south');return;}if(e.key==='ArrowLeft')targetYaw-=.12;if(e.key==='ArrowRight')targetYaw+=.12;if(e.key==='ArrowUp')targetPitch=clamp(targetPitch+.1,.18,1.4);if(e.key==='ArrowDown')targetPitch=clamp(targetPitch-.1,.18,1.4);if(['+','='].includes(e.key))targetDistance=clamp(targetDistance*.85,.42,1.65);if(e.key==='-')targetDistance=clamp(targetDistance*1.15,.42,1.65);invalidate();});
  return true;
 }
 function setView(view='south'){if(destroyed)return;selectedLandmarkId=null;if(defaultFocus)focusTarget=defaultFocus.slice();const preset={south:[-.42,.20,.72],north:[Math.PI+.18,.20,.76],top:[.1,1.25,1.12]}[view]||[-.42,.20,.72];pointers.clear();velocityX=velocityY=0;const delta=((preset[0]-yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;targetYaw=yaw+delta;targetPitch=preset[1];targetDistance=preset[2];invalidate();}
 const resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>invalidate()):null;resizeObserver?.observe(element);
 const intersection=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{inView=entries.some(entry=>entry.isIntersecting);if(inView)invalidate();else stop();},{threshold:.01}):null;intersection?.observe(element);
 listen(document,'visibilitychange',()=>{if(document.hidden){pointers.clear();velocityX=velocityY=0;stop();}else invalidate();});
 function focusLandmark(id){if(!mesh||destroyed)return;const p=mesh.landmarks.find(p=>p.id===id);if(!p)return;selectedLandmarkId=id;focusTarget=[p.position[0],p.position[1]-.035,p.position[2]];targetYaw=-.45;targetPitch=.66;targetDistance=.57;velocityX=velocityY=0;invalidate();}
 async function initialize(reload=false){const attemptStart=performance.now();stop();gpuReady=false;state('loading','正在载入珠峰地形');try{if(!data)data=await loadData({...options,reload:reload||options.reload},abort.signal);if(destroyed)return false;coreRect=terrainCoreRect(data?.albedo?.bounds,data?.albedoCore?.bounds);if(!corePromise)coreState(coreRect&&data?.albedoUrl&&data?.albedoCoreUrl?'idle':'none');if(!mesh){mesh=buildTerrainMesh(data,maxGrid);defaultFocus=mesh.focus.slice();focusTarget=defaultFocus.slice();}stats.downloadBytes=data.downloadBytes||mesh.interleaved.byteLength;contextLost=false;if(!initCanvas())return false;buildGpu();loadAlbedo();stats.loadMs=+(performance.now()-attemptStart).toFixed(1);poster.style.display='none';canvas.style.visibility='visible';labels.style.display='';state('ready','');invalidate();return true;}catch(e){if(!destroyed&&e.name!=='AbortError')fail(e.message||'地形暂时未能载入');return false;}}
 const ready=initialize();
 function setSeason(value){if(destroyed)return;season=value==='winter'?'winter':'summer';stats.season=season;host.dataset.season=season;invalidate();}
 return {ready,setView,focusLandmark,setSeason,reset:()=>setView('south'),zoomIn:()=>{targetDistance=clamp(targetDistance*.82,.42,1.65);invalidate();},zoomOut:()=>{targetDistance=clamp(targetDistance/ .82,.42,1.65);invalidate();},pause:()=>{paused=true;pointers.clear();velocityX=velocityY=0;stop();},resume:()=>{paused=false;invalidate();},retry:()=>destroyed?Promise.resolve(false):initialize(true),get stats(){return {...stats,gpuReady,running:frame!==null};},destroy:()=>{if(destroyed)return;destroyed=true;stats.state='destroyed';host.dataset.state='destroyed';abort.abort();stop();pointers.clear();resizeObserver?.disconnect();intersection?.disconnect();events.forEach(fn=>fn());canvasCleanup.forEach(fn=>fn());releaseGpu();stats.gpuBytes=stats.bufferBytes=0;gl?.getExtension('WEBGL_lose_context')?.loseContext();gl=null;albedoImage?.close?.();albedoImage=null;coreImage?.close?.();coreImage=null;coreState('destroyed');mesh=null;data=null;labelNodes=[];host.remove();}};
}
