import { daysBetween, deliveryMonths, derivePayments, derivePO, fmtDate, fmtSAR, parseDateInput, poCur, projectStats, todayUTC, toSAR } from './model';
import { validRecipients } from './recipientEmail';

export const reportStatuses = {
  Overdue: ['متأخر', '#C6362B', '#FBE9E7'],
  'In Progress': ['قيد التنفيذ', '#2E63C6', '#EAF0FB'],
  Partial: ['توريد جزئي', '#C07C1E', '#FDF3E2'],
  'On Hold': ['معلّق', '#57616D', '#F1F1EF'],
  Delivered: ['تم التوريد', '#1E8F5F', '#E8F5EE'],
  Cancelled: ['ملغي', '#8D95A0', '#F4F4F4'],
};
const activeStatuses = new Set(['Overdue', 'In Progress', 'Partial']);
export const validReportDate = (date) => Boolean(date && date.getUTCFullYear() > 2000);
const expectedTime = ({ status }) => validReportDate(status.expected) ? status.expected.getTime() : Infinity;
const totalValue = (list) => list.reduce((sum, item) => sum + item.value, 0);

export function daysSinceReport(date, today = todayUTC()) {
  const day = parseDateInput(date);
  return day ? daysBetween(today, day) : null;
}

export function deliveryRemark({ status }, today) {
  if (status.statusCategory === 'Delivered') return 'تم · done';
  if (status.statusCategory === 'Cancelled') return '—';
  if (!validReportDate(status.expected)) return 'no date · بدون تاريخ';
  const days = daysBetween(status.expected, today);
  return days < 0 ? `${-days}d late · متأخر ${-days} يوم` : days === 0 ? 'today · اليوم' : `in ${days}d · بعد ${days} يوم`;
}

export function buildWeeklyReport(project, orders, rates, today = todayUTC()) {
  const projectOrders = orders.filter(({ projectId }) => projectId === project.id);
  const stats = projectStats(projectOrders, rates);
  const rows = projectOrders.map((order) => {
    const currency = poCur(order);
    return { order, currency, status: derivePO(order), payment: derivePayments(order), value: toSAR(order.totalValue, currency, rates) };
  });
  const groups = Object.keys(reportStatuses).map((name) => {
    const entries = rows.filter(({ status }) => status.statusCategory === name).sort((a, b) => expectedTime(a) - expectedTime(b));
    return { name, entries, value: totalValue(entries) };
  }).filter(({ entries }) => entries.length > 0);
  const counts = Object.fromEntries(groups.map(({ name, entries }) => [name, entries.length]));
  const overdue = rows.filter(({ status }) => status.statusCategory === 'Overdue').sort((a, b) => b.value - a.value);
  const next30 = rows.filter(({ status }) => status.active && status.expected && status.expected >= today && daysBetween(status.expected, today) <= 30)
    .sort((a, b) => expectedTime(a) - expectedTime(b));
  const months = deliveryMonths(projectOrders, rates, today).slice(0, 10);
  const payments = rows.flatMap((entry) => entry.payment.slots
    .filter((slot) => slot.amt > 0 && !slot.isPaid && validReportDate(slot.due) && daysBetween(slot.due, today) <= 14)
    .map((slot) => ({ ...entry, slot, days: daysBetween(slot.due, today) })))
    .sort((a, b) => a.days - b.days);
  const notes = rows.filter(({ order }) => {
    const days = daysSinceReport(order.notesDate, today);
    return order.notes && days !== null && days <= 7;
  });
  const followUps = rows.filter(({ status }) => status.followupDue).length;
  const missingEmails = rows.filter(({ status, order }) => status.active && !validRecipients(order.supplierEmail)).length;

  return { project, rows, stats, groups, counts, overdue, overdueValue: totalValue(overdue), next30, months, payments, notes, followUps, missingEmails, today };
}

export function weeklyReportSubject({ project, today }, includeCode = true) {
  return `PO Status Report · تقرير حالة أوامر الشراء — ${project.name}${includeCode && project.code ? ` (${project.code})` : ''} — ${fmtDate(today)}`;
}

export function buildWeeklyEmail(report, rates, portalUrl) {
  const { rows, stats, project, today } = report;
  const delivered = rows.filter(({ status }) => status.statusCategory === 'Delivered');
  const underway = rows.filter(({ status }) => activeStatuses.has(status.statusCategory))
    .sort((a, b) => Number(b.status.statusCategory === 'Overdue') - Number(a.status.statusCategory === 'Overdue') || expectedTime(a) - expectedTime(b))
    .map((entry) => ({ ...entry, paid: toSAR(entry.payment.paid, entry.currency, rates), remainder: toSAR(entry.payment.remaining, entry.currency, rates) }));
  const paid = underway.reduce((sum, row) => sum + row.paid, 0);
  const remainder = underway.reduce((sum, row) => sum + row.remainder, 0);
  const short = (value, limit) => {
    const text = String(value ?? '').replace(/\s+/g, ' ').trim();
    return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
  };
  const summary = [
    'WASHNAH · وشنة',
    `${project.name}${project.code ? ` (${project.code})` : ''} — ${fmtDate(today)}`,
    `Total · الإجمالي: ${fmtSAR(stats.total)} SAR (${stats.count} POs) · Paid · المدفوع: ${stats.paidPct.toFixed(1)}%`,
    `Delivered · تم توريدها: ${delivered.length} POs — ${fmtSAR(totalValue(delivered))} SAR`,
    `Under execution · تحت التنفيذ: ${underway.length} POs — value ${fmtSAR(totalValue(underway))} · paid ${fmtSAR(paid)} · outstanding · المستحقات ${fmtSAR(remainder)} SAR`,
  ];
  const lines = ['', 'PO | Supplier | Item | Value | Paid | Outstanding | Expected | Status'];
  let length = summary.join('\n').length + lines.join('\n').length + portalUrl.length + 140;
  for (const row of underway) {
    const line = [
      row.order.poNumber || '—', short(row.order.supplierName, 26), short(row.order.description, 22), fmtSAR(row.value),
      fmtSAR(row.paid), fmtSAR(row.remainder), validReportDate(row.status.expected) ? fmtDate(row.status.expected) : '—',
      reportStatuses[row.status.statusCategory][0],
    ].join(' | ');
    if (length + line.length > 4800) break;
    lines.push(line);
    length += line.length + 1;
  }
  const omitted = underway.length - (lines.length - 2);
  return {
    subject: weeklyReportSubject(report, false),
    body: [...summary, ...(underway.length ? lines : []), ...(omitted ? [`+${omitted} more POs in the portal · أوامر أخرى في البوابة`] : []), '', `Full report · التقرير الكامل: ${portalUrl}`].join('\n'),
  };
}
