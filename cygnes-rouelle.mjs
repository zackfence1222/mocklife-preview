// Geometry of the island portal follows the walking axis; its two mouths follow
// the skew of the registered railway. The opening and the ground collision share
// this section. Architectural details are an interpretation of the site photographs.
import {add,beam,clamp,colorScale,framePoint,randomSequence,surface,tube} from './ten-trail-scenes-geometry.mjs';
import {field} from './cygnes-field.mjs';
export const mainSpanM=85.7,mainOffsetM=12.5;
const aperture=4.12,halfDeck=5.50,shore=10.45,spring=2.02,rise=1.45,top=5.06;
export function rouelleSection(ctx){
  const f=ctx.frame(field.railStation),poly=field.railBridge,stations=[0];
  let nearest=Infinity,station,skew;
  for(let i=1;i<poly.length;i++){
    const a=poly[i-1],b=poly[i],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);
    const v=clamp(((f.x-a[0])*dx+(f.z-a[2])*dz)/(l*l),0,1),d=Math.hypot(a[0]+v*dx-f.x,a[2]+v*dz-f.z);
    if(d<nearest){nearest=d;station=stations[i-1]+l*v;skew=(dx*f.dx+dz*f.dz)/(dx*f.dz-dz*f.dx);}
    stations.push(stations[i-1]+l);
  }
  const local=(x,z)=>{const dx=x-f.x,dz=z-f.z,t=dx*f.dz-dz*f.dx;return [dx*f.dx+dz*f.dz-skew*t,t];};
  const p=(along,t,h)=>framePoint(f,t,h,along+skew*t);
  function rail(s,side=0,up=0){
    s=clamp(s,0,stations.at(-1));
    let i=1;while(i<stations.length-1&&s>stations[i])i++;
    const a=poly[i-1],b=poly[i],l=stations[i]-stations[i-1],v=(s-stations[i-1])/l;
    return [a[0]+v*(b[0]-a[0])+(b[2]-a[2])*side/l,a[1]+v*(b[1]-a[1])+up,a[2]+v*(b[2]-a[2])-(b[0]-a[0])*side/l];
  }
  function clear(x,z,pad=.28){
    const [s,t]=local(x,z);
    if(Math.abs(s)>halfDeck+pad*(1+Math.abs(skew))||Math.abs(t)>shore+pad)return true;
    return Math.abs(t)<aperture-pad;
  }
  function clipCamera(camera,foot){
    const eye=camera.position,dx=eye.x-foot[0],dy=eye.y-foot[1]-1.55,dz=eye.z-foot[2],len=Math.hypot(dx,dy,dz);
    if(len<.25||len>22||Math.hypot(foot[0]-f.x,foot[2]-f.z)>39)return;
    const inside=(u)=>{
      const [s,t]=local(foot[0]+u*dx,foot[2]+u*dz),h=foot[1]+1.55+dy*u-f.y;
      if(Math.abs(s)>halfDeck+.16||Math.abs(t)>shore+.16||h>top+1.02+.12)return false;
      const freeHeight=spring+rise*Math.sqrt(Math.max(0,1-(Math.abs(t)/aperture)**2));
      return Math.abs(t)>aperture-.13||h>freeHeight-.13;
    };
    const n=Math.ceil(len/.19);
    for(let j=1;j<=n;j++){if(!inside(j/n))continue;
      const t=Math.max(.02,(j-1)/n);eye.set(foot[0]+t*dx,foot[1]+1.55+t*dy,foot[2]+t*dz);camera.updateMatrixWorld();break;}
  }
  function shelterAt(x,z){
    const [s,t]=local(x,z),fade=d=>{const u=clamp(d,0,1);return u*u*(3-2*u);};
    return fade((halfDeck+2.8-Math.abs(s))/3.9)*fade((aperture+1.7-Math.abs(t))/2.1);
  }
  return {f,p,local,clear,clipCamera,shelterAt,rail,station,skew,stations,length:stations.at(-1)};
}
export function railCrossing(ctx,section){
  const {p,rail,station,stations,length}=section;
  const b=ctx.batch('Rouelle · voûte biaise, tablier et arcs en acier',6400);
  const stone=surface.rock,iron=surface.iron;
  const quad=(a,c,d,e,col,k=stone)=>b.face(a,c,d,e,col,k);
  function stoneBlock(a,z,l,r,base,top,color){
    const q=(s,t,y)=>p(s,t,y);
    quad(q(a,l,base),q(a,l,top),q(a,r,top),q(a,r,base),color);
    quad(q(z,l,base),q(z,r,base),q(z,r,top),q(z,l,top),colorScale(color,.89));
    quad(q(a,l,top),q(z,l,top),q(z,r,top),q(a,r,top),color);
    quad(q(a,l,base),q(z,l,base),q(z,l,top),q(a,l,top),colorScale(color,.80));
    quad(q(a,r,base),q(a,r,top),q(z,r,top),q(z,r,base),colorScale(color,.86));
  }
  // Full-depth barrel with ashlar courses, a ring of individual voussoirs, imposts
  // and a perforated stone parapet; no false view through solid abutments.
  const rim=.43;
  for(const sign of [-1,1]){
    const l=sign<0?-shore:aperture,r=sign<0?-aperture:shore;
    stoneBlock(-halfDeck,halfDeck,l,r,-5.95,top,0x8b847a);
    for(const side of [-1,1]){
      const face=side*halfDeck;
      for(let row=0;row<9;row++){
        const y0=row*.53,y1=Math.min(y0+.50,top);
        for(let t=l-(row%2)*.72;t<r;t+=1.42){
          const a=Math.max(l,t+.016),z=Math.min(r,t+1.40);if(z-a<.04)continue;
          const tone=colorScale(row<2?0xada89b:0xbab3a5,.94+.07*(.5+.5*Math.sin(t*4.7+row*23)));
          quad(p(face+side*.028,a,y0),p(face+side*.028,z,y0),p(face+side*.028,z,y1),p(face+side*.028,a,y1),tone);
        }
      }
      for(const [h,dh,w] of [[.16,.19,.11],[1.95,.14,.14],[top-.47,.20,.19],[top-.22,.16,.29]])
        stoneBlock(Math.min(face,face+side*w),Math.max(face,face+side*w),l,r,h,h+dh,0xbab5a8);
    }
  }
  const arch=(angle,expand=0)=>[(aperture+expand)*Math.sin(angle),spring+(rise+expand)*Math.cos(angle)];
  const count=23;
  for(let j=0;j<count;j++){
    const a=-Math.PI/2+j*Math.PI/count,z=a+Math.PI/count,[x,y]=arch(a),[xx,yy]=arch(z);
    for(const h of [-1,1]){
      const face=h*halfDeck;
      quad(p(face,x,y),p(face,xx,yy),p(face,xx,top),p(face,x,top),0xafa99d);
      const [u,v]=arch(a+.005),[u2,v2]=arch(z-.005),[u3,v3]=arch(z-.005,rim),[u4,v4]=arch(a+.005,rim);
      const lip=.08+(j===11?.06:0),h0=face+h*lip;
      quad(p(h0,u,v),p(h0,u2,v2),p(h0,u3,v3),p(h0,u4,v4),colorScale(0xc8c2b3,.92+.09*(.5+.5*Math.sin(j*13.2))));
      quad(p(face,u,v),p(face,u2,v2),p(h0,u2,v2),p(h0,u,v),0x7e7a72);
      quad(p(h0,u4,v4),p(h0,u3,v3),p(face,u3,v3),p(face,u4,v4),0xa8a294);
    }
    for(let k=0;k<6;k++){
      const s=-halfDeck+2*halfDeck*k/6,e=s+2*halfDeck/6;
      const col=colorScale(0x817e77,.79+.19*Math.abs(k-2.5)/2.5+.055*Math.cos(j*2.9+k*11));
      quad(p(s,x,y),p(e,x,y),p(e,xx,yy),p(s,xx,yy),col);
    }
  }
  for(const side of [-1,1]){
    const s=side*halfDeck;
    for(const [dh,start,end] of [[.16,top-.21,top],[.22,top,top+.15],[.19,top+.88,top+1.02]])
      stoneBlock(s-dh,s+dh,-shore,shore,start,end,0xbdb7a9);
    for(let t=-shore+.23;t<shore;t+=.57){
      if(Math.round((t+shore)/.57)%7===0){stoneBlock(s-.19,s+.19,t-.19,t+.19,top+.15,top+.90,0xa7a194);continue;}
      const pt=(h)=>p(s,t,h);
      for(const [y0,y1,r0,r1] of [[.15,.31,.13,.10],[.31,.47,.1,.15],[.47,.74,.15,.070],[.74,.89,.07,.12]])tube(b,pt(top+y0),pt(top+y1),r0,r1,0xb6b0a3,stone,6);
    }
  }
  const deck=(s,t,h)=>rail(s,t,h);
  const girder=(a,z,t,ya,yz,w,d,col)=>beam(b,deck(a,t,ya),deck(z,t,yz),w,d,col,iron);
  // Continuous deck and its underside. No metal face pokes through the masonry.
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],z=stations[i];
    for(const sign of [-1,1]){const t=sign*4.38;
      quad(deck(a,0,-.24),deck(z,0,-.24),deck(z,t,-.24),deck(a,t,-.24),0x78766b,surface.gravel);
      quad(deck(a,0,-.78),deck(z,0,-.78),deck(z,t,-.78),deck(a,t,-.78),0x505e5c,iron);
      if(z<station-12||a>station+12){
        quad(deck(a,t,-.16),deck(z,t,-.16),deck(z,t,-.91),deck(a,t,-.91),0x6d8787,iron);
        girder(a,z,t,.75,.75,.060,.065,0x627b7b);
        for(let s=a;s<z;s+=2.1)beam(b,deck(s,t,-.12),deck(s,t,.75),.045,.05,0x627b7b);
      }
    }
    for(const t of [-2.6,-1.16,.98,2.415])girder(a,z,t,0,0,.075,.12,0x7b807f);
  }
  // Grand bras / Passy: a single 85.7 m *through* arch, distinct from three
  // lower spans on the Grenelle side. The river opening stays readable with no train.
  const west=station+mainOffsetM,far=west+mainSpanM;
  const low=(u)=>-6.05+12.4*(4*u*(1-u)),high=(u)=>low(u)+1.35;
  for(const t of [-4.65,4.65]){
    for(let j=0;j<24;j++){
      const u=j/24,v=(j+1)/24,a=west+mainSpanM*u,z=west+mainSpanM*v;
      girder(a,z,t,low(u),low(v),.40,.41,0x65868a);girder(a,z,t,high(u),high(v),.46,.40,0x839ea1);
      girder(a,z,t,low(u)+.08,high(v)-.06,.19,.16,0x6a898c);
      if(j%2===0)beam(b,deck(a,t,high(u)-.1),deck(a,t,-.65),.22,.24,0x68868a);
      if(j%3===0&&high(u)>5.0)beam(b,deck(a,-4.65,high(u)),deck(a,4.65,high(u)),.24,.20,0x779394);
    }
  }
  function pier(c,r0,r1){
    // Dark waterline and lower wet masonry, then pale courses and a broad bearing.
    const y0=25.8,y1=c[1],height=y1-y0;
    for(const [a,z,scale,col] of [[0,1.18,1.02,0x475b55],[1.18,1.57,1.014,0x707768],[1.57,1.72,1.008,0x9a9b86],[1.72,height-.46,1,0xabaa99],[height-.46,height,1.08,0xb1ab9b]]){
      if(z<=a)continue;const y=y0+a,yy=y0+z;
      tube(b,[c[0],y,c[2]],[c[0],yy,c[2]],(r0+(r1-r0)*a/height)*scale,(r0+(r1-r0)*z/height)*scale,col,stone,10);
    }
  }
  for(const end of [west,far])for(const t of [-3.9,3.9]){
    const c=deck(end,t,-.8);pier(c,2.08,1.51);
  }
  let right=station-12.7;
  for(const len of [28,38,28]){
    const left=right-len;
    for(const t of [-4.15,4.15]){
      for(let j=0;j<9;j++){const u=j/9,v=(j+1)/9,a=left+len*u,z=left+len*v;
        const under=k=>-3.05+1.72*4*k*(1-k);
        girder(a,z,t,under(u),under(v),.28,.31,0x658084);
        girder(a,z,t,under(u),-.58,.12,.14,0x708d8c);
      }
      const c=deck(left,t,-.65);pier(c,1.7,1.26);
    }right=left;
  }
  // Wires/cantilevers are a quiet cue well before the portal, and remain above passing stock.
  let prev;
  for(let s=station-121;s<length;s+=30){if(s<0)continue;
    const mast=deck(s,4.97,-.25),tip=deck(s,4.97,6.88);
    beam(b,mast,tip,.15,.17,0x627779);beam(b,deck(s,4.98,6.62),deck(s,-2.6,5.77),.075,.085,0x617474);
    for(const t of [-1.72,1.70]){
      if(prev!=null)girder(prev,s,t,5.45,5.45,.041,.041,0x505956);
      beam(b,deck(s,t,5.45),deck(s,t,5.96),.032,.032,0x505956);
    }prev=s;
  }
}

