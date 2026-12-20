import { useEffect, useRef, useState } from 'react';
import { addDays, CURRENCIES, daysBetween, derivePayments, derivePO, fmtDate, fmtSAR, num, PAY_SLOTS, poCur, priceSavings, STATUS_OPTS, todayUTC, toISODate, toSAR, parseDateInput } from '../model';
import { Dialog, Input, Select, TextArea } from './Controls';
import { DeliveryStatus } from './ProjectOverview';
import { useProcT } from '../i18n';
import { FieldError, invalidField, useFormValidation } from '@/components/FormErrors';
import { purchaseOrderForm } from '../formSchemas';

const paymentStatuses = [['', '— status'], ['Paid', '✓ Paid · تم'], ['Not Paid', '✗ Not paid · لم يتم']];
const installmentStatuses = [...paymentStatuses, ['Deferred', '⏳ Deferred · آجل']];
const manualStatuses = STATUS_OPTS.filter(([value]) => value !== 'Overdue').map(([value]) => [value, value]);
const currencyOptions = Object.entries(CURRENCIES).map(([key, label]) => [key, `${key} · ${label.ar}`]);
const numericAmount = /^(totalValue|advance|targetPrice|achievedPrice|p[1-6]Amount)$/;
const pageSize = 40;
const columns = [
  ['PO # · Date · Item', 'أمر الشراء · البند', 10],
  ['Notes', 'ملاحظات', 10.5],
  ['Supplier · Email', 'المورد · البريد', 10],
  ['Total Value', 'القيمة · العملة', 9, true],
  ['Advance', 'الدفعة المقدمة', 9, true],
  ['Payments 1–6', 'جدول الدفعات', 16.5],
  ['Remaining', 'المتبقي', 8.5, true],
  ['Terms & Ref', 'الشروط والمرجع', 9.5],
  ['Delivery', 'التسليم', 8.5],
  ['Follow-up', 'المتابعة', 8.5],
];

function Options({ options }) {
  return options.map(([key, label]) => <option key={key} value={key}>{label}</option>);
}

function creditPatch(order, slot) {
  const days = order[`p${slot}CreditDays`];
  if (order[`p${slot}Paid`] !== 'Deferred' || days == null || days === '') return {};
  const base = parseDateInput(order[`p${slot}CreditFrom`]) || derivePO(order).expected || todayUTC();
  return { [`p${slot}CreditFrom`]: toISODate(base), [`p${slot}Date`]: toISODate(addDays(base, Number(days))) };
}

