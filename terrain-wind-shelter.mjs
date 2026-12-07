// Terrain screening in the game's walking corridor, not a CFD forecast. Reuses
// the visible wind basis (flags and snow). Stored values are directional skyline
// obstructions above a standing person; outside the baked strip there is no extra lee.
import {grid,rows,encoded} from './terrain-wind-grid.mjs';
import {getWeatherFlow} from './alpine-field-challenges.mjs?build=khumbu-field-30';
let decoded;const lines=new Map(rows.map(row=>[row[0],row]));
const cell=(i,j,k)=>{const r=lines.get(j);return !r||i<r[1]||i>r[2]?0:decoded[r[3]+8*(i-r[1])+k]/255;};
export function terrainWindShelter(state,signedWind){
 if(!signedWind||!Number.isFinite(signedWind))return {lee:0,factor:1};
 decoded??=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
 const {world:w}=getWeatherFlow(state,{wind:signedWind});
 const dir=(Math.atan2(-w.z,-w.x)*4/Math.PI+8)%8,k=Math.floor(dir),next=(k+1)%8;
 const [x,,z]=state.pose.position,u=x/grid,v=z/grid,i=Math.floor(u),j=Math.floor(v),fx=u-i,fz=v-j;
 const a=l=>(1-fz)*((1-fx)*cell(i,j,l)+fx*cell(i+1,j,l))+fz*((1-fx)*cell(i,j+1,l)+fx*cell(i+1,j+1,l));
 const lee=(1-dir+k)*a(k)+(dir-k)*a(next);
 return {lee,factor:1-.48*lee};
}
