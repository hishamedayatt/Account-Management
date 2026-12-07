import { Fragment, useEffect, useState } from 'react';
import { downloadCsv, downloadFile, makeCsv } from '@/lib/download';
import { addDays, daysBetween, derivePayments, fmtDate, fmtSAR, num, parseDateInput, poCur, todayUTC, toSAR } from '../model';
import { Dialog } from './Controls';
import { percent, projectColor } from './ProjectOverview';
import { PaymentSchedule, PaymentTile } from './PaymentSchedule';
import { useProcT } from '../i18n';

const presets = [['overdue', 'Overdue only · المتأخرة فقط'], ['0', 'Due up to today · المستحقة حتى اليوم'], ['7', 'Due within 7 days · خلال 7 أيام'], ['30', 'Due within 30 days · خلال 30 يوم'], ['all', 'All unpaid · كل غير المسددة'], ['date', 'Up to a date… · حتى تاريخ…']];
const views = [['summary', 'Σ Total · إجمالي'], ['project', 'Detail · تفصيلي'], ['supplier', 'By supplier · حسب المورد'], ['due', 'By due date · حسب الاستحقاق']];
const headers = ['Project', 'PO', 'Supplier', 'Item', 'Payment', 'Due date', 'Request no.', 'Currency', 'Amount', 'SAR equivalent'];
const ages = [
  ['Overdue > 60 days', 'متأخرة أكثر من 60 يوم', 'critical'],
  ['Overdue 31–60 days', 'متأخرة 31–60 يوم', 'critical'],
  ['Overdue 1–30 days', 'متأخرة 1–30 يوم', 'critical'],
  ['Due now', 'مستحقة الآن', 'amber'],
  ['Due in 1–7 days', 'مستحقة خلال 7 أيام', 'amber'],
  ['Due in 8–30 days', 'مستحقة خلال 8–30 يوم', 'info'],
  ['Due after 30 days', 'مستحقة بعد 30 يوم', 'ink-2'],
  ['No due date', 'بدون تاريخ استحقاق', 'ink-3'],
];
const money = (value) => `${fmtSAR(value)} SAR`;
const sum = (items) => items.reduce((total, { sar }) => total + sar, 0);

function ageOf(due, advance) {
  if (!due) return advance ? 3 : 7;
  const days = daysBetween(due, todayUTC());
  const cutoffs = [-61, -31, -1, 0, 7, 30, Infinity];
  return cutoffs.findIndex((end) => days <= end);
}

function unpaidItems(orders, rates) {
  return orders.filter((order) => order.manualStatus !== 'Cancelled').flatMap((order) => {
    const { slots } = derivePayments(order);
    const currency = poCur(order);
    const items = slots.filter((slot) => slot.amt > 0 && !slot.isPaid).map(({ i, amt, due, deferred }) => ({
      field: `p${i}Claim`, label: `Payment #${i} · الدفعة ${i}${deferred ? ' (آجل)' : ''}`, amt, due, ref: order[`p${i}Ref`],
    }));
    if (num(order.advance) > 0 && order.advancePaid !== 'Paid') items.unshift({
      field: 'advClaim', label: 'Advance · المقدمة', amt: num(order.advance), due: parseDateInput(order.advancePaymentDate), ref: order.downPaymentRef,
    });
    return items.map((item) => ({
      ...item, order, currency, age: ageOf(item.due, item.field === 'advClaim'), selected: Boolean(order[item.field]), sar: toSAR(item.amt, currency, rates),
    }));
  });
}

function groupsFor(items, projects, mode) {
  const groups = new Map();
  for (const item of items) {
    const key = mode === 'due' ? item.age : mode === 'supplier' ? item.order.supplierName?.trim() || '—' : item.order.projectId;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups].map(([key, list]) => {
    const index = projects.findIndex(({ id }) => id === key);
    const project = projects[index];
    const age = ages[key];
    const title = mode === 'supplier' ? key : mode === 'due' ? `${age[0]} · ${age[1]}` : project ? `${project.name}${project.code ? ` (${project.code})` : ''}` : '—';
    const color = mode === 'supplier' ? 'var(--ink)' : mode === 'due' ? `var(--${age[2]})` : projectColor(index);
    list.sort((a, b) => (mode === 'project' ? 0 : (a.due?.getTime() ?? Infinity) - (b.due?.getTime() ?? Infinity)) || (a.order.poNumber || '').localeCompare(b.order.poNumber || ''));
    return { key, list, index, title, color, amount: sum(list) };
  }).sort((a, b) => mode === 'supplier' ? b.amount - a.amount : mode === 'due' ? a.key - b.key : a.index - b.index);
}

