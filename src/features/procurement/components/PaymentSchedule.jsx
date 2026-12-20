import { Fragment, useState } from 'react';
import { downloadCsv, makeCsv } from '@/lib/download';
import { formatMonthName } from '@/lib/formatters';
import { daysBetween, derivePO, fmtDate, fmtSAR, paymentBuckets, todayUTC, toISODate } from '../model';
import { DeliveryStatus, percent, projectColor } from './ProjectOverview';

const count = (buckets) => buckets.reduce((sum, bucket) => sum + bucket.count, 0);
const sum = (buckets) => buckets.reduce((total, bucket) => total + bucket.value, 0);
const datedBucket = ({ kind }) => kind === 'month' || kind === 'overdue';
const color = { overdue: 'critical', month: 'info', nodate: 'ink-3', bad: 'amber', unsched: 'ink-3' };
const notes = {
  unsched: 'split into installments in the table',
  bad: 'fix the year in the payment columns',
  nodate: 'enter due dates in the payment columns',
};

export function PaymentTile({ label, value, context, tone = 'ink' }) {
  return <div className="pm-tile"><div className="t">{label}</div><div className="v num" style={{ color: `var(--${tone})`, '--chars': value.length }}>{value}</div><div className="c">{context}</div></div>;
}

function PaymentRows({ bucket, findProject, today }) {
  const showProject = Boolean(findProject);
  return <div className="mdetail"><div className="pdetail-scroll"><table><thead><tr>
    <th>PO</th><th>Supplier</th><th>Item</th>{showProject && <th>Project</th>}<th>Payment</th><th>Due date</th><th className="text-right">Amount</th><th className="text-right">SAR equiv.</th><th>PO status</th>
  </tr></thead><tbody>{[...bucket.items].sort((a, b) => (a.due || 0) - (b.due || 0) || b.sar - a.sar).map(({ po, label, cur, amt, sar, due, deferred }) => {
    const late = due && due.getUTCFullYear() >= 2000 && due < today;
    return <tr key={`${po.id}-${label}`}><td className="num font-semibold">{po.poNumber}</td><td>{po.supplierName}</td><td>{po.description}</td>{showProject && <td>{findProject(po.projectId)?.name}</td>}
      <td>{label}{deferred && <> <span className="pill info text-[11px]">⏳ آجل</span></>}</td>
      <td className="num" style={late ? { color: 'var(--critical)', fontWeight: 600 } : undefined}>{fmtDate(due) || '—'}{late && ` · ${daysBetween(today, due)}d late`}</td>
      <td className="num text-right">{fmtSAR(amt)} {cur}</td><td className="num text-right font-semibold">{fmtSAR(sar)}</td><td><DeliveryStatus status={derivePO(po).statusCategory} /></td></tr>;
  })}
    <tr><td colSpan={showProject ? 7 : 6} className="font-semibold">Total · الإجمالي</td><td className="num text-right font-semibold">{fmtSAR(bucket.value)}</td><td /></tr>
  </tbody></table></div>{notes[bucket.kind] && <p className="mt-2 text-[12px]" style={{ color: 'var(--ink-3)' }}>{notes[bucket.kind]}.</p>}</div>;
}

function PaymentTotal({ label, ar, buckets, share }) {
  return <div className="prow ptotal"><div className="mlabel"><b>{label}</b><span>{ar}</span></div>
    <div className="num text-right">{count(buckets)}</div><div className="num text-right">{fmtSAR(sum(buckets))}</div>
    <div className="pc-cum" /><div className="pc-bar" /><div className="num pc-pct text-right">{percent(share)}</div><div />
  </div>;
}

