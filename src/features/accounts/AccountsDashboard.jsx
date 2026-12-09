import { useDashboardWriteAccess } from '@/lib/auth/DashboardAccess';
import { useCurrentUser } from '@/lib/auth/useCurrentUser';
import { canManageUsers } from '@/lib/auth/rbac';
import { useStore } from './data/useAccountsStore';
import { ReadOnlyModal } from '@/components/ReadOnlyModal';
import { DICT, LangCtx, MONTHS, useCallback, useEffect, useMemo, useState } from './translations';
import {
  G_ACTIVE,
  SAMPLE_ACCOUNTS,
  SAMPLE_LIABILITIES,
  STATUS,
  bankKey,
  bankLabel,
  compact,
  daysUntil,
  gStatus,
  guaranteesFromCSV,
  isFinancing,
  latestAccDate,
  loadPref,
  money,
  num,
  parseDate,
  parseInvoicesWorkbook,
  savePref,
  statusOf,
  todayMidnight,
  ymd,
} from './model';
import * as XLSX from 'xlsx';
import { Button, Confirm, IconBtn, InvoiceCard, Kpi, Modal, N } from './components/controls';
import { printDashboard } from './reports/printDashboard';
import { Icon } from './components/Icon';
import { ExportAllBtn, xfJump } from './components/tableFilters';
import React from 'react';
import Link from 'next/link';
import {
  AccountsSection,
  AppHint,
  Calendar,
  GuaranteeCard,
  LiabAlerts,
  LiabCountdown,
  LiabilitiesSection,
  LiabilityCard,
  MaturitiesSection,
} from './sections/CashSection';
import { InvoicesSection, Overview, ProjectsSection } from './sections/InvoicesSection';
import { FacilitiesSection, GuaranteesSection } from './sections/FacilitiesSection';
import { ReportsSection } from './sections/ReportsSection';
import { AccountForm, LiabilityForm } from './components/forms';
import { Notice } from '@/components/Notice';
import { FinanceImportPanel } from './components/FinanceImportPanel';
import { accountLogo, accountMark, accountWatermark } from './assets';