export function PurchaseOrderForm({ projects, defaultProject, close, save }) {
  const { lang } = useProcT();
  const project = projects.find(({ id }) => id === defaultProject) || projects[0];
  const { feedback, validate } = useFormValidation(purchaseOrderForm, lang);
  const [draft, setDraft] = useState({ projectId: project?.id || '', currency: 'SAR', manualStatus: 'In Progress' });
  const fields = (field) => ({ value: draft[field] ?? '', onChange: (event) => {
    const value = event.target.value;
    setDraft((current) => ({ ...current, [field]: value }));
  } });
  function submit(event) {
    event.preventDefault();
    const values = validate(draft);
    if (!values) return;
    const record = { ...draft, ...values };
    if (record.notes?.trim()) record.notesDate = toISODate(todayUTC());
    for (const slot of PAY_SLOTS) {
      if (!record[`p${slot}Date`]) Object.assign(record, creditPatch(record, slot));
    }
    save(record);
  }
  const { currency } = draft;
  return <Dialog title="Add Purchase Order" subtitle={project?.name} close={close} bare>
    <form noValidate onSubmit={submit}>
      <div className="grid grid-cols-2 gap-4 p-5">
        <div className="col-span-2" hidden={!feedback('projectId')}><FieldError feedback={feedback('projectId')} /></div>
        <Input label="PO Number" placeholder="P00xxx" {...fields('poNumber')} feedback={feedback('poNumber')} required />
        <Input label="PO Date" type="date" {...fields('poDate')} feedback={feedback('poDate')} />
        <Input label="Description (item / scope of work)" placeholder="e.g. Safety Equipment" {...fields('description')} span />
        <Input label="Supplier Name" placeholder="Supplier Est." {...fields('supplierName')} feedback={feedback('supplierName')} required span />
        <Input label="Supplier Email" placeholder="name@supplier.com" type="email" {...fields('supplierEmail')} feedback={feedback('supplierEmail')} span />
        <Select label="PO Currency / عملة أمر الشراء" span options={Object.entries(CURRENCIES).map(([id, name]) => [id, `${id} — ${name.en} / ${name.ar}`])} {...fields('currency')} feedback={feedback('currency')} />
        <Input label={`Total Value (${currency})`} type="number" step="0.01" {...fields('totalValue')} feedback={feedback('totalValue')} />
        <Input label={`Target Price · السعر المستهدف (${currency})`} type="number" step="0.01" {...fields('targetPrice')} feedback={feedback('targetPrice')} />
        <Input label={`Achieved Price · السعر المحقق (${currency})`} type="number" step="0.01" {...fields('achievedPrice')} feedback={feedback('achievedPrice')} />
        <Input label={`Advance (${currency})`} type="number" step="0.01" {...fields('advance')} feedback={feedback('advance')} />
        <Select label="Advance Paid? / هل دُفعت المقدمة؟" options={[[ '', '— Not set' ], ['Paid', 'Paid / تم الدفع'], ['Not Paid', 'Not Paid / لم يتم الدفع']]} {...fields('advancePaid')} />
        <div className="field col-span-2 min-w-0">
          <label id="installment-form-label">Subsequent Payments / الدفعات اللاحقة</label>
          <div className="flex flex-col gap-2 overflow-x-auto" aria-labelledby="installment-form-label">
            <div className="inst-grid text-[11px]" style={{ color: 'var(--ink-3)' }}><span>#</span><span>Amount ({currency})</span><span>Due date</span><span>Status</span><span>Credit days · أجل</span><span>Pay Req # · رقم طلب السداد</span></div>
            {PAY_SLOTS.map((slot) => <div key={slot} className="inst-grid">
              <span className="num">{slot}</span>
              <div><input type="number" step="0.01" aria-label={`Amount ${slot}`} {...fields(`p${slot}Amount`)} {...invalidField(feedback(`p${slot}Amount`))} /><FieldError feedback={feedback(`p${slot}Amount`)} /></div>
              <div><input type="date" aria-label={`Due date ${slot}`} {...fields(`p${slot}Date`)} {...invalidField(feedback(`p${slot}Date`))} /><FieldError feedback={feedback(`p${slot}Date`)} /></div>
              <select aria-label={`Payment status ${slot}`} {...fields(`p${slot}Paid`)}><Options options={[[ '', '—' ], ['Paid', 'Paid'], ['Not Paid', 'Not Paid'], ['Deferred', 'Deferred · آجل']]} /></select>
              <div><input type="number" min="0" step="1" placeholder="days" aria-label={`Credit days ${slot}`} {...fields(`p${slot}CreditDays`)} {...invalidField(feedback(`p${slot}CreditDays`))} /><FieldError feedback={feedback(`p${slot}CreditDays`)} /></div>
              <input placeholder="WREQ_xxxxx" aria-label={`Payment request number ${slot}`} {...fields(`p${slot}Ref`)} />
            </div>)}
          </div>
        </div>
        <Input label="Advance Pay Req # · رقم طلب سداد المقدمة" placeholder="WREQ_xxxxx" {...fields('downPaymentRef')} />
        <Input label="Advance / PO Date (for calc)" type="date" {...fields('advancePaymentDate')} feedback={feedback('advancePaymentDate')} />
        <Input label="Payment Terms" placeholder="e.g. 100% Adv Payment" {...fields('paymentTerms')} span />
        <Input label="Delivery Terms" placeholder="e.g. 5 DAYS FROM PAYMENT" {...fields('deliveryTerms')} span />
        <Input label="Estimated Delivery Date (manual, optional)" type="date" {...fields('estimatedDeliveryDate')} feedback={feedback('estimatedDeliveryDate')} />
        <Select label="Delivery Status" options={manualStatuses} {...fields('manualStatus')} />
        <Input label="Last Follow-up Date" type="date" {...fields('lastFollowupDate')} feedback={feedback('lastFollowupDate')} />
        <TextArea label="Notes / ملاحظات" placeholder="Any remarks about this PO…" rows={3} {...fields('notes')} />
      </div>
      <div className="flex justify-end gap-2 border-t p-5" style={{ borderColor: 'var(--line)' }}><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn btn-accent">Save Purchase Order</button></div>
    </form>
  </Dialog>;
}