export function PaymentSchedule({ orders, projects, project, supplierFilter, rates }) {
  const [expanded, setExpanded] = useState(null);
  const rows = orders.filter((order) => !supplierFilter || order.supplierName?.trim() === supplierFilter);
  const buckets = paymentBuckets(rows, rates);
  const today = todayUTC();
  const current = toISODate(today).slice(0, 7);
  const thisMonth = buckets.find(({ key }) => key === current);
  const past = buckets.find(({ kind }) => kind === 'overdue');
  const dated = buckets.filter(datedBucket);
  const undated = buckets.filter((bucket) => !datedBucket(bucket));
  const next = dated.filter(({ kind }) => kind === 'month').slice(0, 3);
  const allValue = sum(buckets), datedValue = sum(dated), undatedValue = sum(undated);
  const max = Math.max(1, ...dated.map(({ value }) => value));
  const share = (amount) => allValue ? amount / allValue * 100 : 0;
  const ids = [...new Set(rows.map(({ projectId }) => projectId))];
  const multi = !project && ids.length > 1;
  const lookup = (id) => projects.find((item) => item.id === id);
  const colorOf = (id) => projectColor(projects.findIndex((item) => item.id === id));
  const monthArabic = formatMonthName(today, 'ar', 'UTC');

  function renderBucket(bucket, cumulative) {
    const open = expanded === bucket.key;
    const hasDate = datedBucket(bucket);
    return <Fragment key={bucket.key}>
      <button className={`prow w-full text-left${open ? ' open' : ''}`} type="button" aria-expanded={open} onClick={() => setExpanded(open ? null : bucket.key)}>
        <span className="mlabel"><b style={{ color: `var(--${bucket.kind === 'month' ? 'ink' : color[bucket.kind]})` }}>{bucket.en}{bucket.key === current && <> <span className="pill info" style={{ fontSize: 11, padding: '1px 7px' }}>this month</span></>}</b><span>{bucket.ar}</span></span>
        <span className="num text-right">{bucket.count}</span><span className="num text-right font-semibold" style={{ color: bucket.kind === 'overdue' ? 'var(--critical)' : 'var(--ink)' }}>{fmtSAR(bucket.value)}</span>
        <span className="num pc-cum text-right" style={{ color: 'var(--ink-2)' }}>{hasDate ? fmtSAR(cumulative) : '—'}</span>
        <span className="pc-bar">{hasDate ? <span className="mbar">{multi ? Object.entries(bucket.byProj).map(([id, amount]) => <i key={id} style={{ width: `${amount / max * 100}%`, background: colorOf(id) }} />) : <i style={{ width: `${bucket.value / max * 100}%`, background: `var(--${color[bucket.kind]})` }} />}</span> : <span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>{notes[bucket.kind]}</span>}</span>
        <span className="num pc-pct text-right" style={{ color: 'var(--ink-2)' }}>{percent(share(bucket.value))}</span><span style={{ color: 'var(--ink-3)' }}>{bucket.count ? open ? '▾' : '▸' : ''}</span>
      </button>
      {open && bucket.count > 0 && <PaymentRows bucket={bucket} findProject={project ? undefined : lookup} today={today} />}
    </Fragment>;
  }
  function exportSchedule() {
    downloadCsv('payment-schedule.csv', makeCsv([
      ['Due month', 'شهر الاستحقاق', 'Project', 'PO Number', 'Supplier', 'Item', 'Payment', 'Due date', 'Amount', 'Currency', 'SAR equivalent', 'PO status'],
      ...buckets.flatMap(({ en, ar, items }) => items.map(({ po, label, due, amt, cur, sar, deferred }) => [
        en, ar, lookup(po.projectId)?.name, po.poNumber, po.supplierName, po.description, label + (deferred ? ' (Deferred)' : ''), toISODate(due), amt, cur, Number(sar.toFixed(2)), derivePO(po).statusCategory,
      ])),
    ]));
  }
  return <section className="mb-6" id="payMonthlySection">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-[18px] font-semibold">Remaining Payments by Due Month · الدفعات المتبقية حسب شهر الاستحقاق</h2>
      <div className="flex flex-wrap items-center gap-2"><span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>{project?.name || 'All projects'}{supplierFilter && ` · ${supplierFilter}`} · remaining <b className="num">{fmtSAR(allValue)}</b> SAR · {Math.round(share(datedValue))}% has a due date · excl. cancelled</span>
        <button type="button" className="btn btn-sm btn-ghost" aria-label="Export payment schedule CSV" onClick={exportSchedule}>⬇ CSV</button></div>
    </div>
    <div className="pm-tiles">
      <PaymentTile label="Overdue · متأخرة" value={`${fmtSAR(past?.value ?? 0)} SAR`} context={`${past?.count || 0} payments from earlier months`} tone={past?.value ? 'critical' : 'ink'} />
      <PaymentTile label="This month · هذا الشهر" value={`${fmtSAR(thisMonth?.value ?? 0)} SAR`} context={`${thisMonth?.count || 0} payments due in ${monthArabic}`} tone="info" />
      <PaymentTile label="Next 3 months · الأشهر الثلاثة" value={`${fmtSAR(sum(next))} SAR`} context={`${count(next)} payments incl. this month`} />
      <PaymentTile label="Dated total · إجمالي المجدول" value={`${fmtSAR(datedValue)} SAR`} context={`${count(dated)} payments with a due date`} />
      <PaymentTile label="No due date · بدون تاريخ" value={`${fmtSAR(undatedValue)} SAR`} context={`${count(undated)} amounts to schedule`} tone={undatedValue ? 'amber' : 'ink'} />
    </div>
    <div className="card overflow-hidden" id="payMonthlyBody">
      {multi && <div className="mlegend border-b px-4 py-2.5" style={{ borderColor: 'var(--line)' }}>{ids.map((id) => <span key={id}><i style={{ background: colorOf(id) }} />{lookup(id)?.name || id}</span>)}</div>}
      <div className="phead"><span>Due month · شهر الاستحقاق</span><span className="text-right">Pmts</span><span className="text-right">Due (SAR) · المستحق</span><span className="pc-cum text-right">Cumulative · تراكمي</span><span className="pc-bar">Share · النسبة</span><span className="pc-pct text-right">%</span><span /></div>
      {dated.map((bucket, index) => renderBucket(bucket, sum(dated.slice(0, index + 1))))}
      <PaymentTotal label="Total with due date" ar="إجمالي المستحق المجدول" buckets={dated} share={share(datedValue)} />
      {undated.length > 0 && <><div className="psep">Needs a due date · تحتاج إلى تاريخ استحقاق</div>{undated.map((bucket) => renderBucket(bucket))}</>}
      <PaymentTotal label="Total remaining" ar="إجمالي المتبقي" buckets={buckets} share={100} />
    </div>
  </section>;
}
