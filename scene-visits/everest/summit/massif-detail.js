// Photographic relief bands follow the terrain in metres and relight with the scene.
export const massifDetail = `
uniform sampler2D massifBands, massifOrtho;
uniform float massifBandsReady, massifOrthoReady;

vec3 massifGroundColor(vec3 point, vec3 normal, vec3 baseColor) {
  // The orthophoto is centred at the GPX summit. Keep the surveyed material
  // around the playable crown, where the DEM and route use a local alignment.
  float radius=length(point.xz);
  float edge=max(abs(point.x),abs(point.z));
  float weight=massifOrthoReady*smoothstep(220.,870.,radius)*(1.-smoothstep(9000.,11180.,edge));
  if(weight<.001) return baseColor;
  vec2 uv=vec2(point.x,-point.z)/22400.+.5;
  vec4 photo=textureGrad(massifOrtho,uv,dFdx(uv),dFdy(uv));
  // Lift deep photographic shadows so the real-time sun still defines the mountains.
  vec3 observed=photo.rgb*.82+vec3(.085,.091,.101);
  weight*=smoothstep(.1,.96,photo.a)*mix(.50,.88,smoothstep(.17,.70,normal.y));
  return mix(baseColor,observed,weight);
}

vec3 massifSamples(vec3 position, vec3 weights) {
  return texture2D(massifBands, position.zy+vec2(.17,.63)).rgb*weights.x
        +texture2D(massifBands, position.xz+vec2(.41,.72)).rgb*weights.y
        +texture2D(massifBands, position.xy+vec2(.82,.28)).rgb*weights.z;
}

vec2 massifSurface(vec3 point, vec3 normal, float cover) {
  float radius=length(point.xz);
  float distanceToEye=length(point-cameraPosition);
  float footprint=max(length(dFdx(point)),length(dFdy(point)));
  float visible=massifBandsReady*smoothstep(62.,185.,radius)*(1.-smoothstep(6200.,15800.,distanceToEye));
  if(visible<.001) return vec2(0.);

  vec3 weights=pow(abs(normal),vec3(4.));
  weights/=dot(weights,vec3(1.));
  vec2 horizontal=mat2(.93,.37,-.37,.93)*point.xz;
  vec3 bed=vec3(horizontal.x,point.y-.18*horizontal.y,horizontal.y);
  vec3 warp=vec3(sin(bed.z*.008+bed.y*.012),sin(bed.x*.010),
                  sin(bed.x*.006+bed.y*.010));
  vec3 coarse=massifSamples((bed+warp*34.)/vec3(510.,310.,510.),weights)*2.-1.;
  vec3 fine=massifSamples((bed+warp*9.)/vec3(118.,86.,118.)+vec3(.67,.39,.53),weights)*2.-1.;
  float coarseBand=mix(coarse.r,coarse.g,cover*.84);
  float fineBand=mix(fine.r,fine.g,cover*.86)+fine.b*.54;
  float coarseWeight=1.-smoothstep(13.,62.,footprint);
  float fineWeight=1.-smoothstep(3.,21.,footprint);
  float contrast=mix(.48,.28,cover);
  float albedo=(coarseBand*coarseWeight+fineBand*.44*fineWeight)*contrast;
  float relief=coarseBand*2.1*coarseWeight+fineBand*.48*fineWeight;
  return vec2(albedo,relief)*visible;
}
`;
