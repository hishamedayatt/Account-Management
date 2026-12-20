import React from 'react';
import { useDashboardWriteAccess } from '@/lib/auth/DashboardAccess';
import { useEffect, useLang, useMemo, useRef, useState, useT } from '../translations';
import {
  BankLogo,
  Button,
  DeptBadge,
  IconBtn,
  Kpi,
  Modal,
  N,
  SortHead,
  StatusPill,
  baseCtl,
  inputCls,
  useDueLabel,
} from '../components/controls';
import {
  DEPTS,
  G_ACTIVE,
  G_TYPES,
  STATUS,
  TG,
  TG_ORDER,
  TN_OPEN,
  attUrl,
  bankKey,
  bankLabel,
  compact,
  financeTypeLabel,
  copyReg,
  daysUntil,
  deptName,
  gStatus,
  isFinancing,
  money,
  num,
  parseTenderBook,
  projectState,
  projectStats,
  reconcile,
  statusOf,
  tnAutoLink,
  tnNorm,
  uid,
  ymd,
} from '../model';
import { Icon } from '../components/Icon';
import { printDashboard } from '../reports/printDashboard';
import * as XLSX from 'xlsx';
import { CapsForm, GuaranteeForm, TenderForm, TnLinkSelect, tnBidList } from '../components/forms';
import { DIMS_GUAR, FilterRow, X_GUAR, XfPanel, useColFilters } from '../components/tableFilters';
import { EditHint, EditToggle, GuaranteeEditRow, useInline } from '../components/inlineEditing';
import { PaidPanel } from './CashSection';

function FacilitiesSection(p) {
  const h = React.createElement,
    L = useLang() === 'en',
    T = (a, e) => (L ? e : a),
    dl = useDueLabel(),
    ref = useRef(null),
    [bk, setBk] = useState('all'),
    [gq, setGq] = useState('');
  const G = p.guarantees || [],
    Li = p.liabilities || [],
    Pr = p.projects || [],
    Inv = p.invoices || [],
    caps = (p.meta && p.meta.caps) || {},
    ACT = ['active', 'near', 'critical'];
  const lab = (k, n) => bankLabel(k, L ? 'en' : 'ar', n) || n || '—';
  const D = useMemo(() => {
    const r = {},
      c = (k, n) =>
        (r[k] = r[k] || {
          key: k,
          name: n,
          cap: 0,
          guar: 0,
          liab: 0,
          nG: 0,
          nL: 0,
        });
    Object.entries(caps).forEach(([n, u]) => {
      const d = c(bankKey(n), n);
      d.cap += num(u);
      d.name = n;
    });
    const ag = G.filter((g) => !isFinancing(g.type) && ACT.includes(gStatus(g))).map((g) => ({
      g,
      st: gStatus(g),
      d: daysUntil(g.expiryDate),
      k: bankKey(g.bank),
    }));
    ag.forEach((x) => {
      const u = c(x.k, x.g.bank);
      u.guar += num(x.g.amount);
      u.nG++;
    });
    const ol = Li.filter((l) => statusOf(l) !== 'paid').map((l) => ({
      l,
      st: statusOf(l),
      d: daysUntil(l.dueDate),
      k: bankKey(l.bank),
    }));
    ol.forEach((x) => {
      const u = c(x.k, x.l.bank);
      u.liab += num(x.l.amount);
      u.nL++;
    });
    const banks = Object.values(r)
      .filter((x) => x.cap || x.guar || x.liab)
      .map((x) => ({
        ...x,
        used: x.guar + x.liab,
        remain: x.cap - x.guar - x.liab,
        pct: x.cap ? ((x.guar + x.liab) / x.cap) * 100 : null,
      }))
      .sort((a, b) => b.cap - a.cap || b.used - a.used);
    const gById = Object.fromEntries(G.map((g) => [g.id, g]));
    const prj = Pr.map((q) => {
      const s = projectStats(q, Inv);
      return {
        q,
        s,
        state: projectState(q, s),
        g: q.guaranteeId ? gById[q.guaranteeId] : null,
      };
    })
      .filter((x) => !['finished', 'منتهي', 'completed'].includes(String(x.state).trim()))
      .sort((a, b) => (num(a.q.no) || 999) - (num(b.q.no) || 999));
    const pByG = {};
    Pr.forEach((q) => {
      q.guaranteeId && (pByG[q.guaranteeId] = q);
    });
    ag.sort((a, b) => (a.d == null ? 1e9 : a.d) - (b.d == null ? 1e9 : b.d));
    ol.sort((a, b) => (a.d == null ? 1e9 : a.d) - (b.d == null ? 1e9 : b.d));
    const sm = (a, f) => a.reduce((S, x) => S + f(x), 0);
    return {
      banks,
      ag,
      ol,
      prj,
      pByG,
      tCap: sm(banks, (x) => x.cap),
      tG: sm(banks, (x) => x.guar),
      tL: sm(banks, (x) => x.liab),
      pVal: sm(prj, (x) => x.s.total),
      pRes: sm(prj, (x) => x.s.residual),
    };
  }, [G, Li, Pr, Inv, p.meta]);
  const fb = (x) => bk === 'all' || x.k === bk,
    q = gq.trim().toLowerCase(),
    fq = (x) =>
      !q ||
      [x.g.number, x.g.bank, x.g.beneficiary, x.g.type, (D.pByG[x.g.id] || {}).name].some((v) =>
        String(v || '')
          .toLowerCase()
          .includes(q),
      );
  const AG = D.ag.filter(fb).filter(fq),
    OL = D.ol.filter(fb),
    used = D.tG + D.tL,
    rem = D.tCap - used;
  const th = (t) => <th className={'px-3 py-2 text-start font-medium whitespace-nowrap'}>{t}</th>,
    td = (c, cl = '') => <td className={'px-3 py-2 align-top ' + cl}>{c}</td>,
    M = (v) => <N v={v} />,
    card = (t, v, s, cl = '') => (
      <div className={'bg-surface border border-line rounded-lg p-4 flex flex-col gap-1 min-w-0'}>
        <div className={'text-xs text-muted'}>{t}</div>
        <div className={'text-xl font-bold ' + cl}>{v}</div>
        {s && <div className={'text-[11px] text-muted'}>{s}</div>}
      </div>
    ),
    box = (title, sub, body, extra) => (
      <div className={'bg-surface border border-line rounded-lg overflow-hidden'}>
        <div
          className={'px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2'}
        >
          <div>
            <h3 className={'font-display font-semibold'}>{title}</h3>
            {sub && <div className={'text-xs text-muted'}>{sub}</div>}
          </div>
          {extra || null}
        </div>
        <div className={'overflow-x-auto'}>{body}</div>
      </div>
    ),
    tbl = (heads, rows, foot) => (
      <table className={'w-full text-sm'}>
        <thead className={'text-xs text-muted bg-surface2/60'}>
          <tr>
            {heads.map((x, i) => (
              <React.Fragment key={i}>{th(x)}</React.Fragment>
            ))}
          </tr>
        </thead>
        <tbody className={'divide-y divide-line'}>{rows}</tbody>
        {foot || null}
      </table>
    ),
    empty = (n, t) => (
      <tr>
        <td colSpan={n} className={'px-3 py-8 text-center text-muted'}>
          {t}
        </td>
      </tr>
    ),
    bar = (v) =>
      v == null ? (
        <span className={'text-muted text-xs'}>{T('بدون سقف', 'No limit')}</span>
      ) : (
        <div className={'flex items-center gap-2 min-w-[110px]'}>
          <div className={'h-1.5 flex-1 rounded-full bg-surface2 overflow-hidden'}>
            <div
              className={`h-full rounded-full ${v > 90 ? 'bg-crit' : v > 70 ? 'bg-warn' : 'bg-ok'}`}
              style={{
                width: `${Math.min(100, Math.max(2, v))}%`,
              }}
            />
          </div>
          <span className={'text-xs tnum'}>{`${v.toFixed(0)}%`}</span>
        </div>
      ),
    pill = (st) => <StatusPill status={st} />,
    bName = (x) => lab(x.key, x.name);
  const bankRows = D.banks.map((x) => (
    <tr
      key={x.key}
      onClick={() => setBk(bk === x.key ? 'all' : x.key)}
      className={`cursor-pointer hover:bg-surface2/50 ${bk === x.key ? 'bg-accent/8' : ''}`}
    >
      {td(<span className={'font-semibold'}>{bName(x)}</span>)}
      {td(x.cap ? M(x.cap) : <span className={'text-muted'}>{'—'}</span>)}
      {td(
        <span>
          {M(x.guar)}
          <span className={'text-[11px] text-muted ms-1'}>{`(${x.nG})`}</span>
        </span>,
      )}
      {td(
        <span>
          {M(x.liab)}
          <span className={'text-[11px] text-muted ms-1'}>{`(${x.nL})`}</span>
        </span>,
      )}
      {td(M(x.used), 'font-medium')}
      {td(
        x.cap ? M(x.remain) : '—',
        x.cap && x.remain < 0 ? 'text-crit font-semibold' : 'text-ok font-semibold',
      )}
      {td(bar(x.pct))}
    </tr>
  ));
  const bankFoot = (
    <tfoot>
      <tr className={'border-t-2 border-line font-bold'}>
        {td(T('الإجمالي', 'Total'))}
        {td(M(D.tCap))}
        {td(M(D.tG))}
        {td(M(D.tL))}
        {td(M(used))}
        {td(M(rem), rem < 0 ? 'text-crit' : 'text-ok')}
        {td(bar(D.tCap ? (used / D.tCap) * 100 : null))}
      </tr>
    </tfoot>
  );
  const liabRows = OL.length
    ? OL.map((x) => (
        <tr key={x.l.id}>
          {td(lab(x.k, x.l.bank))}
          {td(
            <div>
              <div className={'font-medium'}>{x.l.beneficiary || '—'}</div>
              {x.l.purpose && <div className={'text-[11px] text-muted'}>{x.l.purpose}</div>}
            </div>,
          )}
          {td(x.l.ref || '—', 'text-xs')}
          {td(M(num(x.l.amount)), 'font-medium')}
          {td(
            <bdi dir={'ltr'} className={'tnum'}>
              {x.l.dueDate || '—'}
            </bdi>,
          )}
          {td(dl(x.d), x.d != null && x.d < 15 ? 'text-crit font-medium' : 'text-muted')}
          {td(pill(x.st))}
        </tr>
      ))
    : empty(7, T('لا توجد تمويلات قائمة', 'No outstanding financings'));
  const prjRows = D.prj.length
    ? D.prj.map((x) => {
        const g = x.g,
          gs = g ? gStatus(g) : null;
        return (
          <tr key={x.q.id}>
            {td(<bdi className={'tnum'}>{x.q.no || '—'}</bdi>, 'text-muted')}
            {td(
              <div className={'min-w-[200px]'}>
                <div className={'font-medium'}>{x.q.name || '—'}</div>
                {x.q.owner && <div className={'text-[11px] text-muted'}>{x.q.owner}</div>}
              </div>,
            )}
            {td(M(x.s.total))}
            {td(M(x.s.collected), 'text-ok')}
            {td(M(x.s.billed), 'text-warn')}
            {td(M(x.s.residual), 'font-semibold')}
            {td(bar(x.s.execPct))}
            {td(
              g ? (
                <div className={'text-xs'}>
                  <div className={'font-medium'}>
                    <bdi dir={'ltr'}>{g.number || '—'}</bdi>
                  </div>
                  <div className={'text-muted'}>
                    {lab(bankKey(g.bank), g.bank)}
                    {' · '}
                    {M(num(g.amount))}
                  </div>
                  <div className={'flex items-center gap-1.5 mt-0.5'}>
                    {pill(gs)}
                    <bdi dir={'ltr'} className={'tnum text-muted'}>
                      {g.expiryDate || ''}
                    </bdi>
                  </div>
                </div>
              ) : (
                <span className={'text-xs text-muted'}>
                  {x.q.guaranteeRef || T('غير مرتبط', 'Not linked')}
                </span>
              ),
            )}
            {td(
              <bdi dir={'ltr'} className={'tnum text-xs'}>
                {x.q.endDate || '—'}
              </bdi>,
            )}
          </tr>
        );
      })
    : empty(9, T('لا توجد مشاريع قائمة', 'No ongoing projects'));
  const gRows = AG.length
    ? AG.map((x) => {
        const pj = D.pByG[x.g.id];
        return (
          <tr key={x.g.id}>
            {td(
              <bdi dir={'ltr'} className={'font-medium'}>
                {x.g.number || '—'}
              </bdi>,
            )}
            {td(lab(x.k, x.g.bank))}
            {td(<div className={'min-w-[160px]'}>{x.g.beneficiary || '—'}</div>)}
            {td(x.g.type || '—', 'text-xs')}
            {td(M(num(x.g.amount)), 'font-medium')}
            {td(
              <bdi dir={'ltr'} className={'tnum'}>
                {x.g.expiryDate || '—'}
              </bdi>,
            )}
            {td(dl(x.d), x.d != null && x.d <= 30 ? 'text-crit font-medium' : 'text-muted')}
            {td(pill(x.st))}
            {td(
              pj ? (
                <span className={'text-xs'}>{pj.name}</span>
              ) : (
                <span className={'text-xs text-muted'}>{'—'}</span>
              ),
            )}
          </tr>
        );
      })
    : empty(9, T('لا توجد ضمانات مطابقة', 'No matching guarantees'));
  const bSel = bk !== 'all' && D.banks.find((x) => x.key === bk);
  return (
    <section id={'facilities'} ref={ref} className={'min-w-0 flex flex-col gap-5'}>
      <div className={'flex flex-wrap items-end justify-between gap-3'}>
        <div>
          <h2 className={'font-display text-lg font-bold'}>
            {T(
              'التسهيلات الائتمانية والمشاريع القائمة والضمانات القائمة',
              'Credit facilities, ongoing projects & active guarantees',
            )}
          </h2>
          <div className={'text-xs text-muted'}>
            {T(
              'صفحة مجمعة تُقرأ تلقائياً من شاشات الضمانات والنقد والالتزامات وحالة المشاريع والمستخلصات؛ أي تعديل هناك يظهر هنا فوراً.',
              'One consolidated view, read live from the Guarantees, Cash & obligations, Projects and Invoices screens.',
            )}
          </div>
        </div>
        <div className={'flex gap-2 wsh-noprint'}>
          {bSel && (
            <Button variant={'ghost'} onClick={() => setBk('all')}>
              <Icon name={'FilterX'} size={16} />
              {bName(bSel)}
            </Button>
          )}
          {printDashboard && (
            <Button
              variant={'ghost'}
              onClick={() => printDashboard(ref.current, 'التسهيلات-والمشاريع-والضمانات')}
            >
              <Icon name={'FileDown'} size={16} />
              {T('تصدير PDF', 'Export PDF')}
            </Button>
          )}
        </div>
      </div>
      <div className={'grid grid-cols-2 lg:grid-cols-5 gap-3'}>
        {card(
          T('إجمالي سقوف التسهيلات', 'Total facility limits'),
          M(D.tCap),
          T(
            `${D.banks.filter((x) => x.cap).length} بنوك`,
            `${D.banks.filter((x) => x.cap).length} banks`,
          ),
        )}
        {card(
          T('المستخدم من التسهيلات', 'Utilised'),
          M(used),
          D.tCap ? `${((used / D.tCap) * 100).toFixed(1)}%` : '',
        )}
        {card(T('المتبقي للاستخدام', 'Remaining'), M(rem), '', rem < 0 ? 'text-crit' : 'text-ok')}
        {card(
          T('الضمانات السارية', 'Active guarantees'),
          M(D.tG),
          T(`${D.ag.length} ضمان`, `${D.ag.length} guarantees`),
        )}
        {card(
          T('المتبقي من المشاريع القائمة', 'Ongoing projects — remaining'),
          M(D.pRes),
          T(`${D.prj.length} مشروع من إجمالي `, `${D.prj.length} projects of `) + money(D.pVal),
        )}
      </div>
      {box(
        T('1) التسهيلات الائتمانية حسب البنك', '1) Credit facilities by bank'),
        T(
          'السقف − الضمانات السارية − التمويلات القائمة = المتبقي · اضغط على بنك لتصفية الجداول',
          'Limit − active guarantees − outstanding financing = remaining · click a bank to filter',
        ),
        tbl(
          [
            T('البنك', 'Bank'),
            T('السقف', 'Limit'),
            T('الضمانات السارية (عدد)', 'Active guarantees (n)'),
            T('التمويلات القائمة (عدد)', 'Financing (n)'),
            T('المستخدم', 'Used'),
            T('المتبقي', 'Remaining'),
            T('نسبة الاستخدام', 'Utilisation'),
          ],
          bankRows,
          bankFoot,
        ),
      )}
      {box(
        T('2) التمويلات والمديونيات القائمة', '2) Outstanding financing & liabilities') +
          (bSel ? ` — ${bName(bSel)}` : ''),
        T(`${OL.length} تمويل بقيمة `, `${OL.length} items worth `) +
          money(OL.reduce((S, x) => S + num(x.l.amount), 0)),
        tbl(
          [
            T('البنك', 'Bank'),
            T('المستفيد / الغرض', 'Beneficiary / purpose'),
            T('المرجع', 'Ref'),
            T('المبلغ', 'Amount'),
            T('الاستحقاق', 'Due'),
            T('المتبقي', 'Days'),
            T('الحالة', 'Status'),
          ],
          liabRows,
        ),
      )}
      {box(
        T('3) المشاريع القائمة', '3) Ongoing projects'),
        T(`${D.prj.length} مشروع · القيمة `, `${D.prj.length} projects · value `) +
          money(D.pVal) +
          T(' · المتبقي ', ' · remaining ') +
          money(D.pRes),
        tbl(
          [
            T('م', '#'),
            T('المشروع / المالك', 'Project / owner'),
            T('القيمة', 'Value'),
            T('المحصّل', 'Collected'),
            T('مرفوع غير محصّل', 'Billed'),
            T('المتبقي', 'Remaining'),
            T('نسبة التنفيذ', 'Progress'),
            T('الضمان البنكي', 'Bank guarantee'),
            T('تاريخ النهاية', 'End date'),
          ],
          prjRows,
        ),
        p.goTab && (
          <Button variant={'ghost'} className={'wsh-noprint'} onClick={() => p.goTab('projects')}>
            {T('فتح حالة المشاريع', 'Open projects')}
          </Button>
        ),
      )}
      {box(
        T('4) الضمانات البنكية القائمة', '4) Active bank guarantees') +
          (bSel ? ` — ${bName(bSel)}` : ''),
        T(`${AG.length} ضمان بقيمة `, `${AG.length} guarantees worth `) +
          money(AG.reduce((S, x) => S + num(x.g.amount), 0)) +
          T(' · مرتبة حسب أقرب انتهاء', ' · sorted by expiry'),
        tbl(
          [
            T('رقم الضمان', 'Number'),
            T('البنك', 'Bank'),
            T('المستفيد', 'Beneficiary'),
            T('النوع', 'Type'),
            T('المبلغ', 'Amount'),
            T('الانتهاء', 'Expiry'),
            T('المتبقي', 'Days'),
            T('الحالة', 'Status'),
            T('المشروع', 'Project'),
          ],
          gRows,
        ),
        <div className={'flex items-center gap-2 wsh-noprint'}>
          <input
            type={'search'}
            value={gq}
            onChange={(e) => setGq(e.target.value)}
            placeholder={T('بحث بالرقم أو المستفيد أو المشروع…', 'Search number, beneficiary, project…')}
            className={'h-9 w-64 max-w-full rounded-md border border-line bg-bg px-3 text-sm'}
          />
          {p.goTab && (
            <Button variant={'ghost'} onClick={() => p.goTab('guarantees')}>
              {T('فتح سجل الضمانات', 'Open register')}
            </Button>
          )}
        </div>,
      )}
    </section>
  );
}