function App() {
  const canWrite = useDashboardWriteAccess(),
    authUser = useCurrentUser(),
    isAdmin = canManageUsers(authUser?.role),
    [readOnlyPopup, setReadOnlyPopup] = useState(false),
    denyChange = useCallback(() => setReadOnlyPopup(true), []),
    e = useStore(canWrite, denyChange),
    { accounts: t, liabilities: s, guarantees: o, meta: r, invoices: c, invMeta: a, mode: i } = e,
    [n, u] = useState(() => (loadPref('wsh_cash_lang', 'ar') === 'en' ? 'en' : 'ar')),
    [d, b] = useState(
      () =>
        document.documentElement.getAttribute('data-theme') ||
        (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    ),
    [S, h] = useState(null),
    [$, T] = useState(null),
    [L, _] = useState(null),
    [j, E] = useState(null),
    [D, C] = useState(null),
    [y, m] = useState(false),
    [w, p] = useState(!0),
    [g, k] = useState(!0),
    [R, H] = useState(!1),
    B = [
      'overview',
      'cash',
      'maturities',
      'guarantees',
      'facilities',
      'invoices',
      'projects',
      'reports',
    ],
    [P, M] = useState(() => {
      const x = (location.hash || '').slice(1);
      return B.includes(x)
        ? x
        : B.includes(loadPref('wsh_cash_tab', ''))
          ? loadPref('wsh_cash_tab', '')
          : 'overview';
    });
  useEffect(() => {
    const root = document.documentElement;
    const initial = ['lang', 'dir', 'data-theme'].map((attribute) => [attribute, root.getAttribute(attribute)]);
    const x = () => {
      const l = (location.hash || '').slice(1);
      B.includes(l) && M(l);
    };
    window.addEventListener('hashchange', x);
    return () => {
      window.removeEventListener('hashchange', x);
      initial.forEach(([attribute, value]) => {
        if (value === null) root.removeAttribute(attribute);
        else root.setAttribute(attribute, value);
      });
    };
  }, []);
  const F = (x) => {
    (M(x), savePref('wsh_cash_tab', x));
    try {
      history.replaceState(null, '', '#' + x);
    } catch {}
    window.scrollTo({
      top: 0,
    });
  };
  useEffect(() => {
    (document.documentElement.setAttribute('dir', n === 'ar' ? 'rtl' : 'ltr'),
      document.documentElement.setAttribute('lang', n),
      (document.title = n === 'ar' ? 'لوحة النقد والالتزامات' : 'Cash & Obligations'),
      savePref('wsh_cash_lang', n));
  }, [n]);
  const f = (x, ...l) => {
      var I, G;
      const A = (G = (I = DICT[n][x]) != null ? I : DICT.ar[x]) != null ? G : x;
      return typeof A == 'function' ? A(...l) : A;
    },
    V = (x) =>
      x === null
        ? '\u2014'
        : x < 0
          ? f('overdue', -x)
          : x === 0
            ? f('dToday')
            : x === 1
              ? f('dTomorrow')
              : f('dIn', x),
    W = useCallback((x, l) => {
      C({
        msg: x,
        bad: l,
      });
    }, []);
  useEffect(() => {
    if (!D) return;
    const timer = setTimeout(() => C(null), 4800);
    return () => clearTimeout(timer);
  }, [D]);
  window.__flash = W;
  const Y = async (x, l) => {
      try {
        (await x(), l && W(l));
      } catch {
        W(f('saveErr'), !0);
      }
    },
    te = () => {
      const x = d === 'dark' ? 'light' : 'dark';
      (document.documentElement.setAttribute('data-theme', x), b(x));
    },
    O = useMemo(() => {
      const x = t.reduce((q, Q) => q + num(Q.available), 0),
        l = t.reduce((q, Q) => q + num(Q.hold), 0),
        A = s.filter((q) => statusOf(q) !== 'paid'),
        I = A.reduce((q, Q) => q + num(Q.amount), 0),
        G = (q) =>
          A.filter((Q) => {
            const ne = daysUntil(Q.dueDate);
            return ne !== null && ne <= q;
          }),
        U = (q) => q.reduce((Q, ne) => Q + num(ne.amount), 0),
        J = o
          .filter(
            (q) =>
              !isFinancing(q.type) && G_ACTIVE.includes(gStatus(q)) && daysUntil(q.expiryDate) <= 15,
          )
          .sort((q, Q) => q.expiryDate.localeCompare(Q.expiryDate));
      return {
        av: x,
        hold: l,
        net: x - l,
        debt: I,
        cov: I ? ((x - l) / I) * 100 : null,
        d15: G(15),
        d30: U(G(30)),
        d60: U(G(60)),
        d30n: G(30).length,
        d60n: G(60).length,
        openN: A.length,
        sum: U,
        g15: J,
      };
    }, [t, s, o]),
    Z = (x) => {
      const l = guaranteesFromCSV(x);
      if (!l || !l.length) {
        W(f('gImportBad'), !0);
        return;
      }
      E({
        title: f('gImportT'),
        body: f('gImportB', l.length),
        action: f('gImportA'),
        onConfirm: () =>
          Y(
            () =>
              e.replaceRegsnap(
                l.map((A, I) => ({
                  ...A,
                  id: 'r' + String(I + 1).padStart(3, '0'),
                })),
              ),
            f('gImported', l.length),
          ),
      });
    },
    ae = async (x) => {
      if (!XLSX) {
        W(f('invNoLib'), !0);
        return;
      }
      H(!0);
      try {
        const { items: l, summary: A } = parseInvoicesWorkbook(await x.arrayBuffer());
        if (!l.length) {
          W(f('invBad'), !0);
          return;
        }
        const I = A.total != null ? A.total : l.reduce((G, U) => G + num(U.amount), 0);
        E({
          title: f('invConfirmT'),
          body: f('invConfirmB', l.length, money(I)),
          action: f('gImportA'),
          onConfirm: () => Y(() => e.replaceInvoices(l, A, x.name), f('invImported', l.length)),
        });
      } catch {
        W(f('invBad'), !0);
      } finally {
        H(!1);
      }
    },
    ee = [...new Set(t.map((x) => x.bank))],
    v = [...new Set(s.map((x) => x.bank))],
    z = [...new Set(s.map((x) => x.type).filter(Boolean))],
    K = [...O.d15].sort((x, l) => x.dueDate.localeCompare(l.dueDate)),
    X = O.cov === null ? 'text-ink' : O.cov >= 100 ? 'text-ok' : O.cov >= 50 ? 'text-warn' : 'text-crit';
  if (i === 'unavailable') {
    return <div className="p-8 text-center" role="alert">{n === 'ar' ? 'تعذّر تحميل البيانات. أعد تحميل الصفحة للمحاولة مجدداً.' : 'Finance data is unavailable. Reload the page to try again.'}</div>;
  }
  return i === 'loading' ? (
    <LangCtx.Provider value={n}>
      <div className={'min-h-[60vh] grid place-items-center text-muted text-sm'}>{f('loading')}</div>
    </LangCtx.Provider>
  ) : (
    <LangCtx.Provider value={n}>
      <div
        className={'wsh-page w-full min-h-dvh px-4 sm:px-6 py-5 flex flex-col gap-5'}
        data-readonly={!canWrite ? 'true' : undefined}
      >
        <header className={'flex flex-wrap items-center justify-between gap-3'}>
          <div className={'flex items-center gap-3'}>
            <span className={'wsh-hlogo'}>
              <img src={accountLogo} alt={n === 'ar' ? 'وشنة' : 'Washnah'} />
            </span>
            <span className={'wsh-hsep'} aria-hidden={'true'} />
            <div>
              <h1 className={'font-display text-xl sm:text-2xl font-bold leading-tight'}>
                {f('appTitle')}
              </h1>
              <div className={'text-xs text-muted flex items-center gap-2 flex-wrap'}>
                <span>{f('brand')}</span>
                <span className={'text-line'}>{'|'}</span>
                <N v={ymd(todayMidnight())} />
                {i === 'local' && (
                  <span
                    className={
                      'inline-flex items-center gap-1 rounded-full bg-warn/12 text-warn px-2 py-0.5 ring-1 ring-inset ring-warn/30'
                    }
                  >
                    {f('localMode')}
                  </span>
                )}
                {(i === 'db' || i === 'browser') && (
                  <span className={'inline-flex items-center gap-1 text-ok'}>
                    <span className={'w-1.5 h-1.5 rounded-full bg-ok'} />
                    {i === 'db' ? f('saved') : n === 'ar' ? 'محفوظ في هذا المتصفح' : 'Saved in this browser'}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className={'wsh-noprint flex items-center gap-2 flex-wrap'}>
            <Button
              variant={'outline'}
              onClick={() => printDashboard()}
              title={n === 'ar' ? 'حفظ الصفحة الحالية كملف PDF' : 'Save the current page as PDF'}
            >
              <Icon name={'Printer'} size={16} />
              {n === 'ar' ? 'تحميل PDF' : 'Download PDF'}
            </Button>
            <Button variant={'outline'} disabled={!canWrite} onClick={() => h({})}>
              <Icon name={'Wallet'} size={16} />
              {f('account')}
            </Button>
            <Button variant={'primary'} disabled={!canWrite} onClick={() => T({})}>
              <Icon name={'Plus'} size={16} />
              {f('liability')}
            </Button>
            <ExportAllBtn st={e} />
            <Button
              variant={'outline'}
              className={'font-semibold'}
              onClick={() => u(n === 'ar' ? 'en' : 'ar')}
              aria-label={f('langSwitch')}
            >
              <Icon name={'Languages'} size={16} />
              {f('langSwitch')}
            </Button>
            <div className={'relative'}>
              <IconBtn icon={'Database'} label={f('dataMenu')} disabled={!canWrite} onClick={() => (canWrite ? m(!y) : setReadOnlyPopup(true))} />
              {y && (
                <React.Fragment>
                  <div className={'fixed inset-0 z-30'} onClick={() => m(!1)} />
                  <div
                    className={
                      'absolute end-0 mt-1 z-40 w-64 bg-surface border border-line rounded-lg shadow-xl p-1'
                    }
                  >
                    {process.env.NODE_ENV === 'development' && <button
                      type={'button'}
                      className={
                        'w-full flex items-center gap-2 text-sm px-3 py-2 rounded-md hover:bg-surface2 text-start'
                      }
                      onClick={() => {
                        (m(!1),
                          E({
                            title: f('loadSample'),
                            body: f('loadSampleBody'),
                            action: f('replaceData'),
                            onConfirm: () =>
                              Y(
                                () => e.replaceAll(SAMPLE_ACCOUNTS, SAMPLE_LIABILITIES),
                                f('sampleLoaded'),
                              ),
                          }));
                      }}
                    >
                      <Icon name={'RotateCcw'} size={16} />
                      {f('loadSample')}
                    </button>}
                    <button
                      type={'button'}
                      className={
                        'w-full flex items-center gap-2 text-sm px-3 py-2 rounded-md hover:bg-crit/10 text-crit text-start'
                      }
                      onClick={() => {
                        (m(!1),
                          E({
                            danger: !0,
                            title: f('clearAll'),
                            body: f('clearBody', t.length, s.length),
                            action: f('clearAction'),
                            onConfirm: () => Y(() => e.replaceAll([], []), f('cleared')),
                          }));
                      }}
                    >
                      <Icon name={'Eraser'} size={16} />
                      {f('clearAll')}
                    </button>
                  </div>
                </React.Fragment>
              )}
            </div>
            <IconBtn
              icon={d === 'dark' ? 'Sun' : 'Moon'}
              label={f(d === 'dark' ? 'themeLight' : 'themeDark')}
              onClick={te}
            />
            <Link href="/procurement" className="hub-back">
              {n === 'ar' ? 'المشتريات' : 'Procurement'}
            </Link>
            <Link href={'/'} className={'hub-back'}>
              {n === 'ar' ? '→ بوابة وشنه' : '← Washnah Portal'}
            </Link>
            <Button
              variant={'outline'}
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.location.href = '/login';
              }}
              title={n === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
            >
              <Icon name={'LogOut'} size={16} />
              {n === 'ar' ? 'خروج' : 'Sign Out'}
            </Button>
          </div>
        </header>
        <AppHint />
        {!canWrite && <div className={'rounded-lg border border-warn/40 bg-warn/10 px-4 py-2 text-xs font-semibold text-warn'}>
            {n === 'ar'
              ? 'عرض فقط'
              : 'Read only'}
          </div>}
        <nav
          className={
            'app-tabs sticky z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2 bg-bg/95 backdrop-blur border-b border-line'
          }
          style={{
            top: 'env(safe-area-inset-top, 0px)',
          }}
          aria-label={n === 'ar' ? 'الأقسام' : 'Sections'}
        >
          <div className={'flex gap-1 overflow-x-auto'}>
            {[
              ['overview', 'LayoutDashboard', 'tabOverview'],
              ['cash', 'Wallet', 'tabCash'],
              ['maturities', 'CalendarClock', 'tabMat'],
              ['guarantees', 'ShieldCheck', 'tabGuar'],
              ['facilities', 'Landmark', 'tabFac'],
              ['invoices', 'FileSpreadsheet', 'tabInv'],
              ['projects', 'FolderKanban', 'tabProj'],
              ['reports', 'ClipboardList', 'tabReports'],
            ].map(([x, l, A]) => (
              <button
                key={x}
                type={'button'}
                onClick={() => F(x)}
                aria-current={P === x ? 'page' : void 0}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 h-9 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${P === x ? 'bg-accent text-onaccent' : 'text-muted hover:text-ink hover:bg-surface2'}`}
              >
                <Icon name={l} size={16} />
                {f(A)}
                {x === 'invoices' && c.length > 0 && (
                  <span
                    className={`text-[11px] rounded-full px-1.5 ${P === x ? 'bg-onaccent/20' : 'bg-surface2'}`}
                  >
                    {c.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </nav>
        {(K.length > 0 || O.g15.length > 0) && (
          <div className={'rounded-lg border border-crit/40 bg-crit/8 p-4 flex flex-col gap-3'}>
            {K.length > 0 && (
              <React.Fragment>
                <div className={'flex items-center gap-2 text-crit font-semibold text-sm flex-wrap'}>
                  <Icon name={'BellRing'} size={18} />
                  {f('alertTitle', K.length)} <N v={O.sum(K)} /> {f('sar')}
                </div>
                <div className={'grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'}>
                  {K.map((x) => (
                    <button
                      key={x.id}
                      type={'button'}
                      onClick={() => (canWrite ? T(x) : setReadOnlyPopup(true))}
                      className={
                        'min-w-0 text-start rounded-md bg-surface border border-line hover:border-crit/50 px-3 py-2 flex items-center justify-between gap-3'
                      }
                    >
                      <div className={'min-w-0'}>
                        <div className={'text-sm font-medium truncate'}>{x.beneficiary}</div>
                        <div className={'text-xs text-muted truncate'}>
                          {bankLabel(bankKey(x.bank), n, x.bank)}
                          {' \xB7 '}
                          <N v={x.dueDate} />
                        </div>
                      </div>
                      <div className={'text-end shrink-0'}>
                        <N v={num(x.amount)} className={'text-sm font-semibold'} />
                        <div className={'text-[11px] text-crit font-medium'}>
                          {V(daysUntil(x.dueDate))}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </React.Fragment>
            )}
            {O.g15.length > 0 && (
              <a
                href={'#guarantees'}
                onClick={(x) => {
                  (x.preventDefault(), F('guarantees'));
                }}
                className={'flex items-center gap-2 text-sm text-guar font-medium hover:underline'}
              >
                <Icon name={'ShieldAlert'} size={17} />
                {f('alertGuar', O.g15.length)}
                {' \xB7 '}
                <N v={O.sum(O.g15)} /> {f('sar')}
              </a>
            )}
          </div>
        )}
        {P === 'overview' && (
          <Overview accounts={t} liabilities={s} guarantees={o} invoices={c} invMeta={a} goTab={F} />
        )}
        {P === 'cash' && (
          <React.Fragment>
            <section className={'grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-5 gap-3'}>
              <Kpi
                icon={'Banknote'}
                label={f('kAvail')}
                value={O.av}
                sub={
                  <React.Fragment>
                    {f('kAvailSub', t.length)}
                    {' \xB7 '}
                    {f('balLastUpd')} <N v={latestAccDate(t) || '\u2014'} />
                  </React.Fragment>
                }
              />
              <Kpi
                icon={'Lock'}
                label={f('kHold')}
                value={O.hold}
                tone={O.hold ? 'text-warn' : 'text-ink'}
                sub={f('kHoldSub', t.filter((x) => num(x.hold) > 0).length)}
              />
              <Kpi
                icon={'Wallet'}
                label={f('kNet')}
                value={O.net}
                tone={O.net < 0 ? 'text-crit' : 'text-accent'}
                sub={f('kNetSub')}
              />
              <Kpi icon={'FileText'} label={f('kDebt')} value={O.debt} sub={f('kDebtSub', O.openN)} />
              <Kpi
                icon={'Gauge'}
                label={f('kCov')}
                value={O.cov === null ? '\u2014' : O.cov.toFixed(1) + '%'}
                tone={X}
                sub={
                  O.cov === null ? (
                    f('kCovNone')
                  ) : O.cov >= 100 ? (
                    f('kCovFull')
                  ) : (
                    <React.Fragment>
                      {f('kCovGap')} <N v={O.debt - O.net} />
                    </React.Fragment>
                  )
                }
              >
                {O.cov !== null && (
                  <div className={'h-1.5 rounded-full bg-surface2 overflow-hidden'}>
                    <div
                      className={`h-full rounded-full ${O.cov >= 100 ? 'bg-ok' : O.cov >= 50 ? 'bg-warn' : 'bg-crit'}`}
                      style={{
                        width: `${Math.min(100, Math.max(2, O.cov))}%`,
                      }}
                    />
                  </div>
                )}
              </Kpi>
            </section>
            <section className={'grid grid-cols-1 sm:grid-cols-3 gap-3'}>
              {[
                [15, O.sum(O.d15), O.d15.length, 'text-crit', 'AlarmClock'],
                [30, O.d30, O.d30n, 'text-warn', 'CalendarClock'],
                [60, O.d60, O.d60n, 'text-ink', 'CalendarRange'],
              ].map(([x, l, A, I, G]) => (
                <button
                  key={x}
                  type={'button'}
                  onClick={() =>
                    xfJump('liab', {
                      dueWin:
                        x === 15
                          ? ['od', 'd15']
                          : x === 30
                            ? ['od', 'd15', 'd30']
                            : ['od', 'd15', 'd30', 'd60'],
                    })
                  }
                  title={f('xfDueClick')}
                  className={
                    'xf-due bg-surface border border-line rounded-lg px-4 py-3 flex items-center justify-between gap-3'
                  }
                >
                  <div className={'flex items-center gap-2 text-sm text-muted'}>
                    <Icon name={G} size={16} className={I} />
                    {f('dueWithin', x)}
                  </div>
                  <div className={'text-end'}>
                    <N v={l} className={`font-semibold ${I}`} />
                    <div className={'text-[11px] text-muted'}>
                      {f('dueWinSub', A, O.net > 0 ? ((l / O.net) * 100).toFixed(0) : 0)}
                    </div>
                  </div>
                </button>
              ))}
            </section>
            <section className={'grid grid-cols-1 xl:grid-cols-3 gap-4'}>
              <div className={'xl:col-span-2 min-w-0'}>
                <Calendar
                  liabilities={s}
                  invoices={c}
                  showInv={g}
                  setShowInv={k}
                  guarantees={o.filter((x) => !isFinancing(x.type))}
                  showGuar={w}
                  setShowGuar={p}
                  onPickDay={(x, l) =>
                    _({
                      date: x,
                      items: l.l,
                      guar: l.g,
                      inv: l.i || [],
                    })
                  }
                />
              </div>
              <div className={'bg-surface border border-line rounded-lg flex flex-col min-w-0'}>
                <div className={'px-4 py-3 border-b border-line'}>
                  <h2 className={'font-display font-semibold'}>{f('upcoming')}</h2>
                  <div className={'text-xs text-muted'}>{f('upcomingSub')}</div>
                </div>
                <ol className={'divide-y divide-line overflow-y-auto max-h-[480px]'}>
                  {s
                    .filter((x) => statusOf(x) !== 'paid')
                    .sort((x, l) => x.dueDate.localeCompare(l.dueDate))
                    .map((x) => {
                      const l = statusOf(x),
                        A = parseDate(x.dueDate),
                        I = daysUntil(x.dueDate);
                      return (
                        <li key={x.id}>
                          <button
                            type={'button'}
                            onClick={() => (canWrite ? T(x) : setReadOnlyPopup(true))}
                            className={
                              'w-full text-start px-4 py-2.5 flex items-center gap-3 hover:bg-surface2/60'
                            }
                          >
                            <div
                              className={`w-12 shrink-0 rounded-md text-center py-1 ring-1 ring-inset ${STATUS[l].cls}`}
                            >
                              <div className={'text-base font-display font-semibold tnum leading-none'}>
                                {A.getDate()}
                              </div>
                              <div className={'text-[10px] mt-0.5 truncate px-0.5'}>
                                {MONTHS[n][A.getMonth()].slice(0, n === 'en' ? 3 : 10)}
                              </div>
                            </div>
                            <div className={'min-w-0 flex-1'}>
                              <div className={'text-sm font-medium truncate'}>{x.beneficiary}</div>
                              <div className={'text-[11px] text-muted truncate'}>{bankLabel(bankKey(x.bank), n, x.bank)}</div>
                            </div>
                            <div className={'text-end shrink-0'}>
                              <N v={compact(num(x.amount), n)} className={'text-sm font-semibold'} />
                              <div className={`text-[11px] ${I < 15 ? 'text-crit' : 'text-muted'}`}>
                                {V(I)}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  {!O.openN && (
                    <li className={'px-4 py-10 text-center text-sm text-muted'}>{f('noOpen')}</li>
                  )}
                </ol>
              </div>
            </section>
            <LiabilitiesSection
              liabilities={s}
              store={e}
              run={Y}
              onAdd={() => (canWrite ? T({}) : setReadOnlyPopup(true))}
              onEdit={(x) => (canWrite ? T(x) : setReadOnlyPopup(true))}
              onDelete={(x) =>
                !canWrite
                  ? setReadOnlyPopup(true)
                  : x.virtual
                    ? W(f('vlDel'), !0)
                    : E({
                        danger: !0,
                        title: f('delLiabT'),
                        body: f('delLiabB', x.beneficiary, money(x.amount), x.dueDate),
                        action: f('del'),
                        onConfirm: () => Y(() => e.deleteLiability(x.id), f('liabDeleted')),
                      })
              }
            />
            <AccountsSection
              accounts={t}
              store={e}
              run={Y}
              onAdd={() => (canWrite ? h({}) : setReadOnlyPopup(true))}
              onEdit={(x) => (canWrite ? h(x) : setReadOnlyPopup(true))}
              onDelete={(x) =>
                !canWrite
                  ? setReadOnlyPopup(true)
                  : E({
                      danger: !0,
                      title: f('delAccT'),
                      body: f('delAccB', x.bank, x.name),
                      action: f('del'),
                      onConfirm: () => Y(() => e.deleteAccount(x.id), f('accDeleted')),
                    })
              }
            />
          </React.Fragment>
        )}
        {P === 'guarantees' && (
          <GuaranteesSection
            guarantees={o}
            regsnap={e.regsnap}
            meta={r}
            accounts={t}
            liabilities={s}
            onImport={Z}
            canImport={!1}
            store={e}
            ask={E}
            run={Y}
          />
        )}
        {P === 'maturities' && (
          <div
            className={'min-w-0'}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '1.25rem',
            }}
          >
            <LiabAlerts liabilities={s} financeDatabase={e.database} />
            <LiabCountdown liabilities={s} onEdit={(x) => (canWrite ? T(x) : setReadOnlyPopup(true))} />
            <MaturitiesSection liabilities={s} guarantees={o} />
          </div>
        )}
        {P === 'projects' && (
          <ProjectsSection
            projects={e.projects}
            invoices={c}
            guarantees={o}
            store={e}
            ask={E}
            run={Y}
            goTab={F}
          />
        )}
        {P === 'facilities' && (
          <FacilitiesSection
            guarantees={o}
            liabilities={s}
            accounts={t}
            meta={r}
            projects={e.projects}
            invoices={c}
            goTab={F}
          />
        )}
        {P === 'reports' && (
          <ReportsSection guarantees={o} liabilities={s} accounts={t} meta={r} invoices={c} store={e} />
        )}
        {P === 'invoices' && (
          <InvoicesSection invoices={c} meta={a} onFile={ae} busy={R} store={e} ask={E} run={Y} />
        )}
        {isAdmin && (
          <details className="my-4 rounded-xl border border-amber-200 bg-amber-50/40 p-3">
            <summary className="cursor-pointer text-xs font-semibold text-amber-900">
              رفع مؤقت لقاعدة البيانات (استيراد JSON) · Temporary Database Upload (Import Finance JSON)
            </summary>
            <div className="mt-3">
              <FinanceImportPanel onImported={() => window.location.reload()} />
            </div>
          </details>
        )}
        <footer className={'text-[11px] text-muted pb-4 leading-6'}>{f('footer')}</footer>
        <Modal open={!!S} onClose={() => h(null)} title={S && S.id ? f('accEditT') : f('accAddT')}>
          {S && (
            <AccountForm
              initial={S}
              banks={ee}
              onCancel={() => h(null)}
              onSave={(x) => {
                (h(null), Y(() => e.saveAccount(x), x.id ? f('accUpd') : f('accAdd')));
              }}
            />
          )}
        </Modal>
        <Modal
          open={!!$}
          onClose={() => T(null)}
          title={$ && $.id ? f('liabEditT') : f('liabAddT')}
          width={'max-w-2xl'}
        >
          {$ && (
            <LiabilityForm
              initial={$}
              banks={v}
              types={z}
              onCancel={() => T(null)}
              onSave={(x) => {
                (T(null), Y(() => e.saveLiability(x), x.id ? f('liabUpd') : f('liabAdd')));
              }}
            />
          )}
        </Modal>
        <Modal open={!!L} onClose={() => _(null)} title={L ? f('dayT', L.date) : ''}>
          {L && (
            <div className={'flex flex-col gap-3'}>
              {L.items.length || L.guar.length || L.inv.length ? (
                <React.Fragment>
                  {L.items.length > 0 && (
                    <div
                      className={
                        'flex items-center justify-between rounded-md bg-surface2 px-4 py-2.5 text-sm'
                      }
                    >
                      <span className={'text-muted'}>
                        {f('dayCount', L.items.length, V(daysUntil(L.date)))}
                      </span>
                      <N
                        v={L.items.reduce((x, l) => x + num(l.amount), 0)}
                        className={'font-semibold'}
                      />
                    </div>
                  )}
                  {L.items.map((x) => (
                    <LiabilityCard
                      key={x.id}
                      l={x}
                      onEdit={(l) => {
                        (_(null), canWrite ? T(l) : setReadOnlyPopup(true));
                      }}
                    />
                  ))}
                  {L.inv.map((x) => (
                    <InvoiceCard key={x.id} x={x} />
                  ))}
                  {L.guar.map((x) => (
                    <GuaranteeCard key={x.id} g={x} />
                  ))}
                </React.Fragment>
              ) : (
                <div className={'text-sm text-muted text-center py-6'}>{f('dayNone')}</div>
              )}
              <Button
                variant={'outline'}
                onClick={() => {
                  const x = L.date;
                  (_(null),
                    canWrite
                      ? T({
                          dueDate: x,
                        })
                      : setReadOnlyPopup(true));
                }}
              >
                <Icon name={'Plus'} size={16} />
                {f('addOnDay')}
              </Button>
            </div>
          )}
        </Modal>
        <Confirm state={j} onClose={() => E(null)} />
        {D && (
          <div
            className={'fixed bottom-4 inset-x-4 sm:inset-x-auto sm:start-4 z-[60] flex justify-center'}
            style={{
              marginBottom: 'env(safe-area-inset-bottom, 0px)',
            }}
          >
            <Notice tone={D.bad ? 'error' : 'success'} lang={n} className="w-full max-w-md shadow-lg" onDismiss={() => C(null)}>
              {D.msg}
            </Notice>
          </div>
        )}
      </div>
      <ReadOnlyModal open={readOnlyPopup} onClose={() => setReadOnlyPopup(false)} lang={n} />
      <WshChrome language={n} />
    </LangCtx.Provider>
  );
}

function WshChrome({ language }) {
  const direction = language === 'ar' ? 'rtl' : 'ltr';
  const brand = language === 'ar' ? 'وشنة' : 'WASHNAH';
  const d = new Date(),
    dt =
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0'),
    h = React.createElement;
  return (
    <React.Fragment>
      <footer className={'wsh-foot'} dir={direction}>
        <img src={accountMark} alt={''} />
        <span>{brand}</span>
        <span className={'wsh-foot-s'}>{'© ' + d.getFullYear()}</span>
      </footer>
      <div className={'wsh-wm'} aria-hidden={'true'}>
        <img src={accountWatermark} alt={''} />
      </div>
      <div className={'wsh-pframe'} aria-hidden={'true'} />
      <div className={'wsh-pfoot'} aria-hidden={'true'} dir={direction}>
        <img src={accountMark} alt={''} />
        {brand + ' — ' + dt}
      </div>
    </React.Fragment>
  );
}

export default function AccountsDashboard() {
  return (
    <div className="accounts-route">
      <App />
    </div>
  );
}

