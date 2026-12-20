import { Fragment } from 'react';
import { daysBetween, fmtDate, fmtSAR, parseDateInput } from '../model';
import { deliveryRemark, reportStatuses, validReportDate } from '../weeklyReport';

const colors = {
  ink: '#1D2430', secondary: '#57616D', muted: '#8D95A0', accent: '#A8672E',
  line: '#DED7C8', divider: '#F0DFC9', header: '#EFEAE0', good: '#1E8F5F',
  critical: '#C6362B', warning: '#C07C1E', info: '#2E63C6',
};
const mono = 'Consolas, monospace';
const amount = (number) => fmtSAR(number);
const percent = (number) => `${number.toFixed(1)}%`;
const table = { borderCollapse: 'collapse', width: '100%' };
const cell = { padding: '6px 8px', border: `1px solid ${colors.line}`, fontSize: 12.5 };
const header = { ...cell, textAlign: 'left', background: colors.header, fontSize: 12 };
const rightCell = { ...cell, fontFamily: mono, textAlign: 'right', whiteSpace: 'nowrap' };
const nowrap = { whiteSpace: 'nowrap' };
const empty = { fontSize: 13, color: colors.secondary, margin: '1em 0' };
const detailHeadings = [
  '#', 'PO · أمر الشراء', 'Supplier · المورد', 'Item · البند', 'Value · القيمة', 'Paid · المدفوع',
  'Delivery terms · مدة التوريد', 'Expected · التوريد المتوقع', 'Status · الحالة', 'Last follow-up · آخر متابعة', 'Notes · ملاحظات',
];
const statusLineOrder = ['In Progress', 'Overdue', 'Delivered', 'Partial', 'On Hold', 'Cancelled'];

function Heading({ en, ar }) {
  return <h3 style={{ fontSize: 15, margin: '22px 0 8px', color: colors.accent, borderBottom: `2px solid ${colors.divider}`, paddingBottom: 4, fontWeight: 'bold' }}>{en} · <span dir="rtl">{ar}</span></h3>;
}

function SummaryCell({ label, value, detail, tone }) {
  return <div>
    <div style={{ fontSize: 11.5, color: colors.secondary, fontWeight: 600 }}>{label}</div>
    <div className="rp-amount" style={{ color: tone || colors.ink, fontFamily: mono }}>
      <span style={{ fontSize: `min(18px, ${170 / String(value).length}cqi)` }}>{value}</span>
    </div>
    <div style={{ fontSize: 12, color: colors.secondary }}>{detail}</div>
  </div>;
}

function ReportTable({ headers, numeric = [], children }) {
  return <div className="rp-table"><table style={table}><thead><tr>{headers.map((name, index) => <th key={name} scope="col" style={{ ...header, textAlign: numeric.includes(index) ? 'right' : 'left' }}>{name}</th>)}</tr></thead>
    <tbody>{children}</tbody>
  </table></div>;
}

