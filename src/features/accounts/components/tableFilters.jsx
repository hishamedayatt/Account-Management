import {
  G_ACTIVE,
  LAST_STEP,
  STAGE_BY_N,
  STAGE_META,
  STATUS,
  X_PAID,
  accDate,
  bankKey,
  bankLabel,
  bucketOf,
  compact,
  daysUntil,
  deptName,
  entName,
  gStatus,
  invTotals,
  isFinancing,
  lPaidDate,
  loadPref,
  money,
  num,
  paidRows,
  projName,
  projectState,
  projectStats,
  savePref,
  stageInfo,
  stageLabel,
  statusOf,
  ymd,
} from '../model';
import { MONTHS, useEffect, useLang, useMemo, useRef, useState, useT } from '../translations';
import * as ReactDOM from 'react-dom';
import { Icon } from './Icon';
import * as XLSX from 'xlsx';
import React from 'react';
import { Button, N } from './controls';

const XF_EVT = 'xf-filter',
  XF_WIN = ['od', 'd15', 'd30', 'd60', 'd90', 'later', 'paid', 'none'],
  xfWin = (e) => {
    if (statusOf(e) === 'paid') return 'paid';
    const t = daysUntil(e.dueDate);
    return t === null
      ? 'none'
      : t < 0
        ? 'od'
        : t <= 15
          ? 'd15'
          : t <= 30
            ? 'd30'
            : t <= 60
              ? 'd60'
              : t <= 90
                ? 'd90'
                : 'later';
  },
  xfKey = (d, r) => {
    const v = d.get(r);
    return d.t === 'date' ? (v ? String(v).slice(0, 7) : '') : v == null ? '' : String(v);
  },
  xfLabel = (d, k, lang, t) => {
    if (k === '') return t('xfEmpty');
    if (d.t === 'date') {
      const [y, m] = k.split('-');
      return MONTHS[lang][+m - 1] ? `${MONTHS[lang][+m - 1]} ${y}` : k;
    }
    return d.fmt ? d.fmt(k, lang, t) : k;
  },
  xfStageKey = (e) => {
    const t = stageInfo(e);
    return t ? 's:' + t.n : 'p:' + bucketOf(e);
  },
  xfStageLabel = (k, lang) => {
    if (k.startsWith('s:')) {
      const n = +k.slice(2),
        s = STAGE_BY_N[n];
      return s ? (n <= LAST_STEP ? `${n}. ${s[lang]}` : s[lang]) : k;
    }
    const b = k.slice(2);
    return STAGE_META[b] ? STAGE_META[b][lang] : b;
  },
  xfStageOrd = (k) =>
    k.startsWith('s:')
      ? +k.slice(2)
      : 20 + ['returned', 'stopped', 'noaction', 'other'].indexOf(k.slice(2)),
  xfBank = (k, lang) => bankLabel(k, lang, k.startsWith('x:') ? k.slice(2) : k);

