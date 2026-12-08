import { createBrowserDatabase } from '@/lib/browserDatabase';

export async function getAccountsDatabase(canWrite) {
  const response = await fetch('/api/accounts', { cache: 'no-store' });
  if (!response.ok) throw new Error('Account data unavailable');
  const { collections } = await response.json();
  async function persist(action) {
    const result = await fetch('/api/accounts', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action),
    });
    if (!result.ok) throw new Error('Failed to save accounts');
  }
  return createBrowserDatabase(null, collections, { canWrite, persist });
}