export function filterOrders(orders, { search, supplier, statuses }) {
  const term = search.trim().toLowerCase();
  return orders.filter((order) => {
    const text = [order.poNumber, order.supplierName, order.description, order.paymentTerms, order.notes].join(' ').toLowerCase();
    return (!term || text.includes(term)) && (!supplier || order.supplierName?.trim() === supplier) &&
      (!statuses.length || statuses.includes(derivePO(order).statusCategory));
  });
}

function Editable({ value, field, label, className, style, placeholder, commit }) {
  const number = numericAmount.test(field);
  const text = value == null || value === '' ? '' : number ? fmtSAR(value) : String(value);
  const editing = useRef(false);
  const element = useRef(null);
  useEffect(() => {
    if (!editing.current && element.current) element.current.textContent = text;
  }, [text]);

  function save(event) {
    editing.current = false;
    const next = event.currentTarget.textContent.trim();
    if (!number) {
      if (next !== text) commit(field, next);
      return;
    }
    const amount = next === '' ? null : Number(next.replace(/[,\s]/g, ''));
    if (amount !== null && !Number.isFinite(amount)) {
      event.currentTarget.textContent = text;
      return;
    }
    event.currentTarget.textContent = amount === null ? '' : fmtSAR(amount);
    if (amount !== (value == null || value === '' ? null : Number(value))) commit(field, amount);
  }

  return <div ref={element} className={`editable ${className || ''}`} contentEditable="plaintext-only" role="textbox" aria-label={label} data-field={field} data-placeholder={placeholder} style={style}
    onFocus={() => { editing.current = true; }} onBlur={save} onKeyDown={(event) => {
      if (event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        if (event.key === 'Escape') event.currentTarget.textContent = text;
        event.currentTarget.blur();
      }
    }} />;
}

function NoteEditor({ value, commit }) {
  const [note, setNote] = useState(value || '');
  useEffect(() => { setNote(value || ''); }, [value]);
  return <textarea className="notes-box" data-field="notes" aria-label="Notes" rows={3} placeholder="Add a note… · أضف ملاحظة" value={note}
    onChange={(event) => setNote(event.target.value)} onBlur={() => { if (note !== (value || '')) commit('notes', note); }} />;
}

const dateStyle = { color: 'var(--ink-2)', border: 'none', background: 'transparent', padding: 0, fontSize: 13 };

function DateEditor({ field, label, date, commit, plain }) {
  return <input type="date" data-field={field} aria-label={label} title={label} className={`editable w-full${plain ? ' mt-1' : ''}`}
    style={plain ? dateStyle : { fontSize: 13.5 }} value={date || ''} onChange={(event) => commit(field, event.target.value)} />;
}

function PaymentSelect({ value, field, label, commit, allowDeferred }) {
  const tone = { Paid: 'paid', 'Not Paid': 'unpaid', Deferred: 'deferred' };
  return <select className={`paysel ${tone[value] || ''}`} data-field={field} aria-label={label} value={value || ''} onChange={(event) => commit(field, event.target.value)}>
    <Options options={allowDeferred || value === 'Deferred' ? installmentStatuses : paymentStatuses} />
  </select>;
}

function ClaimCheck({ field, checked, commit }) {
  return <label className="claim-chk" title="Include in payment claim · إدراج في المطالبة">
    <input type="checkbox" data-field={field} checked={Boolean(checked)} onChange={(event) => commit(field, event.target.checked)} /> مطالبة · Claim
  </label>;
}

