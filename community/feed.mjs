// The location/photography catalogue owns evidence. Contributors add an interpretation.
import {voices as interestVoices, posts as interestPosts} from './community-a.mjs';
import {voices as fieldVoices, posts as fieldPosts} from './community-b.mjs';
import {voices as noteVoices, notes} from './photo-notes.mjs';

import {placeInvitations} from './place-invitations.mjs';
import openingInvitations from './invitations-opening.mjs';
import middleInvitations from './invitations-middle.mjs';
import lastInvitations from './invitations-last.mjs';

const invitations = {...openingInvitations, ...middleInvitations, ...lastInvitations};
export const communityVoices = [...interestVoices, ...fieldVoices, ...noteVoices];
const authors = new Map(communityVoices.map(v=>[v.id,v]));
// A point is attached only when the location evidence identifies it within the place.
const storyPoints={'a-totem-family':'geo-f7093db0bdf5','c-still-water':'trail-end'};
const edits = new Map([...interestPosts,...fieldPosts].map(p=>[p.id,p]));

function withByline(story, post) {
  const author = authors.get(post.voice);
  return {...story, creator:author.id, communityAuthor:author, communityPost:post,
    title:post.title, dek:post.body, lead:post.body, format:post.format || story.format};
}

function rewrite(original,post) {
  const story = withByline(original,post);
  const beats = post.beats || [];
  // Preserve every illustrated chapter and its credit even if a new note is shorter.
  const count = Math.max(beats.length,original.beats?.length || 0);
  story.beats = Array.from({length:count},(_,i)=>({...original.beats?.[i],...beats[i]}));
  if (original.editionKind==='interest') story.detail = beats.length ? beats : original.detail;
  story.tags = [...(original.tags || []), original.title, ...(post.tags || [])];
  if (story.id === 'paris-rouelle-train') story.tags.push('巴黎铁路桥','铁道桥','鲁埃勒桥');
  story.feedFrames = original.feedFrames.map((f,i)=>({...f,
    text:i===0 ? story.title : post.frameCaptions?.[i] || f.caption || f.text}));
  return story;
}

function photoNote(reference,note) {
  const frame = reference.feedFrames[note.frame];
  const credit = [frame, ...(reference.beats || []), reference].find(p=>p.image===frame.image && p.imageCredit);
  if (!credit) throw new Error('Missing photograph credit for '+note.id);
  const caption = frame.caption || credit.caption || frame.imageAlt;
  const image = {image:frame.image, imageAlt:frame.imageAlt, imageCredit:credit.imageCredit,
    imageLicense:credit.imageLicense,imageSource:credit.imageSource, caption};
  return withByline({
    id:note.id, placeId:frame.placeId,placeName:reference.placeName,routeId:reference.routeId,
    category:reference.category,format:'照片手记',tags:note.tags,source:reference.source,
    ...image,imageCaption:caption,imageKind:'地点实景照片',imagePosition:frame.position,thumbnail:frame.image,
    primaryFormat:'reader',feedFilm:false,coverPlace:frame.coverPlace,photoLead:image,
    feedFrames:[{...frame,text:note.title}],beats:[{...image,title:note.title,text:note.body}],
    articleCaptions:[note.title], singlePhoto:true, newPhotoNote:true
  },note);
}

// Keep consecutive covers different in place, image and voice. Preserve the order on reload.
const opening = [
  'note-kappabashi-raspberry','soneva-villa-to-reef','seattle-ti6-comeback','everest-news-runners','note-chengdu-water-seat','hida-tracks-through-the-lens',
  'paris-rouelle-train','abbey-six-exposures','note-kuda-splash-of-orange','boston-fenway-ladder',
  'anacapa-frenchys-cove','jp-shimokitazawa-shelter-on-location','fuji-goraikokan-supply','note-buenos-aires-balcony'
];

