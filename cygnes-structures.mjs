import {railCrossing} from './cygnes-rouelle.mjs';
import {add,beam,box,clamp,framePoint,lerp,surface,tube} from './ten-trail-scenes-geometry.mjs';
import {field} from './cygnes-field.mjs';
import {statueMesh} from './cygnes-liberty.mjs';
function axis(a,b){
  const run=Math.hypot(b[0]-a[0],b[2]-a[2]);return {run,x:a[0],z:a[2],y:a[1],dx:(b[0]-a[0])/run,dz:(b[2]-a[2])/run,yaw:Math.atan2(b[0]-a[0],b[2]-a[2])};
}
function bridgePoint(f,along,side,h){const p=framePoint(f,side,0,along);p[1]=h;return p;}
function steelRail(b,f,start,end,side,h,postDistance=2.3){
 const p=(s,y)=>bridgePoint(f,s,side,y),count=Math.ceil((end-start)/postDistance);
 for(let i=0;i<=count;i++){const s=start+(end-start)*i/count;beam(b,p(s,h),p(s,h+1.02),.047,.06,0x576560);}
 for(const lift of [.37,.68,1.03])beam(b,p(start,h+lift),p(end,h+lift),.045,.05,0x56615a);
}
function roadCrossing(ctx,from,to,deck,width,metro,center){
 const b=ctx.batch(metro?'Bir-Hakeim · viaduc métropolitain et chaussée':'Grenelle · travées du pont routier',12000),f=axis(from,to);
 const p=(s,t,h)=>bridgePoint(f,s,t,h),midMath=(center[0]-f.x)*f.dx+(center[2]-f.z)*f.dz;
 const draw=(a,z,offset,w,h,col,thick)=>beam(b,p(a,offset,h-thick/2),p(z,offset,h-thick/2),w,thick,col,surface.iron);
 if(metro){
   // The staircase touches the downstream parapet, not the middle of the deck.
   const shift=8.6;
   draw(-20,f.run+20,shift,width,deck-.04,0x777977,.72);
   for(const sign of [-1,1]){
     const side=shift+sign*(width/2-1.35);
     draw(-20,f.run+20,side,2.55,deck+.02,0xb1a99c,.22);
     if(sign===-1){steelRail(b,f,-20,midMath-5,side-1.15,deck);steelRail(b,f,midMath+5,f.run+20,side-1.15,deck);}
     else steelRail(b,f,-20,f.run+20,side+1.15,deck);
   }
   const high=deck+7.8,iron=0x506263;
   draw(-21,f.run+21,shift,9.8,high,iron,1.22);
   for(let s=-5;s<f.run+20;s+=12){
    for(const t of [shift-3.2,shift+3.2]){const a=p(s,t,deck),z=p(s,t,high-1);
     box(b,a,.7,.33,.73,f.yaw,0x727a72,surface.iron);tube(b,add(a,0,.31,0),z,.29,.22,iron,surface.iron,8);
     beam(b,add(z,0,-1.48,0),p(s+2.1,t,high-.94),.18,.23,iron);
     beam(b,add(z,0,-1.48,0),p(s-2.1,t,high-.94),.18,.23,iron);}
   }
   for(const interval of [[-12,midMath-13],[midMath+13,f.run+14]]){const [a,z]=interval;const count=Math.max(1,Math.round((z-a)/47));for(let i=0;i<count;i++){
    const s=a+(z-a)*i/count,e=a+(z-a)*(i+1)/count;
    for(const t of [shift-width/2,shift+width/2]){let last;for(let j=0;j<=9;j++){const u=j/9,y=deck-.83-4.9*(2*u-1)**2,q=p(s+(e-s)*u,t,y);if(last)beam(b,last,q,.64,.6,iron);last=q;}}
    if(i>0)box(b,p(s,shift,25),width+1,deck-26,2.9,f.yaw,0xb2a48f,surface.rock);}}
 }else{
   draw(-20,f.run+20,0,width,deck,0x77787a,.73);
   for(const sign of [-1,1]){
    const walk=sign*(width/2-1.6);
    draw(-20,f.run+20,walk,3.1,deck+.10,0xb2ada4,.22);
    steelRail(b,f,-20,f.run+20,sign*(width/2-.12),deck+.1);
    for(const girder of [.22,.74])draw(-18,f.run+18,sign*width/2*girder,.55,deck-.70,0x68756e,.82);
   }
   for(const s of [midMath-72,midMath+71])box(b,p(s,0,25.6),width-.75,deck-25.7,3.6,f.yaw,0xafa79c,surface.rock);
 }
 return f;
}
export function bridges(ctx,section){
 const start=ctx.route[0];
 roadCrossing(ctx,ctx.geo(2.28662,48.8565442,35.8),ctx.geo(2.2884232,48.8547281,35.8),35.80,17.2,true,start);
 roadCrossing(ctx,ctx.geo(2.2789967,48.8509653,37.5),ctx.geo(2.2812165,48.8495823,37.5),37.5,20.4,false,ctx.geo(2.2800854,48.8502791,37.5));
 railCrossing(ctx,section);
 const stoneSpan=ctx.batch('Iéna · cinq arches devant le Trocadéro',7000);
 const cross=axis(ctx.geo(2.29131701,48.86033296,34.4),ctx.geo(2.29290998,48.85935939,36.3));
 const rp=(s,t,h)=>bridgePoint(cross,s,t,h),deck=s=>34.4+1.9*s/cross.run;
 for(let k=0;k<5;k++){
   const start=k*cross.run/5,end=(k+1)*cross.run/5;
   for(const edge of [-15,15]){let prev;
     for(let j=0;j<=14;j++){
       const u=j/14,s=start+(end-start)*u,h=deck(s),low=h-1.45-4.7*(2*u-1)**2;
       const base=rp(s,edge,low),cap=rp(s,edge,h+.37);
       if(prev)stoneSpan.face(prev[0],base,cap,prev[1],0xb9a990,surface.rock);prev=[base,cap];
     }}
   if(k>0)box(stoneSpan,rp(start,0,25.8),32,deck(start)-25.8,1.85,cross.yaw,0xa89e8c,surface.rock);
 }
 beam(stoneSpan,rp(0,0,34.4),rp(cross.run,0,36.3),30,.24,0xb1a998,surface.paving);
 // From the island tip, the next bridge downstream is Pont Mirabeau.
 const riverSpan=ctx.batch('Mirabeau · arches successives à l’aval',9000);
 const mf=axis(ctx.geo(2.27658481,48.84623096,34.2),ctx.geo(2.27457811,48.84707501,33.9));
 const mid=mf.run/2,ends=[mid-79,mid-46.6,mid+46.6,mid+79],mp=(s,t,y)=>bridgePoint(mf,s,t,y);
 beam(riverSpan,mp(-4,0,34.0),mp(mf.run+4,0,34.0),19.7,.55,0x86978c);
 for(const side of [-9.5,9.5]){
   steelRail(riverSpan,mf,-3,mf.run+3,side,34.3,4);
   for(let i=1;i<ends.length;i++){
     let previous;
     for(let j=0;j<=12;j++){const u=j/12,s=ends[i-1]+(ends[i]-ends[i-1])*u,q=mp(s,side,33.68-4.55*(2*u-1)**2);
       if(previous)beam(riverSpan,previous,q,.57,.54,0x70867a);
       if(j%2===0)beam(riverSpan,q,mp(s,side,33.8),.15,.17,0x70867a);previous=q;}
   }
 }
 for(const s of [ends[1],ends[2]])box(riverSpan,mp(s,0,25.6),21.35,3.8,3.8,mf.yaw,0x9d9b8c,surface.rock);
 const r=ctx.batch('Rampe de Grenelle · voie haute et fitness sous le pont',3100);
 const a=ctx.geo(2.2805509,48.8506163,32.20),z=ctx.geo(2.2800854,48.8502791,37.5),f=axis(a,z);
 for(const t of [-1,1]){
  const y=(s)=>a[1]+(z[1]-a[1])*s/f.run;
  for(let s=0;s<f.run;s+=2.5){const e=Math.min(f.run,s+2.5);const p=(s,n,h)=>bridgePoint(f,s,n,h),t1=t*2.52;
    r.face(p(s,0,y(s)),p(e,0,y(e)),p(e,t1,y(e)),p(s,t1,y(s)),0xb0a99b,surface.paving);
    r.face(p(s,t1,y(s)),p(e,t1,y(e)),p(e,t1,y(e)-.75),p(s,t1,y(s)-.75),0xafab9f,surface.wall);
    beam(r,p(s,t1,y(s)+.95),p(e,t1,y(e)+.95),.066,.074,0x5f665f);beam(r,p(s,t1,y(s)),p(s,t1,y(s)+.95),.036,.047,0x5f665f);}
 }
 // The municipal sport court is beneath the road, beside the through-footway.
 const base=ctx.frame(811);
 for(let j=0;j<3;j++){const p=(u,v,h)=>framePoint(base,5.1+u,.03+h,-4+j*2.6+v);const h=1.4+j*.23;
  for(const side of [0,1.3])tube(r,p(side,0,0),p(side,0,h),.043,.043,0x69756c,surface.iron,7);
  tube(r,p(0,0,h),p(1.3,0,h),.038,.038,0x6e7f74,surface.iron,7);}
}
export function monument(ctx){
 const b=ctx.batch('Pointe de Grenelle · piédestal de la Liberté',6000),o=field.liberty,yaw=-.72;
 const p=(h)=>add(o,0,h,0);
 for(const [h,w,d,l] of [[0,5.4,.38,5.45],[.38,4.95,.28,5.0],[.66,4.55,.35,4.62],[1.01,3.95,2.85,4.05],[3.86,4.21,.20,4.31],[4.06,4.4,.27,4.5],[4.33,3.72,.2,3.84]])box(b,p(h),w,d,l,yaw,0xb1a49b,surface.rock);
 ctx.block(o[0],o[2],2.18);
 const T=ctx.T,buf=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
 const pos=Float32Array.from(new Int16Array(buf(statueMesh.xyz)),x=>x/1500);
 const rgb=new Uint8Array(buf(statueMesh.rgb)),color=new Float32Array(rgb.length),t=new T.Color();
 for(let i=0;i<rgb.length;i+=3){t.setRGB(rgb[i]/255,rgb[i+1]/255,rgb[i+2]/255,T.SRGBColorSpace);color.set([t.r,t.g,t.b],i);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(color,3));g.setIndex(new T.BufferAttribute(new Uint16Array(buf(statueMesh.index)),1));g.computeVertexNormals();
 const mat=new T.MeshBasicMaterial({vertexColors:true});const mesh=new T.Mesh(g,mat);mesh.name='Liberté · adaptation du relevé Luxembourg / 3Dystopia';mesh.position.set(o[0],o[1]+4.53,o[2]);mesh.rotation.y=yaw;
 ctx.resources.push(mat);ctx.cityFading.push(mat);ctx.attach(mesh,6800);
}
