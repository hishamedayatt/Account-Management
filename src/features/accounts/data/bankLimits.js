import { bankKey, capKey, nonnegativeMoney } from '../../../lib/financeRules.js';

// Old snapshots may contain several spellings of a single bank. Never add them
// together or pick an arbitrary value when those spellings have different limits.
export function reviewBankLimits(meta) {
  const groups = new Map();
  for (const [name, amount] of Object.entries(meta?.caps ?? {})) {
    const key = capKey(name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ name, amount });
  }
  const duplicates = [];
  const limits = [];
  for (const entries of groups.values()) {
    const [{ name, amount }] = entries;
    if (entries.length === 1) {
      limits.push([name, amount]);
      continue;
    }
    const values = entries.map(entry => nonnegativeMoney.safeParse(entry.amount).data);
    const conflict = values.some(value => value === undefined || value !== values[0]);
    duplicates.push({ name, key: bankKey(name), entries, conflict });
    if (!conflict) limits.push([name, values[0]]);
  }
  return {
    meta: duplicates.length ? { ...meta, caps: Object.fromEntries(limits) } : meta,
    duplicates,
  };
}
