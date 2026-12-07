// Old editions own their own coordinate frames, storage keys and decoders.
// Only the journey log reads this catalogue. Opening it never changes a save.
const editions = [
  {
    key: 'mocklife-everest-mandatory-v1', label: '固定绳路线 · 1:50 缩编',
    reader: () => import('./alpine-field-storage.mjs?build=khumbu-field-30'),
  },
  {
    key: 'mocklife-alpine-field-20261105', label: 'V22 南坡 · 1:50 缩编',
    reader: () => import('./field-lab-expedition-storage.mjs?build=khumbu-field-30'),
    page: './everest-v22.html?start=basecamp',
  },
  {
    key: 'mocklife-open-expedition-v16', label: 'V21 南坡 · 1:50 缩编',
    reader: () => import('./expedition-storage.mjs?build=khumbu-field-30'),
    page: './everest-v21.html?start=basecamp',
  },
  {key: 'mocklife-run-v43', label: '珠峰三挑战', kind: 'challenges'},
];

export function legacyJourneys(storage) {
  const entries = [];
  try {
    const keys = Array.from({length: storage.length}, (_, n) => storage.key(n)).filter(Boolean);
    for (const edition of editions) {
      if (keys.includes(edition.key)) entries.push({key: edition.key, label: edition.label, edition});
      const prefix = edition.key + '-backup-';
      const backups = keys.filter(key => key.startsWith(prefix)).sort();
      backups.forEach((key, i) => entries.push({key, label: edition.label + ' · 备份 ' + (i + 1), edition, backup: true}));
    }
  } catch {
    // A browser that withholds storage has no readable local history.
  }
  return entries;
}

export async function readLegacyJourney(storage, entry) {
  if (entry.edition.reader) {
    const module = await entry.edition.reader();
    return module.readOpenExpeditionSave(storage, {key: entry.key});
  }
  try {
    const snapshot = JSON.parse(storage.getItem(entry.key));
    const run = snapshot?.run;
    if (!run?.stage || !run.local || !Array.isArray(run.rested) || !Array.isArray(run.events) || !snapshot.config) {
      return {status: 'invalid'};
    }
    return {status: run.finished ? 'finished' : 'saved', snapshot};
  } catch {
    return {status: 'invalid'};
  }
}
