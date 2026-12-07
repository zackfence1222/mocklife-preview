import {GLTFLoader} from './assets/snow-trek-pr7/vendor/loaders/GLTFLoader.js';
import {applyClimberFinish} from './assets/snow-trek-pr7/photo-patch/climber-finish.js';
import {mountExpeditionPortrait} from './portrait/expedition-portrait.mjs?build=khumbu-field-30';
import {createMotorClimberLoader} from './snow-field-geometry.mjs?build=khumbu-stride-31';
import {fitBootSections,wearFittedBoots} from './equipment-footwear.mjs?build=khumbu-field-30';
import {trailSun} from './trail-sky.mjs';

// One ground-conforming translucent silhouette supplies the scale cue at the
// feet without a second scene render or a shadow map on the mobile GPU.
function makeWalkShadow(T,owner,height,id){
  const sun=trailSun(T,id),h=Math.hypot(sun.x,sun.z),dx=-sun.x/h,dz=-sun.z/h,length=1.73*h/sun.y;
  const geometry=new T.PlaneGeometry(1,1,6,16),uv=geometry.attributes.uv,positions=geometry.attributes.position;
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    vertexShader:'varying vec2 point;void main(){point=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 point;
      float form(vec2 p,vec2 c,vec2 r,float softness){return 1.-smoothstep(1.-softness,1.+softness,length((p-c)/r));}
      void main(){vec2 p=point;float a=form(p,vec2(.5,.53),vec2(.204,.268),.23);
      a=max(a,form(p,vec2(.5,.814),vec2(.135,.083),.27));a=max(a,form(p,vec2(.421,.266),vec2(.081,.157),.24));
      a=max(a,form(p,vec2(.578,.266),vec2(.081,.157),.24));a=max(a,form(p,vec2(.5,.135),vec2(.213,.080),.53)*.76);
      gl_FragColor=vec4(.055,.065,.072,a*.27);}`});
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=2;owner.add(mesh);
  let lastX=Infinity,lastZ=Infinity;
  return function updateShadow(p,zoom){
    mesh.visible=zoom>1.06&&zoom<230;if(!mesh.visible||Math.hypot(p[0]-lastX,p[2]-lastZ)<.018)return;lastX=p[0];lastZ=p[2];
    for(let i=0;i<positions.count;i++){
      const across=(uv.getX(i)-.5)*1.36,along=(uv.getY(i)-.13)*length/.71;
      const x=p[0]+dx*along+dz*across,z=p[2]+dz*along-dx*across;
      positions.setXYZ(i,x,(height(x,z)??p[1])+.040,z);
    }
    positions.needsUpdate=true;
  };
}

// Measure the existing skinned head in its rest pose, then bind a soft sun hat
// in the same world frame. The face and the original neck animation stay attached.
function fitDayKit(T,root,bones,skins,id){
  const box=new T.Box3(),point=new T.Vector3(),attached={userData:{attached:[]}};
  const footwearId=id==='rainier'?'snow-soles':'trail-shoes';
  for(const body of skins){
    const original=body.geometry,wear=original.attributes.wearPosition,mask=original.attributes.wearMask;
    if(!wear||!mask)continue;
    for(let i=0;i<wear.count;i++)if(wear.getY(i)>1.65&&mask.getX(i)>.62)
      box.expandByPoint(body.getVertexPosition(i,point).applyMatrix4(body.matrixWorld));
    const fit=fitBootSections(T,body);
    if(fit){
      const posAttr=fit.geometry.attributes.position,normAttr=fit.geometry.attributes.normal,fitMask=fit.geometry.attributes.wearMask;
      if(posAttr&&normAttr&&fitMask){
        for(let i=0;i<posAttr.count;i++){
          const glove=T.MathUtils.clamp((fitMask.getZ(i)-.32)/.42,0,1);
          if(glove>0){
            posAttr.setXYZ(i,
              posAttr.getX(i)-normAttr.getX(i)*.011*glove,
              posAttr.getY(i)-normAttr.getY(i)*.011*glove,
              posAttr.getZ(i)-normAttr.getZ(i)*.011*glove);
          }
        }
        posAttr.needsUpdate=true;
      }
      fit.geometry.userData.sourceTopology={vertices:original.attributes.position.count,indices:original.index.count};
      body.geometry=fit.geometry;wearFittedBoots(T,body,fit,footwearId,attached);original.dispose();
    }
  }
  if(box.isEmpty()||!bones.Head)return;
  const centre=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
  const hat=new T.Group(),fabric=new T.MeshStandardMaterial({color:0x8a7759,roughness:.95,side:T.DoubleSide});
  const crown=[[.01,.004],[.55,0],[.89,-.020],[1.02,-.052],[1.06,-.081],[1.32,-.086],[1.48,-.098],[1.50,-.102],[1.29,-.090],[1.05,-.086]];
  const surface=new T.LatheGeometry(crown.map(([r,y])=>new T.Vector2(r,y)),36);
  hat.add(new T.Mesh(surface,fabric));
  const band=new T.Mesh(new T.LatheGeometry([new T.Vector2(1.045,-.059),new T.Vector2(1.076,-.078)],36),new T.MeshStandardMaterial({color:0x3f4c45,roughness:.91,side:T.DoubleSide}));
  hat.add(band);hat.scale.set(Math.max(.09,size.x*.50),1,Math.max(.098,size.z*.50));
  hat.position.set(centre.x,box.max.y+.006,centre.z);root.parent.add(hat);hat.updateWorldMatrix(true,false);bones.Head.attach(hat);
}

// The shared skinned body, portrait, original walking clips and sole IK, with a day-hiking shell.
export async function loadTrailWalker(T,scene,support,{signal,id,footfall}){
  const owner=new T.Group();scene.add(owner);
  const shadow=makeWalkShadow(T,owner,support,id);
  let portrait=null,model=null,disposed=false,contactCount=0;
  function dispose(){
    if(disposed)return;disposed=true;portrait?.dispose();scene.remove(owner);
    const geometries=new Set(),materials=new Set();
    owner.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of o.material?([o.material].flat()):[])materials.add(m);if(o.isSkinnedMesh)o.skeleton?.dispose?.();});
    for(const g of geometries)g.dispose();for(const m of materials)m.dispose();owner.clear();
  }
  async function cloth(root){
    await applyClimberFinish(root);
    root.traverse(o=>{if(!o.isMesh)return;for(const m of [o.material].flat()){
      const original=m.onBeforeCompile.bind(m);
      m.onBeforeCompile=(shader,...more)=>{original(shader,...more);shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float redExcess=(diffuseColor.r-max(diffuseColor.g,diffuseColor.b))/max(diffuseColor.r,.035);
float neckCollar=smoothstep(1.40,1.48,vWearP.y)*(1.-smoothstep(1.58,1.64,vWearP.y))*(1.-headMask);
float crimsonHood=smoothstep(.33,.48,redExcess);
float redCloth=clamp(max(max(smoothstep(.11,.34,redExcess)*(1.-headMask*.88),neckCollar*.96),crimsonHood*.98),0.,1.);
float lowerLeg=1.-smoothstep(.88,.98,vWearP.y);
vec3 dayJacket=vec3(.39,.51,.47);
vec3 dayTrouser=vec3(.53,.49,.42);
vec3 neutralShell=mix(dayJacket,dayTrouser,lowerLeg);
float lum=dot(diffuseColor.rgb,vec3(.299,.587,.114));
diffuseColor.rgb=mix(diffuseColor.rgb,neutralShell*(.32+.76*sqrt(max(.02,diffuseColor.r))),redCloth*.96);
float gaiterZone=smoothstep(.088,.125,vWearP.y)*(1.-smoothstep(.44,.52,vWearP.y))*(1.-vWearMask.y);
float darkGear=(1.-smoothstep(.08,.24,lum))*lowerLeg*(1.-vWearMask.y);
diffuseColor.rgb=mix(diffuseColor.rgb,dayTrouser*(.82+.24*patches),clamp(max(gaiterZone*.94,darkGear*.88),0.,1.));
float packZone=smoothstep(.96,1.04,vWearP.y)*(1.-smoothstep(1.48,1.56,vWearP.y))*(1.-smoothstep(.10,.26,lum))*(1.-headMask);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.35,.40,.35)*(.80+.26*patches),packZone*.84);
float bareHand=smoothstep(.34,.72,vWearMask.z);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.60,.49)*(.92+.10*patches),bareHand*.93);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.145,.091)*(.84+grain*.12),helmet*.96);`);};m.customProgramCacheKey=()=>'day-hiking-cloth-3';m.needsUpdate=true;}});
  }
  const onGround={stamp(step){contactCount++;footfall(step);return true;},clear(){},setVisible(){},update(){},stats(){return {contactCount};}};
  const loader=createMotorClimberLoader(T,{GLTFLoader,applyClimberFinish:cloth,createClimberEquipment:(_,root,bones,skins)=>fitDayKit(T,root,bones,skins,id),createSnowFootprints:()=>onGround});
  try{
    model=await loader(owner,support,{posture:'loaded-walk',snowAt:()=>false});signal.throwIfAborted();
    portrait=await mountExpeditionPortrait(T,model.root,{signal,isCancelled:()=>signal.aborted});signal.throwIfAborted();
    const position=new T.Vector3();
    let meshHidden=false;
    return {
      setMeshHidden(hidden){
        meshHidden=Boolean(hidden);
        if(meshHidden)model.setVisible(false);
      },
      update(p,yaw,speed,grade,grounded,dt,run,zoom){
        shadow(p,meshHidden?0:zoom);
        model.setVisible(!meshHidden&&zoom>1.06&&zoom<850);
        if(zoom<850)model.update({position:position.fromArray(p),facing:yaw,speed,grade,grounded,windMs:id==='rainier'?4:2,packKg:3.2,resetSerial:1,settled:speed<.03,movementMode:run?'run':'walk',posture:'upright'},dt);
        // Pose evaluation in first person can re-enable foot shadows; leave the view entirely clear.
        if(meshHidden||zoom<=1.06)model.setVisible(false);
      },
      get contactCount(){return contactCount;},
      dispose,
    };
  }catch(e){dispose();throw e;}
}
