// Small static ground lightmap from registered tree roots/heights. Stored only
// in memory; the field shader also applies the skew shadow to the water below.
import {clamp,randomSequence} from './ten-trail-scenes-geometry.mjs';
import {field} from './cygnes-field.mjs';
import {mainSpanM,mainOffsetM} from './cygnes-rouelle.mjs';
export function rouelleLight(ctx,portal){
  const {T}=ctx,{f,skew}=portal,W=192,H=768,half=16,reach=78,c=document.createElement('canvas');
  c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,W,H);
  const uv=(t,s)=>[(.5+t/(2*half))*W,(.5+s/(2*reach))*H];
  const disk=(x,y,rx,ry,a,alpha)=>{g.fillStyle='rgba(31,31,31,'+alpha+')';g.beginPath();g.ellipse(x,y,rx,ry,a,0,2*Math.PI);g.fill();};
  for(const [x,z,h,,sp,inside] of field.trees){
    if(!inside)continue;
    const t=(x-f.x)*f.dz-(z-f.z)*f.dx,s=(x-f.x)*f.dx+(z-f.z)*f.dz;
    if(Math.abs(s)>reach+15)continue;
    const rand=randomSequence(9117+Math.round(x*29+z*73)),r=clamp(h*(sp==='Peuplier'?.17:.245),1.1,5.2);
    const [x0,y0]=uv(t,s),[tx,ty]=uv(t-h*.20,s+h*.26);
    g.strokeStyle='rgba(46,46,46,.60)';g.lineCap='round';g.lineWidth=clamp(h*.11,1,2.9);
    g.beginPath();g.moveTo(x0,y0);g.lineTo(tx,ty);g.stroke();
    for(let j=0;j<58;j++){
      const ph=rand()*6.283,rad=Math.sqrt(rand())*r,px=t-h*.22+Math.cos(ph)*rad,pz=s+h*.32+Math.sin(ph)*rad;
      const [lx,ly]=uv(px,pz);const radius=r*(.036+.13*rand())+.07;
      disk(lx,ly,radius*W/(2*half),radius*(.52+rand()*.7)*H/(2*reach),rand()*3.14,.2+.42*rand());
    }
  }
  const tex=new T.CanvasTexture(c);tex.flipY=false;tex.anisotropy=2;ctx.resources.push(tex);
  const mat=ctx.material,ends=[portal.rail(portal.station+mainOffsetM),portal.rail(portal.station+mainOffsetM+mainSpanM)];
  mat.uniforms.rouelleWestEnds={value:new T.Vector4(ends[0][0],ends[0][2],ends[1][0],ends[1][2])};
  mat.uniforms.rouelleWestLevels={value:new T.Vector2(ends[0][1],ends[1][1])};
  mat.uniforms.rouelleGroundLight={value:tex};mat.uniforms.rouelleFrame={value:new T.Vector4(f.x,f.z,f.dx,f.dz)};
  mat.uniforms.rouelleSkew={value:skew};
  mat.fragmentShader=mat.fragmentShader.replace('uniform float cityWeight;',`uniform float cityWeight;
    uniform vec4 rouelleWestEnds; uniform vec2 rouelleWestLevels; uniform sampler2D rouelleGroundLight; uniform vec4 rouelleFrame; uniform float rouelleSkew;`).replace('c*=light*(1.+grain+.08*broad);',`
    vec2 delta=p.xz-rouelleFrame.xy,dir=rouelleFrame.zw;
    float s=dot(delta,dir),t=dot(delta,vec2(dir.y,-dir.x));
    if(abs(s)<82. && abs(t)<16. && n.y*n.y>.45 && p.y>31.6 && p.y<32.6 && (abs(k-13.)<.25 || abs(k-10.)<.25)){
      float amt=(1.-smoothstep(60.,78.,abs(s)))*(1.-smoothstep(11.1,15.9,abs(t)));
      float canopy=texture2D(rouelleGroundLight,vec2(.5+t/32.,.5+s/156.)).r;
      float reach=1.-smoothstep(5.4,6.4,abs(s-rouelleSkew*t-1.55));
      float ambient=1.-smoothstep(5.0,10.3,abs(s-rouelleSkew*t));
      float cut=1.-smoothstep(0.04,.18,abs(abs(t)-2.17));
      float verge=smoothstep(4.8,6.3,abs(t)+broad*.60);
      c=mix(c,c*vec3(.74,.74,.64),amt*verge);
      c=mix(c,c*vec3(.67,.72,.76),amt*(1.-canopy));
      c=mix(c,c*vec3(.44,.50,.55),amt*max(reach,ambient*.60));
      c*=1.-amt*cut*.10;
    }
    float crossAxis=s-rouelleSkew*t;
    if(abs(k-1.)<.25 && abs(crossAxis)<6.2 && abs(t)<10.8 && p.y>31.7 && p.y<38.4){
      // Darker near the springing, mineral runoff below the cornice and
      // rain streaks descending from individual balustrade openings.
      float y=p.y-32.062;
      float sill=1.-smoothstep(.00,.86,y+band(p.xz*2.1)*.26);
      float streak=smoothstep(.45,.74,noise(vec2(t*3.7,y*.18)));
      float recess=1.-smoothstep(4.2,5.65,abs(crossAxis));
      float soot=clamp(recess*(.37+.14*streak)+sill*.22+
        (1.-smoothstep(.0,1.30,abs(y-4.72)))*streak*.28,0.,.65);
      c*=mix(vec3(1.),vec3(.48,.52,.54),soot);
      if(abs(t)<=4.13 && abs(crossAxis)<5.47 && y>1.94 && n.y*n.y>.12){
        float ring=asin(clamp(t/4.12,-1.,1.))*3.30;
        vec2 bUV=vec2(crossAxis,ring);float course=floor(bUV.y/.28);
        vec2 cell=fract(vec2(bUV.x/.62+course*.5,bUV.y/.28));
        vec2 edge=min(cell,1.-cell)*vec2(.62,.28);
        float joint=1.-smoothstep(.004,.018,min(edge.x,edge.y));
        float brick=hash(vec2(floor(bUV.x/.62+course*.5),course))-.5;
        float falloff=1.-smoothstep(12.,32.,d);
        c*=1.+falloff*(.13*brick-.21*joint);
      }
      if(abs(t)>4.09 && abs(t)<4.15 && abs(crossAxis)<5.47 && y<2.04){
        float row=floor(y/.47),x=crossAxis+row*.52;
        float seam=min(min(fract(y/.47),1.-fract(y/.47))*.47,min(fract(x/1.10),1.-fract(x/1.10))*1.10);
        c*=.80+.20*smoothstep(.01,.032,seam);
      }
    }
    if(abs(k-7.)<.25 && abs(t)>8. && abs(t)<115. && abs(s)<100.){
      float along=s-rouelleSkew*t;
      float rip=.48*sin(dot(p.xz,vec2(1.06,2.32))+seconds*.89)+.35*sin(p.z*4.7-seconds*.83);
      float shade=(1.-smoothstep(3.4,7.8,abs(along-2.5+rip)))*(1.-smoothstep(65.,115.,abs(t)));
      c*=mix(vec3(1.),vec3(.64,.70,.73),shade*.78);
      // Reflect the silhouette at its registered vertical plane. This is
      // analytic, not a second render of the city; it moves with the eye.
      vec2 ends=rouelleWestEnds.xy,span=rouelleWestEnds.zw-ends,ax=normalize(span),nx=vec2(ax.y,-ax.x);
      vec3 rd=reflect(normalize(p-cameraPosition),vec3(0.,1.,0.));
      float den=dot(rd.xz,nx);
      if(abs(den)>.022){
        float travel=dot(ends-p.xz,nx)/den;
        vec3 hit=p+rd*travel;
        float u=dot(hit.xz-ends,ax)/length(span),under=-6.05+12.4*4.*u*(1.-u);
        float deck=mix(rouelleWestLevels.x,rouelleWestLevels.y,u),h=hit.y-deck+rip*.32;
        if(travel>0. && u>-.04 && u<1.04){
          float piers=1.-smoothstep(1.2,2.2,min(abs(u),abs(u-1.))*length(span));
          piers*=1.-smoothstep(-.9,-.45,h);
          float arc=(1.-smoothstep(-.06,.30,abs(h-under-.65)-.82))*(1.-step(1.,abs(2.*u-1.)));
          float beamLine=1.-smoothstep(.25,.59,abs(h+.61));
          c=mix(c,vec3(.31,.37,.36),max(piers*.48,max(arc,beamLine)*.40)*(.80+.20*rip));
        }
      }
    }
    c*=light*(1.+grain+.08*broad);`);
}
