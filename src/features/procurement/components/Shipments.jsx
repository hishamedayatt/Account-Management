import { Fragment, useEffect, useState } from 'react';
import { downloadCsv, makeCsv } from '@/lib/download';
import { daysBetween, derivePO, deriveShip, fmtDate, parseDateInput, SH, SH_DOCS } from '../model';
import { Dialog, Input, Select } from './Controls';
import { useProcT } from '../i18n';
import { FieldError, invalidField, useFormValidation } from '@/components/FormErrors';
import { shipmentForm } from '../formSchemas';

const columns = [
  ['PO · Supplier · Item', 'أمر الشراء · المورد', 13], ['Origin · Mode', 'المصدر · وسيلة النقل', 9.5],
  ['Shipment No.', 'رقم الشحنة · البوليصة', 9], ['Dispatch date', 'تاريخ تحرك الشحنة', 8],
  ['ETA', 'تاريخ الوصول المتوقع', 9], ['Documents', 'المستندات ومطابقتها', 14],
  ['Customs', 'التخليص الجمركي', 9], ['SABER', 'حالة سابر', 9.5],
  ['Site arrival', 'الوصول للموقع', 10], ['Notes', 'ملاحظات', 9],
];
const completed = (shipment) => SH_DOCS.filter(([key]) => shipment.docs?.[key]);

export function ShipmentForm({ order, orders, close, save }) {
  const { lang } = useProcT();
  const activeOrders = orders.filter((item) => derivePO(item).active).sort((a, b) => (a.poNumber || '').localeCompare(b.poNumber || ''));
  const { feedback, validate } = useFormValidation(shipmentForm.refine(values =>
    (order ? [order] : activeOrders).some(item => item.id === values.poId),
  { path: ['poId'], error: 'purchaseOrder' }), lang);
  const [draft, setDraft] = useState({
    poId: order?.id || activeOrders[0]?.id || '', origin: 'International', mode: 'Sea',
  });
  const change = (patch) => setDraft((current) => ({ ...current, ...patch }));
  const field = (key) => ({ value: draft[key] || '', onChange: (event) => change({ [key]: event.target.value }), feedback: feedback(key) });

  function submit(event) {
    event.preventDefault();
    const values = validate(draft);
    if (!values) return;
    const linked = order || activeOrders.find((item) => item.id === values.poId);
    save({
      ...draft, projectId: linked.projectId, poNumber: linked.poNumber, supplierName: linked.supplierName, description: linked.description,
      docs: {}, docsMatch: 'Pending', customsStatus: draft.origin === 'Local' ? 'N/A' : 'Not Started',
      saberStatus: 'Not Applied', siteStatus: draft.dispatchDate ? 'In Transit' : 'Ready',
    });
  }
  return <Dialog title="🚢 تحويل للشحن · Ready to ship" close={close} bare>
    <form noValidate onSubmit={submit}>
      <div className="grid grid-cols-2 gap-4 p-5">
        {order ? <div className="col-span-2 text-[12.5px]" style={{ color: 'var(--ink-3)' }} {...invalidField(feedback('poId'))}>
          <p>PO {order.poNumber} · {order.supplierName}{order.description && ` · ${order.description}`}</p>
          <FieldError feedback={feedback('poId')} />
        </div> :
          <Select span label="Purchase order · أمر الشراء" options={activeOrders.length ? activeOrders.map((item) => [item.id, `${item.poNumber} · ${item.supplierName}`]) : [[ '', 'لا توجد أوامر شراء نشطة · no active POs' ]]} {...field('poId')} required />}
        <Select label="Origin · مصدر الشحنة" options={SH.origin} feedback={feedback('origin')} value={draft.origin} onChange={(event) => {
          const origin = event.target.value;
          const mode = origin === 'Local' && draft.mode === 'Sea' ? 'Land' : origin === 'International' && draft.mode === 'Land' ? 'Sea' : draft.mode;
          change({ origin, mode });
        }} />
        <Select label="Mode · وسيلة النقل" options={SH.mode} {...field('mode')} />
        <Input label="Country / city of origin · بلد/مدينة الشحن" placeholder="e.g. Turkey · تركيا" {...field('originCountry')} />
        <Input label="Shipment No. · رقم الشحنة" placeholder="SHP-…" {...field('shipmentNo')} />
        <Input label="B/L · AWB · Waybill No. · رقم البوليصة" {...field('blNo')} span />
        <Input label="Dispatch date · تاريخ تحرك الشحنة" type="date" {...field('dispatchDate')} />
        <Input label="ETA · تاريخ الوصول المتوقع" type="date" {...field('eta')} />
      </div>
      <div className="flex justify-end gap-2 border-t p-5" style={{ borderColor: 'var(--line)' }}>
        <button type="button" className="btn" onClick={close}>Cancel · إلغاء</button>
        <button type="submit" className="btn btn-accent">🚢 تحويل · Add to shipments</button>
      </div>
    </form>
  </Dialog>;
}