const DIMS_ACC = [
    {
      k: 'bank',
      lab: 'thBank',
      get: (r) => bankKey(r.bank),
      fmt: xfBank,
    },
    {
      k: 'balDate',
      lab: 'thBalDate',
      t: 'date',
      get: (r) => accDate(r),
    },
    {
      k: 'name',
      lab: 'thAccName',
      get: (r) => r.name,
    },
    {
      k: 'available',
      lab: 'thAvail',
      t: 'num',
      get: (r) => num(r.available),
    },
    {
      k: 'hold',
      lab: 'thHold',
      t: 'num',
      get: (r) => num(r.hold),
    },
    {
      k: 'net',
      lab: 'thNet',
      t: 'num',
      get: (r) => num(r.available) - num(r.hold),
    },
    {
      k: 'hasHold',
      lab: 'xfHasHold',
      get: (r) => (num(r.hold) > 0 ? 'y' : 'n'),
      fmt: (k, l, t) => t(k === 'y' ? 'xfYes' : 'xfNo'),
    },
  ],
  DIMS_LIAB = [
    {
      k: 'beneficiary',
      lab: 'thBen',
      get: (r) => r.beneficiary,
    },
    {
      k: 'bank',
      lab: 'thBank',
      get: (r) => bankKey(r.bank),
      fmt: xfBank,
    },
    {
      k: 'type',
      lab: 'thType',
      get: (r) => r.type,
    },
    {
      k: 'ref',
      lab: 'thRef',
      get: (r) => r.ref,
    },
    {
      k: 'amount',
      lab: 'thAmount',
      t: 'num',
      get: (r) => num(r.amount),
    },
    {
      k: 'issueDate',
      lab: 'thIssue',
      t: 'date',
      get: (r) => r.issueDate,
    },
    {
      k: 'dueDate',
      lab: 'thDue',
      t: 'date',
      get: (r) => r.dueDate,
    },
    {
      k: 'purpose',
      lab: 'thPurpose',
      get: (r) => r.purpose,
    },
    {
      k: 'status',
      lab: 'thStatus',
      get: (r) => statusOf(r),
      fmt: (k, l) => (STATUS[k] ? STATUS[k][l] : k),
      order: ['critical', 'near', 'active', 'paid'],
    },
    {
      k: 'dueWin',
      lab: 'xfDueWin',
      get: xfWin,
      fmt: (k, l, t) => t('w_' + k),
      order: XF_WIN,
    },
  ],
  DIMS_GUAR = [
    {
      k: 'beneficiary',
      lab: 'thBen',
      get: (r) => r.beneficiary,
    },
    {
      k: 'dept',
      lab: 'thDept',
      get: (r) => r.dept || '',
      fmt: (k, l) => deptName(k, l),
    },
    {
      k: 'type',
      lab: 'thType',
      get: (r) => r.type,
    },
    {
      k: 'number',
      lab: 'thGNo',
      get: (r) => r.number,
    },
    {
      k: 'bank',
      lab: 'thBank',
      get: (r) => bankKey(r.bank),
      fmt: xfBank,
    },
    {
      k: 'amount',
      lab: 'thAmount',
      t: 'num',
      get: (r) => num(r.amount),
    },
    {
      k: 'margin',
      lab: 'fMarginAmt',
      t: 'num',
      get: (r) => num(r.marginAmount),
    },
    {
      k: 'expiryDate',
      lab: 'thExpiry',
      t: 'date',
      get: (r) => r.expiryDate,
    },
    {
      k: 'status',
      lab: 'thStatus',
      get: (r) => gStatus(r),
      fmt: (k, l) => (STATUS[k] ? STATUS[k][l] : k),
      order: ['critical', 'near', 'active', 'expired', 'cancelled', 'settled'],
    },
    {
      k: 'purpose',
      lab: 'lPurpose',
      get: (r) => r.purpose,
    },
  ],
  DIMS_INV = [
    {
      k: 'project',
      lab: 'c_project',
      get: (r) => r.project,
      fmt: (k, l) => projName(k, l),
    },
    {
      k: 'entity',
      lab: 'c_entity',
      get: (r) => r.entity,
      fmt: (k, l) => entName(k, l),
    },
    {
      k: 'no',
      lab: 'c_no',
      get: (r) => r.mostakhlasNo,
      num: 1,
    },
    {
      k: 'claim',
      lab: 'c_claim',
      get: (r) => r.claimNo,
      num: 1,
    },
    {
      k: 'period',
      lab: 'c_period',
      get: (r) => r.period,
    },
    {
      k: 'amount',
      lab: 'c_amount',
      t: 'num',
      get: (r) => num(r.amount),
    },
    {
      k: 'status',
      lab: 'c_status',
      get: (r) => r.status,
    },
    {
      k: 'stage',
      lab: 'c_stage',
      get: xfStageKey,
      fmt: xfStageLabel,
      ord: xfStageOrd,
    },
    {
      k: 'expected',
      lab: 'c_expected',
      t: 'date',
      get: (r) => r.expectedDate,
    },
    {
      k: 'phase',
      lab: 'xfPhase',
      get: (r) => bucketOf(r),
      fmt: (k, l) => (STAGE_META[k] ? STAGE_META[k][l] : k),
      order: ['claims', 'disb', 'pay', 'collected', 'returned', 'stopped', 'noaction', 'other'],
    },
  ],
  DIMS_PROJ = [
    {
      k: 'no',
      lab: 'thNo',
      get: (r) => r.p.no,
      num: 1,
    },
    {
      k: 'name',
      lab: 'fpName',
      get: (r) => r.p.name,
    },
    {
      k: 'guar',
      lab: 'fpGRef',
      get: (r) => r.p.guaranteeRef,
    },
    {
      k: 'total',
      lab: 'thTotal',
      t: 'num',
      get: (r) => r.st.total,
    },
    {
      k: 'coll',
      lab: 'thColl',
      t: 'num',
      get: (r) => r.st.collected,
    },
    {
      k: 'billed',
      lab: 'thBilled',
      t: 'num',
      get: (r) => r.st.billed,
    },
    {
      k: 'resid',
      lab: 'thResid',
      t: 'num',
      get: (r) => r.st.residual,
    },
    {
      k: 'exec',
      lab: 'thExec',
      t: 'num',
      get: (r) => Math.round(r.st.execPct * 10) / 10,
    },
    {
      k: 'endDate',
      lab: 'fpEnd',
      t: 'date',
      get: (r) => r.p.endDate,
    },
    {
      k: 'owner',
      lab: 'fpOwner',
      get: (r) => r.p.owner,
    },
    {
      k: 'state',
      lab: 'fpStatus',
      get: (r) => r.state,
      fmt: (k, l, t) => t(k),
      order: ['ongoing', 'notStarted', 'finished'],
    },
    {
      k: 'startDate',
      lab: 'fpStart',
      t: 'date',
      get: (r) => r.p.startDate,
    },
  ];

