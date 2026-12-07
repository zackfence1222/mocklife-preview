import {makeContext, pathTread} from './ten-trail-scenes-geometry.mjs';
import {forestCameraIndex} from './ten-forest-camera.mjs';
import {birHakeim,crissy,whiteSands} from './ten-trail-scenes-built.mjs';
import {lowerFalls,milford,muirWoods} from './ten-trail-scenes-forest.mjs';
import {dune45,riffelsee,saoLourenco,thingvellir} from './ten-trail-scenes-relief.mjs';

const builders=Object.freeze({birhakeim:birHakeim,crissy,lowerfalls:lowerFalls,muirwoods:muirWoods,dune45,whitesands:whiteSands,thingvellir,saolourenco:saoLourenco,riffelsee,milford});
const defaultRuntimeBuilder=ctx=>{pathTread(ctx,{width:2.2,color:0x8a7f6e});return {};};
/** Build one metric trail's registered infrastructure and representative vegetation/weathered surfaces.
 * The source route's [east, elevation, south, station] and the terrain sampler are in metres.
 * The caller owns the scene and animation clock, and disposes the result on exit or cancellation.
 */
export function makeTenTrailScene(T,scene,opts){
  const build=opts.builder||builders[opts.id]||defaultRuntimeBuilder;
  const ctx=makeContext(T,scene,opts);
  try{
    const trees=['muirwoods','lowerfalls','milford'].includes(opts.id)?forestCameraIndex():null;
    if(trees){ctx.cameraTimber=trees.add;ctx.resources.push({dispose:trees.clear});}
    const features=build(ctx);ctx.finish();let armFraction=1,lastArmAt=0;
    return {elevated:false,support:ctx.sample,cameraGround:ctx.sample,...features,
      allows(x,z,padding=.28){return ctx.allows(x,z,padding)&&(features.allows?.(x,z,padding)??true);},
      clipCamera(camera,foot){
        features.clipCamera?.(camera,foot);
        if(!ctx.blockers.length&&!trees)return;
        const eye=camera.position,dx=eye.x-foot[0],dz=eye.z-foot[2],length=Math.hypot(dx,dz);
        if(length<.24||length>(trees?32:18)){armFraction=1;return;}
        let fraction=trees?.clearance(foot,eye,length)??1;
        if(eye.y-foot[1]<=6)for(const b of ctx.blockers){const x=b.x-foot[0],z=b.z-foot[2],radius=b.r+.13,along=(x*dx+z*dz)/length;if(along<.21||along>length+radius)continue;
          const side2=x*x+z*z-along*along;if(side2>=radius*radius)continue;
          fraction=Math.min(fraction,Math.max(.10,(along-Math.sqrt(radius*radius-side2)-.12)/length));}
        if(trees){const at=performance.now(),dt=Math.min(.1,(at-lastArmAt)/1000);lastArmAt=at;
          armFraction=fraction<armFraction?fraction:fraction-(fraction-armFraction)*Math.exp(-10*dt);fraction=armFraction;}
        if(fraction<.9999){eye.x=foot[0]+dx*fraction;eye.z=foot[2]+dz*fraction;eye.y=foot[1]+1.55+(eye.y-foot[1]-1.55)*fraction;camera.updateMatrixWorld();}
      },update(state){ctx.update(state);features.update?.(state);},dispose:ctx.dispose};
  }catch(error){ctx.dispose();throw error;}
}
