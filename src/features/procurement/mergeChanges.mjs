// Reapply only the editor's changed records to the server's latest snapshot.
function equal(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => Object.hasOwn(right, key) && equal(left[key], right[key]));
}

export function mergeChanges(base, edited, latest) {
  const merged = { ...latest };
  for (const key of ['projects', 'orders', 'shipments']) {
    const original = new Map(base[key].map((row) => [row.id, row]));
    const changes = new Map(edited[key].map((row) => [row.id, row]));
    const current = new Map(latest[key].map((row) => [row.id, row]));
    for (const id of new Set([...original.keys(), ...changes.keys()])) {
      const before = original.get(id);
      const after = changes.get(id);
      if (equal(before, after) || equal(current.get(id), after)) continue;
      if (!equal(current.get(id), before)) return null;
      if (after) current.set(id, after);
      else current.delete(id);
    }
    merged[key] = [...current.values()];
  }
  if (!equal(base.rates, edited.rates)) {
    if (!equal(base.rates, latest.rates) && !equal(edited.rates, latest.rates)) return null;
    merged.rates = edited.rates;
  }
  return merged;
}
