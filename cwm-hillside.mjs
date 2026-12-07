// Persistent rock/ice structure between the boot scale and distant satellite/map pixels.
// RGB comes from photographed surfaces; the landform and concavity are sampled in their actual local positions.
export const CWM_HILLSIDE_GLSL = `
uniform sampler2D cwmSlopeGrain,cwmSlopeRelief;
vec3 cwmHillside(vec3 p,vec3 n,vec3 albedo,float meters,float ice,float occupied,vec4 extent) {
 float enable=smoothstep(7.,35.,meters)*(1.-smoothstep(750.,3400.,meters));
 if(enable<.003)return albedo;
 vec2 uv=clamp((p.xz-extent.xy)/extent.zw,vec2(.0001),vec2(.9999));
 vec3 relief=texture2D(cwmSlopeRelief,vec2(uv.x,1.-uv.y)).rgb;
 vec3 w=pow(max(abs(n),vec3(.015)),vec3(3.5));w/=w.x+w.y+w.z;
 // Three real projections prevent the vertical face from stretching the top-down snow pattern.
 vec3 m=p-vec3(1000.,6400.,2500.);
 vec3 A=texture2D(cwmSlopeGrain,m.zy/vec2(15.,10.)).rgb*w.x+
        texture2D(cwmSlopeGrain,m.xz/vec2(17.,13.)).rgb*w.y+
        texture2D(cwmSlopeGrain,m.xy/vec2(14.,9.)).rgb*w.z;
 mat2 rotate=mat2(.792,.611,-.611,.792);
 vec3 B=texture2D(cwmSlopeGrain,rotate*(m.xz+vec2(m.y*.52,-m.y*.73))/vec2(38.,26.)).rgb;
 vec3 pattern=(A-.5)*.68+(B-.5)*.32;
 float facing=abs(n.y),steep=smoothstep(.05,.56,1.-facing);
 float lum=dot(albedo,vec3(.2126,.7152,.0722));
 float exposed=(1.-smoothstep(.115,.43,lum))*(.33+.67*steep);
 float stone=pattern.r, crust=pattern.g, blue=pattern.b;
 float grains=mix(crust,mix(stone,blue,ice*.89),exposed*.91+steep*.08);
 float hollow=(relief.r-.5)*1.24+(relief.g-.5)*.83;
 float contrast=.32+steep*.58+exposed*.45;
 float detail=grains*contrast-hollow*(.17+steep*.39);
 // Existing camera-registered photograph already records its low/mid-frequency contrast.
 float preserve=1.-.43*occupied;
 vec3 intensity=exp2(vec3(detail)*enable*preserve);
 float inShade=max(0.,hollow)*steep*.13;
 return albedo*intensity*mix(vec3(1.),vec3(.93,.98,1.04),inShade*enable);
}
`;
