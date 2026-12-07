// Same solar angles and four-channel horizon image used by the mountain shader.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export function solarGeometry(clock){
 const daylight=clamp(clock.daylight||0,0,1),twilight=['dawn','dusk'].includes(clock.light),night=clock.light==='night'||daylight===0&&!twilight;
 return {sunAltitude:night?-8*Math.PI/180:(twilight?7+daylight*12:25+daylight*35)*Math.PI/180,sunAzimuth:clock.light==='dawn'?Math.PI/2:clock.light==='dusk'?-Math.PI/2:.25};
}
export function sampleSolarField(field,position,clock){
 if(!field?.pixels||!field.width||!field.height)return {available:false,solarWm2:0,sunshine:null,source:'unavailable'};
 const {bounds,width,height,pixels}=field,[x,,z]=position;
 const u=clamp((x-bounds.minX)/(bounds.maxX-bounds.minX),0,1),v=clamp((z-bounds.minZ)/(bounds.maxZ-bounds.minZ),0,1);
 const xx=clamp(u*width-.5,0,width-1),yy=clamp(v*height-.5,0,height-1),x0=Math.floor(xx),y0=Math.floor(yy),x1=Math.min(width-1,x0+1),y1=Math.min(height-1,y0+1),fx=xx-x0,fy=yy-y0;
 const channels=[0,1,2,3].map(c=>{const a=pixels[(y0*width+x0)*4+c]*(1-fx)+pixels[(y0*width+x1)*4+c]*fx,b=pixels[(y1*width+x0)*4+c]*(1-fx)+pixels[(y1*width+x1)*4+c]*fx;return (a*(1-fy)+b*fy)/255*Math.PI/2;});
 const sun=solarGeometry(clock),azX=Math.sin(sun.sunAzimuth),azZ=Math.cos(sun.sunAzimuth);
 const horizon=(Math.abs(azX)*(azX>0?channels[0]:channels[2])+Math.abs(azZ)*(azZ>0?channels[1]:channels[3]))/Math.max(.001,Math.abs(azX)+Math.abs(azZ));
 const sunshine=smooth(horizon-.065,horizon+.085,sun.sunAltitude);
 return {available:true,solarWm2:850*(clock.daylight||0)*sunshine,sunshine,horizonAngleRadians:horizon,...sun,source:'same-four-channel-mountain-horizon'};
}