function currencySummary(list) {
  const totals = new Map();
  list.forEach(({ amt, currency }) => totals.set(currency, (totals.get(currency) || 0) + amt));
  return totals.size === 1 && totals.has('SAR') ? '' : [...totals].map(([cur, value]) => `${fmtSAR(value)} ${cur}`).join(' + ');
}

function ClaimSummary({ items, projects, drill }) {
  const total = sum(items);
  const suppliers = groupsFor(items, projects, 'supplier');
  const due = groupsFor(items, projects, 'due');
  const byProject = groupsFor(items, projects, 'project');
  const share = (value) => total ? value / total * 100 : 0;
  const overdue = sum(items.filter(({ age }) => age <= 2));
  const soon = sum(items.filter(({ age }) => age === 3 || age === 4));
  function overview(title, column, groups, mode) {
    return <div className="cs-card"><h4>{title}</h4><table><thead><tr><th>{column}</th><th className="r">Items · بنود</th><th className="r">SAR · ريال</th><th className="r">%</th></tr></thead><tbody>
      {groups.map(({ key, title: groupTitle, color, list, amount }) => <tr key={key} className="go" onClick={() => drill(mode, key)}><td style={{ color }}><button className="text-left font-semibold" title="Show detail · عرض التفاصيل" type="button" onClick={(event) => { event.stopPropagation(); drill(mode, key); }}>{groupTitle}</button>{currencySummary(list) && <div className="text-[11px]" style={{ color: 'var(--ink-3)' }}>{currencySummary(list)}</div>}<div className="cs-bar" style={{ width: `${share(amount).toFixed(1)}%` }} /></td><td className="r">{list.length}</td><td className="r">{fmtSAR(amount)}</td><td className="r">{percent(share(amount))}</td></tr>)}
      <tr className="font-bold"><td>Total · الإجمالي</td><td className="r">{items.length}</td><td className="r">{fmtSAR(total)}</td><td className="r">100%</td></tr>
    </tbody></table></div>;
  }
  return <div className="cs-wrap">
    <div className="pm-tiles" style={{ margin: 0 }}>
      <PaymentTile label="Total due · إجمالي المستحق" value={money(total)} context={`${items.length} payments · دفعة`} />
      <PaymentTile label="Overdue · متأخرة" value={money(overdue)} context={`${percent(share(overdue))} of total`} tone={overdue ? 'critical' : 'ink'} />
      <PaymentTile label="Due now – 7 days · خلال أسبوع" value={money(soon)} context={`${percent(share(soon))} of total`} tone={soon ? 'amber' : 'ink'} />
      <PaymentTile label="Suppliers · الموردين" value={suppliers.length} context={`${new Set(items.map(({ order }) => order.id)).size} POs · أمر شراء`} />
    </div>
    <div className="cs-grid">{overview('By supplier · حسب المورد', 'Supplier · المورد', suppliers, 'supplier')}{overview('By due date (aging) · حسب الاستحقاق', 'Due · الاستحقاق', due, 'due')}</div>
    {byProject.length > 1 && overview('By project · حسب المشروع', 'Project · المشروع', byProject, 'project')}
  </div>;
}

