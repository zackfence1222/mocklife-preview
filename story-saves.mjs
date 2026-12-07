const key='mocklife.saved-stories.v1';
// A bookmark is a reference to an edition, independent of expedition saves.
const memory=new Set();
function read() {
  try {
    const ids=JSON.parse(localStorage.getItem(key) || '[]');
    if(Array.isArray(ids))return new Set(ids.filter(id=>typeof id==='string'));
  } catch {}
  return new Set(memory);
}
export function savedStory(id) {return read().has(id);}
export function toggleSavedStory(id) {
  const ids=read();
  if(ids.has(id))ids.delete(id);else ids.add(id);
  memory.clear();
  for(const item of ids)memory.add(item);
  try {localStorage.setItem(key,JSON.stringify([...ids]));} catch {}
  return ids.has(id);
}
