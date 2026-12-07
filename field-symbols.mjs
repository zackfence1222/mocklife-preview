// Shared silhouettes. Every icon-only control gets its accessible name from the button.
const paths = {
 atlas:'M2.5 5.5 9 3l6 2.5L21.5 3v15.5L15 21l-6-2.5L2.5 21z M9 3v15.5m6-13V21',
 body:'M10.2 5a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 0 0-3.6 0z M4 9l5.5.9 2.5.2 2.5-.2L20 9m-10 1 1 4-2.7 6.5m5.7-10.5-1 4 2.7 6.5',
 skills:'m5 18 8.2-12.1m-4.9-.7 5.7.2 4.7 3.4 M5 18l1.5 1.1-.8 1.2-1.5-1.1z',
 travel:'M6 3h13v17H7a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2z M5 17h14 M9 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0z M12 7c-1 2-1 4 0 6m-3-3h6',
 endurance:'M2 13h4l2-5 3 10 3-14 2.8 9H22',
 strength:'m3 9 3-3 3 3-3 3zm12 9 3-3 3 3-3 3z M7.5 10.5l8 6.5 M1.8 10.5l2 2 M19.5 12.5l2 2',
 balance:'M3 16h18M9 21l3-5 3 5z M5 10l6.5-3L18 9m-6.5-2-1 5 4 3m-4-3-4 3 M12.5 4a1 1 0 1 0 2 0 1 1 0 1 0-2 0z',
 agility:'M4 19l5-3 2-5-3 .5-2 2 M11 11l2-4 2 3 4 .5 M11 13l4 2-1 5 M13.5 4a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0z',
 carryCapacityKg:'M6 8q0-3 3-3h6q3 0 3 3l1 10q0 2-2 2H7q-2 0-2-2z M9 5V3h6v2 M7 13h10v4H7z',
 fixedRope:'M13 1c-2 4 2 7 0 10m-3 7c-1 3 1 4-1 6 M8 9l-3 7a3 3 0 0 0 5 3l5-7a3.5 3.5 0 0 0-6-4l-1 1zm4 1-4 6',
 lock:'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
 walk:'m5 20 5-5 1-5-3 2-3 .5m6-3.5 3-2 2 4 4 1m-9 2 4 2 1 5 M13 4a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0z',
 back:'M20 12H4m6-7-7 7 7 7', undo:'M4 9h9a6 6 0 0 1 0 12 M9 3 3 9l6 5',
 history:'M4 12a8 8 0 1 0 2-5m-3-4v5h5 M12 7v5l3 2',
 summit:'m2 20 6-10 3 4 4-8 7 14z M15 6V2l5 1-5 2',
 sound:'M3 10h4l5-5v14l-5-5H3z M15 8q4 4 0 8m3-11q6 7 0 14',
 camera:'M3 8h4l2-3h6l2 3h4v12H3z M9 13a3 3 0 1 0 6 0 3 3 0 1 0-6 0z',
 return:'M8 4 3 9l5 5 M3 9h11a6 6 0 0 1 0 12'
};
export function symbol(id){if(!paths[id])throw Error('Unknown visual symbol '+id);return `<svg class="field-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>`;}
export function tierMarks(value,max=3){return '<span class="tier-marks" aria-hidden="true">'+Array.from({length:max},(_,i)=>'<i'+(i<value?' class="earned"':'')+'></i>').join('')+'</span>';}