function ClaimTable({ groups, projects, project, view, remove }) {
  const showProject = !project && view !== 'project', showSupplier = view !== 'supplier';
  const width = 8 + Number(showProject) + Number(showSupplier);
  return <table className="claims-tbl"><thead><tr>
    <th>PO # · أمر الشراء</th>{showProject && <th>Project · المشروع</th>}{showSupplier && <th>Supplier · المورد</th>}<th>Item · البند</th><th>Payment · الدفعة</th><th>Due · الاستحقاق</th><th>Pay Req # · طلب السداد</th><th className="r">Amount · المبلغ</th><th className="r">SAR equiv. · بالريال</th><th />
  </tr></thead><tbody>{groups.map(({ key, title, color, list, amount }) => <Fragment key={key}>
    <tr className="claims-proj"><td colSpan={width} style={{ color }}>{title} · <span className="font-medium" style={{ color: 'var(--ink-3)' }}>{list.length} items · {money(amount)}</span></td></tr>
    {list.map((item) => {
      const { order, field, age, due, ref, amt, currency, sar, label } = item;
      const [,, tone] = ages[age];
      return <tr key={`${order.id}-${field}`}>
        <td className="font-semibold">{order.poNumber}</td>
        {showProject && <td style={{ color: projectColor(projects.findIndex(({ id }) => id === order.projectId)) }}>{projects.find(({ id }) => id === order.projectId)?.name}</td>}
        {showSupplier && <td>{order.supplierName}</td>}
        <td className="italic" style={{ color: 'var(--ink-2)' }}>{order.description}</td><td>{label}</td>
        <td className={age <= 2 ? 'font-semibold' : undefined} style={{ color: `var(--${tone})` }}>{fmtDate(due) || '—'}<div className="text-[11px]">{ages[age][1]}</div></td>
        <td className="num">{ref}</td><td className="r">{fmtSAR(amt)} {currency}</td><td className="r">{fmtSAR(sar)}</td>
        <td><button className="claims-x" type="button" aria-label={`Remove ${order.poNumber} ${label} from claims`} title="Remove · إزالة" onClick={() => remove(item)}>✕</button></td>
      </tr>;
    })}
    <tr className="claims-sub"><td colSpan={width - 3}>Subtotal · إجمالي {title} {currencySummary(list)}</td><td /><td className="r">{money(amount)}</td><td /></tr>
  </Fragment>)}</tbody></table>;
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

export function Payments({ orders, projects, project, supplierFilter, rates, updateOrders }) {
  const [preset, setPreset] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [supplier, setSupplier] = useState('');
  const [view, setView] = useState('project');
  const [focusGroup, setFocusGroup] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem('claimsView');
      if (views.some(([id]) => id === saved)) setView(saved);
    } catch {}
  }, []);
  const unpaid = unpaidItems(orders, rates);
  const eligible = unpaid.filter(({ field, order }) => field !== 'advClaim' || order.advancePaid === 'Not Paid');
  const { p } = useProcT();
  const suppliers = [...new Set(eligible.map(({ order }) => order.supplierName?.trim()).filter(Boolean))].sort();
  const selected = unpaid.filter((item) => item.selected);
  const total = sum(selected);
  const groups = groupsFor(selected, projects, view).filter(({ key }) => focusGroup === null || focusGroup === key);
  const claimRows = selected.map(({ order, label, due, ref, currency, amt, sar }) => [
    projects.find(({ id }) => id === order.projectId)?.name, order.poNumber, order.supplierName, order.description, label,
    fmtDate(due) || '—', ref || '—', currency, amt, Number(sar.toFixed(2)),
  ]);
  function changeFlags(items, value) {
    const patches = new Map();
    for (const { order, field } of items) patches.set(order.id, { ...patches.get(order.id), [field]: value });
    if (patches.size) updateOrders((all) => all.map((order) => patches.has(order.id) ? { ...order, ...patches.get(order.id) } : order));
  }
  function selectDue() {
    const today = todayUTC();
    const end = preset === 'date' ? parseDateInput(targetDate) : addDays(today, preset === 'overdue' ? -1 : Number(preset));
    changeFlags(eligible.filter(({ due, order, field }) => (!supplier || supplier === order.supplierName?.trim()) &&
      (preset === 'all' || (end && (due ? due <= end : field === 'advClaim')))), true);
  }
  function changeView(mode, group = null) {
    setView(mode);
    setFocusGroup(group);
    try { localStorage.setItem('claimsView', mode); } catch {}
  }
  function saveClaim() {
    const row = (tag, values) => `<tr>${values.map((value) => `<${tag}>${escapeHtml(value)}</${tag}>`).join('')}</tr>`;
    const summary = groupsFor(selected, projects, 'project').map(({ title, amount, list }) => row('td', [title, list.length, money(amount)])).join('');
    const detail = `<table><thead>${row('th', headers)}</thead><tbody>${claimRows.map((values) => row('td', values)).join('')}</tbody></table>`;
    downloadFile('payment-claims.html', `<!doctype html><html lang="en"><meta charset="utf-8"><title>Payment Claims Due</title><style>body{font:15px system-ui;padding:2rem;color:#1d2430}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ded7c8;padding:.5rem;text-align:start}thead{background:#f6f3ec}@media print{button{display:none}}</style><h1>Payment Claims Due · المطالبات المستحقة للدفع</h1><p>Total: ${money(total)}</p><button onclick="window.print()">Print · طباعة</button><h2>1. Summary · الملخص الإجمالي</h2><table>${row('th', ['Project', 'Claims', 'Amount'])}${summary}</table><h2>2. Detail · التفاصيل</h2>${detail}</html>`, 'text/html;charset=utf-8');
  }

  return <>
    <PaymentSchedule orders={orders} projects={projects} project={project} supplierFilter={supplierFilter} rates={rates} />
    <section id="claimsSection" className="card mt-6 overflow-hidden">
      <div className="claims-head">
        <div><div className="text-[16px] font-semibold">{p('Payment Claims Summary', 'ملخص المطالبات المستحقة للدفع')}</div>
          <div className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-3)' }}>{selected.length ? p(
            <>{project?.name || 'All projects'} · <b>{selected.length}</b> ticked payment{selected.length === 1 ? '' : 's'}</>,
            <>{project?.name || 'كل المشاريع'} · <b>{selected.length}</b> دفعة محددة</>
          ) : p(
            `Use “Select due payments” below, or tick “Claim” under any unpaid advance or payment · ${project?.name || 'All projects'}`,
            `استخدم “تحديد الدفعات المستحقة” أدناه أو فعّل “مطالبة” تحت أي دفعة غير مدفوعة · ${project?.name || 'كل المشاريع'}`
          )}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm" disabled={!selected.length} aria-label="Export payment claims CSV" onClick={() => downloadCsv('payment-claims.csv', makeCsv([headers, ...claimRows]))}>CSV</button>
          <button type="button" className="btn btn-sm btn-accent" disabled={!selected.length} onClick={saveClaim}>⬇ {p('Download claim', 'تحميل المطالبة')}</button>
          <button type="button" className="btn btn-sm btn-ghost" disabled={!selected.length} style={{ color: 'var(--critical)' }} onClick={() => setConfirmClear(true)}>✕ {p('Clear all', 'إلغاء التحديد')}</button>
        </div>
      </div>
      <div className="claims-bar">
        <span className="lbl">{p('Select due', 'تحديد المستحق')}</span>
        <select aria-label={p('Select due', 'تحديد المستحق')} value={preset} onChange={(event) => setPreset(event.target.value)}>{presets.map(([id, label]) => {
          const [enPart, arPart] = label.split(' · ');
          return <option key={id} value={id}>{arPart ? p(enPart, arPart) : label}</option>;
        })}</select>
        {preset === 'date' && <input type="date" className="btn btn-sm" style={{ padding: '2px 6px' }} aria-label={p('Due by', 'مستحق حتى تاريخ')} value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />}
        <select aria-label={p('Limit to one supplier', 'تصفية حسب المورد')} value={supplier} onChange={(event) => setSupplier(event.target.value)}><option value="">{p('All suppliers', 'كل الموردين')}</option>{suppliers.map((name) => <option key={name}>{name}</option>)}</select>
        <button type="button" className="btn btn-sm btn-accent" disabled={preset === 'date' && !targetDate} onClick={selectDue}>✓ {p('Select due payments', 'تحديد الدفعات المستحقة')}</button>
        <span className="flex-1" /><span className="lbl">{p('Group', 'التجميع')}</span>
        <div className="cv-seg">{views.map(([id, name]) => {
          const [enPart, arPart] = name.split(' · ');
          return <button key={id} className={view === id ? 'on' : undefined} type="button" aria-pressed={view === id} onClick={() => changeView(id)}>{arPart ? p(enPart, arPart) : name}</button>;
        })}</div>
      </div>
      <div className="scrollbar-thin overflow-x-auto">
        {focusGroup !== null && <button className="btn btn-sm m-3" type="button" onClick={() => changeView(view)}>{p('Show all groups', 'عرض الكل')}</button>}
        {!selected.length ? <div className="text-center text-[13px]" style={{ color: 'var(--ink-3)' }}>{p('No payments selected yet — pick a range and press “Select due payments”', 'لم يتم تحديد أي دفعة بعد — اختر نطاقاً ثم اضغط “تحديد الدفعات المستحقة”')}</div>
          : view === 'summary' ? <ClaimSummary items={selected} projects={projects} drill={changeView} />
            : <ClaimTable groups={groups} projects={projects} project={project} view={view} remove={(item) => changeFlags([item], false)} />}
      </div>
      <div className="claims-grand"><span>{p('Total claims due', 'إجمالي المطالبات المستحقة')}</span><span className="amt">{money(total)}</span></div>
    </section>
    {confirmClear && <Dialog title="Clear selected payments · إلغاء التحديد" close={() => setConfirmClear(false)}>
      <p className="mb-4">Clear all {selected.length} selected payments in this view?</p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn" onClick={() => setConfirmClear(false)}>Cancel · إلغاء</button>
        <button type="button" className="btn btn-accent" onClick={() => { changeFlags(selected, false); setConfirmClear(false); }}>Clear · إلغاء التحديد</button>
      </div>
    </Dialog>}
  </>;
}
