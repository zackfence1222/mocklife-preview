const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function instrumentsMarkup(){return `<button class="ai-energy" data-ee="body" aria-label="查看身体"><span>体力 <b data-ai="energy-label">充足</b></span><i><em data-ai="energy-bar"></em></i></button><button class="ai-thermal" data-ee="body" hidden><span data-ai="thermal-label"></span><i><em data-ai="thermal-bar"></em></i></button><button class="ai-gas" data-ee="body" hidden><span>总余气 <b data-ai="gas-label"></b></span><i><em data-ai="gas-bar"></em></i><small data-ai="bottle-label"></small></button>`;}
export function syncInstruments(root,v){
 const r=v.resources,b=v.bodyState,gas=v.gas;
 const text=(key,value)=>{const n=root.querySelector(`[data-ai="${key}"]`);if(n.textContent!==value)n.textContent=value;};
 const bar=(key,n)=>root.querySelector(`[data-ai="${key}"]`).style.width=clamp(n,0,100)+'%';
 text('energy-label',r.stamina<15?'余力偏低':r.stamina<40?'渐疲':'充足');bar('energy-bar',r.stamina);
 root.querySelector('.ai-energy').setAttribute('aria-label',`体力${Math.round(r.stamina)}，点击查看腿部与手臂疲劳`);
 const heat=b.heatLoad>r.coldLoad,load=heat?b.heatLoad:r.coldLoad,thermal=root.querySelector('.ai-thermal');
 thermal.hidden=load<15;thermal.setAttribute('aria-label',(heat?'热负担':'冷负担')+Math.round(load)+'，80为停止线，点按查看详情');thermal.dataset.danger=String(load>=60);text('thermal-label',(heat?'积热':'受冷'));bar('thermal-bar',load/80*100);
 const oxygen=root.querySelector('.ai-gas');oxygen.hidden=!gas.enabled;text('gas-label',Math.ceil(gas.totalL)+' L');text('bottle-label',gas.currentL<=0?(gas.totalL>0?'本瓶空 · 换瓶':'已全部耗尽'):'本瓶 '+Math.ceil(gas.currentL)+' L');bar('gas-bar',gas.totalL/gas.bottles.reduce((n,b)=>n+b.capacityL,0)*100);
 oxygen.dataset.danger=String(gas.currentL<=10||gas.totalL<gas.returnRequiredL);oxygen.setAttribute('aria-label',`当前瓶${Math.round(gas.currentL)}升，随身总余气${Math.round(gas.totalL)}升，点按查看供气与身体`);
}
