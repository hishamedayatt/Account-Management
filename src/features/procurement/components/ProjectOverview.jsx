import { Fragment, useState } from 'react';
import { formatPercent } from '@/lib/formatters';
import { deliveryMonths, derivePayments, derivePO, fmtDate, fmtSAR, poCur, priceSavings, projectStats, todayUTC, toSAR } from '../model';
import { useProcT } from '../i18n';

const projectIcons = ['🏗️', '🏭', '💧', '🌊', '⚙️', '🔧'];
const projectColors = ['accent', 'info', 'good', 'amber', 'critical', 'ink-2'];
export const projectIcon = (index) => projectIcons[Math.max(0, index) % projectIcons.length];
export const projectColor = (index) => `var(--${projectColors[Math.max(0, index) % projectColors.length]})`;
export const percent = (number) => formatPercent(number, 1);
const shortMoney = (amount) => fmtSAR(amount).replace(/\.\d+$/, '');
const money = (amount) => `${fmtSAR(amount)} SAR`;

export function ProcurementLogo({ className = '' }) {
  return <img className={className} src="/brand/procurement-logo.jpg" alt="Washnah · وشنه" />;
}

export function DeliveryStatus({ status }) {
  const { dict } = useProcT();
  const tone = { Delivered: 'good', 'In Progress': 'info', Overdue: 'critical', Partial: 'amber' };
  const label = {
    Delivered: dict.statusDelivered,
    'In Progress': dict.statusInProgress,
    Overdue: dict.statusOverdue,
    Partial: dict.statusPartial,
    Cancelled: dict.statusCancelled,
    Pending: dict.statusPending,
  }[status] || status;
  return <span className={`pill ${tone[status] || 'muted'}`}><i className="dot" />{label}</span>;
}

function tileStats(orders, shipments, rates) {
  return {
    ...projectStats(orders, rates),
    active: orders.filter((order) => derivePO(order).active).length,
    overdue: orders.filter((order) => derivePO(order).statusCategory === 'Overdue').length,
    due: orders.filter((order) => derivePO(order).followupDue).length,
    shipping: shipments.filter(({ siteStatus }) => !['Arrived', 'Received'].includes(siteStatus)).length,
    late: shipments.filter(({ eta, siteStatus }) => eta && eta < todayUTC().toISOString().slice(0, 10) && !['Arrived', 'Received'].includes(siteStatus)).length,
  };
}

function ProjectTile({ title, code, icon, color, stats, open, all }) {
  const { dict } = useProcT();
  const hasBadges = stats.due > 0 || stats.shipping > 0 || stats.late > 0;
  return (
    <button className={`ptile${all ? ' all' : ''}`} type="button" style={{ '--pc': color }} onClick={open}>
      <div className="pt-head"><div className="pt-ico">{icon}</div></div>
      <div className="pt-name">{title}</div>
      {code ? <div className="pt-code num">{code}</div> : null}
      <div className="pt-desc">
        {shortMoney(stats.total)} SAR · {stats.count} PO{stats.count === 1 ? '' : 's'} · {dict.deliveredSummary(percent(stats.deliveredPct))}
      </div>
      <div className="pt-track" aria-label={dict.deliveredLabel}>
        <i style={{ width: `${Math.max(0, Math.min(100, stats.deliveredPct))}%`, background: 'var(--good)' }} />
      </div>
      <div className="pt-div" />
      <div className="pt-stats">
        <div className="pt-stat"><b className="num">{stats.active}</b><span>{dict.activePos}</span></div>
        <div className="pt-stat"><b className="num" style={stats.overdue ? { color: 'var(--critical)' } : undefined}>{stats.overdue}</b><span>{dict.overduePos}</span></div>
      </div>
      {hasBadges && (
        <div className="pt-chips">
          {stats.due > 0 && <span className="pt-chip amb">📧 {stats.due} {dict.followupChip}</span>}
          {stats.shipping > 0 && <span className="pt-chip inf">🚢 {stats.shipping} {dict.shippingChip}</span>}
          {stats.late > 0 && <span className="pt-chip crit">⏱ {stats.late} {dict.lateShipChip}</span>}
        </div>
      )}
      <div className="pt-cta">{dict.openProject}</div>
    </button>
  );
}

