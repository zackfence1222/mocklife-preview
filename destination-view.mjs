// Lightweight camera metadata for the existing Globe, not per-place 3D assets.
// Distances are camera-to-geographic-focus slant ranges in metres. These are
// regional observation frames; they do not imply buildings or underwater scans.
// The three skyline directions are separated by about 17 degrees from west of the Khumbu glacier.
// This observation pose is independent of the summit marker and of the player's journey.
import {MASSIF_VIEW} from './massif-view-data.mjs?build=massif-k3-20261110';
const [eyeLon,eyeLat,eyeHeight]=MASSIF_VIEW.eye;
const MASSIF_EYE=Object.freeze({lon:eyeLon,lat:eyeLat,height:eyeHeight});
export const MASSIF_HERO=Object.freeze({range:MASSIF_VIEW.range,pitch:MASSIF_VIEW.pitch,heading:MASSIF_VIEW.heading,fov:MASSIF_VIEW.fov,composition:'summit-and-range'});
const deg=Math.PI/180;
function massifFocus(eye,camera){
 const forward=camera.range*Math.cos(camera.pitch*deg),bearing=camera.heading*deg;
 return Object.freeze({lon:eye.lon+forward*Math.sin(bearing)/(6371008.8*deg*Math.cos(28*deg)),
  lat:eye.lat+forward*Math.cos(bearing)/(6371008.8*deg),height:eye.height+camera.range*Math.sin(camera.pitch*deg)});
}
const massifAim=massifFocus(MASSIF_EYE,MASSIF_HERO);
const defaults=Object.freeze({
 mountain:{range:18000,pitch:-34,heading:0,fov:54,composition:'mountain-relief'},
 city:{range:4500,pitch:-60,heading:0,fov:52,composition:'landmark-context'},
 island:{range:26000,pitch:-62,heading:0,fov:58,composition:'coastline'},
 wilderness:{range:45000,pitch:-50,heading:0,fov:58,composition:'landscape-depth'},
 diving:{range:40000,pitch:-72,heading:0,fov:60,composition:'reef-overview'},
 polar:{range:55000,pitch:-48,heading:0,fov:58,composition:'ice-relief'},
});
const overrides=Object.freeze({
 everest:{...MASSIF_HERO,geographicAim:massifAim},
 paris:{range:4500,pitch:-60,heading:40,fov:52},
 beijing:{range:3800,pitch:-65,heading:0,fov:50},
 shanghai:{range:6000,pitch:-55,heading:75,fov:54},
 sanya:{range:8000,pitch:-50,heading:35,fov:56,composition:'beach-and-bay'},
 praslin:{range:24000,pitch:-65},
 santorini:{range:24000,pitch:-65},
 'ha-long':{range:45000},palawan:{range:45000},lofoten:{range:90000},taveuni:{range:40000},
 // These catalog anchors are mountain towns/valleys, not summit coordinates.
 chamonix:{range:30000,pitch:-42},zermatt:{range:30000,pitch:-42},banff:{range:30000,pitch:-42},
 patagonia:{range:90000,pitch:-45},'qinghai-lake':{range:90000,pitch:-65},
 baikal:{range:120000,pitch:-65},serengeti:{range:90000,pitch:-60},
 'grand-canyon':{range:24000,pitch:-32,heading:75,fov:52,composition:'canyon-depth'},yosemite:{range:35000,pitch:-48},
 'milford-sound':{range:24000,pitch:-26,heading:135,fov:54,composition:'fjord-depth'},
 'great-barrier-reef':{range:100000,pitch:-75},galapagos:{range:100000,pitch:-70},
 'raja-ampat':{range:60000,pitch:-70},maldives:{range:35000,pitch:-75},
 changbai:{range:25000,pitch:-40},
});

// The 2016 public mosaic has real white no-data polygons near Fiji. Keep its
// global base, and fill only this region with the official 2024 observation.
// Split the dateline into ordinary rectangles; a wrapped layer clips one side.
export const EOX_REGIONAL_FALLBACK=Object.freeze({
 id:'fiji-eox-2024',year:2024,
 url:'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg',
 rectangles:Object.freeze([Object.freeze([176,-21,180,-14]),Object.freeze([-180,-21,-177,-14])]),
 sourceUrl:'https://cloudless.eox.at/',
 licenseUrl:'https://creativecommons.org/licenses/by-nc-sa/4.0/',
});

export function destinationViewFor(point={}, {aspect=390/844,view:variant='hero'}={}){
 const base=defaults[point.kind]||defaults.wilderness,view={...base,...overrides[point.id]};
 if(point.id==='everest'&&variant==='context')Object.assign(view,{range:14300,pitch:-8,heading:136,focusHeightOffset:-2200,geographicAim:null,fov:63,composition:'ridgelines'});
 if(variant==='top')Object.assign(view,{range:Math.max(26000,view.range*1.7),pitch:-90,heading:0,focusHeightOffset:0,geographicAim:null,fov:60,composition:'terrain-overview'});
 // Portrait phones have less horizontal room for coasts and ridgelines.
 // Everest's authored composition keeps its own silhouette and sky allowance.
 const fit=point.id==='everest'?1:Math.max(1,Math.min(1.3,(390/844)/Math.max(.2,Number.isFinite(aspect)?aspect:390/844)));
 return {focusHeightOffset:0,fov:60,composition:'surroundings',...view,range:Math.round(view.range*fit),minimumClearance:700,
  surfaceFocus:point.kind==='island'||point.kind==='diving'?'sea-or-land':'terrain'};
}

// Geographic landmark != camera's point of attention. Lowering the aim within
// the mountain must never lower its actual marker or alter the terrain.
export function destinationFocusFor(landmark,profile={}){
 if(profile.geographicAim)return {...profile.geographicAim};
 return {...landmark,height:landmark.height+(Number.isFinite(profile.focusHeightOffset)?profile.focusHeightOffset:0)};
}
