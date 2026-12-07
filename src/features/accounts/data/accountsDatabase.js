import { createBrowserDatabase } from '@/lib/browserDatabase';

export async function getAccountsDatabase(accounts, liabilities) {
  if (window.claude?.use) return window.claude.use('db');

  return createBrowserDatabase('washnah.accounts.v1', {
    accounts: Object.fromEntries(accounts.map(({ id, ...record }) => [id, record])),
    liabilities: Object.fromEntries(liabilities.map(({ id, ...record }) => [id, record])),
  });
}