const X_ACC = [
    {
      h: 'thBank',
      v: (r) => r.bank,
    },
    {
      h: 'thAccName',
      v: (r) => r.name,
    },
    {
      h: 'thBalDate',
      v: (r) => accDate(r) || '',
    },
    {
      h: 'thAvail',
      v: (r) => num(r.available),
      sum: 1,
    },
    {
      h: 'thHold',
      v: (r) => num(r.hold),
      sum: 1,
    },
    {
      h: 'thNet',
      v: (r) => num(r.available) - num(r.hold),
      sum: 1,
    },
  ],
  X_LIAB = [
    {
      h: 'thBen',
      v: (r) => r.beneficiary,
    },
    {
      h: 'thBank',
      v: (r) => r.bank,
    },
    {
      h: 'thType',
      v: (r) => r.type,
    },
    {
      h: 'thRef',
      v: (r) => r.ref,
    },
    {
      h: 'thAmount',
      v: (r) => num(r.amount),
      sum: 1,
    },
    {
      h: 'thIssue',
      v: (r) => r.issueDate,
    },
    {
      h: 'thDue',
      v: (r) => r.dueDate,
    },
    {
      h: 'pdPaid',
      v: (r) => (statusOf(r) === 'paid' ? lPaidDate(r) : ''),
    },
    {
      h: 'xfDays',
      v: (r) => (statusOf(r) === 'paid' ? '' : daysUntil(r.dueDate)),
      nf: '0',
    },
    {
      h: 'thStatus',
      v: (r, l) => STATUS[statusOf(r)][l],
    },
    {
      h: 'thPurpose',
      v: (r) => r.purpose,
    },
    {
      h: 'fNotes',
      v: (r) => r.notes,
    },
  ],
  X_GUAR = [
    {
      h: 'thBen',
      v: (r) => r.beneficiary,
    },
    {
      h: 'thDept',
      v: (r, l) => deptName(r.dept, l),
    },
    {
      h: 'thType',
      v: (r) => r.type,
    },
    {
      h: 'thGNo',
      v: (r) => r.number,
    },
    {
      h: 'thBank',
      v: (r, l) => bankLabel(bankKey(r.bank), l, r.bank),
    },
    {
      h: 'thAmount',
      v: (r) => num(r.amount),
      sum: 1,
    },
    {
      h: 'fMarginPct',
      v: (r) => num(r.marginPct),
      nf: '0.##',
    },
    {
      h: 'fMarginAmt',
      v: (r) => num(r.marginAmount),
      sum: 1,
    },
    {
      h: 'fIssue',
      v: (r) => r.issueDate,
    },
    {
      h: 'thExpiry',
      v: (r) => r.expiryDate,
    },
    {
      h: 'xfDays',
      v: (r) => (G_ACTIVE.includes(gStatus(r)) ? daysUntil(r.expiryDate) : ''),
      nf: '0',
    },
    {
      h: 'thStatus',
      v: (r, l) => (STATUS[gStatus(r)] || {})[l] || gStatus(r),
    },
    {
      h: 'lPurpose',
      v: (r) => r.purpose,
    },
    {
      h: 'fNotes',
      v: (r) => r.notes,
    },
  ],
  X_INV = [
    {
      h: 'c_project',
      v: (r, l) => projName(r.project, l),
    },
    {
      h: 'c_entity',
      v: (r, l) => entName(r.entity, l),
    },
    {
      h: 'c_no',
      v: (r) => r.mostakhlasNo,
    },
    {
      h: 'c_claim',
      v: (r) => r.claimNo,
    },
    {
      h: 'c_period',
      v: (r) => r.period,
    },
    {
      h: 'c_amount',
      v: (r) => num(r.amount),
      sum: 1,
    },
    {
      h: 'c_status',
      v: (r) => r.status,
    },
    {
      h: 'c_stage',
      v: (r, l) => stageLabel(r, l),
    },
    {
      h: 'xfPhase',
      v: (r, l) => STAGE_META[bucketOf(r)][l],
    },
    {
      h: 'c_expected',
      v: (r) => r.expectedDate || r.expectedRaw,
    },
  ],
  X_PROJ = [
    {
      h: 'thNo',
      v: (r) => r.p.no,
    },
    {
      h: 'fpName',
      v: (r) => r.p.name,
    },
    {
      h: 'fpOwner',
      v: (r) => r.p.owner,
    },
    {
      h: 'thTotal',
      v: (r) => r.st.total,
      sum: 1,
    },
    {
      h: 'thColl',
      v: (r) => r.st.collected,
      sum: 1,
    },
    {
      h: 'thBilled',
      v: (r) => r.st.billed,
      sum: 1,
    },
    {
      h: 'thResid',
      v: (r) => r.st.residual,
      sum: 1,
    },
    {
      h: 'thExec',
      v: (r) => Math.round(r.st.execPct * 10) / 10,
      nf: '0.0"%"',
    },
    {
      h: 'fpStart',
      v: (r) => r.p.startDate,
    },
    {
      h: 'fpEnd',
      v: (r) => r.p.endDate,
    },
    {
      h: 'fpGRef',
      v: (r) => r.p.guaranteeRef,
    },
    {
      h: 'fpStatus',
      v: (r, l, t) => t(r.state),
    },
    {
      h: 'thNotes',
      v: (r) => r.p.notes,
    },
  ];

function xfSend(id, f) {
  window.dispatchEvent(
    new CustomEvent(XF_EVT, {
      detail: {
        id,
        f,
      },
    }),
  );
}

function xfJump(id, f) {
  xfSend(id, f);
  setTimeout(() => {
    const e = document.getElementById('xf-' + id);
    e &&
      e.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
  }, 60);
}

