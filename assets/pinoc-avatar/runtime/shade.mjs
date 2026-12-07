import {
  BLEND_NORMAL, Color, Entity, FILTER_LINEAR, PIXELFORMAT_RGBA8, StandardMaterial, Texture,
} from "./playcanvas.mjs";

export function createContactShade(app, count, strength = .39) {
  const width=64;
  const falloff=new Texture(app.graphicsDevice, {
    width,height:width,format:PIXELFORMAT_RGBA8,mipmaps:false,minFilter:FILTER_LINEAR,magFilter:FILTER_LINEAR,
  });
  const pixels=falloff.lock();
  for(let y=0;y<width;y++){
    for(let x=0;x<width;x++){
      const r2=((x+.5-width/2)**2+(y+.5-width/2)**2)/(width/2)**2;
      const i=(y*width+x)*4;
      pixels[i]=pixels[i+1]=pixels[i+2]=255;
      pixels[i+3]=Math.round(255*Math.max(0,Math.exp(-3.9*r2)-Math.exp(-3.9))/(1-Math.exp(-3.9)));
    }
  }
  falloff.unlock();
  const shadows=Array.from({length:count},(_,i)=>{
    const material=new StandardMaterial();
    material.useLighting=false;
    material.emissive=new Color(.26,.23,.19);
    material.opacityMap=falloff;
    material.opacityMapChannel='a';
    material.blendType=BLEND_NORMAL;
    material.depthWrite=false;
    material.update();
    const entity=new Entity(`Sole contact ${i}`);
    entity.addComponent('render',{type:'plane',material,castShadows:false,receiveShadows:false});
    app.root.addChild(entity);
    return {entity,material};
  });
  return positions=>{
    for(const [i,{entity,material}] of shadows.entries()){
      const [x,y,z,groundY=0]=positions[i];
      const height=Math.max(0,y-.010);
      const factor=Math.exp(-height/.075);
      entity.enabled=factor>.08;
      if(!entity.enabled) continue;
      const spread=.166+Math.min(height,.15)*.40;
      entity.setPosition(x,groundY+.004+i*.0002,z);
      entity.setLocalScale(spread,1,spread);
      material.opacity=strength*factor;
    }
  };
}
