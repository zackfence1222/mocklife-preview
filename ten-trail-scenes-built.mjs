import {parisPavement} from './ten-trail-scenes-paris-footing.mjs';
import {parisBridgeFrame,parisWaterfront} from './ten-trail-scenes-paris.mjs';
import {localFeatures,mappedWater,parisQuays} from './ten-trail-scenes-sites.mjs';
import {add, beam, box, clamp, colorScale, framePoint, lerp, pathTread, randomSequence, surface, terrainStrip, tube} from './ten-trail-scenes-geometry.mjs';
import {beech, canopy, tuft} from './ten-trail-scenes-flora.mjs';

function roadFrame(a,b){
  const length=Math.hypot(b[0]-a[0],b[2]-a[2]);return {x:a[0],y:a[1],z:a[2],dx:(b[0]-a[0])/length,dz:(b[2]-a[2])/length,yaw:Math.atan2(b[0]-a[0],b[2]-a[2])};
}
function raisedRoute(ctx,halfWidth){
  const support=(x,z)=>ctx.near(x,z).height;
  const cameraGround=(x,z)=>{const n=ctx.near(x,z);return n.distance<=halfWidth(n.station)+.5?Math.max(ctx.sample(x,z),n.height):ctx.sample(x,z);};
  return {elevated:true,support,cameraGround,allows(x,z,padding=.28){const n=ctx.near(x,z);return n.distance<=halfWidth(n.station)-padding;}};
}
export function eiffel(ctx){
  const b=ctx.batch('Eiffel Tower, four legs and open ironwork',30000),o=ctx.geo(2.29450,48.85837,33),c=0x6f675e;
  const yaw=.32,cs=Math.cos(yaw),sn=Math.sin(yaw),p=(x,y,z)=>add(o,x*cs-z*sn,y,x*sn+z*cs);
  const sections=[[0,52,10.5],[20,44,9.4],[56,29,7.1],[82,20,5.9],[116,13.7,4.3],[164,8.7,2.7],[221,5.3,1.7],[276,3.6,1.2]];
  for(const sx of [-1,1])for(const sz of [-1,1])for(let j=1;j<sections.length;j++){
    const [ya,xa,wa]=sections[j-1],[yb,xb,wb]=sections[j];const level=(X,Z,t)=>p(sx*(xa+(xb-xa)*t)+X*(wa+(wb-wa)*t)*.5,ya+(yb-ya)*t,sz*(xa+(xb-xa)*t)+Z*(wa+(wb-wa)*t)*.5);
    for(const [X,Z] of [[-1,-1],[1,-1],[1,1],[-1,1]])beam(b,level(X,Z,0),level(X,Z,1),j<4?1.3:.62,j<4?1.5:.75,c);
    const steps=j>3?4:3;
    for(let i=0;i<steps;i++)for(const [u,v]of [[[1,1],[1,-1]],[[1,1],[-1,1]]]){
      beam(b,level(...u,i/steps),level(...v,(i+1)/steps),j<4?.75:.42,.66,c);
      beam(b,level(...v,i/steps),level(...u,(i+1)/steps),j<4?.75:.42,.66,c);
    }
  }
  for(const [h,w]of [[56,71],[115,40],[274,16]])box(b,p(0,h,0),w,3.1,w,yaw,c,surface.iron);
  for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
    let prev;
    for(let i=0;i<=14;i++){
      const t=i/14,u=(t-.5)*79,v=45-23*((t-.5)*2)**2;
      const q=p(x*39+z*u,v,z*39+x*u);if(prev)beam(b,prev,q,1.5,1.4,c);prev=q;
    }
  }
  tube(b,p(0,273,0),p(0,301,0),5.8,1.5,c,surface.iron,8);tube(b,p(0,299,0),p(0,330,0),1.3,.22,0x8c8a7e,surface.iron,6);
}
export function birHakeim(ctx){
  const rng=randomSequence(84322),b=ctx.batch('Bir-Hakeim viaduct, cast-iron arcades and river parapets',9800);
  const footing=parisPavement(),f=parisBridgeFrame(ctx),district=parisWaterfront(ctx,f,rng,footing),span=ctx.length;
  const columns=[8.35,14.45],upstreamEdge=-1.79,downstreamEdge=24.5;
  function p(s,side,y=0){
    const center=ctx.frame(clamp(s,0,span)),shift=district.project(center.x,center.z)[1];
    const off=side+clamp((7-side)/5.2,0,1)*shift;return district.world(s,off,district.deckAt(s)+y);
  }
  const z0=13,z1=247,iron=0x526363,shade=0x414c51,stone=0xb4aa98;
  // The northeast pavement is the walking surface. The central double colonnade
  // carries metro Line 6 between the two carriageways.
  for(let s=z0;s<z1;s+=4){const e=Math.min(s+4,z1);
    for(const [a,z,y,c,k] of [[upstreamEdge,downstreamEdge,-.15,0x636561,surface.paving],[upstreamEdge,1.72,.005,0x9b9a91,surface.paving],[8.0,14.8,.025,0x8b8e85,surface.paving],[22,downstreamEdge,.005,0x9a9b91,surface.paving],[7.2,15.6,5.93,shade,surface.iron],[7.0,15.8,6.37,0x746f60,surface.iron]]){
      const q=[p(s,a,y),p(e,a,y),p(e,z,y),p(s,z,y)];b.face(...q,c,k);
      if(y<1)footing.quad(...q);
    }
    for(const side of [upstreamEdge,downstreamEdge]){
      footing.barrier(p(s,side),p(e,side),.12);
      beam(b,p(s,side,-.45),p(e,side,-.45),.28,.94,iron);
      for(const y of [.16,.62,1.04])beam(b,p(s,side,y),p(e,side,y),.085,y>1?.12:.058,iron);
      for(let j=0;j<8;j++)tube(b,p(s+j*(e-s)/8,side,.12),p(s+j*(e-s)/8,side,1.04),.023,.023,iron,surface.iron,5);
      box(b,p(s,side,.02),.12,1.14,.14,f.yaw,iron,surface.iron);
    }
    for(const side of [7.15,15.65]){
      beam(b,p(s,side,6.01),p(e,side,6.01),.26,.68,iron);
      beam(b,p(s,side,6.64),p(e,side,6.64),.17,.19,iron);
      beam(b,p(s,side,6.98),p(e,side,6.98),.13,.13,iron);
      beam(b,p(s,side,6.4),p(e,side,7.02),.085,.085,iron);
    }
    beam(b,p(s,7.2,5.81),p(s,15.65,5.81),.22,.32,iron);
  }
  // Retain the track over the Boulevard de Grenelle to the existing viaduct,
  // and to Passy station on the opposite bank. Anchor piers in the rebuilt plaza.
  const junction=ctx.batch('Metro approaches, abutment stones and connected footways',9000);
  for(const [start,end,near,sign]of [[-138,z0,z0,-1],[z1,339,z1,1]]){
    function top(s,t){const blend=clamp((Math.abs(s-near)-7)/26,0,1);return (1-blend)*district.deckAt(s)+blend*district.cityHeight(s,t);}
    function at(s,t,lift){return district.world(s,t,top(s,t)+lift);}
    function rail(s,t,h){const blend=clamp((Math.abs(s-near)-12)/74,0,1),fixed=ctx.frame(clamp(near,0,span)).y+6.28;return district.world(s,t,fixed*(1-blend)+blend*(district.cityHeight(s,11.5)+6.28)+h);}
    for(let s=start;s<end;s+=2){const e=Math.min(s+2,end),pc=(ss,off)=>{const far=Math.min(1,Math.abs(ss-near)/32);const wing=sign<0?Math.max(0,1-Math.abs(ss+9)/33):Math.max(0,1-Math.abs(ss-261)/26);return off+(off<3?-3.7*wing*far:0);};
      for(const [a,z,h,c] of [[-2.55,24.5,-.13,0x70706b],[-2.55,1.72,.018,0xa8a396],[7.9,14.8,.011,0x939289],[22.0,24.65,.011,0xaaa597]]){
        const q=(ss,side)=>at(ss,pc(ss,side),h),corners=[q(s,a),q(e,a),q(e,z),q(s,z)];
        junction.face(...corners,c,surface.paving);footing.quad(...corners);
      }
      junction.face(rail(s,7.05,.09),rail(e,7.05,.09),rail(e,15.75,.09),rail(s,15.75,.09),0x737267,surface.iron);
      for(const t of [7.05,15.75]){beam(junction,rail(s,t,-.47),rail(e,t,-.47),.25,.75,iron);beam(junction,rail(s,t,.72),rail(e,t,.72),.10,.13,iron);}
      if(Math.floor(s/2)%2===0)beam(junction,rail(s,7.05,-.87),rail(s,15.75,-.87),.29,.36,iron);
    }
    for(let s=near+sign*5;sign<0?s>start:s<end;s+=sign*12){
      for(const side of [8.35,14.45]){
        const foot=at(s,side,-.09),top=rail(s,side,-.82);footing.barrier(foot,foot,.27);tube(junction,foot,top,.266,.21,iron,surface.iron,8);
        for(const dir of [-1,1])beam(junction,add(top,0,-.94,0),rail(s+dir*2.1,side,-.58),.14,.17,iron);
      }
    }
    for(const side of [upstreamEdge,downstreamEdge]){
      const signSide=side===upstreamEdge?-1:1,ss=near,atBase=p(ss,side);
      footing.building([[-.74,-.62],[-.74,.62],[.74,.62],[.74,-.62]].map(([ds,dt])=>[atBase[0]+f.dx*ds+f.dz*dt,atBase[2]+f.dz*ds-f.dx*dt]));
      box(junction,add(atBase,0,-4.6,0),1.23,5.88,1.47,f.yaw,0xb6aa95,surface.rock);
      box(junction,add(atBase,0,1.16,0),1.4,.19,1.6,f.yaw,0xb7ae99,surface.rock);
      const wing=[p(ss,side,.98),p(ss+sign*2,side+signSide*.48,.88),p(ss+sign*5,side+signSide*1.5,.67)];
      for(let j=1;j<wing.length;j++){
        const a=wing[j-1],c=wing[j],l=Math.hypot(c[0]-a[0],c[2]-a[2]),nx=(c[2]-a[2])/l*.263,nz=(a[0]-c[0])/l*.263;
        for(const sign of [-1,1]){
          const x=add(a,nx*sign,-.06,nz*sign),z=add(c,nx*sign,-.06,nz*sign);
          junction.face(add(x,0,-2.10,0),x,z,add(z,0,-2.10,0),0xac9e89,surface.rock);
        }
        const e=add(c,nx,-.06,nz),g=add(c,-nx,-.06,-nz);
        junction.face(add(e,0,-2.10,0),e,g,add(g,0,-2.10,0),0xab9d88,surface.rock);
        beam(junction,a,c,.66,.23,0xb6aa96,surface.rock);footing.barrier(a,c,.33);
      }
    }
  }
  const archAt=118;
  for(let s=z0+3;s<z1;s+=11.9){
    const pavilion=Math.abs(s-archAt)<9.5;
    for(const side of columns){
      const base=p(s,side);footing.barrier(base,base,pavilion?.86:.43);
      if(pavilion){box(b,p(s,side,-.05),1.34,5.89,1.25,f.yaw,stone);}
      else{
        for(const [bottom,top,r1,r2]of [[0,.27,.43,.41],[.27,.68,.35,.29],[.68,4.08,.25,.18],[4.08,4.43,.21,.28],[4.43,4.73,.29,.40]])tube(b,p(s,side,bottom),p(s,side,top),r1,r2,iron,surface.iron,10);
        for(const along of [-1,1]){
          let last;
          for(let i=0;i<=6;i++){
            const t=i/6,q=p(s+along*(.12+2.85*t),side,4.36+1.25*(1-(1-t)**2));
            if(last)beam(b,last,q,.16,.19,iron);last=q;
          }
          beam(b,p(s,side,4.63),p(s+along*2.6,side,5.59),.082,.092,iron);
        }
      }
    }
    beam(b,p(s,7.0,5.54),p(s,15.9,5.54),.32,.56,iron);
    tube(b,p(s,11.4,5.58),p(s,11.4,4.87),.025,.023,shade,surface.iron,5);
    tube(b,p(s,11.4,4.68),p(s,11.4,4.87),.21,.067,0xb8b19a,surface.iron,8);
  }
  for(const s of [span*.20,span*.45,span*.69,span*.88]){
    const q=p(s,11.4),foot=25.52;box(b,[q[0],foot,q[2]],29.4,q[1]-.45-foot,3.9,f.yaw,stone,surface.rock);
    for(const side of [upstreamEdge,downstreamEdge])for(const sign of [-1,1]){
      let last;for(let i=0;i<=12;i++){
        const t=i/12,point=p(s+sign*span*.12*t,side,-4.7+4.4*(1-(1-t)**2));if(last)beam(b,last,point,.44,.55,iron);last=point;
      }
    }
  }
  for(let s=21;s<z1-6;s+=31)for(const side of [upstreamEdge,downstreamEdge]){
    const post=p(s,side);footing.barrier(post,post,.10);
    tube(b,p(s,side,0),p(s,side,3.08),.09,.045,iron,surface.iron,8);
    tube(b,p(s,side,3.08),p(s,side,3.62),.11,.21,0xbdb9a8,surface.iron,6);
    tube(b,p(s,side,3.62),p(s,side,3.82),.23,.045,iron,surface.iron,6);
  }
  mappedWater(ctx,26.39,0x667f7d,'Registered Seine shoreline and the Île aux Cygnes');
  const underlay=(x,z)=>{const [s,t]=district.project(x,z);return Math.abs(t)<327?district.cityHeight(s,t):ctx.sample(x,z);};
  parisQuays(ctx,rng,underlay);eiffel(ctx);
  for(const [,ring] of localFeatures(ctx,'buildings'))footing.building(ring);
  return footing.finish(underlay);
}
function goldenGate(ctx){
  const b=ctx.batch('Golden Gate towers, suspension cables, roadway and Fort Point arch',22000);
  const center=ctx.geo(-122.47839,37.81993,0),dx=-.121,dz=-Math.sqrt(1-dx*dx),f={x:center[0],y:0,z:center[2],dx,dz};
  const p=(s,side,h)=>framePoint(f,side,h,s),paint=0xb15e45;
  function deck(s){return 77+8*Math.cos(Math.min(Math.abs(s)/1000,1)*Math.PI*.5);}
  for(const station of [-640,640]){
    for(const sign of [-1,1]){
      const levels=[[2,17,11.5],[70,15.7,10],[132,15.5,8.9],[185,15.15,7.6],[227,14.8,6.6]];
      for(let j=1;j<levels.length;j++){
        const [h0,a0,w0]=levels[j-1],[h1,a1,w1]=levels[j];
        beam(b,p(station,sign*a0,h0),p(station,sign*a1,h1),(w0+w1)/2,14,paint);
      }
      beam(b,p(station,sign*17,-.5),p(station,sign*17,7),15,21,0x958774,surface.wall);
    }
    for(const h of [74,130,172,208,222])beam(b,p(station,-15,h),p(station,15,h),12,h>200?6.5:7.2,paint);
  }
  const cable=s=>{const a=Math.abs(s);return a<=640?95+132*(s/640)**2:227-150*Math.min(1,(a-640)/345)**.82;};
  for(let s=-1030;s<1030;s+=20){const e=Math.min(s+20,1030);
    beam(b,p(s,0,deck(s)),p(e,0,deck(e)),27,3.1,0x7e7569);
    for(const side of [-14.5,14.5]){
      beam(b,p(s,side,deck(s)-5),p(e,side,deck(e)-5),.85,1.25,paint);
      beam(b,p(s,side,deck(s)-5),p(e,side,deck(e)),.72,.74,paint);
      tube(b,p(s,side,cable(s)),p(e,side,cable(e)),1.18,1.18,paint,surface.iron,5);
      if(Math.abs(s)<960)tube(b,p(s,side,deck(s)+1),p(s,side,cable(s)),.37,.37,paint,surface.iron,5);
    }
  }
  // The suspension cables terminate on concrete anchorages. Beyond them real
  // approach spans continue to both surveyed shores. Their final cross sections
  // meet the DEM, including the Marin side where the coarse coast rounds the hill.
  for(const sign of [-1,1]){
    const anchor=985,shore=sign<0?1590:1430;
    const at=distance=>{const q=p(sign*distance,0,0);return Math.max(0,ctx.sample(q[0],q[2]));};
    const roadH=distance=>deck(1000)+(at(shore)+.45-deck(1000))*clamp((distance-anchor)/(shore-anchor),0,1);
    const color=0x9d735b;
    for(const side of [-13.5,13.5]){
      const foot=at(anchor);beam(b,p(sign*anchor,side,foot-.7),p(sign*anchor,side,deck(anchor)-5),15.4,24.5,0x9a8877,surface.wall);
      beam(b,p(sign*(anchor-17),side,deck(anchor)+.8),p(sign*(anchor+14),side,deck(anchor)-8),7.2,7.8,color);
    }
    for(let d=1000;d<shore;d+=45){const e=Math.min(d+45,shore),ha=roadH(d),hz=roadH(e);
      beam(b,p(sign*d,0,ha),p(sign*e,0,hz),26.8,3.1,0x81776a);
      for(const side of [-12.6,12.6]){
        beam(b,p(sign*d,side,ha-4.9),p(sign*e,side,hz-4.9),1.1,1.3,paint);
        beam(b,p(sign*d,side,ha-4.8),p(sign*e,side,hz-.5),.79,.76,paint);
        if((d-1000)%90===0){const q=p(sign*d,side,0);beam(b,p(sign*d,side,Math.max(0,ctx.sample(q[0],q[2]))-1.1),p(sign*d,side,ha-3.2),5.2,6.1,color,surface.wall);}
      }
    }
    if(sign<0)for(const side of [-10.8,10.8]){
      let previous;for(let i=0;i<=16;i++){
        const t=i/16,d=1030+115*t,h=roadH(d)-7.5-31*(2*t-1)**2,q=p(-d,side,h);
        if(previous)beam(b,previous,q,1.7,2,paint);if(i%2===0)beam(b,q,p(-d,side,roadH(d)-2),.9,.95,paint);previous=q;
      }
    }
  }

}
function wharf(ctx){
  const b=ctx.batch('Torpedo Wharf, deck, rail and tidal pilings',4500),start=ctx.route.at(-1);
  function section(a,z,w){beam(b,a,z,w,.42,0x7b7360,surface.plank);
    const ff=roadFrame(a,z),l=Math.hypot(a[0]-z[0],a[2]-z[2]);
    for(const sign of [-1,1]){
      const side=sign*(w*.5-.1);for(const h of [.56,1.13])beam(b,framePoint(ff,side,h),framePoint(ff,side,h,l),.08,.095,0x817d71,surface.plank);
      for(let s=0;s<l;s+=5.7){const q=framePoint(ff,side,.14,s);beam(b,add(q,0,-7,0),add(q,0,1.03,0),.30,.29,0x595950,surface.plank);}
    }
  }
  for(const line of localFeatures(ctx,'pier'))for(let i=1;i<line.length;i++){
    const point=([x,z])=>[x,Math.max(2.45,start[1])-.19,z];
    section(point(line[i-1]),point(line[i]),6.4);
  }
}
export function crissy(ctx){
  const rng=randomSequence(88412),near=ctx.batch('Shoreline grasses, shore debris and the Warming Hut',1500);
  pathTread(ctx,{width:4.3,color:0xad9c83,kind:surface.gravel,fray:.19});
  goldenGate(ctx);wharf(ctx);mappedWater(ctx,.12,0x547e89,'Mapped San Francisco Bay shore');
  const hut=ctx.geo(-122.47070,37.80824),f=ctx.frame(ctx.length*.76);hut[1]=ctx.sample(hut[0],hut[2]);
  box(near,hut,10.6,4.1,17,.18,0xd6cfc0);const hf={x:hut[0],z:hut[2],y:hut[1],dx:Math.sin(.18),dz:Math.cos(.18)};
  for(const sign of [-1,1]){
    near.face(framePoint(hf,sign*5.7,4.0,-9),framePoint(hf,0,7.0,-9),framePoint(hf,0,7.0,9),framePoint(hf,sign*5.7,4.0,9),0x8d7461,surface.plank);
    for(let i=-6;i<=6;i+=3)box(near,framePoint(hf,sign*5.35,1.35,i),.16,1.65,1.05,.18,0x677270);
  }
  for(let i=0;i<Math.min(1500,ctx.length*2.3);i++){
    const s=rng()*ctx.length,sign=rng()>.44?1:-1,off=sign*(2.6+rng()**1.5*15);const q=ctx.survey(s,off);
    if(q[1]<.95)continue;
    tuft(near,q,.15+rng()*.43,rng,i%3?0x96945c:0x98905d,7);
  }
  for(let i=0;i<16;i++){
    const s=(i+.2+rng()*.5)*ctx.length/16,p=ctx.survey(s,-2.8-rng()*4.7);if(p[1]<.44)continue;
    const end=add(p,f.dx*(.8+rng()*1.8),.05,f.dz*(.8+rng()*1.8));tube(near,p,end,.12,.065,0x928675,surface.bark,6);
  }
  const foliage=canopy(ctx,true);
  for(let i=0;i<19;i++){const s=ctx.length*(.43+rng()*.56),side=15+rng()**.8*40,p=ctx.survey(s,side);if(p[1]>.9)beech(ctx,foliage,p,6+rng()*5,rng);}foliage.finish();
  return {allows(x,z){return ctx.sample(x,z)>.48||ctx.near(x,z).distance<1.0;}};
}
export function slattedDeck(ctx,{start=0,end=ctx.length,halfWidth=()=>1.14,top=s=>ctx.frame(s).y,color=0x9d9281,curb=true,spacing=.19,name='Raised timber tread and joists'}={}){
  const b=ctx.batch(name,2800),count=Math.ceil((end-start)/spacing),rng=randomSequence(2303);
  const pt=(s,t,y=0)=>{const p=framePoint(ctx.frame(s),t);p[1]=top(s)+y;return p;};
  for(let i=0;i<count;i++){
    const a=start+(end-start)*i/count,z=start+(end-start)*(i+1)/count,m=(a+z)/2,w=halfWidth(m);
    b.face(pt(a,-w,-.006),pt(z,-w,-.006),pt(z,w,-.006),pt(a,w,-.006),0x5f5a50,surface.plank);
    const y=(i%7)*.49,uv=[[0,y],[0,y+.17],[2*w,y+.17],[2*w,y]];
    b.face(pt(a+.005,-w),pt(z-.005,-w),pt(z-.005,w),pt(a+.005,w),colorScale(color,.91+rng()*.16),surface.plank,uv);
  }
  for(let s=start;s<end;s+=1.7){const e=Math.min(end,s+1.7);
    for(const sign of [-1,1]){
      const a=sign*(halfWidth(s)-.055),z=sign*(halfWidth(e)-.055);
      beam(b,pt(s,a,-.16),pt(e,z,-.16),.13,.28,colorScale(color,.65),surface.plank);
      if(curb)beam(b,pt(s,a,.082),pt(e,z,.082),.13,.15,colorScale(color,.81),surface.plank);
    }
  }
  for(let s=start+.2;s<end;s+=2.6){
    const w=halfWidth(s),leftQ=pt(s,-(w-.20),-.06),rightQ=pt(s,(w-.20),-.06);
    beam(b,pt(s,-(w-.10),-.15),pt(s,(w-.10),-.15),.14,.16,colorScale(color,.62),surface.plank);
    for(const q of [leftQ,rightQ]){
      const floor=ctx.sample(q[0],q[2]);
      beam(b,[q[0],Math.min(q[1]-.75,floor-.45),q[2]],q,.19,.20,colorScale(color,.58),surface.plank);
    }
  }
}
export function whiteSands(ctx){
  const rng=randomSequence(87933),b=ctx.batch('Shade canopy, seating and gypsum basin vegetation',2800),shelter=ctx.length*.5;
  // Widen the visible deck through bends. Adjacent planks share the same
  // centreline station and tangent, so the kerbs and lateral limits agree.
  const turns=[];
  for(let i=1;i<ctx.route.length-1;i++){
    const [a,b,c]=ctx.route.slice(i-1,i+2),x=b[0]-a[0],z=b[2]-a[2],xx=c[0]-b[0],zz=c[2]-b[2];
    if(Math.abs(Math.atan2(x*zz-xx*z,x*xx+z*zz))>.17)turns.push(b[3]);
  }
  const halfWidth=s=>{
    if(Math.abs(s-shelter)<4.8||s>ctx.length-5)return 2.22;
    let widening=0;for(const at of turns)widening=Math.max(widening,.28*clamp(1-Math.abs(s-at)/5.5,0,1));
    return 1.18+widening;
  };
  slattedDeck(ctx,{start:-.8,end:ctx.length+.65,halfWidth,color:0x928377});
  const f=ctx.frame(shelter),pos=(t,h,s)=>framePoint(f,t,h,s);
  for(const d of [-3.0,3.0])for(const side of [-1.8,1.8]){
    const topPost=pos(side,2.52,d),floor=ctx.sample(topPost[0],topPost[2]);
    beam(b,[topPost[0],Math.min(pos(side,-.65,d)[1],floor-.40),topPost[2]],topPost,.17,.18,0x888b82);
    beam(b,pos(side,1.91,d),pos(side*.59,2.62,d),.082,.092,0x85867b);
  }
  for(const side of [-1,1]){
    b.face(pos(side*2.29,2.53,-3.73),pos(0,3.18,-3.73),pos(0,3.18,3.73),pos(side*2.29,2.53,3.73),0xb8b6a5,surface.iron);
    beam(b,pos(side*2.29,2.53,-3.72),pos(side*2.29,2.53,3.72),.10,.14,0x8e8c7d);
    beam(b,pos(side*1.64,.44,-2.1),pos(side*1.64,.44,2.1),.36,.085,0x9d8d76,surface.plank);
    beam(b,pos(side*1.83,.74,-2.1),pos(side*1.83,.74,2.1),.085,.17,0x9d8d76,surface.plank);
  }
  // Light-colored gypsum surrounds the accessible walk. Blend outside the
  // interdune footprint by keeping this fine material on the actual DEM relief.
  terrainStrip(ctx,{name:'Wind-rippled gypsum between the dunes',start:-30,end:ctx.length+38,step:3.2,offsets:[-54,-42,-32,-19,-11,-6,-2,0,2,6,11,19,32,42,54],fade:(s,t)=>clamp(Math.min((s+30)/26,(ctx.length+38-s)/32,(54-Math.abs(t))/24),0,1),point:(s,t)=>ctx.survey(s,t,.068),color:(s,t)=>colorScale(0xe2dfd0,.98+.025*Math.sin(s*.033+t*.17)),kind:surface.gypsum});
  const flora=ctx.batch('Yucca rosettes, old flower stalks and interdune grasses',750);
  for(let i=0;i<Math.min(1300,ctx.length*3.4);i++){
    const s=-5+rng()*(ctx.length+10),side=(rng()<.5?-1:1)*(2.6+Math.pow(rng(),.75)*32),p=ctx.survey(s,side,.036);
    const cluster=.5+.25*Math.sin(s*.079+side*.21)+.25*Math.sin(s*.11-side*.19);if(rng()>cluster*.85)continue;
    if(i%13===0){const h=.64+rng()*.62;tuft(flora,p,h,rng,0x839275,27,true);
      if(rng()>.52){const top=add(p,0,h*2.1,0);tube(flora,p,top,.036,.015,0x887a58,surface.bark,5);for(let j=0;j<7;j++){const q=lerp(p,top,.72+j*.035);tube(flora,q,add(q,Math.cos(j*2.4)*.13,.077,Math.sin(j*2.4)*.13),.028,.018,0xb6a77a,surface.earth,5);}}
    }else tuft(flora,p,.12+rng()*.39,rng,i%3?0xa79e70:0x90966b,8);
  }
  return raisedRoute(ctx,halfWidth);
}
