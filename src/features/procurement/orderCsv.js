import {
  CURRENCIES,
  CSV_CORE_SLOTS,
  CSV_EXTRA_SLOTS,
  PAY_SLOTS,
  derivePO,
  derivePayments,
  fmtDate,
  poCur,
  priceSavings,
  toSAR,
} from './model';

const CSV_HEADERS = [
  'Project',
  'PO Number',
  'PO Date',
  'Description',
  'Supplier Name',
  'Supplier Email',
  'Currency',
  'Total Value',
  'Advance',
  'Down Payment Ref',
  'Advance/PO Date',
  'Payment Terms',
  'Delivery Terms',
  'Estimated Delivery Date (Manual)',
  'Auto-Calculated Delivery',
  'Delivery Status',
  'Last Follow-up Date',
  'Advance Paid?',
  'Payment 1',
  'Payment 1 Due',
  'Payment 1 Paid?',
  'Payment 2',
  'Payment 2 Due',
  'Payment 2 Paid?',
  'Payment 3',
  'Payment 3 Due',
  'Payment 3 Paid?',
  'Payment 4',
  'Payment 4 Due',
  'Payment 4 Paid?',
  'Total Paid',
  'Remaining',
  'Total Value (SAR equiv.)',
  'Notes',
  'Payment 1 Credit Days',
  'Payment 1 Credit From',
  'Payment 2 Credit Days',
  'Payment 2 Credit From',
  'Payment 3 Credit Days',
  'Payment 3 Credit From',
  'Payment 4 Credit Days',
  'Payment 4 Credit From',
  'Payment 1 Request No',
  'Payment 2 Request No',
  'Payment 3 Request No',
  'Payment 4 Request No',
  ...CSV_EXTRA_SLOTS.flatMap((i) => [
    `Payment ${i}`,
    `Payment ${i} Due`,
    `Payment ${i} Paid?`,
    `Payment ${i} Credit Days`,
    `Payment ${i} Credit From`,
    `Payment ${i} Request No`,
  ]),
  'Target Price',
  'Achieved Price',
  'Savings',
  'Savings %',
];

function csvEscape(v) {
  v = v === null || v === undefined ? '' : String(v);
  if (/[",\n]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
  return v;
}

function normPaid(v) {
  v = String(v || '')
    .trim()
    .toLowerCase();
  if (!v) return '';
  if (/^(deferred|credit|آجل|اجل|أجل)/.test(v)) return 'Deferred';
  if (/^(paid|yes|y|1|true|تم|نعم)/.test(v)) return 'Paid';
  if (/^(not|no|n|0|false|لم|لا|unpaid)/.test(v)) return 'Not Paid';
  return '';
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ',') {
        row.push(field);
        field = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field);
        field = '';
        rows.push(row);
        row = [];
      } else field += c;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || r[0] !== '');
}

function optionalNumber(value) {
  const parsed = Number.parseFloat(String(value ?? '').replaceAll(',', ''));
  return Number.isFinite(parsed) ? parsed : null;
}

export function exportOrders(rows, projects, rates) {
  const lines = [CSV_HEADERS.join(',')];
  rows.forEach((po) => {
    const d = derivePO(po);
    const projName = (projects.find((p) => p.id === po.projectId) || {}).name || '';
    lines.push(
      [
        projName,
        po.poNumber,
        po.poDate,
        po.description,
        po.supplierName,
        po.supplierEmail,
        poCur(po),
        po.totalValue,
        po.advance,
        po.downPaymentRef,
        po.advancePaymentDate,
        po.paymentTerms,
        po.deliveryTerms,
        po.estimatedDeliveryDate || '',
        d.autoExpected ? fmtDate(d.autoExpected) : '',
        d.statusCategory,
        po.lastFollowupDate,
        po.advancePaid || '',
        ...CSV_CORE_SLOTS.flatMap((i) => [
          po[`p${i}Amount`] ?? '',
          po[`p${i}Date`] || '',
          po[`p${i}Paid`] || '',
        ]),
        (() => {
          const pp = derivePayments(po);
          return pp.paid.toFixed(2);
        })(),
        (() => {
          const pp = derivePayments(po);
          return pp.total ? pp.remaining.toFixed(2) : '';
        })(),
        po.totalValue != null && po.totalValue !== ''
          ? toSAR(po.totalValue, poCur(po), rates).toFixed(2)
          : '',
        po.notes || '',
        ...CSV_CORE_SLOTS.flatMap((i) => [po[`p${i}CreditDays`] ?? '', po[`p${i}CreditFrom`] || '']),
        ...CSV_CORE_SLOTS.map((i) => po[`p${i}Ref`] || ''),
        ...CSV_EXTRA_SLOTS.flatMap((i) => [
          po[`p${i}Amount`] ?? '',
          po[`p${i}Date`] || '',
          po[`p${i}Paid`] || '',
          po[`p${i}CreditDays`] ?? '',
          po[`p${i}CreditFrom`] || '',
          po[`p${i}Ref`] || '',
        ]),
        po.targetPrice ?? '',
        po.achievedPrice ?? '',
        (() => {
          const sv = priceSavings(po);
          return sv ? sv.amt.toFixed(2) : '';
        })(),
        (() => {
          const sv = priceSavings(po);
          return sv && sv.pct !== null ? sv.pct.toFixed(1) : '';
        })(),
      ]
        .map(csvEscape)
        .join(','),
    );
  });
  return lines.join('\r\n');
}

