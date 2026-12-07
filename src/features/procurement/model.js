function parseLeadTimeDays(text) {
  if (!text) return null;
  const t = String(text).toLowerCase();
  if (/immed|ongoing/.test(t)) return 0;
  const re = /(\d+(?:\.\d+)?)\s*(?:-|to)?\s*(\d+(?:\.\d+)?)?\s*(day|days|week|weeks|month|months)/g;
  const unitDays = { day: 1, days: 1, week: 7, weeks: 7, month: 30, months: 30 };
  let m,
    vals = [];
  while ((m = re.exec(t))) {
    const lo = parseFloat(m[1]);
    const hi = m[2] ? parseFloat(m[2]) : lo;
    vals.push(((lo + hi) / 2) * unitDays[m[3]]);
  }
  if (!vals.length) return null;
  return Math.round(Math.max(...vals));
}

function toDateOnly(y, mo, d) {
  return new Date(Date.UTC(y, mo, d));
}

export function addDays(date, days) {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function parseDateInput(v) {
  if (!v) return null;
  // "YYYY-MM-DD" from <input type=date>
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return toDateOnly(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
}

export function fmtDate(d) {
  if (!d) return '';
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][
    d.getUTCMonth()
  ];
  return `${dd}-${mo}-${d.getUTCFullYear()}`;
}

export function toISODate(d) {
  if (!d) return '';
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

export function todayUTC() {
  const n = new Date();
  return toDateOnly(n.getFullYear(), n.getMonth(), n.getDate());
}

export function daysBetween(a, b) {
  return Math.round((a.getTime() - b.getTime()) / 86400000);
}

var __dpCache = new WeakMap();

export function derivePO(po) {
  const k =
    todayUTC().getTime() +
    '|' +
    po.deliveryTerms +
    '|' +
    po.advancePaymentDate +
    '|' +
    po.estimatedDeliveryDate +
    '|' +
    po.manualStatus +
    '|' +
    po.lastFollowupDate;
  const c = __dpCache.get(po);
  if (c && c.k === k) return c.v;
  const v = derivePORaw(po);
  __dpCache.set(po, { k, v });
  return v;
}

function derivePORaw(po) {
  const leadDays = parseLeadTimeDays(po.deliveryTerms);
  const refDate = parseDateInput(po.advancePaymentDate);
  let autoExpected = null;
  if (refDate && leadDays != null) autoExpected = addDays(refDate, leadDays);
  // A manually-entered Estimated Delivery Date always wins over the auto-calculated one.
  const manualExpected = parseDateInput(po.estimatedDeliveryDate);
  const expected = manualExpected || autoExpected;
  const isManualExpected = !!manualExpected;

  const today = todayUTC();
  let statusCategory;
  if (po.manualStatus === 'Delivered' || po.manualStatus === 'Cancelled') {
    statusCategory = po.manualStatus;
  } else if (po.manualStatus === 'On Hold') {
    statusCategory = 'On Hold';
  } else if (expected && expected.getTime() < today.getTime()) {
    statusCategory = 'Overdue';
  } else if (po.manualStatus === 'Partial') {
    statusCategory = 'Partial';
  } else {
    statusCategory = 'In Progress';
  }

  const active = !['Delivered', 'Cancelled'].includes(statusCategory);
  let refForFollowup = parseDateInput(po.lastFollowupDate) || refDate;
  let daysSinceContact = refForFollowup ? daysBetween(today, refForFollowup) : null;
  const followupDue = active && (daysSinceContact === null || daysSinceContact >= 15);

  return {
    leadDays,
    expected,
    autoExpected,
    isManualExpected,
    statusCategory,
    active,
    daysSinceContact,
    followupDue,
  };
}

export const PAY_SLOTS = [1, 2, 3, 4, 5, 6];

export const CSV_CORE_SLOTS = [1, 2, 3, 4];

export const CSV_EXTRA_SLOTS = [5, 6];

export function num(v) {
  const n = Number(v);
  return isFinite(n) ? n : 0;
}

function hasVal(v) {
  return v !== null && v !== undefined && v !== '' && isFinite(Number(v));
}

export function priceSavings(po) {
  if (!hasVal(po.targetPrice) || !hasVal(po.achievedPrice)) return null;
  const t = Number(po.targetPrice),
    a = Number(po.achievedPrice),
    sv = t - a;
  return { amt: sv, pct: t ? (sv / t) * 100 : null };
}

export const CURRENCIES = {
  SAR: { en: 'Saudi Riyal', ar: 'ريال سعودي' },
  USD: { en: 'US Dollar', ar: 'دولار أمريكي' },
  EUR: { en: 'Euro', ar: 'يورو' },
  AED: { en: 'UAE Dirham', ar: 'درهم إماراتي' },
};

export const DEFAULT_FX = { SAR: 1, USD: 3.75, EUR: 4.35, AED: 1.0211 };

export function poCur(po) {
  return CURRENCIES[po && po.currency] ? po.currency : 'SAR';
}

export function toSAR(amount, cur, rates = DEFAULT_FX) {
  const r = Number(rates[cur]);
  return num(amount) * (isFinite(r) && r > 0 ? r : 1);
}

export function derivePayments(po) {
  const total = num(po.totalValue);
  const adv = num(po.advance);
  let paid = po.advancePaid === 'Paid' ? adv : 0;
  let scheduled = adv;
  let overdueCount = 0,
    overdueAmount = 0,
    unpaidDue = 0,
    deferredAmount = 0,
    deferredCount = 0;
  const today = todayUTC();
  const slots = PAY_SLOTS.map((i) => {
    const amt = num(po[`p${i}Amount`]);
    const due = parseDateInput(po[`p${i}Date`]);
    const isPaid = po[`p${i}Paid`] === 'Paid';
    const deferred = po[`p${i}Paid`] === 'Deferred';
    const creditDays = po[`p${i}CreditDays`];
    if (deferred && amt > 0) {
      deferredAmount += amt;
      deferredCount++;
    }
    scheduled += amt;
    if (isPaid) paid += amt;
    const overdue = !isPaid && amt > 0 && due && due.getTime() < today.getTime();
    if (overdue) {
      overdueCount++;
      overdueAmount += amt;
    }
    if (!isPaid && amt > 0) unpaidDue += amt;
    return { i, amt, due, isPaid, overdue, deferred, creditDays };
  });
  const advOverdue = po.advancePaid === 'Not Paid' && adv > 0;
  const remaining = total - paid;
  const unscheduled = total - scheduled;
  const paidPct = total ? (paid / total) * 100 : 0;
  return {
    total,
    paid,
    remaining,
    scheduled,
    unscheduled,
    paidPct,
    slots,
    overdueCount,
    overdueAmount,
    unpaidDue,
    advOverdue,
    deferredAmount,
    deferredCount,
  };
}

export function fmtSAR(n) {
  if (n === null || n === undefined || n === '' || isNaN(n)) return '—';
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function projectStats(list, rates = DEFAULT_FX) {
  const s = {
    count: 0,
    total: 0,
    delivered: 0,
    deliveredCount: 0,
    paid: 0,
    advance: 0,
    advUnset: 0,
    deferred: 0,
  };
  list.forEach((po) => {
    const d = derivePO(po);
    if (d.statusCategory === 'Cancelled') return;
    const cur = poCur(po);
    const tv = toSAR(po.totalValue, cur, rates);
    s.count++;
    s.total += tv;
    if (d.statusCategory === 'Delivered') {
      s.delivered += tv;
      s.deliveredCount++;
    }
    const pp = derivePayments(po);
    s.paid += toSAR(pp.paid, cur, rates);
    s.deferred += toSAR(pp.deferredAmount, cur, rates);
    s.advance += toSAR(po.advance, cur, rates);
    if (num(po.advance) > 0 && !po.advancePaid) s.advUnset++;
  });
  s.undelivered = s.total - s.delivered;
  s.unpaid = s.total - s.paid;
  const pc = (v) => (s.total ? (v / s.total) * 100 : 0);
  s.deliveredPct = pc(s.delivered);
  s.undeliveredPct = pc(s.undelivered);
  s.paidPct = pc(s.paid);
  s.unpaidPct = pc(s.unpaid);
  s.advancePct = pc(s.advance);
  return s;
}

export const STATUS_OPTS = [
  ['In Progress', 'قيد التنفيذ'],
  ['Overdue', 'متأخر'],
  ['Delivered', 'تم التوريد'],
  ['Partial', 'جزئي'],
  ['On Hold', 'معلّق'],
  ['Cancelled', 'ملغي'],
];

const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MONTH_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

function monthIdx(d) {
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

export function deliveryMonths(orders, rates, today, padMonths = false) {
  const buckets = new Map();
  const bucket = (key, en, ar, index, tone) => {
    if (!buckets.has(key)) buckets.set(key, { key, en, ar, index, tone, value: 0, items: [], byProject: new Map() });
    return buckets.get(key);
  };
  const month = (date) => {
    const year = date.getUTCFullYear(), index = date.getUTCMonth();
    return bucket(date.toISOString().slice(0, 7), `${MONTH_EN[index]} ${year}`, `${MONTH_AR[index]} ${year}`, monthIdx(date), 'info');
  };
  if (padMonths) {
    for (let offset = 0; offset < 3; offset++) month(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + offset, 1)));
  }
  orders.forEach((order) => {
    const status = derivePO(order);
    if (!status.active) return;
    const due = status.expected;
    const group = !due ? bucket('none', 'No expected date', 'بدون تاريخ متوقع', 9e9, 'ink-3') :
      due.getUTCFullYear() < 2000 ? bucket('bad', 'Date needs fixing', 'تاريخ غير صحيح', 9e9 + 1, 'amber') :
      due < today ? bucket('overdue', 'Overdue (past date)', 'متأخرة عن موعدها', -1, 'critical') : month(due);
    const value = toSAR(order.totalValue, poCur(order), rates);
    group.value += value;
    group.byProject.set(order.projectId, (group.byProject.get(order.projectId) || 0) + value);
    group.items.push({ order, status, value });
  });
  return [...buckets.values()].sort((a, b) => a.index - b.index);
}

export function paymentBuckets(rows, rates = DEFAULT_FX) {
  const today = todayUTC();
  const curIdx = monthIdx(today);
  const B = {};
  const mk = (key, en, ar, order, kind) =>
    (B[key] = B[key] || { key, en, ar, order, kind, count: 0, value: 0, items: [], byProj: {} });
  const mkMonth = (idx) => {
    const y = Math.floor(idx / 12),
      m = idx % 12;
    return mk(
      `${y}-${String(m + 1).padStart(2, '0')}`,
      `${MONTH_EN[m]} ${y}`,
      `${MONTH_AR[m]} ${y}`,
      idx,
      'month',
    );
  };
  for (let k = 0; k < 3; k++) mkMonth(curIdx + k);
  const add = (b, it) => {
    b.count++;
    b.value += it.sar;
    b.items.push(it);
    b.byProj[it.po.projectId] = (b.byProj[it.po.projectId] || 0) + it.sar;
  };
  rows.forEach((po) => {
    if (po.manualStatus === 'Cancelled') return;
    const cur = poCur(po);
    const p = derivePayments(po);
    const entries = [];
    const adv = num(po.advance);
    if (adv > 0 && po.advancePaid !== 'Paid')
      entries.push({
        label: 'Advance · مقدمة',
        amt: adv,
        due: parseDateInput(po.advancePaymentDate),
        deferred: false,
      });
    p.slots.forEach((sl) => {
      if (sl.amt > 0 && !sl.isPaid)
        entries.push({
          label: `Payment ${sl.i} · دفعة ${sl.i}`,
          amt: sl.amt,
          due: sl.due,
          deferred: sl.deferred,
        });
    });
    entries.forEach((e) => {
      let b;
      if (!e.due) b = mk('nodate', 'No due date', 'بدون تاريخ استحقاق', 9e9, 'nodate');
      else if (e.due.getUTCFullYear() < 2000)
        b = mk('bad', 'Date needs fixing', 'تاريخ غير صحيح', 9e9 + 1, 'bad');
      else if (monthIdx(e.due) < curIdx)
        b = mk('overdue', 'Overdue (earlier months)', 'متأخرة السداد (أشهر سابقة)', -1, 'overdue');
      else b = mkMonth(monthIdx(e.due));
      add(b, {
        po,
        cur,
        label: e.label,
        amt: e.amt,
        sar: toSAR(e.amt, cur, rates),
        due: e.due,
        deferred: e.deferred,
      });
    });
    if (p.total && p.unscheduled > 0.5)
      add(mk('unsched', 'Not yet scheduled', 'غير مجدولة بعد', 9e9 + 2, 'unsched'), {
        po,
        cur,
        label: 'Unscheduled balance · رصيد غير مجدول',
        amt: p.unscheduled,
        sar: toSAR(p.unscheduled, cur, rates),
        due: null,
        deferred: false,
      });
  });
  return Object.values(B).sort((a, b) => a.order - b.order);
}

export const SH = {
  origin: [
    ['International', '🌍 خارج المملكة · International'],
    ['Local', '🇸🇦 داخل المملكة · Local'],
  ],
  mode: [
    ['Sea', '🚢 بحري · Sea'],
    ['Air', '✈️ جوي · Air'],
    ['Land', '🚚 بري · Land'],
  ],
  docsMatch: [
    ['Pending', '⏳ قيد المراجعة · Under review', 'st-info'],
    ['Matching', '✓ مطابقة للاحتياج · Matching', 'st-good'],
    ['Partial', '◐ مطابقة جزئياً · Partial', 'st-amber'],
    ['Not Matching', '✕ غير مطابقة · Not matching', 'st-crit'],
  ],
  customs: [
    ['Not Started', 'لم يبدأ · Not started', 'st-muted'],
    ['Docs Submitted', 'تم تقديم المستندات · Docs submitted', 'st-info'],
    ['Under Inspection', 'تحت الفحص · Under inspection', 'st-amber'],
    ['Duties Paid', 'تم سداد الرسوم · Duties paid', 'st-info'],
    ['Cleared', '✓ تم الإفراج · Cleared', 'st-good'],
    ['N/A', 'غير مطلوب (محلي) · N/A', 'st-muted'],
  ],
  saber: [
    ['Not Applied', 'لم يُقدَّم · Not applied', 'st-crit'],
    ['In Progress', 'قيد الإصدار · In progress', 'st-amber'],
    ['PC Issued', 'صدرت شهادة المنتج PC', 'st-info'],
    ['SC Issued', '✓ صدرت شهادة الإرسالية SC', 'st-good'],
    ['Rejected', '✕ مرفوض · Rejected', 'st-crit'],
    ['Not Required', 'غير مطلوب · Not required', 'st-muted'],
  ],
  site: [
    ['Ready', '📦 جاهزة للشحن · Ready', 'st-muted'],
    ['In Transit', '🚛 في الطريق · In transit', 'st-info'],
    ['At Port', '⚓ في الميناء/المنفذ · At port', 'st-amber'],
    ['Out for Delivery', '🚚 في الطريق للموقع · To site', 'st-info'],
    ['Arrived', '✓ وصلت الموقع · Arrived', 'st-good'],
    ['Received', '✓✓ تم الاستلام والفحص · Received', 'st-good'],
  ],
};

export const SH_DOCS = [
  ['ci', 'فاتورة تجارية · Invoice'],
  ['pl', 'قائمة التعبئة · Packing list'],
  ['bl', 'بوليصة · B/L·AWB'],
  ['coo', 'شهادة المنشأ · COO'],
  ['tc', 'شهادات الاختبار · Test cert.'],
  ['ins', 'التأمين · Insurance'],
];

export function deriveShip(s) {
  const arrived = s.siteStatus === 'Arrived' || s.siteStatus === 'Received';
  const eta = parseDateInput(s.eta),
    today = todayUTC();
  const daysToEta = eta ? daysBetween(eta, today) : null;
  return {
    arrived,
    late: !arrived && daysToEta !== null && daysToEta < 0,
    daysToEta,
    customsPending: s.origin !== 'Local' && !arrived && !['Cleared', 'N/A'].includes(s.customsStatus),
    saberPending: ['Not Applied', 'In Progress', 'Rejected'].includes(s.saberStatus || 'Not Applied'),
    docsIssue: s.docsMatch === 'Not Matching' || s.docsMatch === 'Partial',
  };
}