function GCharts({ rows: e }) {
  const ar = useLang() === 'ar',
    act = e.filter((x) => G_ACTIVE.includes(gStatus(x))),
    bt = {},
    bb = {};
  act.forEach((x) => {
    const t = (x.type || '\u2014').trim();
    bt[t] = (bt[t] || 0) + 1;
    const b = (x.beneficiary || '\u2014').trim();
    bb[b] = (bb[b] || 0) + num(x.amount);
  });
  const te = Object.entries(bt).sort((a, b) => b[1] - a[1]),
    be = Object.entries(bb)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8),
    mt = Math.max(1, ...te.map((x) => x[1])),
    mb = Math.max(1, ...be.map((x) => x[1])),
    bar = (k, lab, val, txt, pct) => (
      <div key={k} className={'grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-xs'}>
        <span className={'truncate font-medium'} title={lab}>
          {lab}
        </span>
        <div className={'h-2.5 rounded-full bg-surface2 overflow-hidden'}>
          <div
            className={'h-full rounded-full bg-guar'}
            style={{
              width: Math.max(2, pct * 100) + '%',
            }}
          />
        </div>
        <span className={'text-muted tnum whitespace-nowrap'}>{txt}</span>
      </div>
    ),
    card = (title, kids) => (
      <div className={'bg-surface border border-line rounded-lg p-4 flex flex-col gap-2.5 min-w-0'}>
        <h3 className={'font-display font-semibold text-sm'}>{title}</h3>
        {kids}
      </div>
    );
  return (
    <div className={'grid grid-cols-1 lg:grid-cols-2 gap-4'}>
      {card(
        ar ? 'الضمانات السارية حسب النوع' : 'Active guarantees by type',
        te.map(([t, c]) =>
          bar(t, t, c, c + (ar ? ' ضمان' : c === 1 ? ' guarantee' : ' guarantees'), c / mt),
        ),
      )}
      {card(
        ar ? 'أكبر الجهات المستفيدة' : 'Top beneficiaries',
        be.map(([b, s]) => bar(b, b, s, money(s) + (ar ? ' ر.س' : ' SAR'), s / mb)),
      )}
    </div>
  );
}

function useBankSummary(e, t, s, o) {
  return useMemo(() => {
    const r = {},
      c = (n, u) =>
        (r[n] = r[n] || {
          key: n,
          name: u,
          capName: '',
          cap: 0,
          guar: 0,
          liab: 0,
          cash: 0,
          margin: 0,
          nG: 0,
          nL: 0,
        });
    (Object.entries((t && t.caps) || {}).forEach(([n, u]) => {
      const d = c(bankKey(n), n);
      ((d.cap += num(u)), (d.capName = n));
    }),
      e.forEach((n) => {
        if (isFinancing(n.type) || !G_ACTIVE.includes(gStatus(n))) return;
        const u = c(bankKey(n.bank), n.bank);
        ((u.guar += num(n.amount)), (u.margin += num(n.marginAmount)), u.nG++);
      }),
      o.forEach((n) => {
        if (statusOf(n) === 'paid') return;
        const u = c(bankKey(n.bank), n.bank);
        ((u.liab += num(n.amount)), u.nL++);
      }),
      s.forEach((n) => {
        c(bankKey(n.bank), n.bank).cash += num(n.available) - num(n.hold);
      }));
    const a = Object.values(r)
        .filter((n) => n.cap || n.guar || n.liab)
        .map((n) => ({
          ...n,
          used: n.guar + n.liab,
          remain: n.cap - n.guar - n.liab,
        }))
        .sort((n, u) => u.cap - n.cap || u.used - n.used),
      i = a.reduce(
        (n, u) => ({
          cap: n.cap + u.cap,
          guar: n.guar + u.guar,
          liab: n.liab + u.liab,
          remain: n.remain + (u.cap ? u.remain : 0),
        }),
        {
          cap: 0,
          guar: 0,
          liab: 0,
          remain: 0,
        },
      );
    return {
      rows: a,
      tot: i,
    };
  }, [e, t, s, o]);
}