export function ProjectTiles({ projects, orders, shipments, rates, openProject, addProject }) {
  const { dict, p } = useProcT();
  const [query, setQuery] = useState('');
  const all = tileStats(orders, shipments, rates);
  const term = query.trim().toLowerCase();
  const visibleProjects = term
    ? projects.filter((project) => [project.name, project.code].some((v) => String(v || '').toLowerCase().includes(term)))
    : projects;
  return (
    <div id="homePage">
      <div className="home-head">
        <div className="wsh-home-logo"><div className="brand-logo"><ProcurementLogo /></div><div>
          <h2>{dict.projectsTitle}</h2>
          <div className="sub">{dict.projectsSub}</div>
        </div></div>
        <div className="flex flex-wrap items-center gap-4">
          {projects.length > 0 && (
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={p('Search projects', 'بحث في المشاريع')}
              placeholder={p('Search projects or codes…', 'ابحث عن مشروع أو كود…')}
              className="w-60 rounded-lg border px-3 py-2 text-[13.5px]"
              style={{ borderColor: 'var(--line-strong)', background: 'var(--surface)', color: 'var(--ink)' }}
            />
          )}
          <div className="home-sum">
            <div>{dict.totalPoValue}<b className="num">{shortMoney(all.total)} SAR</b></div>
            <div>{dict.activePos}<b className="num">{all.active}</b></div>
            <div>{dict.overduePos}<b className="num" style={{ color: all.overdue ? 'var(--critical)' : 'inherit' }}>{all.overdue}</b></div>
            <div>{dict.shippingCount}<b className="num">{all.shipping}</b></div>
          </div>
        </div>
      </div>
      <div className="ptiles" id="projTiles">
        {visibleProjects.map((project) => {
          const index = projects.findIndex((item) => item.id === project.id);
          return (
            <ProjectTile key={project.id} title={project.name || 'Project'} code={project.code} icon={projectIcon(index)} color={projectColor(index)}
              stats={tileStats(orders.filter((order) => order.projectId === project.id), shipments.filter((shipment) => shipment.projectId === project.id), rates)} open={() => openProject(project.id)} />
          );
        })}
        {!term && <ProjectTile title={dict.allProjects} code={dict.projectsCount(projects.length)} icon="📚" color="var(--ink-2)" stats={all} open={() => openProject('__all__')} all />}
        {addProject && !term && <button className="ptile add" id="tileAdd" type="button" onClick={addProject}><div className="pt-ico">＋</div>{dict.addProject}</button>}
      </div>
      {term && visibleProjects.length === 0 && (
        <div className="card mt-4 p-8 text-center" style={{ color: 'var(--ink-3)' }}>
          <div className="mb-2 text-[15px] font-medium" style={{ color: 'var(--ink-2)' }}>{p('No projects match your search', 'لا توجد مشاريع مطابقة للبحث')}</div>
          <button type="button" className="btn btn-sm" onClick={() => setQuery('')}>✕ {p('Clear search', 'مسح البحث')}</button>
        </div>
      )}
    </div>
  );
}

