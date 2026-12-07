// Fixed-commit photo, snow/rock and cloud equations from scene_asset's summit renderer.
// Positions in these shaders are local east/up/south metres about the summit.
const photoShader = `
uniform sampler2D summitPhoto;
uniform vec3 summitGrade;
vec4 sampleSummitTile(float tileIdx, float localU, float vNorm) {
  float t = mod(tileIdx + 4., 4.);
  float uInset = 1.5 / 2048.;
  float vInset = 2.5 / 1024.;
  vec2 uv = vec2(
    mod(t, 2.) + mix(uInset, 1. - uInset, clamp(localU, 0., 1.)),
    1. - floor(t * .5) + mix(vInset, 1. - vInset, clamp(vNorm, 0., 1.))
  ) * .5;
  return texture2D(summitPhoto, uv);
}
vec4 sampleSummitCrossfade(float heading, float vNorm) {
  float h4 = clamp(heading * 4., 0., 3.999999);
  float tile = floor(h4);
  float localU = clamp(h4 - tile, 0., 1.);
  vec4 px = sampleSummitTile(tile, localU, vNorm);
  // Smooth cross-fade across all 4 cardinal tile boundaries (heading = 0, 0.25, 0.5, 0.75) to eliminate 1px seams!
  float seamW = .0035;
  if (localU < seamW) {
    vec4 prevPx = sampleSummitTile(tile - 1., 1., vNorm);
    px = mix(prevPx, px, smoothstep(0., seamW, localU) * .5 + .5);
  } else if (localU > 1. - seamW) {
    vec4 nextPx = sampleSummitTile(tile + 1., 0., vNorm);
    px = mix(px, nextPx, smoothstep(1. - seamW, 1., localU) * .5);
  }
  return px;
}
vec4 mountainPhoto(vec3 direction) {
  vec3 d = normalize(direction);
  float heading = fract(atan(d.x, -d.z) / 6.28318530718 + 1.);
  float elevDeg = degrees(asin(clamp(d.y, -1., 1.)));
  float v = (elevDeg + 40.) / 45.;
  if (v <= 0.005 || v >= 0.945) return vec4(0.);
  vec4 pixel = sampleSummitCrossfade(heading, v);
  // Erode blurry dark-brown lower photography fringe (< -15 deg) so volumetric valley clouds & snow seamlessly fill valleys!
  float botZone = 1. - smoothstep(.46, .56, v);
  if (botZone > .001 && pixel.a > .004) {
    float aB1 = sampleSummitCrossfade(heading, max(0., v - .022)).a;
    float aB2 = sampleSummitCrossfade(heading, max(0., v - .044)).a;
    float botClean = smoothstep(.22, .96, min(aB1, aB2)) * smoothstep(.35, .96, pixel.a);
    pixel.a *= mix(1., botClean, botZone);
  }
  // Fade smoothly before v=0.94 so mountainPhoto NEVER writes into upper sky!
  pixel.a *= smoothstep(0., .015, v) * (1. - smoothstep(.885, .94, v));
  return vec4(summitGrade * pixel.rgb, pixel.a);
}`;

