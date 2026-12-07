import {specimen} from './field-illustrations.mjs?build=v21.2-20261105-route-stories';

const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const labels = {mountaineering:'山岳路线',hiking:'沿途观察',citywalk:'城市观察',skiing:'雪道地形',tennis:'球场手记',diving:'水下图鉴',surfing:'海岸与浪'};
const topics = {geography:'地理', history:'历史', culture:'人文'};
const fallbackIcon = {tennis:'court',citywalk:'landmark',skiing:'slope',surfing:'wave',diving:'rock',hiking:'forest',mountaineering:'slope'};
const height = n => Number.isFinite(n) ? n.toLocaleString('en-US',{maximumFractionDigits:2})+' m' : '';
export async function loadFieldGuide(activity, id){
 if(activity==='diving'||activity==='surfing')return (await import('./guide-oceans.mjs?build=v21.2-20261105-route-stories')).oceanGuides[id];
 if(activity==='mountaineering'||activity==='hiking')return (await import('./guide-uplands.mjs?build=everest-ascent-116')).uplandGuides[id];
 return (await import('./guide-landmarks.mjs?build=khumbu-field-30')).landmarkGuides[id];
}

const safeURL = raw => {
 if(!raw) return '';
 if(/^\.\/assets\/[\w./%-]+$/.test(raw)&&!raw.includes('..'))return raw;
 try{const u=new URL(raw);return u.protocol==='https:'?u.href:'';}catch{return '';}
};
function external(url,label){
 const href=safeURL(url);
 return href?`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} <span aria-hidden="true">↗</span></a>`:'';
}
function court(){
 return '<svg class="fg-court" viewBox="0 0 144 76" aria-hidden="true"><g fill="none" stroke="currentColor"><path d="M4 4h136v68H4ZM4 13h136M4 63h136M35 13v50m74-50v50M35 38h74"/><path d="M72 0v76" stroke-width="2.2"/></g></svg>';
}
function stopStrip(nodes,limit=3){
 return '<span class="fg-stops">'+nodes.slice(0,limit).map((n,i)=>`<span><i></i><span>${esc(n.label)}</span>${Number.isFinite(n.elevation)?`<small>${height(n.elevation)}</small>`:''}</span>`).join('')+'</span>';
}
function smallSubjects(nodes,activity){
 return '<span class="fg-subjects">'+nodes.slice(0,3).map(n=>`<span>${specimen(n.icon,fallbackIcon[activity])}<small>${esc(n.label)}</small></span>`).join('')+'</span>';
}
export function guideTeaser(preview,guide,observation){
 if(!guide)return '';
 const nodes=guide.nodes;
 const terrain=['mountaineering','hiking','skiing'].includes(preview.activity);
 let samples=terrain?stopStrip(nodes):preview.activity==='tennis'?`<span class="fg-court-preview">${court()}<small>${esc(nodes[0]?.label)}</small></span>`:smallSubjects(nodes,preview.activity);
 if(preview.activity==='mountaineering'&&guide.route?.kind==='track'){
  const miniature=routeMap(preview,guide.route,nodes);
  if(miniature)samples='<span class="fg-mini-route"'+(guide.route.attribution?.includes('OpenStreetMap')?' data-osm="true"':'')+'>'+miniature+'<span>'+esc(nodes[0].label)+' → '+esc(nodes.at(-1).label)+(nodes.filter(n=>Number.isFinite(n.elevation)).length?'<small>已知节点　'+esc(nodes.filter(n=>Number.isFinite(n.elevation)).map(n=>height(n.elevation)).filter((_,i,a)=>i===0||i===a.length-1).join(' → '))+'</small>':'')+'</span></span>';
 }else if(guide.route?.kind==='observation'&&terrain)samples=smallSubjects(nodes,preview.activity);
 return `<button class="fg-teaser${observation?' fg-local-note':''}" data-preview-action="guide" aria-label="查看${esc(labels[preview.activity])}：${esc(observation||guide.title)}"><span class="fg-eyebrow">${esc(labels[preview.activity])}</span><span class="fg-teaser-title"><strong>${esc(observation||guide.title)}</strong><i aria-hidden="true">↗</i></span>${samples}</button>`;
}