export function importOrders(text, projects, fallbackId) {
  const rows = parseCSV(text.replace(/^﻿/, ''));
  if (rows.length < 2) throw new Error('CSV has no data rows.');
  const header = rows[0].map((column) => column.trim());
  if (!header.includes('PO Number') && !header.includes('Supplier Name'))
    throw new Error('CSV must include PO Number or Supplier Name.');
  if (!fallbackId) throw new Error('Add a project before importing orders.');

  const idx = (...names) => {
    for (const n of names) {
      const i = header.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
  const records = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length < 2) continue;
    const data = {
      projectId: projects.find((project) => project.name === row[idx('Project')])?.id || fallbackId,
      poNumber: row[idx('PO Number')] || '',
      poDate: row[idx('PO Date')] || '',
      description: row[idx('Description')] || '',
      supplierName: row[idx('Supplier Name')] || '',
      supplierEmail: row[idx('Supplier Email')] || '',
      currency: (() => {
        const c = String(row[idx('Currency')] || '')
          .trim()
          .toUpperCase();
        return CURRENCIES[c] ? c : 'SAR';
      })(),
      totalValue: optionalNumber(row[idx('Total Value', 'Total Value (SAR)')]),
      advance: optionalNumber(row[idx('Advance', 'Advance (SAR)')]),
      targetPrice: ((v) => (isNaN(v) ? null : v))(parseFloat(row[idx('Target Price')])),
      achievedPrice: ((v) => (isNaN(v) ? null : v))(parseFloat(row[idx('Achieved Price')])),
      downPaymentRef: row[idx('Down Payment Ref')] || '',
      advancePaymentDate: row[idx('Advance/PO Date')] || '',
      paymentTerms: row[idx('Payment Terms')] || '',
      deliveryTerms: row[idx('Delivery Terms')] || '',
      estimatedDeliveryDate:
        row[idx('Estimated Delivery Date (Manual)')] || row[idx('Estimated Delivery Date')] || '',
      manualStatus: (row[idx('Delivery Status')] || 'In Progress').replace(/^Overdue$/, 'In Progress'),
      lastFollowupDate: row[idx('Last Follow-up Date')] || '',
      advancePaid: normPaid(row[idx('Advance Paid?')]),
      notes: row[idx('Notes')] || '',
    };
    PAY_SLOTS.forEach((i) => {
      data[`p${i}Amount`] = optionalNumber(row[idx(`Payment ${i}`, `Payment ${i} (SAR)`)]);
      data[`p${i}Date`] = row[idx(`Payment ${i} Due`)] || '';
      data[`p${i}Paid`] = normPaid(row[idx(`Payment ${i} Paid?`)]);
      {
        const cd = parseInt(row[idx(`Payment ${i} Credit Days`)], 10);
        data[`p${i}CreditDays`] = isNaN(cd) ? null : cd;
      }
      data[`p${i}CreditFrom`] = row[idx(`Payment ${i} Credit From`)] || '';
      data[`p${i}Ref`] = row[idx(`Payment ${i} Request No`)] || '';
    });
    if (!data.poNumber && !data.supplierName) continue;

    records.push(data);
  }
  return records;
}