export function finishTerrain(material,next,radius,nextRadius,u,maps) {
  const detail=radius===240;
  const join=radius!==nextRadius;
  const original=material.onBeforeCompile, prior=material.customProgramCacheKey();
  material.onBeforeCompile=function(shader,renderer) {
    original.call(this,shader,renderer);
    Object.assign(shader.uniforms, u, {
      outerAlbedo:{value:next},joinRadius:{value:radius},outerRadius:{value:nextRadius},
      summitSnow:{value:maps.snow},summitStone:{value:maps.stone},
      microSnow:{value:maps.snowNormal},microStone:{value:maps.stoneNormal}
    });
    shader.vertexShader='varying vec3 summitP;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nsummitP=position;');
    shader.fragmentShader='varying vec3 summitP;uniform vec3 summitEye;\n'+photoShader+
      '\nuniform sampler2D summitSnow,summitStone,microSnow,microStone,outerAlbedo;uniform float joinRadius,outerRadius;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        ${join?`float shoulder=smoothstep(joinRadius*.8,joinRadius,length(summitP.xz));
        diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(outerAlbedo,summitP.xz/(2.*outerRadius)+.5).rgb,shoulder);`:''}
        ${detail?`float cover=smoothstep(.17,.62,dot(diffuseColor.rgb,vec3(.23,.60,.17)));
        vec2 bedUV=vec2(.72*summitP.x+.46*summitP.z,summitP.y+.19*summitP.z);
        vec2 snowUV=mat2(.88,.47,-.47,.88)*summitP.xz;
        vec3 grit=texture2D(summitStone,bedUV*.19).rgb;
        float ice=dot(texture2D(summitSnow,snowUV*.32).rgb,vec3(.28,.54,.18));
        float sastrugiMacro=dot(texture2D(summitSnow,snowUV*.075+vec2(.31,.17)).rgb,vec3(.28,.54,.18));
        float microVisibility=1.-smoothstep(8.,88.,length(summitEye-summitP));
        vec3 snowMicroTone=mix(vec3(.80,.88,.99),vec3(1.06,1.03,1.00),smoothstep(.28,.72,ice*.62+sastrugiMacro*.38));
        diffuseColor.rgb*=mix(vec3(1.),mix(clamp(vec3(.58)+2.4*grit,.58,1.58),snowMicroTone*clamp(.74+.52*ice,.76,1.16),cover),microVisibility);`:''}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        ${detail?`vec3 dp1=dFdx(vViewPosition),dp2=dFdy(vViewPosition);
        vec2 du1=mix(dFdx(bedUV)*.36,dFdx(snowUV)*.57,cover),du2=mix(dFdy(bedUV)*.36,dFdy(snowUV)*.57,cover);
        vec3 r1=cross(dp2,normal),r2=cross(normal,dp1);
        vec3 tx=-(r1*du1.x+r2*du2.x),ty=-(r1*du1.y+r2*du2.y);
        vec2 micro=mix(texture2D(microStone,bedUV*.36).xy,texture2D(microSnow,snowUV*.57).xy,cover)*2.-1.;
        normal=normalize(mix(normal,nonPerturbedNormal,1.-microVisibility)+(tx*micro.x+ty*micro.y)*
          inversesqrt(max(max(dot(tx,tx),dot(ty,ty)),1.e-12))*.74*microVisibility);`:''}`)
      .replace('#include <fog_fragment>',`#include <fog_fragment>
        ${radius>=1600?`float summitRadius=length(summitP.xz);
        vec4 farColor=mountainPhoto(summitP-summitEye);
        float blend=smoothstep(1750.,4900.,summitRadius)*farColor.a;
        gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(farColor.rgb,1.)).rgb,blend);`:''}`);
  };
  material.customProgramCacheKey=()=>prior+':suppliedSummit'+radius;
  material.needsUpdate=true;
}