const chips = [
  ['all', 'إجمالي الشحنات · Total', () => true],
  ['sea', '🚢 بحري · Sea', ({ shipment }) => shipment.mode === 'Sea', 'inf'],
  ['air', '✈️ جوي · Air', ({ shipment }) => shipment.mode === 'Air', 'inf'],
  ['land', '🚚 بري · Land', ({ shipment }) => shipment.mode === 'Land', 'inf'],
  ['transit', 'لم تصل الموقع · Not yet on site', ({ arrived }) => !arrived, 'inf'],
  ['late', 'متأخرة عن الموعد · Past ETA', ({ late }) => late, 'crit'],
  ['customs', 'بانتظار التخليص · Awaiting customs', ({ customsPending }) => customsPending, 'amb'],
  ['saber', 'سابر غير مكتمل · SABER pending', ({ saberPending }) => saberPending, 'amb'],
  ['docs', 'مستندات غير مطابقة · Docs issues', ({ docsIssue }) => docsIssue, 'crit'],
  ['arrived', 'وصلت الموقع · On site', ({ arrived }) => arrived, 'gd'],
];

function TextCell({ label, value, submit, rows, ...props }) {
  const [draft, setDraft] = useState(value || '');
  useEffect(() => { setDraft(value || ''); }, [value]);
  const fields = {
    'aria-label': label, value: draft, onChange: (event) => setDraft(event.target.value),
    onBlur: () => { if (draft !== (value || '')) submit(draft); }, ...props,
  };
  return rows ? <textarea rows={rows} {...fields} /> : <input type="text" {...fields} />;
}

