// One whole destination to enter; label, photo and arrow share a native touch target.
export function invitation({id,name,location,category,picture,playable,walkGlyph,action,arrow,escape}){
 const q=escape,preview=action==='place-preview';
 return `<div class="world-selected-place world-field-invitation${picture?'':' text-only'}" data-destination="${q(id)}"><button class="world-destination-link" data-action="${action}"${preview?' data-place-preview="'+q(id)+'"':''} aria-label="走近${q(name)}${playable?'，3D 场景已开放':''}"><span class="world-destination-line" aria-hidden="true"></span>${picture?'<span class="world-selected-image">'+picture+'</span>':''}<span class="world-destination-name"><span class="world-destination-kind">${q(category)}${playable?'<span class="world-playable" aria-hidden="true">'+walkGlyph+'已开放</span>':''}</span><strong>${q(name)}</strong><small>${q(location)}</small></span><span class="world-destination-next"><i aria-hidden="true">${arrow}</i></span></button></div>`;
}