function Remaining({ payment: p, currency }) {
  const amount = (value) => `${fmtSAR(value)} ${currency}`;
  const settled = p.total && p.remaining <= 0.005;
  return <>
    <div className="num text-right font-semibold" style={{ color: `var(--${settled ? 'good' : p.overdueCount || p.advOverdue ? 'critical' : 'ink'})` }}>{p.total ? amount(p.remaining) : '—'}</div>
    <div className="pay-note" style={{ color: 'var(--ink-3)' }}>paid {amount(p.paid)} · {p.paidPct.toFixed(0)}%</div>
    {Boolean(settled) && <div className="pay-note font-semibold" style={{ color: 'var(--good)' }}>fully paid · مسدد بالكامل</div>}
    {p.overdueCount > 0 && <div className="pay-note" style={{ color: 'var(--critical)' }}>{p.overdueCount} overdue · {amount(p.overdueAmount)}</div>}
    {p.deferredAmount > 0 && <div className="pay-note" style={{ color: 'var(--info)' }}>⏳ deferred · آجل {amount(p.deferredAmount)}</div>}
    {Boolean(p.total) && p.unscheduled > 0.5 && <div className="pay-note" style={{ color: 'var(--ink-3)' }}>unscheduled {amount(p.unscheduled)}</div>}
    {Boolean(p.total) && p.unscheduled < -0.5 && <div className="pay-note" style={{ color: 'var(--amber)' }}>schedule exceeds total by {amount(-p.unscheduled)}</div>}
  </>;
}

function PaymentSlot({ order, slot, commit }) {
  const { i, amt, due, isPaid, overdue, deferred, creditDays } = slot;
  const prefix = `p${i}`;
  const dueIn = due ? daysBetween(due, todayUTC()) : 0;
  return <div className="slot">
    <div className="slot-h">#{i} · الدفعة {i}</div>
    <Editable field={`${prefix}Amount`} label={`Payment ${i} amount`} value={order[`${prefix}Amount`]} commit={commit} className="num text-right" placeholder="amount" style={{ fontWeight: 600, fontSize: 13.5 }} />
    <DateEditor field={`${prefix}Date`} label={`Payment ${i} due date / تاريخ الاستحقاق`} date={order[`${prefix}Date`]} commit={commit} plain />
    <PaymentSelect field={`${prefix}Paid`} value={order[`${prefix}Paid`]} label={`Payment ${i} status`} commit={commit} allowDeferred />
    {amt > 0 && !isPaid && order.manualStatus !== 'Cancelled' && <ClaimCheck field={`${prefix}Claim`} checked={order[`${prefix}Claim`]} commit={commit} />}
    <div className="reqno-lbl">Pay Req # · رقم طلب السداد</div>
    <Editable field={`${prefix}Ref`} label={`Payment ${i} request number`} value={order[`${prefix}Ref`]} commit={commit} className="num reqno" placeholder="WREQ_…" />
    {deferred && <div className="credit">
      <label>Credit days · مدة الأجل (يوم)<input key={creditDays ?? ''} type="number" min="0" step="1" data-field={`${prefix}CreditDays`} defaultValue={creditDays ?? ''} placeholder="e.g. 60" onBlur={(event) => {
        const raw = event.target.value;
        const value = raw === '' ? null : Number(raw);
        if (value === null || (Number.isInteger(value) && value >= 0)) commit(`${prefix}CreditDays`, value);
      }} /></label>
      <label>Starts from · يبدأ من<input type="date" data-field={`${prefix}CreditFrom`} value={order[`${prefix}CreditFrom`] || ''} title="Invoice / delivery date" onChange={(event) => commit(`${prefix}CreditFrom`, event.target.value)} /></label>
    </div>}
    {deferred && <div className="pay-note font-semibold" style={{ color: 'var(--info)' }}>⏳ آجل{creditDays ? ` ${creditDays} يوم` : ''}{due ? ` · ${fmtDate(due)}` : ''}</div>}
    {due && !isPaid && amt > 0 && <div className={`pay-note${overdue ? ' font-semibold' : ''}`} style={{ color: overdue ? 'var(--critical)' : 'var(--amber)' }}>{overdue ? `overdue · متأخرة ${-dueIn}d` : `due in ${dueIn}d · مستحقة بعد ${dueIn} يوم`}</div>}
  </div>;
}

