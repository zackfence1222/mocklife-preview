/** Owns one same-origin scene document. Removing it releases its renderers and inputs. */
export function mountSceneVisit(host, scene, onBack, backLabel = '返回地点') {
  const root = document.createElement('section');
  root.className = 'scene-visit';
  root.setAttribute('aria-label', scene.name);

  const header = document.createElement('header');
  const back = document.createElement('button');
  back.type = 'button';
  back.textContent = '‹ ' + backLabel;
  back.onclick = onBack;
  const title = document.createElement('h1');
  title.textContent = scene.name;
  header.append(back, title);

  const content = document.createElement('div');
  content.className = 'scene-visit-content';
  const notice = document.createElement('div');
  notice.className = 'scene-visit-notice';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = '重试';
  notice.append(status, retry);
  content.append(notice);
  root.append(header, content);
  host.replaceChildren(root);
  back.focus({preventScroll: true});

  let control;
  let frame;
  function stop() {
    control?.abort();
    frame?.remove();
    frame = null;
  }

  async function load() {
    stop();
    const current = new AbortController();
    control = current;
    const timeout = setTimeout(() => current.abort('timeout'), 20000);
    notice.hidden = false;
    retry.hidden = true;
    status.textContent = '正在进入现场…';
    current.signal.addEventListener('abort', () => {
      clearTimeout(timeout);
      if (current.signal.reason !== 'timeout') return;
      frame?.remove();
      status.textContent = '现场载入时间较长，可以重试或返回地点。';
      retry.hidden = false;
    }, {once: true});

    try {
      const url = new URL(scene.url, document.baseURI);
      if (backLabel === '返回故事') url.searchParams.set('from', 'story');
      if (url.origin !== location.origin) throw new Error('Scene must be same-origin');
      const response = await fetch(url, {method: 'HEAD', signal: current.signal});
      if (!response.ok) throw new Error(`Scene HTTP ${response.status}`);
      if (current.signal.aborted) return;

      frame = document.createElement('iframe');
      frame.title = scene.name;
      frame.allow = 'autoplay; fullscreen';
      frame.addEventListener('load', () => {
        clearTimeout(timeout);
        if (!current.signal.aborted) notice.hidden = true;
      }, {once: true});
      frame.src = url.href;
      content.prepend(frame);
    } catch (error) {
      if (!current.signal.aborted) {
        clearTimeout(timeout);
        console.warn('Scene entry:', error);
        status.textContent = '现场暂未载入，可以重试或返回地点。';
        retry.hidden = false;
      }
    }

  }

  const lifecycle = new AbortController();
  window.addEventListener('message', event => {
    if (event.origin === location.origin && event.source === frame?.contentWindow &&
        event.data?.type === 'mocklife-scene-visit:back') onBack();
  }, {signal: lifecycle.signal});
  retry.onclick = load;
  load();
  return {destroy() { lifecycle.abort(); stop(); }};
}
