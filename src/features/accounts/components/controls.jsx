import {
  BANK_LOGOS,
  COLLECTED_N,
  DEPT_META,
  ENT_LOGOS,
  PHASES,
  STAGES,
  STAGE_BY_N,
  STAGE_META,
  STAGE_VERSION,
  STATUS,
  bucketOf,
  deptName,
  entName,
  money,
  num,
  projName,
  stageInfo,
  stageLabel,
} from '../model';
import { useEffect, useLang, useRef, useState, useT } from '../translations';
import { Icon } from './Icon';
import { Children, cloneElement, isValidElement } from 'react';
import { FieldError, invalidField } from '@/components/FormErrors';

function N({ v: e, className: t = '' }) {
  return (
    <bdi dir={'ltr'} className={'tnum ' + t}>
      {typeof e == 'number' ? money(e) : e}
    </bdi>
  );
}

function useDueLabel() {
  const e = useT();
  return (t) =>
    t === null
      ? '\u2014'
      : t < 0
        ? e('overdue', -t)
        : t === 0
          ? e('dToday')
          : t === 1
            ? e('dTomorrow')
            : e('dIn', t);
}

function Button({ children: e, variant: t = 'ghost', className: s = '', ...o }) {
  const r =
      'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium px-3 h-9 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-50',
    c = {
      primary: 'bg-accent text-onaccent hover:bg-accent/90',
      ghost: 'text-ink hover:bg-surface2',
      outline: 'border border-line text-ink hover:bg-surface2',
      danger: 'bg-crit text-white hover:bg-crit/90',
    }[t];
  return (
    <button type={'button'} className={`${r} ${c} ${s}`} {...o}>
      {e}
    </button>
  );
}

function LinkBtn({ href: e, children: t, className: s = '' }) {
  return (
    <a
      href={e}
      target={'_blank'}
      rel={'noopener noreferrer'}
      className={`inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium px-3 h-9 border border-line text-ink hover:bg-surface2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${s}`}
    >
      {t}
    </a>
  );
}

function IconBtn({ icon: e, label: t, onClick: s, tone: o = '', ...rest }) {
  return (
    <button
      type={'button'}
      onClick={s}
      title={t}
      aria-label={t}
      className={`inline-grid place-items-center w-8 h-8 rounded-md text-muted hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-40 disabled:pointer-events-none ${o}`}
      {...rest}
    >
      <Icon name={e} size={16} />
    </button>
  );
}

function StatusPill({ status: e }) {
  const t = useLang(),
    s = STATUS[e] || STATUS.active;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${s.cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s[t]}
    </span>
  );
}

function Modal({ open: e, onClose: t, title: s, children: o, width: r = 'max-w-lg' }) {
  const c = useT();
  return (
    useEffect(() => {
      if (!e) return;
      const a = (i) => i.key === 'Escape' && t();
      return (window.addEventListener('keydown', a), () => window.removeEventListener('keydown', a));
    }, [e, t]),
    e ? (
      <div
        className={'fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4'}
        role={'dialog'}
        aria-modal={'true'}
      >
        <div className={'absolute inset-0 bg-black/45'} onClick={t} />
        <div
          className={`relative w-full ${r} max-h-[92vh] overflow-y-auto bg-surface text-ink rounded-t-xl sm:rounded-xl border border-line shadow-2xl`}
        >
          <div
            className={
              'sticky top-0 z-20 bg-surface flex items-center justify-between gap-3 px-5 py-4 border-b border-line'
            }
          >
            <h3 className={'font-display text-base font-semibold'}>{s}</h3>
            <IconBtn icon={'X'} label={c('close')} onClick={t} />
          </div>
          <div className={'p-5'}>{o}</div>
        </div>
      </div>
    ) : null
  );
}

function Field({ label: e, id: t, children: s, hint: o, className: r = '', feedback }) {
  return (
    <div className={`flex flex-col gap-1.5 ${r}`}>
      <label htmlFor={t} className="flex flex-col gap-1.5">
        <span className={'text-xs font-medium text-muted'}>{e}</span>
        {feedback ? Children.map(s, child => (
          isValidElement(child) && child.props.id === t
            ? cloneElement(child, invalidField(feedback, child.props['aria-describedby']))
            : child
        )) : s}
      </label>
      <FieldError feedback={feedback} />
      {o && <span className={'text-[11px] text-muted'}>{o}</span>}
    </div>
  );
}

