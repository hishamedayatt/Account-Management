import { useEffect, useState } from 'react';
import { exampleData } from './exampleData';

const storageKey = 'washnah.procurement.v1';

function readData() {
  const stored = localStorage.getItem(storageKey);
  return stored ? JSON.parse(stored) : exampleData;
}

export function useProcurementData() {
  const [data, setData] = useState(exampleData);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');

  useEffect(() => {
    function refresh() {
      try {
        setData(readData());
        setStorageError('');
      } catch {
        setStorageError('Saved procurement data could not be loaded.');
      } finally {
        setReady(true);
      }
    }
    function onStorage(event) {
      if (event.key === storageKey || event.key === null) refresh();
    }
    refresh();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function changeData(update) {
    try {
      const next = update(readData());
      localStorage.setItem(storageKey, JSON.stringify(next));
      setData(next);
      setStorageError('');
      return true;
    } catch {
      setStorageError('Changes could not be saved. Check browser storage and try again.');
      return false;
    }
  }

  return { data, ready, storageError, changeData };
}
