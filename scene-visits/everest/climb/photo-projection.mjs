// Source photograph: existing 6144×4424 Khumbu photograph, Megaurab09,
// CC BY-SA 4.0. Coordinates are UV rectangles within that original image;
// each surface receives one non-mirrored, non-repeating photographic region.
export const PHOTO_REGIONS = Object.freeze({
 wall: [.792,.754,.195,.104],
 rear: [.40,.14,.25,.20],
 left: [.020,.225,.205,.175],
 right: [.64,.61,.15,.18],
 wingLeft: [.11,.67,.20,.12],
 wingRight: [.51,.58,.20,.17],
 snow: [.355,.445,.105,.115],
});
const clamp=x=>Math.max(0,Math.min(1,x));
export function focusedCoordinate(value,min,max,nearMin,nearMax){
 if(value<nearMin)return .12*clamp((value-min)/(nearMin-min));
 if(value>nearMax)return .88+.12*clamp((value-nearMax)/(max-nearMax));
 return .12+.76*clamp((value-nearMin)/(nearMax-nearMin));
}
export function sourceUV(region,u,v){return [region[0]+clamp(u)*region[2],region[1]+clamp(v)*region[3]];}
export function snowProjection(x,z){return sourceUV(PHOTO_REGIONS.snow,focusedCoordinate(x,-48,48,-9,9),focusedCoordinate(z,-40,40,-12,9));}