function OrderDetails({ groups, today }) {
  let number = 0;
  if (!groups.length) return <p style={empty}>No POs.</p>;
  return <>
    <div className="rp-table"><table className="rp-orders" style={table}>
      <colgroup>{[3, 9, 11, 11, 11, 6, 9, 8.5, 11, 8.5, 12].map((width, index) => (
        <col key={detailHeadings[index]} style={{ width: `${width}%` }} />
      ))}</colgroup>
      <thead><tr>{detailHeadings.map((name, index) => {
        const [en, ar] = name.split(' · ');
        return <th scope="col" key={name} style={{ padding: 5, border: `1px solid ${colors.line}`, textAlign: [0, 4, 5].includes(index) ? 'right' : 'left' }}>
          {en}{ar && <><br /><bdi>{ar}</bdi></>}
        </th>;
      })}</tr></thead>
      {groups.map(({ name, entries, value }) => {
        const [arabic, foreground, background] = reportStatuses[name];
        const frame = { padding: 5, border: `1px solid ${colors.line}` };
        return <tbody key={name}>
          <tr><th colSpan={detailHeadings.length} scope="rowgroup" style={{ ...frame, textAlign: 'left', background, color: foreground, fontWeight: 'bold', fontSize: 12.5 }}>
            {name} · <bdi>{arabic}</bdi> — {entries.length} PO{entries.length === 1 ? '' : 's'} · {amount(value)} SAR
          </th></tr>
          {entries.map((entry) => {
            const { order, currency, payment, status } = entry;
            const orderDate = parseDateInput(order.poDate), lastFollowUp = parseDateInput(order.lastFollowupDate);
            return <tr key={order.id} style={{ verticalAlign: 'top' }}>
              <td style={{ ...frame, textAlign: 'right', color: colors.muted }}>{++number}</td>
              <td style={frame}><b>{order.poNumber || '—'}</b>{orderDate && <><br /><span style={{ color: colors.muted }}>{fmtDate(orderDate)}</span></>}</td>
              <td style={frame}>{order.supplierName}</td><td style={frame}>{order.description}</td>
              <td style={{ ...frame, textAlign: 'right', fontFamily: mono }}>{amount(order.totalValue)}<br />{currency}</td>
              <td style={{ ...frame, ...nowrap, textAlign: 'right' }}>{percent(payment.paidPct)}</td><td style={frame}>{order.deliveryTerms || '—'}</td>
              <td style={{ ...frame, ...nowrap }}>{validReportDate(status.expected) ? fmtDate(status.expected) : '—'}</td>
              <td style={{ ...frame, color: foreground }}><b>{name}</b><br />{deliveryRemark(entry, today)}</td>
              <td style={frame}>{fmtDate(lastFollowUp) || '—'}{status.followupDue && <> <span style={{ color: colors.warning }}>⏰</span></>}</td>
              <td style={frame}>{String(order.notes || '').slice(0, 160)}</td>
            </tr>;
          })}
        </tbody>;
      })}
    </table></div>
    <p style={{ fontSize: 11.5, color: colors.muted, margin: '6px 0 0' }}>⏰ = supplier follow-up due (no contact for 15+ days) · متابعة المورد مستحقة</p>
  </>;
}

function DeliveryTable({ deliveries, today, overdue }) {
  if (!deliveries.length) return <p style={overdue ? { ...empty, color: colors.good } : empty}>{overdue ? 'No overdue deliveries. ✓' : 'None scheduled.'}</p>;
  const limit = overdue ? 15 : 20;
  const headings = ['PO', 'Supplier', 'Item', 'Expected', ...(overdue ? ['Days late'] : []), 'Value'];
  return <>
    <ReportTable headers={headings} numeric={overdue ? [4, 5] : [4]}>
      {deliveries.slice(0, limit).map(({ order, status, value }) => <tr key={order.id}>
        <td style={cell}><b>{order.poNumber}</b></td><td style={cell}>{order.supplierName}</td><td style={cell}>{order.description}</td>
        <td style={cell}>{fmtDate(status.expected)}</td>
        {overdue && <td style={{ ...rightCell, color: colors.critical }}>{validReportDate(status.expected) ? daysBetween(today, status.expected) : 'check date'}</td>}
        <td style={rightCell}>{amount(value)}</td>
      </tr>)}
    </ReportTable>
    {overdue && deliveries.length > limit && <p style={{ fontSize: 12, color: colors.muted, margin: '1em 0' }}>+{deliveries.length - limit} more in the portal.</p>}
  </>;
}

