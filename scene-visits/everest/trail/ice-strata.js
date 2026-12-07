// Project de-lit close-up photographs in meters so an oblique ice face
// cannot stretch a projection that was captured from the other side.
export function addIceStrata(shader, texture, strength) {
 shader.uniforms.strataPhoto = {value:texture};
 shader.uniforms.strataStrength = {value:strength};
 shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
 varying vec3 strataPoint;
 varying vec3 strataNormal;`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
 strataPoint = (modelMatrix * vec4(transformed, 1.)).xyz;
 strataNormal = normalize(mat3(modelMatrix) * objectNormal);`);
 shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
 varying vec3 strataPoint;
 varying vec3 strataNormal;
 uniform sampler2D strataPhoto;
 uniform float strataStrength;
 float strataHash(vec2 p) {
   return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
 }
 vec4 layeredIce(vec2 uv) {
   vec2 skew = uv + vec2(.19*sin(uv.y*.75+uv.x*.42),.17*sin(uv.x*.63-uv.y*.3));
   vec4 face = texture2D(strataPhoto, skew);
   vec4 ridges = texture2D(strataPhoto, vec2(-skew.y,skew.x)*1.73+vec2(.31,.68));
   vec2 cellIndex=floor(uv*.37);
   vec2 blendUV=fract(uv*.37);
   vec2 blendWeight=blendUV*blendUV*(3.-2.*blendUV);
   float a=strataHash(cellIndex),b=strataHash(cellIndex+vec2(1.,0.));
   float c=strataHash(cellIndex+vec2(0.,1.)),d=strataHash(cellIndex+vec2(1.));
   float blend=mix(mix(a,b,blendWeight.x),mix(c,d,blendWeight.x),blendWeight.y);
   vec4 chips=texture2D(strataPhoto,skew*3.14+vec2(.43,.19));
   vec4 result=mix(face,ridges,.21+.22*blend);
   result.rgb*=.90+.20*chips.a;
   result.a=mix(result.a,chips.a,.15);
   return result;
 }
 vec3 strataBump(vec3 n,float h) {
   vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
   vec3 rx=cross(dy,n),ry=cross(n,dx);
   float det=dot(dx,rx);
   return normalize(abs(det)*n-sign(det)*(dFdx(h)*rx+dFdy(h)*ry));
 }`).replace('#include <color_fragment>', `#include <color_fragment>
 vec3 sn=normalize(strataNormal);
 vec3 amount=pow(abs(sn),vec3(5.));
 amount/=max(dot(amount,vec3(1.)),.0001);
 vec3 meters=strataPoint*vec3(.48,.41,.48);
 vec4 layers=layeredIce(vec2(meters.z+meters.y*.16,meters.y))*amount.x
            +layeredIce(meters.xz)*amount.y
            +layeredIce(vec2(meters.x-meters.y*.22,meters.y))*amount.z;
 float iceMask=(1.-smoothstep(.22,.73,sn.y))*strataStrength;
 // New ice color still receives the route's existing lighting and shadows.
 diffuseColor.rgb=mix(diffuseColor.rgb,layers.rgb,iceMask);
 `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 normal=strataBump(normal,layers.a*.027*iceMask);`);
}
