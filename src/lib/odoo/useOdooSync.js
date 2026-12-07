'use client';

import { useCallback, useState } from 'react';

function mergeById(existing = [], incoming = []) {
  const nonOdoo = existing.filter((item) => !String(item.id || '').startsWith('odoo-'));
  const existingOdoo = new Map(
    existing
      .filter((item) => String(item.id || '').startsWith('odoo-'))
      .map((item) => [item.id, item]),
  );

  const mergedOdoo = incoming.map((item) => {
    const prev = existingOdoo.get(item.id);
    if (!prev) return item;
    // Preserve user's manual follow-up / installment fields if already tracked locally
    return {
      ...prev,
      ...item,
      lastFollowupDate: prev.lastFollowupDate || item.lastFollowupDate || '',
    };
  });

  return [...nonOdoo, ...mergedOdoo];
}

export function useOdooSync() {
  const [syncing, setSyncing] = useState(false);
  const [status, setStatus] = useState(null);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/odoo/health', { cache: 'no-store' });
      const data = await res.json();
      setStatus(data);
      return data;
    } catch (error) {
      const err = { connected: false, error: error.message || 'Network error' };
      setStatus(err);
      return err;
    }
  }, []);

  const syncProcurement = useCallback(async (changeData) => {
    setSyncing(true);
    try {
      const res = await fetch('/api/odoo/procurement', { cache: 'no-store' });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || `Odoo sync failed (${res.status})`);
      }

      changeData((current) => ({
        ...current,
        projects: mergeById(current.projects, payload.projects),
        orders: mergeById(current.orders, payload.orders),
        shipments: mergeById(current.shipments, payload.shipments),
        rates: { ...current.rates, ...payload.rates },
      }));

      return { ok: true, counts: payload.counts, syncedAt: payload.syncedAt };
    } finally {
      setSyncing(false);
    }
  }, []);

  const syncAccounts = useCallback(async (store) => {
    setSyncing(true);
    try {
      const res = await fetch('/api/odoo/accounts', { cache: 'no-store' });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || `Odoo sync failed (${res.status})`);
      }

      const nextAccounts = mergeById(store.accounts, payload.accounts);
      const nextLiabilities = mergeById(
        store.liabilities.filter((item) => !item.virtual),
        payload.liabilities,
      );
      const nextInvoices = mergeById(store.invoices, payload.invoices);

      await store.replaceAll(nextAccounts, nextLiabilities);
      await store.replaceInvoices(nextInvoices, store.invMeta?.summary || null, 'Odoo ERP');

      return { ok: true, counts: payload.counts, syncedAt: payload.syncedAt };
    } finally {
      setSyncing(false);
    }
  }, []);

  return { syncing, status, checkHealth, syncProcurement, syncAccounts };
}
