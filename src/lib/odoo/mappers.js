/**
 * Maps Odoo ERP records into Washnah Portal's Procurement and Accounts data models.
 */

function isoDate(value) {
  if (!value || typeof value !== 'string') return '';
  return value.slice(0, 10);
}

function m2oName(rel, fallback = '') {
  if (Array.isArray(rel) && rel.length >= 2) return String(rel[1] || fallback);
  return fallback;
}

function m2oId(rel) {
  if (Array.isArray(rel) && rel.length >= 1) return rel[0];
  return null;
}

function mapPoStatus(odooState, receiptStatus) {
  if (odooState === 'cancel') return 'Cancelled';
  if (receiptStatus === 'full' || odooState === 'done') return 'Delivered';
  if (odooState === 'purchase') return 'In Progress';
  return 'Pending';
}

function mapPickingStatus(odooState) {
  if (odooState === 'done') return 'Delivered';
  if (odooState === 'assigned' || odooState === 'confirmed') return 'In Transit';
  if (odooState === 'cancel') return 'Cancelled';
  return 'Pending';
}

/**
 * Convert Odoo purchase orders, lines, partners, pickings, and currencies
 * into Washnah Procurement's `{ projects, orders, shipments, rates }` shape.
 */
export function mapProcurementData({
  purchaseOrders = [],
  orderLines = [],
  partners = [],
  pickings = [],
  currencies = [],
}) {
  const partnerMap = new Map(partners.map((p) => [p.id, p]));
  const linesByOrder = new Map();
  for (const line of orderLines) {
    const orderId = m2oId(line.order_id);
    if (!orderId) continue;
    if (!linesByOrder.has(orderId)) linesByOrder.set(orderId, []);
    linesByOrder.get(orderId).push(line);
  }

  // Group by analytic/company or fallback to a single Odoo ERP project bucket
  const projectMap = new Map();
  const ensureProject = (id, name, code = '') => {
    if (!projectMap.has(id)) projectMap.set(id, { id, name, code });
    return id;
  };

  const orders = purchaseOrders.map((po) => {
    const companyId = m2oId(po.company_id);
    const companyName = m2oName(po.company_id, 'Odoo ERP');
    const projectId = ensureProject(
      companyId ? `odoo-co-${companyId}` : 'odoo-erp',
      companyName,
      'ODOO',
    );

    const partnerId = m2oId(po.partner_id);
    const partner = partnerId ? partnerMap.get(partnerId) : null;
    const lines = linesByOrder.get(po.id) || [];
    const description =
      lines.map((l) => l.name).filter(Boolean).slice(0, 3).join(' · ') ||
      po.origin ||
      po.name;

    const currency = m2oName(po.currency_id, 'SAR').toUpperCase();

    return {
      id: `odoo-po-${po.id}`,
      odooId: po.id,
      projectId,
      poNumber: po.name,
      poDate: isoDate(po.date_order),
      description,
      supplierName: m2oName(po.partner_id, 'Unknown Supplier'),
      supplierEmail: partner?.email || '',
      currency,
      totalValue: Number(po.amount_total) || 0,
      advance: 0,
      downPaymentRef: po.partner_ref || '',
      advancePaymentDate: '',
      paymentTerms: m2oName(po.payment_term_id, ''),
      deliveryTerms: po.date_planned ? `Planned: ${isoDate(po.date_planned)}` : '',
      expectedDeliveryDate: isoDate(po.date_planned),
      manualStatus: mapPoStatus(po.state, po.receipt_status),
      lastFollowupDate: '',
      source: 'odoo',
    };
  });

  const poByName = new Map(orders.map((o) => [o.poNumber, o]));
  const shipments = pickings.map((pick) => {
    const linkedOrder = poByName.get(pick.origin);
    return {
      id: `odoo-pick-${pick.id}`,
      odooId: pick.id,
      projectId: linkedOrder?.projectId || 'odoo-erp',
      poNumber: linkedOrder?.poNumber || pick.origin || '',
      shipmentRef: pick.name,
      carrier: m2oName(pick.carrier_id, ''),
      trackingNumber: pick.carrier_tracking_ref || '',
      shipDate: isoDate(pick.scheduled_date),
      eta: isoDate(pick.date_deadline || pick.scheduled_date),
      deliveredDate: isoDate(pick.date_done),
      status: mapPickingStatus(pick.state),
      source: 'odoo',
    };
  });

  const rates = { SAR: 1, USD: 3.75, EUR: 4.35, AED: 1.0211 };
  for (const cur of currencies) {
    const code = String(cur.name || '').toUpperCase();
    if (code && cur.rate && cur.rate > 0 && code !== 'SAR') {
      rates[code] = Number((1 / cur.rate).toFixed(4));
    }
  }

  return {
    projects: [...projectMap.values()],
    orders,
    shipments,
    rates,
  };
}

/**
 * Convert Odoo journals and account.move records into Washnah Accounts'
 * `{ accounts, liabilities, invoices }` shape.
 */
export function mapAccountsData({ journals = [], moves = [] }) {
  const accounts = journals.map((j) => ({
    id: `odoo-j-${j.id}`,
    odooId: j.id,
    bank: j.type === 'cash' ? 'CASH' : (m2oName(j.bank_id, 'ODOO BANK') || 'ODOO').toUpperCase(),
    name: j.name,
    available: Number(j.current_statement_balance ?? j.default_account_balance ?? 0) || 0,
    hold: 0,
    updatedAt: new Date().toISOString().slice(0, 10),
    source: 'odoo',
  }));

  const liabilities = [];
  const invoices = [];

  for (const move of moves) {
    const amount = Number(move.amount_residual ?? move.amount_total ?? 0) || 0;
    const partnerName = m2oName(move.partner_id, 'Odoo Partner');

    if (move.move_type === 'in_invoice' || move.move_type === 'in_refund') {
      if (amount > 0) {
        liabilities.push({
          id: `odoo-bill-${move.id}`,
          odooId: move.id,
          beneficiary: partnerName,
          bank: 'Odoo Payable',
          type: 'حوالة مورد',
          ref: move.name || move.ref || '',
          amount,
          issueDate: isoDate(move.invoice_date || move.date),
          dueDate: isoDate(move.invoice_date_due || move.invoice_date),
          notes: move.invoice_origin || move.ref || '',
          source: 'odoo',
        });
      }
    } else if (move.move_type === 'out_invoice') {
      const paid = move.payment_state === 'paid' || move.payment_state === 'in_payment';
      invoices.push({
        id: `odoo-inv-${move.id}`,
        odooId: move.id,
        entity: 'washnah',
        project: partnerName,
        claimNo: move.name || '',
        orderRef: move.invoice_origin || '',
        paymentOrderNo: move.payment_reference || '',
        period: isoDate(move.invoice_date),
        mostakhlasNo: move.ref || move.name || '',
        amount: Number(move.amount_total) || 0,
        status: paid ? 'محصل' : 'منتظر للصرف',
        stage: move.state === 'posted' ? 'معتمد' : 'مسودة',
        expectedDate: isoDate(move.invoice_date_due),
        expectedRaw: '',
        daysNote: '',
        source: 'odoo',
      });
    }
  }

  return { accounts, liabilities, invoices };
}
