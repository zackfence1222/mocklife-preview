// Premultiplied surface lighting. Both renderers composite it over the same
// satellite pixel. The cloud and city bands are photographic, not live weather.
export const globePhotometry = `
vec4 globeOver(vec4 under,vec3 color,float alpha){
 return vec4(mix(under.rgb,color,alpha),under.a+(1.-under.a)*alpha);
}
vec4 orbitalOverlay(vec4 light,vec2 bands,float signalsReady,float weight){
 vec4 result=vec4(0.,0.,0.,(1.-light.x)*.32);
 result=globeOver(result,mix(vec3(.20,.27,.36),vec3(.95,.97,.99),light.x),
  smoothstep(.20,.90,bands.r)*mix(.17,.40,light.x)*signalsReady);
 result=globeOver(result,vec3(.95,.65,.29),smoothstep(.08,.83,bands.g)*light.y*signalsReady);
 result=globeOver(result,vec3(.34,.63,.86),light.z*1.12);
 result=globeOver(result,vec3(.52,.78,.98),light.w*.62);
 return result*weight;
}`;
