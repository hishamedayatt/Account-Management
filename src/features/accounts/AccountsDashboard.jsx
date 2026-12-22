import { FinanceValidationError } from '@/lib/financeRules';
import { validationMessage } from '@/components/FormErrors';
import { useDashboardWriteAccess } from '@/lib/auth/DashboardAccess';
import { useCurrentUser } from '@/lib/auth/useCurrentUser';
import { canAccessModule } from '@/lib/auth/rbac';
import { dashboardLabels } from './dashboardLabels';
import {
  currentSection,
  DashboardNavigation,
  DashboardHome,
  DashboardBlock,
  MaturitiesBoard,
  SectionLinks,
} from './components/DashboardNavigation';
import { useStore } from './data/useAccountsStore';
import { BrandLoading } from '@/components/BrandLoading';
import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';
import { DICT, LangCtx, useCallback, useEffect, useMemo, useState } from './translations';
import {
  G_ACTIVE,
  bankKey,
  bankLabel,
  daysUntil,
  gStatus,
  guaranteesFromCSV,
  isFinancing,
  latestAccDate,
  money,
  num,
  parseInvoicesWorkbook,
  statusOf,
  todayMidnight,
  ymd,
} from './model';
import * as XLSX from 'xlsx';
import { Button, Confirm, InvoiceCard, Kpi, Modal, N } from './components/controls';
import { printDashboard } from './reports/printDashboard';
import { Icon } from './components/Icon';
import { ExportAllBtn, xfJump } from './components/tableFilters';
import React from 'react';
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
import { useToast } from '@/components/Toast';
import { accountMark, accountWatermark } from './assets';