export function communityFeed(base) {
  const byId = new Map(base.map(s=>[s.id,s]));
  const stories = base.map(s=>edits.has(s.id) ? rewrite(s,edits.get(s.id)) : s);
  for (const note of notes) {
    const ref=byId.get(note.from);
    if(ref) stories.push(photoNote(ref,note));
  }
  const ranked = new Map(stories.map(s=>[s.id,s]));
  const result = opening.map(id=>ranked.get(id)).filter(Boolean);
  const leadIds = new Set(result.map(s=>s.id));
  const pools = [[],[],[]];
  for(const s of stories) {
    if(!leadIds.has(s.id)) pools[s.communityPost?0:s.creator!=='desk'?1:2].push(s);
  }
  // Allocate the rest proportionally, so personal work also appears deep in the feed.
  const shelves=pools.filter(pool=>pool.length).map(items=>({items,size:items.length,used:0}));
  while(result.length<stories.length) {
    const shelf=shelves.filter(x=>x.items.length)
      .sort((a,b)=>(a.used+0.5)/a.size-(b.used+0.5)/b.size)[0];
    const last=result.at(-1);
    const i=shelf.items.findIndex(s=>s.creator!==last?.creator && s.placeId!==last?.placeId);
    result.push(shelf.items.splice(Math.max(0,i),1)[0]);
    shelf.used++;
  }
  return result.map(story => {
    if (story.communityPost?.title) {
      return {
        ...story,
        authorNote: story.authorNote || story.communityPost.body,
        tags: [...(story.tags || [])],
      };
    }
    const invitation = invitations[story.id];
    if (!invitation) return story;
    const [title,lead] = invitation;
    return {...story, title, dek:lead, lead, authorNote:story.communityPost?.body,
      tags:[...(story.tags || []),story.title]};
  });
}

export function featuresPlace(story,placeId) {
  return story.placeId===placeId || story.feedFrames?.some(frame=>frame.placeId===placeId);
}

function placePhoto(story,place,frameIndex) {
  if(!story || place.workTitle || place.id==='everest' || place.id==='hida-furukawa-station')return null;
  const current=story.feedFrames?.[frameIndex];
  const frame=current?.placeId===place.id ? current : story.feedFrames?.find(f=>f.placeId===place.id);
  if(!frame || /[.]svg(?:[?#]|$)/i.test(frame.image))return null;
  // Origin labels also cover related wildlife, islands and remote viewpoints.
  if(/同种|同岛|邻近|周边|远望|示意/.test(frame.frameLabel || ''))return null;
  const evidence=[frame,story.photoLead,...(story.beats||[]),story].find(row=>row?.image===frame.image && row.imageCredit && row.imageSource && row.imageLicense);
  if(!evidence)return null;
  const source=evidence.imageSource,license=evidence.imageLicense;
  return {url:frame.image,thumb:frame.image,kind:'photograph',alt:frame.imageAlt,
    caption:frame.caption || evidence.caption || story.imageCaption || frame.imageAlt,position:frame.position,
    credit:evidence.imageCredit,sourceUrl:source.url,licenseUrl:license.url,license:license.name};
}

// The entry point can be a photographer’s story, the globe, or another map pin.
export function atlasWithPosts(place,feed,storyId,frameIndex) {
  const works = feed.filter(story => featuresPlace(story,place.id));
  const selected = works.find(story => story.id === storyId);
  const first = selected || works.find(story => story.placeId===place.id && !story.newPhotoNote && !story.id.startsWith('pick-')) || works.find(story=>story.placeId===place.id) || works[0];
  const photo=placePhoto(first,place,selected ? frameIndex : undefined);
  const directTitle=place.id==='vancouver'?'在温哥华这处海角，海边是灯塔，树林里是雕柱':placeInvitations[place.id];
  const intro=selected?.title || directTitle || first?.title;
  const hero=photo && (selected || !directTitle) ? photo : place.hero;
  const existing = new Map((place.stories || []).map(item => [item.id,item]));
  const listings = works.map(story => {
    const previous = existing.get(story.id);
    const frames = previous?.frames?.length ? previous.frames : (story.feedFrames || []).map(frame => ({
      url:frame.image, kind:/[.]svg(?:[?#]|$)/i.test(frame.image) ? 'illustration' : 'photograph',
      alt:frame.imageAlt, caption:frame.caption, position:frame.position
    }));
    return {...previous, id:story.id, title:story.title, lead:story.lead,
      creator:story.communityAuthor?.name || previous?.creator, creatorId:story.creator,
      format:story.format, interest:story.category, frames};
  });
  const included = new Set(works.map(story => story.id));
  return {...place,hero,invitation:intro ? {title:intro, fromStory:!!selected, pointId:selected?.fieldVisit?.pointId||storyPoints[selected?.id],
      photoDate:photo && hero===photo && (selected || first)?.id==='a-totem-family'?'2022 年旧照':''} : null,
    stories:[...listings, ...(place.stories || []).filter(row => !included.has(row.id))]};
}
