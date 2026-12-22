import { validateFinanceRecord } from '@/lib/financeRules';
import { createBrowserDatabase } from '@/lib/browserDatabase';

export async function getAccountsDatabase(canWrite, signal) {
  const response = await fetch('/api/accounts', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Account data unavailable');
  const { collections, versions: initialVersions } = await response.json();
  let versions = initialVersions || {};
  let etag = response.headers.get('etag');
  let refreshing = false;
  let pendingWrites = 0;
  let writeVersion = 0;

  async function persist(action) {
    if (action.action === 'set') {
      action = { ...action, data: validateFinanceRecord(action.collection, action.docId, action.data) };
    }
    const expectedUpdatedAt = versions[action.collection]?.[action.docId] ?? null;
    pendingWrites++;
    writeVersion++;
    try {
      const result = await fetch('/api/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...action, expectedUpdatedAt }),
      });
      if (result.status === 409) {
        const body = await result.json().catch(() => ({}));
        etag = null;
        await refresh();
        throw new Error(body.error || 'Another editor changed this record. Data refreshed — please review and try again.');
      }
      if (!result.ok) throw new Error('Failed to save accounts');
      const saved = await result.json().catch(() => ({}));
      if (action.action === 'delete') {
        if (versions[action.collection]) delete versions[action.collection][action.docId];
      } else if (saved.updatedAt) {
        (versions[action.collection] ??= {})[action.docId] = saved.updatedAt;
      }
      etag = null;
    } finally {
      pendingWrites--;
    }
  }

  const database = createBrowserDatabase(null, collections, { canWrite, persist });
  async function refresh() {
    if (refreshing || pendingWrites || signal.aborted) return;
    refreshing = true;
    const startedAtVersion = writeVersion;
    try {
      const response = await fetch('/api/accounts', {
        cache: 'no-store', signal, headers: etag ? { 'If-None-Match': etag } : {},
      });
      if (response.status === 401 || response.status === 403) return 'unauthorized';
      if (!response.ok) return;
      const { collections, versions: nextVersions } = await response.json();
      if (signal.aborted || pendingWrites || startedAtVersion !== writeVersion) return;
      database.replaceSnapshot(collections);
      if (nextVersions) versions = nextVersions;
      etag = response.headers.get('etag');
    } catch {
      // Keep the last successful snapshot and retry on the next refresh.
    } finally {
      refreshing = false;
    }
  }

  return { ...database, refresh };
}