function LiveCountdown({ expected, order }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const interval = setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 1000);
    return () => clearInterval(interval);
  }, []);
  const deadline = new Date(expected.getUTCFullYear(), expected.getUTCMonth(), expected.getUTCDate(), 23, 59, 59).getTime();
  const baseline = parseDateInput(order.advancePaymentDate) || parseDateInput(order.poDate) || parseDateInput(order.createdAt);
  const start = baseline ? new Date(baseline.getUTCFullYear(), baseline.getUTCMonth(), baseline.getUTCDate()).getTime() : deadline;
  const late = now > deadline;
  const seconds = Math.floor(Math.abs(deadline - now) / 1000);
  const units = [['يوم · d', Math.floor(seconds / 86400)], ['ساعة · h', Math.floor(seconds / 3600) % 24], ['دقيقة · m', Math.floor(seconds / 60) % 60], ['ثانية · s', seconds % 60]];
  const progress = late ? 100 : deadline > start ? Math.max(0, Math.min(100, (now - start) / (deadline - start) * 100)) : 0;
  return <div className={`pcd live${late ? ' late' : deadline - now < 7 * 86400000 ? ' soon' : ''}`} title="Time left to the expected delivery date · الوقت المتبقي على موعد التوريد">
    <div className="pcd-l">{late ? '⚠ متأخر منذ · overdue by' : `⏱ المتبقي للتوريد · ${fmtDate(expected)}`}</div>
    <div className="pcd-g">{units.map(([unit, value], index) => <div key={unit} className={`pcd-b${index === 3 ? ' sec' : ''}`}><b>{index === 0 ? value : String(value).padStart(2, '0')}</b><i>{unit}</i></div>)}</div>
    <div className="pcd-t"><i style={{ width: `${progress.toFixed(1)}%` }} /></div>
  </div>;
}

function Countdown({ order, status }) {
  const { statusCategory, expected } = status;
  if (statusCategory === 'Delivered') return <div className="pcd done">✓ تم التوريد · Delivered</div>;
  if (statusCategory === 'Cancelled' || statusCategory === 'On Hold') return <div className="pcd mute">⏸ {statusCategory === 'Cancelled' ? 'ملغي' : 'معلّق'} — العداد متوقف</div>;
  if (!expected) return <div className="pcd mute">⏱ لا يوجد تاريخ توريد · no delivery date</div>;
  return <LiveCountdown expected={expected} order={order} />;
}