function useColFilters(id, dims) {
  const [f, setF] = useState({});
  useEffect(() => {
    const h = (ev) => {
      const d = ev.detail || {};
      d.id === id && setF(d.f || {});
    };
    return (window.addEventListener(XF_EVT, h), () => window.removeEventListener(XF_EVT, h));
  }, [id]);
  const byK = useMemo(() => Object.fromEntries(dims.map((d) => [d.k, d])), [dims]),
    pre = [],
    test = (r, skip) => {
      for (const k in f) {
        if (k === skip) continue;
        const d = byK[k];
        if (!d) continue;
        const v = f[k];
        if (d.t === 'num') {
          const x = num(d.get(r));
          if (v.min !== '' && v.min != null && x < num(v.min)) return !1;
          if (v.max !== '' && v.max != null && x > num(v.max)) return !1;
        } else if (!v.includes(xfKey(d, r))) return !1;
      }
      return !0;
    };
  return {
    id,
    dims,
    byK,
    f,
    sig: JSON.stringify(f),
    pre,
    n: Object.keys(f).length,
    test,
    pass: (r) => (pre.push(r), test(r)),
    set: (k, v) =>
      setF((p) => {
        const n = {
            ...p,
          },
          em =
            v == null ||
            (!Array.isArray(v) && (v.min === '' || v.min == null) && (v.max === '' || v.max == null));
        return (em ? delete n[k] : (n[k] = v), n);
      }),
    toggle: (k, val) =>
      setF((p) => {
        const c = p[k] || [],
          x = c.includes(val) ? c.filter((y) => y !== val) : [...c, val],
          n = {
            ...p,
          };
        return (x.length ? (n[k] = x) : delete n[k], n);
      }),
    clear: () => setF({}),
  };
}

function xfSorter(d, lang, t) {
  return d.order
    ? (a, b) =>
        d.order.indexOf(a.key) +
        99 * (d.order.indexOf(a.key) < 0) -
        (d.order.indexOf(b.key) + 99 * (d.order.indexOf(b.key) < 0))
    : d.ord
      ? (a, b) => d.ord(a.key) - d.ord(b.key)
      : d.t === 'date'
        ? (a, b) => (a.key === '' ? '￿' : a.key).localeCompare(b.key === '' ? '￿' : b.key)
        : (a, b) =>
            (a.key === '') - (b.key === '') ||
            String(a.l).localeCompare(String(b.l), lang === 'ar' ? 'ar' : 'en', {
              numeric: !0,
            });
}

function xfGroups(cf, d, lang, t, val) {
  const m = new Map();
  return (
    cf.pre.forEach((r) => {
      if (!cf.test(r, d.k)) return;
      const k = xfKey(d, r),
        o = m.get(k) || {
          key: k,
          n: 0,
          sum: 0,
        };
      (o.n++, (o.sum += val ? val(r) : 0), m.set(k, o));
    }),
    (cf.f[d.k] || []).forEach((k) => {
      m.has(k) ||
        m.set(k, {
          key: k,
          n: 0,
          sum: 0,
        });
    }),
    [...m.values()].map((o) => ({
      ...o,
      l: xfLabel(d, o.key, lang, t),
    }))
  );
}

function XfPop({ anchor: e, onClose: t, children: s, width: o = 290 }) {
  const r = useRef(null),
    [c, a] = useState(null);
  return (
    useEffect(() => {
      if (!e) return;
      const i = () => {
        const p = e.getBoundingClientRect(),
          W = Math.min(o, window.innerWidth - 16),
          rtl = document.documentElement.getAttribute('dir') === 'rtl';
        let l = rtl ? p.right - W : p.left;
        l = Math.max(8, Math.min(l, window.innerWidth - W - 8));
        const below = window.innerHeight - p.bottom - 12,
          above = p.top - 12,
          up = below < 240 && above > below,
          H = Math.min(380, up ? above : below);
        a({
          left: l,
          width: W,
          maxHeight: Math.max(160, H),
          ...(up
            ? {
                bottom: window.innerHeight - p.top + 4,
              }
            : {
                top: p.bottom + 4,
              }),
        });
      };
      i();
      const n = (p) => {
          r.current && !r.current.contains(p.target) && !e.contains(p.target) && t();
        },
        u = (p) => p.key === 'Escape' && t(),
        d = (p) => {
          (r.current && r.current.contains(p.target)) || t();
        };
      return (
        document.addEventListener('mousedown', n),
        document.addEventListener('keydown', u),
        window.addEventListener('resize', t),
        window.addEventListener('scroll', d, !0),
        () => {
          (document.removeEventListener('mousedown', n),
            document.removeEventListener('keydown', u),
            window.removeEventListener('resize', t),
            window.removeEventListener('scroll', d, !0));
        }
      );
    }, []),
    ReactDOM.createPortal(
      <div
        ref={r}
        className={'xf-pop'}
        role={'dialog'}
        style={
          c || {
            visibility: 'hidden',
            top: 0,
            left: 0,
          }
        }
      >
        {s}
      </div>,
      document.body,
    )
  );
}

