import { useEffect, useRef, useState } from 'react';
import { mergeChanges } from './mergeChanges.mjs';

const emptyData = { projects: [], orders: [], shipments: [], rates: { SAR: 1 } };

async function loadSnapshot() {
  const response = await fetch('/api/procurement', { cache: 'no-store' });
  if (!response.ok) throw new Error('Procurement data is unavailable. Reload to try again.');
  return response.json();
}

export function useProcurementData(canWrite, denyChange) {
  const [data, setData] = useState(emptyData);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const current = useRef(null);
  const queue = useRef(Promise.resolve());

  function publish(snapshot) {
    current.current = snapshot;
    setData(snapshot);
  }

  useEffect(() => {
    let active = true;
    loadSnapshot().then((snapshot) => {
      if (active) { publish(snapshot); setReady(true); }
    }).catch((error) => { if (active) setStorageError(error.message); });
    return () => { active = false; };
  }, []);

  function changeData(update) {
    if (!canWrite) { denyChange(); return Promise.resolve(false); }
    async function save() {
      const base = current.current;
      if (!base) return false;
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
      }
      return false;
    }
    const result = queue.current.then(save);
    queue.current = result.catch(() => {});
    return result;
  }

  return { data, ready, storageError, changeData };
}
