// Shared, labelled binary control. Track position, text and ARIA agree.
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Commands never acquire a navigation chevron because of their container.
export function gameCommand({label,action,scope='action',emphasis='secondary',danger=false,disabled=false,className=''}={}){
 if(!['action','ee'].includes(scope)||!['primary','secondary','quiet'].includes(emphasis)||!/^[-a-z]+$/.test(action||''))throw new TypeError('Command requires an explicit action, scope and emphasis');
 if(!/^[a-z0-9 -]*$/.test(className))throw new TypeError('Invalid command class');
 return `<button type="button" class="game-command game-command--${emphasis}${emphasis==='primary'?' game-primary-action':''}${danger?' is-danger':''}${className?' '+className:''}" data-${scope}="${action}"${disabled?' disabled':''}>${escape(label)}</button>`;
}
export function soundSwitch(on,attributes=''){
 return `<button type="button" class="game-sound-switch" role="switch" aria-checked="${!!on}" aria-label="声音" ${attributes}><span class="game-setting-label"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m11 5-6 5H2v4h3l6 5ZM15 8q6 4 0 8M18 5q9 7 0 14"/></svg><span>声音</span></span><span class="game-switch-value" data-switch-state>${on?'开启':'关闭'}</span><span class="game-switch-track" aria-hidden="true"><i></i></span></button>`;
}
export function syncSoundSwitches(root,on){
 for(const button of root.querySelectorAll('.game-sound-switch')){
  button.setAttribute('aria-checked',String(!!on));
  const state=button.querySelector('[data-switch-state]');if(state)state.textContent=on?'开启':'关闭';
 }
}