function ShipmentRow({ item, projectName, update, remove }) {
  const { shipment: row, arrived, daysToEta } = item;
  const { id } = row;
  const eta = parseDateInput(row.eta), dispatch = parseDateInput(row.dispatchDate);
  const mode = row.mode || 'Sea';
  const text = (field, label, props) => <TextCell label={label} value={row[field]} data-sf={field} submit={(value) => update(id, { [field]: value })} {...props} />;
  const select = (field, label, list, fallback) => {
    const value = row[field] || fallback;
    return <select aria-label={label} data-sf={field} className={list.find(([key]) => key === value)?.[2]} value={value} onChange={(event) => {
      const next = event.target.value;
      update(id, (current) => {
        const patch = { [field]: next };
        if (field === 'origin' && next === 'Local') patch.customsStatus = 'N/A';
        if (field === 'origin' && next === 'International' && current.customsStatus === 'N/A') patch.customsStatus = 'Not Started';
        return patch;
      });
    }}>{list.map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select>;
  };
  const date = (field, label) => <input type="date" aria-label={label} data-sf={field} value={row[field] || ''} onChange={(event) => {
    const value = event.target.value;
    update(id, (current) => ({
      [field]: value,
      ...(field === 'dispatchDate' && value && (!current.siteStatus || current.siteStatus === 'Ready') ? { siteStatus: 'In Transit' } : {}),
    }));
  }} />;
  return <tr>
    <td><div className="num font-semibold">{row.poNumber || '—'}</div><div className="text-[13px] font-semibold">{row.supplierName}</div><div className="text-[12.5px] italic" style={{ color: 'var(--ink-2)' }}>{row.description}</div>{projectName && <div className="mt-0.5 text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>{projectName}</div>}</td>
    <td>{select('origin', 'Origin', SH.origin, 'International')}{text('originCountry', 'Country', { className: 'mt-1', placeholder: 'البلد/المدينة · Country' })}<div className="lbl">وسيلة النقل · Mode</div>{select('mode', 'Mode', SH.mode, 'Sea')}</td>
    <td><div className="lbl">رقم الشحنة · Shipment</div>{text('shipmentNo', 'Shipment number', { className: 'num', placeholder: '—' })}<div className="lbl">{mode === 'Air' ? 'AWB' : mode === 'Land' ? 'Waybill · بوليصة' : 'B/L · بوليصة'}</div>{text('blNo', 'B/L, AWB or waybill', { className: 'num', placeholder: '—' })}</td>
    <td>{date('dispatchDate', 'Dispatch date')}{dispatch && eta && <div className="eta-note ok">مدة النقل {daysBetween(eta, dispatch)} يوم · {daysBetween(eta, dispatch)}d transit</div>}</td>
    <td>{date('eta', 'ETA')}{arrived ? <div className="eta-note done">✓ وصلت · Arrived {fmtDate(parseDateInput(row.siteArrivalDate))}</div> :
      daysToEta === null ? <div className="eta-note ok">— أدخل التاريخ · set ETA</div> :
      daysToEta < 0 ? <div className="eta-note late">⚠ متأخرة {-daysToEta} يوم · {-daysToEta}d late</div> :
      daysToEta === 0 ? <div className="eta-note soon">اليوم · Today</div> : <div className={`eta-note ${daysToEta <= 7 ? 'soon' : 'ok'}`}>بعد {daysToEta} يوم · in {daysToEta}d</div>}</td>
    <td>
      <div className="docchips">{SH_DOCS.map(([key, label]) => <button key={key} className={`docchip${row.docs?.[key] ? ' on' : ''}`} type="button" aria-pressed={Boolean(row.docs?.[key])} title="Received? · تم الاستلام؟"
        onClick={() => update(id, (current) => ({ docs: { ...current.docs, [key]: !current.docs?.[key] } }))}>{row.docs?.[key] ? '✓ ' : ''}{label}</button>)}</div>
      <div className="lbl">المستلم {completed(row).length}/{SH_DOCS.length} · المطابقة للاحتياج</div>{select('docsMatch', 'Documents match', SH.docsMatch, 'Pending')}
      {text('docsNote', 'Document discrepancies', { className: 'mt-1', rows: 2, placeholder: 'ملاحظات عدم المطابقة · discrepancies' })}
    </td>
    <td>{select('customsStatus', 'Customs status', SH.customs, row.origin === 'Local' ? 'N/A' : 'Not Started')}</td>
    <td>{select('saberStatus', 'SABER status', SH.saber, 'Not Applied')}</td>
    <td>{select('siteStatus', 'Site status', SH.site, 'Ready')}<div className="lbl">تاريخ الوصول الفعلي · Actual</div>{date('siteArrivalDate', 'Site arrival date')}</td>
    <td>{text('notes', 'Shipment notes', { rows: 3, placeholder: 'ملاحظة… · note' })}<button className="ship-del" type="button" onClick={() => remove(row)}>🗑 حذف · Delete</button></td>
  </tr>;
}

export function Shipments({ shipments, projects, project, canWrite = true, add, update, remove }) {
  const [search, setSearch] = useState('');
  const [origin, setOrigin] = useState('');
  const [mode, setMode] = useState('');
  const [quick, setQuick] = useState('all');
  const term = search.trim().toLowerCase();
  const filtered = shipments.map((shipment) => ({ shipment, ...deriveShip(shipment) })).filter(({ shipment }) =>
    (!origin || (shipment.origin || 'International') === origin) && (!mode || shipment.mode === mode) &&
    (!term || [shipment.shipmentNo, shipment.blNo, shipment.supplierName, shipment.poNumber, shipment.description, shipment.originCountry, shipment.notes].join(' ').toLowerCase().includes(term)));
  const shown = filtered.filter(chips.find(([key]) => key === quick)[2]);
  const projectName = (id) => projects.find((item) => item.id === id)?.name || 'Project';
  const ids = [...new Set(shown.map(({ shipment }) => shipment.projectId))].sort((a, b) => projects.findIndex(({ id }) => id === a) - projects.findIndex(({ id }) => id === b));
  const { p } = useProcT();
  const localCount = filtered.filter(({ shipment }) => shipment.origin === 'Local').length;

  function exportShipments() {
    downloadCsv('shipments.csv', makeCsv([
      ['Project', 'PO Number', 'Supplier', 'Description', 'Origin', 'Country/City', 'Mode', 'Shipment No', 'B/L-AWB', 'Dispatch Date', 'ETA', 'Docs Received', 'Docs Match', 'Docs Note', 'Customs Status', 'SABER Status', 'Site Status', 'Site Arrival Date', 'Notes'],
      ...shown.map(({ shipment: row }) => [projectName(row.projectId), row.poNumber, row.supplierName, row.description, row.origin, row.originCountry, row.mode, row.shipmentNo, row.blNo, row.dispatchDate, row.eta, completed(row).map(([, label]) => label).join(' | '), row.docsMatch, row.docsNote, row.customsStatus, row.saberStatus, row.siteStatus, row.siteArrivalDate, row.notes]),
    ]));
  }

  return <>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="text-[20px] font-semibold">{p('Shipments Ready to Ship', 'تقرير الشحنات الجاهزة للشحن')}</h2>
        <div className="mt-1 text-[12.5px]" style={{ color: 'var(--ink-3)' }}>{project ? `${project.name}${project.code ? ` (${project.code})` : ''} · ${p('Grouped by origin', 'مصنفة حسب مصدر الشحنة')}` : p('All projects, grouped by project and origin', 'كل المشاريع مصنفة حسب المشروع ثم مصدر الشحنة')}</div></div>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-sm" onClick={exportShipments}>⬇ CSV</button>{canWrite && <button type="button" className="btn btn-accent" id="btnAddShip" onClick={add}>{p('+ Add shipment', '+ تحويل أمر شراء للشحن')}</button>}</div>
    </div>
    <div className="sk-grid" id="shipKpis">
      {chips.map(([key, label, matches, tone]) => {
        const count = filtered.filter(matches).length;
        const [arPart, enPart] = label.split(' · ');
        return <button key={key} className={`sk ${count || ['sea', 'air', 'land', 'transit', 'arrived'].includes(key) ? tone || '' : ''}${quick === key ? ' on' : ''}`} type="button" aria-pressed={quick === key} onClick={() => setQuick(quick === key ? 'all' : key)}>
          <div className="l">{enPart ? p(enPart, arPart) : label}</div><div className="v num">{count}</div>{key === 'all' && <div className="s">{p(`🌍 ${filtered.length - localCount} International · 🇸🇦 ${localCount} Local`, `🌍 ${filtered.length - localCount} خارجي · 🇸🇦 ${localCount} محلي`)}</div>}
        </button>;
      })}
    </div>
    <div className="ship-bar">
      <div className="grp">
        <input type="search" aria-label={p('Search shipments', 'بحث في الشحنات')} placeholder={p('Search: shipment no., PO, supplier…', 'بحث: رقم الشحنة، أمر الشراء، المورد…')} value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="seg">{[[ '', p('All', 'الكل') ], ...SH.origin].map(([key, label]) => <button key={key} className={origin === key ? 'on' : undefined} type="button" aria-pressed={origin === key} onClick={() => setOrigin(key)}>{label}</button>)}</div>
        <select aria-label={p('Mode of transport', 'وسيلة النقل')} value={mode} onChange={(event) => setMode(event.target.value)}><option value="">{p('All modes', 'كل وسائل النقل')}</option>{SH.mode.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
      </div>
      {(search || origin || mode || quick !== 'all') && <button type="button" className="btn btn-sm btn-ghost" style={{ color: 'var(--critical)' }} onClick={() => { setSearch(''); setOrigin(''); setMode(''); setQuick('all'); }}>✕ {p('Clear', 'مسح الفلاتر')}</button>}
    </div>
    <section className="card overflow-hidden">
      <div className="scrollbar-thin overflow-x-auto" style={{ maxHeight: '78vh' }}><table className="stable">
        <colgroup>{columns.map(([label, , width]) => <col key={label} style={{ width: `${width}%` }} />)}</colgroup>
        <thead><tr>{columns.map(([label, ar]) => <th key={label}>{p(label, ar)}</th>)}</tr></thead>
        <tbody id="shipBody">{ids.map((id) => {
          const rows = shown.filter(({ shipment }) => shipment.projectId === id);
          const code = projects.find((item) => item.id === id)?.code;
          return <Fragment key={id}>
            <tr className="grp-proj"><td colSpan={10}>📁 {projectName(id)}{code && ` · ${code}`} — {rows.length} شحنة · shipment{rows.length === 1 ? '' : 's'}</td></tr>
            {[['International', '🌍 من خارج المملكة · International'], ['Local', '🇸🇦 من داخل المملكة · Local']].map(([originKey, label]) => {
              const group = rows.filter(({ shipment }) => (shipment.origin || 'International') === originKey).sort((a, b) => (a.shipment.eta || '9999').localeCompare(b.shipment.eta || '9999'));
              return group.length > 0 && <Fragment key={originKey}><tr className="grp-org"><td colSpan={10}>{label} — {group.length}</td></tr>
                {group.map((item) => <ShipmentRow key={item.shipment.id} item={item} projectName={project ? '' : code || projectName(id)} update={update} remove={remove} />)}
              </Fragment>;
            })}
          </Fragment>;
        })}</tbody>
      </table></div>
      {!shown.length && <div className="ship-empty">
        <div className="mb-1 text-[15px] font-medium" style={{ color: 'var(--ink-2)' }}>{shipments.length ? p('No shipments match the current filters', 'لا توجد شحنات مطابقة للتصفية الحالية') : p('No shipments yet', 'لا توجد شحنات بعد')}</div>
        <div className="mb-3 text-[13px]">{shipments.length ? p('Clear filters to see all shipments.', 'امسح التصفية لعرض كل الشحنات.') : p('Use “Ready to ship” on a purchase order or add one directly.', 'اضغط “🚢 تحويل للشحن” تحت أي أمر شراء أو أضف شحنة مباشرة.')}</div>
        {shipments.length ? (
          <button type="button" className="btn btn-sm" onClick={() => { setSearch(''); setOrigin(''); setMode(''); setQuick('all'); }}>✕ {p('Clear filters', 'مسح الفلاتر')}</button>
        ) : canWrite ? (
          <button type="button" className="btn btn-sm btn-accent" onClick={add}>{p('+ Add shipment', '+ تحويل أمر شراء للشحن')}</button>
        ) : null}
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-1 border-t px-4 py-2.5 text-[12px]" style={{ borderColor: 'var(--line)', color: 'var(--ink-3)' }}><span><b>{shown.length}</b> شحنة معروضة من {shipments.length} · shipments shown</span><span>Click any cell to edit · changes save automatically</span></div>
    </section>
  </>;
}