function coordinates(node){return Number.isFinite(node?.lat)&&Number.isFinite(node?.lon);}
const merc = latitude => Math.log(Math.tan(Math.PI/4+Math.max(-85,Math.min(85,latitude))*Math.PI/360))*180/Math.PI;
function routeMap(preview,route,nodes){
 const segments=(route?.segments||(route?.points?[route.points]:[])).map(line=>line.filter(p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite))).filter(line=>line.length>1);
 const geoNodes=nodes.filter(coordinates);
 if(!segments.length&&geoNodes.length<2)return '';
 const lines=segments.length?segments:[geoNodes.map(n=>[n.lat,n.lon])];
 const all=[...lines.flat(),...geoNodes.map(n=>[n.lat,n.lon])];
 const anchor=all[0][1], wrap=lon=>anchor+((lon-anchor+540)%360)-180;
 const ground=all.map(([lat,lon])=>[wrap(lon),merc(lat)]), xx=ground.map(p=>p[0]), yy=ground.map(p=>p[1]);
 const dx=Math.max(...xx)-Math.min(...xx),dy=Math.max(...yy)-Math.min(...yy);
 const w=332,h=181,s=Math.min((w-44)/Math.max(dx,.0001),(h-36)/Math.max(dy,.0001));
 const cx=(Math.min(...xx)+Math.max(...xx))/2,cy=(Math.min(...yy)+Math.max(...yy))/2;
 const project=(lat,lon)=>[(w/2+(wrap(lon)-cx)*s),h/2-(merc(lat)-cy)*s];
 const rounded=up=>up.map(v=>v.toFixed(2)).join(',');
 const atlas=preview.atlas;
 let backdrop='';
 if(atlas&&atlas.east-atlas.west<180&&all.every(([lat,lon])=>lat<=atlas.north&&lat>=atlas.south&&lon>=atlas.west&&lon<=atlas.east)){
  const [x,y]=project(atlas.north,atlas.west),[endX,endY]=project(atlas.south,atlas.east);
  backdrop=`<image href="${esc(atlas.path)}" x="${x}" y="${y}" width="${endX-x}" height="${endY-y}" preserveAspectRatio="none" opacity=".58"/>`;
 }
 const paths=lines.map(line=>{const coords=line.map(p=>rounded(project(...p))).join(' ');return `<polyline points="${coords}" fill="none" stroke="#182421" stroke-width="4"/><polyline points="${coords}" fill="none" stroke="#f0cf88" stroke-width="2" ${route.kind==='track'?'':'stroke-dasharray="4 3"'} />`;}).join('');
 const marks=nodes.map((n,i)=>{if(!coordinates(n))return '';const [x,y]=project(n.lat,n.lon);return `<g transform="translate(${x} ${y})"><circle r="8" fill="#192e32" stroke="#e4d4a6"/><text text-anchor="middle" y="3.3" fill="#fff5da" font-size="9">${i+1}</text></g>`;}).join('');
 return `<figure class="fg-map"><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(route.name)}，北向上，${route.kind==='track'?'归档线路':'节点之间为示意连接'}"><rect width="100%" height="100%" fill="#142b31"/>${backdrop}<g stroke="#d6ede0" opacity=".12" stroke-width=".6"><path d="M0 45H332M0 90H332M0 135H332M55 0V181M110 0V181M166 0V181M222 0V181M277 0V181"/></g>${paths}${marks}<text x="313" y="18" fill="#edf0dc" font-size="10">N</text><path d="M316 24v13m-3-8 3-5 3 5" fill="none" stroke="#edf0dc"/></svg><figcaption>${route.kind==='track'?'归档路线 · 北向上':'已知地点连线示意 · 北向上'}${route.attribution?' · '+esc(route.attribution):''}</figcaption></figure>`;
}
function altitudePlot(nodes){
 const indexed=nodes.map((n,i)=>({i,n})).filter(({n})=>Number.isFinite(n.elevation));
 if(indexed.length<2)return '';
 const hs=indexed.map(({n})=>n.elevation), min=Math.min(...hs),max=Math.max(...hs),range=Math.max(1,max-min),x=i=>12+i*236/Math.max(1,nodes.length-1),y=v=>65-(v-min)*51/range;
 const dot=indexed.map(({i,n})=>`<circle cx="${x(i)}" cy="${y(n.elevation)}" r="3" fill="#dfcda6"/>`).join('');
 const segments=indexed.slice(1).map(({i,n},j)=>{const prev=indexed[j];return `<path d="M${x(prev.i)} ${y(prev.n.elevation)} L${x(i)} ${y(n.elevation)}" stroke="#ceb989" ${i===prev.i+1?'':'stroke-dasharray="3 4"'}/>`;}).join('');
 return `<figure class="fg-alt"><figcaption>已知节点海拔 <span>${height(min)} – ${height(max)}</span></figcaption><svg viewBox="0 0 260 78" role="img" aria-label="按节点顺序比较海拔：${esc(indexed.map(({n})=>n.label+' '+height(n.elevation)).join('，'))}"><path d="M12 14H248M12 40H248M12 66H248" stroke="currentColor" opacity=".15"/>${segments}${dot}</svg><small>横向按节点排列</small></figure>`;
}
function locator(preview){
 const a=preview.atlas;if(!a)return '';
 const f=preview.focuses[0];
 return `<figure class="fg-locator"><div style="aspect-ratio:${a.width}/${a.height}"><img src="${esc(a.path)}" loading="lazy" alt="${esc(preview.name)}的北向上区域卫星图"><i style="left:${100*a.anchorX/a.width}%;top:${100*a.anchorY/a.height}%"></i><b>N ↑</b></div><figcaption>所在地 <span>${Math.abs(f.lat).toFixed(3)}°${f.lat<0?'S':'N'}　${Math.abs(f.lon).toFixed(3)}°${f.lon<0?'W':'E'}</span></figcaption></figure>`;
}
function figures(preview,guide){
 if(guide.route){
  if(preview.id==='everest')return '<figure class="fg-everest-map"><img loading="lazy" src="./assets/destination-guides/everest-contours.webp" alt="珠峰南坡，历史路线和营地叠加于等高线图上"><figcaption>南坡历史路线与营地 · 等高距 100 m</figcaption></figure>'+altitudePlot(guide.nodes);
  const map=guide.route.kind==='observation'?'':routeMap(preview,guide.route,guide.nodes);
  if(guide.route.kind==='observation')return locator(preview);
  return (map||'<figure class="fg-sequence">'+stopStrip(guide.nodes,guide.nodes.length)+'<figcaption>节点顺序示意 · 不代表实际距离</figcaption></figure>')+altitudePlot(guide.nodes);
 }
 if(preview.activity==='tennis')return '<figure class="fg-court-plan">'+court()+'<figcaption>标准网球场 · 场线示意</figcaption></figure>';
 return '';
}
export function guideBody(preview,guide){
 const shape=figures(preview,guide),route=guide.route;
 const label=route?.kind==='sequence'?'路线节点 · 顺序示意':route?.kind==='observation'?'地点观察':route?'路线节点':'观察要点';
 const wildlife=['diving','surfing','citywalk','skiing','tennis'].includes(preview.activity);
 return `<div class="fg-content"><div class="fg-eyebrow">${labels[preview.activity]}</div><h2>${esc(guide.title)}</h2><p class="fg-lead">${esc(guide.caption)}</p>${shape}<div class="fg-list-title">${label}</div><ol class="fg-nodes ${wildlife?'fg-biota':''}">${guide.nodes.map((n,i)=>`<li>${wildlife?specimen(n.icon,fallbackIcon[preview.activity]):`<b>${i+1}</b>`}<div><strong>${esc(n.label)}</strong>${n.value?`<p>${esc(n.value)}</p>`:''}</div>${Number.isFinite(n.elevation)?`<small>${height(n.elevation)}</small>`:''}</li>`).join('')}</ol>${route?.source?external(route.source,'路线资料'):''}<button class="fg-read-link" data-preview-action="reading"><span>地点资料与拓展阅读</span><i aria-hidden="true">↗</i></button></div>`;
}
export function storyMarkup(preview,guide){
 const topicsHTML=Object.entries(topics).map(([key,title])=>`<section class="fg-chapter"><h3>${title}</h3>${(Array.isArray(guide.chapters[key])?guide.chapters[key]:[guide.chapters[key]]).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('')}${key==='geography'?locator(preview):''}</section>`).join('');
 return `<div class="fg-stories"><p class="fg-eyebrow">${esc(preview.activityLabel)}</p><h2>${esc(preview.name)}</h2>${topicsHTML}<section class="fg-sources"><h3>延伸阅读</h3>${guide.sources.map(s=>external(s.url,s.label)).join('')}</section></div>`;
}
