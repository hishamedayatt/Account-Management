import { reviewBankLimits } from './bankLimits';
import { validateFinanceRecord } from '@/lib/financeRules';
import { useEffect, useMemo, useRef, useState } from '../translations';
import { setLinks, uid, virtualLiabs } from '../model';
import { getAccountsDatabase } from './accountsDatabase';

// Validate the entire replacement before deleting old records or scheduling any writes.
function checkRows(collection, rows) {
  const seen = new Set();
  for (const row of rows) {
    validateFinanceRecord(collection, row.id, row);
    if (seen.has(row.id)) throw new Error('Duplicate record ID');
    seen.add(row.id);
  }
}

const FINANCE_REFRESH_MS = 30_000;

function useStore(canWrite, denyChange) {
  const [e, t] = useState('loading'),
    [s, o] = useState([]),
    [r, c] = useState([]),
    [a, i] = useState([]),
    [n, u] = useState(null),
    [d, b] = useState([]),
    [S, h] = useState(null),
    [$, T] = useState([]),
    [L, _] = useState([]),
    [fuD, setFuD] = useState(null),
    [tn, setTn] = useState([]),
    j = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    let D = [],
      C = !1;
    const y = () => {
      if (!C) t('unavailable');
    };
    return (
      getAccountsDatabase(canWrite, controller.signal)
        .then((w) => {
          if (C) return;
          if (!w) return y();
          j.current = w;
          const p = (g) =>
            g.docs.map((k) => ({
              ...k.data(),
              id: k.id,
            }));
          (D.push(
            w.collection('accounts').onSnapshot(
              (g) => {
                (o(p(g)), t(w.local ? 'browser' : 'db'));
              },
              () => y(),
            ),
          ),
            D.push(
              w.collection('liabilities').onSnapshot(
                (g) => {
                  (c(p(g)), t(w.local ? 'browser' : 'db'));
                },
                () => y(),
              ),
            ),
            D.push(
              w.collection('guarantees').onSnapshot(
                (g) => i(p(g)),
                () => {},
              ),
            ),
            D.push(
              w.doc('meta/register').onSnapshot(
                (g) => u(g.exists ? g.data() : null),
                () => {},
              ),
            ),
            D.push(
              w.collection('invoices').onSnapshot(
                (g) => b(p(g)),
                () => {},
              ),
            ),
            D.push(
              w.collection('regsnap').onSnapshot(
                (g) => T(p(g)),
                () => {},
              ),
            ),
            D.push(
              w.collection('projects').onSnapshot(
                (g) => _(p(g)),
                () => {},
              ),
            ),
            D.push(
              w.doc('meta/invoices').onSnapshot(
                (g) => h(g.exists ? g.data() : null),
                () => {},
              ),
            ),
            D.push(
              w.doc('meta/followup').onSnapshot(
                (g) => setFuD(g.exists ? g.data() : null),
                () => {},
              ),
            ),
            D.push(
              w.collection('tenders').onSnapshot(
                (g) => setTn(p(g)),
                () => {},
              ),
            ));
          const refresh = async () => {
            if (document.visibilityState !== 'visible') return;
            if (await w.refresh() === 'unauthorized') y();
          };
          const interval = setInterval(refresh, FINANCE_REFRESH_MS);
          window.addEventListener('focus', refresh);
          document.addEventListener('visibilitychange', refresh);
          D.push(() => {
            clearInterval(interval);
            window.removeEventListener('focus', refresh);
            document.removeEventListener('visibilitychange', refresh);
          });
        })
        .catch(() => { if (!C) t('unavailable'); }),
      () => {
        controller.abort();
        ((C = !0), D.forEach((w) => w && w()));
      }
    );
  }, [canWrite]);
  const E = useMemo(() => {
    const D = ({ id: B, ...P }) => P,
      C = () => j.current,
      y = async (B, P, M) => {
        const F = P.id || uid();
        C()
          ? await j.current
              .collection(B)
              .doc(F)
              .set(
                D({
                  ...P,
                  id: F,
                }),
              )
          : M((f) =>
              f.some((V) => V.id === F)
                ? f.map((V) =>
                    V.id === F
                      ? {
                          ...P,
                          id: F,
                        }
                      : V,
                  )
                : [
                    ...f,
                    {
                      ...P,
                      id: F,
                    },
                  ],
            );
      },
      m = async (B, P, M) => {
        C() ? await j.current.collection(B).doc(P).delete() : M((F) => F.filter((f) => f.id !== P));
      },
      w = async (B, P) => {
        for (let M = 0; M < B.length; M += 10) await Promise.all(B.slice(M, M + 10).map(P));
      };
    return {
      replaceRegsnap: async (B) => {
        checkRows('regsnap', B);
        const P = {
          ...(n || {}),
          syncedAt: new Date().toISOString(),
          source: 'csv',
          count: B.length,
        };
        if (C()) {
          const M = j.current,
            F = new Set(B.map((f) => f.id));
          (await w(
            $.filter((f) => !F.has(f.id)),
            (f) => M.collection('regsnap').doc(f.id).delete(),
          ),
            await w(B, (f) => M.collection('regsnap').doc(f.id).set(D(f))),
            await M.doc('meta/register').set(P));
        } else (T(B), u(P));
      },
      adoptMany: async (B) => {
        checkRows('guarantees', B.filter(item => item.op !== 'del').map(item => item.row));
        if (C()) {
          const P = j.current;
          await w(B, (M) =>
            M.op === 'del'
              ? P.collection('guarantees').doc(M.id).delete()
              : P.collection('guarantees').doc(M.row.id).set(D(M.row)),
          );
        } else
          i((P) => {
            let M = [...P];
            return (
              B.forEach((F) => {
                F.op === 'del'
                  ? (M = M.filter((f) => f.id !== F.id))
                  : (M = M.some((f) => f.id === F.row.id)
                      ? M.map((f) => (f.id === F.row.id ? F.row : f))
                      : [...M, F.row]);
              }),
              M
            );
          });
      },
      replaceInvoices: async (B, P, M) => {
        checkRows('invoices', B);
        const F = {
          summary: P,
          fileName: M || '',
          syncedAt: new Date().toISOString(),
          count: B.length,
        };
        if (C()) {
          const f = j.current,
            V = new Set(B.map((W) => W.id));
          (await w(
            d.filter((W) => !V.has(W.id)),
            (W) => f.collection('invoices').doc(W.id).delete(),
          ),
            await w(B, (W) => f.collection('invoices').doc(W.id).set(D(W))),
            await f.doc('meta/invoices').set(F));
        } else (b(B), h(F));
      },
      saveGuarantee: async (B) => {
        const savedId = B.id || uid();
        const nextG = { ...B, id: savedId };
        await y('guarantees', nextG, i);
        const linkedProjects = L.filter((proj) => proj.guaranteeId === savedId && (proj.guaranteeRef || '') !== (nextG.number || ''));
        if (linkedProjects.length) {
          await w(linkedProjects, (proj) => y('projects', { ...proj, guaranteeRef: nextG.number || '', editedAt: new Date().toISOString() }, _));
        }
        const linkedTenders = tn.filter((t) => t.bondId === savedId && ((t.bondNo || '') !== (nextG.number || '') || (t.bank || '') !== (nextG.bank || '')));
        if (linkedTenders.length) {
          await w(linkedTenders, (t) => y('tenders', { ...t, bondNo: nextG.number || '', bank: nextG.bank || t.bank || '' }, setTn));
        }
      },
      saveTender: (B) => y('tenders', B, setTn),
      deleteTender: (B) => m('tenders', B, setTn),
      replaceTenders: async (dp, B, X = []) => {
        checkRows('tenders', B);
        const F = new Set(B.map((f) => f.id)),
          gone = tn.filter((f) => f.dept === dp && !F.has(f.id) && (!f.manual || X.includes(f.id)));
        if (C()) {
          const M = j.current;
          (await w(gone, (f) => M.collection('tenders').doc(f.id).delete()),
            await w(B, (f) => M.collection('tenders').doc(f.id).set(D(f))));
        } else {
          const gi = new Set(gone.map((f) => f.id));
          setTn((P) => [...P.filter((f) => !gi.has(f.id) && !F.has(f.id)), ...B]);
        }
      },
      deleteGuarantee: async (B) => {
        await m('guarantees', B, i);
        const linkedProjects = L.filter((proj) => proj.guaranteeId === B);
        if (linkedProjects.length) {
          await w(linkedProjects, (proj) => y('projects', { ...proj, guaranteeId: '', guaranteeRef: '', editedAt: new Date().toISOString() }, _));
        }
        const linkedTenders = tn.filter((t) => t.bondId === B);
        if (linkedTenders.length) {
          await w(linkedTenders, (t) => y('tenders', { ...t, bondId: '' }, setTn));
        }
      },
      saveInvoice: (B) => y('invoices', B, b),
      saveFollowup: async (B) => {
        C() ? await j.current.doc('meta/followup').set(B) : setFuD(B);
      },
      saveProject: (B) => {
        const linkedG = B.guaranteeId ? a.find((g) => g.id === B.guaranteeId) : null;
        return y(
          'projects',
          {
            ...B,
            ...(linkedG && !B.guaranteeRef ? { guaranteeRef: linkedG.number || '' } : {}),
            editedAt: new Date().toISOString(),
          },
          _,
        );
      },
      deleteProject: (B) => m('projects', B, _),
      deleteInvoice: (B) => m('invoices', B, b),
      saveCaps: async (B) => {
        const P = {
          ...(n || {}),
          caps: B,
        };
        C() ? await j.current.doc('meta/register').set(P) : u(P);
      },
      saveCovered: async (B) => {
        const P = {
          ...(n || {}),
          covered: B,
        };
        C() ? await j.current.doc('meta/register').set(P) : u(P);
      },
      saveAccount: (B) =>
        y(
          'accounts',
          {
            ...B,
            editedAt: new Date().toISOString(),
          },
          o,
        ),
      deleteAccount: (B) => m('accounts', B, o),
      saveLiability: (B) => {
        const { virtual: _v, ...x } = B;
        return y('liabilities', x, c);
      },
      deleteLiability: (B) => m('liabilities', B, c),
      replaceAll: async (B, P) => {
        checkRows('accounts', B);
        checkRows('liabilities', P);
        if (C()) {
          const M = j.current;
          (await w(s, (F) => M.collection('accounts').doc(F.id).delete()),
            await w(r, (F) => M.collection('liabilities').doc(F.id).delete()),
            await w(B, (F) => M.collection('accounts').doc(F.id).set(D(F))),
            await w(P, (F) => M.collection('liabilities').doc(F.id).set(D(F))));
        } else (o(B), c(P));
      },
      replaceGuarantees: async (B) => {
        checkRows('guarantees', B);
        const P = {
          ...(n || {}),
          syncedAt: new Date().toISOString(),
          source: 'csv',
          count: B.length,
        };
        if (C()) {
          const M = j.current,
            F = new Set(B.map((f) => f.id));
          (await w(
            a.filter((f) => !F.has(f.id)),
            (f) => M.collection('guarantees').doc(f.id).delete(),
          ),
            await w(B, (f) => M.collection('guarantees').doc(f.id).set(D(f))),
            await M.doc('meta/register').set(P));
        } else (i(B), u(P));
      },
    };
  }, [e, s, r, a, n, d, $, L, tn]);
  const actions = useMemo(() => {
    if (canWrite && e === 'db') return E;
    if (canWrite) {
      const unavailable = async () => { throw new Error('Account data unavailable'); };
      return Object.fromEntries(Object.keys(E).map((key) => [key, unavailable]));
    }
    async function denied() {
      denyChange();
      throw new Error('Read-only access');
    }
    return Object.fromEntries(Object.keys(E).map((key) => [key, denied]));
  }, [E, e, canWrite, denyChange]);
  useMemo(() => setLinks(a, r), [a, r]);
  const limits = useMemo(() => reviewBankLimits(n), [n]);
  const vL = useMemo(() => virtualLiabs(a, r), [a, r]),
    effL = useMemo(() => (vL.length ? [...r, ...vL] : r), [r, vL]);
  return {
    database: j.current,
    followup: fuD,
    mode: e,
    accounts: s,
    liabilities: effL,
    guarantees: a,
    meta: limits.meta,
    duplicateLimits: limits.duplicates,
    invoices: d,
    invMeta: S,
    regsnap: $,
    projects: L,
    tenders: tn,
    ...actions,
  };
}

export { useStore };
