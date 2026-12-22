import { useDashboardWriteAccess } from '@/lib/auth/DashboardAccess';
import { FieldError, invalidField, useFormValidation } from '@/components/FormErrors';
import { alertSettingsForm } from '../data/formSchemas';
import { MONTHS, WEEKDAYS, useEffect, useLang, useMemo, useRef, useState, useT } from '../translations';
import {
  BANK_NAMES,
  G_ACTIVE,
  MAT_ORDER,
  MAT_TXT,
  SEVERITY,
  STALE_DAYS,
  STATUS,
  X_PAID,
  accDate,
  bankKey,
  bankLabel,
  compact,
  daysUntil,
  financeTypeLabel,
  gStatus,
  isFinancing,
  lLinkG,
  lPaidDate,
  latestAccDate,
  loadPref,
  money,
  num,
  paidRows,
  parseDate,
  pdEarly,
  savePref,
  statusOf,
  todayMidnight,
  ymd,
} from '../model';
import {
  BankLogo,
  Button,
  IconBtn,
  N,
  SortHead,
  StatusPill,
  baseCtl,
  inputCls,
  useDueLabel,
} from '../components/controls';
import React from 'react';
import { Icon } from '../components/Icon';
import {
  DIMS_ACC,
  DIMS_LIAB,
  FilterRow,
  X_ACC,
  X_LIAB,
  XfPanel,
  useColFilters,
  xfSave,
  xfSheet,
} from '../components/tableFilters';
import {
  AccountEditRow,
  EditHint,
  EditToggle,
  LiabilityEditRow,
  cellIn,
  useInline,
} from '../components/inlineEditing';
import { printDashboard } from '../reports/printDashboard';

