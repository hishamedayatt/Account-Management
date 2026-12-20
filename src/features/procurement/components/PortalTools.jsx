import { useEffect, useState } from 'react';
import { downloadFile } from '@/lib/download';
import { DEFAULT_FX, derivePO, fmtDate } from '../model';
import { Dialog, Input } from './Controls';
import { mailto, validRecipients } from '../recipientEmail';
import { useFormValidation } from '@/components/FormErrors';
import { exchangeRatesForm, procurementProjectForm } from '../formSchemas';
import { useProcT } from '../i18n';

const border = { borderColor: 'var(--line)' };
const muted = { color: 'var(--ink-3)' };

export function ProjectForm({ project, close, save }) {
  const { lang } = useProcT();
  const { feedback, validate } = useFormValidation(procurementProjectForm, lang);
  return <Dialog title={project ? 'Edit project · تعديل المشروع' : 'Add New Project'} close={close} bare>
    <form noValidate onSubmit={(event) => {
      event.preventDefault();
      const values = validate(Object.fromEntries(new FormData(event.currentTarget)));
      if (values) save({ ...project, ...values });
    }}>
      <div className="flex flex-col gap-4 p-5">
        <Input name="name" label="Project Name" placeholder="e.g. Riyadh Metro Depot STP" defaultValue={project?.name} feedback={feedback('name')} required />
        <Input name="code" label="Project Code" placeholder="e.g. WP-26-011" defaultValue={project?.code} feedback={feedback('code')} />
      </div>
      <div className="flex justify-end gap-2 border-t p-5" style={border}><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn btn-accent">{project ? 'Save Project' : 'Create Project'}</button></div>
    </form>
  </Dialog>;
}

export function ExchangeRates({ rates, close, save }) {
  const { lang } = useProcT();
  const [draft, setDraft] = useState(rates);
  const { feedback, validate } = useFormValidation(exchangeRatesForm, lang);
  return <Dialog title="Exchange Rates · أسعار الصرف" close={close} maxWidth={460} bare>
    <form noValidate onSubmit={(event) => {
      event.preventDefault();
      const values = validate(Object.fromEntries(new FormData(event.currentTarget)));
      if (values) save({ SAR: 1, ...values });
    }}>
      <p className="px-5 pt-4 text-[12.5px]" style={muted}>How many SAR equal 1 unit of each currency. Used only to add up the KPI totals in SAR — each PO keeps its own amounts in its own currency.</p>
      <div className="grid grid-cols-2 gap-4 p-5">
        {['USD', 'EUR', 'AED'].map((currency) => <Input key={currency} name={currency} label={`1 ${currency} = ? SAR`} type="number" min="0.000001" step="any" value={draft[currency]} onChange={(event) => setDraft({ ...draft, [currency]: event.target.value })} feedback={feedback(currency)} required />)}
        <Input label="1 SAR" value="1 (base)" disabled />
      </div>
      <div className="flex flex-wrap justify-between gap-2 border-t p-5" style={border}>
        <button type="button" className="btn" onClick={() => setDraft(DEFAULT_FX)}>Reset defaults</button>
        <div className="flex gap-2"><button type="button" className="btn" onClick={close}>Cancel</button><button type="submit" className="btn btn-accent">Save Rates</button></div>
      </div>
    </form>
  </Dialog>;
}


async function copyText(text, notify) {
  try { await navigator.clipboard.writeText(text); notify('Email text copied · تم النسخ'); }
  catch { notify('Copy unavailable. Select and copy the text manually.'); }
}

function followUpText(orders, projects) {
  const first = orders[0];
  const ids = orders.map(({ poNumber }) => poNumber || '—').join(', ');
  const supplier = first.supplierName || 'Supplier';
  const lines = orders.map((order) => {
    const project = projects.find(({ id }) => id === order.projectId);
    return `• ${order.poNumber} — ${order.description || ''}${project ? ` · ${project.name}` : ''} · ${fmtDate(derivePO(order).expected) || '—'}`;
  });
  return {
    subject: `PO Status Update Request / طلب تحديث حالة أمر الشراء — ${ids}`,
    body: [
      `Dear ${supplier} team,`, '', 'Please provide an update on shipment or production progress and confirm the expected delivery date for the following purchase orders:', '',
      ...lines, '', 'If shipped, please share the tracking or shipping documents.', '', 'Best regards,', 'Procurement Team, Washnah', '', '─────────────────────', '',
      `عزيزي فريق ${supplier}،`, '', 'نرجو تزويدنا بآخر تحديث لحالة الشحن أو التصنيع وتأكيد تاريخ التسليم المتوقع لأوامر الشراء التالية:', '',
      ...lines, '', 'في حال تم الشحن، نرجو مشاركة المستندات أو رقم التتبع.', '', 'مع أطيب التحيات،', 'فريق المشتريات - وشنة',
    ].join('\n'),
  };
}