function OrderRow({ order, projectName, shipmentCount, update, makeShipment, viewShipments, remove, followUp }) {
  const [extraSlots, setExtraSlots] = useState([]);
  const status = derivePO(order);
  const payment = derivePayments(order);
  const saving = priceSavings(order);
  const currency = poCur(order);
  const activeSlots = PAY_SLOTS.filter((i) => extraSlots.includes(i) || (order[`p${i}Amount`] != null && order[`p${i}Amount`] !== '') || order[`p${i}Date`] || order[`p${i}Paid`] || order[`p${i}Ref`]);
  const shownSlots = activeSlots.length ? activeSlots : [1];

  function commit(field, value) {
    if (order[field] === value) return;
    update(order.id, (current) => {
      const patch = { [field]: value };
      if (field === 'notes') patch.notesDate = value ? toISODate(todayUTC()) : '';
      const match = field.match(/^p([1-6])(CreditDays|CreditFrom|Paid)$/);
      if (match) Object.assign(patch, creditPatch({ ...current, ...patch }, Number(match[1])));
      return patch;
    });
  }
  const editable = (field, label, props) => <Editable key={field} field={field} label={label} value={order[field]} commit={commit} {...props} />;
  const date = (field, label, plain) => <DateEditor field={field} label={label} date={order[field]} commit={commit} plain={plain} />;

  return <tr>
    <td>
      {editable('poNumber', 'PO number', { className: 'font-semibold' })}
      {date('poDate', 'PO date', true)}
      {editable('description', 'Item / scope of work', { className: 'mt-1', placeholder: 'Item / scope of work', style: { color: 'var(--ink-2)', fontStyle: 'italic', fontSize: 14 } })}
      {projectName && <div className="mt-0.5 text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>{projectName}</div>}
      <button className="row-del" type="button" title="Delete this whole row · حذف السطر بالكامل" onClick={() => remove(order)}>🗑 حذف السطر · Delete</button>
    </td>
    <td><NoteEditor value={order.notes} commit={commit} /><div className="note-date">{order.notesDate && `updated ${fmtDate(parseDateInput(order.notesDate))}`}</div></td>
    <td>
      {editable('supplierName', 'Supplier name', { className: 'font-medium' })}
      {editable('supplierEmail', 'Supplier email', { className: 'num mt-1', placeholder: 'email', style: { fontSize: 12.5, color: 'var(--ink-2)' } })}
    </td>
    <td className="text-right">
      {editable('totalValue', 'Total value', { className: 'num amt-num text-right' })}
      <select className="cursel" aria-label="PO currency" value={currency} data-field="currency" onChange={(event) => commit('currency', event.target.value)}><Options options={currencyOptions} /></select>
      <div className="price-lbl">Target price · السعر المستهدف</div>
      {editable('targetPrice', 'Target price', { className: 'num text-right text-[13px]', placeholder: '—' })}
      <div className="price-lbl">Achieved price · السعر المحقق</div>
      {editable('achievedPrice', 'Achieved price', { className: 'num text-right text-[13px]', placeholder: '—' })}
      {saving && <span className={`save-badge ${saving.amt > 0.005 ? 'good' : saving.amt < -0.005 ? 'bad' : 'even'}`}>{saving.amt > 0.005 ? 'Saved · وفر' : saving.amt < -0.005 ? 'Over · زيادة' : 'On target · مطابق'} {saving.amt !== 0 && <>{fmtSAR(Math.abs(saving.amt))}{saving.pct !== null && ` (${Math.abs(saving.pct).toFixed(1)}%)`}</>}</span>}
    </td>
    <td className="text-right">
      {editable('advance', 'Advance', { className: 'num amt-num text-right', placeholder: '—' })}
      <PaymentSelect field="advancePaid" label="Advance status" value={order.advancePaid} commit={commit} />
      {num(order.advance) > 0 && order.advancePaid !== 'Paid' && order.manualStatus !== 'Cancelled' && <ClaimCheck field="advClaim" checked={order.advClaim} commit={commit} />}
      <div className="reqno-lbl">Pay Req # · رقم طلب السداد</div>
      {editable('downPaymentRef', 'Advance payment request number', { className: 'num reqno', placeholder: 'WREQ_…' })}
    </td>
    <td className="paycol"><div className="slots">
      {shownSlots.sort((a, b) => a - b).map((i) => <PaymentSlot key={i} order={order} slot={payment.slots[i - 1]} commit={commit} />)}
      {shownSlots.length < PAY_SLOTS.length && <button className="add-slot" type="button" onClick={() => setExtraSlots([...shownSlots, PAY_SLOTS.find((i) => !shownSlots.includes(i))])}>+ payment · دفعة</button>}
    </div></td>
    <td className="text-right"><Remaining payment={payment} currency={currency} /></td>
    <td>
      <div className="mini-lbl">Advance / PO date · تاريخ المقدمة</div>{date('advancePaymentDate', 'Advance / PO date', true)}
      <div className="mini-lbl">Payment · الدفع</div>{editable('paymentTerms', 'Payment terms', { placeholder: '—', style: { fontSize: 13.5 } })}
      <div className="mini-lbl">Delivery · التوريد</div>{editable('deliveryTerms', 'Delivery terms', { placeholder: '—', style: { fontSize: 13.5 } })}
    </td>
    <td>
      {date('estimatedDeliveryDate', 'Estimated delivery date')}
      <div className="mt-0.5 text-[10.5px]" style={{ color: 'var(--ink-3)' }}>{order.estimatedDeliveryDate ? 'manually set' : status.autoExpected ? `auto: ${fmtDate(status.autoExpected)}` : 'enter date & terms, or set manually'}</div>
      <div className="mt-2">
        <select className="editable max-w-full text-[12px]" aria-label="Delivery status" data-field="manualStatus" value={order.manualStatus || 'In Progress'} onChange={(event) => commit('manualStatus', event.target.value)}><Options options={manualStatuses} /></select>
        <div className="mt-1"><DeliveryStatus status={status.statusCategory} /></div>
        <Countdown order={order} status={status} />
        {(status.active || shipmentCount > 0) && <button className="btn btn-sm ship-btn" type="button" title="Move to the shipments report · تحويل لتقرير الشحنات" onClick={() => makeShipment(order)}>🚢 {shipmentCount ? 'شحنة أخرى' : 'تحويل للشحن'} · Ready to ship</button>}
        {shipmentCount > 0 && <button className="ship-link" type="button" onClick={viewShipments}>→ {shipmentCount} في تقرير الشحنات · in shipments</button>}
      </div>
    </td>
    <td>
      {date('lastFollowupDate', 'Last follow-up date')}
      <div className="mt-0.5 text-[10.5px]" style={{ color: status.followupDue || status.daysSinceContact === null ? 'var(--critical)' : 'var(--ink-3)' }}>{status.daysSinceContact === null ? 'never contacted' : `${status.daysSinceContact}d since contact`}</div>
      <div className="mt-2 flex flex-col items-stretch gap-1.5">
        <button className={`btn btn-sm ${status.followupDue ? 'btn-accent' : ''}`} type="button" disabled={!status.active} onClick={() => followUp(order)}>{status.followupDue ? 'Follow-up Due' : 'Send Follow-up'}</button>
        <button className="btn btn-sm btn-ghost" type="button" style={{ color: 'var(--critical)' }} onClick={() => remove(order)}>🗑 Delete row · حذف</button>
      </div>
    </td>
  </tr>;
}

export function OrderTable({ scope, rows, rates, filters, setFilters, projects, project, shipments, canWrite = true, add, remove, makeShipment, viewShipments, update, followUp }) {
  const { p } = useProcT();
  const [limit, setLimit] = useState(pageSize);
  const moreRow = useRef(null);
  const suppliers = [...new Set(scope.map((order) => order.supplierName?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const supplierRows = filterOrders(scope, { ...filters, supplier: '' });
  const statusRows = filterOrders(scope, { ...filters, statuses: [] });
  const sorted = [...rows].sort((a, b) => Number(derivePO(b).followupDue) - Number(derivePO(a).followupDue) || (a.poNumber || '').localeCompare(b.poNumber || ''));
  const totals = rows.reduce((result, order) => {
    const payment = derivePayments(order);
    const sar = (value) => toSAR(value, poCur(order), rates);
    return { total: result.total + sar(payment.total), paid: result.paid + sar(payment.paid), remaining: result.remaining + sar(payment.remaining) };
  }, { total: 0, paid: 0, remaining: 0 });
  useEffect(() => {
    const element = moreRow.current;
    if (!element || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([record]) => {
      if (record.isIntersecting) { observer.disconnect(); setLimit((count) => count + pageSize); }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [limit, sorted.length]);
  function filter(field, value) {
    setLimit(pageSize);
    setFilters((current) => ({ ...current, [field]: value }));
  }
  return <>
    <section className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <input id="searchBox" type="search" aria-label={p('Search purchase orders', 'بحث في أوامر الشراء')} placeholder={p('Search PO #, supplier, description…', 'ابحث برقم الأمر، المورد، الوصف…')} className="w-64 rounded-lg border px-3 py-2 text-[13.5px]" style={{ borderColor: 'var(--line-strong)', background: 'var(--surface)', color: 'var(--ink)' }} value={filters.search} onChange={(event) => filter('search', event.target.value)} />
        <select id="supplierFilter" className={`supsel${filters.supplier ? ' on' : ''}`} aria-label={p('Filter by supplier', 'تصفية حسب المورد')} value={filters.supplier} onChange={(event) => filter('supplier', event.target.value)}>
          <option value="">{p(`All suppliers (${suppliers.length})`, `كل الموردين (${suppliers.length})`)}</option>
          {suppliers.map((name) => <option key={name} value={name}>{name} ({supplierRows.filter((order) => order.supplierName?.trim() === name).length})</option>)}
        </select>
        <div className="flex flex-wrap items-center gap-1">
          <button className={`fchip${filters.statuses.length ? '' : ' on'}`} type="button" onClick={() => filter('statuses', [])}>{p('All', 'الكل')}</button>
          {STATUS_OPTS.map(([status, ar]) => {
            const on = filters.statuses.includes(status);
            return <button className={`fchip${on ? ' on' : ''}`} key={status} type="button" title={p(ar, status)} aria-pressed={on} onClick={() => filter('statuses', on ? filters.statuses.filter((name) => name !== status) : [...filters.statuses, status])}>
              <span className="box">{on ? '✓' : ''}</span>{p(status, ar)}<span className="cnt">{statusRows.filter((order) => derivePO(order).statusCategory === status).length}</span>
            </button>;
          })}
        </div>
        {(filters.search || filters.supplier || filters.statuses.length > 0) && <button type="button" className="btn btn-sm btn-ghost" style={{ color: 'var(--critical)' }} onClick={() => { setLimit(pageSize); setFilters({ search: '', supplier: '', statuses: [] }); }}>✕ {p('Clear filters', 'مسح التصفية')}</button>}
      </div>
      {canWrite && <button className="btn btn-accent" id="btnAddPO" type="button" onClick={add}>{p('+ Add Purchase Order', '+ إضافة أمر شراء')}</button>}
    </section>
    <section className="card overflow-hidden">
      <div className="scrollbar-thin overflow-x-auto" style={{ maxHeight: '78vh' }}>
        <table className="ptable"><colgroup>{columns.map(([title, , width]) => <col key={title} style={{ width: `${width}%` }} />)}</colgroup>
          <thead><tr>{columns.map(([title, ar, , right]) => <th key={title} scope="col" className={right ? 'text-right' : undefined}>{p(title, ar)}</th>)}</tr></thead>
          <tbody id="poTableBody">
            {sorted.slice(0, limit).map((order) => <OrderRow key={order.id} order={order} projectName={project ? '' : projects.find(({ id }) => id === order.projectId)?.name}
              shipmentCount={shipments.filter((shipment) => shipment.poId === order.id).length} update={update} remove={remove} makeShipment={makeShipment} viewShipments={viewShipments} followUp={followUp} />)}
            {sorted.length > limit && <tr ref={moreRow}><td colSpan={10} className="p-4 text-center"><button className="btn btn-accent" type="button" onClick={() => setLimit(limit + pageSize)}>⬇ {p(`Show ${Math.min(pageSize, sorted.length - limit)} more`, `عرض ${Math.min(pageSize, sorted.length - limit)} إضافية`)}</button>{' '}<button className="btn btn-ghost" type="button" onClick={() => setLimit(sorted.length)}>{p(`Show all ${sorted.length}`, `عرض الكل (${sorted.length})`)}</button></td></tr>}
          </tbody>
        </table>
      </div>
      {!sorted.length && <div className="p-10 text-center" style={{ color: 'var(--ink-3)' }}>
        <div className="mb-1 text-[15px] font-medium" style={{ color: 'var(--ink-2)' }}>{scope.length ? p('No purchase orders match these filters', 'لا توجد أوامر شراء مطابقة للتصفية') : p('No purchase orders yet', 'لا توجد أوامر شراء بعد')}</div>
        <div className="mb-3 text-[13px]">{scope.length ? p('Clear filters to see more results.', 'امسح التصفية لعرض نتائج أكثر.') : p('Add one with “+ Add Purchase Order”, or import a CSV.', 'أضف أمر شراء جديد أو استورد ملف CSV.')}</div>
        {scope.length ? (
          <button type="button" className="btn btn-sm" onClick={() => { setLimit(pageSize); setFilters({ search: '', supplier: '', statuses: [] }); }}>✕ {p('Clear filters', 'مسح التصفية')}</button>
        ) : canWrite ? (
          <button type="button" className="btn btn-sm btn-accent" onClick={add}>{p('+ Add Purchase Order', '+ إضافة أمر شراء')}</button>
        ) : null}
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-1 border-t px-4 py-2.5 text-[12px]" style={{ borderColor: 'var(--line)', color: 'var(--ink-3)' }}>
        <span>{p(
          <><b>{rows.length}</b> PO{rows.length === 1 ? '' : 's'} shown · Total <b className="num">{fmtSAR(totals.total)}</b> · Paid <b className="num">{fmtSAR(totals.paid)}</b> · Remaining <b className="num">{fmtSAR(totals.remaining)}</b> SAR</>,
          <>عرض <b>{rows.length}</b> أمر شراء · الإجمالي <b className="num">{fmtSAR(totals.total)}</b> · المدفوع <b className="num">{fmtSAR(totals.paid)}</b> · المتبقي <b className="num">{fmtSAR(totals.remaining)}</b> ريال</>
        )}</span>
        <span>{p('Click any cell to edit · changes save automatically', 'انقر على أي خلية للتعديل · الحفظ تلقائي')}</span>
      </div>
    </section>
  </>;
}