function KpiStrip({ orders, rates }) {
  let total = 0, advance = 0, advancePaid = 0, advanceUnpaid = 0, advanceUnset = 0;
  let paid = 0, remaining = 0, overduePayments = 0, saving = 0, target = 0, priced = 0;
  let delivered = 0, overdue = 0, inProgress = 0, followUps = 0;
  const currencies = new Map();
  orders.forEach((order) => {
    const currency = poCur(order);
    const sar = (amount) => toSAR(amount, currency, rates);
    const payment = derivePayments(order);
    const status = derivePO(order);
    const savings = priceSavings(order);
    currencies.set(currency, (currencies.get(currency) || 0) + 1);
    total += sar(order.totalValue);
    advance += sar(order.advance);
    paid += sar(payment.paid);
    remaining += sar(payment.remaining);
    overduePayments += payment.overdueCount;
    if (savings) { saving += sar(savings.amt); target += sar(order.targetPrice); priced++; }
    if (order.advancePaid === 'Paid') advancePaid += sar(order.advance);
    else if (Number(order.advance) > 0) order.advancePaid === 'Not Paid' ? advanceUnpaid++ : advanceUnset++;
    if (status.statusCategory === 'Delivered') delivered++;
    else if (status.statusCategory === 'Overdue') overdue++;
    else inProgress++;
    if (status.followupDue) followUps++;
  });
  const mix = [...currencies].sort(([a], [b]) => a.localeCompare(b)).map(([currency, count]) => `${count} ${currency}`).join(', ');
  const tiles = [
    ['Total PO Value', money(total), `${orders.length} line item${orders.length === 1 ? '' : 's'}${currencies.size && (currencies.size > 1 || !currencies.has('SAR')) ? ` · SAR equiv. (${mix})` : ''}`, 'accent'],
    ['Advance Paid · المقدمة', money(advancePaid), `of ${money(advance)} · ${advanceUnpaid} unpaid · ${advanceUnset} not set`, 'accent'],
    ['Remaining · المتبقي', money(remaining), `paid ${money(paid)}${overduePayments ? ` · ${overduePayments} overdue pmt${overduePayments === 1 ? '' : 's'}` : ''}`, 'critical', overduePayments && 'critical'],
    ['Savings · الوفر', (saving < 0 ? '−' : '') + money(Math.abs(saving)), priced ? `${target ? (saving / target * 100).toFixed(1) + '% vs target · ' : ''}${priced} of ${orders.length} POs priced` : 'enter target & achieved prices', 'good', saving < 0 ? 'critical' : saving > 0 && 'good'],
    ['In Progress', inProgress, 'active orders', 'info'], ['Delivered', delivered, 'completed', 'good'],
    ['Overdue', overdue, 'past expected delivery', 'critical', overdue && 'critical'],
    ['Follow-ups Due', followUps, '15+ days since contact', 'amber', followUps && 'amber'],
  ];
  return <section id="kpiStrip" className="mb-6 grid gap-px overflow-hidden rounded-xl" style={{ background: 'var(--line)', border: '1px solid var(--line)', boxShadow: 'var(--shadow)' }}>
    {tiles.map(([label, value, context, stripe, tone]) => (
      <div key={label} className="relative p-4" style={{ background: 'var(--surface)' }}>
        <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: `var(--${stripe})` }} />
        <div className="text-[10.5px] font-semibold uppercase tracking-[.07em]" style={{ color: 'var(--ink-3)' }}>{label}</div>
        <div className="num mt-2 font-semibold" style={{ color: `var(--${tone || 'ink'})`, '--chars': String(value).length }}>{value}</div>
        <div className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-2)' }}>{context}</div>
      </div>
    ))}
  </section>;
}

function Indicator({ label, translation, remainder, remainderTranslation, value, rate, left, leftRate, tone }) {
  const color = `var(--${tone})`;
  return <div className="ind-row">
    <div className="ind-row-top"><span>{label} · <bdi>{translation}</bdi></span><b className="num" style={{ color }}>{percent(rate)}</b></div>
    <div className="ind-bar"><i style={{ width: `${Math.max(0, Math.min(100, rate))}%`, background: color }} /></div>
    <div className="ind-sub"><bdi className="num">{fmtSAR(value)}</bdi><span>{remainder} · <bdi>{remainderTranslation}</bdi>: <bdi className="num">{fmtSAR(left)}</bdi> · <bdi className="num">{percent(leftRate)}</bdi></span></div>
  </div>;
}

