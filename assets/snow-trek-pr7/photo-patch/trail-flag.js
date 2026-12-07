import * as T from '../vendor/three.module.js';
// Authored route pennant: pinned cloth, damped Verlet integration and distance constraints.
// Wind is a visual driver from the selected day, not a calibrated cloth/weather solver.
export function createTrailFlag(scene,position,seed=0){
 const root=new T.Group();root.position.copy(position);root.rotation.y=-.28;scene.add(root);
 const poleMat=new T.MeshStandardMaterial({color:0x777d78,metalness:.62,roughness:.62});
 const pole=new T.Mesh(new T.CylinderGeometry(.007,.010,1.52,10),poleMat);pole.position.y=.76;pole.castShadow=true;root.add(pole);
 const cap=new T.Mesh(new T.SphereGeometry(.012,10,6),poleMat);cap.position.y=1.52;root.add(cap);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=320;const c=canvas.getContext('2d');c.fillStyle='#bb562e';c.fillRect(0,0,512,320);
 // Faded panels, small ripstop weave, and sewn hems rather than an unlit flat colour.
 for(let y=0;y<320;y+=3){c.fillStyle=y%6?'rgba(240,203,160,.045)':'rgba(47,27,20,.06)';c.fillRect(0,y,512,1);}for(let x=0;x<512;x+=3){c.fillStyle='rgba(225,190,142,.05)';c.fillRect(x,0,1,320);}
 c.fillStyle='rgba(241,190,133,.11)';c.fillRect(10,8,490,12);c.fillRect(10,299,490,13);c.fillRect(489,8,15,304);c.fillStyle='#5a5447';c.fillRect(0,0,17,320);c.strokeStyle='rgba(234,205,164,.6)';c.setLineDash([2,3]);c.lineWidth=1;for(const y of [7,20,299,312]){c.beginPath();c.moveTo(16,y);c.lineTo(502,y);c.stroke();}c.beginPath();c.moveTo(490,12);c.lineTo(490,306);c.stroke();
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const nx=20,ny=12,w=.57,h=.32,geo=new T.PlaneGeometry(w,h,nx,ny),a=geo.attributes.position,points=[],links=[];
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){const p=new T.Vector3(.012+x/nx*w,1.43-y/ny*h,0);points.push({p,old:p.clone(),pin:x===0,rest:p.clone()});}
 const idx=(x,y)=>y*(nx+1)+x;function link(i,j){links.push([i,j,points[i].p.distanceTo(points[j].p)]);}
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){const i=idx(x,y);if(x<nx)link(i,idx(x+1,y));if(y<ny)link(i,idx(x,y+1));if(x<nx&&y<ny){link(i,idx(x+1,y+1));link(idx(x+1,y),idx(x,y+1));}}
 const mat=new T.MeshStandardMaterial({map:tex,color:0xe0d4c3,roughness:.94,metalness:0,side:T.DoubleSide});const cloth=new T.Mesh(geo,mat);cloth.castShadow=true;cloth.receiveShadow=true;cloth.frustumCulled=false;root.add(cloth);
 const tieMat=new T.MeshStandardMaterial({color:0xbbb3a0,roughness:.85});for(const y of [1.42,1.12]){const ring=new T.Mesh(new T.TorusGeometry(.012,.002,5,10),tieMat);ring.position.set(.009,y,0);root.add(ring);}
 let accumulator=0,time=seed*2.3,maxDisplacement=0;
 function step(){const dt=1/90;time+=dt;const force=wind;const gust=.82+.18*Math.sin(time*1.7+seed);for(let i=0;i<points.length;i++){const n=points[i];if(n.pin)continue;const u=(i%(nx+1))/nx,old=n.p.clone(),v=n.p.clone().sub(n.old).multiplyScalar(.975);n.p.add(v);n.old.copy(old);n.p.x+=Math.min(40,force*force*.8)*gust*dt*dt;n.p.y-=3.4*dt*dt;n.p.z+=(Math.sin(time*(2+force*.17)-u*8+Math.floor(i/(nx+1))*.15)*(.8+force*.7))*dt*dt;}
 for(let pass=0;pass<5;pass++){for(const [i,j,l]of links){const p=points[i],q=points[j],d=q.p.clone().sub(p.p),length=d.length();if(length<1e-7)continue;d.multiplyScalar((length-l)/length);if(p.pin&&!q.pin)q.p.sub(d);else if(q.pin&&!p.pin)p.p.add(d);else if(!p.pin&&!q.pin){p.p.addScaledVector(d,.5);q.p.addScaledVector(d,-.5);}}for(let i=0;i<points.length;i++){const n=points[i];if(n.pin){n.p.copy(n.rest);continue;}const span=(i%(nx+1))/nx*w*1.015,anchor=n.rest.clone().setX(.012),d=n.p.clone().sub(anchor);if(d.length()>span)n.p.copy(anchor).addScaledVector(d,span/d.length());}}
 }
 let wind=2;for(let i=0;i<110;i++)step();
 return {root,update(dt,windMs){wind=T.MathUtils.clamp(windMs,0,22);accumulator+=Math.min(dt,.04);while(accumulator>=1/90){step();accumulator-=1/90;}maxDisplacement=0;for(let i=0;i<points.length;i++){a.setXYZ(i,...points[i].p.toArray());maxDisplacement=Math.max(maxDisplacement,Math.abs(points[i].p.z));}a.needsUpdate=true;geo.computeVertexNormals();},stats:()=>({type:'pinned-verlet-cloth',windMs:wind,vertices:points.length,freeEdgeReachM:points[Math.floor(ny/2)*(nx+1)+nx].p.x,freeEdgeDropM:1.43-h/2-points[Math.floor(ny/2)*(nx+1)+nx].p.y,maxLateralDeflectionM:maxDisplacement})};
}