function Calendar({
  liabilities: e,
  guarantees: t,
  invoices: s = [],
  showGuar: o,
  setShowGuar: r,
  showInv: c,
  setShowInv: a,
  onPickDay: i,
}) {
  const n = useT(),
    u = useLang(),
    d = u === 'ar',
    b = todayMidnight(),
    [S, h] = useState(() => {
      const m = e
        .filter((w) => statusOf(w) !== 'paid' && daysUntil(w.dueDate) >= 0)
        .sort((w, p) => w.dueDate.localeCompare(p.dueDate))[0];
      return m
        ? new Date(parseDate(m.dueDate).getFullYear(), parseDate(m.dueDate).getMonth(), 1)
        : new Date(b.getFullYear(), b.getMonth(), 1);
    }),
    $ = useMemo(() => {
      const m = {};
      return (
        e.forEach((w) => {
          w.dueDate &&
            (m[w.dueDate] = m[w.dueDate] || {
              l: [],
              g: [],
              i: [],
            }).l.push(w);
        }),
        o &&
          t.forEach((w) => {
            w.expiryDate &&
              G_ACTIVE.includes(gStatus(w)) &&
              (m[w.expiryDate] = m[w.expiryDate] || {
                l: [],
                g: [],
                i: [],
              }).g.push(w);
          }),
        c &&
          s.forEach((w) => {
            w.expectedDate &&
              (m[w.expectedDate] = m[w.expectedDate] || {
                l: [],
                g: [],
                i: [],
              }).i.push(w);
          }),
        m
      );
    }, [e, t, s, o, c]),
    T = S.getFullYear(),
    L = S.getMonth(),
    _ = new Date(T, L, 1).getDay(),
    j = new Date(T, L + 1, 0).getDate(),
    E = [];
  for (let m = 0; m < _; m++) E.push(null);
  for (let m = 1; m <= j; m++) E.push(m);
  for (; E.length % 7;) E.push(null);
  const D = `${T}-${String(L + 1).padStart(2, '0')}`,
    C = Object.keys($)
      .filter((m) => m.startsWith(D))
      .flatMap((m) => $[m].l)
      .filter((m) => statusOf(m) !== 'paid'),
    y = C.reduce((m, w) => m + num(w.amount), 0);
  return (
    <div className={'bg-surface border border-line rounded-lg'}>
      <div
        className={'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line'}
      >
        <div>
          <div className={'font-display font-semibold text-base'}>
            {MONTHS[u][L]} {T}
          </div>
          <div className={'text-xs text-muted'}>
            {n('monthCount', C.length)}
            {' \xB7 '}
            <N v={y} /> {n('sar')}
          </div>
        </div>
        <div className={'flex items-center gap-1'}>
          <IconBtn
            icon={d ? 'ChevronRight' : 'ChevronLeft'}
            label={n('prevMonth')}
            onClick={() => h(new Date(T, L - 1, 1))}
          />
          <Button
            variant={'outline'}
            className={'h-8 px-2.5 text-xs'}
            onClick={() => h(new Date(b.getFullYear(), b.getMonth(), 1))}
          >
            {n('today')}
          </Button>
          <IconBtn
            icon={d ? 'ChevronLeft' : 'ChevronRight'}
            label={n('nextMonth')}
            onClick={() => h(new Date(T, L + 1, 1))}
          />
        </div>
      </div>
      <div className={'p-2 sm:p-3'}>
        <div className={'grid grid-cols-7 text-center text-[11px] text-muted font-medium pb-2'}>
          {WEEKDAYS[u].map(([m, w]) => (
            <div key={m}>
              <span className={'hidden sm:inline'}>{m}</span>
              <span className={'sm:hidden'}>{w}</span>
            </div>
          ))}
        </div>
        <div className={'grid grid-cols-7 gap-0.5 sm:gap-1'}>
          {E.map((m, w) => {
            if (!m) return <div key={w} className={'min-h-12 sm:min-h-[4.5rem]'} />;
            const p = `${D}-${String(m).padStart(2, '0')}`,
              g = $[p] || {
                l: [],
                g: [],
                i: [],
              },
              k = g.l,
              R = p === ymd(b),
              H = k.reduce((M, F) => (SEVERITY[statusOf(F)] > SEVERITY[M] ? statusOf(F) : M), 'paid'),
              B = k.filter((M) => statusOf(M) !== 'paid').reduce((M, F) => M + num(F.amount), 0),
              P = k.length
                ? {
                    critical: 'bg-crit/10 hover:bg-crit/15 ring-crit/40',
                    near: 'bg-warn/10 hover:bg-warn/15 ring-warn/40',
                    active: 'bg-ok/10 hover:bg-ok/15 ring-ok/40',
                    paid: 'bg-surface2 ring-line',
                  }[H]
                : g.i.length
                  ? 'ring-ok/30 hover:bg-ok/10'
                  : g.g.length
                    ? 'ring-guar/40 hover:bg-guar/10'
                    : 'hover:bg-surface2 ring-transparent';
            return (
              <button
                key={w}
                type={'button'}
                onClick={() => i(p, g)}
                className={`relative min-h-12 sm:min-h-[4.5rem] rounded-md ring-1 ring-inset ${P} text-start px-0 py-1 items-center sm:items-start sm:p-1.5 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
              >
                <span
                  className={`text-xs tnum w-6 max-w-full h-6 grid place-items-center rounded-full ${R ? 'bg-accent text-onaccent font-semibold' : 'text-ink'}`}
                >
                  {m}
                </span>
                {(k.length > 0 || g.g.length > 0 || g.i.length > 0) && (
                  <React.Fragment>
                    <span className={'mt-auto flex gap-0.5 flex-wrap items-center justify-center sm:justify-start'}>
                      {k.slice(0, 4).map((M) => (
                        <span
                          key={M.id}
                          className={`w-1.5 h-1.5 rounded-full ${STATUS[statusOf(M)].dot}`}
                        />
                      ))}
                      {g.g.slice(0, 3).map((M) => (
                        <span key={M.id} className={'w-1.5 h-1.5 rotate-45 border border-guar'} />
                      ))}
                      {g.g.length > 3 && (
                        <span className={'text-[9px] text-guar'}>
                          {'+'}
                          {g.g.length - 3}
                        </span>
                      )}
                      {g.i.length > 0 && (
                        <span
                          className={
                            'inline-flex items-center text-ok text-[9px] font-semibold leading-none'
                          }
                        >
                          <Icon name={'ArrowDownLeft'} size={10} strokeWidth={3} />
                          {g.i.length > 1 ? g.i.length : ''}
                        </span>
                      )}
                    </span>
                    {B > 0 && (
                      <span className={'hidden sm:block max-w-full break-all text-[10.5px] text-ink/80 leading-tight mt-0.5'}>
                        <N v={compact(B, u)} />
                      </span>
                    )}
                  </React.Fragment>
                )}
              </button>
            );
          })}
        </div>
        <div className={'flex flex-wrap items-center gap-x-4 gap-y-1 pt-3 px-1 text-[11px] text-muted'}>
          <span className={'flex items-center gap-1.5'}>
            <span className={'w-2 h-2 rounded-full bg-crit'} />
            {n('legCrit')}
          </span>
          <span className={'flex items-center gap-1.5'}>
            <span className={'w-2 h-2 rounded-full bg-warn'} />
            {n('legNear')}
          </span>
          <span className={'flex items-center gap-1.5'}>
            <span className={'w-2 h-2 rounded-full bg-ok'} />
            {n('legActive')}
          </span>
          <span className={'flex items-center gap-1.5'}>
            <span className={'w-2 h-2 rounded-full bg-muted'} />
            {n('legPaid')}
          </span>
          {s.length > 0 && (
            <label
              htmlFor={'cal-show-inv'}
              className={'flex items-center gap-1.5 cursor-pointer select-none ms-auto'}
            >
              <input
                id={'cal-show-inv'}
                type={'checkbox'}
                className={'accent-[rgb(var(--ok))]'}
                checked={c}
                onChange={(m) => a(m.target.checked)}
              />
              <Icon name={'ArrowDownLeft'} size={11} strokeWidth={3} className={'text-ok'} />
              {n('showInv')}
            </label>
          )}
          {t.length > 0 && (
            <label
              htmlFor={'cal-show-guar'}
              className={`flex items-center gap-1.5 cursor-pointer select-none ${s.length ? '' : 'ms-auto'}`}
            >
              <input
                id={'cal-show-guar'}
                type={'checkbox'}
                className={'accent-[rgb(var(--guar))]'}
                checked={o}
                onChange={(m) => r(m.target.checked)}
              />
              <span className={'w-2 h-2 rotate-45 border border-guar'} />
              {n('showGuar')}
            </label>
          )}
        </div>
      </div>
    </div>
  );
}

function LiabilityCard({ l: e, onEdit: t }) {
  const language = useLang();
  const s = useT(),
    o = useDueLabel(),
    r = daysUntil(e.dueDate);
  return (
    <div className={'rounded-md border border-line p-3 flex flex-col gap-2'}>
      <div className={'flex items-start justify-between gap-3'}>
        <div className={'min-w-0'}>
          <div className={'font-medium text-sm break-words'}>{e.beneficiary}</div>
          <div className={'text-xs text-muted'}>
            {bankLabel(bankKey(e.bank), language, e.bank)}
            {e.type ? ' \xB7 ' + financeTypeLabel(e.type, language) : ''}
          </div>
        </div>
        <StatusPill status={statusOf(e)} />
      </div>
      <div className={'grid grid-cols-2 gap-2 text-xs'}>
        <div>
          <div className={'text-muted'}>{s('lAmount')}</div>
          <N v={num(e.amount)} className={'font-semibold text-sm'} />
        </div>
        <div>
          <div className={'text-muted'}>{s('lDue')}</div>
          <N v={e.dueDate} />{' '}
          <span className={'text-muted'}>
            {'('}
            {o(r)}
            {')'}
          </span>
        </div>
        {e.purpose && (
          <div className={'col-span-2'}>
            <div className={'text-muted'}>{s('lPurpose')}</div>
            <div>{e.purpose}</div>
          </div>
        )}
        {e.ref && (
          <div className={'col-span-2'}>
            <div className={'text-muted'}>{s('lRef')}</div>
            <bdi dir={'ltr'} className={'font-mono text-[11px]'}>
              {e.ref}
            </bdi>
          </div>
        )}
      </div>
      {t && (
        <div className={'flex justify-end'}>
          <Button variant={'outline'} className={'h-8 text-xs'} onClick={() => t(e)}>
            <Icon name={'Pencil'} size={14} />
            {s('edit')}
          </Button>
        </div>
      )}
    </div>
  );
}

function GuaranteeCard({ g: e }) {
  const language = useLang();
  const t = useT(),
    s = useDueLabel();
  return (
    <div className={'rounded-md border border-guar/40 p-3 flex flex-col gap-2'}>
      <div className={'flex items-start justify-between gap-3'}>
        <div className={'min-w-0'}>
          <div className={'text-[11px] font-medium text-guar flex items-center gap-1'}>
            <Icon name={'ShieldCheck'} size={13} />
            {t('guarantee')}
            {' \xB7 '}
            {financeTypeLabel(e.type, language)}
          </div>
          <div className={'font-medium text-sm break-words'}>{e.beneficiary}</div>
          <div className={'text-xs text-muted'}>{bankLabel(bankKey(e.bank), language, e.bank)}</div>
        </div>
        <StatusPill status={gStatus(e)} />
      </div>
      <div className={'grid grid-cols-2 gap-2 text-xs'}>
        <div>
          <div className={'text-muted'}>{t('lAmount')}</div>
          <N v={num(e.amount)} className={'font-semibold text-sm'} />
        </div>
        <div>
          <div className={'text-muted'}>{t('lExpiry')}</div>
          <N v={e.expiryDate} />{' '}
          <span className={'text-muted'}>
            {'('}
            {s(daysUntil(e.expiryDate))}
            {')'}
          </span>
        </div>
        {num(e.marginAmount) > 0 && (
          <div>
            <div className={'text-muted'}>{t('lMargin')}</div>
            <N v={num(e.marginAmount)} />{' '}
            <span className={'text-muted'}>
              {'('}
              {e.marginPct}
              {'%)'}
            </span>
          </div>
        )}
        {e.number && (
          <div>
            <div className={'text-muted'}>{t('gNumber')}</div>
            <bdi dir={'ltr'} className={'font-mono text-[11px]'}>
              {e.number}
            </bdi>
          </div>
        )}
        {e.purpose && (
          <div className={'col-span-2'}>
            <div className={'text-muted'}>{t('lPurpose')}</div>
            <div className={'line-clamp-3'}>{e.purpose}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function AccountsSection({ accounts: e, onAdd: t, onEdit: s, onDelete: o, store: r, run: c }) {
  const cfA = useColFilters('acc', DIMS_ACC),
    a = useT(),
    i = useInline(r.saveAccount, 'accounts'),
    [n, u] = useState('all'),
    [d, b] = useState(!1),
    S = useLang(),
    h = [...new Set(e.map((m) => m.bank))].sort(),
    $ = [...new Map(e.map((m) => [bankKey(m.bank), m.bank])).entries()].sort((m, w) =>
      bankLabel(m[0], S, m[1]).localeCompare(bankLabel(w[0], S, w[1])),
    ),
    T = latestAccDate(e),
    L = (m) => (m ? -daysUntil(m) : null),
    _ = L(T),
    j = (m) =>
      m === null ? '\u2014' : m <= 0 ? a('dToday') : m === 1 ? a('ageYesterday') : a('ageDays', m),
    E = e
      .filter((m) => (n === 'all' || bankKey(m.bank) === n) && (!d || num(m.hold) > 0) && cfA.pass(m))
      .sort((m, w) => m.bank.localeCompare(w.bank) || num(w.available) - num(m.available)),
    D = E.reduce(
      (m, w) => ({
        av: m.av + num(w.available),
        hold: m.hold + num(w.hold),
      }),
      {
        av: 0,
        hold: 0,
      },
    ),
    C = useMemo(() => {
      const m = {};
      return (
        e.forEach((w) => {
          const p = bankKey(w.bank);
          ((m[p] = m[p] || [bankLabel(p, S, w.bank), 0, '', p]),
            (m[p][1] += num(w.available) - num(w.hold)));
          const g = accDate(w);
          g > m[p][2] && (m[p][2] = g);
        }),
        Object.values(m).sort((w, p) => p[1] - w[1])
      );
    }, [e, S]),
    y = Math.max(1, ...C.map(([, m]) => Math.abs(m)));
  return (
    <section className={'grid grid-cols-1 gap-4'}>
      <div className={'bg-surface border border-line rounded-lg min-w-0'}>
        <div
          className={'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line'}
        >
          <div>
            <h2 className={'font-display font-semibold'}>{a('accTitle')}</h2>
            <div className={'text-xs text-muted'}>{a('accCount', E.length, e.length)}</div>
          </div>
          <div
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs ring-1 ring-inset ${_ === null ? 'bg-surface2 text-muted ring-line' : _ > STALE_DAYS ? 'bg-warn/12 text-warn ring-warn/30' : 'bg-ok/10 text-ok ring-ok/30'}`}
          >
            <Icon name={'CalendarClock'} size={15} />
            <span>{a('balLastUpd')}</span>
            <N v={T || '\u2014'} className={'font-semibold'} />
            {_ !== null && (
              <span className={'opacity-80'}>
                {'('}
                {j(_)}
                {')'}
              </span>
            )}
          </div>
          <div className={'flex flex-wrap items-center gap-2'}>
            <select
              id={'acc-filter-bank'}
              aria-label={a('thBank')}
              className={baseCtl + ' h-9'}
              value={n}
              onChange={(m) => u(m.target.value)}
            >
              <option value={'all'}>{a('allBanks')}</option>
              {$.map(([m, w]) => (
                <option key={m} value={m}>
                  {bankLabel(m, S, w)}
                </option>
              ))}
            </select>
            <label
              htmlFor={'acc-hold-only'}
              className={
                'flex items-center gap-2 text-sm text-muted px-2 h-9 rounded-md border border-line cursor-pointer select-none'
              }
            >
              <input
                id={'acc-hold-only'}
                type={'checkbox'}
                className={'accent-[rgb(var(--accent))]'}
                checked={d}
                onChange={(m) => b(m.target.checked)}
              />
              {a('withHold')}
            </label>
            <EditToggle ed={i} rows={e} run={c} />
            <Button variant={'primary'} onClick={t}>
              <Icon name={'Plus'} size={16} />
              {a('newAcc')}
            </Button>
            <datalist id={'bank-list-ie'}>
              {h.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
        </div>
        <div className={'flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-line'}>
          {$.map(([m, w]) => (
            <button
              key={m}
              type={'button'}
              title={bankLabel(m, S, w)}
              aria-pressed={n === m}
              onClick={() => u(n === m ? 'all' : m)}
              className={'acc-lchip' + (n === m ? ' on' : '') + (n !== 'all' && n !== m ? ' dim' : '')}
            >
              <BankLogo k={m} name={bankLabel(m, S, w)} size={'xs'} />
              <span className={'acc-lchip-c'}>{e.filter((g) => bankKey(g.bank) === m).length}</span>
            </button>
          ))}
        </div>
        <XfPanel
          cf={cfA}
          shown={E}
          valK={'net'}
          defDim={'bank'}
          file={a('xfShAcc')}
          sheet={a('xfShAcc')}
          xcols={X_ACC}
        />
        <EditHint ed={i} />
        <div className={'overflow-x-auto'}>
          <table className={'w-full text-sm acc-fit'}>
            <thead className={'text-xs text-muted bg-surface2/60'}>
              <tr className={'text-start'}>
                <th className={'px-3 py-2.5 font-medium text-start'}>{a('thBank')}</th>
                <th className={'px-3 py-2.5 font-medium text-start'}>{a('thBalDate')}</th>
                <th className={'px-3 py-2.5 font-medium text-start'}>{a('thAccName')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('thAvail')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('thHold')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('thNet')}</th>
                <th className={'px-3 py-2.5 w-20'}>
                  <span className={'sr-only'}>{a('actions')}</span>
                </th>
              </tr>
              <FilterRow cf={cfA} keys={['bank', 'balDate', 'name', 'available', 'hold', 'net', null]} />
            </thead>
            <tbody className={'divide-y divide-line'}>
              {E.map((m) => {
                if (i.on) return <AccountEditRow key={m.id} ed={i} a={m} />;
                const w = num(m.available) - num(m.hold);
                return (
                  <tr key={m.id} className={'hover:bg-surface2/50'}>
                    <td className={'px-3 py-2 font-medium'}>
                      <span className={'flex items-center gap-2.5'}>
                        <BankLogo k={bankKey(m.bank)} name={bankLabel(bankKey(m.bank), S, m.bank)} size={'xs'} />
                        <span className={'leading-tight'}>{bankLabel(bankKey(m.bank), S, m.bank)}</span>
                      </span>
                    </td>
                    <td
                      className={'px-3 py-2 whitespace-nowrap'}
                      title={
                        m.editedAt ? a('editedAtTip', m.editedAt.slice(0, 16).replace('T', ' ')) : ''
                      }
                    >
                      {(() => {
                        const p = accDate(m),
                          g = L(p);
                        return p ? (
                          <React.Fragment>
                            <N v={p} className={g > STALE_DAYS ? 'text-warn font-medium' : ''} />
                            <div
                              className={`text-[11px] ${g > STALE_DAYS ? 'text-warn' : 'text-muted'}`}
                            >
                              {j(g)}
                            </div>
                          </React.Fragment>
                        ) : (
                          <span className={'text-muted'}>{'\u2014'}</span>
                        );
                      })()}
                    </td>
                    <td className={'px-3 py-2 text-muted'}>{m.name}</td>
                    <td className={'px-3 py-2 text-end'}>
                      <N v={num(m.available)} />
                    </td>
                    <td
                      className={`px-3 py-2 text-end ${num(m.hold) > 0 ? 'text-warn font-medium' : 'text-muted/70'}`}
                    >
                      <N v={num(m.hold)} />
                    </td>
                    <td className={`px-3 py-2 text-end font-semibold ${w < 0 ? 'text-crit' : ''}`}>
                      <N v={w} />
                    </td>
                    <td className={'px-2 py-1 whitespace-nowrap'}>
                      <IconBtn icon={'Pencil'} label={a('edit')} onClick={() => s(m)} />
                      <IconBtn
                        icon={'Trash2'}
                        label={a('del')}
                        tone={'hover:!text-crit'}
                        onClick={() => o(m)}
                      />
                    </td>
                  </tr>
                );
              })}
              {!E.length && (
                <tr>
                  <td colSpan={7} className={'px-3 py-10 text-center text-muted'}>
                    {a('noAccMatch')}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className={'bg-accent/8 font-semibold border-t-2 border-accent/30'}>
                <td className={'px-3 py-3'}>{a('total')}</td>
                <td className={'px-3 py-3 text-xs font-normal text-muted whitespace-nowrap'}>
                  <N v={T || '\u2014'} />
                </td>
                <td />
                <td className={'px-3 py-3 text-end'}>
                  <N v={D.av} />
                </td>
                <td className={'px-3 py-3 text-end text-warn'}>
                  <N v={D.hold} />
                </td>
                <td className={`px-3 py-3 text-end ${D.av - D.hold < 0 ? 'text-crit' : 'text-accent'}`}>
                  <N v={D.av - D.hold} />
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      <div className={'bg-surface border border-line rounded-lg p-4 flex flex-col gap-3'}>
        <div>
          <h2 className={'font-display font-semibold'}>{a('distTitle')}</h2>
          <div className={'text-xs text-muted'}>{a('distSub')}</div>
        </div>
        <div className={'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-4'}>
          {C.map(([m, w, p, bk]) => (
            <div key={m} className={'flex flex-col gap-1'}>
              <div className={'flex items-center justify-between text-xs gap-2'}>
                <span className={'flex items-center gap-2.5 min-w-0'}>
                  <BankLogo k={bk} name={m} size={'sm'} />
                  <span className={'flex flex-col min-w-0'}>
                    <span className={'font-medium'}>{m}</span>
                    <span
                      className={`text-[11px] flex items-center gap-1 ${L(p) > STALE_DAYS ? 'text-warn' : 'text-muted'}`}
                    >
                      <Icon name={'CalendarClock'} size={11} />
                      {a('thBalDate')}
                      {': '}
                      <N v={p || '\u2014'} />
                      {p ? (
                        <React.Fragment>
                          {' \xB7 '}
                          {j(L(p))}
                        </React.Fragment>
                      ) : null}
                    </span>
                  </span>
                </span>
                <N v={w} className={w < 0 ? 'text-crit' : 'text-muted'} />
              </div>
              <div className={'h-2 rounded-full bg-surface2 overflow-hidden'}>
                <div
                  className={`h-full rounded-full ${w < 0 ? 'bg-crit' : 'bg-accent'}`}
                  style={{
                    width: `${Math.max(1.5, (Math.abs(w) / y) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
          {!C.length && <div className={'text-sm text-muted py-6 text-center'}>{a('noData')}</div>}
        </div>
      </div>
    </section>
  );
}

const CD_TXT = {
  ar: {
    title: 'العد التنازلي لمواعيد السداد',
    sub: 'عدّاد مباشر يتحدث كل ثانية حتى نهاية يوم الاستحقاق',
    mo: 'شهر',
    d: 'يوم',
    h: 'ساعة',
    mi: 'دقيقة',
    s: 'ثانية',
    left: 'المتبقي على تاريخ الاستحقاق',
    late: 'متأخر عن الاستحقاق منذ',
    elapsed: 'الوقت المنقضي من المدة',
    period: 'مدة التمويل',
    bank: 'البنك',
    ben: 'الجهة المستفيدة',
    type: 'النوع / الغرض',
    amount: 'المبلغ المستحق',
    open: 'عرض وتعديل المديونية',
    all: 'الكل',
    over: 'متأخر',
    critical: 'حرج',
    near: 'قريب الانتهاء',
    active: 'ساري',
    allBanks: 'كل البنوك',
    none: 'لا توجد مديونيات قائمة بهذا الفلتر',
    next: 'أقرب استحقاق',
    in30: 'مستحق خلال 30 يوماً',
    in60: 'مستحق خلال 60 يوماً',
    open_n: 'مديونية قائمة',
    sar: 'ر.س',
    hide: 'إخفاء',
    show: 'إظهار العدادات',
    pctDur: 'من المدة',
    noIssue: 'تاريخ الإصدار غير مسجل',
  },
  en: {
    title: 'Repayment countdown',
    sub: 'Live timer, ticking every second to the end of each due date',
    mo: 'Months',
    d: 'Days',
    h: 'Hours',
    mi: 'Min',
    s: 'Sec',
    left: 'Time left to due date',
    late: 'Overdue for',
    elapsed: 'Time elapsed of term',
    period: 'Term',
    bank: 'Bank',
    ben: 'Beneficiary',
    type: 'Type / purpose',
    amount: 'Amount due',
    open: 'View & edit',
    all: 'All',
    over: 'Overdue',
    critical: 'Critical',
    near: 'Expiring soon',
    active: 'Active',
    allBanks: 'All banks',
    none: 'No open liabilities match this filter',
    next: 'Next due',
    in30: 'Due within 30 days',
    in60: 'Due within 60 days',
    open_n: 'open liabilities',
    sar: 'SAR',
    hide: 'Hide',
    show: 'Show timers',
    pctDur: 'of term',
    noIssue: 'Issue date not recorded',
  },
};

function cdEnd(d) {
  const p = parseDate(d);
  return p ? new Date(p.getFullYear(), p.getMonth(), p.getDate() + 1) : null;
}

function cdSplit(now, target) {
  let a = now,
    b = target,
    late = !1;
  if (b < a) {
    late = !0;
    a = target;
    b = now;
  }
  const add = (k) => {
    const x = new Date(a.getTime()),
      dd = x.getDate();
    x.setDate(1);
    x.setMonth(x.getMonth() + k);
    const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    x.setDate(Math.min(dd, last));
    return x;
  };
  let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(),
    base = add(m);
  if (base > b) {
    m--;
    base = add(m);
  }
  let r = Math.floor((b - base) / 1e3);
  const d = Math.floor(r / 86400);
  r %= 86400;
  return {
    late,
    mo: m,
    d,
    h: Math.floor(r / 3600),
    mi: Math.floor((r % 3600) / 60),
    s: r % 60,
  };
}

function CdRing({ pct }) {
  const h = React.createElement,
    R = 24,
    C = 2 * Math.PI * R,
    v = Math.max(0, Math.min(100, pct));
  return (
    <div className={'cd-ring'}>
      <svg viewBox={'0 0 60 60'} width={60} height={60}>
        <circle cx={30} cy={30} r={R} fill={'none'} stroke={'rgb(var(--line))'} strokeWidth={6} />
        <circle
          cx={30}
          cy={30}
          r={R}
          fill={'none'}
          stroke={'rgb(var(--tc))'}
          strokeWidth={6}
          strokeLinecap={'round'}
          strokeDasharray={C}
          strokeDashoffset={C * (1 - v / 100)}
          transform={'rotate(-90 30 30)'}
          style={{
            transition: 'stroke-dashoffset .6s',
          }}
        />
      </svg>
      <span className={'cd-ring-v'}>{Math.round(v) + '%'}</span>
    </div>
  );
}

const AL_URL = '/accounts',
  AL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/,
  alList = (s) =>
    String(s || '')
      .split(/[\s,;،]+/)
      .map((x) => x.trim())
      .filter(Boolean),
  alEsc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

function alMail(x, days) {
  const amt = money(num(x.amount)),
    when =
      days < 0
        ? `متأخرة ${-days} يوم عن الاستحقاق`
        : days === 0
          ? 'تستحق اليوم'
          : `متبقٍ ${days} يوم على الاستحقاق`,
    title = x.purpose || x.type || x.beneficiary,
    subject = `تنبيه استحقاق مديونية: ${x.bank} — ${amt} ر.س — ${when} (${x.dueDate})`,
    rows = [
      ['البنك', x.bank],
      ['الجهة المستفيدة', x.beneficiary],
      ['الغرض', x.purpose],
      ['النوع', x.type],
      ['المرجع', x.ref],
      ['المبلغ المستحق', amt + ' ر.س'],
      ['تاريخ الإصدار', x.issueDate],
      ['تاريخ الاستحقاق', x.dueDate],
      ['المدة المتبقية', when],
    ].filter((r) => r[1]),
    td = 'padding:8px 12px;border:1px solid #d9dee3;font-size:14px',
    htmlBody = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;color:#1f2433;text-align:right"><p style="font-size:15px">السادة الكرام،</p><p style="font-size:15px">نحيطكم علماً بالمديونية التالية (<b style="color:${days < 0 ? '#b42318' : '#b54708'}">${alEsc(when)}</b>)، ونأمل اتخاذ القرار المناسب قبل تاريخ الاستحقاق:</p><table style="border-collapse:collapse;margin:10px 0">${rows.map((r) => `<tr><td style="${td};background:#f2f4fa;font-weight:bold;white-space:nowrap">${alEsc(r[0])}</td><td style="${td}">${alEsc(r[1])}</td></tr>`).join('')}</table><p style="font-size:15px"><b>القرار المطلوب:</b></p><ul style="font-size:15px"><li><b>التمديد</b>: طلب تمديد التمويل مع البنك قبل تاريخ الاستحقاق.</li><li><b>التصفية</b>: سداد المبلغ وتوفير السيولة اللازمة في الحساب.</li></ul><p style="font-size:14px">للاطلاع على لوحة النقد والالتزامات: <a href="${AL_URL}">${AL_URL}</a></p><p style="font-size:12px;color:#667085">رسالة تنبيه آلية من لوحة النقد والالتزامات — ${alEsc(title)}</p></div>`,
    body = [
      'السادة الكرام،',
      '',
      `نحيطكم علماً بالمديونية التالية (${when})، ونأمل اتخاذ قرار التمديد أو التصفية قبل تاريخ الاستحقاق:`,
      '',
      ...rows.map((r) => `${r[0]}: ${r[1]}`),
      '',
      'القرار المطلوب: التمديد (طلب تمديد التمويل مع البنك) أو التصفية (سداد المبلغ وتوفير السيولة).',
      '',
      `لوحة النقد والالتزامات: ${AL_URL}`,
    ].join('\n');
  return {
    subject,
    htmlBody,
    body,
  };
}

function alErr(e, copy) {
  const c = e && e.code;
  return c === 'server_not_connected' || c === 'server_not_found'
    ? copy('موصل Gmail غير مضاف لحسابك. أضفه من إعدادات الموصلات في Claude ثم أعد المحاولة.', 'Connect Gmail in your Claude connector settings and try again.')
    : c === 'needs_reauth'
      ? copy('انتهت صلاحية ربط Gmail. أعد ربط الموصل من إعدادات Claude.', 'The Gmail connection expired. Reconnect it in Claude settings.')
      : c === 'not_granted' || c === 'consent_required' || c === 'cancelled'
        ? copy('لم يُمنح إذن الإرسال عبر Gmail لهذه الصفحة.', 'This dashboard does not have permission to send through Gmail.')
        : c === 'blocked_by_policy' || c === 'approval_required'
          ? copy('سياسة المؤسسة تمنع الإرسال من هذه الصفحة.', 'Your organization’s policy prevents this dashboard from sending email.')
          : c === 'server_unavailable' || c === 'upstream_error'
            ? copy('لم نتأكد من نجاح الإرسال. راجع البريد المرسل في Gmail قبل إعادة المحاولة.', 'Delivery could not be confirmed. Check Sent in Gmail before retrying.')
            : c === 'tool_error'
              ? copy('رفض Gmail الإرسال: ', 'Gmail rejected the message: ') + (e.message || '')
              : copy('تعذر الإرسال', 'Could not send') + (e && e.message ? ': ' + e.message : '');
}

function AppHint() {
  const ar = useLang() === 'ar';
  const h = React.createElement,
    [show, setShow] = useState(() => {
      try {
        const sa = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
        return (
          !sa &&
          window.matchMedia('(max-width: 768px)').matches &&
          localStorage.getItem('wsh_app_hint') !== '0'
        );
      } catch (e) {
        return !1;
      }
    }),
    ios = /iPhone|iPad|iPod/i.test(navigator.userAgent || ''),
    close = () => {
      setShow(!1);
      try {
        localStorage.setItem('wsh_app_hint', '0');
      } catch (e) {}
    };
  if (!show) return null;
  return (
    <div className={'app-hint'} role={'note'}>
      <div className={'app-hint-ic'}>{'💼'}</div>
      <div className={'app-hint-tx'}>
        <b>{ar ? 'ثبّت اللوحة كتطبيق على جوالك' : 'Install the dashboard on your phone'}</b>
        <span>
          {ios
            ? (ar ? 'افتح الرابط في Safari ← زر المشاركة ⬆︎ ← «إضافة إلى الشاشة الرئيسية».' : 'In Safari, tap Share, then Add to Home Screen.')
            : (ar ? 'افتح الرابط في Chrome ← القائمة ⋮ ← «إضافة إلى الشاشة الرئيسية».' : 'In Chrome, open the menu, then select Add to Home screen.')}
        </span>
      </div>
      <button type={'button'} className={'app-hint-x'} aria-label={ar ? 'إغلاق' : 'Close'} onClick={close}>
        {'✕'}
      </button>
    </div>
  );
}

function LiabAlerts({ liabilities: e, financeDatabase }) {
  const canWrite = useDashboardWriteAccess();
  const language = useLang();
  const { feedback, validate, clear } = useFormValidation(alertSettingsForm, language);
  const isArabic = language === 'ar';
  const copy = (arabic, english) => isArabic ? arabic : english;
  const separator = isArabic ? '، ' : ', ';
  const h = React.createElement,
    due = useDueLabel(),
    [db, setDb] = useState(null),
    [mcp, setMcp] = useState(undefined),
    [owner, setOwner] = useState(!1),
    [cfg, setCfg] = useState(null),
    [log, setLog] = useState({}),
    [form, setForm] = useState(null),
    [busy, setBusy] = useState({}),
    [msg, setMsg] = useState(null),
    autoRan = useRef(!1);
  useEffect(() => setMsg(null), [language]);
  useEffect(() => {
    let dead = !1,
      un = [];
    const local = () => {
      try {
        setCfg(JSON.parse(localStorage.getItem('wsh_alerts_cfg') || 'null') || {});
        setLog(JSON.parse(localStorage.getItem('wsh_alerts_log') || '{}'));
      } catch {
        setCfg({});
      }
    };
    if (!(window.claude && window.claude.use)) {
      local();
      setMcp(null);
      if (!financeDatabase) return;
      setDb(financeDatabase);
      const stopSettings = financeDatabase.doc('meta/alerts').onSnapshot((doc) => {
        if (doc.exists) setCfg(doc.data());
      });
      const stopLog = financeDatabase.collection('alertlog').onSnapshot(({ docs }) => {
        if (docs.length) setLog(previous => ({ ...previous, ...Object.fromEntries(docs.map(doc => [doc.id, doc.data()])) }));
      });
      return () => { stopSettings(); stopLog(); };
    }
    window.claude
      .use('db')
      .then((d) => {
        if (dead) return;
        if (!d) return local();
        setDb(d);
        un.push(
          d.doc('meta/alerts').onSnapshot(
            (s) => setCfg(s.exists ? s.data() || {} : {}),
            () => setCfg((c) => c || {}),
          ),
        );
        un.push(
          d.collection('alertlog').onSnapshot(
            (g) => {
              const m = {};
              g.docs.forEach((k) => (m[k.id] = k.data()));
              setLog(m);
            },
            () => {},
          ),
        );
      })
      .catch(local);
    window.claude
      .use('mcp')
      .then((m) => {
        dead || setMcp(m || null);
      })
      .catch(() => setMcp(null));
    window.claude
      .use('user')
      .then((u) => (u ? u.isOwner() : !1))
      .then((v) => {
        dead || setOwner(!!v);
      })
      .catch(() => {});
    return () => {
      dead = !0;
      un.forEach((f) => {
        try {
          f();
        } catch {}
      });
    };
  }, [financeDatabase]);
  const c = cfg || {},
    lead = Math.max(1, Math.trunc(num(c.lead)) || 15),
    to = alList(c.to),
    cc = alList(c.cc),
    key = (x) => String(x.id || 'x').replace(/[^A-Za-z0-9_.~:@+-]/g, '_') + '_' + x.dueDate,
    items = useMemo(
      () =>
        e
          .filter((x) => statusOf(x) !== 'paid' && x.dueDate)
          .map((x) => ({
            x,
            days: daysUntil(x.dueDate),
          }))
          .filter((i) => i.days !== null && i.days <= lead)
          .sort((a, b) => a.days - b.days),
      [e, lead],
    ),
    pend = items.filter((i) => !log[key(i.x)]),
    done = items.filter((i) => log[key(i.x)]);
  const saveLog = async (k, v) => {
    if (!canWrite) return;
    if (db) await db.collection('alertlog').doc(k).set(v);
    else {
      const m = {
        ...log,
        [k]: v,
      };
      setLog(m);
      try {
        localStorage.setItem('wsh_alerts_log', JSON.stringify(m));
      } catch {}
    }
  };
  const send = async (i, auto) => {
    if (!canWrite) return false;
    const k = key(i.x);
    if (!to.length || to.some((a) => !AL_RE.test(a))) {
      setMsg({
        t: 'err',
        s: copy('أضف بريد مستلم صحيح من «إعدادات التنبيه» أولاً.', 'Add a valid recipient in Alert settings first.'),
      });
      return !1;
    }
    setBusy((b) => ({
      ...b,
      [k]: 1,
    }));
    try {
      const m = alMail(i.x, i.days),
        input = {
          to,
          subject: m.subject,
          body: m.body,
          htmlBody: m.htmlBody,
        };
      cc.length && (input.cc = cc);
      let msgId = '';
      if (mcp) {
        const r = await mcp.callTool('Gmail', 'send_message', input, { cache: !1 });
        msgId = (r && r.payload && r.payload.id) || '';
      } else {
        const res = await fetch('/api/accounts/alerts/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 501) {
          if (auto) return !1;
          const params = new URLSearchParams({ subject: m.subject, body: m.body });
          if (cc.length) params.set('cc', cc.join(','));
          window.location.href = `mailto:${to.join(',')}?${params.toString()}`;
          setMsg({
            t: 'ok',
            s: copy('تم فتح تطبيق البريد لإرسال التنبيه يدوياً.', 'Opened your default email client to send this alert.'),
          });
          return !1;
        }
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Failed to send alert email.');
        }
        msgId = data.id || '';
      }
      await saveLog(k, {
        liabId: String(i.x.id || ''),
        dueDate: i.x.dueDate,
        sentAt: new Date().toISOString(),
        to: to.join(', '),
        cc: cc.join(', '),
        auto: !!auto,
        msgId,
        daysBefore: i.days,
      });
      return !0;
    } catch (err) {
      setMsg({
        t: 'err',
        s: mcp ? alErr(err, copy) : (err?.message || copy('تعذر إرسال التنبيه.', 'Failed to send alert email.')),
      });
      return !1;
    } finally {
      setBusy((b) => {
        const n = {
          ...b,
        };
        delete n[k];
        return n;
      });
    }
  };
  const sendAll = async (auto) => {
    let n = 0;
    for (const i of pend) {
      if (!(await send(i, auto))) break;
      n++;
    }
    n &&
      setMsg({
        t: 'ok',
        s: copy(`تم إرسال ${n} تنبيه إلى ${to.join(separator)}`, `Sent ${n} alert(s) to ${to.join(separator)}`),
      });
  };
  useEffect(() => {
    if (!canWrite || autoRan.current || !c.auto || !owner || !mcp || cfg === null || !pend.length || !to.length)
      return;
    autoRan.current = !0;
    const t = setTimeout(() => sendAll(!0), 2500);
    return () => clearTimeout(t);
  }, [canWrite, c.auto, owner, mcp, cfg, pend.length, to.length]);
  const saveCfg = async (f) => {
    if (!canWrite) return;
    setMsg(null);
    const values = validate({ to: alList(f.to), cc: alList(f.cc), lead: f.lead });
    if (!values) return;
    const v = {
      to: values.to.join(', '),
      cc: values.cc.join(', '),
      lead: values.lead,
      auto: !!f.auto,
      editedAt: new Date().toISOString(),
    };
    try {
      if (db) await db.doc('meta/alerts').set(v);
      else {
        setCfg(v);
        localStorage.setItem('wsh_alerts_cfg', JSON.stringify(v));
      }
      setForm(null);
      setMsg({
        t: 'ok',
        s: copy('تم حفظ إعدادات التنبيه.', 'Alert settings saved.'),
      });
    } catch (err) {
      setMsg({
        t: 'err',
        s: copy('تعذر حفظ الإعدادات: ', 'Could not save settings: ') + ((err && err.message) || ''),
      });
    }
  };
  const row = (i, sent) => {
    const x = i.x,
      k = key(x),
      lg = log[k],
      tn = i.days < 0 || i.days <= 5 ? 'cd-crit' : i.days <= 10 ? 'cd-warn' : 'cd-ok';
    return (
      <li key={k} className={'al-row ' + tn}>
        <span className={'cd-dot'} />
        <div className={'al-main'}>
          <div className={'al-t'}>{x.purpose || x.beneficiary}</div>
          <div className={'al-s'}>
            {bankLabel(bankKey(x.bank), language, x.bank) + ' · ' + x.beneficiary + (x.ref ? ' · ' : '')}
            {x.ref ? <bdi dir={'ltr'}>{x.ref}</bdi> : null}
          </div>
        </div>
        <div className={'al-amt'}>
          <N v={num(x.amount)} />
          <div className={'al-d'}>
            {due(i.days) + ' · '}
            <bdi dir={'ltr'}>{x.dueDate}</bdi>
          </div>
        </div>
        {sent ? (
          <div className={'al-sent'}>
            <Icon name={'MailCheck'} size={15} />
            <span>
              {copy('أُرسل ', 'Sent ') + (lg.sentAt ? lg.sentAt.slice(0, 10) : '') + (lg.auto ? copy(' (تلقائي)', ' (automatic)') : '')}
            </span>
            <button
              type={'button'}
              className={'al-lnk'}
              disabled={!canWrite || !!busy[k]}
              onClick={() =>
                send(i).then(
                  (ok) =>
                    ok &&
                    setMsg({
                      t: 'ok',
                      s: copy('تمت إعادة الإرسال.', 'Alert resent.'),
                    }),
                )
              }
            >
              {copy('إعادة الإرسال', 'Resend')}
            </button>
          </div>
        ) : (
          <button
            type={'button'}
            className={'al-btn'}
            disabled={!canWrite || !!busy[k]}
            onClick={() =>
              send(i).then(
                (ok) =>
                  ok &&
                  setMsg({
                    t: 'ok',
                    s: copy('تم إرسال التنبيه إلى ', 'Alert sent to ') + to.join(separator),
                  }),
              )
            }
          >
            <Icon name={busy[k] ? 'Loader' : 'Send'} size={15} />
            {busy[k] ? copy('جارٍ الإرسال…', 'Sending…') : copy('إرسال التنبيه', 'Send alert')}
          </button>
        )}
      </li>
    );
  };
  const F = form,
    u = (k) => (ev) =>
      setForm({
        ...F,
        [k]: ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value,
      });
  return (
    <section
      id={'xf-alerts'}
      className={'bg-surface border border-line rounded-lg min-w-0'}
      style={{
        scrollMarginTop: '4.5rem',
      }}
    >
      <div
        className={'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line'}
      >
        <div>
          <h2 className={'font-display font-semibold'}>{copy('تنبيهات البريد قبل الاستحقاق', 'Payment due email alerts')}</h2>
          <div className={'text-xs text-muted'}>
            {copy(`بريد لاتخاذ قرار التمديد أو التصفية قبل الاستحقاق بـ ${lead} يوماً · `, `Review whether to extend or settle the payment ${lead} days before it is due · `)}
            {to.length ? copy('إلى: ', 'To: ') + to.join(separator) : copy('لم تُحدَّد عناوين بعد', 'No recipients set')}
            {c.auto ? copy(' · الإرسال التلقائي مفعّل', ' · Automatic sending enabled') : ''}
          </div>
        </div>
        <div className={'flex flex-wrap gap-2'}>
          <button
            type={'button'}
            className={'cd-chip'}
            disabled={!canWrite}
            onClick={() =>
              setForm(
                F
                  ? null
                  : {
                      to: c.to || '',
                      cc: c.cc || '',
                      lead: c.lead || 15,
                      auto: !!c.auto,
                    },
              )
            }
          >
            <Icon name={'Settings'} size={15} />
            {copy('إعدادات التنبيه', 'Alert settings')}
          </button>
          {pend.length > 0 && (
            <button
              type={'button'}
              className={'al-btn'}
              disabled={!canWrite || Object.keys(busy).length > 0}
              onClick={() => sendAll(!1)}
            >
              <Icon name={'Send'} size={15} />
              {copy(`إرسال الكل (${pend.length})`, `Send all (${pend.length})`)}
            </button>
          )}
        </div>
      </div>
      {msg && (
        <div className={'al-msg ' + (msg.t === 'ok' ? 'al-ok' : 'al-err')} role={'status'}>
          <span>{msg.s}</span>
          <button type={'button'} className={'al-lnk'} aria-label={copy('إغلاق', 'Close')} onClick={() => setMsg(null)}>
            {'✕'}
          </button>
        </div>
      )}
      {mcp === null && (
        <div className={'al-msg al-info'}>
          {copy(
            'البوابة المستقلة: يتم الإرسال عبر الخادم عند تهيئة خدمة البريد (RESEND_API_KEY)، أو يفتح تطبيق البريد الافتراضي عند الإرسال اليدوي.',
            'Standalone portal: sends via server email when configured (RESEND_API_KEY), or opens your default email client on manual send.',
          )}
        </div>
      )}
      {F && (
        <form className={'al-form'} noValidate onSubmit={(event) => { event.preventDefault(); saveCfg(F); }}>
          <label className={'al-f'}>
            <span>{copy('إلى (افصل بين العناوين بفاصلة)', 'To (separate addresses with commas)')}</span>
            <textarea
              className={inputCls}
              rows={2}
              dir={'ltr'}
              value={F.to}
              onChange={u('to')}
              {...invalidField(feedback('to'))}
              placeholder={'finance@company.com, cfo@company.com'}
            />
            <FieldError feedback={feedback('to')} />
          </label>
          <label className={'al-f'}>
            <span>{copy('نسخة (CC) — اختياري', 'CC (optional)')}</span>
            <textarea className={inputCls} rows={2} dir={'ltr'} value={F.cc} onChange={u('cc')} {...invalidField(feedback('cc'))} />
            <FieldError feedback={feedback('cc')} />
          </label>
          <label className={'al-f al-f-s'}>
            <span>{copy('التنبيه قبل الاستحقاق بـ (يوم)', 'Days before the due date')}</span>
            <input
              className={inputCls}
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={F.lead}
              onChange={u('lead')}
              {...invalidField(feedback('lead'))}
            />
            <FieldError feedback={feedback('lead')} />
          </label>
          <label className={'al-chk'}>
            <input type={'checkbox'} checked={!!F.auto} onChange={u('auto')} />
            <span>
              {
                copy('إرسال تلقائي عند فتح اللوحة (لمالك اللوحة فقط، مرة واحدة لكل مديونية وتاريخ استحقاق، من حساب Gmail الخاص بك)', 'Send automatically when the owner opens the dashboard (once per obligation and due date, from your Gmail account).')
              }
            </span>
          </label>
          <div className={'al-acts'}>
            <button type={'button'} className={'cd-chip'} onClick={() => { clear(); setForm(null); }}>
              {copy('إلغاء', 'Cancel')}
            </button>
            <button type={'submit'} className={'al-btn'}>
              <Icon name={'Check'} size={15} />
              {copy('حفظ', 'Save')}
            </button>
          </div>
        </form>
      )}
      {items.length ? (
        <ul className={'al-list'}>
          {pend.map((i) => row(i, !1))}
          {done.map((i) => row(i, !0))}
        </ul>
      ) : (
        <div
          className={'px-4 py-8 text-center text-sm text-muted'}
        >{copy(`لا توجد مديونيات قائمة تستحق خلال ${lead} يوماً.`, `No open obligations are due within ${lead} days.`)}</div>
      )}
    </section>
  );
}

function LiabCountdown({ liabilities: e, onEdit: oe }) {
  const lang = useLang(),
    T = CD_TXT[lang] || CD_TXT.ar,
    h = React.createElement,
    due = useDueLabel(),
    [now, setNow] = useState(() => new Date()),
    [f, setF] = useState(() => loadPref('wsh_cd_f', 'all')),
    [bk, setBk] = useState('all'),
    [open, setOpen] = useState(() => loadPref('wsh_cd_open', '1') !== '0');
  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => setNow(new Date()), 1e3);
    return () => clearInterval(id);
  }, [open]);
  const items = useMemo(
    () =>
      e
        .filter((x) => statusOf(x) !== 'paid' && x.dueDate && cdEnd(x.dueDate))
        .map((x) => ({
          x,
          end: cdEnd(x.dueDate),
          st: statusOf(x),
          days: daysUntil(x.dueDate),
        }))
        .sort((a, b) => a.end - b.end),
    [e],
  );
  const cls = (it) => (it.end <= now ? 'over' : it.st),
    banks = [...new Set(items.map((i) => i.x.bank).filter(Boolean))].sort(),
    inBank = items.filter((i) => bk === 'all' || i.x.bank === bk),
    cnt = (k) => (k === 'all' ? inBank.length : inBank.filter((i) => cls(i) === k).length),
    shown = inBank.filter((i) => f === 'all' || cls(i) === f),
    S = (a) => a.reduce((s, i) => s + num(i.x.amount), 0),
    up = (n) => inBank.filter((i) => i.days !== null && i.days >= 0 && i.days <= n),
    nx = inBank.find((i) => i.end > now),
    setFP = (v) => {
      setF(v);
      savePref('wsh_cd_f', v);
    },
    tog = () => {
      const v = !open;
      setOpen(v);
      savePref('wsh_cd_open', v ? '1' : '0');
    };
  const tone = (k) =>
      k === 'over' || k === 'critical' ? 'cd-crit' : k === 'near' ? 'cd-warn' : 'cd-ok',
    p2 = (n) => String(n).padStart(2, '0');
  const card = (it) => {
    const x = it.x,
      k = cls(it),
      sp = cdSplit(now, it.end),
      iss = parseDate(x.issueDate),
      tot = iss ? it.end - iss : 0,
      pct = tot > 0 ? ((now - iss) / tot) * 100 : null,
      title = x.purpose || financeTypeLabel(x.type, lang) || x.beneficiary,
      box = (v, l) => (
        <div className={'cd-box'}>
          <span className={'cd-n'}>{p2(v)}</span>
          <span className={'cd-u'}>{l}</span>
        </div>
      );
    return (
      <article key={x.id} className={'cd-card ' + tone(k)}>
        <div className={'cd-lab'}>
          <span className={'cd-dot'} />
          {sp.late ? T.late : T.left}
        </div>
        <div className={'cd-boxes'}>
          {box(sp.mo, T.mo)}
          {box(sp.d, T.d)}
          {box(sp.h, T.h)}
          {box(sp.mi, T.mi)}
          {box(sp.s, T.s)}
        </div>
        {x.ref ? (
          <div className={'cd-ref'}>
            <bdi dir={'ltr'}>{x.ref}</bdi>
          </div>
        ) : null}
        <div className={'cd-ttl'}>{title}</div>
        {title !== x.beneficiary ? <div className={'cd-sub'}>{x.beneficiary}</div> : null}
        <div className={'cd-prog'}>
          <CdRing pct={pct === null ? 0 : pct} />
          <div className={'cd-prog-b'}>
            <div className={'cd-row'}>
              <span>{T.elapsed}</span>
              <b>{pct === null ? '—' : Math.max(0, Math.min(100, pct)).toFixed(1) + '%'}</b>
            </div>
            <div className={'cd-bar'}>
              <i
                style={{
                  width: (pct === null ? 0 : Math.max(0, Math.min(100, pct))) + '%',
                }}
              />
            </div>
            <div className={'cd-row'}>
              <span className={'cd-st'}>
                <span className={'cd-dot cd-dot-s'} />
                {k === 'over' ? T.over : T[k] || k}
              </span>
              <span className={'cd-due'}>{due(it.days)}</span>
            </div>
            {pct === null ? <div className={'cd-note'}>{T.noIssue}</div> : null}
          </div>
        </div>
        <div className={'cd-meta'}>
          <div>
            <div className={'cd-k'}>
              <Icon name={'Landmark'} size={13} />
              {T.bank}
            </div>
            <div className={'cd-v cd-bk'}>
              <BankLogo k={bankKey(x.bank)} name={bankLabel(bankKey(x.bank), lang, x.bank)} size={'sm'} />
              <span>{bankLabel(bankKey(x.bank), lang, x.bank)}</span>
            </div>
          </div>
          <div>
            <div className={'cd-k'}>
              <Icon name={'CalendarDays'} size={13} />
              {T.period}
            </div>
            <div className={'cd-v'}>
              <bdi dir={'ltr'}>{(x.issueDate || '—') + ' → ' + x.dueDate}</bdi>
            </div>
          </div>
          {x.type && financeTypeLabel(x.type, lang) !== title ? (
            <div>
              <div className={'cd-k'}>
                <Icon name={'Tag'} size={13} />
                {T.type}
              </div>
              <div className={'cd-v'}>{financeTypeLabel(x.type, lang)}</div>
            </div>
          ) : null}
        </div>
        <div className={'cd-amt'}>
          <span>{T.amount}</span>
          <b>
            <N v={num(x.amount)} /> {T.sar}
          </b>
        </div>
        <button type={'button'} className={'cd-btn'} onClick={() => oe && oe(x)}>
          {T.open}
          <Icon name={lang === 'en' ? 'ArrowRight' : 'ArrowLeft'} size={16} />
        </button>
      </article>
    );
  };
  const chip = (k) => (
    <button
      key={k}
      type={'button'}
      className={'cd-chip ' + (k === 'all' ? '' : tone(k)) + (f === k ? ' on' : '')}
      onClick={() => setFP(k)}
    >
      {k === 'all' ? null : <span className={'cd-dot'} />}
      {k === 'all' ? T.all : T[k]}
      <span className={'cd-cnt'}>{cnt(k)}</span>
    </button>
  );
  return (
    <section
      id={'xf-countdown'}
      className={'bg-surface border border-line rounded-lg min-w-0'}
      style={{
        scrollMarginTop: '4.5rem',
      }}
    >
      <div
        className={'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line'}
      >
        <div>
          <h2 className={'font-display font-semibold'}>{T.title}</h2>
          <div className={'text-xs text-muted'}>{T.sub}</div>
        </div>
        <button type={'button'} className={'cd-chip'} onClick={tog}>
          <Icon name={open ? 'ChevronUp' : 'Timer'} size={15} />
          {open ? T.hide : T.show}
        </button>
      </div>
      {open && (
        <div className={'cd-sum'}>
          <div className={'cd-s'}>
            <span>{T.open_n}</span>
            <b>{inBank.length}</b>
            <small>
              <N v={S(inBank)} /> {T.sar}
            </small>
          </div>
          <div className={'cd-s'}>
            <span>{T.in30}</span>
            <b className={'t-crit'}>
              <N v={S(up(30))} />
            </b>
            <small>{up(30).length + ' · ' + T.sar}</small>
          </div>
          <div className={'cd-s'}>
            <span>{T.in60}</span>
            <b className={'t-warn'}>
              <N v={S(up(60))} />
            </b>
            <small>{up(60).length + ' · ' + T.sar}</small>
          </div>
          <div className={'cd-s'}>
            <span>{T.next}</span>
            <b>{nx ? due(nx.days) : '—'}</b>
            <small>
              {nx ? (nx.x.purpose || nx.x.beneficiary) + ' · ' + money(num(nx.x.amount)) : ''}
            </small>
          </div>
        </div>
      )}
      {open && (
        <div className={'cd-filters'}>
          <div className={'cd-chips'}>{['all', 'over', 'critical', 'near', 'active'].map(chip)}</div>
          <select
            className={inputCls + ' cd-sel'}
            aria-label={T.bank}
            value={bk}
            onChange={(ev) => setBk(ev.target.value)}
          >
            <option value={'all'}>{T.allBanks}</option>
            {banks.map((b) => (
              <option key={b} value={b}>
                {bankLabel(bankKey(b), lang, b)}
              </option>
            ))}
          </select>
        </div>
      )}
      {open &&
        (shown.length ? (
          <div className={'cd-cards'}>{shown.map(card)}</div>
        ) : (
          <div className={'px-4 py-10 text-center text-sm text-muted'}>{T.none}</div>
        ))}
    </section>
  );
}

function LiabilitiesSection({ liabilities: e, onAdd: t, onEdit: s, onDelete: o, store: r, run: c }) {
  const cfL = useColFilters('liab', DIMS_LIAB),
    a = useT(),
    i = useLang(),
    n = useDueLabel(),
    u = useInline(r.saveLiability, 'liabilities'),
    [d, b] = useState(''),
    [S, h] = useState('all'),
    [$, T] = useState('all'),
    [L, _] = useState('all'),
    [j, E] = useState({
      key: 'dueDate',
      dir: 'asc',
    }),
    D = [...new Set(e.map((p) => p.bank))].sort(),
    C = [...new Set(e.map((p) => p.beneficiary))].sort(),
    y = e
      .filter((p) => {
        const g = d.trim().toLowerCase(),
          k = `${p.beneficiary} ${p.ref} ${p.purpose} ${p.type} ${p.bank}`.toLowerCase();
        return (
          (!g || k.includes(g)) &&
          (S === 'all' || p.bank === S) &&
          ($ === 'all' || statusOf(p) === $) &&
          (L === 'all' || p.beneficiary === L) &&
          cfL.pass(p)
        );
      })
      .sort((p, g) => {
        const k = j.dir === 'asc' ? 1 : -1;
        return j.key === 'amount'
          ? (num(p.amount) - num(g.amount)) * k
          : String(p[j.key] || '').localeCompare(String(g[j.key] || '')) * k;
      }),
    m = y.filter((p) => statusOf(p) !== 'paid').reduce((p, g) => p + num(g.amount), 0),
    w = d || S !== 'all' || $ !== 'all' || L !== 'all';
  return (
    <section
      id={'xf-liab'}
      className={'bg-surface border border-line rounded-lg min-w-0'}
      style={{
        scrollMarginTop: '4.5rem',
      }}
    >
      <div
        className={'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line'}
      >
        <div>
          <h2 className={'font-display font-semibold'}>{a('liabTitle')}</h2>
          <div className={'text-xs text-muted'}>
            {a('ofN', y.length, e.length)}
            {' \xB7 '}
            {a('outstanding')} <N v={m} /> {a('sar')}
          </div>
        </div>
        <div className={'flex flex-wrap gap-2'}>
          <EditToggle ed={u} rows={e} run={c} />
          <Button variant={'primary'} onClick={t}>
            <Icon name={'Plus'} size={16} />
            {a('newLiab')}
          </Button>
        </div>
        <datalist id={'lbank-list-ie'}>
          {D.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        <datalist id={'ltype-list-ie'}>
          {[...new Set(e.map((p) => p.type).filter(Boolean))].map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </div>
      <div className={'flex flex-wrap gap-2 px-4 py-3 border-b border-line'}>
        <div className={'relative flex-1 min-w-[200px]'}>
          <span
            className={
              'absolute inset-y-0 start-3 grid place-items-center text-muted pointer-events-none'
            }
          >
            <Icon name={'Search'} size={16} />
          </span>
          <input
            id={'l-search'}
            className={inputCls + ' ps-9'}
            placeholder={a('searchPh')}
            value={d}
            onChange={(p) => b(p.target.value)}
          />
        </div>
        <select
          id={'l-f-bank'}
          aria-label={a('thBank')}
          className={baseCtl}
          value={S}
          onChange={(p) => h(p.target.value)}
        >
          <option value={'all'}>{a('allBanks')}</option>
          {D.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select
          id={'l-f-status'}
          aria-label={a('thStatus')}
          className={baseCtl}
          value={$}
          onChange={(p) => T(p.target.value)}
        >
          <option value={'all'}>{a('allStatuses')}</option>
          {['critical', 'near', 'active', 'paid'].map((p) => (
            <option key={p} value={p}>
              {STATUS[p][i]}
            </option>
          ))}
        </select>
        <select
          id={'l-f-ben'}
          aria-label={a('thBen')}
          className={baseCtl + ' max-w-[220px]'}
          value={L}
          onChange={(p) => _(p.target.value)}
        >
          <option value={'all'}>{a('allBens')}</option>
          {C.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        {w && (
          <Button
            variant={'ghost'}
            onClick={() => {
              (b(''), h('all'), T('all'), _('all'));
            }}
          >
            <Icon name={'FilterX'} size={16} />
            {a('clear')}
          </Button>
        )}
      </div>
      <XfPanel
        cf={cfL}
        shown={y}
        valK={'amount'}
        defDim={'dueWin'}
        file={a('xfShLiab')}
        sheet={a('xfShLiab')}
        xcols={X_LIAB}
      />
      <EditHint ed={u} />
      <div className={'overflow-x-auto'}>
        <table className={'w-full text-sm min-w-[980px]'}>
          <thead className={'text-xs text-muted bg-surface2/60'}>
            <tr className={'text-start'}>
              <SortHead
                label={a('thBen')}
                k={'beneficiary'}
                sort={j}
                setSort={E}
                className={'text-start'}
              />
              <SortHead label={a('thBank')} k={'bank'} sort={j} setSort={E} className={'text-start'} />
              <th className={'px-3 py-2.5 font-medium text-start'}>{a('thType')}</th>
              <th className={'px-3 py-2.5 font-medium text-start'}>{a('thRef')}</th>
              <SortHead label={a('thAmount')} k={'amount'} sort={j} setSort={E} className={'text-end'} />
              <th className={'px-3 py-2.5 font-medium text-start'}>{a('thIssue')}</th>
              <SortHead label={a('thDue')} k={'dueDate'} sort={j} setSort={E} className={'text-start'} />
              <th className={'px-3 py-2.5 font-medium text-start'}>{a('thPurpose')}</th>
              <th className={'px-3 py-2.5 font-medium text-start'}>{a('thStatus')}</th>
              <th className={'px-3 py-2.5 w-20'}>
                <span className={'sr-only'}>{a('actions')}</span>
              </th>
            </tr>
            <FilterRow
              cf={cfL}
              keys={[
                'beneficiary',
                'bank',
                'type',
                'ref',
                'amount',
                'issueDate',
                'dueDate',
                'purpose',
                'status',
                null,
              ]}
            />
          </thead>
          <tbody className={'divide-y divide-line'}>
            {y.map((p) => {
              if (u.on) return <LiabilityEditRow key={p.id} ed={u} l={p} />;
              const g = statusOf(p),
                k = daysUntil(p.dueDate);
              return (
                <tr key={p.id} className={`hover:bg-surface2/50 ${g === 'paid' ? 'opacity-60' : ''}`}>
                  <td className={'px-3 py-2 font-medium max-w-[220px]'}>{p.beneficiary}</td>
                  <td className={'px-3 py-2 whitespace-nowrap text-muted'}>{bankLabel(bankKey(p.bank), i, p.bank)}</td>
                  <td className={'px-3 py-2 whitespace-nowrap text-muted'}>{financeTypeLabel(p.type, i) || '\u2014'}</td>
                  <td className={'px-3 py-2 font-mono text-[11px] text-muted'}>
                    <bdi dir={'ltr'}>{p.ref || '\u2014'}</bdi>
                  </td>
                  <td className={'px-3 py-2 text-end font-semibold whitespace-nowrap'}>
                    <N v={num(p.amount)} />
                  </td>
                  <td className={'px-3 py-2 whitespace-nowrap text-muted'}>
                    <N v={p.issueDate || '\u2014'} />
                  </td>
                  <td className={'px-3 py-2 whitespace-nowrap'}>
                    <div>
                      <N v={p.dueDate} />
                    </div>
                    {g !== 'paid' && (
                      <div className={`text-[11px] ${k < 15 ? 'text-crit' : 'text-muted'}`}>{n(k)}</div>
                    )}
                  </td>
                  <td className={'px-3 py-2 text-muted max-w-[220px]'}>{p.purpose || '\u2014'}</td>
                  <td className={'px-3 py-2'}>
                    <StatusPill status={g} />
                    {p.virtual && (
                      <span className={'block text-[10px] text-guar mt-0.5'} title={a('vlTip')}>
                        {a('vlTag')}
                      </span>
                    )}
                    {p.statusMode !== 'paid' && lLinkG(p) && (
                      <span className={'block text-[10px] text-ok mt-0.5'}>{a('pdLinked')}</span>
                    )}
                    {g === 'paid' && lPaidDate(p) && (
                      <span className={'block text-[10px] text-muted'}>
                        <N v={lPaidDate(p)} />
                      </span>
                    )}
                    {p.statusMode && p.statusMode !== 'auto' && p.statusMode !== 'paid' && (
                      <span className={'block text-[10px] text-muted mt-0.5'}>{a('manual')}</span>
                    )}
                  </td>
                  <td className={'px-2 py-1 whitespace-nowrap'}>
                    <IconBtn icon={'Pencil'} label={a('edit')} onClick={() => s(p)} />
                    <IconBtn
                      icon={'Trash2'}
                      label={a('del')}
                      tone={'hover:!text-crit'}
                      onClick={() => o(p)}
                    />
                  </td>
                </tr>
              );
            })}
            {!y.length && (
              <tr>
                <td colSpan={10} className={'px-3 py-10 text-center text-muted'}>
                  {a('noLiabMatch')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MaturitiesSection({ liabilities: e, guarantees: t }) {
  const lang = useLang(),
    T = MAT_TXT[lang] || MAT_TXT.ar,
    due = useDueLabel(),
    [kind, setKind] = useState(() => loadPref('wsh_mat_kind', 'all')),
    [per, setPer] = useState(() => loadPref('wsh_mat_per', 'all')),
    [bank, setBank] = useState('all'),
    [q, setQ] = useState('');
  const items = useMemo(() => {
    const L = e
        .filter((r) => statusOf(r) !== 'paid' && r.dueDate)
        .map((r) => ({
          id: 'l' + r.id,
          kind: 'liab',
          bank: r.bank,
          bk: bankKey(r.bank),
          date: r.dueDate,
          amount: num(r.amount),
          ben: r.beneficiary || '',
          purpose: r.purpose || '',
          ref: r.ref || '',
          type: r.type || '',
          status: statusOf(r),
        })),
      G = t
        .filter((r) => !isFinancing(r.type) && G_ACTIVE.includes(gStatus(r)) && r.expiryDate)
        .map((r) => ({
          id: 'g' + r.id,
          kind: 'guar',
          bank: r.bank,
          bk: bankKey(r.bank),
          date: r.expiryDate,
          amount: num(r.amount),
          ben: r.beneficiary || '',
          purpose: r.purpose || '',
          ref: r.number || '',
          type: r.type || '',
          status: gStatus(r),
        }));
    return [...L, ...G]
      .map((x) => ({
        ...x,
        days: daysUntil(x.date),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [e, t]);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter(
      (x) =>
        (kind === 'all' || x.kind === kind) &&
        (per === 'all' || x.days === null || x.days <= +per) &&
        (!s || `${x.ben} ${x.purpose} ${x.ref} ${x.type} ${x.bank}`.toLowerCase().includes(s)),
    );
  }, [items, kind, per, q]);
  const groups = useMemo(() => {
    const m = {};
    MAT_ORDER.forEach(
      (k) =>
        (m[k] = {
          key: k,
          name: BANK_NAMES[k] ? BANK_NAMES[k][lang] : k,
          rows: [],
        }),
    );
    filtered.forEach((x) => {
      m[x.bk] = m[x.bk] || {
        key: x.bk,
        name: bankLabel(x.bk, lang, x.bank),
        rows: [],
      };
      m[x.bk].rows.push(x);
    });
    return Object.values(m)
      .map((g) => {
        const sum = (w) => g.rows.filter(w).reduce((a, x) => a + x.amount, 0);
        return {
          ...g,
          total: sum(() => 1),
          liab: sum((x) => x.kind === 'liab'),
          guar: sum((x) => x.kind === 'guar'),
          over: sum((x) => x.days !== null && x.days < 0),
          next: g.rows.find((x) => x.days === null || x.days >= 0) || g.rows[0],
        };
      })
      .sort(
        (a, b) =>
          (b.rows.length > 0) - (a.rows.length > 0) ||
          MAT_ORDER.indexOf(a.key) - MAT_ORDER.indexOf(b.key),
      );
  }, [filtered, lang]);
  const shown = bank === 'all' ? groups : groups.filter((g) => g.key === bank),
    tot = filtered.reduce((a, x) => a + x.amount, 0),
    hot = filtered.filter((x) => x.status === 'critical' || (x.days !== null && x.days < 0)),
    in30 = filtered.filter((x) => x.days !== null && x.days >= 0 && x.days <= 30),
    nx = filtered.find((x) => x.days !== null && x.days >= 0),
    S = (a) => a.reduce((s, x) => s + x.amount, 0);
  const today = todayMidnight(),
    months = Array.from(
      {
        length: 6,
      },
      (_, i) => new Date(today.getFullYear(), today.getMonth() + i, 1),
    ),
    mIdx = (dt) => {
      const p = parseDate(dt);
      if (!p) return -1;
      const i = (p.getFullYear() - today.getFullYear()) * 12 + p.getMonth() - today.getMonth();
      return i < 0 ? 0 : i;
    };
  const seg = (val, set, opts, pref) => (
    <div className={'mx-seg'} role={'group'}>
      {opts.map(([v, l]) => (
        <button
          key={v}
          type={'button'}
          aria-pressed={val === v}
          className={val === v ? 'on' : ''}
          onClick={() => {
            set(v);
            pref && savePref(pref, v);
          }}
        >
          {l}
        </button>
      ))}
    </div>
  );
  const kpi = (icon, label, val, sub, tone) => (
    <div className={'mx-kpi'}>
      <div className={'mx-kpi-l'}>
        <Icon name={icon} size={15} />
        {label}
      </div>
      <div className={'mx-kpi-v ' + (tone || '')}>{typeof val === 'number' ? <N v={val} /> : val}</div>
      {sub && <div className={'mx-kpi-s'}>{sub}</div>}
    </div>
  );
  const dayBox = (x) => {
    const p = parseDate(x.date);
    return (
      <div className={'mx-day mx-st-' + (x.days !== null && x.days < 0 ? 'over' : x.status)}>
        <b>{p ? p.getDate() : '—'}</b>
        <span>{p ? (MONTHS[lang] || MONTHS.ar)[p.getMonth()] : ''}</span>
        <small>{p ? p.getFullYear() : ''}</small>
      </div>
    );
  };
  return (
    <section className={'flex flex-col gap-4'} id={'maturities'}>
      <div className={'mx-head'}>
        <div>
          <h2 className={'font-display font-semibold text-base flex items-center gap-2'}>
            <Icon name={'CalendarClock'} size={18} className={'text-accent'} />
            {T.title}
          </h2>
          <div className={'text-xs text-muted'}>{T.sub}</div>
        </div>
        <button
          type={'button'}
          className={'mx-btn'}
          onClick={(e) => printDashboard(e.currentTarget.closest('section'), 'جدول-الاستحقاقات')}
        >
          <Icon name={'Printer'} size={15} />
          {T.print}
        </button>
      </div>
      <div className={'mx-kpis'}>
        {kpi('Sigma', T.kTotal, tot, T.items(filtered.length))}
        {kpi('AlarmClock', T.kOver, S(hot), T.items(hot.length), hot.length ? 'text-crit' : '')}
        {kpi('CalendarRange', T.k30, S(in30), T.items(in30.length), in30.length ? 'text-warn' : '')}
        {kpi(
          'CalendarCheck',
          T.kNext,
          nx ? <N v={nx.date} /> : '—',
          nx ? `${bankLabel(nx.bk, lang, nx.bank)} · ${money(nx.amount)} · ${due(nx.days)}` : '',
        )}
      </div>
      <div className={'mx-bankstrip'}>
        <button
          type={'button'}
          className={'mx-bchip' + (bank === 'all' ? ' on' : '')}
          onClick={() => setBank('all')}
        >
          <Icon name={'Landmark'} size={18} />
          <span className={'mx-bchip-n'}>{T.showAll}</span>
          <span className={'mx-bchip-c'}>{filtered.length}</span>
        </button>
        {groups.map((g) => (
          <button
            key={g.key}
            type={'button'}
            className={'mx-bchip' + (bank === g.key ? ' on' : '') + (g.rows.length ? '' : ' empty')}
            onClick={() => setBank(bank === g.key ? 'all' : g.key)}
            title={g.name}
          >
            <BankLogo k={g.key} name={g.name} size={'sm'} />
            <span className={'mx-bchip-c'}>{g.rows.length}</span>
          </button>
        ))}
      </div>
      <div className={'mx-filters'}>
        {seg(
          kind,
          setKind,
          [
            ['all', T.all],
            ['liab', T.liab],
            ['guar', T.guar],
          ],
          'wsh_mat_kind',
        )}
        {seg(
          per,
          setPer,
          [
            ['all', T.pAll],
            ['30', T.d(30)],
            ['60', T.d(60)],
            ['90', T.d(90)],
            ['180', T.d(180)],
          ],
          'wsh_mat_per',
        )}
        <label className={'mx-search'}>
          <Icon name={'Search'} size={15} />
          <input
            type={'search'}
            value={q}
            placeholder={T.search}
            onChange={(v) => setQ(v.target.value)}
          />
        </label>
      </div>
      {shown.map((g) => {
        const mb = months.map(() => ({
          l: 0,
          g: 0,
        }));
        g.rows.forEach((x) => {
          const i = mIdx(x.date);
          i >= 0 && i < 6 && (mb[i][x.kind === 'liab' ? 'l' : 'g'] += x.amount);
        });
        const mx = Math.max(1, ...mb.map((m) => m.l + m.g));
        return (
          <article key={g.key} className={'mx-bank'}>
            <header className={'mx-bank-h'}>
              <BankLogo k={g.key} name={g.name} size={'lg'} />
              <div className={'mx-bank-t'}>
                <h3>{g.name}</h3>
                <div className={'mx-bank-meta'}>
                  <span>{T.items(g.rows.length)}</span>
                  {g.liab > 0 && (
                    <span>
                      {T.sumL} <N v={g.liab} />
                    </span>
                  )}
                  {g.guar > 0 && (
                    <span className={'text-guar'}>
                      {T.sumG} <N v={g.guar} />
                    </span>
                  )}
                  {g.over > 0 && (
                    <span className={'text-crit'}>
                      {T.overdueAmt} <N v={g.over} />
                    </span>
                  )}
                </div>
              </div>
              <div className={'mx-bank-tot'}>
                <div className={'mx-kpi-l'}>{T.kTotal}</div>
                <div className={'mx-bank-totv'}>
                  <N v={g.total} />
                </div>
                {g.next && (
                  <div className={'mx-kpi-s'}>
                    {T.nearest}
                    {': '}
                    <N v={g.next.date} />
                    {' · '}
                    {due(g.next.days)}
                  </div>
                )}
              </div>
            </header>
            {g.rows.length > 0 && (
              <div className={'mx-months'} title={T.months}>
                {mb.map((m, i) => (
                  <div key={i} className={'mx-mcol'}>
                    <div className={'mx-mbar'}>
                      <i
                        className={'g'}
                        style={{
                          height: (m.g / mx) * 100 + '%',
                        }}
                      />
                      <i
                        className={'l'}
                        style={{
                          height: (m.l / mx) * 100 + '%',
                        }}
                      />
                    </div>
                    <span>{(MONTHS[lang] || MONTHS.ar)[months[i].getMonth()]}</span>
                    <small>{m.l + m.g ? compact(m.l + m.g, lang) : '—'}</small>
                  </div>
                ))}
              </div>
            )}
            {g.rows.length ? (
              <div className={'mx-tablewrap'}>
                <table className={'mx-table'}>
                  <thead>
                    <tr>
                      {[T.thDate, T.thLeft, T.thKind, T.thBen, T.thRef, T.thAmt, T.thSt].map((h, i) => (
                        <th key={i} className={i === 5 ? 'num' : ''}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {g.rows.map((x) => (
                      <tr key={x.id}>
                        <td>{dayBox(x)}</td>
                        <td
                          className={
                            'mx-left ' +
                            (x.days !== null && x.days < 0
                              ? 'text-crit'
                              : x.status === 'critical'
                                ? 'text-crit'
                                : x.status === 'near'
                                  ? 'text-warn'
                                  : 'text-muted')
                          }
                        >
                          {due(x.days)}
                        </td>
                        <td>
                          <span className={'mx-kind ' + x.kind}>
                            {x.kind === 'liab' ? T.kLiab : T.kGuar}
                          </span>
                          {x.type && <div className={'mx-sub'}>{financeTypeLabel(x.type, lang)}</div>}
                        </td>
                        <td className={'mx-ben'}>
                          <div>{x.ben || '—'}</div>
                          {x.purpose && x.purpose !== x.type && (
                            <div className={'mx-sub'}>{x.purpose}</div>
                          )}
                        </td>
                        <td className={'mx-sub'}>
                          <bdi dir={'ltr'}>{x.ref || '—'}</bdi>
                        </td>
                        <td className={'num font-medium'}>
                          <N v={x.amount} />
                        </td>
                        <td>
                          <StatusPill
                            status={
                              x.days !== null && x.days < 0 && x.kind === 'liab' ? 'critical' : x.status
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={5}>{T.kTotal}</td>
                      <td className={'num'}>
                        <N v={g.total} />
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className={'mx-empty'}>
                {per === 'all' && kind === 'all' && !q ? T.bankEmpty : T.none}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}

function PaidPanel({ liabilities: L, guarantees: G, store: st, run: run }) {
  const canWrite = useDashboardWriteAccess();
  const t = useT(),
    lang = useLang(),
    [open, setOpen] = useState(!0),
    rows = useMemo(() => paidRows(L, G), [L, G]),
    tot = rows.reduce((a, r) => a + r.amount, 0),
    miss = rows.filter((r) => !r.paidDate).length;
  const setDate = (r, v) =>
    run(
      () =>
        r.src === 'liab'
          ? st.saveLiability({
              ...r.l,
              paidDate: v,
            })
          : st.saveGuarantee({
              ...r.g,
              cancelDate: v,
            }),
      t('pdSaved'),
    );
  return (
    <div className={'bg-surface border border-ok/40 rounded-lg min-w-0'}>
      <div className={'flex flex-wrap items-center justify-between gap-3 px-4 py-3'}>
        <div className={'min-w-0'}>
          <h3 className={'font-display font-semibold flex items-center gap-2'}>
            <Icon name={'BadgeCheck'} size={18} className={'text-ok'} />
            {t('pdT')}
            <span
              className={
                'text-xs font-normal rounded-full px-2 py-0.5 bg-ok/12 text-ok ring-1 ring-inset ring-ok/30'
              }
            >
              {t('pdCount', rows.length, money(tot))}
            </span>
            {miss > 0 && (
              <span
                className={
                  'text-xs font-normal rounded-full px-2 py-0.5 bg-warn/12 text-warn ring-1 ring-inset ring-warn/30'
                }
              >
                {t('pdMissing', miss)}
              </span>
            )}
          </h3>
          <div className={'text-xs text-muted mt-0.5 max-w-3xl leading-5'}>{t('pdSub')}</div>
        </div>
        <div className={'flex flex-wrap gap-2'}>
          <Button variant={'ghost'} onClick={() => setOpen(!open)}>
            <Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={16} />
            {t(open ? 'rcHide' : 'rcShow')}
          </Button>
          <Button
            variant={'outline'}
            disabled={!rows.length}
            onClick={() =>
              xfSave(
                t('pdSheet'),
                [
                  {
                    name: t('pdSheet'),
                    ws: xfSheet(X_PAID, rows, lang, t, !0),
                  },
                ],
                lang,
                t,
              )
            }
          >
            <Icon name={'FileSpreadsheet'} size={16} className={'text-ok'} />
            {t('xfExport')}
          </Button>
        </div>
      </div>
      {open && (
        <div className={'overflow-x-auto border-t border-line'}>
          {rows.length ? (
            <table className={'w-full text-sm min-w-[1000px]'}>
              <thead className={'text-xs text-muted bg-surface2/60'}>
                <tr>
                  {[
                    'pdPaid',
                    'thBen',
                    'thBank',
                    'thType',
                    'thRef',
                    'thAmount',
                    'thIssue',
                    'thDue',
                    'pdHow',
                  ].map((k) => (
                    <th
                      key={k}
                      className={`px-3 py-2.5 font-medium ${k === 'thAmount' ? 'text-end' : 'text-start'}`}
                    >
                      {t(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={'divide-y divide-line'}>
                {rows.map((r) => {
                  const e = pdEarly(r);
                  return (
                    <tr key={r.id} className={'hover:bg-surface2/50'}>
                      <td className={'px-2 py-1.5 whitespace-nowrap'}>
                        <input
                          type={'date'}
                          aria-label={t('pdPaid')}
                          disabled={!canWrite}
                          className={cellIn + ' w-[150px] ' + (r.paidDate ? '' : 'border-warn')}
                          defaultValue={r.paidDate}
                          key={r.paidDate}
                          onChange={(x) => {
                            if (!canWrite) return;
                            const v = x.target.value;
                            /^(19|20)\d\d-\d\d-\d\d$/.test(v) && v !== r.paidDate && setDate(r, v);
                          }}
                        />
                        {e !== '' && (
                          <div className={'text-[11px] text-muted mt-0.5'}>{t('pdDays', e)}</div>
                        )}
                      </td>
                      <td className={'px-3 py-2 font-medium max-w-[240px]'} title={r.purpose}>
                        {r.ben}
                        {r.purpose && (
                          <div className={'text-[11px] text-muted font-normal truncate'}>
                            {r.purpose}
                          </div>
                        )}
                      </td>
                      <td className={'px-3 py-2 text-muted whitespace-nowrap text-xs'}>
                        {bankLabel(bankKey(r.bank), lang, r.bank)}
                      </td>
                      <td className={'px-3 py-2 text-muted whitespace-nowrap'}>{r.type || '\u2014'}</td>
                      <td className={'px-3 py-2 font-mono text-[11px] text-muted'}>
                        <bdi dir={'ltr'}>{r.ref || '\u2014'}</bdi>
                      </td>
                      <td className={'px-3 py-2 text-end font-semibold whitespace-nowrap'}>
                        <N v={r.amount} />
                      </td>
                      <td className={'px-3 py-2 text-muted whitespace-nowrap'}>
                        <N v={r.issueDate || '\u2014'} />
                      </td>
                      <td className={'px-3 py-2 text-muted whitespace-nowrap'}>
                        <N v={r.dueDate || '\u2014'} />
                      </td>
                      <td className={'px-3 py-2'}>
                        <span
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] ring-1 ring-inset ${r.how === 'liab' ? 'bg-muted/12 text-muted ring-muted/30' : 'bg-ok/12 text-ok ring-ok/30'}`}
                        >
                          {r.how !== 'liab' && <Icon name={'Link2'} size={12} />}
                          {t('pd_' + r.how)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className={'bg-accent/8 font-semibold border-t-2 border-accent/30'}>
                  <td className={'px-3 py-2.5'} colSpan={5}>
                    {t('total')}
                  </td>
                  <td className={'px-3 py-2.5 text-end'}>
                    <N v={tot} />
                  </td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          ) : (
            <div className={'px-4 py-8 text-center text-sm text-muted'}>{t('pdNone')}</div>
          )}
        </div>
      )}
    </div>
  );
}

export {
  AccountsSection,
  AppHint,
  Calendar,
  GuaranteeCard,
  LiabAlerts,
  LiabCountdown,
  LiabilitiesSection,
  LiabilityCard,
  MaturitiesSection,
  PaidPanel,
};
