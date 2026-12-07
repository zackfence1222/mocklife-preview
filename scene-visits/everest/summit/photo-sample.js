export const sampleMountain = `
uniform vec3 grade;uniform sampler2D picture,detailed,repaired;uniform float hdReady,repairReady,azimuth,span,top,bottom;
      vec4 mountainPhoto(vec3 d){float delta=atan(d.x,-d.z)-azimuth;
      delta=atan(sin(delta),cos(delta));float pitch=asin(d.y);
      vec2 uv=vec2(.5+delta/span,(pitch-bottom)/(top-bottom));
      bool ring=span>6.28;
      if(ring)uv.x=fract(atan(d.x,-d.z)/6.28318530718+1.);
      if(!ring && (any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))))return vec4(0.);
      vec2 ux=dFdx(uv),uy=dFdy(uv);
      if(ring){ux.x-=round(ux.x);uy.x-=round(uy.x);}
      vec4 photo=textureGrad(picture,uv,ux,uy);
      float bearing=mod(degrees(atan(d.x,-d.z))+375.,360.);
      vec2 repairUV=vec2(bearing/175.,(degrees(pitch)+25.)/30.);
      float replacement=float(ring)*repairReady*smoothstep(0.,4.,min(bearing,175.-bearing))
        *smoothstep(0.,.11,repairUV.y)*smoothstep(.78,.99,photo.a);
      photo.rgb=mix(photo.rgb,texture2D(repaired,clamp(repairUV,0.,1.)).rgb,replacement);
      float a=photo.a*(ring?float(uv.y>0. && uv.y<1.):smoothstep(0.,.09,min(uv.x,1.-uv.x))*smoothstep(0.,.20,uv.y));
      if(ring && uv.y<.58){
        // Let colour cross the lower junction gradually, but keep only one
        // set of detailed ridges in focus rather than ghosting both surfaces.
        vec3 low=texture2DLodEXT(picture,uv,3.).rgb;
        vec3 relief=photo.rgb-texture2DLodEXT(picture,uv,1.8).rgb;
        float ownership=smoothstep(.30,.64,a+.16*clamp(dot(relief,vec3(.21,.72,.07)),-.3,.3));
        photo.rgb=mix(low,photo.rgb,ownership);
        a=a*a*(3.-2.*a);
      }
      float angle=atan(d.x,-d.z)-radians(252.3987);
      float px=.5+atan(sin(angle),cos(angle))/radians(197.808);
      float py=(pitch+radians(32.))/radians(35.);
      float take=hdReady*smoothstep(0.,.035,min(px,1.-px))*smoothstep(0.,.1,py)*float(py<1.);
      float tile=clamp(floor(px*4.),0.,3.);
      vec2 packedUV=(vec2(mod(tile,2.),1.-floor(tile/2.))+clamp(vec2(px*4.-tile,py),.0004,.9996))*.5;
      vec2 hdUV=vec2(px*2.,py*.5);
      vec4 hi=textureGrad(detailed,packedUV,dFdx(hdUV),dFdy(hdUV));
      hi.a*=float(py<1.);
      // The packed plate fades at its lower edge. Keep underlying mountains
      // there, while letting the independent sky show above the HD skyline.
      float under=1.-take*mix(hi.a,1.,smoothstep(.12,.36,py));
      float highAlpha=hi.a*take;
      vec4 outColor=vec4(hi.rgb*highAlpha+photo.rgb*a*under,highAlpha+a*under);
      return vec4(grade*outColor.rgb/max(outColor.a,.0001),outColor.a);
}

`;