function SingleFollowUp({ order, projects, close, recordContact, notify }) {
  const initial = followUpText([order], projects);
  const [subject, setSubject] = useState(initial.subject);
  const [body, setBody] = useState(initial.body);
  return <Dialog title="Follow-Up Email" close={close} maxWidth={680} bare>
    <div className="flex flex-col gap-3 p-5">
      <p className="text-[12.5px]" style={muted}>To: {order.supplierEmail || 'No supplier email'} · {order.supplierName}</p>
      <Input label="Subject" value={subject} onChange={(event) => setSubject(event.target.value)} />
      <div className="field"><label htmlFor="follow-up-email-body">Message (English + Arabic)</label>
        <textarea id="follow-up-email-body" className="email-box" rows={10} value={body} onChange={(event) => setBody(event.target.value)} /></div>
    </div>
    <div className="flex flex-wrap justify-end gap-2 border-t p-5" style={border}>
      <button className="btn" type="button" onClick={close}>Close</button>
      <button className="btn" type="button" onClick={() => copyText(`${subject}\n\n${body}`, notify)}>Copy Text</button>
      {validRecipients(order.supplierEmail) && <a className="btn btn-accent" href={mailto(order.supplierEmail, subject, body)}>Open in Mail App</a>}
      <button className="btn" type="button" onClick={() => recordContact([order.id])}>Mark as Sent (manual)</button>
    </div>
  </Dialog>;
}

function SupplierEmailField({ group, saveEmail }) {
  const [value, setValue] = useState(group.email);
  useEffect(() => { setValue(group.email); }, [group.email]);
  return <input type="email" className="fu-email mt-1" aria-label={`Email for ${group.name}`} value={value} placeholder="supplier@company.com"
    title="Fix the address here — it is saved to all of this supplier's listed POs"
    onChange={(event) => setValue(event.target.value)} onBlur={() => { if (value.trim() !== group.email) saveEmail(group.orders.map(({ id }) => id), value.trim()); }} />;
}

function BulkFollowUps({ orders, projects, close, recordContact, saveEmail }) {
  const [cc, setCc] = useState('');
  const [selection, setSelection] = useState({});
  const groups = new Map();
  for (const order of orders) {
    const name = order.supplierName?.trim() || '(no supplier name)';
    const email = order.supplierEmail?.trim() || '';
    const key = `${name}|${email}`.toLowerCase();
    if (!groups.has(key)) groups.set(key, { key, name, email, orders: [], valid: validRecipients(email) });
    groups.get(key).orders.push(order);
  }
  const listed = [...groups.values()].sort((a, b) => Number(b.valid) - Number(a.valid) || b.orders.length - a.orders.length || a.name.localeCompare(b.name));
  const ready = listed.filter(({ valid }) => valid);
  const checked = ready.filter(({ key }) => selection[key] !== false);
  const selectAll = checked.length === ready.length && ready.length > 0;
  const ccValid = !cc.trim() || validRecipients(cc);
  return <Dialog title="Supplier Follow-ups · متابعة الموردين" close={close} maxWidth={820} bare>
    <div className="flex flex-col gap-3 p-5">
      <p className="text-[12.5px]" style={muted}>Every open PO not contacted for 15+ days is due. Prepare one bilingual email per supplier, then record the date after sending it from your mail app.</p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-[1_1_240px]"><Input label="CC (optional) · نسخة إلى" placeholder="procurement@yourcompany.com, pm@…" value={cc} onChange={(event) => setCc(event.target.value)} /></div>
        <div className="pb-2 text-[12.5px]" style={muted}>{orders.length} open purchase orders</div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-1.5 text-[13px]"><input type="checkbox" checked={selectAll} disabled={!ready.length} onChange={(event) => setSelection(Object.fromEntries(ready.map(({ key }) => [key, event.target.checked])))} /> Select all sendable · تحديد الكل</label>
        <span className="text-[12.5px]" style={{ color: 'var(--ink-2)' }}>{listed.length} suppliers due · {ready.length} with a valid email · {listed.length - ready.length} need an email first</span>
      </div>
      <div className="fu-list">
        {listed.map((group) => {
          const { key, name, email, orders: groupOrders, valid } = group;
          const { subject, body } = followUpText(groupOrders, projects);
          return <div className={`fu-item${valid ? '' : ' skip'}`} key={groupOrders[0].id}>
            <input type="checkbox" className="fu-chk" aria-label={`Select ${name}`} checked={valid && selection[key] !== false} disabled={!valid} onChange={(event) => setSelection({ ...selection, [key]: event.target.checked })} />
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2"><b>{name}</b><span className={`pill ${valid ? 'good' : email ? 'amber' : 'critical'}`}>{valid ? 'ready · جاهز' : email ? 'check email · تحقق من البريد' : 'no email · لا يوجد بريد'}</span></div>
              <SupplierEmailField group={group} saveEmail={saveEmail} />
              <div className="fu-pos">{groupOrders.length} PO{groupOrders.length === 1 ? '' : 's'}: {groupOrders.map(({ poNumber }) => poNumber || '?').join(', ')}</div>
              {valid && <div className="mt-2 flex flex-wrap gap-2">
                {ccValid && <a className="btn btn-sm btn-accent" href={mailto(email, subject, body, cc.trim())}>Open in Mail App</a>}
                <button className="btn btn-sm" type="button" onClick={() => downloadFile('supplier-follow-up.txt', `${subject}\n\n${body}`)}>Download draft</button>
                <button className="btn btn-sm" type="button" onClick={() => recordContact(groupOrders.map(({ id }) => id))}>Mark as Sent</button>
              </div>}
            </div>
          </div>;
        })}
        {!listed.length && <p className="p-5 text-center" style={muted}>No follow-ups due right now — every open PO was contacted within the last 15 days.</p>}
      </div>
    </div>
    <div className="flex flex-wrap justify-end gap-2 border-t p-5" style={border}>
      <button className="btn" type="button" onClick={close}>Close</button>
      <button className="btn btn-accent" type="button" disabled={!checked.length} onClick={() => recordContact(checked.flatMap((group) => group.orders.map(({ id }) => id)))}>Mark {checked.length} selected as sent · تسجيل الإرسال</button>
    </div>
  </Dialog>;
}