function XfList({ cf: e, d: t }) {
  const s = useT(),
    o = useLang(),
    [r, c] = useState(''),
    a = xfGroups(e, t, o, s).sort(xfSorter(t, o, s)),
    i = a.map((p) => p.key),
    n = e.f[t.k] || null,
    u = r.trim().toLowerCase(),
    d = u ? a.filter((p) => String(p.l).toLowerCase().includes(u)) : a,
    b = (p) => !n || n.includes(p),
    S = (p) => {
      let l = n ? [...n] : [...i];
      ((l = l.includes(p) ? l.filter((x) => x !== p) : [...l, p]),
        i.every((x) => l.includes(x)) ? e.set(t.k, null) : e.set(t.k, l));
    };
  return (
    <div className={'xf-col'}>
      <input
        className={'xf-in'}
        placeholder={s('msSearch')}
        value={r}
        onChange={(p) => c(p.target.value)}
        autoFocus={!0}
      />
      <div className={'xf-row xf-acts'}>
        <button
          type={'button'}
          className={'xf-link'}
          onClick={() => {
            if (!u) return e.set(t.k, null);
            const l = [...new Set([...(n || i), ...d.map((x) => x.key)])];
            i.every((x) => l.includes(x)) ? e.set(t.k, null) : e.set(t.k, l);
          }}
        >
          {s('msAll')}
        </button>
        <button
          type={'button'}
          className={'xf-link xf-mut'}
          onClick={() => {
            if (!u) return e.set(t.k, []);
            const l = (n || i).filter((x) => !d.some((y) => y.key === x));
            e.set(t.k, l);
          }}
        >
          {s('msNone')}
        </button>
      </div>
      <div className={'xf-list'}>
        {d.map((p) => {
          const l = b(p.key);
          return (
            <div key={p.key} className={'xf-opt' + (p.n ? '' : ' xf-dim')}>
              <button
                type={'button'}
                role={'checkbox'}
                aria-checked={l}
                className={'xf-optb'}
                onClick={() => S(p.key)}
              >
                <span className={'xf-cb' + (l ? ' on' : '')}>
                  {l && <Icon name={'Check'} size={11} strokeWidth={3} />}
                </span>
                <span className={'xf-ell xf-grow'}>{p.l}</span>
                <span className={'xf-cnt tnum'}>{p.n}</span>
              </button>
              <button type={'button'} className={'xf-only'} onClick={() => e.set(t.k, [p.key])}>
                {s('xfOnly')}
              </button>
            </div>
          );
        })}
        {!d.length && <div className={'xf-emp'}>{'—'}</div>}
      </div>
    </div>
  );
}

function XfNum({ cf: e, d: t }) {
  const s = useT(),
    o = e.f[t.k] || {
      min: '',
      max: '',
    },
    r = e.pre.filter((a) => e.test(a, t.k)).map((a) => num(t.get(a))),
    c = (a, i) =>
      e.set(t.k, {
        ...o,
        [a]: i,
      });
  return (
    <div className={'xf-col'}>
      <div className={'xf-grid2'}>
        <label className={'xf-lab'}>
          {s('xfFrom')}
          <input
            className={'xf-in tnum'}
            dir={'ltr'}
            inputMode={'decimal'}
            value={o.min != null ? o.min : ''}
            onChange={(a) => c('min', a.target.value)}
            placeholder={'0'}
            autoFocus={!0}
          />
        </label>
        <label className={'xf-lab'}>
          {s('xfTo')}
          <input
            className={'xf-in tnum'}
            dir={'ltr'}
            inputMode={'decimal'}
            value={o.max != null ? o.max : ''}
            onChange={(a) => c('max', a.target.value)}
            placeholder={'∞'}
          />
        </label>
      </div>
      {r.length > 0 && (
        <div className={'xf-hint'}>{s('xfRange', money(Math.min(...r)), money(Math.max(...r)))}</div>
      )}
      <div className={'xf-row xf-acts'}>
        <button type={'button'} className={'xf-link xf-mut'} onClick={() => e.set(t.k, null)}>
          {s('clear')}
        </button>
      </div>
    </div>
  );
}

function XfCell({ cf: e, k: t }) {
  const s = useT(),
    o = useLang(),
    [r, c] = useState(!1),
    a = useRef(null);
  if (!t) return <th className={'xf-fth'} />;
  const i = e.byK[t],
    n = e.f[t],
    u = !!n;
  let d = s('xfAll');
  return (
    u &&
      (i.t === 'num'
        ? (d = [
            n.min !== '' && n.min != null ? '≥ ' + compact(num(n.min), o) : '',
            n.max !== '' && n.max != null ? '≤ ' + compact(num(n.max), o) : '',
          ]
            .filter(Boolean)
            .join(' '))
        : (d = n.length === 1 ? xfLabel(i, n[0], o, s) : n.length ? s('msSelected', n.length) : '0')),
    (
      <th className={'xf-fth'}>
        <button
          ref={a}
          type={'button'}
          className={'xf-btn' + (u ? ' on' : '')}
          onClick={() => c(!r)}
          title={s('xfFilterCol') + ' · ' + s(i.lab)}
          aria-expanded={r}
        >
          <Icon name={'Filter'} size={11} />
          <span className={'xf-ell xf-grow'}>{d}</span>
          {u ? (
            <span
              role={'button'}
              tabIndex={0}
              className={'xf-x'}
              aria-label={s('clear')}
              onClick={(b) => {
                (b.stopPropagation(), e.set(t, null), c(!1));
              }}
            >
              <Icon name={'X'} size={11} />
            </span>
          ) : (
            <Icon name={'ChevronDown'} size={11} />
          )}
        </button>
        {r && (
          <XfPop anchor={a.current} onClose={() => c(!1)}>
            <div className={'xf-pt'}>{s(i.lab)}</div>
            {i.t === 'num' ? <XfNum cf={e} d={i} /> : <XfList cf={e} d={i} />}
          </XfPop>
        )}
      </th>
    )
  );
}