const baseCtl =
    'h-10 rounded-md border border-line bg-bg px-3 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent',
  inputCls = baseCtl + ' w-full',
  numInput = inputCls + ' tnum';

function Confirm({ state: e, onClose: t }) {
  const s = useT(),
    [o, r] = useState(!1);
  return e ? (
    <Modal open={!0} onClose={o ? () => {} : t} title={e.title} width={'max-w-md'}>
      <p className={'text-sm text-muted leading-7'}>{e.body}</p>
      <div className={'flex justify-end gap-2 mt-5'}>
        <Button variant={'outline'} onClick={t} disabled={o}>
          {s('back')}
        </Button>
        <Button
          variant={e.danger ? 'danger' : 'primary'}
          disabled={o}
          onClick={async () => {
            r(!0);
            try {
              await e.onConfirm();
            } finally {
              (r(!1), t());
            }
          }}
        >
          {o ? s('working') : e.action}
        </Button>
      </div>
    </Modal>
  ) : null;
}

function Kpi({ icon, label, value, sub, tone, children, onClick }) {
  const lang = useLang();
  const Tag = onClick ? 'button' : 'div';
  const displayValue = typeof value === 'number' ? money(value) : String(value);
  const highlight = tone && !['text-ink', 'text-accent'].includes(tone) ? tone : '';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={
        'bg-surface border border-line rounded-lg wl-kpi p-4 flex flex-col gap-3 min-w-0' +
        (onClick ? ' text-start hover:bg-surface2/40 group' : '')
      }
    >
      <div className="flex items-center gap-3 w-full">
        <span className="wl-kico">
          <Icon name={icon} size={22} />
        </span>
        <span className="text-sm font-semibold text-ink leading-tight">{label}</span>
        {onClick && (
          <Icon
            name={lang === 'ar' ? 'ArrowUpLeft' : 'ArrowUpRight'}
            size={16}
            className="ms-auto opacity-0 group-hover:opacity-100 transition-opacity text-muted"
          />
        )}
      </div>
      <div
        className={'wl-kval wl-num ' + highlight}
        style={{ '--value-chars': Math.max(13, displayValue.length) }}
      >
        <N v={displayValue} />
      </div>
      {sub && <div className="text-xs text-muted pt-2 border-t border-line w-full">{sub}</div>}
      {children}
    </Tag>
  );
}

function SortHead({ label: e, k: t, sort: s, setSort: o, className: r = '' }) {
  const c = s.key === t;
  return (
    <th className={`px-3 py-2.5 font-medium ${r}`}>
      <button
        type={'button'}
        onClick={() =>
          o({
            key: t,
            dir: c && s.dir === 'asc' ? 'desc' : 'asc',
          })
        }
        className={`inline-flex items-center gap-1 hover:text-ink ${c ? 'text-ink' : ''}`}
      >
        {e}
        <Icon name={c ? (s.dir === 'asc' ? 'ArrowUp' : 'ArrowDown') : 'ArrowUpDown'} size={13} />
      </button>
    </th>
  );
}

function StageSelect({ value: e, ver: t, stage: s, onChange: o, className: r, id: c }) {
  const a = useLang(),
    i =
      s &&
      !stageInfo({
        stageNo: e,
        stageV: t,
        stage: s,
      })
        ? s
        : '',
    n = stageInfo({
      stageNo: e,
      stageV: t,
      stage: s,
    }),
    u = n ? String(n.n) : i ? 'legacy' : '';
  return (
    <select
      id={c}
      className={r}
      value={u}
      aria-label={'stage'}
      onChange={(d) => {
        const b = d.target.value;
        if (b === 'legacy') return;
        if (!b) return o(null, '');
        const S = STAGE_BY_N[+b];
        o(S.n, S.ar, STAGE_VERSION);
      }}
    >
      <option value={''}>{'\u2014'}</option>
      {i && <option value={'legacy'}>{i}</option>}
      {['claims', 'disb', 'pay'].map((d) => (
        <optgroup key={d} label={`${PHASES[d][a]} (${PHASES[d].range})`}>
          {STAGES.filter((b) => b.phase === d).map((b) => (
            <option key={b.n} value={b.n}>
              {b.n}
              {'. '}
              {b[a]}
            </option>
          ))}
        </optgroup>
      ))}
      <optgroup label={STAGE_META.collected[a]}>
        <option value={String(COLLECTED_N)}>{STAGE_META.collected[a]}</option>
      </optgroup>
    </select>
  );
}

