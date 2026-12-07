// Local micro-texture is registered in metre coordinates and mips out as the camera lifts.
export function riversideMaterials(ctx){
 const T=ctx.T,material=ctx.material,g=new T.TextureLoader().load('./assets/national-trails/cygnes/gravel.webp');
 g.wrapS=g.wrapT=T.RepeatWrapping;g.anisotropy=3;ctx.resources.push(g);material.uniforms.walkGravel={value:g};
 const surfaceMap=new T.TextureLoader().load('./assets/national-trails/cygnes/bank-surface.png');
 surfaceMap.generateMipmaps=false;surfaceMap.minFilter=T.LinearFilter;ctx.resources.push(surfaceMap);material.uniforms.bankSurface={value:surfaceMap};
 const land=ctx.terrainMaterials.find(m=>m?.uniforms?.localPhoto)?.uniforms;
 material.uniforms.roofOrtho=land.localPhoto;material.uniforms.roofOrthoOn=land.localOn;material.uniforms.roofOrthoBox=land.localBox;
 const fade={value:1};material.uniforms.cityWeight=fade;material.forceSinglePass=true;ctx.cityFading=[];
 material.fragmentShader=material.fragmentShader.replace('uniform float seconds;','uniform float seconds;uniform float cityWeight;uniform sampler2D walkGravel,roofOrtho,bankSurface;uniform float roofOrthoOn;uniform vec4 roofOrthoBox;').replace('void main(){',`vec4 surveyCell(vec2 xz){return texture2D(bankSurface,vec2(.5+xz.x/1760.,.5-xz.y/1760.));}
   float surveyHeight(vec2 xz){return 20.+surveyCell(xz).r*140.25;}
   void main(){`).replace('if(k>16.5){',
`if(k>17.5){
     // Double-sided footprint winding varies by source. Light the exterior
     // plane, including in courtyards, independently of source ring winding.
     vec3 outN=n*sign(dot(n,cameraPosition-p));
     float direct=max(0.,dot(outN,normalize(vec3(-.56,.70,.45))));
     light=.67+.42*direct;
     if(k<23.5){
       vec2 cell=floor(tex),st=fract(tex);
       float aa=clamp(max(fwidth(tex.x),fwidth(tex.y))*.56,.018,.19);
       float occ=hash(cell+vec2(floor(col.r*37.),floor(col.g*53.)));
       float skySide=.5+.5*dot(normalize(cameraPosition.xz-p.xz),vec2(.67,.74));
       float pane=0., sill=0.;
       vec3 glass=mix(vec3(.225,.264,.261),vec3(.49,.582,.615),skySide+.13*(occ-.5));
       glass*=.85+.28*occ;
       if(k<18.5){
         pane=smoothstep(.11-aa,.11+aa,st.x)*(1.-smoothstep(.73-aa,.73+aa,st.x))
             *smoothstep(.14-aa,.14+aa,st.y)*(1.-smoothstep(.82-aa,.82+aa,st.y));
         float shutters=(1.-smoothstep(.012,.076,abs(st.x-.18)))*pane;
         float frame=(1.-smoothstep(.01,.045,abs(st.x-.42)))*pane;
         glass=mix(glass,vec3(.70,.66,.56),frame*.74+shutters*.57);
         glass=mix(glass,vec3(.78,.74,.62),step(.75,occ)*smoothstep(.53,.69,st.y)*.78);
         sill=1.-smoothstep(.012,.08,abs(st.y-.095));
       }else if(k<19.5||k>22.5){
         pane=(1.-smoothstep(.38-aa,.38+aa,abs(st.y-.56)))*smoothstep(.028-aa,.028+aa,min(st.x,1.-st.x));
         glass*=.70+.29*smoothstep(.07,.43,st.y);
         glass=mix(glass,vec3(.60,.59,.53),step(.48,occ)*step(st.x,.36)*.76);
         sill=1.-smoothstep(.024,.11,abs(st.y-.14));
         if(k>22.5){
           float inset=smoothstep(.26-aa,.29+aa,st.y)*(1.-smoothstep(.81-aa,.84+aa,st.y));
           float pier=smoothstep(.034-aa,.034+aa,abs(st.x-.12));
           pane=inset*pier;
           glass= mix(vec3(.205,.223,.205),glass,.29+.25*occ)*(.76+.24*smoothstep(.27,.78,st.y));
           if(tex.y<1.95){pane*=.67;c*=.92;}
         }
       }else if(k<20.5||k>21.5){
         pane=smoothstep(.056-aa,.056+aa,min(st.x,1.-st.x))*(1.-smoothstep(.405-aa,.405+aa,abs(st.y-.55)));
         float bayLight=.5+.5*sin(p.x*.035+p.z*.047);
         glass=mix(glass,col*.79,smoothstep(.22,.36,st.y)*.40);
         glass*=.90+.13*bayLight;
         sill=.48*(1.-smoothstep(.015,.075,abs(st.y-.07)));
       }else{
         pane=(1.-smoothstep(.325-aa,.325+aa,abs(st.x-.50)))*(1.-smoothstep(.325-aa,.325+aa,abs(st.y-.56)));
         glass=mix(glass,vec3(.21,.23,.225),.47);
         sill=.38*(1.-smoothstep(.018,.075,abs(st.y-.12)));
       }
       float footing=mix(.74,1.,smoothstep(.24,2.9,tex.y));
       c=mix(col,glass,pane*.95)*footing+vec3(.058,.053,.043)*sill;
       // Sun visibility and ambient exposure come from actual neighbouring blocks,
       // trees and terraces in the registered surface grid.
       vec2 xy=p.xz+outN.xz*6.;
       float shade=0.,occluded=0.;
       for(int i=1;i<=5;i++){
         float t=float(i*i)*4.;
         shade=max(shade,smoothstep(-.8,3.,surveyHeight(xy+vec2(-.779,.627)*t)-p.y-t*.972));
         occluded=max(occluded,smoothstep(.15,1.4,(surveyHeight(xy+outN.xz*t)-p.y)/t));
       }
       light=.75+.40*direct*(1.-shade)-.205*occluded-.055*shade;
       c=mix(c,c*vec3(.88,.93,1.03),max(occluded,shade)*.68);
       grain=.037*band(plane*.30);
     }else if(k<24.5){
       vec2 uv=(p.xz-roofOrthoBox.xy)/(roofOrthoBox.zw-roofOrthoBox.xy);
       vec3 sampleRoof=texture2D(roofOrtho,vec2(uv.x,1.-uv.y)).rgb;
       c=mix(col,sampleRoof,roofOrthoOn*.88);
       light=.89+.17*direct;
     }else if(k<25.5){
       vec2 block=vec2((abs(outN.x)>.68?p.z:p.x)*1.34,p.y*2.35);
       block.x+=step(.5,fract(floor(block.y)*.5))*.5;
       vec2 joint=min(fract(block),1.-fract(block)),aa=fwidth(block)*.7;
       float edge=1.-min(smoothstep(.016,.033+aa.x,joint.x),smoothstep(.022,.035+aa.y,joint.y));
       c*=.97-.095*edge+.046*band(floor(block)*.32);
       c*=mix(.64,1.,smoothstep(26.7,29.7,p.y));
     }else{
       c*=.92;grain=.057*band(plane*.55);
     }
   }else if(k>16.5){`).replace(
 'vec4(c,mixOpacity)','vec4(c,mixOpacity*cityWeight)').replace(
  'c*=light*(1.+grain+.08*broad);',
  `if(abs(k-13.)<.25){
     vec3 stone=texture2D(walkGravel,p.xz*.36).rgb;
     float cityGrain=dot(stone,vec3(.27,.56,.17))-.575;
     grain=grain*.16+cityGrain*.83;
     c=mix(c,vec3(.65,.617,.545),.18);
   }
   if(abs(k-7.)<.25){
     vec2 st=p.xz;
     float chop=band(st*vec2(.34,.69)+vec2(seconds*.11,seconds*.09));
     float wave=band(st.yx*vec2(1.25,.50)-vec2(seconds*.21,0.));
     vec3 reflected=reflect(normalize(p-cameraPosition),normalize(vec3(chop*.11+wave*.054,1.,wave*.069-chop*.032)));
     vec3 sky=vec3(.61,.71,.75),image=sky;
     float strength=0.;
     for(int i=1;i<=16;i++){
       float t=float(i)*(2.+float(i)*2.05),y=p.y+reflected.y*t;
       vec2 xz=p.xz+reflected.xz*t;
       vec4 city=surveyCell(xz);
       float terrain=20.+city.r*140.25;
       float hit=smoothstep(-3.,5.,terrain-y)*smoothstep(27.3,33.8,terrain);
       vec3 stone=mix(vec3(.32,.335,.30),vec3(.63,.59,.52),city.a);
       float green=city.g*(1.-city.b);
       vec3 object=mix(stone,vec3(.23,.29,.205),green);
       float first=hit*(1.-strength)*.71;
       image=mix(image,object,first);strength+=first;
       if(strength>.97)break;
     }
     float grazing=pow(1.-abs(normalize(cameraPosition-p).y),2.);
     float broken=.49+.13*chop+.10*wave;
     c=mix(vec3(.273,.376,.372),image,(.32+.37*grazing)*broken);
     float glint=line(dot(st,vec2(1.17,4.3))+2.7*noise(st*.38)+seconds*.78);
     c+=(.052*chop+.047*wave+.023*(glint-.50))*vec3(.83,.90,.93);grain=.033*band(st*2.75);light=1.;
   }
   if(abs(k-14.)<.25){
     vec2 uv=fract(tex/vec2(3.4,3.2)),j=floor(tex/vec2(3.4,3.2));
     float aperture=smoothstep(.25,.31,uv.x)*(1.-smoothstep(.68,.74,uv.x))*smoothstep(.17,.24,uv.y)*(1.-smoothstep(.78,.84,uv.y));
     float floorCourse=(1.-smoothstep(.015,.052,abs(uv.y-.11)))*.06;
     float mullion=(1.-smoothstep(.02,.046,abs(uv.x-.50)))*aperture;
     c+=vec3(floorCourse)+vec3(.08,.075,.055)*mullion;
     c+=aperture*(hash(j+p.xz*.0003)-.45)*vec3(.105,.092,.07);
   }
   c*=light*(1.+grain+.08*broad);`);
 material.fragmentShader=material.fragmentShader.replace('c=mix(c,vec3(.71,.78,.81),haze);',`if(k>17.5||abs(k-14.)<.25)haze=1.-exp(-max(0.,d-80.)*.00062);
      c=mix(c,vec3(.69,.76,.80),haze);`);
 material.needsUpdate=true;
 return zoom=>{
   // At district scale the registered orthophoto already contains roofs, quays and tree crowns.
   // Feather the solid silhouettes before they can read as a rectangular miniature on the aerial image.
   const u=Math.max(0,Math.min(1,(zoom-160)/1260));
   fade.value=1-u*u*(3-2*u);ctx.root.visible=fade.value>0;
   const translucent=u>0;
   if(material.transparent!==translucent){material.transparent=translucent;material.needsUpdate=true;}
   for(const m of ctx.cityFading){
     m.opacity=fade.value;
     if(m.transparent!==translucent){m.transparent=translucent;m.needsUpdate=true;}
   }
 };
}