function IndicatorCard({ name, code, stats: s, share, choose }) {
  return <div className={`ind-card${choose ? '' : ' total current'}`} role={choose ? 'button' : undefined} tabIndex={choose ? 0 : undefined} onClick={choose}
    onKeyDown={choose ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); } } : undefined}>
    <div className="ind-head"><div><div className="ind-title">{name}</div><div className="ind-code">{code}</div></div><span className="ind-share">{share === null ? '100%' : `${percent(share)} of total`}</span></div>
    <div className="ind-total num">{fmtSAR(s.total)} <small>SAR · <bdi>إجمالي قيمة التوريدات</bdi></small></div>
    <Indicator label="Supplied (delivered)" translation="تم توريده" remainder="Remaining to supply" remainderTranslation="المتبقي" value={s.delivered} rate={s.deliveredPct} left={s.undelivered} leftRate={s.undeliveredPct} tone="good" />
    <Indicator label="Paid to suppliers" translation="المدفوع" remainder="Unpaid" remainderTranslation="غير مدفوع" value={s.paid} rate={s.paidPct} left={s.unpaid} leftRate={s.unpaidPct} tone="info" />
    <Indicator label="Advance (contract)" translation="المقدمة التعاقدية" remainder="After advance" remainderTranslation="بعد المقدمة" value={s.advance} rate={s.advancePct} left={s.total - s.advance} leftRate={100 - s.advancePct} tone="accent" />
    {s.deferred > 0 && <div className="ind-sub mt-2.5 font-semibold" style={{ color: 'var(--info)' }}><span>⏳ Deferred (credit) · <bdi>آجل</bdi></span><bdi className="num">{fmtSAR(s.deferred)} · {percent(s.total ? s.deferred / s.total * 100 : 0)}</bdi></div>}
    <div className="ind-foot">{s.count} POs · {s.deliveredCount} delivered · {s.count - s.deliveredCount} open{s.advUnset > 0 && <span style={{ color: 'var(--amber)' }}> · {s.advUnset} advances without paid status</span>}</div>
  </div>;
}

