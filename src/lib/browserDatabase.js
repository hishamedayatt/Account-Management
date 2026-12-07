function documentSnapshot(id, value) {
  return { id, exists: value !== undefined, data: () => structuredClone(value) };
}

export function createBrowserDatabase(key, seed) {
  const listeners = new Set();
  const read = () => {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : structuredClone(seed);
  };

  function subscribe(callback, onError) {
    const publish = () => {
      try { callback(read()); }
      catch (error) { onError?.(error); }
    };
    const onStorage = (event) => {
      if (event.key === key || event.key === null) publish();
    };
    listeners.add(publish);
    window.addEventListener('storage', onStorage);
    publish();
    return () => {
      listeners.delete(publish);
      window.removeEventListener('storage', onStorage);
    };
  }

  function change(mutate) {
    const state = read();
    mutate(state);
    localStorage.setItem(key, JSON.stringify(state));
    listeners.forEach((publish) => publish());
  }

  function document(path, id) {
    return {
      onSnapshot: (callback, onError) =>
        subscribe((state) => callback(documentSnapshot(id, state[path]?.[id])), onError),
      set: async (value) => change((state) => { (state[path] ??= {})[id] = value; }),
      delete: async () => change((state) => { if (state[path]) delete state[path][id]; }),
    };
  }

  return {
    local: true,
    collection: (path) => ({
      doc: (id) => document(path, id),
      onSnapshot: (callback, onError) => subscribe((state) => callback({
        docs: Object.entries(state[path] ?? {}).map(([id, value]) => documentSnapshot(id, value)),
      }), onError),
    }),
    doc(fullPath) {
      const segments = fullPath.split('/');
      return document(segments.slice(0, -1).join('/'), segments.at(-1));
    },
  };
}
