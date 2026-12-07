import {randomSequence} from './ten-trail-scenes-geometry.mjs';
// Deciduous canopy impostors use individual leaf clusters in both sun and shade.
// Three vertical sections per tree are rotated in world space; the visible branch forks remain three-dimensional.
function foliageAtlas(T){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=768;
 const ctx=canvas.getContext('2d'),seeds=[2209,81353,2381,50041];
 for(let v=0;v<4;v++){
  const rand=randomSequence(seeds[v]),size=384,ox=v%2*size,oy=Math.floor(v/2)*size;
  const disk=(x,y,rx,ry,rotation,fill)=>{ctx.beginPath();ctx.fillStyle=fill;ctx.ellipse(ox+x,oy+y,rx,ry,rotation,0,Math.PI*2);ctx.fill();};
  const clusters=[];
  for(let n=0;n<138;n++){
    const a=rand()*Math.PI*2,r=Math.sqrt(rand()),cx=194+Math.cos(a)*r*133,cy=188+Math.sin(a)*r*130;
    const width=(24+rand()*31)*(1.08-.25*r),yScale=.68+rand()*.38;
    clusters.push({cx,cy,width,yScale,depth:rand()});
  }
  for(const {cx,cy,width,yScale,depth} of clusters.sort((a,b)=>a.depth-b.depth)){
    const hill=(1+Math.sin(cx*.024+cy*.015)*.3),sun=.18+.54*depth+.22*(1-cy/310);
    for(let n=0;n<130;n++){
      const a=rand()*Math.PI*2,l=Math.sqrt(rand())*width,x=cx+Math.cos(a)*l,y=cy+Math.sin(a)*l*yScale;
      if(x<4||x>380||y<4||y>380)continue;
      const glint=Math.min(1,Math.max(0,sun*hill+(rand()-.56)*.45-(y-cy)/width*.17));
      const c=[43+67*glint+v*2,54+77*glint,38+34*glint].map(Math.round);
      disk(x,y,1.65+rand()*3.4,1.05+rand()*2.5,rand()*Math.PI,'rgb('+c.join(',')+')');
    }
  }
 }
 const atlas=new T.CanvasTexture(canvas);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=2;return atlas;
}
export function deciduousCrowns(ctx){
 const {T}=ctx,positions=[],tex=[],rgba=[],indices=[];
 function card(x,z,y,rx,ry,az,variant,shade){
   const ix=positions.length/3,dx=Math.cos(az)*rx,dz=Math.sin(az)*rx,left=variant%2*.5,top=1-Math.floor(variant/2)*.5;
   for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    positions.push(x+s*dx,y+t*ry,z+s*dz);tex.push(left+(s+1)*.25,top-.5+(t+1)*.25);rgba.push(shade,shade,shade*.98);}
   indices.push(ix,ix+1,ix+3,ix+1,ix+2,ix+3);
 }
 function add(x,z,base,h,r,sp,rng){
   const ash=sp==='Peuplier',center=base+h*.70,ry=h*(ash?.35:.31),rx=r*(ash?1.22:1.32),ang=rng()*6.28;
   for(let j=0;j<3;j++){
     const v=Math.floor(rng()*4);
     card(x+rng()*.3,z+rng()*.3,center+ry*(rng()-.5)*.13,rx*(.94+.11*rng()),ry*(.88+.15*rng()),ang+j*1.0472,v,.89+.15*rng());
   }
   for(let j=0;j<3;j++){
     const az=ang+j*2.094;card(x+Math.cos(az)*rx*.37,z+Math.sin(az)*rx*.37,center-ry*.16,rx*.73,ry*.67,az+1.57,Math.floor(rng()*4),.82+.13*rng());
   }
 }
 function finish(){
  const g=new T.BufferGeometry(),m=new T.MeshBasicMaterial({map:foliageAtlas(T),vertexColors:true,alphaTest:.39,side:T.DoubleSide});
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setAttribute('color',new T.Float32BufferAttribute(rgba,3));g.setIndex(indices);g.computeBoundingSphere();
  const obj=new T.Mesh(g,m);obj.name='Allée · houppiers de feuillus';ctx.attach(obj,6500);ctx.resources.push(m,m.map);m.forceSinglePass=true;ctx.cityFading.push(m);
 }
 function distant(x,z,base,h,rng){
   const y=base+h*.64,w=h*(.29+.04*rng()),angle=rng()*Math.PI;
   const v=Math.floor(rng()*4);card(x,z,y,w,h*.35,angle,v,.94);card(x,z,y,w,h*.35,angle+Math.PI/2,(v+1)%4,.96);
 }
 function quayside(x,z,base,h,w,rng){
   const az=rng()*Math.PI,shade=.79+.22*rng(),cy=base+h*.69;
   for(let j=0;j<3;j++){
     const a=az+j*2.094,r=w*(.73+.18*rng()),off=w*.39;
     card(x+Math.cos(a)*off,z+Math.sin(a)*off,cy+(rng()-.44)*h*.15,r,h*(.22+.11*rng()),a+1.57,Math.floor(rng()*4),shade+.07*j);
   }
 }
 return {add,distant,quayside,finish};
}