function DeliveryMonths({ orders, projects, project, rates, supplier }) {
  const [expanded, setExpanded] = useState(null);
  const today = todayUTC();
  const current = today.toISOString().slice(0, 7);
  const rows = orders.filter((order) => !supplier || order.supplierName?.trim() === supplier);
  const buckets = deliveryMonths(rows, rates, today, true);
  const value = buckets.reduce((sum, bucket) => sum + bucket.value, 0);
  const count = buckets.reduce((sum, bucket) => sum + bucket.items.length, 0);
  const dated = buckets.filter(({ tone }) => tone === 'info' || tone === 'critical').reduce((sum, bucket) => sum + bucket.items.length, 0);
  const max = Math.max(1, ...buckets.map((bucket) => bucket.value));
  const projectIds = [...new Set(rows.map((order) => order.projectId))];
  const showLegend = !project && projectIds.length > 1;
  const findProject = (id) => projects.find((item) => item.id === id);
  const colorOf = (id) => projectColor(projects.findIndex((item) => item.id === id));
  return <section className="mb-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-[18px] font-semibold">Expected Deliveries by Month · التوريدات المتوقعة شهرياً</h2>
      <span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>{project?.name || 'All projects'}{supplier && ` · ${supplier}`} · <b className="num">{count}</b> open POs · <b className="num">{fmtSAR(value)}</b> SAR · {count ? Math.round(dated / count * 100) : 0}% dated</span>
    </div>
    <div className="card overflow-hidden" id="monthlyBody">
      {showLegend && <div className="mlegend border-b px-4 py-2.5" style={{ borderColor: 'var(--line)' }}>{projectIds.map((id) => <span key={id}><i style={{ background: colorOf(id) }} />{findProject(id)?.name || id}</span>)}</div>}
      <div className="mhead"><span>Month · الشهر</span><span className="text-right">POs</span><span className="text-right">Value (SAR)</span><span>Share · النسبة</span><span className="text-right">%</span><span /></div>
      {buckets.map((bucket) => {
        const open = expanded === bucket.key;
        return <Fragment key={bucket.key}>
          <button className={`mrow w-full text-left${open ? ' open' : ''}`} type="button" aria-expanded={open} onClick={() => setExpanded(open ? null : bucket.key)}>
            <span className="mlabel"><b style={{ color: `var(--${bucket.tone === 'info' ? 'ink' : bucket.tone})` }}>{bucket.en}{bucket.key === current && <> <span className="pill info" style={{ fontSize: 11, padding: '1px 7px' }}>this month</span></>}</b><span>{bucket.ar}</span></span>
            <span className="num text-right">{bucket.items.length}</span><span className="num text-right font-semibold">{fmtSAR(bucket.value)}</span>
            <span className="mbar">{showLegend ? [...bucket.byProject].map(([id, amount]) => <i key={id} style={{ width: `${amount / max * 100}%`, background: colorOf(id) }} />) : <i style={{ width: `${bucket.value / max * 100}%`, background: `var(--${bucket.tone})` }} />}</span>
            <span className="num text-right" style={{ color: 'var(--ink-2)' }}>{percent(value ? bucket.value / value * 100 : 0)}</span>
            <span style={{ color: 'var(--ink-3)' }}>{bucket.items.length ? open ? '▾' : '▸' : ''}</span>
          </button>
          {open && bucket.items.length > 0 && <div className="mdetail"><table><thead><tr><th>PO</th><th>Supplier</th><th>Item</th>{!project && <th>Project</th>}<th>Expected</th><th className="text-right">Value</th><th>Status</th></tr></thead>
            <tbody>{[...bucket.items].sort((a, b) => (a.status.expected || 0) - (b.status.expected || 0) || b.value - a.value).map(({ order, status }) => <tr key={order.id}><td className="num font-semibold">{order.poNumber}</td><td>{order.supplierName}</td><td>{order.description}</td>{!project && <td>{findProject(order.projectId)?.name}</td>}<td className="num">{fmtDate(status.expected) || '—'}</td><td className="num text-right">{fmtSAR(order.totalValue)} {poCur(order)}</td><td><DeliveryStatus status={status.statusCategory} />{status.followupDue && <> <span className="pill amber text-[11px]">follow-up due</span></>}</td></tr>)}</tbody></table>
            {bucket.key === 'none' && <p className="mt-2 text-[12px]">Tip: enter an Estimated Delivery date (or the advance date + delivery terms) in the table so these POs move into a month.</p>}
            {bucket.key === 'bad' && <p className="mt-2 text-[12px]">Correct invalid years in the Delivery column.</p>}
          </div>}
        </Fragment>;
      })}
    </div>
  </section>;
}

export function ProjectOverview({ projects, project, orders, rates, supplier, openProject }) {
  const overall = projectStats(orders, rates);
  return <>
    <KpiStrip orders={orders} rates={rates} />
    {!project && <section className="mb-6" id="projIndSection">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-[18px] font-semibold">Project Indicators · مؤشرات المشاريع</h2><span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>All values in SAR equivalent · القيم بالريال السعودي المعادل</span></div>
      <div className="ind-grid">{projects.map((item) => {
        const stats = projectStats(orders.filter((order) => order.projectId === item.id), rates);
        return <IndicatorCard key={item.id} name={item.name} code={item.code} stats={stats} share={overall.total ? stats.total / overall.total * 100 : 0} choose={() => openProject(item.id)} />;
      })}
        <IndicatorCard name="All Projects · إجمالي المشاريع" code={`${projects.length} projects`} stats={overall} share={null} />
      </div>
    </section>}
    <DeliveryMonths orders={orders} projects={projects} project={project} rates={rates} supplier={supplier} />
  </>;
}
