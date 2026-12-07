import * as T from '../vendor/three.module.js';
export const PHOTO_LIGHT={version:'source-photo-inverse-light-r11',sunDirection:[-.321959,.876556,-.357758],litSnow:[.655,.753,.800],shadowSnow:[.494,.605,.678],sky:[0,.188,.384],shadowColor:[.387,.506,.597],shadowOpacity:.6,keyIntensity:.8,hemiIntensity:Math.PI*.95,environmentIntensity:.26};
// Estimate only the visible lighting of this LDR photograph; not a measured HDR capture.
export function configurePhotoLighting(renderer,scene,photo,meta,options={}){
 renderer.toneMapping=T.NoToneMapping;renderer.toneMappingExposure=1;
 const p=PHOTO_LIGHT,color=a=>new T.Color().setRGB(...a,T.SRGBColorSpace);
 const fill=new T.HemisphereLight(color(p.shadowSnow),color(p.litSnow),p.hemiIntensity);scene.add(fill);
 const focus=new T.Vector3(...meta.bridge.center),sun=new T.DirectionalLight(0xf9f6ee,p.keyIntensity);sun.position.copy(focus).addScaledVector(new T.Vector3(...p.sunDirection),40);sun.target.position.copy(focus);scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:80});sun.shadow.normalBias=.002;sun.shadow.bias=-.000025;sun.shadow.radius=1.5;
 const src=document.createElement('canvas');src.width=1024;src.height=Math.round(1024/meta.photoAspect);const sx=src.getContext('2d',{willReadFrequently:true});sx.drawImage(photo.image,0,0,src.width,src.height);const pixels=sx.getImageData(0,0,src.width,src.height).data;
 const env={width:options.lowPower?128:256,height:options.lowPower?64:128};const data=new Float32Array(env.width*env.height*4),rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(...meta.groundNormal),new T.Vector3(0,1,0)).invert();
 for(let y=0;y<env.height;y++)for(let x=0;x<env.width;x++){
  const lat=(.5-(y+.5)/env.height)*Math.PI,lon=((x+.5)/env.width-.5)*Math.PI*2,dir=new T.Vector3(Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon)),d=dir.clone().applyQuaternion(rotation),u=meta.intrinsics[0][0]*d.x/-d.z+.5,v=-meta.intrinsics[1][1]*d.y/-d.z+.5;
  let rgb;if(d.z<-.05&&u>.005&&u<.995&&v>.005&&v<.995){const i=(Math.floor(v*src.height)*src.width+Math.floor(u*src.width))*4;rgb=[pixels[i]/255,pixels[i+1]/255,pixels[i+2]/255];}else{const t=T.MathUtils.smoothstep(dir.y,-.08,.35);rgb=p.litSnow.map((c,i)=>T.MathUtils.lerp(c,p.sky[i],t));}
  const k=(y*env.width+x)*4,sunDir=new T.Vector3(...p.sunDirection),angle=Math.acos(T.MathUtils.clamp(dir.dot(sunDir),-1,1)),sunDisc=30*Math.exp(-Math.pow(angle/.018,2));for(let i=0;i<3;i++){const c=rgb[i],linear=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);data[k+i]=linear*1.3+sunDisc*[1,.98,.93][i];}data[k+3]=1;
 }
 const tex=new T.DataTexture(data,env.width,env.height,T.RGBAFormat,T.FloatType);tex.needsUpdate=true;tex.colorSpace=T.LinearSRGBColorSpace;tex.mapping=T.EquirectangularReflectionMapping;const pm=new T.PMREMGenerator(renderer);const environmentTarget=pm.fromEquirectangular(tex);scene.environment=environmentTarget.texture;scene.environmentIntensity=p.environmentIntensity;pm.dispose();tex.dispose();
 return {sun,environmentTarget,profile:p,shadowMaterial(){return new T.ShadowMaterial({color:color(p.shadowColor),opacity:p.shadowOpacity,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false});}};
}