function FilterRow({ cf: e, keys: t }) {
  return (
    <tr className={'xf-frow'}>
      {t.map((s, o) => (
        <XfCell key={o} cf={e} k={s} />
      ))}
    </tr>
  );
}

let XF_DL = null;

function xfDl() {
  return (
    XF_DL ||
      (XF_DL =
        window.claude && window.claude.use
          ? Promise.resolve(window.claude.use('downloads')).catch(() => null)
          : Promise.resolve(null)),
    XF_DL
  );
}

function xfSheet(cols, rows, lang, t, total) {
  const head = cols.map((c) => t(c.h)),
    body = rows.map((r) =>
      cols.map((c) => {
        const v = c.v(r, lang, t);
        return v == null ? '' : v;
      }),
    ),
    aoa = [head, ...body];
  total &&
    rows.length &&
    aoa.push(
      cols.map((c, i) =>
        i === 0 ? t('total') : c.sum ? rows.reduce((s, r) => s + num(c.v(r, lang, t)), 0) : '',
      ),
    );
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = cols.map((c, i) => ({
    wch: Math.min(
      48,
      Math.max(
        10,
        ...aoa.map(
          (r) => String(r[i] == null ? '' : typeof r[i] == 'number' ? money(r[i]) : r[i]).length + 2,
        ),
      ),
    ),
  }));
  const R = aoa.length;
  return (
    cols.forEach((c, ci) => {
      for (let ri = 1; ri < R; ri++) {
        const cell =
          ws[
            XLSX.utils.encode_cell({
              r: ri,
              c: ci,
            })
          ];
        cell && cell.t === 'n' && (cell.z = c.nf || '#,##0.00');
      }
    }),
    body.length &&
      (ws['!autofilter'] = {
        ref: XLSX.utils.encode_range({
          s: {
            r: 0,
            c: 0,
          },
          e: {
            r: body.length,
            c: cols.length - 1,
          },
        }),
      }),
    ws
  );
}

async function xfSave(name, sheets, lang, t) {
  const flash = (m, b) => window.__flash && window.__flash(m, b);
  if (!XLSX) {
    flash(t('invNoLib'), !0);
    return;
  }
  let blob;
  try {
    const wb = XLSX.utils.book_new();
    wb.Props = {
      Title: String(name),
      Company: 'Washnah وشنة',
      Author: 'Washnah وشنة',
    };
    (sheets.forEach((s) =>
      XLSX.utils.book_append_sheet(
        wb,
        s.ws,
        String(s.name)
          .replace(/[\\\/?*\[\]:]/g, ' ')
          .slice(0, 31),
      ),
    ),
      lang === 'ar' &&
        (wb.Workbook = {
          Views: [
            {
              RTL: !0,
            },
          ],
        }));
    const out = XLSX.write(wb, {
      bookType: 'xlsx',
      type: 'array',
    });
    blob = new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  } catch (e) {
    flash(t('xfFail'), !0);
    return;
  }
  const fn = `${name} ${ymd(new Date())}.xlsx`,
    dl = await xfDl();
  if (dl && dl.save) {
    try {
      (await dl.save({
        filename: fn,
        data: blob,
      }),
        flash(t('xfReady')));
    } catch (e) {
      const c = e && e.code;
      c === 'declined'
        ? flash(t('xfDeclined'))
        : c === 'rate_limited'
          ? flash(t('xfBusy'), !0)
          : flash(t('xfFail') + (c ? ' (' + c + ')' : ''), !0);
    }
    return;
  }
  try {
    const a = document.createElement('a');
    ((a.href = URL.createObjectURL(blob)),
      (a.download = fn),
      document.body.appendChild(a),
      a.click(),
      setTimeout(() => {
        (URL.revokeObjectURL(a.href), a.remove());
      }, 2e3),
      flash(t('xfReady')));
  } catch {
    flash(t('xfFail'), !0);
  }
}