export function WeeklyReportDocument({ report, documentRef }) {
  const { project, today, stats, groups, counts, overdue, overdueValue, next30, months, payments, notes, followUps, missingEmails } = report;
  return <div ref={documentRef} className="rp-document" dir="ltr" style={{ fontFamily: 'Arial, sans-serif', color: colors.ink, maxWidth: 1100, marginInline: 'auto', background: '#fff' }}>
    <table style={{ width: '100%', marginBottom: 10, borderBottom: `2px solid ${colors.divider}` }} cellPadding={0} cellSpacing={0}>
      <tbody><tr>
        <td style={{ paddingBottom: 10 }}><img src="/brand/procurement-logo.jpg" width={190} style={{ display: 'block', width: 190, height: 'auto', border: 0 }} alt="Washnah · وشنة" /></td>
        <td style={{ textAlign: 'right', paddingBottom: 10, fontSize: 11, letterSpacing: '.14em', color: colors.accent, fontWeight: 'bold' }}>
          PO STATUS REPORT<br /><span dir="rtl" style={{ letterSpacing: 0, fontSize: 12 }}>تقرير حالة أوامر الشراء</span>
        </td>
      </tr></tbody>
    </table>
    <h2 style={{ margin: '4px 0 2px', fontSize: 22, fontWeight: 'bold' }}>{project.name}{' '}{project.code && <span style={{ color: colors.muted, fontSize: 15 }}>({project.code})</span>}</h2>
    <div style={{ fontSize: 13, color: colors.secondary }}>Week ending {fmtDate(today)} · التقرير الأسبوعي لتوريدات المشروع · all values in SAR</div>
    <div className="rp-summary">
      <SummaryCell label="Total supply value · الإجمالي" value={amount(stats.total)} detail={`${stats.count} POs`} />
      <SummaryCell label="Supplied · تم توريده" value={percent(stats.deliveredPct)} detail={`${amount(stats.delivered)} · remaining ${amount(stats.undelivered)}`} tone={colors.good} />
      <SummaryCell label="Paid · المدفوع" value={percent(stats.paidPct)} detail={`${amount(stats.paid)} · unpaid ${amount(stats.unpaid)}`} tone={colors.info} />
      <SummaryCell label="Overdue deliveries · متأخرة" value={overdue.length} detail={amount(overdueValue)} tone={overdue.length > 0 ? colors.critical : colors.ink} />
    </div>
    <div style={{ fontSize: 12.5, color: colors.secondary, marginTop: 8 }}>
      {stats.count === 0 ? 'No POs' : statusLineOrder.filter((name) => counts[name]).map((name, index) => <Fragment key={name}>{index ? ' · ' : ''}{name} <b>{counts[name]}</b></Fragment>)}
      {stats.deferred > 0 && <> · Deferred (credit) payments <b>{amount(stats.deferred)}</b></>}
      {' · Follow-ups due '}<b>{followUps}</b>
      {missingEmails > 0 && <> · <span style={{ color: colors.warning }}>{missingEmails} open POs without a valid supplier email</span></>}
    </div>

    <Heading en="Detailed status of every PO" ar="الحالة التفصيلية لكل أمر شراء" />
    <OrderDetails groups={groups} today={today} />

    <Heading en="Expected deliveries by month" ar="التوريدات المتوقعة شهرياً" />
    {months.length ? <ReportTable headers={['Month · الشهر', 'POs', 'Value (SAR)']} numeric={[1, 2]}>
      {months.map(({ key, en, ar, items, value }) => <tr key={key}><td style={cell}>{en} · {ar}</td>
        <td style={rightCell}>{items.length}</td><td style={rightCell}>{amount(value)}</td></tr>)}
    </ReportTable> : <p style={empty}>No open POs.</p>}

    <Heading en="Due in the next 30 days" ar="توريدات خلال 30 يوماً" />
    <DeliveryTable deliveries={next30} today={today} />

    <Heading en="Overdue deliveries" ar="توريدات متأخرة" />
    <DeliveryTable deliveries={overdue} today={today} overdue />

    <Heading en="Payments overdue or due within 14 days" ar="دفعات مستحقة أو متأخرة" />
    {payments.length ? <ReportTable headers={['PO', 'Supplier', 'Payment', 'Pay Req #', 'Due', 'Amount', 'Status']} numeric={[5]}>
      {payments.slice(0, 20).map(({ order, slot, currency, days }) => (
        <tr key={`${order.id}-${slot.i}`}>
          <td style={cell}><b>{order.poNumber}</b></td><td style={cell}>{order.supplierName}</td>
          <td style={cell}>#{slot.i}{slot.deferred && ` · آجل ${slot.creditDays || ''}d`}</td>
          <td style={cell}>{order[`p${slot.i}Ref`] || '—'}</td><td style={cell}>{fmtDate(slot.due)}</td>
          <td style={rightCell}>{amount(slot.amt)} {currency}</td>
          <td style={{ ...cell, color: days < 0 ? colors.critical : colors.warning }}>{days < 0 ? `${-days}d overdue` : `in ${days}d`}</td>
        </tr>
      ))}
    </ReportTable> : <p style={empty}>None.</p>}

    {notes.length > 0 && <>
      <Heading en="Notes updated this week" ar="ملاحظات هذا الأسبوع" />
      <ReportTable headers={['PO', 'Supplier', 'Note']}>
        {notes.slice(0, 15).map(({ order }) => <tr key={order.id}><td style={cell}><b>{order.poNumber}</b></td><td style={cell}>{order.supplierName}</td><td style={cell}>{String(order.notes).slice(0, 220)}</td></tr>)}
      </ReportTable>
    </>}
    <p style={{ fontSize: 11.5, color: colors.muted, margin: '22px 0 1em' }}>Generated by the Washnah Procurement Tracking Portal on {fmtDate(today)}. Paid figures include only payments marked &quot;Paid&quot; in the portal.</p>
  </div>;
}