export function makeSummitAir(T,root,u) {
  // Hide baked-in static Summit_Party mannequin standing 6m behind summit crown so it never duplicates/overlaps the live player!
  const bakedParty=root?.getObjectByName?.('Summit_Party');
  if(bakedParty)bakedParty.visible=false;
  const sky=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
    uniforms:u, side:T.BackSide, transparent:true, depthWrite:false, depthTest:true, depthFunc:T.LessEqualDepth, fog:false,
    vertexShader:`varying vec3 ray;
      void main(){ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*mat3(modelMatrix)*position,1.);
        gl_Position=p.xyww;}`,
    fragmentShader:photoShader+`
      varying vec3 ray; uniform vec3 summitSun,summitHaze,summitSolarColor;
      uniform float summitWarm,summitCloud,summitGain,summitDisk,summitWeight;
      void main(){vec3 d=normalize(ray);float up=max(d.y,0.);
        vec3 high=mix(vec3(.018,.11,.36),vec3(.06,.14,.38),summitWarm);
        vec3 horizon=summitHaze+summitWarm*vec3(.22,.045,.015);
        vec3 sky=mix(horizon,high,pow(1.-exp(-4.2*up),.66));
        sky+=summitWarm*exp(-pow((d.y-.035)*12.,2.))*vec3(.27,.076,.051);
        sky=mix(sky,mix(summitHaze,vec3(.45,.52,.61),up),summitCloud)*summitGain;
        float angle=length(d-summitSun),radius=.0244,edge=max(clamp(fwidth(angle),0.,radius*.5),radius*.025);
        float disk=1.-smoothstep(radius-edge,radius+edge,angle);
        sky+=summitDisk*(4.8*disk*mix(summitSolarColor,vec3(1.),.45)+.62*exp(-max(0.,angle-radius)/(radius*1.75))*summitSolarColor);
        vec4 terrain=mountainPhoto(d);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        // Smooth exponential atmospheric horizon mist feathering so distant Tibetan plateau melts organically into sky (zero dark grey ruler cutoff!)
        float elevDeg=degrees(asin(clamp(d.y,-1.,1.)));
        float vNorm=(elevDeg+40.)/45.;
        if(terrain.a>.004 && vNorm>.60){
          float heading=fract(atan(d.x,-d.z)/6.28318530718+1.);
          float aU1=sampleSummitCrossfade(heading,min(.999,vNorm+.018)).a;
          float aU2=sampleSummitCrossfade(heading,min(.999,vNorm+.040)).a;
          float topZone=smoothstep(.64,.82,vNorm);
          float skyEdgeMist=(1.-smoothstep(.08,.98,aU2))*topZone;
          float elevMist=exp(-max(0.,-elevDeg+.15)*.46)*.84;
          float mistAmt=clamp(max(skyEdgeMist*.92,elevMist),0.,.97);
          terrain.rgb=mix(terrain.rgb,gl_FragColor.rgb,mistAmt);
          terrain.a*=1.-topZone*(1.-smoothstep(.04,.86,aU1))*.72;
        }
        float upper=smoothstep(-.16,-.08,d.y),softAlpha=smoothstep(.08,.92,terrain.a),covered=max(upper,softAlpha);
        if(covered>.001){
          gl_FragColor=vec4(mix(gl_FragColor.rgb,terrain.rgb,softAlpha/covered),
            smoothstep(0.,.48,summitWeight)*covered);
        }else gl_FragColor.a=summitWeight;
        #include <colorspace_fragment>
      }`
  }));
  sky.name='峰顶全周摄影与天空';sky.frustumCulled=false;sky.renderOrder=-95;
  root.add(sky);
  const plane=new T.PlaneGeometry(94000,94000);
  plane.rotateX(-Math.PI/2);plane.translate(0,-1290,0);
  const clouds=new T.Mesh(plane,new T.ShaderMaterial({
    uniforms:u,side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
    vertexShader:`varying vec3 localP;void main(){localP=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:photoShader+`
      varying vec3 localP;uniform sampler2D summitField;uniform vec3 summitEye,summitSun,summitHaze;
      uniform float summitWarm,summitWeight,summitGain;
      float cloudHeight(vec2 pos){vec3 n=texture2D(summitField,pos/21100.).rgb;
        return -4100.+2050.*n.r+450.*n.g+145.*texture2D(summitField,pos/2200.).g;}
      void main(){vec3 ray=normalize(localP-summitEye);
        // The upper transparent edge is surveyed sky. Only the uncaptured
        // valleys beneath the photo contain the simulated cloud deck. Every
        // azimuth in the plate is opaque between -7 and -17 degrees.
        float lowerOpening=smoothstep(sin(radians(6.)),sin(radians(10.)),-ray.y);
        if(lowerOpening<=0.)discard;
        float visible=(1.-mountainPhoto(ray).a)*lowerOpening;if(visible<.004)discard;
        float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
        float stepLen=min(1450.,1510./max(.03,-ray.y)/10.);vec3 pos=localP+ray*(stepLen*ign),accum=vec3(0.);float trans=1.;
        for(int i=0;i<10;i++){float surface=cloudHeight(pos.xz);
          float density=clamp((surface-pos.y)/105.,0.,1.)*smoothstep(-2790.,-2400.,pos.y);
          if(density>.006){float occ=clamp((cloudHeight(pos.xz+summitSun.xz*175.)-surface-summitSun.y*175.)/155.,0.,1.);
          float lit=(1.-occ*.8)*(.34+.66*exp(-max(0.,surface-pos.y)/135.));
          vec3 col=mix(vec3(.19,.26,.42),mix(vec3(.92,.99,1.09),vec3(1.18,.72,.55),summitWarm),lit);
          float alpha=1.-exp(-density*stepLen*.008);accum+=trans*alpha*col;trans*=1.-alpha;if(trans<.025)break;}
          pos+=ray*stepLen;}
        float alpha=(1.-trans)*visible*summitWeight;if(alpha<.004)discard;
        vec3 col=mix(accum/max(.001,1.-trans)*summitGain,summitHaze,1.-exp(-length(localP.xz-summitEye.xz)*.000048));
        gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  clouds.name='峰下云海';clouds.renderOrder=7;root.add(clouds);
}