export function FollowUps({ order, ...props }) {
  return order ? <SingleFollowUp order={order} {...props} /> : <BulkFollowUps {...props} />;
}

export function HelpDialog({ close }) {
  return <Dialog title="Setup & Data Persistence" close={close} maxWidth={680} bare>
    <div className="flex flex-col gap-4 p-5 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>
      <section><h4 className="mb-1 font-semibold">This page saves your data</h4>Edits, projects, shipments and follow-up dates are saved to the portal database.</section>
      <section><h4 className="mb-1 font-semibold">Payments &amp; Remaining Balance</h4>Mark the advance and up to six subsequent payments as paid. <b>Remaining = Total − Advance (if paid) − payments marked Paid.</b> Unpaid amounts past their due date are flagged.</section>
      <section><h4 className="mb-1 font-semibold">PO Currency · عملة أمر الشراء</h4>Each PO keeps its own currency. Portfolio totals use the SAR equivalent from <b>Exchange Rates</b>.</section>
      <section><h4 className="mb-1 font-semibold">Estimated Delivery Date</h4>Advance/PO Date and Delivery Terms determine the calculated date. Enter a manual date to override it and clear that field to use the calculated date again.</section>
      <section><h4 className="mb-1 font-semibold">Excel / CSV round-trip</h4>Export the current filtered list and use the same headers to import rows. CSV files open in Excel.</section>
    </div>
    <div className="flex justify-end border-t p-5" style={border}><button type="button" className="btn btn-accent" onClick={close}>Got it</button></div>
  </Dialog>;
}

const installTabs = [
  ['desktop', '🖥 تطبيق سطح المكتب', ['افتح هذه البوابة على الكمبيوتر.', 'اختر Install app من قائمة المتصفح، ثم ثبّت التطبيق في شريط المهام.']],
  ['chrome', '🌐 Chrome / Edge', ['افتح البوابة في Chrome أو Microsoft Edge.', 'من قائمة المتصفح اختر Install app أو Apps → Install this site as an app.']],
  ['iphone', '🍎 iPhone', ['افتح البوابة في Safari.', 'اضغط زر المشاركة ثم Add to Home Screen · إضافة إلى الشاشة الرئيسية.']],
  ['android', '🤖 Android', ['افتح البوابة في Chrome.', 'اختر Add to Home screen · إضافة إلى الشاشة الرئيسية.']],
];

export function InstallDialog({ close, installEvent, onInstall, notify }) {
  const [tab, setTab] = useState(() => /iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'iphone' : /Android/i.test(navigator.userAgent) ? 'android' : 'desktop');
  const url = new URL('/procurement', window.location.origin).href;
  return <Dialog title="📲 تثبيت البوابة كتطبيق" close={close} maxWidth={620} bare>
    <div className="ins-wrap p-5">
      <div className="ins-status go">{installEvent ? <button type="button" className="ins-big" onClick={onInstall}>🖥 تثبيت الآن · Install now</button> : 'أنت تفتح البوابة من المتصفح. اختر جهازك لعرض خطوات التثبيت.'}</div>
      <div className="ins-tabs">{installTabs.map(([id, name]) => <button className={tab === id ? 'on' : undefined} key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div>
      <ol className="ins-steps">{installTabs.find(([id]) => id === tab)[2].map((step) => <li key={step}>{step}</li>)}</ol>
      <div className="mt-2 text-[12.5px]" style={muted}>رابط البوابة:</div>
      <div className="ins-link"><input value={url} readOnly aria-label="Portal link" /><button className="btn" type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(url); notify('تم نسخ الرابط · Link copied'); } catch { notify('Select the link to copy it.'); }
      }}>نسخ · Copy</button></div>
    </div>
    <div className="flex justify-end border-t p-4" style={border}><button className="btn btn-accent" type="button" onClick={close}>إغلاق · Close</button></div>
  </Dialog>;
}
