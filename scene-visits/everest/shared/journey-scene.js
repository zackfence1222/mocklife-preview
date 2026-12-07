export function connectJourneyScene(scene) {
  const search = new URLSearchParams(location.search);
  const embedded = window.parent !== window && search.get("journey") === "1";
  let cinema = embedded && search.get("cinema") === "1";
  let loadout;
  let paused = false;
  const listeners = new Map();

  function emit(event, detail) {
    if (embedded)
      parent.postMessage(
        { type: "everest-scene", scene, event, detail },
        location.origin,
      );
  }

  function on(event, listener) {
    listeners.set(event, listener);
    if (event === "equip" && loadout !== undefined) listener(loadout);
  }

  if (embedded) {
    document.body.classList.add("journey-scene");
    document.body.classList.toggle("journey-cinema", cinema);
    window.addEventListener("message", (message) => {
      if (message.origin !== location.origin || message.source !== parent)
        return;
      const data = message.data;
      if (data?.type !== "everest-journey") return;
      const { event } = data;
      if (event === "pause" || event === "resume") {
        paused = event === "pause";
        if (paused) window.dispatchEvent(new Event("blur"));
        listeners.get(event)?.();
      } else if (event === "equip") {
        loadout = data.loadout;
        listeners.get(event)?.(loadout);
      } else if (
        event === "shot" &&
        cinema &&
        Number.isFinite(data.detail?.progress)
      ) {
        listeners.get(event)?.({
          id: data.detail.id,
          progress: Math.max(0, Math.min(1, data.detail.progress)),
        });
      } else if (
        (event === "play" && cinema) ||
        (event === "cinema" && !cinema)
      ) {
        cinema = event === "cinema";
        document.body.classList.toggle("journey-cinema", cinema);
        listeners.get(event)?.();
      } else if (
        ["guide", "junction", "walk-focus", "walk-input", "walk-reset", "wardrobe"].includes(event) &&
        !cinema
      ) {
        listeners.get(event)?.(data.detail);
      }
    });
  }

  return {
    embedded,
    get paused() { return paused; },
    get cinema() {
      return cinema;
    },
    emit,
    on,
  };
}