function XfPanel({ cf: e, shown: t, valK: s, defDim: o, file: r, xcols: c, sheet: a }) {
  const i = useT(),
    n = useLang(),
    [u, d] = useState(o),
    [b, S] = useState(() => loadPref('xf_open_' + e.id, '1') === '1'),
    [h, $] = useState(!1),
    [T, L] = useState(!1),
    _ = e.byK[s],
    j = (g) => num(_.get(g)),
    E = e.dims.filter((g) => g.t !== 'num'),
    D = e.byK[u] || E[0],
    C = t.reduce((g, k) => g + j(k), 0),
    y = t.length,
    m = y ? Math.max(...t.map(j)) : 0,
    w = xfGroups(e, D, n, i, j),
    p =
      D.order || D.ord || D.t === 'date'
        ? w.sort(xfSorter(D, n, i))
        : w.sort((g, k) => Math.abs(k.sum) - Math.abs(g.sum) || k.n - g.n),
    R = Math.max(1, ...p.map((g) => Math.abs(g.sum))),
    H = p.reduce((g, k) => g + k.sum, 0) || 1,
    B = h ? p : p.slice(0, 8),
    P = e.f[D.k],
    M = Object.entries(e.f);
  return (
    <div className={'xf-panel'}>
      <div className={'xf-ph'}>
        <div className={'xf-row'}>
          <button
            type={'button'}
            className={'xf-tgl'}
            onClick={() => {
              (S(!b), savePref('xf_open_' + e.id, b ? '0' : '1'));
            }}
            aria-expanded={b}
          >
            <Icon name={'Layers'} size={15} />
            <span>{i('xfSummary')}</span>
            <Icon name={b ? 'ChevronUp' : 'ChevronDown'} size={14} />
          </button>
          {e.n > 0 && <span className={'xf-badge'}>{i('xfActive', e.n)}</span>}
        </div>
        <div className={'xf-row'}>
          {b && (
            <label className={'xf-row xf-small'}>
              {i('xfGroupBy')}
              <select
                className={'xf-sel'}
                value={D.k}
                onChange={(g) => {
                  (d(g.target.value), $(!1));
                }}
              >
                {E.map((g) => (
                  <option key={g.k} value={g.k}>
                    {i(g.lab)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {e.n > 0 && (
            <button type={'button'} className={'xf-b'} onClick={e.clear}>
              <Icon name={'FilterX'} size={14} />
              {i('xfClearAll')}
            </button>
          )}
          <button
            type={'button'}
            className={'xf-b xf-pri'}
            disabled={T || !y}
            title={i('xfExportTip')}
            onClick={async () => {
              L(!0);
              try {
                await xfSave(
                  r,
                  [
                    {
                      name: a,
                      ws: xfSheet(c, t, n, i, !0),
                    },
                  ],
                  n,
                  i,
                );
              } finally {
                L(!1);
              }
            }}
          >
            <Icon name={'FileDown'} size={14} />
            {T ? i('working') : i('xfExport')}
          </button>
        </div>
      </div>
      {b && (
        <React.Fragment>
          <div className={'xf-stats'}>
            {[
              [i('xfRecords'), i('xfOf', y, e.pre.length)],
              [i('xfSum') + ' · ' + i(_.lab), <N v={C} />],
              [i('xfAvg'), <N v={y ? C / y : 0} />],
              [i('xfMax'), <N v={m} />],
            ].map(([g, k], x) => (
              <div key={x} className={'xf-stat'}>
                <div className={'xf-sl'}>{g}</div>
                <div className={'xf-sv'}>{k}</div>
              </div>
            ))}
          </div>
          {M.length > 0 && (
            <div className={'xf-chips'}>
              {M.map(([g, k]) => {
                const x = e.byK[g];
                if (!x) return null;
                const l =
                  x.t === 'num'
                    ? [
                        k.min !== '' && k.min != null ? '≥ ' + money(num(k.min)) : '',
                        k.max !== '' && k.max != null ? '≤ ' + money(num(k.max)) : '',
                      ]
                        .filter(Boolean)
                        .join(' ')
                    : k.length
                      ? k
                          .slice(0, 3)
                          .map((A) => xfLabel(x, A, n, i))
                          .join('، ') + (k.length > 3 ? ` +${k.length - 3}` : '')
                      : '0';
                return (
                  <span key={g} className={'xf-chip'}>
                    <b>
                      {i(x.lab)}
                      {':'}
                    </b>
                    <span className={'xf-ell'}>{l}</span>
                    <button
                      type={'button'}
                      className={'xf-x'}
                      aria-label={i('clear')}
                      onClick={() => e.set(g, null)}
                    >
                      <Icon name={'X'} size={12} />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
          <div className={'xf-hint'}>{i('xfHint')}</div>
          <div className={'xf-bars'}>
            {B.map((g) => {
              const k = P ? P.includes(g.key) : !1,
                x = P && !k;
              return (
                <button
                  key={g.key}
                  type={'button'}
                  className={'xf-bar' + (k ? ' on' : '') + (x ? ' off' : '')}
                  onClick={() => e.toggle(D.k, g.key)}
                  aria-pressed={k}
                  title={g.l}
                >
                  <span className={'xf-ell xf-bl'}>{g.l}</span>
                  <span className={'xf-track'}>
                    <span
                      className={'xf-fill' + (g.sum < 0 ? ' neg' : '')}
                      style={{
                        width: `${g.sum ? Math.max(1.5, (Math.abs(g.sum) / R) * 100) : 0}%`,
                      }}
                    />
                  </span>
                  <span className={'xf-bv'}>
                    <N v={compact(g.sum, n)} className={'xf-strong'} />
                    <span className={'xf-mut'}>
                      {' · '}
                      {g.n}
                      {' · '}
                      {((g.sum / H) * 100).toFixed(0)}
                      {'%'}
                    </span>
                  </span>
                </button>
              );
            })}
            {!p.length && <div className={'xf-emp'}>{i('noData')}</div>}
          </div>
          {p.length > 8 && (
            <button type={'button'} className={'xf-link'} onClick={() => $(!h)}>
              {h ? i('xfLess') : i('xfMore', p.length)}
            </button>
          )}
        </React.Fragment>
      )}
    </div>
  );
}

function xfAllSheets(st, lang, t) {
  const A = st.accounts,
    L = st.liabilities,
    G = st.guarantees,
    I = st.invoices,
    P = (st.projects || [])
      .map((p) => {
        const s = projectStats(p, I);
        return {
          p,
          st: s,
          state: projectState(p, s),
        };
      })
      .sort((a, b) => (num(a.p.no) || 999) - (num(b.p.no) || 999)),
    av = A.reduce((s, r) => s + num(r.available), 0),
    hd = A.reduce((s, r) => s + num(r.hold), 0),
    open = L.filter((r) => statusOf(r) !== 'paid'),
    due = (q) =>
      open
        .filter((r) => {
          const d = daysUntil(r.dueDate);
          return d !== null && d <= q;
        })
        .reduce((s, r) => s + num(r.amount), 0),
    gA = G.filter((g) => !isFinancing(g.type) && G_ACTIVE.includes(gStatus(g))),
    iT = invTotals(I),
    pT = P.reduce(
      (s, x) => ({
        t: s.t + x.st.total,
        c: s.c + x.st.collected,
        b: s.b + x.st.billed,
        r: s.r + x.st.residual,
      }),
      {
        t: 0,
        c: 0,
        b: 0,
        r: 0,
      },
    ),
    rows = [
      [t('xfAsOf'), ymd(new Date()), ''],
      [t('kAvail'), av, A.length],
      [t('kHold'), hd, A.filter((r) => num(r.hold) > 0).length],
      [t('kNet'), av - hd, ''],
      [t('kDebt'), open.reduce((s, r) => s + num(r.amount), 0), open.length],
      [t('dueWithin', 30), due(30), ''],
      [t('dueWithin', 60), due(60), ''],
      [t('ovGuar'), gA.reduce((s, g) => s + num(g.amount), 0), gA.length],
      [t('ovInv'), iT.total, iT.count],
      [t('pkTotal'), pT.t, P.length],
      [t('pkColl'), pT.c, ''],
      [t('pkBilled'), pT.b, ''],
      [t('pkResid'), pT.r, ''],
      ['', '', ''],
      [t('xfByBank'), '', ''],
    ],
    bk = {};
  (A.forEach((r) => {
    const k = bankKey(r.bank);
    bk[k] = (bk[k] || 0) + num(r.available) - num(r.hold);
  }),
    Object.entries(bk)
      .sort((a, b) => b[1] - a[1])
      .forEach(([k, v]) => rows.push([xfBank(k, lang), v, ''])),
    rows.push(['', '', ''], [t('xfLiabByStatus'), '', '']));
  ['critical', 'near', 'active', 'paid'].forEach((s) => {
    const x = L.filter((r) => statusOf(r) === s);
    x.length && rows.push([STATUS[s][lang], x.reduce((a, r) => a + num(r.amount), 0), x.length]);
  });
  const ws = XLSX.utils.aoa_to_sheet([[t('xfItem'), t('xfValue'), t('xfCount')], ...rows]);
  ws['!cols'] = [
    {
      wch: 38,
    },
    {
      wch: 20,
    },
    {
      wch: 10,
    },
  ];
  for (let i = 1; i <= rows.length; i++) {
    const c =
      ws[
        XLSX.utils.encode_cell({
          r: i,
          c: 1,
        })
      ];
    c && c.t === 'n' && (c.z = '#,##0.00');
  }
  const by = (a, b, k) => String(a[k] || '').localeCompare(String(b[k] || ''));
  return [
    {
      name: t('xfShSummary'),
      ws,
    },
    {
      name: t('xfShAcc'),
      ws: xfSheet(
        X_ACC,
        [...A].sort((a, b) => by(a, b, 'bank')),
        lang,
        t,
        !0,
      ),
    },
    {
      name: t('xfShLiab'),
      ws: xfSheet(
        X_LIAB,
        [...L].sort((a, b) => by(a, b, 'dueDate')),
        lang,
        t,
        !0,
      ),
    },
    {
      name: t('pdSheet'),
      ws: xfSheet(X_PAID, paidRows(L, G), lang, t, !0),
    },
    {
      name: t('xfShGuar'),
      ws: xfSheet(
        X_GUAR,
        [...G].sort((a, b) => by(a, b, 'expiryDate')),
        lang,
        t,
        !0,
      ),
    },
    {
      name: t('xfShInv'),
      ws: xfSheet(X_INV, I, lang, t, !0),
    },
    {
      name: t('xfShProj'),
      ws: xfSheet(X_PROJ, P, lang, t, !0),
    },
  ];
}

function ExportAllBtn({ st: e }) {
  const t = useT(),
    s = useLang(),
    [o, r] = useState(!1);
  return (
    <Button
      variant={'outline'}
      disabled={o}
      onClick={async () => {
        r(!0);
        try {
          await xfSave(
            s === 'ar' ? 'لوحة النقد والالتزامات' : 'Cash dashboard',
            xfAllSheets(e, s, t),
            s,
            t,
          );
        } catch {
          window.__flash && window.__flash(t('xfFail'), !0);
        } finally {
          r(!1);
        }
      }}
      title={t('xfExportAll')}
    >
      <Icon name={'FileSpreadsheet'} size={16} className={'text-ok'} />
      {o ? t('working') : t('xfExportAll')}
    </Button>
  );
}

export {
  DIMS_ACC,
  DIMS_GUAR,
  DIMS_INV,
  DIMS_LIAB,
  DIMS_PROJ,
  ExportAllBtn,
  FilterRow,
  X_ACC,
  X_GUAR,
  X_INV,
  X_LIAB,
  X_PROJ,
  XfPanel,
  useColFilters,
  xfJump,
  xfSave,
  xfSheet,
};
