// No runtime navigation or geographic coordinates: this is a historical illustration.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const points=row=>row.map(p=>p.join(',')).join(' ');
export function mountRoutePlate(element,data){
 const [rim,center]=data.routes,ink=r=>'rgb('+r.color.join(',')+')',routeName=r=>esc(r.name);
 element.innerHTML=`<div class="kp-plate"><div class="kp-pick" role="group" aria-label="比较历史路线">${data.routes.map((r,i)=>`<button type="button" aria-pressed="${i===0}" data-kp="${r.id}">${r.year} · ${i?'中央拟议线':'北缘旧线'}</button>`).join('')}</div>
  <svg viewBox="251 45 595 424" role="img" aria-label="${esc(data.scope)}"><polygon points="${points(data.banks.flat())}" fill="#46616b" stroke="#85a1a6" stroke-width="2"/><polyline points="${points(data.approach)}" fill="none" stroke="#bfcccb" stroke-width="3"/>
  ${data.routes.map(r=>`<polyline data-trail="${r.id}" points="${points(r.points)}" fill="none" stroke="${ink(r)}" stroke-width="5" ${r.dashed?'stroke-dasharray="8 6"':''} stroke-linecap="round"/>`).join('')}
  <circle cx="${rim.points.at(-1)[0]}" cy="${rim.points.at(-1)[1]}" r="4" fill="#f5f2e4"/><text x="816" y="111" text-anchor="end">${esc(data.camp)}</text>
  <g data-note="rim"><path d="M449 150H471L523 225" stroke="${ink(rim)}" fill="none" stroke-width="2"/><text x="451" y="141" text-anchor="end">${esc(rim.hazard)}</text></g>
  <g data-note="center"><path d="M628 319H609L584 265" stroke="${ink(center)}" fill="none" stroke-width="2"/><text x="632" y="330">${esc(center.hazard)}</text></g>
  </svg><div class="kp-answer" aria-live="polite"><strong></strong><p></p></div><small>${esc(data.scope)}</small></div>`;
 const plate=element.firstElementChild, buttons=[...plate.querySelectorAll('button')];
 function select(id){
   const r=data.routes.find(x=>x.id===id);if(!r)return;
   plate.dataset.selected=id;
   buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kp===id)));
   plate.querySelector('strong').textContent=r.gain;
   plate.querySelector('.kp-answer p').textContent=r.cost;
   for(const p of plate.querySelectorAll('[data-trail]'))p.style.opacity=p.dataset.trail===id?'1':'.25';
   for(const p of plate.querySelectorAll('[data-note]'))p.style.display=p.dataset.note===id?'':'none';
   plate.querySelector('svg').setAttribute('aria-label',r.year+' '+r.name+'，'+r.gain+'；'+r.cost+' '+data.scope);
 }
 select(rim.id);
 const onClick=e=>{const id=e.target.closest('button')?.dataset.kp;if(id)select(id);};
 plate.addEventListener('click',onClick);
 return ()=>plate.removeEventListener('click',onClick);
}
