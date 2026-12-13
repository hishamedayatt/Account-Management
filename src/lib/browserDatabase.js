function documentSnapshot(id, value) {
  return { id, exists: value !== undefined, data: () => structuredClone(value) };
}

export function createBrowserDatabase(key, seed, { canWrite = false, persist } = {}) {
  let snapshot = seed;
  const listeners = new Set();
  const read = () => {
    const stored = key && localStorage.getItem(key);
    return stored ? JSON.parse(stored) : structuredClone(snapshot);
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
    if (key) window.addEventListener('storage', onStorage);
    publish();
    return () => {
      listeners.delete(publish);
      window.removeEventListener('storage', onStorage);
    };
  }

  async function change(action, collection, docId, data) {
    if (!canWrite) throw new Error('Read-only access');
    if (persist) await persist({ action, collection, docId, data });
    const state = read();
    if (action === 'delete') {
      if (state[collection]) delete state[collection][docId];
    } else {
      (state[collection] ??= {})[docId] = structuredClone(data);
    }
    if (key) localStorage.setItem(key, JSON.stringify(state));
    else snapshot = state;
    listeners.forEach((publish) => publish());
  }

  function document(path, id) {
    return {
      onSnapshot: (callback, onError) =>
        subscribe((state) => callback(documentSnapshot(id, state[path]?.[id])), onError),
      set: (value) => change('set', path, id, value),
      delete: () => change('delete', path, id),
    };
  }

  return {
    local: Boolean(key),
    replaceSnapshot(next) {
      if (JSON.stringify(read()) === JSON.stringify(next)) return;
      if (key) localStorage.setItem(key, JSON.stringify(next));
      else snapshot = next;
      listeners.forEach(publish => publish());
    },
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
