import {add, boulder, colorScale, lerp, randomSequence, surface, tube} from './ten-trail-scenes-geometry.mjs';

const TAU=Math.PI*2;
// A transparent branch print, grown from stems and individual leaflets. Only
// branch cards use this print; trunks, roots, fallen wood and understory have volume.
function branchTexture(T, broadLeaf){
  const w=160, canvas=document.createElement('canvas');canvas.width=canvas.height=w;
  const g=canvas.getContext('2d'),random=randomSequence(broadLeaf?14587:77651);
  function line(x,y,xx,yy,color,width){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();}
  function leaf(x,y,s,angle){
    const lum=52+Math.floor(random()*61),c=broadLeaf?[lum*.69,lum,lum*.53]:[lum*.68,lum*.96,lum*.69];
    g.fillStyle='rgb('+c.map(Math.round).join(',')+')';g.beginPath();g.ellipse(x,y,s,s*(broadLeaf?.43:.21),angle,0,TAU);g.fill();
  }
  g.lineCap='round';line(80,159,79,6,'#574e34',2.3);
  for(let j=0;j<28;j++){
    const f=j/28,stemY=151-f*135;
    for(const sign of [-1,1]){
      const l=(14+56*Math.sin(Math.PI*(.18+.79*f))**.72)*(1-f*.51)*(.78+.24*random());
      const tipX=80+sign*l,tipY=stemY-11-random()*22;
      line(80,stemY,tipX,tipY,'#48553a',1.5);
      for(let i=1;i<14;i++){
        const u=i/14,cx=80+(tipX-80)*u,cy=stemY+(tipY-stemY)*u;
        for(const dir of [-1,1]){
          const tx=cx+sign*(3+random()*4),ty=cy+dir*(3+8*(1-u))-.8;
          line(cx,cy,tx,ty,'#475c3c',1.1);
          if(broadLeaf){leaf(tx,ty,2.7+random()*3.1,sign*dir*.54);}
          else for(let m=0;m<4;m++){
            const t=m/3;leaf(cx+(tx-cx)*t+sign*1.2,cy+(ty-cy)*t-.5,1.5+random()*2,dir*sign*.85);
          }
        }
      }
    }
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;return texture;
}
export function canopy(ctx,broadLeaf=false){
  const positions=[],uvs=[],tints=[],inds=[];
  function spray(start,end,width,roll=.13,brightness=1){
    const dx=end[0]-start[0],dz=end[2]-start[2],len=Math.hypot(dx,dz)||1;
    const u=[dz/len*width,roll*width,-dx/len*width],p=positions.length/3;
    for(const [anchor,sign,v] of [[start,-1,0],[start,1,0],[end,1,1],[end,-1,1]]){
      positions.push(...anchor.map((n,i)=>n+u[i]*sign));uvs.push(sign<0?0:1,v);tints.push(brightness,brightness*(broadLeaf?1:.99),brightness*(broadLeaf?.94:1));
    }
    inds.push(p,p+1,p+3,p+1,p+2,p+3);
  }
  function finish(){
    if(!inds.length)return;
    const T=ctx.T,texture=branchTexture(T,broadLeaf),geo=new T.BufferGeometry();
    for(const [key,data,size]of [['position',positions,3],['uv',uvs,2],['color',tints,3]])geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
    geo.setIndex(inds);geo.computeBoundingSphere();
    const mat=new T.MeshBasicMaterial({map:texture,vertexColors:true,alphaTest:.26,side:T.DoubleSide,alphaToCoverage:true});
    const mesh=new T.Mesh(geo,mat);mesh.name=broadLeaf?'Southern beech leaf canopy':'Evergreen boughs and galleries';
    ctx.resources.push(texture,mat);ctx.attach(mesh,2900);
  }
  return {spray,finish};
}
function colorMix(a,b,t){
  const u=Math.max(0,Math.min(1,t));
  const r=Math.round((a>>16&255)*(1-u)+(b>>16&255)*u);
  const g=Math.round((a>>8&255)*(1-u)+(b>>8&255)*u);
  const bl=Math.round((a&255)*(1-u)+(b&255)*u);
  return (r<<16)|(g<<8)|bl;
}
function barkTrunk(batch,p,r,h,rand,red,sample){
  const sides=red?20:12,base=red?0x6e4e3f:0x685b4c,phase=rand()*TAU;
  const waves=Array.from({length:sides},()=>.82+rand()*.32),previous=[];
  const rings=[[0,red?1.44:1.28],[.015,red?1.24:1.14],[.040,red?1.05:.95],[.090,red?.88:.84],[.24,.69],[.52,.50],[.77,.29],[.97,.04]];
  const leanX=(rand()-.5)*h*.065,leanZ=(rand()-.5)*h*.065;
  const buttressLobes=red?5+Math.floor(rand()*3):4;
  for(const [level,scale] of rings){
    const row=[];
    const buttressWeight=Math.max(0,1-level/.11);
    const slopeFollow=Math.pow(Math.max(0,1-level/.11),1.55);
    for(let i=0;i<=sides;i++){
      const j=i%sides,angle=phase+TAU*i/sides;
      const flute=1+buttressWeight*(red?.24:.14)*Math.sin(angle*buttressLobes+phase*.7);
      const rad=r*scale*flute*(1+(waves[j]-1)*(1-level*.6));
      const wx=p[0]+level*leanX+Math.cos(angle)*rad;
      const wz=p[2]+level*leanZ+Math.sin(angle)*rad;
      const localGround=sample?sample(wx,wz):p[1];
      const groundDelta=Number.isFinite(localGround)?Math.min(1.35,Math.max(-1.65,localGround-p[1])):0;
      const collarSink=level===0?-.24:level<.022?-.05:0;
      const wy=p[1]+groundDelta*slopeFollow+h*level+collarSink;
      const collarAO=.74+.26*Math.min(1,level/.050);
      const rawBark=colorScale(base,(.80+waves[j]*.22)*collarAO*(.88+.12*(i%2)));
      const mossMix=red&&level<.020?(.26*(1-level/.020)):0;
      const c=mossMix>.005?colorMix(rawBark,colorScale(0x4b4b35,.88+waves[j]*.18),mossMix):rawBark;
      row.push(batch.vertex([wx,wy,wz],c,surface.bark,TAU*r*i/sides,h*level));
    }
    if(previous.length)for(let i=0;i<sides;i++)batch.quad(previous[i],row[i],row[i+1],previous[i+1]);
    previous.splice(0,previous.length,...row);
  }
  if(red)for(let j=0;j<8;j++){
    const a=phase+j*TAU/8+(rand()-.5)*.42,l=r*(1.18+rand()*.75);
    const liftSeed=rand();
    if(j%2===1)continue;
    const startR=r*.68,startX=p[0]+Math.cos(a)*startR,startZ=p[2]+Math.sin(a)*startR;
    const g0=sample?sample(startX,startZ):p[1];
    const tipX=p[0]+Math.cos(a)*l,tipZ=p[2]+Math.sin(a)*l,gTip=sample?sample(tipX,tipZ):p[1];
    // Skip surface root lobes pointing into steep uphill banks so roots never protrude upward into air
    if(!Number.isFinite(g0)||!Number.isFinite(gTip)||gTip>g0+r*.18)continue;
    const rootCol=colorMix(base,0x524536,.32);
    let prevPt=[startX,g0+r*(.24+liftSeed*.12),startZ],prevRad=r*.23;
    for(const u of [.36,.70,1.0]){
      const rr=startR+(l-startR)*u,rx=p[0]+Math.cos(a)*rr,rz=p[2]+Math.sin(a)*rr;
      const rg=sample?sample(rx,rz):p[1];
      const nextRad=r*(.23*(1-u)+.048*u);
      const ry=Math.min(prevPt[1]-.02,rg+r*.20*Math.pow(1-u,1.7)-(u===1?.07:0));
      const nextPt=[rx,ry,rz];
      tube(batch,prevPt,nextPt,prevRad,nextRad,rootCol,surface.bark,6);
      prevPt=nextPt;prevRad=nextRad;
    }
  }
  return [leanX,leanZ];
}
export function evergreen(ctx,foliage,p,{radius,height,redwood=false,detail=true},rand){
  const batch=ctx.batch('Trunks, flare and exposed roots',3000),lean=barkTrunk(batch,p,radius,height,rand,redwood,ctx.sample);
  if(detail&&ctx.cameraTimber){const at=t=>add(p,lean[0]*t,height*t,lean[1]*t);
    ctx.cameraTimber(at(0),at(.09),radius*1.40);ctx.cameraTimber(at(.09),at(.48),radius*.88);ctx.cameraTimber(at(.48),at(.90),radius*.53);}
  const tiers=detail?(redwood?8:8):5,low=redwood?.48:.19,branches=detail?6:4;
  const crown=height*(redwood?.12:.21)*(.82+rand()*.34),phase=rand()*TAU;
  for(let j=0;j<tiers;j++){
    const t=j/tiers,level=low+(1-low)*t;const origin=add(p,lean[0]*level,height*level,lean[1]*level);
    for(let i=0;i<branches;i++){
      const a=phase+i*TAU/branches+j*2.37+rand()*.55;
      const span=crown*(1-t*.84)*(.69+rand()*.51),tail=add(origin,Math.cos(a)*span,-span*(.07+rand()*.39),Math.sin(a)*span);
      const rise=add(origin,0,span*.18,0);const center=lerp(rise,tail,.55);center[1]-=span*.12;
      if(detail&&j<3)tube(batch,origin,center,radius*.14,radius*.037,0x695e4f,surface.bark,5);
      const brightness=(.78+t*.39)*(.88+rand()*.24);
      foliage.spray(rise,tail,span*(redwood?.34:.43),(rand()-.5)*1.2,brightness);
      foliage.spray(center,add(tail,Math.sin(a)*span*.14,-span*.17,-Math.cos(a)*span*.14),span*.27,(rand()-.5)*1.5,brightness*.92);
    }
  }
  if(detail&&redwood)for(let j=0;j<5;j++){
    const a=rand()*TAU,y=.12+rand()*.33,l=radius*(1.1+rand()*1.25),zero=add(p,lean[0]*y,height*y,lean[1]*y);
    tube(batch,zero,add(zero,Math.cos(a)*l,l*.28,Math.sin(a)*l),radius*.145,radius*.03,0x635141,surface.bark,5);
  }
}
export function beech(ctx,foliage,p,height,rand){
  const b=ctx.batch('Branches, windward boughs and bark',1400),r=height*(.026+rand()*.019);
  const lean=[(rand()-.55)*height*.35,(rand()-.55)*height*.32];
  const turn=add(p,lean[0]*.36,height*.42,lean[1]*.36);tube(b,add(p,0,-.30,0),turn,r,r*.68,0x6c6a58,surface.bark,8);
  if(ctx.cameraTimber){ctx.cameraTimber(p,turn,r*1.05);ctx.cameraTimber(turn,add(p,lean[0],height,lean[1]),r*.65);}
  const phase=rand()*TAU;
  for(let j=0;j<6;j++){
    const a=phase+j*2.4,l=height*(.21+rand()*.18);const tip=add(turn,lean[0]+Math.cos(a)*l,height*(.22+rand()*.31),lean[1]+Math.sin(a)*l);
    const elbow=lerp(turn,tip,.47);elbow[1]-=height*.07;tube(b,turn,elbow,r*.50,r*.28,0x706c5d,surface.bark,5);
    tube(b,elbow,tip,r*.28,r*.055,0x716c61,surface.bark,5);
    for(let k=0;k<6;k++){
      const ang=a+k*1.92,span=height*(.17+rand()*.095);
      foliage.spray(lerp(elbow,tip,.72+rand()*.28),add(tip,Math.cos(ang)*span,span*(rand()-.23),Math.sin(ang)*span),span*.57,(rand()-.5)*1.1,.86+rand()*.27);
    }
  }
}
export function fern(batch,p,h,rand,col=0x50643b){
  const phase=rand()*TAU;
  for(let j=0;j<8;j++){
    const a=phase+j*2.399,span=h*(.74+rand()*.46),dx=Math.cos(a),dz=Math.sin(a);
    const onStem=t=>add(p,dx*span*t,h*(.12+Math.sin(t*Math.PI*.84))*.82,dz*span*t);
    for(let i=1;i<9;i++){
      const t=i/10,mid=onStem(t),end=onStem(t+.10),width=span*Math.sin(t*Math.PI)*.18;
      for(const sign of [-1,1]){
        const l=add(mid,dz*width*sign+dx*span*.10,h*.025,-dx*width*sign+dz*span*.10);
        const id=batch.vertex(mid,colorScale(col,.77),surface.leaf),side=batch.vertex(l,colorScale(col,1.13),surface.leaf),tip=batch.vertex(end,col,surface.leaf);
        batch.triangle(id,side,tip);
      }
    }
  }
}
export function tuft(batch,p,height,rand,color,blades=13,stiff=false){
  const phase=rand()*TAU;
  for(let i=0;i<blades;i++){
    const a=phase+i*2.399+rand()*.5,dx=Math.cos(a),dz=Math.sin(a),h=height*(.48+rand()*.62);
    const w=h*(stiff?.053:.028),span=h*(stiff?.72:.51)*(.30+rand());
    const base=add(p,dx*height*.09,-.012,dz*height*.09),mid=add(base,dx*span*.42,h*.68,dz*span*.42);
    const c=colorScale(color,.79+rand()*.28),baseColor=colorScale(c,.73),tip=add(base,dx*span,h*(stiff?.91:.88),dz*span);
    const v0=batch.vertex(add(base,dz*w,0,-dx*w),baseColor,surface.leaf),v1=batch.vertex(add(base,-dz*w,0,dx*w),baseColor,surface.leaf);
    const v2=batch.vertex(add(mid,-dz*w*.65,0,dx*w*.65),c,surface.leaf),v3=batch.vertex(add(mid,dz*w*.65,0,-dx*w*.65),colorScale(c,1.12),surface.leaf),v4=batch.vertex(tip,colorScale(c,1.17),surface.leaf);
    batch.quad(v0,v1,v2,v3);batch.triangle(v2,v4,v3);
  }
}
export function snag(ctx,start,tip,radius,rand){
  const b=ctx.batch('Fallen wood, torn ends and roots',1000),col=0x6b5d4b;
  ctx.cameraTimber?.(start,tip,radius*1.18);
  const d=[tip[0]-start[0],tip[1]-start[1],tip[2]-start[2]],len=Math.hypot(...d)||1;
  const horiz=Math.hypot(d[0],d[2])||1,perpX=d[2]/horiz,perpZ=-d[0]/horiz;
  const bendPhase=rand()*TAU,bendAmp=Math.min(.22,len*.035);
  const segs=6,nodes=[];
  for(let s=0;s<=segs;s++){
    const u=s/segs,arch=Math.sin(u*Math.PI);
    const sway=Math.sin(u*Math.PI*1.35+bendPhase)*bendAmp*arch;
    const dip=-Math.sin(u*Math.PI)*bendAmp*.32;
    const p=add(lerp(start,tip,u),perpX*sway,dip,perpZ*sway);
    const r=radius*(1-.38*u)*(s===0?1.22:1+.07*Math.sin(s*2.3+bendPhase));
    nodes.push([p,r]);
  }
  let prevRing=null;
  const sides=14;
  for(let s=0;s<=segs;s++){
    const [p,r]=nodes[s],u=s/segs;
    const ax=s<segs?nodes[s+1][0][0]-p[0]:p[0]-nodes[s-1][0][0];
    const ay=s<segs?nodes[s+1][0][1]-p[1]:p[1]-nodes[s-1][0][1];
    const az=s<segs?nodes[s+1][0][2]-p[2]:p[2]-nodes[s-1][0][2];
    const al=Math.hypot(ax,ay,az)||1,dx=ax/al,dy=ay/al,dz=az/al,ah=Math.hypot(dx,dz);
    const ux=ah>1e-5?dz/ah:1,uz=ah>1e-5?-dx/ah:0;
    const vx=dy*uz,vy=dz*ux-dx*uz,vz=-dx*0-dy*ux;
    const ring=[];
    for(let j=0;j<=sides;j++){
      const ang=TAU*j/sides,cs=Math.cos(ang),sn=Math.sin(ang);
      const flute=1+.085*Math.sin(ang*5+u*4.2)+.045*Math.cos(ang*3-u*6.1);
      const ox=(ux*cs+vx*sn)*r*flute,oy=(vy*sn)*r*flute,oz=(uz*cs+vz*sn)*r*flute;
      const tone=.86+.20*(.5+.5*sn)+.06*Math.sin(ang*4+s);
      ring.push(b.vertex([p[0]+ox,p[1]+oy,p[2]+oz],colorScale(col,tone),surface.bark,j/sides*TAU*r,u*len));
    }
    if(prevRing)for(let j=1;j<=sides;j++)b.quad(prevRing[j-1],ring[j-1],ring[j],prevRing[j]);
    prevRing=ring;
  }
  const end=add(tip,d[0]/len*.022,d[1]/len*.022,d[2]/len*.022);
  for(let j=0;j<6;j++){
    const t=j/6+.06,base=lerp(start,tip,t),l=radius*(.95+rand()*1.45),a=rand()*TAU;
    const stubTip=add(base,Math.cos(a)*l,l*(.35+rand()*.35),Math.sin(a)*l);
    tube(b,base,stubTip,radius*.23,radius*.05,colorScale(col,.92+rand()*.12),surface.bark,6);
    boulder(b,stubTip,radius*.07,radius*.06,radius*.07,0x9d835f,rand,surface.plank);
  }
  // Root flare & weathered heartwood fracture at both ends
  boulder(b,start,radius*1.15,radius*.78,radius*1.12,colorScale(col,.84),rand,surface.bark);
  boulder(b,end,radius*.52,radius*.48,radius*.54,0xa48863,rand,surface.plank);
}
