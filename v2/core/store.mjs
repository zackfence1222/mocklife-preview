/**
 * Lightweight, dependency-free reactive state container.
 * Enforces single source of truth across Story Feed, World Stage, Wardrobe, and Profile.
 */
export function createStore(initialState) {
  let state = Object.freeze({ ...initialState });
  const subscribers = new Set();

  function getState() {
    return state;
  }

  function setState(updater) {
    const patch = typeof updater === 'function' ? updater(state) : updater;
    if (!patch || typeof patch !== 'object') return state;
    let changed = false;
    const next = { ...state };
    for (const [key, value] of Object.entries(patch)) {
      if (!Object.is(state[key], value)) {
        next[key] = value;
        changed = true;
      }
    }
    if (!changed) return state;
    const prev = state;
    state = Object.freeze(next);
    for (const listener of [...subscribers]) {
      try {
        listener(state, prev);
      } catch (err) {
        console.error('[Store] subscriber error:', err);
      }
    }
    return state;
  }

  function subscribe(listener, selector = null) {
    if (!selector) {
      subscribers.add(listener);
      return () => subscribers.delete(listener);
    }
    let lastSlice = selector(state);
    const wrapped = (nextState, prevState) => {
      const nextSlice = selector(nextState);
      if (!Object.is(nextSlice, lastSlice)) {
        const prevSlice = lastSlice;
        lastSlice = nextSlice;
        listener(nextSlice, prevSlice, nextState, prevState);
      }
    };
    subscribers.add(wrapped);
    return () => subscribers.delete(wrapped);
  }

  return { getState, setState, subscribe };
}