function StagePill({ x: e, stage: t }) {
  const s = useLang(),
    o = e || {
      stage: t,
    },
    r = bucketOf(o),
    c = STAGE_META[r],
    a = stageInfo(o);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${c.cls}`}
      title={`${a && PHASES[a.phase] ? PHASES[a.phase][s] + ' \u2014 ' : ''}${o.stage || ''}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.dot}`} />
      <span className={'line-clamp-1'}>{stageLabel(o, s)}</span>
    </span>
  );
}

function InvoiceCard({ x: e }) {
  const t = useT(),
    s = useLang();
  return (
    <div className={'rounded-md border border-ok/40 p-3 flex flex-col gap-2'}>
      <div className={'flex items-start justify-between gap-3'}>
        <div className={'min-w-0'}>
          <div className={'text-[11px] font-medium text-ok flex items-center gap-1'}>
            <Icon name={'ArrowDownLeft'} size={13} />
            {t('invCardT')} {e.mostakhlasNo ? '#' + e.mostakhlasNo : ''}
          </div>
          <div className={'font-medium text-sm flex items-center gap-2'}>
            <EntLogo k={e.entity} />
            <span>{projName(e.project, s)}</span>
          </div>
          <div className={'text-xs text-muted'}>{entName(e.entity, s)}</div>
        </div>
        <StagePill x={e} />
      </div>
      <div className={'grid grid-cols-2 gap-2 text-xs'}>
        <div>
          <div className={'text-muted'}>{t('c_amount')}</div>
          <N v={num(e.amount)} className={'font-semibold text-sm'} />
        </div>
        <div>
          <div className={'text-muted'}>{t('c_expected')}</div>
          <N v={e.expectedDate || e.expectedRaw || t('noDate')} />
        </div>
        {e.period && (
          <div>
            <div className={'text-muted'}>{t('c_period')}</div>
            <div>{e.period}</div>
          </div>
        )}
        {e.claimNo && (
          <div>
            <div className={'text-muted'}>{t('c_claim')}</div>
            <bdi dir={'ltr'}>{e.claimNo}</bdi>
          </div>
        )}
      </div>
    </div>
  );
}

function MultiSelect({ id: e, allLabel: t, value: s, onChange: o, groups: r, search: c, wide: a }) {
  const i = useT(),
    [n, u] = useState(!1),
    [d, b] = useState(''),
    S = useRef(null);
  useEffect(() => {
    if (!n) return;
    const j = (D) => {
        S.current && !S.current.contains(D.target) && u(!1);
      },
      E = (D) => D.key === 'Escape' && u(!1);
    return (
      document.addEventListener('mousedown', j),
      document.addEventListener('keydown', E),
      () => {
        (document.removeEventListener('mousedown', j), document.removeEventListener('keydown', E));
      }
    );
  }, [n]);
  const h = r.flatMap((j) => j.options),
    $ = (j) => (h.find((E) => E.v === j) || {}).l || j,
    T = s.length ? (s.length === 1 ? $(s[0]) : i('msSelected', s.length)) : t,
    L = (j) => o(s.includes(j) ? s.filter((E) => E !== j) : [...s, j]),
    _ = d.trim().toLowerCase();
  return (
    <div className={'relative'} ref={S}>
      <button
        id={e}
        type={'button'}
        onClick={() => u(!n)}
        aria-haspopup={'listbox'}
        aria-expanded={n}
        className={`${baseCtl} flex items-center gap-2 max-w-[260px] ${s.length ? 'border-accent/60 bg-accent/8' : ''}`}
      >
        <span className={'truncate'}>{T}</span>
        {s.length > 0 && (
          <span className={'text-[11px] rounded-full bg-accent text-onaccent px-1.5 leading-5'}>
            {s.length}
          </span>
        )}
        <Icon name={'ChevronDown'} size={15} className={'text-muted ms-auto'} />
      </button>
      {n && (
        <div
          className={`absolute z-40 mt-1 start-0 ${a ? 'w-[320px]' : 'w-[260px]'} max-w-[85vw] bg-surface border border-line rounded-lg shadow-xl p-1`}
          role={'listbox'}
          aria-multiselectable={'true'}
        >
          {c && (
            <div className={'p-1'}>
              <input
                className={inputCls + ' h-8'}
                placeholder={i('msSearch')}
                value={d}
                onChange={(j) => b(j.target.value)}
                autoFocus={!0}
              />
            </div>
          )}
          <div className={'flex items-center justify-between px-2 py-1 text-xs'}>
            <button
              type={'button'}
              className={'text-accent hover:underline'}
              onClick={() =>
                o([
                  ...new Set([
                    ...s,
                    ...h.filter((j) => !_ || j.l.toLowerCase().includes(_)).map((j) => j.v),
                  ]),
                ])
              }
            >
              {i('msAll')}
            </button>
            <button type={'button'} className={'text-muted hover:underline'} onClick={() => o([])}>
              {i('msNone')}
            </button>
          </div>
          <div className={'max-h-[320px] overflow-y-auto'}>
            {r.map((j, E) => {
              const D = j.options.filter((y) => !_ || y.l.toLowerCase().includes(_));
              if (!D.length) return null;
              const C = D.every((y) => s.includes(y.v));
              return (
                <div key={E} className={'py-0.5'}>
                  {j.label && (
                    <button
                      type={'button'}
                      onClick={() =>
                        o(
                          C
                            ? s.filter((y) => !D.some((m) => m.v === y))
                            : [...new Set([...s, ...D.map((y) => y.v)])],
                        )
                      }
                      className={
                        'w-full text-start px-2 pt-1.5 pb-1 text-[11px] font-semibold text-muted hover:text-ink'
                      }
                    >
                      {j.label}
                    </button>
                  )}
                  {D.map((y) => {
                    const m = s.includes(y.v);
                    return (
                      <button
                        key={y.v}
                        type={'button'}
                        role={'option'}
                        aria-selected={m}
                        onClick={() => L(y.v)}
                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm text-start hover:bg-surface2 ${y.n === 0 && !m ? 'opacity-50' : ''}`}
                      >
                        <span
                          className={`w-4 h-4 shrink-0 rounded border grid place-items-center ${m ? 'bg-accent border-accent text-onaccent' : 'border-line'}`}
                        >
                          {m && <Icon name={'Check'} size={11} strokeWidth={3} />}
                        </span>
                        <span className={'flex-1 truncate'}>{y.l}</span>
                        {y.n != null && <span className={'text-[11px] text-muted tnum'}>{y.n}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function EntLogo({ k, size = 'sq', full }) {
  const L = k && ENT_LOGOS[k];
  if (!L) return null;
  const nm = entName(k, 'ar');
  return (
    <span
      className={'ent-logo ent-logo-' + size + (L.bg ? ' ent-dark' : '')}
      style={
        L.bg
          ? {
              background: L.bg,
              borderColor: L.bg,
            }
          : null
      }
      title={nm}
    >
      <img src={full ? L.f : L.m} alt={nm} />
    </span>
  );
}

function BankLogo({ k, name, size = 'md' }) {
  const src = BANK_LOGOS[k];
  return (
    <span className={'mx-logo mx-logo-' + size} title={name}>
      {src ? (
        <img src={src} alt={name} />
      ) : (
        <span className={'mx-logo-txt'}>
          {(name || '?').replace(/^بنك\s+|^البنك\s+/, '').slice(0, 2)}
        </span>
      )}
    </span>
  );
}

function DeptBadge({ k }) {
  const l = useLang();
  return <span className={'tn-dept tn-d-' + (k && DEPT_META[k] ? k : 'x')}>{deptName(k, l)}</span>;
}

export {
  BankLogo,
  Button,
  Confirm,
  DeptBadge,
  EntLogo,
  Field,
  IconBtn,
  InvoiceCard,
  Kpi,
  Modal,
  MultiSelect,
  N,
  SortHead,
  StagePill,
  StageSelect,
  StatusPill,
  baseCtl,
  inputCls,
  numInput,
  useDueLabel,
};
