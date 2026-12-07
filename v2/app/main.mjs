const FREERIDE_WALKS = new Set(['ski', 'glide', 'paraglide', 'summit-rush', 'lhotse-powder', 'khumbu-slalom', 'everest-speedglide']);
const DIRECT_WALKS = new Set(['south-col', 'stages', ...FREERIDE_WALKS]);

async function importRetry(specifier, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await import(specifier);
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

async function bootDirectEverestWalk(appRoot, params) {
  let walk = params.get('walk');
  if (FREERIDE_WALKS.has(walk)) {
    const mode = walk === 'paraglide' ? 'glide' : walk;
    params.set('walk', 'south-col');
    params.set('start', mode);
    walk = 'south-col';
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('walk', 'south-col');
      nextUrl.searchParams.set('start', mode);
      window.history?.replaceState?.(
        window.history.state,
        '',
        `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`,
      );
    } catch {}
  }
  const segmented = walk === 'stages';
  const rawStart = params.get('start') || null;
  const initialStop = segmented ? null : (rawStart === 'paraglide' ? 'glide' : rawStart);
  const qa = params.get('qa') === '1';

  const statusEl = appRoot.querySelector('[role="status"]');
  const setStatus = (txt) => { if (statusEl) statusEl.textContent = txt; };
  setStatus('正在直连珠峰 1:1 实景引擎…');

  const ensureCss = (selector, attr, href) => {
    if (document.querySelector(selector)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset[attr] = '1';
    document.head.append(link);
  };
  ensureCss('link[data-cwm-ui-style]', 'cwmUiStyle', './alpine-expedition-ui.css');
  if (segmented) ensureCss('link[data-stage-walk]', 'stageWalk', './everest-stages.css');

  let mods;
  try {
    mods = await Promise.all([
      importRetry('../../cwm-ui.mjs?build=everest-ascent-116'),
      importRetry(segmented ? '../../everest-stage-hud.mjs' : '../../traverse-hud.mjs?build=everest-ascent-116'),
      segmented ? importRetry('../../everest-stages.mjs') : Promise.resolve(null),
      importRetry('../../departure.mjs'),
      importRetry('../../traverse-departure-plan.mjs'),
      importRetry('../domain/loadout-model.mjs'),
    ]);
  } catch (err) {
    const msg = err?.message ? `（${String(err.message).slice(0, 70)}）` : '';
    appRoot.innerHTML = `
      <section style="height:100dvh;display:grid;place-items:center;background:#0a141d;color:#faf9f6;text-align:center;padding:24px;font-family:system-ui,-apple-system,sans-serif">
        <div style="max-width:380px">
          <strong style="font:600 24px/1.3 'Songti SC',Georgia,serif;display:block;margin-bottom:10px">珠峰实景脚本载入中断</strong>
          <p style="font-size:13px;line-height:1.6;color:rgba(250,249,246,.72);margin:0 0 18px">跨境网络波动导致模块下载失败${msg}，点击重试即可继续。</p>
          <button type="button" onclick="location.reload()" style="padding:11px 26px;border:0;border-radius:8px;background:#eed6a5;color:#14242f;font-size:15px;font-weight:600;cursor:pointer">重新载入</button>
        </div>
      </section>`;
    console.error('[DirectEverestBoot] module load failed', err);
    return;
  }

  const [{ mountCwmWalk }, routeUi, stages, { getDeparturePlan }, { trailSnapshot }, { createEquipmentSnapshot, describeAlpineLoadout, getParticipant }] = mods;

  let localStore = null;
  try { localStore = window.localStorage; } catch {}

  const participant = getParticipant({ bodyId: 'agile', techniqueId: 'guided' });
  const departure = { ...getDeparturePlan('2026-11-05', '07:25'), variant: 'summer' };
  let activeLoadout = 'warm';
  let activeCwm = null;

  appRoot.style.cssText = 'position:relative;width:100%;height:100dvh;overflow:hidden;background:#0b1722;';
  const applyLoadoutInPlace = (nextSnap) => {
    activeLoadout = nextSnap;
    const eq = createEquipmentSnapshot(nextSnap, { sceneTags: ['alpine'] });
    if (activeCwm?.setLoadout?.(eq)) {
      activeCwm?.resume?.();
      return;
    }
    mount(nextSnap);
  };
  const mount = (loadoutOpt = activeLoadout) => {
    activeLoadout = loadoutOpt;
    activeCwm?.destroy?.();
    const eq = createEquipmentSnapshot(loadoutOpt, { sceneTags: ['alpine'] });
    const snapshot = trailSnapshot(participant, eq, departure, true);
    activeCwm = mountCwmWalk(appRoot, {
      snapshot,
      full: true,
      qa,
      stages,
      initialStop,
      embeddedShell: false,
      returnLabel: '返回寰行首页',
      routeHud: segmented ? routeUi.attachStageHud : routeUi?.attachTraverseHud,
      storage: localStore,
      onExit(opts = {}) {
        if (opts?.retry) {
          mount(activeLoadout);
          return;
        }
        if (opts?.campKit && localStore) {
          Promise.all([
            import('../surfaces/wardrobe-sheet.mjs'),
            import('../core/storage.mjs'),
          ])
            .then(([{ openWardrobeSheet }, { createStorageAdapter }]) => {
              const adapter = createStorageAdapter(localStore);
              openWardrobeSheet({
                kind: 'alpine',
                allowKitSwitch: false,
                storage: adapter,
                onSaveOnly(updatedProfile) {
                  const nextSnap = describeAlpineLoadout(updatedProfile).loadout;
                  applyLoadoutInPlace(nextSnap);
                },
                onConfirmDepart(nextSnap) {
                  applyLoadoutInPlace(nextSnap);
                },
                onClose() {
                  activeCwm?.resume?.();
                },
              });
            })
            .catch((err) => {
              console.warn('[DirectEverestBoot] wardrobe load failed', err);
              activeCwm?.resume?.();
            });
          return;
        }
        window.location.href = './?destination=everest';
      },
    });
  };
  mount();
}

async function bootDirectMountainExpedition(appRoot, params) {
  const {
    resolveMountainByWalkParam,
    loadMountainSceneEngine,
    loadMountainPack,
  } = await import('../registries/mountain-expeditions-registry.mjs');

  const rawWalk = params.get('walk') || 'fuji';
  const rawStart = params.get('start') || null;
  const resolved = resolveMountainByWalkParam(rawWalk, rawStart) || resolveMountainByWalkParam('fuji', rawStart);
  const entry = resolved.entry;
  const initialStop = resolved.initialStop;
  const qa = params.get('qa') === '1';

  const statusEl = appRoot.querySelector('[role="status"]');
  const setStatus = (txt) => { if (statusEl) statusEl.textContent = txt; };
  setStatus(`正在直连${entry.shortName} 1:1 实景引擎…`);

  let mods;
  try {
    mods = await Promise.all([
      loadMountainSceneEngine(),
      loadMountainPack(entry.id),
      importRetry('../domain/loadout-model.mjs'),
    ]);
  } catch (err) {
    const msg = err?.message ? `（${String(err.message).slice(0, 70)}）` : '';
    appRoot.innerHTML = `
      <section style="height:100dvh;display:grid;place-items:center;background:#0a141d;color:#faf9f6;text-align:center;padding:24px;font-family:system-ui,-apple-system,sans-serif">
        <div style="max-width:380px">
          <strong style="font:600 24px/1.3 'Songti SC',Georgia,serif;display:block;margin-bottom:10px">${entry.shortName}实景脚本载入中断</strong>
          <p style="font-size:13px;line-height:1.6;color:rgba(250,249,246,.72);margin:0 0 18px">网络波动导致模块下载失败${msg}，点击重试即可继续。</p>
          <button type="button" onclick="location.reload()" style="padding:11px 26px;border:0;border-radius:8px;background:#eed6a5;color:#14242f;font-size:15px;font-weight:600;cursor:pointer">重新载入</button>
        </div>
      </section>`;
    console.error('[DirectMountainBoot] module load failed', err);
    return;
  }

  const [{ mountMountainExpedition }, pack, { createEquipmentSnapshot }] = mods;
  let localStore = null;
  try { localStore = window.localStorage; } catch {}

  appRoot.style.cssText = 'position:relative;width:100%;height:100dvh;overflow:hidden;background:#090d14;';
  const eq = createEquipmentSnapshot(entry.defaultLoadoutPreset || 'warm', { sceneTags: ['alpine'] });
  mountMountainExpedition(appRoot, {
    pack,
    storage: localStore,
    embeddedShell: false,
    initialStop,
    loadout: eq,
    returnLabel: '返回寰行首页',
    qa,
    onExit() {
      window.location.href = `./?destination=${encodeURIComponent(entry.placeId)}`;
    },
  });
}

const appRoot = document.getElementById('app');
if (appRoot) {
  const params = new URLSearchParams(window.location.search || '');
  const direct = params.get('direct');
  if (direct === 'everest' && !params.get('walk')) {
    params.set('walk', 'south-col');
  }
  const walk = params.get('walk');
  const preserveV3Shell = params.get('shell') === '1' || Boolean(params.get('from')) || Boolean(params.get('fromPlace'));
  if (walk && DIRECT_WALKS.has(walk) && !preserveV3Shell) {
    bootDirectEverestWalk(appRoot, params);
  } else {
    import('../registries/mountain-expeditions-registry.mjs').then(({ ALL_MOUNTAIN_PLACE_IDS, ALL_MOUNTAIN_WALK_PARAMS }) => {
      if (direct && ALL_MOUNTAIN_PLACE_IDS.has(direct) && !params.get('walk')) {
        params.set('walk', direct);
      }
      const effWalk = params.get('walk');
      if (effWalk && ALL_MOUNTAIN_WALK_PARAMS.has(effWalk) && !preserveV3Shell) {
        bootDirectMountainExpedition(appRoot, params);
      } else {
        Promise.all([
          import('./app-controller.mjs'),
          import('../destinations/scene-integrations.mjs'),
        ]).then(async ([{ bootstrapMockLifeApp }, { loadSceneIntegrations }]) => {
          bootstrapMockLifeApp(appRoot, await loadSceneIntegrations());
        });
      }
    });
  }
}