function BankCard({ r: e, active: t, onClick: s }) {
  const o = useT(),
    r = useLang(),
    c = e.cap ? (e.used / e.cap) * 100 : null,
    a = e.cap && e.remain < 0,
    i = e.cap ? Math.min(100, (e.guar / e.cap) * 100) : 0,
    n = e.cap ? Math.min(100 - i, (e.liab / e.cap) * 100) : 0,
    u = e.cap ? (a ? 'text-crit' : c > 85 ? 'text-warn' : 'text-ok') : 'text-muted';
  return (
    <button
      type={'button'}
      onClick={s}
      className={`text-start bg-surface border rounded-lg p-4 flex flex-col gap-3 min-w-0 hover:bg-surface2/40 ${t ? 'border-accent ring-2 ring-accent/30' : a ? 'border-crit/50' : 'border-line'}`}
    >
      <div className={'flex items-start justify-between gap-2'}>
        <div className={'min-w-0 flex items-center gap-2.5'}>
          <BankLogo k={e.key} name={bankLabel(e.key, r, e.name)} size={'sm'} />
          <div className={'min-w-0'}>
            <div className={'font-display font-semibold text-sm'}>{bankLabel(e.key, r, e.name)}</div>
            <div className={'text-[11px] text-muted'}>{o('bsCount', e.nG, e.nL)}</div>
          </div>
        </div>
        {c !== null && (
          <span
            className={`text-[11px] font-semibold rounded-full px-2 py-0.5 ring-1 ring-inset ${a ? 'bg-crit/12 text-crit ring-crit/30' : c > 85 ? 'bg-warn/12 text-warn ring-warn/30' : 'bg-ok/12 text-ok ring-ok/30'}`}
          >
            {a ? o('bsOver') : o('bsUsed', c.toFixed(0))}
          </span>
        )}
      </div>
      <div>
        <div className={'text-[11px] text-muted'}>{o('bsRemain')}</div>
        <div className={`font-display text-xl font-semibold ${u}`}>
          {e.cap ? <N v={e.remain} /> : o('bsNoCap')}
        </div>
      </div>
      <div className={'h-2.5 rounded-full bg-surface2 overflow-hidden flex'}>
        <span
          className={'h-full bg-guar'}
          style={{
            width: `${i}%`,
          }}
        />
        <span
          className={`h-full ${a ? 'bg-crit' : 'bg-warn'}`}
          style={{
            width: `${n}%`,
          }}
        />
      </div>
      <dl className={'grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs'}>
        <dt className={'text-muted'}>{o('bsCap')}</dt>
        <dd className={'text-end'}>
          <N v={e.cap} />
        </dd>
        <dt className={'text-muted flex items-center gap-1.5'}>
          <span className={'w-2 h-2 rounded-sm bg-guar'} />
          {o('bsGuar')}
        </dt>
        <dd className={'text-end'}>
          <N v={e.guar} />
        </dd>
        <dt className={'text-muted flex items-center gap-1.5'}>
          <span className={'w-2 h-2 rounded-sm bg-warn'} />
          {o('bsLiab')}
        </dt>
        <dd className={'text-end'}>
          <N v={e.liab} />
        </dd>
        <dt className={'text-muted'}>{o('bsMargin')}</dt>
        <dd className={'text-end'}>
          <N v={e.margin} />
        </dd>
        <dt className={'text-muted'}>{o('bsCash')}</dt>
        <dd className={`text-end ${e.cash < 0 ? 'text-crit' : ''}`}>
          <N v={e.cash} />
        </dd>
      </dl>
    </button>
  );
}

function useTenderIndex(tenders, guarantees) {
  return useMemo(() => {
    const byNo = {},
      byId = {};
    guarantees.forEach((g) => {
      ((byId[g.id] = g), g.number && (byNo[String(g.number).trim().toLowerCase()] = g));
    });
    return tenders.map((t) => {
      const g =
          (t.bondId && byId[t.bondId]) ||
          (t.bondNo ? byNo[String(t.bondNo).trim().toLowerCase()] || null : null),
        live = g ? G_ACTIVE.includes(gStatus(g)) : !1,
        out = t.group === 'lost' || t.group === 'cancel' || t.submitted === !1;
      return {
        t,
        g,
        live,
        out,
        rec: !!g && live && out,
        miss: typeof t.bond === 'number' && t.bond > 0 && !g,
      };
    });
  }, [tenders, guarantees]);
}

