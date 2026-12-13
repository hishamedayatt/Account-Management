import { useEffect, useRef, useState } from 'react';
import { mergeChanges } from './mergeChanges.mjs';

const emptyData = { projects: [], orders: [], shipments: [], rates: { SAR: 1 } };

async function loadSnapshot(signal) {
  const response = await fetch('/api/procurement', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Procurement data is unavailable. Reload to try again.');
  return response.json();
}

const PROCUREMENT_REFRESH_MS = 30_000;

export function useProcurementData(canWrite, denyChange) {
  const [data, setData] = useState(emptyData);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const current = useRef(null);
  const queue = useRef(Promise.resolve());
  const savingRef = useRef(false);
  const saveVersion = useRef(0);

  function publish(snapshot) {
    current.current = snapshot;
    setData(snapshot);
  }

  useEffect(() => {
    const controller = new AbortController();
    let refreshing = false;
    const refresh = async () => {
      if (document.visibilityState !== 'visible' || savingRef.current || refreshing) return;
      refreshing = true;
      const readVersion = saveVersion.current;
      try {
        const latest = await loadSnapshot(controller.signal);
        if (controller.signal.aborted || savingRef.current || readVersion !== saveVersion.current) return;
        const previous = current.current;
        if (latest.revision !== previous?.revision) publish(latest);
        if (!previous) {
          setReady(true);
          setStorageError('');
        }
      } catch (error) {
        if (!controller.signal.aborted && !current.current) setStorageError(error.message);
      } finally {
        refreshing = false;
      }
    };
    refresh();
    const interval = setInterval(refresh, PROCUREMENT_REFRESH_MS);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  function changeData(update) {
    if (!canWrite) { denyChange(); return Promise.resolve(false); }
    async function save() {
      const base = current.current;
      if (!base) return false;
      savingRef.current = true;
      saveVersion.current++;
      try {
        const edited = update(base);
        let next = edited;
        for (let attempt = 0; attempt < 3; attempt++) {
          const response = await fetch('/api/procurement', {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next),
          });
          if (response.ok) {
            const { snapshot } = await response.json();
            publish(snapshot);
            setStorageError('');
            return true;
          }
          if (response.status !== 409) throw new Error('Could not confirm the save. Reload to check the server before retrying.');
          const latest = await loadSnapshot();
          publish(latest);
          next = mergeChanges(base, edited, latest);
          if (!next) break;
        }
        setStorageError('Another editor changed these records. Review the latest values before retrying.');
      } catch (error) {
        setStorageError(error.message);
      } finally {
        savingRef.current = false;
      }
      return false;
    }
    const result = queue.current.then(save);
    queue.current = result.catch(() => {});
    return result;
  }

  return { data, ready, storageError, changeData };
}
