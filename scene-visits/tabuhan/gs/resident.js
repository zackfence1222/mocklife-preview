import * as T from 'three';
import {OCEAN_COLUMN_GLSL} from '../water-column.js';
import {CAUSTIC_GLSL} from '../water-optics.js';

// One immutable ellipsoid texture and a short front-to-back index stream.
// Depth order depends on the orientation, so translation needs no re-sort.
export function createResidentLayer(renderer, shared) {
  const photoBaked = true;
  const skipThroughWaterOnSplats = true; // Probe 09: photo-baked 3DGS skips near-field exponential absorption (reefCaptureRangeM=5.5m)
  const scene = new T.Scene();
  let cloud, material, geometry, texture, centers, bins, instanceIds;
  let disposed = false, count = 0;
  const previous = new T.Vector3(), prevEye = new T.Vector3(Infinity, Infinity, Infinity), forward = new T.Vector3(), size = new T.Vector2();
  const binCount = 4096, counts = new Uint32Array(binCount);
  const ready = (async () => {
    const response = await fetch(new URL('./reef-resident.bin.gz', import.meta.url), {priority:'high'});
    if (!response.ok) throw Error('Resident Gaussian HTTP ' + response.status);
    const file = new Uint8Array(await response.arrayBuffer());
    // Hosts may also apply Content-Encoding: gzip to an already compressed file.
    const bytes = file[0] === 31 && file[1] === 139
      ? await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      : file.buffer;
    if (disposed) return;
    const header = new DataView(bytes);
    if (header.getUint32(0) !== 0x52464731) throw Error('Invalid resident Gaussian header');
    const n = header.getUint32(4, true);
    if (bytes.byteLength !== 8 + n*20) throw Error('Incomplete resident Gaussian file');
    const position = new Uint16Array(bytes, 8, n*3);
    const logScale = new Uint16Array(bytes, 8+n*6, n*3);
    const rotation = new Int8Array(bytes, 8+n*12, n*4);
    const color = new Uint8Array(bytes, 8+n*16, n*4);
    const side = 1024, rows = Math.ceil(n*4/side);
    const data = new Float32Array(side*rows*4);
    centers = new Float32Array(n*3);
    bins = new Uint16Array(n);
    instanceIds = new Float32Array(n);
    // Half conversions and exponentials are shared by all input values.
    const half = new Float32Array(65536), expHalf = new Float32Array(65536);
    for (let i=0; i<65536; i++) {
      half[i] = T.DataUtils.fromHalfFloat(i);
      expHalf[i] = Math.exp(half[i]);
    }
    for (let i=0; i<n; i++) {
      for (let k=0; k<3; k++) {
        centers[i*3+k] = data[i*16+k] = half[position[i*3+k]];
        data[i*16+8+k] = expHalf[logScale[i*3+k]];
        data[i*16+12+k] = color[i*4+k]/255;
      }
      for (let k=0; k<4; k++) data[i*16+4+k] = rotation[i*4+k]/127;
      data[i*16+3] = color[i*4+3]*2/255;
    }
    texture = new T.DataTexture(data, side, rows, T.RGBAFormat, T.FloatType);
    texture.needsUpdate = true;
    geometry = new T.InstancedBufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
    geometry.setIndex([0,1,2,0,2,3]);
    const order = new T.InstancedBufferAttribute(instanceIds,1).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('splatIndex', order);
    geometry.instanceCount = n;
    material = new T.ShaderMaterial({
      uniforms:{...shared, entities:{value:texture}, viewport:{value:size}},
      glslVersion:T.GLSL3, transparent:true, depthTest:false, depthWrite:false, toneMapped:false,
      // Destination-over places the resident behind the paged image and behind
      // previously drawn nearer resident Gaussians, without another render target.
      blending:T.CustomBlending, blendSrc:T.OneMinusDstAlphaFactor, blendDst:T.OneFactor,
      blendSrcAlpha:T.OneMinusDstAlphaFactor, blendDstAlpha:T.OneFactor,
      vertexShader:`
        uniform highp sampler2D entities;
        uniform vec2 viewport;
        in float splatIndex;
        out vec2 delta; out vec4 tint; out vec3 vReefWorld; out vec3 vCamPos; out float vEyeDist;
        vec3 rotateQ(vec4 q, vec3 p) {return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
        vec2 slope(vec3 axis, vec3 v, vec2 focal) {
          vec3 a=mat3(viewMatrix)*axis;
          return focal*(a.xy-a.z*v.xy/v.z)/(-v.z);
        }
        void main() {
          int base=int(splatIndex)*4;
          ivec2 at=ivec2(base%1024,base/1024);
          vec4 p=texelFetch(entities,at,0);
          vec3 v=(viewMatrix*vec4(p.xyz,1.)).xyz;
          gl_Position=vec4(2.,2.,2.,1.);tint=vec4(0.);delta=vec2(0.);vReefWorld=p.xyz;vCamPos=cameraPosition;vEyeDist=99.;
          if(v.z>-.035) return;
          vec4 clip=projectionMatrix*vec4(v,1.);
          if(any(greaterThan(abs(clip.xy), vec2(1.6*clip.w)))) return;
          vec4 q=normalize(texelFetch(entities,at+ivec2(1,0),0));
          float eyeDist=length(v);
          vEyeDist=eyeDist;
          // Tighten coarse resident covariance in the near-field so 73k splats resolve as crisp anisotropic coral branches
          vec3 s=texelFetch(entities,at+ivec2(2,0),0).xyz*mix(.36,.78,smoothstep(1.3,11.0,eyeDist));
          vec2 focal=.5*viewport*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
          vec2 x=slope(rotateQ(q,vec3(s.x,0.,0.)),v,focal);
          vec2 y=slope(rotateQ(q,vec3(0.,s.y,0.)),v,focal);
          vec2 z=slope(rotateQ(q,vec3(0.,0.,s.z)),v,focal);
          float xx=x.x*x.x+y.x*y.x+z.x*z.x+.15;
          float yy=x.y*x.y+y.y*y.y+z.y*z.y+.15;
          float xy=x.x*x.y+y.x*y.y+z.x*z.y;
          float avg=.5*(xx+yy), diff=.5*(xx-yy), rad=length(vec2(diff,xy));
          vec2 axis=abs(xy)>1.e-6 ? normalize(vec2(xy,rad-diff)) :
                    (xx>=yy?vec2(1.,0.):vec2(0.,1.));
          float a=p.w>1.?min(5.2,4.2*p.w-3.0):min(1.,p.w*1.18);
          delta=position.xy*(2.55+.52*max(0.,a-1.));
          float dpiScale=clamp(viewport.y/900.,.85,2.0);
          float capMajor=mix(22.,34.,smoothstep(1.4,8.5,eyeDist))*dpiScale;
          float capMinor=mix(15.,28.,smoothstep(1.4,8.5,eyeDist))*dpiScale;
          vec2 pixels=axis*min(capMajor,sqrt(max(.01,avg+rad)))*delta.x
            +vec2(-axis.y,axis.x)*min(capMinor,sqrt(max(.01,avg-rad)))*delta.y;
          // Interpolate true 3D world position across each splat's tangent quad for per-pixel caustics & coral polyp relief!
          vec3 viewOff=vec3(pixels*(-v.z)/max(focal,vec2(1.)),0.);
          vReefWorld=p.xyz+transpose(mat3(viewMatrix))*viewOff;
          gl_Position=vec4(clip.xy+2.*pixels*clip.w/viewport,clip.zw);
          vec3 c=texelFetch(entities,at+ivec2(3,0),0).rgb;
          float luma=dot(c,vec3(.299,.587,.114));
          // Preserve vivid coral pigment while rolling off chalky white highlight clipping
          c=mix(vec3(luma),c,1.28)*(.90+.07*smoothstep(.12,.54,luma));
          c=clamp(c/(1.+.28*max(0.,luma-.56)),0.,1.);
          tint=vec4(c,a);
        }`,
      fragmentShader:`
        precision highp float;
        uniform bool photoBaked;
        uniform bool reefWaterEnabled, reefCausticsEnabled;
        uniform float reefTime, reefWaterZ;
        in vec2 delta;in vec4 tint;in vec3 vReefWorld;in vec3 vCamPos;in float vEyeDist;out vec4 outColor;
        ${OCEAN_COLUMN_GLSL}
        ${CAUSTIC_GLSL}
        float reefHash(vec3 p){
          p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);
        }
        float reefNoise3(vec3 p){
          vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          float n00=mix(reefHash(i),reefHash(i+vec3(1,0,0)),f.x);
          float n10=mix(reefHash(i+vec3(0,1,0)),reefHash(i+vec3(1,1,0)),f.x);
          float n01=mix(reefHash(i+vec3(0,0,1)),reefHash(i+vec3(1,0,1)),f.x);
          float n11=mix(reefHash(i+vec3(0,1,1)),reefHash(i+vec3(1,1,1)),f.x);
          return mix(mix(n00,n10,f.y),mix(n01,n11,f.y),f.z);
        }
        void main(){
          float r2=dot(delta,delta);
          float nearDetail=1.-smoothstep(2.8,16.5,vEyeDist);
          vec3 wp=vReefWorld*26.;
          float fw=max(length(fwidth(wp)),.001);
          float bwFine=clamp(1.35/fw,0.,1.);
          float bwMid=clamp(3.8/fw,0.,1.);
          float polyp=(reefNoise3(wp)-.5)*bwFine;
          float corallite=(abs(reefNoise3(vReefWorld*12.5+vec3(1.7,3.1,2.3))-.5)*2.-.48)*bwMid;
          float branch=reefNoise3(vReefWorld*4.6)-.48;
          // Tighter anisotropic Gaussian kernel + calcified coral polyp/branch edge crispness
          float g=exp(-.96*r2)*(1.+nearDetail*(corallite*.26+polyp*.20));
          float a=tint.a<=1. ? clamp(tint.a*g,0.,1.) : 1.-pow(max(0.,1.-clamp(g,0.,1.)),exp((tint.a*tint.a-1.)/2.35));
          if(a<3./255.) discard;
          vec3 col=tint.rgb;
          if(nearDetail>.01){
            float microShade=1.+nearDetail*(polyp*.58+corallite*.42+branch*.28)-.10*nearDetail*smoothstep(.45,1.8,r2);
            col=clamp(col*microShade+nearDetail*max(0.,polyp)*vec3(.048,.055,.040),0.,1.);
          }
          if(reefWaterEnabled){
            // Evaluate caustic sun ribbons per-pixel in world space so corals never turn into uniform white blobs!
            if(reefCausticsEnabled) col=reefWaterLight(col,vReefWorld,vEyeDist,reefTime,reefWaterZ);
            // Photo-baked splats: skip near-field exponential absorption inside reefCaptureRangeM (5.5m)
            if(!photoBaked||vEyeDist>reefCaptureRangeM) col=throughWater(col,vEyeDist,normalize(vReefWorld-vCamPos));
          }
          outColor=vec4(col*a,a);
        }`,
    });
    cloud = new T.Mesh(geometry,material); cloud.frustumCulled=false;
    scene.add(cloud);
    count=n;
  })();

  function render(camera) {
    if (!count || disposed) return false;
    camera.getWorldDirection(forward);
    const ex = camera.position.x, ey = camera.position.y, ez = camera.position.z;
    if (previous.dot(forward) < .9994 || prevEye.distanceToSquared(camera.position) > .12) {
      counts.fill(0);
      for (let i=0; i<count; i++) {
        // Radial perspective distance around the swimmer prevents wide-angle side splats from mis-sorting!
        const dx=centers[3*i]-ex, dy=centers[3*i+1]-ey, dz=centers[3*i+2]-ez;
        const dist=Math.sqrt(dx*dx+dy*dy+dz*dz);
        const k=Math.max(0,Math.min(binCount-1,Math.floor((dist/68)*binCount)));
        bins[i]=k; counts[k]++;
      }
      let running=0;
      for (let i=0; i<binCount; i++) {const n=counts[i];counts[i]=running;running+=n;}
      for (let i=0; i<count; i++) instanceIds[counts[bins[i]]++]=i;
      geometry.attributes.splatIndex.needsUpdate=true;
      previous.copy(forward);
      prevEye.copy(camera.position);
    }
    renderer.getDrawingBufferSize(size);
    const autoClear=renderer.autoClear;
    renderer.autoClear=false;
    renderer.render(scene,camera);
    renderer.autoClear=autoClear;
    return true;
  }
  return {ready,render,get count(){return count;},dispose(){
    disposed=true;geometry?.dispose();texture?.dispose();material?.dispose();
  }};
}
