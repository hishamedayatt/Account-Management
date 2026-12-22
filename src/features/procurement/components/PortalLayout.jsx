import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useCurrentUser } from '@/lib/auth/useCurrentUser';
import { canAccessModule, homePathForRole } from '@/lib/auth/rbac';
import { daysBetween, parseDateInput, todayUTC } from '../model';
import { ProcurementLogo, projectColor, projectIcon } from './ProjectOverview';
import { useProcT } from '../i18n';

export const projectTabs = [
  ['overview', '📊 نظرة عامة · Overview'], ['orders', '📋 أوامر الشراء · POs'],
  ['payments', '💰 الدفعات والمطالبات · Payments'], ['shipments', '🚢 الشحنات · Shipments'],
];

export function PortalHeader({ canWrite, canEditRates = canWrite, ready, supplierCount, zoom, changeZoom, show, exportCsv, importCsv, toggleLang }) {
  const { dict, p } = useProcT();
  const authUser = useCurrentUser();
  const [open, setOpen] = useState(false);
  const menu = useRef(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => { if (!menu.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  function run(action) {
    setOpen(false);
    action();
  }
  return <header className="border-b" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
    <div className="mx-auto max-w-[1400px] px-5 pb-0 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3">
        <div className="flex items-center gap-4">
          <div className="brand-logo"><ProcurementLogo /></div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[.14em]" style={{ color: 'var(--accent)' }}>{dict.brandSub}</div>
            <h1 className="text-[22px] font-semibold" style={{ color: 'var(--ink)' }}>{dict.appTitle}<span className="ver-chip" title="Portal version">v2026.11.26</span></h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {authUser && canAccessModule(authUser.role, 'finance') && (
            <Link className="btn btn-sm" href="/accounts">{p('Finance', 'المالية')}</Link>
          )}
          {authUser && homePathForRole(authUser.role) === '/' && (
            <Link className="btn btn-sm hub-back" href="/">{dict.backToHub}</Link>
          )}
          {ready && !canWrite && (
            <span className="pill info" title={dict.readOnly}>👁️ {dict.readOnly}</span>
          )}
          <button className="btn btn-sm btn-accent" id="btnFollowups" title="Review suppliers due for the 15-day follow-up" type="button" onClick={() => show('follow-ups')}>📧 {dict.followUps} <span className="num">{supplierCount > 0 ? `(${supplierCount})` : ''}</span></button>
          <button className="btn btn-sm" id="btnReport" title="Weekly summary report to the project manager" type="button" onClick={() => show('report')}>📊 {dict.weeklyReport}</button>
          <button className="btn btn-sm font-semibold" id="btnLang" type="button" aria-label={dict.langSwitchLabel} onClick={toggleLang}>🌐 {dict.langSwitch}</button>
          <span className="more-wrap" ref={menu}>
            <button className="btn btn-sm" type="button" id="btnMore" title="More tools" aria-expanded={open} aria-controls="morePop" onClick={() => setOpen(!open)}>⋯ {dict.more}</button>
            <div className="more-pop" id="morePop" hidden={!open}>
              <button className="btn btn-sm" type="button" onClick={() => run(exportCsv)}>⬇ {dict.exportCsv}</button>
              <button className="btn btn-sm" type="button" disabled={!canWrite} onClick={() => run(importCsv)}>{dict.importCsv}</button>
              <button className="btn btn-sm" type="button" disabled={!canEditRates} onClick={() => run(() => show('rates'))}>{dict.exchangeRates}</button>
              <span className="zoomctl" title="Text size"><button type="button" aria-label="Decrease text size" onClick={() => changeZoom(-10)}>A−</button><span>{zoom}%</span><button type="button" aria-label="Increase text size" onClick={() => changeZoom(10)}>A+</button></span>
              <button className="btn btn-sm btn-accent" type="button" onClick={() => run(() => show('install'))}>📲 {dict.installApp}</button>
              <button className="btn btn-sm" type="button" onClick={() => run(() => show('help'))}>❔ {dict.setupHelp}</button>
              <button className="btn btn-sm" type="button" onClick={() => run(async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; })}>🚪 {dict.signOut}</button>
            </div>
          </span>
        </div>
      </div>
    </div>
  </header>;
}

export function HomeMessages({ projects, followUps, supplierGroups, hideInstall, dismissInstall, show }) {
  const { dict, p } = useProcT();
  const due = projects.filter((project) => {
    const last = parseDateInput(project.lastReportSent);
    return project.pmEmail && (!last || daysBetween(todayUTC(), last) >= 7);
  });
  const noManager = projects.filter((project) => !project.pmEmail).length;
  const emailReady = [...supplierGroups.values()].filter((order) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.supplierEmail || '') && !/\.example$/i.test(order.supplierEmail)).length;
  return <>
    {!hideInstall && <div className="inst-cta" id="instCta"><span>📲 {dict.installCta}</span><span className="flex items-center gap-1.5"><button className="btn btn-accent" type="button" onClick={() => show('install')}>{dict.howToInstall}</button><button className="x" type="button" title="Hide" aria-label="Hide install message" onClick={dismissInstall}>✕</button></span></div>}
    <div id="reminders">
      {followUps.length > 0 && <div className="remind fu"><span>⏰ {p(
        <><b>{followUps.length}</b> open POs from <b>{supplierGroups.size}</b> suppliers are due for the 15-day follow-up · <b>{emailReady}</b> can be emailed now{supplierGroups.size !== emailReady && <>, <b>{supplierGroups.size - emailReady}</b> need a real supplier email first</>}.</>,
        <><b>{followUps.length}</b> أمر شراء مفتوح من <b>{supplierGroups.size}</b> مورد مستحق للمتابعة (15 يوم) · <b>{emailReady}</b> جاهز للمراسلة{supplierGroups.size !== emailReady && <>، و<b>{supplierGroups.size - emailReady}</b> يحتاج بريد مورد حقيقي</>}.</>
      )}</span><button className="btn btn-sm btn-accent" type="button" onClick={() => show('follow-ups')}>{dict.reviewAndSend}</button></div>}
      {(due.length > 0 || noManager > 0) && <div className="remind rp"><span>📊 {due.length > 0 && <>{p('Weekly report due for: ', 'التقرير الأسبوعي مستحق لـ: ')}<b>{due.map((project) => project.name).join(', ')}</b>. </>}{noManager > 0 && <span style={{ color: 'var(--ink-2)' }}>{p(`${noManager} project${noManager === 1 ? '' : 's'} without a PM email.`, `${noManager} مشروع بدون بريد مدير المشروع.`)}</span>}</span><button className="btn btn-sm" type="button" onClick={() => show('report')}>{dict.openWeeklyReport}</button></div>}
    </div>
  </>;
}

export function DetailBar({ project, projects, tab, orderCount, overdue, openShipments, go, chooseProject, editProject }) {
  const { dict, p } = useProcT();
  const index = projects.findIndex((item) => item.id === project?.id);
  const localizedTabs = [
    ['overview', `📊 ${dict.tabOverview}`],
    ['orders', `📋 ${dict.tabOrders}`],
    ['payments', `💰 ${dict.tabPayments}`],
    ['shipments', `🚢 ${dict.tabShipments}`],
  ];
  return <div id="detailBar" style={{ '--pc': project ? projectColor(index) : 'var(--ink-2)' }}>
    <div className="db-top">
      <button className="db-back" id="dbBack" type="button" onClick={() => go('home')}>{dict.backAllProjects}</button>
      <div className="brand-logo" style={{ padding: '4px 8px' }}><img src="/brand/procurement-logo.jpg" alt="Washnah · وشنه" style={{ height: 34 }} /></div>
      <div className="db-ico">{project ? projectIcon(index) : '📚'}</div>
      <div><div className="db-title">{project?.name || dict.allProjects}</div><div className="db-code">{project ? project.code : dict.projectsCount(projects.length)}</div></div>
      <select className="db-sw" id="dbSwitch" aria-label="Switch project" title="Switch project" value={project?.id || '__all__'} onChange={(event) => chooseProject(event.target.value, tab)}>
        <option value="__all__">📚 {dict.allProjects}</option>
        {projects.map(({ id, name, code }) => <option key={id} value={id}>{name}{code ? ` (${code})` : ''}</option>)}
      </select>
      {project && editProject && (
        <button className="btn btn-sm" type="button" onClick={editProject} title={p('Edit project name or code', 'تعديل اسم أو كود المشروع')}>
          ✏️ {p('Edit', 'تعديل')}
        </button>
      )}
    </div>
    <nav className="db-tabs" id="dbTabs" aria-label="Project sections">
      {localizedTabs.map(([id, label]) => <button key={id} className={`db-tab${tab === id ? ' on' : ''}`} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
        {label}
        {id === 'orders' && <span className={`n num${overdue ? ' crit' : ''}`}>{orderCount}{overdue ? ` · ⚠${overdue}` : ''}</span>}
        {id === 'shipments' && openShipments > 0 && <span className="n num">{openShipments}</span>}
      </button>)}
    </nav>
  </div>;
}

export function PortalFooter({ count }) {
  const { dict } = useProcT();
  return <footer className="mt-8 flex flex-wrap justify-between gap-2 pb-6 text-[12px]" style={{ color: 'var(--ink-3)' }}>
    <span className="wsh-foot"><ProcurementLogo /><span>{dict.footerText}</span></span>
    <span>{dict.projectsCount(count)}</span>
  </footer>;
}