// Within the site's open railings, grass, exposed roots and leaf litter mark
// the verge. No collision for loose leaves or the low edging stones.
export function portalVerge(ctx,portal){
  const {f}=portal,b=ctx.batch('Rouelle · bordures usées, herbes et feuilles',220),rng=randomSequence(711841);
  for(const side of [-1,1]){
    for(let s=-36;s<34;s+=1.02){
      const t=side*2.22,shade=.90+.16*rng(),h=(.038+.025*rng())*Math.min(1,(s+37)/6,(35-s)/6);
      const a=framePoint(f,t,h,s),z=framePoint(f,t,h,s+.994);
      beam(b,a,z,.115,h*1.5,colorScale(0x9d9688,shade),surface.rock);
    }
  }
  for(let i=0;i<3300;i++){
    const s=-66+126*rng(),side=rng()<.5?-1:1,t=side*(1.6+8.82*Math.sqrt(rng()));
    if(Math.abs(s-portal.skew*t)<7&&Math.abs(t)>aperture)continue;
    const ground=ctx.frame(field.railStation+s).y-f.y+.022,p=(ds,dt,h)=>framePoint(f,t+dt,h+ground,s+ds);
    if(Math.abs(t)>5.1&&Math.abs(s-portal.skew*t)>6&&rng()<.76){
      const shade=.78+.41*rng(),color=colorScale(rng()<.30?0x968259:0x768257,shade),high=.044+.12*rng();
      for(let j=0;j<6;j++){
        const u=(rng()-.5)*.17,v=(rng()-.5)*.17,w=.009+.01*rng();
        b.triangle(b.vertex(p(u,v,0),color,surface.leaf),b.vertex(p(u+w,v+w*.5,0),color,surface.leaf),b.vertex(p(u+(rng()-.4)*.12,v+(rng()-.4)*.14,high*(.58+.6*rng())),colorScale(color,1.12),surface.leaf));
      }
    }else {
      const a=rng()*6.28,l=.031+rng()*.065,w=l*(.3+.25*rng()),u=Math.sin(a),v=Math.cos(a),col=colorScale(rng()<.5?0x8e7146:0x897b54,.80+.34*rng());
      b.face(p(l*u,l*v,.002),p(w*v,-w*u,.014),p(-l*u,-l*v,.002),p(-w*v,w*u,.009),col,surface.litter);
    }
  }
}