function DeptCards({ guarantees: e, dp, setDp, stq, setStq }) {
  const l = useLang(),
    L = l === 'en',
    h = React.createElement,
    ks = ['all', ...DEPTS, 'x'];
  return (
    <div className={'flex flex-col gap-2'}>
      <div className={'tn-dcards'}>
        {ks.map((k) => {
          const rows = e.filter((v) => k === 'all' || (k === 'x' ? !v.dept : v.dept === k)),
            act = rows.filter((v) => G_ACTIVE.includes(gStatus(v))),
            cl = rows.length - act.length,
            sum = act.reduce((s, v) => s + num(v.amount), 0);
          return (
            <button
              key={k}
              type={'button'}
              aria-pressed={dp === k}
              onClick={() => setDp(dp === k && k !== 'all' ? 'all' : k)}
              className={'tn-dcard' + (dp === k ? ' on' : '')}
            >
              <span className={'tn-dept tn-d-' + (k === 'all' ? 'all' : k)}>
                {k === 'all' ? (L ? 'All departments' : 'كل الإدارات') : deptName(k === 'x' ? '' : k, l)}
              </span>
              <span className={'tn-dcard-v'}>
                {act.length}
                <small>{L ? ' active' : ' سارية'}</small>
              </span>
              <span className={'tn-dcard-s'}>
                <N v={compact(sum, l)} />
                {' · '}
                {cl}
                {L ? ' closed' : ' منتهية/ملغاة'}
              </span>
            </button>
          );
        })}
      </div>
      <div className={'tn-seg'} role={'group'} aria-label={L ? 'Status' : 'الحالة'}>
        {[
          ['activeOnly', L ? 'Active' : 'السارية'],
          ['closed', L ? 'Expired & cancelled' : 'المنتهية والملغاة'],
          ['all', L ? 'All' : 'الكل'],
        ].map(([k, t]) => (
          <button
            key={k}
            type={'button'}
            aria-pressed={(stq || 'activeOnly') === k}
            className={(stq || 'activeOnly') === k ? 'on' : ''}
            onClick={() => setStq(k)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function TendersPanel({
  tenders: T0,
  guarantees: G0,
  store: st,
  run,
  ask,
  dept,
  setDept,
  onOpenG,
  onAddG,
  initF,
  initOp,
}) {
  const canWrite = useDashboardWriteAccess();
  const l = useLang(),
    L = l === 'en',
    h = React.createElement,
    [f, setF] = useState(initF || 'all'),
    [sg, setSg] = useState(''),
    [q, setQ] = useState(''),
    [op, setOp] = useState(initOp || null),
    [bk, setBk] = useState('all'),
    [form, setForm] = useState(null),
    banks = useMemo(() => [...new Set(G0.map((g) => g.bank).filter(Boolean))].sort(), [G0]),
    bankOf = (x) => (x.g ? bankKey(x.g.bank) : x.t.bank ? bankKey(x.t.bank) : ''),
    _sc = useEffect(() => {
      initOp &&
        setTimeout(() => {
          const z = document.getElementById('tnr-' + initOp);
          z &&
            z.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
        }, 150);
    }, []),
    saveT = (t0) => {
      setForm(null);
      const t = t0.no
        ? t0
        : {
            ...t0,
            no: Math.max(0, ...T0.filter((x) => x.dept === t0.dept).map((x) => num(x.no))) + 1,
          };
      (t.dept !== dept && setDept(t.dept),
        setOp(t.id),
        run(
          async () => {
            await st.saveTender(t);
            const g = t.bondId && G0.find((x) => x.id === t.bondId);
            g &&
              !g.dept &&
              (await st.saveGuarantee({
                ...g,
                dept: t.dept,
              }));
          },
          L ? 'Tender saved' : 'تم حفظ المنافسة',
        ));
    },
    link = (t, gid) => {
      if (!canWrite) return;
      const g = G0.find((x) => x.id === gid);
      run(
        async () => {
          await st.saveTender({
            ...t,
            bondId: g ? g.id : '',
            bondNo: g ? g.number || '' : '',
            bank: g ? g.bank : t.bank || '',
            bond: g && !(typeof t.bond === 'number' && t.bond > 0) ? num(g.amount) : t.bond,
          });
          g &&
            !g.dept &&
            (await st.saveGuarantee({
              ...g,
              dept: t.dept,
            }));
        },
        g ? (L ? 'Guarantee linked' : 'تم ربط الضمان') : L ? 'Link removed' : 'تم إلغاء الربط',
      );
    },
    delT = (t) =>
      ask({
        danger: !0,
        title: L ? 'Delete tender' : 'حذف المنافسة',
        body: L
          ? `Delete “${t.name}”? The linked guarantee stays in the register.`
          : `حذف «${t.name}»؟ الضمان المرتبط يبقى في السجل.`,
        action: L ? 'Delete' : 'حذف',
        onConfirm: () => {
          (setOp(null), run(() => st.deleteTender(t.id), L ? 'Tender deleted' : 'تم حذف المنافسة'));
        },
      }),
    fileRef = useRef(null),
    all = useTenderIndex(T0, G0),
    D = all.filter((x) => x.t.dept === dept).sort((a, b) => num(a.t.no) - num(b.t.no)),
    dn = deptName(dept, l),
    R = D.filter((x) => x.rec),
    M = D.filter((x) => x.miss),
    O = D.filter((x) => TN_OPEN.includes(x.t.group)),
    sub = D.filter((x) => x.t.submitted !== !1).length,
    sumB = (a) => a.reduce((s, x) => s + (typeof x.t.bond === 'number' ? x.t.bond : 0), 0),
    pass = (x) =>
      f === 'open' ? TN_OPEN.includes(x.t.group) : f === 'rec' ? x.rec : f === 'miss' ? x.miss : !0,
    base = D.filter(pass),
    cnt = {};
  base.forEach((x) => (cnt[x.t.group] = (cnt[x.t.group] || 0) + 1));
  const bkc = {};
  D.forEach((x) => {
    const k = bankOf(x);
    k && (bkc[k] = (bkc[k] || 0) + 1);
  });
  const ql = q.trim().toLowerCase(),
    rows = base.filter(
      (x) =>
        (bk === 'all' || bankOf(x) === bk) &&
        (!sg || x.t.group === sg) &&
        (!ql || (x.t.name + ' ' + x.t.owner + ' ' + (x.t.bondNo || '')).toLowerCase().includes(ql)),
    ),
    last = D.reduce((a, x) => (x.t.importedAt && x.t.importedAt > a ? x.t.importedAt : a), ''),
    fileName =
      (
        D.find((x) => x.t.importedAt === last) || {
          t: {},
        }
      ).t.fileName || '',
    setFilt = (k) => {
      (setF(k), setSg(''), setOp(null));
    },
    onFile = (file) => {
      if (!canWrite) return;
      file.arrayBuffer().then((buf) => {
        let r = null;
        try {
          r = parseTenderBook(XLSX, new Uint8Array(buf));
        } catch (e) {}
        if (!r || !r.rows.length) {
          ask({
            title: L ? "Couldn't read the file" : 'تعذّر قراءة الملف',
            body: L
              ? "No sheet with a “Tender name” column was found. Upload the department's tenders report as .xlsx."
              : 'لم يُعثر على ورقة فيها عمود «اسم المنافسة». ارفع تقرير منافسات الإدارة بصيغة xlsx.',
            action: L ? 'OK' : 'حسناً',
            onConfirm: () => {},
          });
          return;
        }
        const prev = {},
          man = T0.filter((t) => t.dept === dept && t.manual);
        T0.filter((t) => t.dept === dept).forEach((t) => (prev[tnNorm(t.name).trim()] = t));
        const taken = new Set(T0.filter((t) => t.dept !== dept && t.bondId).map((t) => t.bondId)),
          at = ymd(new Date()),
          rows = tnAutoLink(
            r.rows.map((x) => {
              const p = prev[tnNorm(x.name).trim()];
              return {
                ...x,
                dept,
                id: dept + '-' + String(x.no).padStart(3, '0'),
                importedAt: at,
                fileName: file.name,
                ...(p && p.recoverAt
                  ? {
                      recoverAt: p.recoverAt,
                    }
                  : {}),
                ...(p && p.bondNo && (p.manual || (typeof p.bond === 'number' && p.bond === x.bond))
                  ? {
                      bondNo: p.bondNo,
                      bondId: p.bondId || '',
                    }
                  : {}),
              };
            }),
            G0,
            taken,
          ),
          linked = rows.filter((x) => x.bondNo).length;
        ask({
          title: L ? `Import ${dn} tenders` : `استيراد منافسات ${dn}`,
          body: L
            ? `${rows.length} tenders found in “${r.sheet}”, ${linked} linked to guarantees in the register. They replace the previously imported ${dn} tenders; manually added ones stay unless they appear in the file.`
            : `وُجدت ${rows.length} منافسة في ورقة «${r.sheet}»، ارتبطت منها ${linked} بضمانات في السجل. ستحلّ محلّ منافسات ${dn} المستوردة سابقاً، وتبقى المنافسات المضافة يدوياً ما لم تكن موجودة في الملف.`,
          action: L ? 'Import' : 'استيراد',
          onConfirm: () =>
            run(
              () =>
                st.replaceTenders(
                  dept,
                  rows,
                  man
                    .filter((m) => rows.some((x) => tnNorm(x.name).trim() === tnNorm(m.name).trim()))
                    .map((m) => m.id),
                ),
              L ? 'Tenders imported' : 'تم استيراد المنافسات',
            ),
        });
      });
    },
    det = (x) => {
      const t = x.t,
        g = x.g;
      return (
        <tr className={'tn-detrow'}>
          <td colSpan={5}>
            <div className={'tn-det'}>
              <div>
                <div className={'tn-k'}>{L ? 'Status in report' : 'الحالة في التقرير'}</div>
                <div>{t.status && t.status !== '-' ? t.status : '—'}</div>
                <div className={'tn-k'}>{L ? 'Notes' : 'ملاحظات'}</div>
                <div>{t.notes && t.notes !== '-' ? t.notes : '—'}</div>
                <div className={'tn-k'}>{L ? 'Owner' : 'الجهة المالكة'}</div>
                <div>
                  {t.owner}
                  {t.ref ? (
                    <span className={'text-muted'}>
                      {' · '}
                      <bdi dir={'ltr'}>{t.ref}</bdi>
                    </span>
                  ) : null}
                </div>
                <div className={'tn-k'}>{L ? 'Submission' : 'تقديم العرض'}</div>
                <div>
                  {t.submitted === !1 ? (
                    L ? (
                      'Not submitted'
                    ) : (
                      'لم يُقدَّم'
                    )
                  ) : t.deadline ? (
                    <N v={t.deadline} />
                  ) : (
                    '—'
                  )}
                </div>
              </div>
              <div>
                <div className={'tn-k'}>{L ? 'Linked guarantee' : 'الضمان المرتبط'}</div>
                {g ? (
                  <React.Fragment>
                    <div className={'font-semibold'}>
                      <bdi dir={'ltr'}>{g.number || '—'}</bdi>
                    </div>
                    <div className={'text-muted text-xs'}>
                      <N v={num(g.amount)} />
                      {' · '}
                      {bankLabel(bankKey(g.bank), l, g.bank)}
                      {' · '}
                      {L ? 'expires ' : 'ينتهي '}
                      <N v={g.expiryDate || '—'} />
                    </div>
                    <div className={'mt-1'}>
                      <StatusPill status={gStatus(g)} />
                    </div>
                    <div className={'tn-acts'}>
                      <Button variant={'outline'} onClick={() => onOpenG(g.number)}>
                        <Icon name={'ShieldCheck'} size={15} />
                        {L ? 'Open in register' : 'فتح في سجل الضمانات'}
                      </Button>
                      <Button variant="ghost" disabled={!canWrite} onClick={() => link(t, '')}>
                        <Icon name={'Unlink'} size={15} />
                        {L ? 'Unlink' : 'إلغاء الربط'}
                      </Button>
                      {x.rec && (
                        <Button
                          variant={t.recoverAt ? 'ghost' : 'primary'}
                          disabled={!canWrite}
                          onClick={() =>
                            run(
                              () =>
                                st.saveTender({
                                  ...t,
                                  recoverAt: t.recoverAt ? null : ymd(new Date()),
                                }),
                              t.recoverAt
                                ? L
                                  ? 'Recovery mark removed'
                                  : 'أُلغي تحديد الاسترداد'
                                : L
                                  ? 'Marked for recovery'
                                  : 'تم التحديد للاسترداد',
                            )
                          }
                        >
                          <Icon name={t.recoverAt ? 'Undo2' : 'RotateCcw'} size={15} />
                          {t.recoverAt
                            ? L
                              ? 'Undo recovery mark'
                              : 'إلغاء تحديد الاسترداد'
                            : L
                              ? 'Mark for recovery'
                              : 'تحديد للاسترداد'}
                        </Button>
                      )}
                    </div>
                    {t.recoverAt && (
                      <div className={'text-xs text-ok mt-1'}>
                        {L ? 'Recovery requested on ' : 'طُلب الاسترداد بتاريخ '}
                        <N v={t.recoverAt} />
                      </div>
                    )}
                  </React.Fragment>
                ) : (typeof t.bond === 'number' && t.bond > 0) ||
                  !/لا يحتاج|No bond needed|^-$|^—$/.test(String(t.bond || '')) ? (
                  <React.Fragment>
                    {typeof t.bond === 'number' && t.bond > 0 ? (
                      <div className={'text-crit'}>
                        <N v={t.bond} />
                        {L ? ' in the report, not in the register' : ' في التقرير ولا يوجد في السجل'}
                      </div>
                    ) : (
                      <div className={'text-muted'}>
                        {t.bond || (L ? 'No bond linked yet' : 'لم يُربط ضمان بعد')}
                      </div>
                    )}
                    <div className={'tn-k'}>
                      {L ? 'Link an existing guarantee' : 'ربط بضمان موجود في السجل'}
                    </div>
                    <TnLinkSelect
                      value={''}
                      disabled={!canWrite}
                      onChange={(v) => v && link(t, v)}
                      list={tnBidList(G0, T0, t.id, num(t.bond), t.bank ? bankKey(t.bank) : '')}
                      amt={num(t.bond)}
                    />
                    <div className={'tn-acts'}>
                      <Button
                        variant={'outline'}
                        onClick={() =>
                          onAddG({
                            beneficiary: t.owner,
                            type: 'ابتدائي',
                            amount: num(t.bond) || '',
                            bank: t.bank || '',
                            purpose: t.name,
                            dept,
                            linkTender: t.id,
                            notes: L ? 'Added from tenders' : 'أضيف من المنافسات',
                          })
                        }
                      >
                        <Icon name={'Plus'} size={15} />
                        {L ? 'Issue a new guarantee for it' : 'إضافة ضمان جديد لها في السجل'}
                      </Button>
                    </div>
                  </React.Fragment>
                ) : (
                  <div>{t.bond || '—'}</div>
                )}
                <div className={'tn-acts tn-acts-end'}>
                  <Button variant={'outline'} onClick={() => setForm(t)}>
                    <Icon name={'Pencil'} size={15} />
                    {L ? 'Edit tender' : 'تعديل المنافسة'}
                  </Button>
                  <Button variant={'ghost'} onClick={() => delT(t)}>
                    <Icon name={'Trash2'} size={15} />
                    {L ? 'Delete' : 'حذف'}
                  </Button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      );
    };
  return (
    <div className={'flex flex-col gap-3'}>
      <div className={'flex flex-wrap items-end justify-between gap-3'}>
        <div>
          <h2 className={'font-display font-semibold text-base flex items-center gap-2'}>
            <Icon name={'Gavel'} size={18} className={'text-guar'} />
            {L ? 'Tenders' : 'المنافسات'}
          </h2>
          <div className={'text-xs text-muted'}>
            {L
              ? 'Bid bonds tracked against the guarantee register'
              : 'متابعة الضمانات الابتدائية لكل منافسة مقابل سجل الضمانات'}
            {last ? (
              <React.Fragment>
                {' · '}
                {L ? 'last import ' : 'آخر استيراد '}
                <N v={last} />
                {fileName ? ' · ' + fileName : ''}
              </React.Fragment>
            ) : null}
          </div>
        </div>
        <div className={'flex flex-wrap items-center gap-2'}>
          <div className={'tn-seg'} role={'group'} aria-label={L ? 'Department' : 'الإدارة'}>
            {DEPTS.filter((k) => k !== 'om' || T0.some((t) => t.dept === 'om')).map((k) => (
              <button
                key={k}
                type={'button'}
                aria-pressed={dept === k}
                className={dept === k ? 'on' : ''}
                onClick={() => {
                  (setDept(k), setFilt('all'), setQ(''));
                }}
              >
                {deptName(k, l)}{' '}
                <span className={'tn-cnt'}>{T0.filter((t) => t.dept === k).length}</span>
              </button>
            ))}
          </div>
          <input
            ref={fileRef}
            type={'file'}
            disabled={!canWrite}
            accept={'.xlsx,.xls'}
            className={'hidden'}
            onChange={(v) => {
              const z = v.target.files && v.target.files[0];
              ((v.target.value = ''), z && onFile(z));
            }}
          />
          <Button
            variant={'primary'}
            onClick={() =>
              setForm({
                dept,
              })
            }
          >
            <Icon name={'Plus'} size={16} />
            {L ? 'New tender' : 'منافسة جديدة'}
          </Button>
          <Button
            variant={'outline'}
            disabled={!canWrite}
            onClick={() => fileRef.current && fileRef.current.click()}
            title={
              L ? "Upload the department's tenders report (.xlsx)" : 'ارفع تقرير منافسات الإدارة (xlsx)'
            }
          >
            <Icon name={'Upload'} size={15} />
            {L ? `Import ${dn} file` : `استيراد ملف ${dn}`}
          </Button>
        </div>
      </div>
      <div className={'tn-kpis'}>
        {[
          [
            'all',
            L ? 'All tenders' : 'كل المنافسات',
            String(D.length),
            L
              ? `${sub} submitted · ${D.length - sub} not`
              : `${sub} مقدّمة · ${D.length - sub} لم يُقدَّم عليها`,
            '',
          ],
          [
            'open',
            L ? 'In progress' : 'قيد الإجراء',
            String(O.length),
            <React.Fragment>
              {L ? 'bid bonds ' : 'ضمانات '}
              <N v={compact(sumB(O), l)} />
            </React.Fragment>,
            '',
          ],
          [
            'rec',
            L ? 'To recover' : 'واجبة الاسترداد',
            <N v={sumB(R)} />,
            L
              ? `${R.length} active bonds on closed tenders`
              : `${R.length} ضمانات سارية لمنافسات خرجت منها وشنه`,
            R.length ? 'text-crit' : '',
          ],
          [
            'miss',
            L ? 'Not in register' : 'غير مسجلة بالسجل',
            String(M.length),
            <React.Fragment>
              <N v={sumB(M)} />
              {L ? ' SAR in report only' : ' ر.س في التقرير فقط'}
            </React.Fragment>,
            M.length ? 'text-warn' : '',
          ],
        ].map(([k, lab, v, s, tone]) => (
          <button
            key={k}
            type={'button'}
            aria-pressed={f === k}
            onClick={() => setFilt(f === k && k !== 'all' ? 'all' : k)}
            className={'tn-kpi' + (f === k ? ' on' : '')}
          >
            <span className={'tn-kpi-l'}>{lab}</span>
            <span className={'tn-kpi-v ' + tone}>{v}</span>
            <span className={'tn-kpi-s'}>{s}</span>
          </button>
        ))}
      </div>
      <div className={'bg-surface border border-line rounded-lg min-w-0'}>
        <div className={'px-4 pt-3 pb-2 flex flex-col gap-2 border-b border-line'}>
          <div className={'tn-bar'} role={'group'} aria-label={L ? 'Status breakdown' : 'توزيع الحالات'}>
            {TG_ORDER.filter((k) => cnt[k]).map((k) => (
              <button
                key={k}
                type={'button'}
                title={`${TG[k][l === 'en' ? 'en' : 'ar']} ${cnt[k]}`}
                aria-label={`${TG[k][l === 'en' ? 'en' : 'ar']} ${cnt[k]}`}
                className={TG[k].c + (sg && sg !== k ? ' dim' : '')}
                style={{
                  flex: cnt[k],
                }}
                onClick={() => {
                  (setSg(sg === k ? '' : k), setOp(null));
                }}
              />
            ))}
          </div>
          <div className={'flex flex-wrap items-center gap-2'}>
            {TG_ORDER.filter((k) => cnt[k]).map((k) => (
              <button
                key={k}
                type={'button'}
                aria-pressed={sg === k}
                className={'tn-chip' + (sg === k ? ' on' : '')}
                onClick={() => {
                  (setSg(sg === k ? '' : k), setOp(null));
                }}
              >
                <span className={'tn-dot ' + TG[k].c} />
                {TG[k][l === 'en' ? 'en' : 'ar']} <b>{cnt[k]}</b>
              </button>
            ))}
            <div className={'relative flex-1 min-w-[180px]'}>
              <span
                className={
                  'absolute inset-y-0 start-3 grid place-items-center text-muted pointer-events-none'
                }
              >
                <Icon name={'Search'} size={16} />
              </span>
              <input
                className={inputCls + ' ps-9'}
                placeholder={
                  L ? 'Search tender, owner or bond no.' : 'بحث بالمنافسة أو الجهة أو رقم الضمان'
                }
                value={q}
                onChange={(v) => setQ(v.target.value)}
              />
            </div>
          </div>
        </div>
        {Object.keys(bkc).length > 0 && (
          <div className={'flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-line'}>
            <span className={'text-xs text-muted'}>{L ? 'By bank:' : 'حسب البنك:'}</span>
            {Object.keys(bkc)
              .sort((a, b) => bkc[b] - bkc[a])
              .map((k) => {
                const nm = (G0.find((g) => bankKey(g.bank) === k) || {}).bank || k;
                return (
                  <button
                    key={k}
                    type={'button'}
                    title={bankLabel(k, l, nm)}
                    aria-pressed={bk === k}
                    onClick={() => setBk(bk === k ? 'all' : k)}
                    className={
                      'acc-lchip' + (bk === k ? ' on' : '') + (bk !== 'all' && bk !== k ? ' dim' : '')
                    }
                  >
                    <BankLogo k={k} name={bankLabel(k, l, nm)} size={'xs'} />
                    <span className={'acc-lchip-c'}>{bkc[k]}</span>
                  </button>
                );
              })}
          </div>
        )}
        <div className={'overflow-auto max-h-[760px]'}>
          <table className={'w-full text-sm tn-table'}>
            <thead className={'text-xs text-muted bg-surface2 sticky top-0 z-10'}>
              <tr>
                <th className={'w-10'}>{'#'}</th>
                <th>{L ? 'Tender / owner' : 'المنافسة / الجهة'}</th>
                <th className={'text-end'}>{L ? 'Bid value' : 'قيمة العرض'}</th>
                <th>{L ? 'Bid bond' : 'الضمان الابتدائي'}</th>
                <th>{L ? 'Status' : 'الحالة'}</th>
              </tr>
            </thead>
            <tbody className={'divide-y divide-line'}>
              {rows.map((x) => {
                const t = x.t,
                  open = op === t.id;
                return (
                  <React.Fragment key={t.id}>
                    <tr
                      id={'tnr-' + t.id}
                      className={'tn-row' + (open ? ' open' : '')}
                      tabIndex={0}
                      aria-expanded={open}
                      onClick={() => setOp(open ? null : t.id)}
                      onKeyDown={(v) => {
                        (v.key === 'Enter' || v.key === ' ') &&
                          (v.preventDefault(), setOp(open ? null : t.id));
                      }}
                    >
                      <td className={'text-muted text-xs'}>{t.no}</td>
                      <td>
                        <div className={'font-medium tn-name'}>{t.name}</div>
                        <div className={'text-xs text-muted'}>{t.owner}</div>
                      </td>
                      <td className={'text-end whitespace-nowrap'}>
                        {t.value ? <N v={t.value} /> : '—'}
                      </td>
                      <td className={'whitespace-nowrap'}>
                        {bankOf(x) && (
                          <span className={'tn-bk'}>
                            <BankLogo
                              k={bankOf(x)}
                              name={bankLabel(bankOf(x), l, x.g ? x.g.bank : t.bank)}
                              size={'xs'}
                            />
                            {x.g && (
                              <bdi dir={'ltr'} className={'tn-bno'}>
                                {x.g.number}
                              </bdi>
                            )}
                          </span>
                        )}
                        {typeof t.bond === 'number' ? (
                          <React.Fragment>
                            <N v={t.bond} />
                            {x.g ? (
                              <div className={'text-[11px] text-muted'}>
                                {G_ACTIVE.includes(gStatus(x.g)) && x.g.expiryDate ? (
                                  <React.Fragment>
                                    {L ? 'active until ' : 'سارٍ حتى '}
                                    <N v={x.g.expiryDate} />
                                  </React.Fragment>
                                ) : (
                                  STATUS[gStatus(x.g)][l]
                                )}
                              </div>
                            ) : (
                              <div className={'text-[11px] text-warn'}>
                                {L ? 'not in register' : 'غير مسجل'}
                              </div>
                            )}
                            {x.rec && (
                              <div className={'text-[11px] ' + (t.recoverAt ? 'text-ok' : 'text-crit')}>
                                {t.recoverAt
                                  ? L
                                    ? 'recovery requested'
                                    : 'طُلب الاسترداد'
                                  : L
                                    ? 'to recover'
                                    : 'يُسترد'}
                              </div>
                            )}
                          </React.Fragment>
                        ) : (
                          <span className={'text-xs text-muted'}>{t.bond || '—'}</span>
                        )}
                      </td>
                      <td>
                        <span className={'tn-pill ' + TG[t.group].c}>
                          {TG[t.group][l === 'en' ? 'en' : 'ar']}
                        </span>
                        {t.submitted === !1 && (
                          <span className={'tn-pill tn-g-ns'}>{L ? 'not submitted' : 'لم يُقدَّم'}</span>
                        )}
                        <div className={'text-[11px] text-muted mt-1 tn-note'}>
                          {t.notes && t.notes !== '-'
                            ? t.notes
                            : t.status && t.status !== '-'
                              ? t.status
                              : ''}
                        </div>
                      </td>
                    </tr>
                    {open && det(x)}
                  </React.Fragment>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={5} className={'px-3 py-10 text-center text-muted'}>
                    {D.length
                      ? L
                        ? 'No tenders match these filters.'
                        : 'لا توجد منافسات تطابق هذه الفلاتر.'
                      : L
                        ? `No ${dn} tenders yet. Import the department's report to start.`
                        : `لا توجد منافسات ${dn} بعد. استورد تقرير الإدارة للبدء.`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className={'px-4 py-2.5 border-t border-line text-[11px] text-muted'}>
          {L
            ? `${rows.length} of ${D.length} tenders · click a row for details`
            : `${rows.length} من ${D.length} منافسة · اضغط أي صف للتفاصيل`}
        </div>
      </div>
      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={
          form && form.id ? (L ? 'Edit tender' : 'تعديل منافسة') : L ? 'New tender' : 'منافسة جديدة'
        }
        width={'max-w-2xl'}
      >
        {form && (
          <TenderForm
            initial={form}
            guarantees={G0}
            tenders={T0}
            banks={banks}
            onCancel={() => setForm(null)}
            onSave={saveT}
          />
        )}
      </Modal>
    </div>
  );
}

function GuaranteesSection(p) {
  const l = useLang(),
    L = l === 'en',
    h = React.createElement,
    rd = (k, d) => {
      try {
        return localStorage.getItem(k) || d;
      } catch (e) {
        return d;
      }
    },
    [view, setView] = useState(() => rd('wsh-gview', 'reg')),
    [tdept, setTdept] = useState(() => rd('wsh-tdept', 'env')),
    [dp, setDp] = useState('all'),
    [stq, setStq] = useState('activeOnly'),
    [focus, setFocus] = useState(null),
    [draft, setDraft] = useState(null),
    [tf, setTf] = useState(null),
    tenders = p.store.tenders || [],
    idx = useTenderIndex(tenders, p.guarantees),
    tLinks = useMemo(() => {
      const m = {};
      idx.forEach((x) => {
        x.g && (m[x.g.id] = x.t);
      });
      return m;
    }, [idx]),
    R = idx.filter((x) => x.rec && !x.t.recoverAt),
    go = (v) => {
      setView(v);
      try {
        localStorage.setItem('wsh-gview', v);
      } catch (e) {}
    },
    sd = (v) => {
      setTdept(v);
      try {
        localStorage.setItem('wsh-tdept', v);
      } catch (e) {}
    };
  return (
    <section className={'flex flex-col gap-4'} id={'guarantees'}>
      <div className={'tn-top'}>
        <div
          className={'tn-seg tn-seg-lg'}
          role={'tablist'}
          aria-label={L ? 'Guarantees view' : 'عرض الضمانات'}
        >
          <button
            type={'button'}
            role={'tab'}
            aria-selected={view === 'reg'}
            className={view === 'reg' ? 'on' : ''}
            onClick={() => go('reg')}
          >
            <Icon name={'ShieldCheck'} size={15} />
            {L ? 'Guarantee register' : 'سجل الضمانات'}
          </button>
          <button
            type={'button'}
            role={'tab'}
            aria-selected={view === 'ten'}
            className={view === 'ten' ? 'on' : ''}
            onClick={() => go('ten')}
          >
            <Icon name={'Gavel'} size={15} />
            {L ? 'Tenders' : 'المنافسات'} <span className={'tn-cnt'}>{tenders.length}</span>
          </button>
        </div>
        <Button variant="outline" className="wsh-noprint" onClick={() => p.goTab('facilities')}>
          <Icon name="Landmark" size={16} />
          {L ? 'Facilities report' : 'تقرير التسهيلات'}
        </Button>
      </div>
      {R.length > 0 && (
        <div className={'tn-alert'} role={'status'}>
          <Icon name={'AlertTriangle'} size={16} />
          <span className={'flex-1'}>
            {L
              ? `${R.length} active bid bonds on tenders Washnah is out of · `
              : `${R.length} ضمانات ابتدائية سارية لمنافسات خرجت منها وشنه · `}
            <N v={R.reduce((s, x) => s + x.t.bond, 0)} />
            {L ? ' SAR to recover' : ' ر.س قابلة للاسترداد'}
          </span>
          <Button
            variant={'outline'}
            onClick={() => {
              const ds = [...new Set(R.map((x) => x.t.dept))];
              (ds.length === 1 && sd(ds[0]),
                go('ten'),
                setTimeout(
                  () =>
                    window.dispatchEvent(
                      new CustomEvent('tn-filter', {
                        detail: 'rec',
                      }),
                    ),
                  30,
                ));
            }}
          >
            {L ? 'Show them' : 'اعرضها'}
          </Button>
        </div>
      )}
      {view === 'reg' ? (
        <GuaranteesRegister
          {...p}
          dept={dp}
          stq={stq}
          focusNo={focus}
          draft={draft}
          tLinks={tLinks}
          onOpenT={(t) => {
            (sd(t.dept),
              setTf({
                id: t.id,
                k: Date.now(),
              }),
              go('ten'));
          }}
          dcards={
            <DeptCards guarantees={p.guarantees} dp={dp} setDp={setDp} stq={stq} setStq={setStq} />
          }
        />
      ) : (
        <TendersPanelHost
          tf={tf}
          tenders={tenders}
          guarantees={p.guarantees}
          store={p.store}
          run={p.run}
          ask={p.ask}
          dept={tdept}
          setDept={sd}
          onOpenG={(no) => {
            (setDp('all'),
              setStq('all'),
              go('reg'),
              setFocus({
                no,
                t: Date.now(),
              }));
          }}
          onAddG={(d) => {
            (go('reg'),
              setDraft({
                ...d,
                _t: Date.now(),
              }));
          }}
        />
      )}
    </section>
  );
}

function TendersPanelHost({ tf, ...p }) {
  const [k, setK] = useState(0),
    [init, setInit] = useState(null);
  useEffect(() => {
    const f = (e) => {
      (setInit(e.detail), setK((x) => x + 1));
    };
    return (window.addEventListener('tn-filter', f), () => window.removeEventListener('tn-filter', f));
  }, []);
  return (
    <TendersPanelInit key={k + '-' + (tf ? tf.k : 0)} init={init} initOp={tf ? tf.id : null} {...p} />
  );
}

function TendersPanelInit({ init, ...p }) {
  return <TendersPanel {...p} initF={init} />;
}

function GuaranteesRegister({
  guarantees: e,
  regsnap: t = [],
  meta: s,
  accounts: o,
  liabilities: r,
  onImport: c,
  canImport: a,
  store: i,
  ask: n,
  run: u,
  dept: dpF = 'all',
  stq: stq,
  focusNo: fN,
  draft: drf,
  dcards: dcEl,
  tLinks: tLk,
  onOpenT: oT,
}) {
  const canWrite = useDashboardWriteAccess();
  const cfG = useColFilters('guar', DIMS_GUAR),
    d = useT(),
    b = useLang(),
    S = useDueLabel(),
    h = useRef(null),
    [$, T] = useState(null),
    [L, _] = useState(!1),
    [j, E] = useState(''),
    [D, C] = useState('all'),
    [y, m] = useState('all'),
    [w, p] = useState('activeOnly'),
    [g, k] = useState({
      key: 'expiryDate',
      dir: 'asc',
    }),
    _tn1 = useEffect(() => {
      stq && p(stq);
    }, [stq]),
    _tn2 = useEffect(() => {
      if (fN) {
        (E(fN.no || ''),
          p('all'),
          C('all'),
          setTimeout(() => {
            const x = document.getElementById('g-search');
            x &&
              x.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
              });
          }, 150));
      }
    }, [fN]),
    _tn3 = useEffect(() => {
      if (drf) {
        const { _t, ...x } = drf;
        T(x);
      }
    }, [drf]),
    R = useBankSummary(e, s, o, r),
    H = useInline(i.saveGuarantee, 'guarantees'),
    P = e.filter((v) => !isFinancing(v.type)).filter((v) => G_ACTIVE.includes(gStatus(v))),
    M = (v, z = 'amount') => v.reduce((K, X) => K + num(X[z]), 0),
    F = P.filter((v) => daysUntil(v.expiryDate) <= 30),
    f = P.filter((v) => daysUntil(v.expiryDate) <= 90).sort((v, z) =>
      v.expiryDate.localeCompare(z.expiryDate),
    ),
    V = R.tot.cap ? ((R.tot.cap - R.tot.remain) / R.tot.cap) * 100 : null,
    W = s && s.syncedAt ? ymd(new Date(s.syncedAt)) : null,
    Y = [...new Set([...e.map((v) => v.bank), ...Object.keys((s && s.caps) || {})])]
      .filter(Boolean)
      .sort(),
    te = [...new Set(e.map((v) => v.type).filter(Boolean))].sort(),
    O = e
      .filter((v) => {
        const z = j.trim().toLowerCase(),
          K = `${v.beneficiary} ${v.number} ${v.purpose} ${v.type} ${v.bank}`.toLowerCase(),
          X = gStatus(v);
        return (
          (!z || K.includes(z)) &&
          (D === 'all' || bankKey(v.bank) === D) &&
          (y === 'all' || v.type === y) &&
          (w === 'all' ||
            (w === 'activeOnly'
              ? G_ACTIVE.includes(X)
              : w === 'closed'
                ? !G_ACTIVE.includes(X)
                : X === w)) &&
          (dpF === 'all' || (dpF === 'x' ? !v.dept : v.dept === dpF)) &&
          cfG.pass(v)
        );
      })
      .sort((v, z) => {
        const K = g.dir === 'asc' ? 1 : -1;
        return g.key === 'amount'
          ? (num(v.amount) - num(z.amount)) * K
          : String(v[g.key] || '\uFFFF').localeCompare(String(z[g.key] || '\uFFFF')) * K;
      }),
    Z = M(O.filter((v) => !isFinancing(v.type) && G_ACTIVE.includes(gStatus(v)))),
    ae = (v) => {
      T(null);
      const { linkTender: lt, ...g0 } = v,
        gid = g0.id || uid(),
        gg = {
          ...g0,
          id: gid,
        };
      u(
        async () => {
          await i.saveGuarantee(gg);
          const TT = i.tenders || [];
          if (lt !== void 0) {
            for (const o of TT.filter((x) => x.bondId === gid && x.id !== lt))
              await i.saveTender({
                ...o,
                bondId: '',
                bondNo: '',
              });
            const tt = lt && TT.find((x) => x.id === lt);
            tt &&
              (await i.saveTender({
                ...tt,
                bondId: gid,
                bondNo: gg.number || '',
                bank: gg.bank || tt.bank || '',
                bond: typeof tt.bond === 'number' && tt.bond > 0 ? tt.bond : num(gg.amount),
              }));
          }
        },
        v.id ? d('gUpd') : d('gAdd'),
      );
    },
    ee = (v) =>
      n({
        danger: !0,
        title: d('gDelT'),
        body: d('gDelB', v.beneficiary, v.number || '\u2014', money(v.amount)),
        action: d('del'),
        onConfirm: () => u(() => i.deleteGuarantee(v.id), d('gDeleted')),
      });
  return (
    <section className={'flex flex-col gap-4'} id={'guarantees'}>
      <div className={'flex flex-wrap items-end justify-between gap-3'}>
        <div>
          <h2 className={'font-display font-semibold text-base flex items-center gap-2'}>
            <Icon name={'ShieldCheck'} size={18} className={'text-guar'} />
            {d('gTitle')}
          </h2>
          <div className={'text-xs text-muted'}>
            {d('gSub')}
            {' \xB7 '}
            {b === 'ar'
              ? 'المصدر الوحيد للضمانات \xB7 ' + e.length + ' سجل'
              : 'Single source of guarantees \xB7 ' + e.length + ' records'}
          </div>
        </div>
        <div className={'flex flex-wrap items-center gap-2'}>
          <Button variant={'primary'} onClick={() => T({})}>
            <Icon name={'Plus'} size={16} />
            {d('gNew')}
          </Button>
          <Button variant={'outline'} onClick={() => _(!0)}>
            <Icon name={'SlidersHorizontal'} size={15} />
            {d('editCaps')}
          </Button>
          {canWrite && a && (
            <React.Fragment>
              <input
                ref={h}
                id={'g-import'}
                type={'file'}
                accept={'.csv,text/csv'}
                className={'hidden'}
                onChange={(v) => {
                  const z = v.target.files && v.target.files[0];
                  ((v.target.value = ''), z && z.text().then(c));
                }}
              />
              <Button
                variant={'ghost'}
                onClick={() => h.current && h.current.click()}
                title={d('gImportHint')}
              >
                <Icon name={'Upload'} size={15} />
                {d('gImport')}
              </Button>
            </React.Fragment>
          )}
        </div>
      </div>
      <PaidPanel liabilities={r} guarantees={e} store={i} run={u} />
      <div className={'grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4 gap-3'}>
        <Kpi
          icon={'ShieldCheck'}
          label={d('gkActive')}
          value={M(P)}
          sub={d('gkActiveSub', P.length)}
          tone={'text-guar'}
        />
        <Kpi icon={'Lock'} label={d('gkMargin')} value={M(P, 'marginAmount')} sub={d('gkMarginSub')} />
        <Kpi
          icon={'AlarmClock'}
          label={d('gk30')}
          value={M(F)}
          sub={d('gk30Sub', F.length)}
          tone={F.length ? 'text-crit' : 'text-ink'}
        />
        <Kpi
          icon={'Landmark'}
          label={d('bsRemain')}
          value={R.tot.remain}
          tone={R.tot.remain < 0 ? 'text-crit' : 'text-ok'}
          sub={
            V !== null
              ? `${d('gkUtil')}: ${V.toFixed(1)}% \xB7 ${d('bsCap')} ${compact(R.tot.cap, b)}`
              : d('bsNoCap')
          }
        >
          {V !== null && (
            <div className={'h-1.5 rounded-full bg-surface2 overflow-hidden'}>
              <div
                className={`h-full rounded-full ${V > 90 ? 'bg-crit' : V > 70 ? 'bg-warn' : 'bg-ok'}`}
                style={{
                  width: `${Math.min(100, Math.max(2, V))}%`,
                }}
              />
            </div>
          )}
        </Kpi>
      </div>
      <div className={'flex flex-col gap-2'}>
        <div className={'flex flex-wrap items-end justify-between gap-2'}>
          <div>
            <h3 className={'font-display font-semibold'}>{d('bsT')}</h3>
            <div className={'text-xs text-muted'}>
              {d('bsSub')}
              {' \xB7 '}
              {d('bsFilter')}
            </div>
          </div>
          {D !== 'all' && (
            <Button variant={'ghost'} onClick={() => C('all')}>
              <Icon name={'FilterX'} size={16} />
              {d('clear')}
            </Button>
          )}
        </div>
        <div className={'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3'}>
          {R.rows.map((v) => (
            <BankCard
              key={v.key}
              r={v}
              active={D === v.key}
              onClick={() => C(D === v.key ? 'all' : v.key)}
            />
          ))}
        </div>
        {R.rows.length > 0 && (
          <div className={'overflow-x-auto bg-surface border border-line rounded-lg'}>
            <table className={'w-full text-sm g-fit'}>
              <thead className={'text-xs text-muted bg-surface2/60'}>
                <tr>
                  <th className={'px-3 py-2 font-medium text-start'}>{d('thBank')}</th>
                  <th className={'px-3 py-2 font-medium text-end'}>{d('bsCap')}</th>
                  <th className={'px-3 py-2 font-medium text-end'}>{d('bsGuar')}</th>
                  <th className={'px-3 py-2 font-medium text-end'}>{d('bsLiab')}</th>
                  <th className={'px-3 py-2 font-medium text-end'}>{d('bsRemain')}</th>
                </tr>
              </thead>
              <tbody className={'divide-y divide-line'}>
                {R.rows.map((v) => (
                  <tr
                    key={v.key}
                    className={`hover:bg-surface2/50 cursor-pointer ${D === v.key ? 'bg-accent/8' : ''}`}
                    onClick={() => C(D === v.key ? 'all' : v.key)}
                  >
                    <td className={'px-3 py-2 font-medium'}>
                      <span className={'flex items-center gap-2.5'}>
                        <BankLogo k={v.key} name={bankLabel(v.key, b, v.name)} size={'xs'} />
                        <span className={'leading-tight'}>{bankLabel(v.key, b, v.name)}</span>
                      </span>
                    </td>
                    <td className={'px-3 py-2 text-end text-muted'}>
                      {v.cap ? <N v={v.cap} /> : '\u2014'}
                    </td>
                    <td className={'px-3 py-2 text-end text-guar'}>
                      <N v={v.guar} />
                    </td>
                    <td className={'px-3 py-2 text-end'}>
                      <N v={v.liab} />
                    </td>
                    <td
                      className={`px-3 py-2 text-end font-semibold ${v.cap ? (v.remain < 0 ? 'text-crit' : 'text-ok') : 'text-muted'}`}
                    >
                      {v.cap ? <N v={v.remain} /> : '\u2014'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className={'bg-accent/8 font-semibold border-t-2 border-accent/30'}>
                  <td className={'px-3 py-2.5'}>{d('bsTotal')}</td>
                  <td className={'px-3 py-2.5 text-end'}>
                    <N v={R.tot.cap} />
                  </td>
                  <td className={'px-3 py-2.5 text-end text-guar'}>
                    <N v={R.tot.guar} />
                  </td>
                  <td className={'px-3 py-2.5 text-end'}>
                    <N v={R.tot.liab} />
                  </td>
                  <td className={`px-3 py-2.5 text-end ${R.tot.remain < 0 ? 'text-crit' : 'text-ok'}`}>
                    <N v={R.tot.remain} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
      <GCharts rows={e} />
      {dcEl || null}
      <div className={'grid grid-cols-1 gap-4'}>
        <div className={'bg-surface border border-line rounded-lg min-w-0'}>
          <div
            className={
              'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line'
            }
          >
            <div>
              <h3 className={'font-display font-semibold'}>{d('gTableT')}</h3>
              <div className={'text-xs text-muted'}>
                {d('gCount', O.length, e.length)} <N v={Z} /> {d('sar')}
              </div>
            </div>
            <EditToggle ed={H} rows={e} run={u} />
            <datalist id={'g-bank-list-ie'}>
              {Y.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
            <datalist id={'g-type-list-ie'}>
              {[...new Set([...G_TYPES, ...te])].map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </div>
          <EditHint ed={H} />
          <div className={'flex flex-wrap gap-2 px-4 py-3 border-b border-line'}>
            <div className={'relative flex-1 min-w-[180px]'}>
              <span
                className={
                  'absolute inset-y-0 start-3 grid place-items-center text-muted pointer-events-none'
                }
              >
                <Icon name={'Search'} size={16} />
              </span>
              <input
                id={'g-search'}
                className={inputCls + ' ps-9'}
                placeholder={d('gSearch')}
                value={j}
                onChange={(v) => E(v.target.value)}
              />
            </div>
            <select
              id={'g-f-bank'}
              aria-label={d('thBank')}
              className={baseCtl}
              value={D}
              onChange={(v) => C(v.target.value)}
            >
              <option value={'all'}>{d('allBanks')}</option>
              {R.rows.map((v) => (
                <option key={v.key} value={v.key}>
                  {bankLabel(v.key, b, v.name)}
                </option>
              ))}
            </select>
            <select
              id={'g-f-type'}
              aria-label={d('thType')}
              className={baseCtl}
              value={y}
              onChange={(v) => m(v.target.value)}
            >
              <option value={'all'}>{d('allTypes')}</option>
              {te.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <select
              id={'g-f-st'}
              aria-label={d('thStatus')}
              className={baseCtl}
              value={w}
              onChange={(v) => p(v.target.value)}
            >
              <option value={'activeOnly'}>
                {STATUS.active[b]}
                {' + '}
                {STATUS.near[b]}
                {' + '}
                {STATUS.critical[b]}
              </option>
              <option value={'all'}>{d('allStatuses')}</option>
              <option value={'closed'}>
                {b === 'en' ? 'Expired + cancelled + settled' : 'المنتهية + الملغاة + المُصفّاة'}
              </option>
              {['critical', 'near', 'active', 'expired', 'cancelled', 'settled'].map((v) => (
                <option key={v} value={v}>
                  {STATUS[v][b]}
                </option>
              ))}
            </select>
          </div>
          <div className={'flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-line'}>
            {[...new Map(e.map((v) => [bankKey(v.bank), v.bank])).entries()]
              .sort((v, z) => bankLabel(v[0], b, v[1]).localeCompare(bankLabel(z[0], b, z[1])))
              .map(([v, z]) => (
                <button
                  key={v}
                  type={'button'}
                  title={bankLabel(v, b, z)}
                  aria-pressed={D === v}
                  onClick={() => C(D === v ? 'all' : v)}
                  className={
                    'acc-lchip' + (D === v ? ' on' : '') + (D !== 'all' && D !== v ? ' dim' : '')
                  }
                >
                  <BankLogo k={v} name={bankLabel(v, b, z)} size={'xs'} />
                  <span className={'acc-lchip-c'}>
                    {
                      e.filter(
                        (K) =>
                          bankKey(K.bank) === v && !isFinancing(K.type) && G_ACTIVE.includes(gStatus(K)),
                      ).length
                    }
                  </span>
                </button>
              ))}
          </div>
          <XfPanel
            cf={cfG}
            shown={O}
            valK={'amount'}
            defDim={'bank'}
            file={d('xfShGuar')}
            sheet={d('xfShGuar')}
            xcols={X_GUAR}
          />
          <div className={'overflow-auto max-h-[720px]'}>
            <table className={'w-full text-sm g-fit'}>
              <thead className={'text-xs text-muted bg-surface2 sticky top-0 z-10'}>
                <tr>
                  <SortHead
                    label={d('thBen')}
                    k={'beneficiary'}
                    sort={g}
                    setSort={k}
                    className={'text-start'}
                  />
                  <th className={'px-3 py-2.5 font-medium text-start'}>
                    {b === 'en' ? 'Department' : 'الإدارة'}
                  </th>
                  <th className={'px-3 py-2.5 font-medium text-start'}>{d('thType')}</th>
                  <th className={'px-3 py-2.5 font-medium text-start'}>{d('thGNo')}</th>
                  <th className={'px-3 py-2.5 font-medium text-start'}>{d('thBank')}</th>
                  <SortHead
                    label={d('thAmount')}
                    k={'amount'}
                    sort={g}
                    setSort={k}
                    className={'text-end'}
                  />
                  <th className={'px-3 py-2.5 font-medium text-end'}>{d('thMargin')}</th>
                  <SortHead
                    label={d('thExpiry')}
                    k={'expiryDate'}
                    sort={g}
                    setSort={k}
                    className={'text-start'}
                  />
                  <th className={'px-3 py-2.5 font-medium text-start'}>{d('thStatus')}</th>
                  <th className={'px-3 py-2.5 w-20'}>
                    <span className={'sr-only'}>{d('actions')}</span>
                  </th>
                </tr>
                <FilterRow
                  cf={cfG}
                  keys={[
                    'beneficiary',
                    'dept',
                    'type',
                    'number',
                    'bank',
                    'amount',
                    'margin',
                    'expiryDate',
                    'status',
                    null,
                  ]}
                />
              </thead>
              <tbody className={'divide-y divide-line'}>
                {O.map((v) => {
                  if (H.on) return <GuaranteeEditRow key={v.id} ed={H} g={v} />;
                  const z = gStatus(v),
                    K = isFinancing(v.type),
                    X = daysUntil(v.expiryDate);
                  return (
                    <tr
                      key={v.id}
                      className={`hover:bg-surface2/50 ${!G_ACTIVE.includes(z) || K ? 'opacity-60' : ''}`}
                    >
                      <td className={'px-3 py-2 font-medium max-w-[220px]'} title={v.purpose}>
                        {v.beneficiary}
                        {K && (
                          <span className={'block text-[10px] text-muted font-normal'}>
                            {d('gFinTag')}
                          </span>
                        )}
                      </td>
                      <td className={'px-3 py-2'}>
                        <DeptBadge k={v.dept} />
                        {tLk && tLk[v.id] && (
                          <button
                            type={'button'}
                            className={'tn-glink'}
                            title={tLk[v.id].name}
                            onClick={() => oT && oT(tLk[v.id])}
                          >
                            <Icon name={'Gavel'} size={12} />
                            {b === 'en' ? 'Tender' : 'منافسة'}
                            {' #'}
                            {tLk[v.id].no || ''}
                          </button>
                        )}
                      </td>
                      <td className={'px-3 py-2 text-muted whitespace-nowrap'}>{v.type}</td>
                      <td className={'px-3 py-2 font-mono text-[11px] text-muted g-num'}>
                        <bdi dir={'ltr'}>{v.number || '\u2014'}</bdi>
                      </td>
                      <td className={'px-3 py-2 text-muted text-xs'}>
                        <span className={'flex items-center gap-2'}>
                          <BankLogo
                            k={bankKey(v.bank)}
                            name={bankLabel(bankKey(v.bank), b, v.bank)}
                            size={'xs'}
                          />
                          <span className={'leading-tight'}>
                            {bankLabel(bankKey(v.bank), b, v.bank)}
                          </span>
                        </span>
                      </td>
                      <td className={'px-3 py-2 text-end font-semibold whitespace-nowrap'}>
                        <N v={num(v.amount)} />
                      </td>
                      <td className={'px-3 py-2 text-end text-muted whitespace-nowrap'}>
                        {num(v.marginAmount) ? (
                          <React.Fragment>
                            <N v={num(v.marginAmount)} />
                            <div className={'text-[10px]'}>
                              {v.marginPct}
                              {'%'}
                            </div>
                          </React.Fragment>
                        ) : (
                          '\u2014'
                        )}
                      </td>
                      <td className={'px-3 py-2 whitespace-nowrap'}>
                        <N v={v.expiryDate || '\u2014'} />
                        {G_ACTIVE.includes(z) && X !== null && (
                          <div className={`text-[11px] ${X <= 30 ? 'text-crit' : 'text-muted'}`}>
                            {S(X)}
                          </div>
                        )}
                      </td>
                      <td className={'px-3 py-2'}>
                        <StatusPill status={z} />
                      </td>
                      <td className={'px-2 py-1 whitespace-nowrap'}>
                        {v.attachment && (
                          <a
                            href={attUrl(v.attachment)}
                            target={'_blank'}
                            rel={'noopener'}
                            title={v.attachment.name || ''}
                            className={
                              'inline-grid place-items-center w-8 h-8 rounded-md text-accent hover:bg-surface2'
                            }
                          >
                            <Icon name={'Paperclip'} size={15} />
                          </a>
                        )}
                        <IconBtn icon={'Pencil'} label={d('edit')} onClick={() => T(v)} />
                        <IconBtn
                          icon={'Trash2'}
                          label={d('del')}
                          tone={'hover:!text-crit'}
                          onClick={() => ee(v)}
                        />
                      </td>
                    </tr>
                  );
                })}
                {!O.length && (
                  <tr>
                    <td colSpan={10} className={'px-3 py-10 text-center text-muted'}>
                      {d('noGMatch')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className={'px-4 py-2.5 border-t border-line text-[11px] text-muted'}>
            {d('gEditedNote')}
          </div>
        </div>
        <div className={'bg-surface border border-line rounded-lg flex flex-col min-w-0'}>
          <div className={'px-4 py-3 border-b border-line'}>
            <h3 className={'font-display font-semibold'}>{d('gUpcoming')}</h3>
          </div>
          <ol
            className={
              'wsh-glist grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 overflow-y-auto max-h-[460px]'
            }
          >
            {f.map((v) => {
              const z = daysUntil(v.expiryDate);
              return (
                <li key={v.id}>
                  <button
                    type={'button'}
                    disabled={!canWrite}
                    onClick={() => T(v)}
                    className={
                      'w-full text-start px-4 py-2.5 flex items-center gap-3 enabled:hover:bg-surface2/60 disabled:cursor-default'
                    }
                  >
                    <StatusPill status={gStatus(v)} />
                    <div className={'min-w-0 flex-1'}>
                      <div className={'text-sm font-medium truncate'} title={v.purpose}>
                        {v.beneficiary}
                      </div>
                      <div className={'text-[11px] text-muted truncate'}>
                        {v.type}
                        {' \xB7 '}
                        {bankLabel(bankKey(v.bank), b, v.bank)}
                      </div>
                    </div>
                    <div className={'text-end shrink-0'}>
                      <N v={compact(num(v.amount), b)} className={'text-sm font-semibold'} />
                      <div className={`text-[11px] ${z <= 30 ? 'text-crit' : 'text-muted'}`}>{S(z)}</div>
                    </div>
                  </button>
                </li>
              );
            })}
            {!f.length && <li className={'px-4 py-10 text-center text-sm text-muted'}>{d('gNone')}</li>}
          </ol>
        </div>
      </div>
      <Modal
        open={canWrite && !!$}
        onClose={() => T(null)}
        title={$ && $.id ? d('gEditT') : d('gAddT')}
        width={'max-w-2xl'}
      >
        {$ && (
          <GuaranteeForm
            initial={$}
            banks={Y}
            tenders={i.tenders || []}
            onCancel={() => T(null)}
            onSave={ae}
          />
        )}
      </Modal>
      <Modal open={L} onClose={() => _(!1)} title={d('capsT')}>
        {L && (
          <CapsForm
            rows={R.rows}
            duplicateLimits={i.duplicateLimits}
            onCancel={() => _(!1)}
            onSave={(v) => {
              (_(!1), u(() => i.saveCaps(v), d('capsSaved')));
            }}
          />
        )}
      </Modal>
    </section>
  );
}

function RegisterRecon({
  guarantees: e0,
  regsnap: t0,
  liabilities: s,
  meta: o,
  store: r,
  ask: c,
  run: a,
  onPickFile: i,
}) {
  const n = useT(),
    u = useLang(),
    [d, b] = useState(null),
    cov = (o && o.covered) || {},
    isCov = (x) => !!(x && x.number && cov[String(x.number).trim()]),
    e = useMemo(() => e0.filter((x) => !isCov(x)), [e0, o]),
    t = useMemo(() => t0.filter((x) => !isCov(x)), [t0, o]),
    covL = t0.filter(isCov),
    S = useMemo(() => reconcile(e, t), [e, t]),
    h = useMemo(() => {
      const C = {},
        y = (p, g) =>
          (C[p] = C[p] || {
            key: p,
            name: g,
            rg: 0,
            rf: 0,
            dg: 0,
            dl: 0,
          });
      (t.forEach((p) => {
        if (!G_ACTIVE.includes(gStatus(p))) return;
        const g = y(bankKey(p.bank), p.bank);
        isFinancing(p.type) ? (g.rf += num(p.amount)) : (g.rg += num(p.amount));
      }),
        e.forEach((p) => {
          isFinancing(p.type) ||
            !G_ACTIVE.includes(gStatus(p)) ||
            (y(bankKey(p.bank), p.bank).dg += num(p.amount));
        }),
        s.forEach((p) => {
          statusOf(p) !== 'paid' && (y(bankKey(p.bank), p.bank).dl += num(p.amount));
        }));
      const m = Object.values(C)
          .map((p) => ({
            ...p,
            rt: p.rg + p.rf,
            dt: p.dg + p.dl,
            diff: p.dg + p.dl - p.rg - p.rf,
          }))
          .sort((p, g) => g.rt - p.rt),
        w = m.reduce(
          (p, g) => (
            ['rg', 'rf', 'rt', 'dg', 'dl', 'dt', 'diff'].forEach((k) => (p[k] = (p[k] || 0) + g[k])),
            p
          ),
          {},
        );
      return {
        rows: m,
        tot: w,
      };
    }, [e, t, s]);
  if (!t.length)
    return (
      <div
        className={
          'rounded-lg border border-line bg-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3'
        }
      >
        <div className={'flex items-center gap-2 text-sm'}>
          <Icon name={'GitCompareArrows'} size={18} className={'text-muted'} />
          {n('rcNoSnap')}
        </div>
        <Button variant={'outline'} onClick={i}>
          <Icon name={'Upload'} size={15} />
          {n('rcRefresh')}
        </Button>
      </div>
    );
  const $ = Math.abs(h.tot.diff || 0) >= 0.5,
    T = !S.length && !$,
    L = d === null ? !T : d,
    _ = o && o.syncedAt ? ymd(new Date(o.syncedAt)) : '\u2014',
    j = S.filter((C) => C.kind !== 'onlyDash'),
    E = (C) =>
      C.kind === 'changed'
        ? {
            op: 'set',
            row: copyReg(C.r, C.d.id, C.d.dept),
          }
        : {
            op: 'set',
            row: copyReg(C.r, e.some((y) => y.id === C.r.id) ? 'g' + uid() : C.r.id),
          },
    D = (C, y) =>
      C === 'amount' || C === 'marginAmount'
        ? money(y)
        : C === 'bank'
          ? bankLabel(bankKey(y), u, y)
          : String(y != null ? y : '').trim() || '\u2014';
  return (
    <div className={`rounded-lg border ${T ? 'border-ok/40' : 'border-warn/50'} bg-surface`}>
      <div className={'flex flex-wrap items-center justify-between gap-3 px-4 py-3'}>
        <div className={'min-w-0'}>
          <div className={'flex flex-wrap items-center gap-2'}>
            <Icon name={'GitCompareArrows'} size={18} className={T ? 'text-ok' : 'text-warn'} />
            <h3 className={'font-display font-semibold'}>{n('rcT')}</h3>
            {T ? (
              <span
                className={
                  'text-xs rounded-full px-2 py-0.5 bg-ok/12 text-ok ring-1 ring-inset ring-ok/30'
                }
              >
                {n('rcMatch')}
              </span>
            ) : (
              <React.Fragment>
                {S.length > 0 && (
                  <span
                    className={
                      'text-xs rounded-full px-2 py-0.5 bg-warn/12 text-warn ring-1 ring-inset ring-warn/30'
                    }
                  >
                    {n('rcDiffs', S.length)}
                  </span>
                )}
                {$ && (
                  <span
                    className={
                      'text-xs rounded-full px-2 py-0.5 bg-crit/12 text-crit ring-1 ring-inset ring-crit/30'
                    }
                  >
                    {n('rcGap', money(Math.abs(h.tot.diff)))}
                  </span>
                )}
              </React.Fragment>
            )}
          </div>
          <div className={'text-xs text-muted mt-0.5'}>
            {n('rcSub', _, t.length)}
            {' \xB7 '}
            {n('rcRegT')} <N v={h.tot.rt} />
            {' \xB7 '}
            {n('rcDashT')} <N v={h.tot.dt} />
          </div>
        </div>
        <div className={'flex flex-wrap gap-2'}>
          <Button variant={'ghost'} onClick={() => b(!L)}>
            <Icon name={L ? 'ChevronUp' : 'ChevronDown'} size={16} />
            {n(L ? 'rcHide' : 'rcShow')}
          </Button>
          <Button variant={'outline'} onClick={i}>
            <Icon name={'Upload'} size={15} />
            {n('rcRefresh')}
          </Button>
          {j.length > 0 && (
            <Button
              variant={'primary'}
              onClick={() =>
                c({
                  title: n('rcAdoptAllT'),
                  body: n('rcAdoptAllB', j.length),
                  action: n('rcAdopt'),
                  onConfirm: () => a(() => r.adoptMany(j.map(E)), n('rcAdopted', j.length)),
                })
              }
            >
              <Icon name={'CheckCheck'} size={16} />
              {n('rcAdoptAll')}
            </Button>
          )}
        </div>
      </div>
      {covL.length > 0 && (
        <div className={'border-t border-line px-4 py-2.5 flex flex-col gap-1.5 text-xs bg-ok/5'}>
          {covL.map((x) => (
            <div key={x.id} className={'flex flex-wrap items-center gap-2'}>
              <Icon name={'Link2'} size={14} className={'text-ok'} />
              <span className={'text-ink font-medium'}>{n('rcCovItem')}</span>
              <span className={'text-muted'}>
                {bankLabel(bankKey(x.bank), u, x.bank)}
                {' · '}
                {financeTypeLabel(x.type, u)}
                {x.purpose ? ' · ' + x.purpose : ''}
                {' · '}
                <bdi dir={'ltr'}>{x.number}</bdi>
                {' · '}
                <N v={num(x.amount)} />
              </span>
              <button
                type={'button'}
                className={'text-accent hover:underline ms-auto'}
                onClick={() => {
                  const z = {
                    ...cov,
                  };
                  (delete z[String(x.number).trim()], a(() => r.saveCovered(z), n('rcCovUndone')));
                }}
              >
                {n('rcCovUndo')}
              </button>
            </div>
          ))}
        </div>
      )}
      {L && (
        <div className={'border-t border-line flex flex-col gap-4 p-4'}>
          <details className={'text-xs text-muted leading-6'}>
            <summary className={'cursor-pointer text-ink font-medium'}>{n('rcMethod')}</summary>
            <p className={'pt-1 max-w-3xl'}>{n('rcMethodB')}</p>
          </details>
          <div>
            <h4 className={'font-display font-semibold text-sm mb-2'}>{n('rcBankT')}</h4>
            <div className={'overflow-x-auto border border-line rounded-lg'}>
              <table className={'w-full text-sm min-w-[900px]'}>
                <thead className={'text-xs text-muted bg-surface2/60'}>
                  <tr>
                    <th className={'px-3 py-2 font-medium text-start'}>{n('thBank')}</th>
                    <th className={'px-3 py-2 font-medium text-end'}>{n('rcRegG')}</th>
                    <th className={'px-3 py-2 font-medium text-end'}>{n('rcRegF')}</th>
                    <th className={'px-3 py-2 font-medium text-end bg-surface2'}>{n('rcRegT')}</th>
                    <th className={'px-3 py-2 font-medium text-end'}>{n('rcDashG')}</th>
                    <th className={'px-3 py-2 font-medium text-end'}>{n('rcDashL')}</th>
                    <th className={'px-3 py-2 font-medium text-end bg-surface2'}>{n('rcDashT')}</th>
                    <th className={'px-3 py-2 font-medium text-end'}>{n('rcDiff')}</th>
                  </tr>
                </thead>
                <tbody className={'divide-y divide-line'}>
                  {h.rows.map((C) => {
                    const y = Math.abs(C.diff) >= 0.5;
                    return (
                      <tr key={C.key} className={y ? 'bg-crit/5' : ''}>
                        <td className={'px-3 py-2 font-medium whitespace-nowrap'}>
                          {bankLabel(C.key, u, C.name)}
                        </td>
                        <td
                          className={`px-3 py-2 text-end ${Math.abs(C.rg - C.dg) >= 0.5 ? 'text-crit font-semibold' : ''}`}
                        >
                          <N v={C.rg} />
                        </td>
                        <td
                          className={`px-3 py-2 text-end ${Math.abs(C.rf - C.dl) >= 0.5 ? 'text-crit font-semibold' : ''}`}
                        >
                          <N v={C.rf} />
                          {(() => {
                            const cv = covL
                              .filter((x) => bankKey(x.bank) === C.key)
                              .reduce((z, x) => z + num(x.amount), 0);
                            return cv > 0 ? (
                              <div
                                className={'text-[10.5px] text-ok font-normal whitespace-nowrap'}
                                title={n('rcCovTip')}
                              >
                                {n('rcCovIn')} <N v={cv} />
                              </div>
                            ) : null;
                          })()}
                        </td>
                        <td className={'px-3 py-2 text-end font-semibold bg-surface2/50'}>
                          <N v={C.rt} />
                        </td>
                        <td
                          className={`px-3 py-2 text-end ${Math.abs(C.rg - C.dg) >= 0.5 ? 'text-crit font-semibold' : ''}`}
                        >
                          <N v={C.dg} />
                        </td>
                        <td
                          className={`px-3 py-2 text-end ${Math.abs(C.rf - C.dl) >= 0.5 ? 'text-crit font-semibold' : ''}`}
                        >
                          <N v={C.dl} />
                        </td>
                        <td className={'px-3 py-2 text-end font-semibold bg-surface2/50'}>
                          <N v={C.dt} />
                        </td>
                        <td
                          className={`px-3 py-2 text-end font-semibold ${y ? 'text-crit' : 'text-ok'}`}
                        >
                          {y ? <N v={C.diff} /> : <Icon name={'Check'} size={16} className={'inline'} />}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className={'bg-accent/8 font-semibold border-t-2 border-accent/30'}>
                    <td className={'px-3 py-2.5'}>{n('total')}</td>
                    <td className={'px-3 py-2.5 text-end'}>
                      <N v={h.tot.rg || 0} />
                    </td>
                    <td className={'px-3 py-2.5 text-end'}>
                      <N v={h.tot.rf || 0} />
                    </td>
                    <td className={'px-3 py-2.5 text-end'}>
                      <N v={h.tot.rt || 0} />
                    </td>
                    <td className={'px-3 py-2.5 text-end'}>
                      <N v={h.tot.dg || 0} />
                    </td>
                    <td className={'px-3 py-2.5 text-end'}>
                      <N v={h.tot.dl || 0} />
                    </td>
                    <td className={'px-3 py-2.5 text-end'}>
                      <N v={h.tot.dt || 0} />
                    </td>
                    <td className={`px-3 py-2.5 text-end ${$ ? 'text-crit' : 'text-ok'}`}>
                      <N v={h.tot.diff || 0} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className={'text-[11px] text-muted mt-1.5'}>
              {n('rcFinCheck', money(h.tot.rf || 0), money(h.tot.dl || 0))}
            </div>
          </div>
          <div>
            <h4 className={'font-display font-semibold text-sm mb-2'}>{n('rcRecT')}</h4>
            {!S.length && <div className={'text-sm text-muted'}>{n('rcNone')}</div>}
            <div className={'flex flex-col gap-2'}>
              {S.map((C, y) => {
                const m = C.r || C.d,
                  w = {
                    changed: ['rcChanged', 'bg-warn/12 text-warn ring-warn/30'],
                    onlyReg: ['rcOnlyReg', 'bg-guar/12 text-guar ring-guar/30'],
                    onlyDash: ['rcOnlyDash', 'bg-crit/12 text-crit ring-crit/30'],
                  }[C.kind];
                return (
                  <div key={y} className={'rounded-md border border-line p-3 flex flex-col gap-2'}>
                    <div className={'flex flex-wrap items-start justify-between gap-2'}>
                      <div className={'min-w-0'}>
                        <div className={'flex flex-wrap items-center gap-2'}>
                          <span
                            className={`text-[11px] rounded-full px-2 py-0.5 ring-1 ring-inset ${w[1]}`}
                          >
                            {n(w[0])}
                          </span>
                          <span className={'text-sm font-medium'}>
                            {m.beneficiary || (C.d && C.d.beneficiary) || '\u2014'}
                          </span>
                        </div>
                        <div className={'text-xs text-muted mt-0.5'}>
                          {bankLabel(bankKey(m.bank), u, m.bank)}
                          {' \xB7 '}
                          {m.type}
                          {' \xB7 '}
                          <N v={num(m.amount)} />
                          {' \xB7 '}
                          {m.expiryDate || '\u2014'}
                          {m.number ? (
                            <React.Fragment>
                              {' \xB7 '}
                              <bdi dir={'ltr'}>{m.number}</bdi>
                            </React.Fragment>
                          ) : null}
                        </div>
                      </div>
                      <div className={'flex gap-2'}>
                        {C.kind === 'changed' && (
                          <Button
                            variant={'outline'}
                            className={'h-8 text-xs'}
                            onClick={() => a(() => r.adoptMany([E(C)]), n('rcDone'))}
                          >
                            <Icon name={'ArrowDownToLine'} size={14} />
                            {n('rcAdopt')}
                          </Button>
                        )}
                        {C.kind === 'onlyReg' && (
                          <Button
                            variant={'outline'}
                            className={'h-8 text-xs'}
                            onClick={() => a(() => r.adoptMany([E(C)]), n('rcDone'))}
                          >
                            <Icon name={'Plus'} size={14} />
                            {n('rcAdd')}
                          </Button>
                        )}
                        {C.kind !== 'onlyDash' && C.r && C.r.number && (
                          <Button
                            variant={'outline'}
                            className={'h-8 text-xs'}
                            title={n('rcCovTip')}
                            onClick={() =>
                              a(
                                () =>
                                  r.saveCovered({
                                    ...cov,
                                    [String(C.r.number).trim()]: {
                                      amount: num(C.r.amount),
                                      bank: C.r.bank,
                                      purpose: C.r.purpose || '',
                                      at: ymd(new Date()),
                                    },
                                  }),
                                n('rcCovDone'),
                              )
                            }
                          >
                            <Icon name={'Link2'} size={14} />
                            {n('rcCovBtn')}
                          </Button>
                        )}
                        {C.kind === 'onlyDash' && (
                          <Button
                            variant={'outline'}
                            className={'h-8 text-xs text-crit'}
                            onClick={() =>
                              c({
                                danger: !0,
                                title: n('rcDelT'),
                                body: n('rcDelB', C.d.beneficiary || '\u2014', money(C.d.amount)),
                                action: n('del'),
                                onConfirm: () =>
                                  a(
                                    () =>
                                      r.adoptMany([
                                        {
                                          op: 'del',
                                          id: C.d.id,
                                        },
                                      ]),
                                    n('rcDone'),
                                  ),
                              })
                            }
                          >
                            <Icon name={'Trash2'} size={14} />
                            {n('rcDelete')}
                          </Button>
                        )}
                      </div>
                    </div>
                    {C.kind === 'changed' && (
                      <div className={'overflow-x-auto'}>
                        <table className={'text-xs min-w-[420px]'}>
                          <thead className={'text-muted'}>
                            <tr>
                              <th className={'pe-4 py-1 text-start font-medium'} />
                              <th className={'pe-4 py-1 text-start font-medium'}>{n('rcReg')}</th>
                              <th className={'py-1 text-start font-medium'}>{n('rcDash')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {C.diffs.map((p) => (
                              <tr key={p}>
                                <td className={'pe-4 py-0.5 text-muted whitespace-nowrap'}>
                                  {n('f_' + p)}
                                </td>
                                <td className={'pe-4 py-0.5 text-guar max-w-[260px] break-words'}>
                                  {D(p, C.r[p])}
                                </td>
                                <td className={'py-0.5 text-ink max-w-[260px] break-words'}>
                                  {D(p, C.d[p])}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {S.some((C) => C.kind !== 'onlyReg') && (
              <div className={'text-[11px] text-muted mt-2'}>{n('rcPushHint')}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export { FacilitiesSection, GuaranteesSection };