function App() {
  const canWrite = useDashboardWriteAccess(),
    authUser = useCurrentUser(),
    toast = useToast(),
    { lang: n, dir, toggleLang } = usePortalLanguage(),
    denyChange = useCallback(() => {
      toast.info(
        n === 'ar'
          ? 'صلاحية عرض فقط — تتيح هذه اللوحة عرض السجلات والتقارير وتصديرها فقط.'
          : 'Read-Only Access — You can view records and export reports. Changes are disabled.',
      );
    }, [toast, n]),
    e = useStore(canWrite, denyChange),
    { accounts: t, liabilities: s, guarantees: o, meta: r, invoices: c, invMeta: a, mode: i } = e,
    [d, b] = useState(
      () =>
        document.documentElement.getAttribute('data-theme') ||
        (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    ),
    [S, h] = useState(null),
    [$, T] = useState(null),
    [L, _] = useState(null),
    [j, E] = useState(null),
    [procData, setProcData] = useState({ orders: [], rates: { SAR: 1 } }),
    [w, p] = useState(!0),
    [g, k] = useState(!0),
    [R, H] = useState(!1),
    [P, M] = useState(currentSection),
    labels = dashboardLabels[n];
  useEffect(() => {
    const root = document.documentElement;
    const initialTheme = root.getAttribute('data-theme');
    root.setAttribute('data-theme', d);
    const x = () => M(currentSection());
    window.addEventListener('hashchange', x);
    return () => {
      window.removeEventListener('hashchange', x);
      if (initialTheme === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', initialTheme);
    };
  }, []);
  const F = (section) => {
    if (section !== P) {
      history.pushState(null, '', '#' + section);
      M(section);
    }
    window.scrollTo({ top: 0 });
  };
  useEffect(() => {
    document.title = n === 'ar' ? 'لوحة النقد والالتزامات' : 'Cash & Obligations';
  }, [n]);
  useEffect(() => {
    if (!authUser || !canAccessModule(authUser.role, 'procurement')) return;
    const controller = new AbortController();
    fetch('/api/procurement', { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((snap) => {
        if (snap && Array.isArray(snap.orders)) {
          setProcData({ orders: snap.orders, rates: snap.rates || { SAR: 1 } });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [authUser]);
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
      toast.show({
        message: x,
        tone: l ? 'error' : 'success',
      });
    }, [toast]);
  window.__flash = W;
  const Y = async (x, l) => {
      try {
        (await x(), l && W(l));
        return true;
      } catch (error) {
        W(error instanceof FinanceValidationError
          ? error.field + ' — ' + validationMessage(error.reason, n)
          : f('saveErr'), true);
        return false;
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
              !isFinancing(q.type) &&
              q.expiryDate &&
              G_ACTIVE.includes(gStatus(q)) &&
              daysUntil(q.expiryDate) <= 15,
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
    K = [...O.d15].sort((x, l) => x.dueDate.localeCompare(l.dueDate));
  if (i === 'unavailable') {
    return (
      <div className="p-8 text-center" role="alert">
        {n === 'ar'
          ? 'تعذّر تحميل البيانات. أعد تحميل الصفحة للمحاولة مجدداً.'
          : 'Finance data is unavailable. Reload the page to try again.'}
      </div>
    );
  }
  return i === 'loading' ? (
    <BrandLoading screen="finance" />
  ) : (
    <LangCtx.Provider value={n}>
      <DashboardNavigation
        tab={P}
        go={F}
        user={authUser}
        toggleLang={toggleLang}
        theme={d}
        toggleTheme={te}
      />
      <div
        className={'wsh-page wl-main flex flex-col gap-5' + (P === 'home' ? ' wl-home' : '')}
        data-readonly={!canWrite ? 'true' : undefined}
        lang={n}
        dir={dir}
      >
        <header className={'flex flex-wrap items-center justify-between gap-3'}>
          <div className={'flex items-center gap-3'}>
            <div>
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
                    {i === 'db'
                      ? f('saved')
                      : n === 'ar'
                        ? 'محفوظ في هذا المتصفح'
                        : 'Saved in this browser'}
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
            {P !== 'cash' && (
              <Button variant="primary" disabled={!canWrite} onClick={() => T({})}>
                <Icon name="Plus" size={16} />
                {f('liability')}
              </Button>
            )}
            <ExportAllBtn st={e} />
          </div>
        </header>
        <AppHint />
        {e.duplicateLimits.length > 0 && ['guarantees', 'facilities', 'reports'].includes(P) && (
          <div className="rounded-lg bg-warn/10 border border-warn/40 p-3 text-sm" role="alert">
            {n === 'ar'
              ? 'يوجد أكثر من اسم للبنك نفسه. تُحسب السقوف المتطابقة مرة واحدة وتُستبعد السقوف المختلفة حتى مراجعتها في «تعديل سقوف التسهيلات».'
              : 'Duplicate bank names found. Matching limits count once. Conflicting limits are excluded until reviewed in Edit facility limits.'}
            {' '}{e.duplicateLimits.map(group => group.name).join(' · ')}
          </div>
        )}
        {P === 'home' ? <DashboardHome summary={O} store={e} go={F} /> : <SectionLinks key={P} />}
        {(P === 'home' || P === 'maturities') && (K.length > 0 || O.g15.length > 0) && (
          <div className={'rounded-lg border border-crit/40 bg-crit/8 p-4 flex flex-col gap-3'}>
            {K.length > 0 && (
              <React.Fragment>
                <div
                  className={'flex items-center gap-2 text-crit font-semibold text-sm flex-wrap'}
                >
                  <Icon name={'BellRing'} size={18} />
                  {f('alertTitle', K.length)} <N v={O.sum(K)} /> {f('sar')}
                </div>
                <div className={'grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'}>
                  {K.map((x) => (
                    <button
                      key={x.id}
                      type={'button'}
                      onClick={() => (canWrite ? T(x) : denyChange())}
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
                className={'flex flex-wrap items-center gap-2 text-sm text-guar font-medium hover:underline'}
              >
                <Icon name={'ShieldAlert'} size={17} />
                <span>{f('alertGuar', O.g15.length)}</span>
                <span><N v={O.sum(O.g15)} /> {f('sar')}</span>
              </a>
            )}
          </div>
        )}
        {P === 'overview' && (
          <Overview
            accounts={t}
            liabilities={s}
            guarantees={o}
            invoices={c}
            invMeta={a}
            procurementOrders={procData.orders}
            procurementRates={procData.rates}
            goTab={F}
          />
        )}
        {P === 'cash' && (
          <>
            <DashboardBlock
              id="b-cashsum"
              title={labels.cashSummary}
              subtitle={labels.cashSummaryHint}
            >
              <section className={'grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 gap-3'}>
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
              </section>
            </DashboardBlock>
            <DashboardBlock id="b-acc">
              <AccountsSection
                accounts={t}
                store={e}
                run={Y}
                onAdd={() => (canWrite ? h({}) : denyChange())}
                onEdit={(x) => (canWrite ? h(x) : denyChange())}
                onDelete={(x) =>
                  !canWrite
                    ? denyChange()
                    : E({
                        danger: !0,
                        title: f('delAccT'),
                        body: f('delAccB', x.bank, x.name),
                        action: f('del'),
                        onConfirm: () => Y(() => e.deleteAccount(x.id), f('accDeleted')),
                      })
                }
              />
            </DashboardBlock>
          </>
        )}
        {P === 'guarantees' && (
          <GuaranteesSection
            goTab={F}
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
          <>
            <DashboardBlock id="b-due" title={labels.dueTitle} subtitle={labels.dueHint}>
              <section className={'grid grid-cols-1 md:grid-cols-3 gap-3'}>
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
                      'xf-due bg-surface border border-line rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3'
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
            </DashboardBlock>
            <DashboardBlock id="b-alerts" title={labels.alertsTitle}>
              <LiabAlerts liabilities={s} financeDatabase={e.database} />
              <LiabCountdown
                liabilities={s}
                onEdit={(x) => (canWrite ? T(x) : denyChange())}
              />
            </DashboardBlock>
            <DashboardBlock id="b-cal">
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
            </DashboardBlock>
            <DashboardBlock id="b-liab">
              <LiabilitiesSection
                liabilities={s}
                store={e}
                run={Y}
                onAdd={() => (canWrite ? T({}) : denyChange())}
                onEdit={(x) => (canWrite ? T(x) : denyChange())}
                onDelete={(x) =>
                  !canWrite
                    ? denyChange()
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
            </DashboardBlock>
            <MaturitiesBoard>
              <MaturitiesSection liabilities={s} guarantees={o} />
            </MaturitiesBoard>
          </>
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
          <ReportsSection
            guarantees={o}
            liabilities={s}
            accounts={t}
            meta={r}
            invoices={c}
            store={e}
          />
        )}
        {P === 'invoices' && (
          <InvoicesSection invoices={c} meta={a} onFile={ae} busy={R} store={e} ask={E} run={Y} />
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
                        (_(null), canWrite ? T(l) : denyChange());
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
                      : denyChange());
                }}
              >
                <Icon name={'Plus'} size={16} />
                {f('addOnDay')}
              </Button>
            </div>
          )}
        </Modal>
        <Confirm state={j} onClose={() => E(null)} />
      </div>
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
      String(d.getDate()).padStart(2, '0');
  return (
    <React.Fragment>
      <footer className={'wsh-foot'} dir={direction}>
        <span>{dashboardLabels[language].footer}</span>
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
