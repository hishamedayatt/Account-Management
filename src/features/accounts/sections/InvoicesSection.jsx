import {
  COLLECTED_N,
  ENTITY_META,
  ENT_LOGOS,
  G_ACTIVE,
  LAST_STEP,
  PHASES,
  PSTATE,
  STAGES,
  STAGE_BY_N,
  STAGE_META,
  STAGE_OPTIONS,
  bankKey,
  bankLabel,
  bucketOf,
  compact,
  daysUntil,
  entName,
  gStatus,
  invTotals,
  isFinancing,
  latestAccDate,
  money,
  normName,
  num,
  parseDate,
  projEnt,
  projName,
  projectState,
  projectStats,
  stageInfo,
  statusOf,
  todayMidnight,
  ymd,
} from '../model';
import {
  derivePayments,
  num as procNum,
  parseDateInput as parseProcDate,
  poCur,
  toSAR,
} from '@/features/procurement/model';
import { accountLogo } from '../assets';
import { useDashboardWriteAccess } from '@/lib/auth/DashboardAccess';
import { useFormValidation } from '@/components/FormErrors';
import { followupContactsForm } from '../data/formSchemas';
import { MONTHS, useEffect, useLang, useMemo, useRef, useState, useT } from '../translations';
import React from 'react';
import {
  Button,
  EntLogo,
  Field,
  IconBtn,
  Kpi,
  Modal,
  MultiSelect,
  N,
  SortHead,
  StagePill,
  StatusPill,
  baseCtl,
  inputCls,
  useDueLabel,
} from '../components/controls';
import { Icon } from '../components/Icon';
import {
  DIMS_INV,
  DIMS_PROJ,
  FilterRow,
  X_INV,
  X_PROJ,
  XfPanel,
  useColFilters,
} from '../components/tableFilters';
import { EditHint, EditToggle, InvoiceEditRow, useInline } from '../components/inlineEditing';
import { InvoiceForm, ProjectForm } from '../components/forms';

function fuData(ent, items, c, lang) {
  const L = lang === 'en',
    d = ymd(todayMidnight()),
    en = entName(ent, lang),
    byP = {};
  items.forEach((x) => {
    (byP[x.project] = byP[x.project] || []).push(x);
  });
  const groups = Object.keys(byP)
    .sort((a, b) => String(a).localeCompare(String(b), 'ar'))
    .map((p) => ({
      p,
      name: L ? projName(p, 'en') : p,
      items: byP[p],
      sum: byP[p].reduce((a, x) => a + num(x.amount), 0),
    }));
  return {
    L,
    d,
    en,
    groups,
    tot: items.reduce((s, x) => s + num(x.amount), 0),
    n: items.length,
    stg: (x) => {
      const st = stageInfo(x);
      return st
        ? st.n <= LAST_STEP
          ? `${st[lang]} (${L ? st.n + ' of ' + LAST_STEP : st.n + ' من ' + LAST_STEP})`
          : st[lang]
        : x.stage || '';
    },
    cur: (v) => (L ? `SAR ${money(v)}` : `${money(v)} ر.س`),
    subj: L
      ? `Follow-up on outstanding invoices \u2014 ${en} \u2014 ${d}`
      : `متابعة صرف المستخلصات \u2014 ${en} \u2014 ${d}`,
    greet: L
      ? `${c.name || 'Dear ' + en + ' team'},`
      : c.name
        ? `${c.name}،`
        : `السادة / ${en} المحترمين،`,
    salam: L ? '' : 'السلام عليكم ورحمة الله وبركاته،',
    intro: L
      ? `We would like to follow up on the invoices submitted to you that remain unpaid as of ${d}. The details are below.`
      : 'نود متابعة سعادتكم بخصوص المستخلصات المرفوعة لديكم والتي لم يتم صرفها حتى تاريخه، وبياناتها كالتالي:',
    ask: L
      ? 'We would appreciate an update on the expected payment date, or any remarks we need to address on our side.'
      : 'نأمل التكرم بالاطلاع والإفادة عن موعد الصرف المتوقع، أو إبلاغنا بأي ملاحظات تتطلب استكمالها من طرفنا.',
    close1: L ? 'Best regards,' : 'وتقبلوا خالص التحية والتقدير،',
    close2: L ? 'Washnah' : 'شركة وشنة',
  };
}

function fuGen(ent, items, c, lang) {
  const D = fuData(ent, items, c, lang),
    L = D.L,
    line = '\u2500'.repeat(22),
    ln = [D.greet];
  D.salam && ln.push(D.salam);
  ln.push(
    '',
    D.intro,
    '',
    L ? 'Summary' : 'ملخص المتابعة',
    `\u2022 ${L ? 'Client' : 'الجهة'}: ${D.en}`,
    `\u2022 ${L ? 'Number of invoices' : 'عدد المستخلصات'}: ${D.n}`,
    `\u2022 ${L ? 'Total amount' : 'إجمالي المبالغ'}: ${D.cur(D.tot)}`,
    `\u2022 ${L ? 'Follow-up date' : 'تاريخ المتابعة'}: ${D.d}`,
    '',
  );
  let i = 0;
  D.groups.forEach((g) => {
    ln.push(
      line,
      `${L ? 'Project:' : 'مشروع'} ${g.name}`,
      `${L ? 'Invoices' : 'عدد المستخلصات'}: ${g.items.length}  |  ${L ? 'Subtotal' : 'الإجمالي'}: ${D.cur(g.sum)}`,
      line,
    );
    g.items.forEach((x) => {
      i++;
      ln.push(`${i}. ${L ? 'Invoice no.' : 'مستخلص رقم'} ${x.mostakhlasNo || '\u2014'}`);
      x.claimNo && ln.push(`    - ${L ? 'Claim no.' : 'رقم المطالبة'}: ${x.claimNo}`);
      x.period && ln.push(`    - ${L ? 'Period' : 'الفترة'}: ${x.period}`);
      ln.push(`    - ${L ? 'Amount' : 'المبلغ'}: ${D.cur(x.amount)}`);
      const s = D.stg(x);
      s && ln.push(`    - ${L ? 'Approval stage' : 'مرحلة الاعتماد'}: ${s}`);
      ln.push(
        `    - ${L ? 'Expected payment' : 'الصرف المتوقع'}: ${x.expectedDate ? x.expectedDate + (x.expectedDate < D.d ? (L ? ' (overdue)' : ' (متأخر)') : '') : L ? 'Not set' : 'غير محدد'}`,
        '',
      );
    });
  });
  ln.push(
    line,
    `${L ? 'Grand total' : 'الإجمالي العام'}: ${D.n} ${L ? (D.n === 1 ? 'invoice' : 'invoices') : 'مستخلص'} \u2014 ${D.cur(D.tot)}`,
    line,
    '',
    D.ask,
    '',
    D.close1,
    D.close2,
  );
  return {
    subj: D.subj,
    body: ln.join('\n'),
  };
}

function fuHtml(ent, items, c, lang) {
  const D = fuData(ent, items, c, lang),
    L = D.L,
    al = L ? 'left' : 'right',
    op = L ? 'right' : 'left',
    col = (ENTITY_META[ent] || {}).c || '#1f6f5c',
    E = (s) =>
      String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;'),
    font = "font-family:Tahoma,'Segoe UI',Arial,sans-serif;",
    td = 'padding:8px 10px;border:1px solid #d9dee3;font-size:15px;vertical-align:middle;color:#1f2937;',
    th = `padding:9px 10px;border:1px solid ${col};background:${col};color:#ffffff;font-size:15px;font-weight:bold;text-align:center;white-space:nowrap;`,
    nm = 'direction:ltr;unicode-bidi:embed;white-space:nowrap;text-align:center;',
    p = (x) => `<p style="margin:0 0 10px;font-size:16px;line-height:1.8;color:#1f2937;">${E(x)}</p>`,
    sm = [
      [L ? 'Client' : 'الجهة', E(D.en), 0],
      [L ? 'Number of invoices' : 'عدد المستخلصات', D.n, 1],
      [L ? 'Total amount (SAR)' : 'إجمالي المبالغ (ر.س)', E(money(D.tot)), 1],
      [L ? 'Follow-up date' : 'تاريخ المتابعة', D.d, 1],
    ],
    hd = [
      '#',
      L ? 'Invoice no.' : 'رقم المستخلص',
      L ? 'Claim no.' : 'رقم المطالبة',
      L ? 'Period' : 'الفترة',
      L ? 'Amount (SAR)' : 'المبلغ (ر.س)',
      L ? 'Approval stage' : 'مرحلة الاعتماد',
      L ? 'Expected payment' : 'الصرف المتوقع',
    ],
    bg = 'background:#f3f6f5;';
  let h =
    `<div dir="${L ? 'ltr' : 'rtl'}" style="${font}color:#1f2937;text-align:${al};max-width:920px;border:1px solid #d5d9e8;border-top:5px solid #2a337e;border-radius:12px;padding:18px 22px;background:#ffffff;">` +
    `<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:0 0 14px;border-bottom:2px solid #842d0f;"><tr><td style="padding:0 0 10px;text-align:${al};"><img src="${accountLogo}" width="130" alt="Washnah" style="display:inline-block;height:auto;border:0;"></td></tr></table>` +
    p(D.greet) +
    (D.salam ? p(D.salam) : '') +
    p(D.intro);
  h +=
    `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;margin:8px 0 18px;${font}"><tr>` +
    sm
      .map(
        ([k, v, isN]) =>
          `<td style="padding:10px 12px;border:1px solid #d9dee3;${bg}text-align:center;width:25%;"><div style="font-size:14px;color:#6b7280;margin-bottom:4px;">${k}</div><div style="font-size:17px;font-weight:bold;color:${isN ? '#111827' : col};${isN ? 'direction:ltr;unicode-bidi:embed;white-space:nowrap;' : ''}">${v}</div></td>`,
      )
      .join('') +
    '</tr></table>';
  h += `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;${font}"><thead><tr>${hd.map((x) => `<th style="${th}">${x}</th>`).join('')}</tr></thead><tbody>`;
  let i = 0;
  D.groups.forEach((g) => {
    h += `<tr><td colspan="7" style="${td}background:#e7eeec;font-weight:bold;font-size:16px;color:#111827;text-align:${al};">${L ? 'Project:' : 'مشروع'} ${E(g.name)} <span style="font-weight:normal;color:#6b7280;font-size:14px;">\u2014 ${g.items.length} ${L ? 'invoices' : 'مستخلص'}</span></td></tr>`;
    g.items.forEach((x) => {
      i++;
      const od = x.expectedDate && x.expectedDate < D.d;
      h += `<tr style="background:${i % 2 ? '#ffffff' : '#fafbfb'};"><td style="${td}${nm}color:#6b7280;">${i}</td><td style="${td}${nm}font-weight:bold;">${E(x.mostakhlasNo || '\u2014')}</td><td style="${td}${nm}">${E(x.claimNo || '\u2014')}</td><td style="${td}text-align:center;">${E(x.period || '\u2014')}</td><td style="${td}${nm}font-weight:bold;">${E(money(x.amount))}</td><td style="${td}text-align:${al};">${E(D.stg(x) || '\u2014')}</td><td style="${td}text-align:center;white-space:nowrap;${od ? 'color:#b42318;font-weight:bold;' : ''}">${x.expectedDate ? `<span style="direction:ltr;unicode-bidi:embed;">${E(x.expectedDate)}</span>` + (od ? `<br><span style="font-size:13px;">${L ? 'overdue' : 'متأخر'}</span>` : '') : L ? 'Not set' : 'غير محدد'}</td></tr>`;
    });
    h += `<tr><td colspan="4" style="${td}${bg}text-align:${op};color:#374151;">${L ? 'Project subtotal' : 'إجمالي المشروع'}</td><td style="${td}${nm}${bg}font-weight:bold;">${E(money(g.sum))}</td><td colspan="2" style="${td}${bg}"></td></tr>`;
  });
  h +=
    `</tbody><tfoot><tr><td colspan="4" style="${td}background:${col};color:#ffffff;font-weight:bold;text-align:${op};">${L ? 'Grand total' : 'الإجمالي العام'} (${D.n} ${L ? 'invoices' : 'مستخلص'})</td><td style="${td}${nm}background:${col};color:#ffffff;font-weight:bold;font-size:16px;">${E(money(D.tot))}</td><td colspan="2" style="${td}background:${col};"></td></tr></tfoot></table><div style="height:16px;line-height:16px;">&nbsp;</div>` +
    p(D.ask) +
    `<p style="margin:16px 0 0;font-size:16px;line-height:1.8;color:#1f2937;">${E(D.close1)}<br><b>${E(D.close2)}</b></p></div>`;
  return h;
}

function FollowupModal({ open: o, onClose: oc, invoices: inv, store: st, run: run, initEnt: ie }) {
  const t = useT(),
    lang = useLang(),
    { feedback, validate, clear } = useFormValidation(followupContactsForm, lang),
    h = React.createElement,
    today = ymd(todayMidnight()),
    fu = st.followup || {},
    contacts = fu.contacts || {},
    log = fu.log || {},
    out = useMemo(() => inv.filter((x) => bucketOf(x) !== 'collected'), [inv]),
    ents = useMemo(() => {
      const ks = [
        ...Object.keys(ENTITY_META),
        ...new Set(out.map((x) => x.entity).filter((k) => k && !ENTITY_META[k])),
      ];
      return ks.map((k) => {
        const it = out
          .filter((x) => x.entity === k)
          .sort(
            (a, b) =>
              String(a.project).localeCompare(String(b.project), 'ar') ||
              String(a.expectedDate || '\uFFFF').localeCompare(String(b.expectedDate || '\uFFFF')),
          );
        return {
          k,
          items: it,
          total: it.reduce((s, x) => s + num(x.amount), 0),
        };
      });
    }, [out]),
    first =
      (ie && ie.length === 1 ? ie[0] : null) || (ents.find((e) => e.items.length) || ents[0] || {}).k,
    [ent, setEnt] = useState(first),
    [ex, setEx] = useState({}),
    [cf, setCf] = useState({
      to: '',
      cc: '',
      name: '',
      phone: '',
    }),
    [subj, setSubj] = useState(''),
    [body, setBody] = useState(''),
    [dirty, setDirty] = useState(!1),
    [fmt, setFmt] = useState('rich'),
    cur = ents.find((e) => e.k === ent) || {
      items: [],
      total: 0,
    },
    exs = ex[ent] || [],
    chosen = cur.items.filter((x) => !exs.includes(x.id)),
    chosenTot = chosen.reduce((s, x) => s + num(x.amount), 0),
    c0 = contacts[ent] || {},
    c0k = JSON.stringify(c0);
  useEffect(() => {
    o && setEnt(first);
  }, [o]);
  useEffect(() => {
    clear();
    (setCf({
      to: c0.to || '',
      cc: c0.cc || '',
      name: c0.name || '',
      phone: c0.phone || '',
    }),
      setDirty(!1));
  }, [ent, o, c0k, clear]);
  const genKey =
    ent + '|' + chosen.map((x) => x.id).join(',') + '|' + cf.name + '|' + lang + '|' + chosenTot;
  useEffect(() => {
    if (!dirty) {
      const g = fuGen(ent, chosen, cf, lang);
      (setSubj(g.subj), setBody(g.body));
    }
  }, [genKey, dirty]);
  if (!o) return null;
  const save = (extra, msg) => {
      if (!validate({ to: tos, cc: ccs })) return;
      return run(
        () =>
          st.saveFollowup({
            ...fu,
            contacts: {
              ...contacts,
              [ent]: {
                ...cf,
              },
            },
            ...extra,
          }),
        msg,
      );
    },
    logIt = (via, silent) =>
      save(
        {
          log: {
            ...log,
            [ent]: [
              {
                at: new Date().toISOString(),
                n: chosen.length,
                total: chosenTot,
                via,
              },
              ...(log[ent] || []),
            ].slice(0, 20),
          },
        },
        silent ? null : t('fuLogged'),
      ),
    tos = cf.to.split(/[,;\s]+/).filter(Boolean),
    ccs = cf.cc.split(/[,;\s]+/).filter(Boolean),
    openMail = (event, rich) => {
      if (!validate({ to: tos, cc: ccs })) {
        event.preventDefault();
        document.getElementById('fu-' + (tos.some(address => !followupContactsForm.shape.to.element.safeParse(address).success) ? 'to' : 'cc'))?.focus();
        return;
      }
      if (rich) copyRich(true);
      logIt('email', rich);
    },
    mail =
      'mailto:' +
      tos.join(',') +
      '?' +
      [
        ccs.length ? 'cc=' + ccs.join(',') : '',
        'subject=' + encodeURIComponent(subj),
        'body=' + encodeURIComponent(body),
      ]
        .filter(Boolean)
        .join('&'),
    wa =
      'https://wa.me/' +
      (cf.phone || '').replace(/\D/g, '') +
      '?text=' +
      encodeURIComponent(subj + '\n\n' + body),
    long = mail.length > 6000,
    html = fuHtml(ent, chosen, cf, lang),
    mailRich =
      'mailto:' +
      tos.join(',') +
      '?' +
      [ccs.length ? 'cc=' + ccs.join(',') : '', 'subject=' + encodeURIComponent(subj)]
        .filter(Boolean)
        .join('&'),
    copyRich = async (pm) => {
      let ok = !1;
      try {
        if (navigator.clipboard && window.ClipboardItem) {
          (await navigator.clipboard.write([
            new ClipboardItem({
              'text/html': new Blob([html], {
                type: 'text/html',
              }),
              'text/plain': new Blob([body], {
                type: 'text/plain',
              }),
            }),
          ]),
            (ok = !0));
        }
      } catch {}
      if (!ok)
        try {
          const dv = document.createElement('div');
          ((dv.contentEditable = 'true'),
            (dv.style.cssText = 'position:fixed;left:-10000px;top:0;background:#fff;'),
            (dv.innerHTML = html),
            document.body.appendChild(dv));
          const rg = document.createRange();
          rg.selectNodeContents(dv);
          const sl = window.getSelection();
          (sl.removeAllRanges(),
            sl.addRange(rg),
            (ok = document.execCommand('copy')),
            sl.removeAllRanges(),
            dv.remove());
        } catch {}
      window.__flash && window.__flash(t(ok ? (pm ? 'fuPasteHint' : 'fuCopiedRich') : 'fuCopyErr'), !ok);
    },
    copy = async () => {
      const tx = subj + '\n\n' + body;
      let ok = !1;
      try {
        (await navigator.clipboard.writeText(tx), (ok = !0));
      } catch {}
      if (!ok)
        try {
          const ta = document.createElement('textarea');
          ((ta.value = tx),
            (ta.style.position = 'fixed'),
            (ta.style.opacity = '0'),
            document.body.appendChild(ta),
            ta.select(),
            (ok = document.execCommand('copy')),
            ta.remove());
        } catch {}
      window.__flash && window.__flash(t(ok ? 'fuCopied' : 'fuCopyErr'), !ok);
    },
    fld = (k, lab, ph, ltr) => (
      <Field label={lab} id={'fu-' + k} feedback={feedback(k)}>
        <input
          id={'fu-' + k}
          className={inputCls}
          dir={ltr ? 'ltr' : void 0}
          value={cf[k]}
          placeholder={ph || ''}
          onChange={(ev) =>
            setCf({
              ...cf,
              [k]: ev.target.value,
            })
          }
        />
      </Field>
    ),
    lk =
      'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium px-3 h-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
    dis = !chosen.length,
    hist = log[ent] || [],
    waB = dis ? (
      <Button variant={'outline'} disabled={!0}>
        <Icon name={'MessageCircle'} size={16} />
        {t('fuWa')}
      </Button>
    ) : (
      <a
        href={wa}
        target={'_blank'}
        rel={'noopener noreferrer'}
        onClick={() => logIt('wa')}
        className={lk + ' border border-line text-ink hover:bg-surface2'}
      >
        <Icon name={'MessageCircle'} size={16} className={'text-ok'} />
        {t('fuWa')}
      </a>
    ),
    markB = (
      <Button variant={'ghost'} onClick={() => logIt('manual')} disabled={dis}>
        <Icon name={'CheckCheck'} size={16} />
        {t('fuMark')}
      </Button>
    );
  return (
    <Modal open={!0} onClose={oc} title={t('fuTitle')} width={'max-w-5xl'}>
      <p className={'text-xs text-muted mb-4 leading-6'}>{t('fuSub')}</p>
      <div className={'grid grid-cols-1 md:grid-cols-[230px_1fr] gap-4'}>
        <div className={'flex md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-1'}>
          {ents.map((e) => {
            const on = e.k === ent,
              l = (log[e.k] || [])[0];
            return (
              <button
                key={e.k}
                type={'button'}
                onClick={() => setEnt(e.k)}
                className={`text-start shrink-0 w-[210px] md:w-auto rounded-lg border p-3 flex items-start gap-2.5 ${on ? 'border-accent ring-2 ring-accent/30 bg-accent/5' : 'border-line hover:bg-surface2/60'} ${e.items.length ? '' : 'opacity-60'}`}
              >
                {ENT_LOGOS[e.k] ? (
                  <EntLogo k={e.k} size={'card'} full={!0} />
                ) : (
                  <span
                    className={
                      'w-8 h-8 rounded-md grid place-items-center text-white text-[11px] font-bold shrink-0'
                    }
                    style={{
                      background: (ENTITY_META[e.k] || {}).c || '#7a7a7a',
                    }}
                  >
                    {String(e.k).slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className={'min-w-0 flex-1'}>
                  <span className={'block text-sm font-medium leading-tight'}>{entName(e.k, lang)}</span>
                  <span className={'block text-xs text-muted mt-0.5'}>
                    {e.items.length} {t('invUnit')}
                    {' \xB7 '}
                    <N v={compact(e.total, lang)} />
                  </span>
                  <span className={`block text-[11px] mt-1 ${l ? 'text-ok' : 'text-muted'}`}>
                    {l ? (
                      <React.Fragment>
                        {t('fuLast')}
                        {': '}
                        <N v={l.at.slice(0, 10)} />
                      </React.Fragment>
                    ) : (
                      t('fuNever')
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className={'min-w-0 flex flex-col gap-4'}>
          <form noValidate className={'rounded-lg border border-line p-3 grid grid-cols-1 sm:grid-cols-2 gap-3'}
            onSubmit={(event) => { event.preventDefault(); save({}, t('fuSavedC')); }}>
            {fld('to', t('fuTo'), 'name@example.com', !0)}
            {fld('cc', t('fuCc'), '', !0)}
            {fld('name', t('fuName'), t('fuNamePh'))}
            {fld('phone', t('fuPhone'), '9665XXXXXXXX', !0)}
            <div className={'sm:col-span-2 flex items-center justify-between gap-2 flex-wrap'}>
              <span className={'text-[11px] text-muted'}>{tos.length ? '' : t('fuNoTo')}</span>
              <Button
                variant={'outline'}
                className={'h-8 text-xs'}
                type={'submit'}
              >
                <Icon name={'Save'} size={14} />
                {t('fuSaveC')}
              </Button>
            </div>
          </form>
          {cur.items.length ? (
            <div className={'rounded-lg border border-line'}>
              <div
                className={
                  'flex items-center justify-between gap-2 flex-wrap px-3 py-2 border-b border-line bg-surface2/50'
                }
              >
                <div>
                  <div className={'text-sm font-semibold'}>{t('fuSel')}</div>
                  <div className={'text-xs text-muted'}>
                    {t('fuSelCount', chosen.length, money(chosenTot))}
                  </div>
                </div>
                <div className={'flex gap-1'}>
                  <Button
                    variant={'ghost'}
                    className={'h-8 text-xs'}
                    onClick={() =>
                      setEx({
                        ...ex,
                        [ent]: [],
                      })
                    }
                  >
                    {t('fuAll')}
                  </Button>
                  <Button
                    variant={'ghost'}
                    className={'h-8 text-xs'}
                    onClick={() =>
                      setEx({
                        ...ex,
                        [ent]: cur.items.map((x) => x.id),
                      })
                    }
                  >
                    {t('fuClear')}
                  </Button>
                </div>
              </div>
              <div className={'max-h-[260px] overflow-auto'}>
                <table className={'w-full text-xs min-w-[620px]'}>
                  <tbody className={'divide-y divide-line'}>
                    {cur.items.map((x) => {
                      const on = !exs.includes(x.id),
                        od = x.expectedDate && x.expectedDate < today;
                      return (
                        <tr
                          key={x.id}
                          className={`cursor-pointer hover:bg-surface2/50 ${on ? '' : 'opacity-50'}`}
                          onClick={() =>
                            setEx({
                              ...ex,
                              [ent]: on ? [...exs, x.id] : exs.filter((i) => i !== x.id),
                            })
                          }
                        >
                          <td className={'px-3 py-1.5 w-8'}>
                            <span
                              className={`w-4 h-4 rounded border grid place-items-center ${on ? 'bg-accent border-accent text-onaccent' : 'border-line'}`}
                            >
                              {on && <Icon name={'Check'} size={11} strokeWidth={3} />}
                            </span>
                          </td>
                          <td className={'px-2 py-1.5 font-medium whitespace-nowrap'}>
                            {projName(x.project, lang)}
                          </td>
                          <td className={'px-2 py-1.5 whitespace-nowrap'}>
                            {'#'}
                            <bdi dir={'ltr'} className={'tnum'}>
                              {x.mostakhlasNo || '\u2014'}
                            </bdi>
                          </td>
                          <td className={'px-2 py-1.5 text-end font-semibold whitespace-nowrap'}>
                            <N v={num(x.amount)} />
                          </td>
                          <td className={'px-2 py-1.5 max-w-[200px]'}>
                            <StagePill x={x} />
                          </td>
                          <td
                            className={`px-2 py-1.5 whitespace-nowrap ${od ? 'text-crit font-medium' : 'text-muted'}`}
                          >
                            {x.expectedDate ? (
                              <React.Fragment>
                                <N v={x.expectedDate} />
                                {od ? ' \xB7 ' + t('fuOver') : ''}
                              </React.Fragment>
                            ) : (
                              t('noDate')
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div
              className={
                'rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted'
              }
            >
              {t('fuNone')}
            </div>
          )}
          {cur.items.length > 0 && (
            <div className={'flex flex-col gap-3'}>
              <div
                className={'inline-flex self-start rounded-md border border-line p-0.5 bg-surface2/50'}
              >
                {[
                  ['rich', 'Table', t('fuFmtRich')],
                  ['plain', 'AlignJustify', t('fuFmtPlain')],
                ].map(([k, ic, lb]) => (
                  <button
                    key={k}
                    type={'button'}
                    onClick={() => setFmt(k)}
                    aria-pressed={fmt === k}
                    className={`inline-flex items-center gap-1.5 rounded px-3 h-8 text-xs font-medium ${fmt === k ? 'bg-accent text-onaccent' : 'text-muted hover:text-ink'}`}
                  >
                    <Icon name={ic} size={14} />
                    {lb}
                  </button>
                ))}
              </div>
              <Field label={t('fuSubj')} id={'fu-subj'}>
                <input
                  id={'fu-subj'}
                  className={inputCls}
                  value={subj}
                  onChange={(ev) => {
                    (setSubj(ev.target.value), setDirty(!0));
                  }}
                />
              </Field>
              {fmt === 'rich' ? (
                <React.Fragment>
                  <div className={'text-[11px] text-muted leading-5'}>{t('fuRichHint')}</div>
                  <div
                    className={'rounded-lg border border-line p-4 overflow-auto max-h-[460px]'}
                    style={{
                      background: '#ffffff',
                    }}
                    dangerouslySetInnerHTML={{
                      __html: html,
                    }}
                  />
                  <div className={'flex flex-wrap gap-2'}>
                    {dis ? (
                      <Button variant={'primary'} disabled={!0}>
                        <Icon name={'Mail'} size={16} />
                        {t('fuMailRich')}
                      </Button>
                    ) : (
                      <a
                        href={mailRich}
                        target={'_blank'}
                        rel={'noopener noreferrer'}
                        onClick={event => openMail(event, true)}
                        className={lk + ' bg-accent text-onaccent hover:bg-accent/90'}
                      >
                        <Icon name={'Mail'} size={16} />
                        {t('fuMailRich')}
                      </a>
                    )}
                    <Button variant={'outline'} onClick={() => copyRich(!1)} disabled={dis}>
                      <Icon name={'Copy'} size={16} />
                      {t('fuCopyRich')}
                    </Button>
                    {waB}
                    {markB}
                  </div>
                </React.Fragment>
              ) : (
                <React.Fragment>
                  <Field label={t('fuMsg')} id={'fu-body'}>
                    <textarea
                      id={'fu-body'}
                      rows={14}
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className={
                        'w-full rounded-md border border-line bg-bg px-3 py-2 text-sm leading-6 text-ink focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent font-sans'
                      }
                      value={body}
                      onChange={(ev) => {
                        (setBody(ev.target.value), setDirty(!0));
                      }}
                    />
                  </Field>
                  {dirty && (
                    <div className={'flex items-center gap-2 text-[11px] text-muted'}>
                      {t('fuEdited')}
                      <button
                        type={'button'}
                        className={'text-accent hover:underline'}
                        onClick={() => setDirty(!1)}
                      >
                        {t('fuReset')}
                      </button>
                    </div>
                  )}
                  {long && (
                    <div className={'text-[11px] text-warn flex items-center gap-1.5'}>
                      <Icon name={'TriangleAlert'} size={13} />
                      {t('fuLong')}
                    </div>
                  )}
                  <div className={'flex flex-wrap gap-2'}>
                    {dis ? (
                      <Button variant={'primary'} disabled={!0}>
                        <Icon name={'Mail'} size={16} />
                        {t('fuEmail')}
                      </Button>
                    ) : (
                      <a
                        href={mail}
                        target={'_blank'}
                        rel={'noopener noreferrer'}
                        onClick={event => openMail(event, false)}
                        className={lk + ' bg-accent text-onaccent hover:bg-accent/90'}
                      >
                        <Icon name={'Mail'} size={16} />
                        {t('fuEmail')}
                      </a>
                    )}
                    <Button variant={'outline'} onClick={copy} disabled={dis}>
                      <Icon name={'Copy'} size={16} />
                      {t('fuCopy')}
                    </Button>
                    {waB}
                    {markB}
                  </div>
                </React.Fragment>
              )}
            </div>
          )}
          {hist.length > 0 && (
            <details className={'rounded-lg border border-line px-3 py-2 text-xs'}>
              <summary className={'cursor-pointer font-medium'}>
                {t('fuHist')}
                {' ('}
                {hist.length}
                {')'}
              </summary>
              <ul className={'pt-2 flex flex-col gap-1 text-muted'}>
                {hist.map((r, ix) => (
                  <li key={ix} className={'flex flex-wrap gap-x-2'}>
                    <N v={r.at.slice(0, 16).replace('T', ' ')} />
                    <span>
                      {'\xB7 '}
                      {(t('fuVia') || {})[r.via] || r.via}
                      {' \xB7 '}
                      {t('fuHistRow', r.n, money(r.total))}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>
    </Modal>
  );
}

function InvoicesSection({ invoices: e, meta: t, onFile: s, busy: o, store: r, ask: c, run: a }) {
  const canWrite = useDashboardWriteAccess();
  const cfI = useColFilters('inv', DIMS_INV),
    i = useT(),
    n = useLang(),
    [u, d] = useState(null),
    [fuOpen, setFuOpen] = useState(!1),
    b = useInline(r.saveInvoice, 'invoices'),
    S = (l) => {
      (d(null), a(() => r.saveInvoice(l), l.id ? i('invUpd') : i('invAdd')));
    },
    h = (l) =>
      c({
        danger: !0,
        title: i('invDelT'),
        body: i('invDelB', projName(l.project, n), l.mostakhlasNo || '\u2014', money(l.amount)),
        action: i('del'),
        onConfirm: () => a(() => r.deleteInvoice(l.id), i('invDeleted')),
      }),
    $ = (
      <Modal
        open={!!u}
        onClose={() => d(null)}
        title={u && u.id ? i('invEditT') : i('invAddT')}
        width={'max-w-2xl'}
      >
        {u && <InvoiceForm initial={u} invoices={e} onCancel={() => d(null)} onSave={S} />}
      </Modal>
    ),
    T = (
      <Button variant={'primary'} onClick={() => d({})}>
        <Icon name={'Plus'} size={16} />
        {i('invNew')}
      </Button>
    ),
    L = useRef(null),
    [_, j] = useState(''),
    [E, D] = useState([]),
    [C, y] = useState([]),
    [m, w] = useState([]),
    p = (l) => {
      const A = stageInfo(l);
      return A ? 's:' + A.n : 'p:' + bucketOf(l);
    },
    g = (l, A) => !A.length || A.includes(p(l)),
    k = (l, A, I) => A(l.includes(I) ? l.filter((G) => G !== I) : [...l, I]),
    R = (l) => STAGES.filter((A) => A.phase === l).map((A) => 's:' + A.n),
    H = (l) => {
      const A = R(l),
        I = A.every((G) => m.includes(G));
      w(I ? m.filter((G) => !A.includes(G)) : [...new Set([...m, ...A])]);
    },
    [B, P] = useState('all'),
    [M, F] = useState({
      key: 'expectedDate',
      dir: 'asc',
    }),
    f = invTotals(e),
    V = t && t.syncedAt ? ymd(new Date(t.syncedAt)) : null,
    W = (
      <React.Fragment>
        <input
          ref={L}
          id={'inv-file'}
          type={'file'}
          disabled={!canWrite || o}
          accept={'.xlsx,.xls,.xlsm'}
          className={'hidden'}
          onChange={(l) => {
            if (!canWrite || o) return;
            const A = l.target.files && l.target.files[0];
            ((l.target.value = ''), A && s(A));
          }}
        />
        <Button
          variant={e.length ? 'outline' : 'primary'}
          disabled={!canWrite || o}
          onClick={() => L.current && L.current.click()}
        >
          <Icon name={'FileSpreadsheet'} size={16} />
          {o ? i('invReading') : e.length ? i('invReimport') : i('invImport')}
        </Button>
      </React.Fragment>
    ),
    Y = (l) => (l.expectedDate ? l.expectedDate.slice(0, 7) : 'none'),
    te = (l) => (l === 'none' ? i('noDate') : `${MONTHS[n][+l.slice(5, 7) - 1]} ${l.slice(0, 4)}`),
    O = e.filter((l) => {
      const A = _.trim().toLowerCase(),
        I =
          `${l.project} ${projName(l.project, 'en')} ${l.mostakhlasNo} ${l.claimNo} ${l.stage} ${l.status}`.toLowerCase();
      return (
        (!A || I.includes(A)) &&
        (!E.length || E.includes(l.entity)) &&
        (!C.length || C.includes(l.project)) &&
        g(l, m) &&
        cfI.pass(l)
      );
    }),
    Z = O.filter((l) => B === 'all' || Y(l) === B).sort((l, A) => {
      const I = M.dir === 'asc' ? 1 : -1;
      if (M.key === 'amount') return (num(l.amount) - num(A.amount)) * I;
      const G = l[M.key] || '\uFFFF',
        U = A[M.key] || '\uFFFF';
      return (
        String(G).localeCompare(String(U), 'ar', {
          numeric: !0,
        }) * I
      );
    }),
    ae = Z.filter((l) => bucketOf(l) !== 'collected').reduce((l, A) => l + num(A.amount), 0),
    aeC = Z.filter((l) => bucketOf(l) === 'collected').length,
    ee = useMemo(() => {
      const l = {};
      return (
        O.filter((A) => bucketOf(A) !== 'collected').forEach((A) => {
          const I = Y(A);
          ((l[I] = l[I] || {
            k: I,
            amount: 0,
            n: 0,
          }),
            (l[I].amount += num(A.amount)),
            l[I].n++);
        }),
        Object.values(l).sort((A, I) => (A.k === 'none') - (I.k === 'none') || A.k.localeCompare(I.k))
      );
    }, [O.length, _, E.join(), C.join(), m.join(), e, cfI.sig]),
    v = Math.max(1, ...ee.map((l) => l.amount)),
    z = useMemo(() => {
      const l = {};
      return (
        e
          .filter((A) => !E.length || E.includes(A.entity))
          .forEach((A) => {
            const I = stageInfo(A),
              G = I ? 's:' + I.n : 'p:' + bucketOf(A);
            ((l[G] = l[G] || {
              k: G,
              amount: 0,
              n: 0,
            }),
              (l[G].amount += num(A.amount)),
              l[G].n++);
          }),
        l
      );
    }, [e, E.join()]),
    K = Math.max(
      1,
      Object.values(z)
        .filter((l) => l.k !== 's:' + COLLECTED_N)
        .reduce((l, A) => l + A.amount, 0),
    ),
    X = useMemo(() => {
      const l = [],
        A = new Set();
      return (
        e.forEach((I) => {
          if (
            (I.expectedRaw &&
              l.push(
                i('warnDate', `${projName(I.project, n)} #${I.mostakhlasNo || '\u2014'}`, I.expectedRaw),
              ),
            I.mostakhlasNo)
          ) {
            const G = I.entity + '|' + I.project + '|' + I.mostakhlasNo;
            (A.has(G) && l.push(i('warnDup', projName(I.project, n), I.mostakhlasNo)), A.add(G));
          }
        }),
        l
      );
    }, [e, n]),
    x = [...new Set(e.map((l) => l.project))].sort();
  return e.length ? (
    <section className={'flex flex-col gap-4'}>
      <div className="flex flex-wrap items-end justify-between gap-3 rtl:flex-row-reverse">
        <div>
          <h2 className={'font-display font-semibold text-base flex items-center gap-2'}>
            <Icon name={'FileSpreadsheet'} size={18} className={'text-ok'} />
            {i('invTitle')}
          </h2>
          <div className={'text-xs text-muted'}>
            {i('invSub')}
            {V ? ' \xB7 ' + i('invSynced', V, e.length, t.fileName) : ''}
          </div>
        </div>
        <div className="ml-auto flex flex-wrap justify-end gap-2 rtl:flex-row-reverse">
          {T}
          {W}
          <Button variant="outline" disabled={!canWrite} onClick={() => setFuOpen(true)}>
            <Icon name={'Send'} size={16} />
            {i('fuBtn')}
          </Button>
        </div>
      </div>
      <div className={'grid grid-cols-2 lg:grid-cols-5 gap-3'}>
        <Kpi icon={'Receipt'} label={i('ikTotal')} value={f.total} />
        <Kpi
          icon={'FileText'}
          label={PHASES.claims[n]}
          value={f.claims}
          tone={'text-guar'}
          sub={i('ikSteps', PHASES.claims.range)}
        />
        <Kpi
          icon={'ClipboardCheck'}
          label={PHASES.disb[n]}
          value={f.disb}
          tone={'text-warn'}
          sub={i('ikSteps', PHASES.disb.range)}
        />
        <Kpi
          icon={'Landmark'}
          label={PHASES.pay[n]}
          value={f.pay}
          tone={'text-ok'}
          sub={i('ikSteps', PHASES.pay.range)}
        />
        <Kpi
          icon={'Hash'}
          label={i('ikCount')}
          value={String(f.count)}
          sub={`${f.projects} ${i('ikProjects')}`}
        />
      </div>
      <div>
        <h3 className={'font-display font-semibold text-sm mb-2'}>{i('entitiesT')}</h3>
        <div className={'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3'}>
          {Object.keys(ENTITY_META).map((l) => {
            const A = e.filter((U) => U.entity === l && bucketOf(U) !== 'collected'),
              I = E.includes(l),
              G = A.reduce((U, J) => U + num(J.amount), 0);
            return (
              <button
                key={l}
                type={'button'}
                onClick={() => D(I ? E.filter((U) => U !== l) : [...E, l])}
                className={`text-start bg-surface border rounded-lg p-3 flex items-center gap-3 hover:bg-surface2/60 ${I ? 'border-accent ring-2 ring-accent/30' : 'border-line'}`}
              >
                {ENT_LOGOS[l] ? (
                  <EntLogo k={l} size={'card'} full={!0} />
                ) : (
                  <span
                    className={
                      'w-9 h-9 rounded-md grid place-items-center text-white text-xs font-bold shrink-0'
                    }
                    style={{
                      background: ENTITY_META[l].c,
                    }}
                  >
                    {l.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className={'min-w-0'}>
                  <span className={'block text-sm font-medium leading-tight'}>{entName(l, n)}</span>
                  <span className={'block text-xs text-muted mt-0.5'}>
                    {A.length} {i('invUnit')}
                    {' \xB7 '}
                    <N v={G} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className={'grid grid-cols-1 xl:grid-cols-2 gap-4'}>
        <div className={'bg-surface border border-line rounded-lg p-4 flex flex-col gap-3'}>
          <div>
            <h3 className={'font-display font-semibold'}>{i('cashflowT')}</h3>
            <div className={'text-xs text-muted'}>{i('cashflowHint')}</div>
          </div>
          <div className={'flex flex-col gap-1'}>
            {ee.map((l) => (
              <button
                key={l.k}
                type={'button'}
                onClick={() => P(B === l.k ? 'all' : l.k)}
                className={`grid grid-cols-[minmax(0,7.5rem)_minmax(1rem,1fr)_auto] items-center gap-3 rounded-md px-2 py-1.5 text-start hover:bg-surface2 ${B === l.k ? 'bg-accent/10 ring-1 ring-accent/40' : ''}`}
              >
                <span className={'text-xs'}>{te(l.k)}</span>
                <span className={'h-2.5 rounded-full bg-surface2 overflow-hidden'}>
                  <span
                    className={`block h-full rounded-full ${l.k === 'none' ? 'bg-muted' : 'bg-ok'}`}
                    style={{
                      width: `${Math.max(2, (l.amount / v) * 100)}%`,
                    }}
                  />
                </span>
                <span className={'text-xs text-end whitespace-nowrap'}>
                  <N v={compact(l.amount, n)} className={'font-semibold'} />{' '}
                  <span className={'text-muted'}>
                    {'\xB7 '}
                    {l.n}
                  </span>
                </span>
              </button>
            ))}
            {!ee.length && (
              <div className={'text-sm text-muted py-6 text-center'}>{i('cashflowNone')}</div>
            )}
          </div>
        </div>
        <div className={'bg-surface border border-line rounded-lg p-4 flex flex-col gap-3'}>
          <div>
            <h3 className={'font-display font-semibold'}>{i('stagesT')}</h3>
            <div className={'text-xs text-muted'}>{i('stagesHint')}</div>
          </div>
          <div className={'flex h-3 rounded-full overflow-hidden bg-surface2'}>
            {['claims', 'disb', 'pay', 'returned', 'stopped', 'noaction', 'other'].map((l) => {
              const A = Object.values(z)
                .filter(
                  (I) => (I.k.startsWith('s:') ? STAGE_BY_N[+I.k.slice(2)].phase : I.k.slice(2)) === l,
                )
                .reduce((I, G) => I + G.amount, 0);
              return A ? (
                <span
                  key={l}
                  className={STAGE_META[l].dot}
                  style={{
                    width: `${(A / K) * 100}%`,
                  }}
                  title={STAGE_META[l][n]}
                />
              ) : null;
            })}
          </div>
          <div className={'flex flex-col gap-2 max-h-[520px] overflow-y-auto pe-1'}>
            {['claims', 'disb', 'pay'].map((l) => {
              const A = STAGES.filter((U) => U.phase === l),
                I = A.reduce((U, J) => U + ((z['s:' + J.n] || {}).amount || 0), 0),
                G = A.reduce((U, J) => U + ((z['s:' + J.n] || {}).n || 0), 0);
              return (
                <div key={l} className={'rounded-md border border-line'}>
                  <button
                    type={'button'}
                    onClick={() => H(l)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-start rounded-t-md ${R(l).every((U) => m.includes(U)) ? 'bg-accent/10' : 'bg-surface2/50 hover:bg-surface2'}`}
                  >
                    <span className={'flex items-center gap-2 text-sm font-semibold'}>
                      <span className={`w-2.5 h-2.5 rounded-sm ${STAGE_META[l].dot}`} />
                      {PHASES[l][n]}{' '}
                      <span className={'text-[11px] text-muted font-normal'}>
                        {'('}
                        {PHASES[l].range}
                        {')'}
                      </span>
                    </span>
                    <span className={'text-xs'}>
                      <N v={I} className={'font-semibold'} />{' '}
                      <span className={'text-muted'}>
                        {'\xB7 '}
                        {G}
                      </span>
                    </span>
                  </button>
                  <div className={'divide-y divide-line'}>
                    {A.map((U) => {
                      const J = z['s:' + U.n] || {
                          amount: 0,
                          n: 0,
                        },
                        q = m.includes('s:' + U.n);
                      return (
                        <button
                          key={U.n}
                          type={'button'}
                          disabled={!J.n}
                          onClick={() => k(m, w, 's:' + U.n)}
                          className={`w-full grid grid-cols-[1rem_1.25rem_1fr_5rem_auto] items-center gap-2 px-3 py-1.5 text-start text-xs ${q ? 'bg-accent/10' : 'hover:bg-surface2/50'} ${J.n ? '' : 'opacity-45 cursor-default'}`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-sm border grid place-items-center ${q ? 'bg-accent border-accent text-onaccent' : 'border-line'}`}
                          >
                            {q && <Icon name={'Check'} size={10} strokeWidth={3} />}
                          </span>
                          <span className={'tnum text-muted'}>{U.n}</span>
                          <span className={'truncate'}>{U[n]}</span>
                          <span className={'h-1.5 rounded-full bg-surface2 overflow-hidden'}>
                            <span
                              className={`block h-full ${STAGE_META[l].dot}`}
                              style={{
                                width: `${J.amount ? Math.max(3, (J.amount / K) * 100) : 0}%`,
                              }}
                            />
                          </span>
                          <span className={'text-end whitespace-nowrap'}>
                            {J.n ? (
                              <React.Fragment>
                                <N v={compact(J.amount, n)} className={'font-semibold'} />{' '}
                                <span className={'text-muted'}>
                                  {'\xB7 '}
                                  {J.n}
                                </span>
                              </React.Fragment>
                            ) : (
                              '\u2014'
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {['collected', 'returned', 'stopped', 'noaction', 'other'].map((l) => {
              const A = l === 'collected' ? z['s:' + COLLECTED_N] : z['p:' + l];
              if (!A || !A.n) return null;
              const I = l === 'collected' ? 's:' + COLLECTED_N : 'p:' + l;
              return (
                <button
                  key={l}
                  type={'button'}
                  onClick={() => k(m, w, I)}
                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-md border border-line text-start text-sm ${m.includes(I) ? 'bg-accent/10 border-accent/40' : 'hover:bg-surface2/60'}`}
                >
                  <span className={'flex items-center gap-2'}>
                    <span className={`w-2.5 h-2.5 rounded-sm ${STAGE_META[l].dot}`} />
                    {STAGE_META[l][n]}
                  </span>
                  <span className={'text-xs'}>
                    <N v={A.amount} className={'font-semibold'} />{' '}
                    <span className={'text-muted'}>
                      {'\xB7 '}
                      {A.n}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {X.length > 0 && (
        <details className={'rounded-lg border border-warn/40 bg-warn/8 px-4 py-3 text-sm'}>
          <summary className={'cursor-pointer font-medium text-warn flex items-center gap-2'}>
            <Icon name={'TriangleAlert'} size={16} />
            {i('warnT')}
            {' ('}
            {X.length}
            {')'}
          </summary>
          <ul className={'list-disc ps-6 pt-2 text-xs text-muted leading-6'}>
            {X.map((l, A) => (
              <li key={A}>{l}</li>
            ))}
          </ul>
        </details>
      )}
      <div className={'bg-surface border border-line rounded-lg min-w-0'}>
        <div
          className={'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line'}
        >
          <div>
            <h3 className={'font-display font-semibold'}>{i('invTableT')}</h3>
            <div className={'text-xs text-muted'}>
              {i('invFiltered', Z.length - aeC, money(ae))}
              {aeC ? ' · ' + i('invCollNote', aeC) : ''}
            </div>
          </div>
          <EditToggle ed={b} rows={e} run={a} />
          <datalist id={'i-proj-list-ie'}>
            {x.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
          <datalist id={'i-stage-list-ie'}>
            {STAGE_OPTIONS.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </div>
        <EditHint ed={b} />
        <div className={'flex flex-wrap gap-2 px-4 py-3 border-b border-line'}>
          <div className={'relative flex-1 min-w-[200px]'}>
            <span
              className={
                'absolute inset-y-0 start-3 grid place-items-center text-muted pointer-events-none'
              }
            >
              <Icon name={'Search'} size={16} />
            </span>
            <input
              id={'inv-search'}
              className={inputCls + ' ps-9'}
              placeholder={i('invSearch')}
              value={_}
              onChange={(l) => j(l.target.value)}
            />
          </div>
          <MultiSelect
            id={'inv-f-ent'}
            allLabel={i('allEntities')}
            value={E}
            onChange={D}
            groups={[
              {
                options: Object.keys(ENTITY_META).map((l) => ({
                  v: l,
                  l: entName(l, n),
                  n: e.filter((A) => A.entity === l).length,
                })),
              },
            ]}
          />
          <MultiSelect
            id={'inv-f-proj'}
            allLabel={i('allProjects')}
            value={C}
            onChange={y}
            search={!0}
            groups={[
              {
                options: x.map((l) => ({
                  v: l,
                  l: projName(l, n),
                  n: e.filter((A) => A.project === l).length,
                })),
              },
            ]}
          />
          <MultiSelect
            id={'inv-f-stage'}
            allLabel={i('allStages')}
            value={m}
            onChange={w}
            wide={!0}
            groups={[
              ...['claims', 'disb', 'pay'].map((l) => ({
                label: `${PHASES[l][n]} (${PHASES[l].range})`,
                options: STAGES.filter((A) => A.phase === l).map((A) => ({
                  v: 's:' + A.n,
                  l: `${A.n}. ${A[n]}`,
                  n: (z['s:' + A.n] || {}).n || 0,
                })),
              })),
              {
                label: '\u2014',
                options: [
                  {
                    v: 's:' + COLLECTED_N,
                    l: STAGE_META.collected[n],
                    n: (z['s:' + COLLECTED_N] || {}).n || 0,
                  },
                  ...['returned', 'stopped', 'noaction', 'other'].map((l) => ({
                    v: 'p:' + l,
                    l: STAGE_META[l][n],
                    n: (z['p:' + l] || {}).n || 0,
                  })),
                ],
              },
            ]}
          />
          <select
            id={'inv-f-month'}
            aria-label={i('c_expected')}
            className={baseCtl}
            value={B}
            onChange={(l) => P(l.target.value)}
          >
            <option value={'all'}>{i('allMonths')}</option>
            {ee.map((l) => (
              <option key={l.k} value={l.k}>
                {te(l.k)}
              </option>
            ))}
          </select>
          {_ || E.length || C.length || m.length || B !== 'all' ? (
            <Button
              variant={'ghost'}
              onClick={() => {
                (j(''), D([]), y([]), w([]), P('all'));
              }}
            >
              <Icon name={'FilterX'} size={16} />
              {i('clear')}
            </Button>
          ) : null}
        </div>
        <XfPanel
          cf={cfI}
          shown={Z}
          valK={'amount'}
          defDim={'phase'}
          file={i('xfShInv')}
          sheet={i('xfShInv')}
          xcols={X_INV}
        />
        <div className={'overflow-x-auto'}>
          <table className={'w-full text-sm min-w-[980px]'}>
            <thead className={'text-xs text-muted bg-surface2/60'}>
              <tr>
                <SortHead
                  label={i('c_project')}
                  k={'project'}
                  sort={M}
                  setSort={F}
                  className={'text-start'}
                />
                <th className={'px-3 py-2.5 font-medium text-start'}>{i('c_entity')}</th>
                <SortHead
                  label={i('c_no')}
                  k={'mostakhlasNo'}
                  sort={M}
                  setSort={F}
                  className={'text-start'}
                />
                <th className={'px-3 py-2.5 font-medium text-start'}>{i('c_claim')}</th>
                <th className={'px-3 py-2.5 font-medium text-start'}>{i('c_period')}</th>
                <SortHead
                  label={i('c_amount')}
                  k={'amount'}
                  sort={M}
                  setSort={F}
                  className={'text-end'}
                />
                <th className={'px-3 py-2.5 font-medium text-start'}>{i('c_status')}</th>
                <th className={'px-3 py-2.5 font-medium text-start'}>{i('c_stage')}</th>
                <SortHead
                  label={i('c_expected')}
                  k={'expectedDate'}
                  sort={M}
                  setSort={F}
                  className={'text-start'}
                />
                <th className={'px-3 py-2.5 w-20'}>
                  <span className={'sr-only'}>{i('actions')}</span>
                </th>
              </tr>
              <FilterRow
                cf={cfI}
                keys={[
                  'project',
                  'entity',
                  'no',
                  'claim',
                  'period',
                  'amount',
                  'status',
                  'stage',
                  'expected',
                  null,
                ]}
              />
            </thead>
            <tbody className={'divide-y divide-line'}>
              {Z.map((l) =>
                b.on ? (
                  <InvoiceEditRow key={l.id} ed={b} x={l} />
                ) : (
                  <tr
                    key={l.id}
                    className={`hover:bg-surface2/50 ${bucketOf(l) === 'collected' ? 'opacity-60' : ''}`}
                  >
                    <td className={'px-3 py-2 font-medium whitespace-nowrap'}>
                      <span className={'flex items-center gap-2'}>
                        <EntLogo k={l.entity} />
                        <span>{projName(l.project, n)}</span>
                      </span>
                    </td>
                    <td className={'px-3 py-2 text-muted text-xs max-w-[180px]'}>
                      {entName(l.entity, n)}
                    </td>
                    <td className={'px-3 py-2'}>
                      <bdi dir={'ltr'} className={'tnum'}>
                        {l.mostakhlasNo || '\u2014'}
                      </bdi>
                    </td>
                    <td className={'px-3 py-2 text-muted'}>
                      <bdi dir={'ltr'} className={'tnum'}>
                        {l.claimNo || '\u2014'}
                      </bdi>
                    </td>
                    <td className={'px-3 py-2 text-muted text-xs'}>{l.period || '\u2014'}</td>
                    <td className={'px-3 py-2 text-end font-semibold whitespace-nowrap'}>
                      <N v={num(l.amount)} />
                    </td>
                    <td className={'px-3 py-2 text-muted text-xs'}>{l.status || '\u2014'}</td>
                    <td className={'px-3 py-2 max-w-[220px]'}>
                      <StagePill x={l} />
                    </td>
                    <td className={'px-3 py-2 whitespace-nowrap'}>
                      {l.expectedDate ? (
                        <N v={l.expectedDate} />
                      ) : (
                        <span className={l.expectedRaw ? 'text-warn' : 'text-muted'}>
                          {l.expectedRaw || i('noDate')}
                        </span>
                      )}
                    </td>
                    <td className={'px-2 py-1 whitespace-nowrap'}>
                      <IconBtn icon={'Pencil'} label={i('edit')} onClick={() => d(l)} />
                      <IconBtn
                        icon={'Trash2'}
                        label={i('del')}
                        tone={'hover:!text-crit'}
                        onClick={() => h(l)}
                      />
                    </td>
                  </tr>
                ),
              )}
              {!Z.length && (
                <tr>
                  <td colSpan={10} className={'px-3 py-10 text-center text-muted'}>
                    {i('noInvMatch')}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className={'bg-accent/8 font-semibold border-t-2 border-accent/30'}>
                <td className={'px-3 py-3'} colSpan={5}>
                  {i('total')}
                </td>
                <td className={'px-3 py-3 text-end'}>
                  <N v={ae} />
                </td>
                <td colSpan={4} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      {$}
      {canWrite && (
        <FollowupModal
          open={fuOpen}
          onClose={() => setFuOpen(false)}
          invoices={e}
          store={r}
          run={a}
          initEnt={E}
        />
      )}
    </section>
  ) : (
    <section
      className={
        'bg-surface border border-line rounded-lg p-6 sm:p-10 flex flex-col items-center text-center gap-3'
      }
    >
      <div className={'w-12 h-12 rounded-full bg-ok/12 text-ok grid place-items-center'}>
        <Icon name={'FileSpreadsheet'} size={24} />
      </div>
      <h2 className={'font-display font-semibold text-lg'}>{i('invEmptyT')}</h2>
      <p className={'text-sm text-muted max-w-xl leading-7'}>{i('invEmptyB')}</p>
      <div className={'pt-1 flex flex-wrap justify-center gap-2'}>
        {T}
        {W}
      </div>
      {$}
    </section>
  );
}

function Overview({ accounts: e, liabilities: t, guarantees: s, invoices: o, invMeta: r, procurementOrders = [], procurementRates = { SAR: 1 }, goTab: c }) {
  const a = useT(),
    i = useLang(),
    n = todayMidnight(),
    u = e.reduce((y, m) => y + num(m.available) - num(m.hold), 0),
    d = t.filter((y) => statusOf(y) !== 'paid'),
    b = d.reduce((y, m) => y + num(m.amount), 0),
    S = invTotals(o, r),
    h = s.filter((y) => !isFinancing(y.type) && G_ACTIVE.includes(gStatus(y))),
    $ = h.reduce((y, m) => y + num(m.amount), 0),
    T = u + S.total - b,
    L = 6,
    _ = useMemo(() => {
      const y = Array.from(
        {
          length: L,
        },
        (k, R) => ({
          d: new Date(n.getFullYear(), n.getMonth() + R, 1),
          inn: 0,
          out: 0,
          nIn: 0,
          nOut: 0,
        }),
      );
      let m = 0,
        w = 0,
        undatedIn = 0,
        undatedCount = 0,
        undatedPoOut = 0,
        undatedPoCount = 0;
      const p = (k) => {
        const R = parseDate(k);
        return (R.getFullYear() - n.getFullYear()) * 12 + R.getMonth() - n.getMonth();
      };
      const monthOffset = (dateObj) =>
        (dateObj.getUTCFullYear() - n.getFullYear()) * 12 + dateObj.getUTCMonth() - n.getMonth();
      (d.forEach((k) => {
        if (!k.dueDate) return;
        const R = Math.max(0, p(k.dueDate));
        R >= L ? (w += num(k.amount)) : ((y[R].out += num(k.amount)), y[R].nOut++);
      }),
        o.forEach((k) => {
          if (bucketOf(k) === 'collected') return;
          if (!k.expectedDate) {
            undatedIn += num(k.amount);
            undatedCount++;
            return;
          }
          const R = Math.max(0, p(k.expectedDate));
          R >= L ? (m += num(k.amount)) : ((y[R].inn += num(k.amount)), y[R].nIn++);
        }),
        procurementOrders.forEach((order) => {
          if (order.manualStatus === 'Cancelled') return;
          const cur = poCur(order);
          const addPoOut = (amt, due) => {
            const sar = toSAR(amt, cur, procurementRates);
            if (!(sar > 0)) return;
            if (!due) {
              undatedPoOut += sar;
              undatedPoCount++;
              return;
            }
            const R = Math.max(0, monthOffset(due));
            R >= L ? (w += sar) : ((y[R].out += sar), y[R].nOut++);
          };
          if (procNum(order.advance) > 0 && order.advancePaid !== 'Paid') {
            addPoOut(procNum(order.advance), parseProcDate(order.advancePaymentDate));
          }
          derivePayments(order).slots.forEach((slot) => {
            if (slot.amt > 0 && !slot.isPaid) addPoOut(slot.amt, slot.due);
          });
        }));
      let g = u;
      return (
        y.forEach((k) => {
          ((k.net = k.inn - k.out), (g += k.net), (k.bal = g));
        }),
        {
          rows: y,
          laterIn: m,
          laterOut: w,
          undatedIn,
          undatedCount,
          undatedPoOut,
          undatedPoCount,
        }
      );
    }, [e, t, o, procurementOrders, procurementRates]),
    j = Math.max(1, ..._.rows.map((y) => Math.max(y.inn, y.out))),
    E = _.rows.reduce((y, m) => (m.bal < y.bal ? m : y), _.rows[0]),
    D = (y, m) => (m === 0 ? a('fcNow') : `${MONTHS[i][y.getMonth()]} ${y.getFullYear()}`),
    C = ({ tab, ...props }) => <Kpi {...props} onClick={() => c(tab)} />;
  return (
    <div className={'flex flex-col gap-5'}>
      <section className={'grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-5 gap-3'}>
        <C
          icon={'Wallet'}
          label={a('ovNet')}
          value={u}
          tone={u < 0 ? 'text-crit' : 'text-accent'}
          sub={
            <React.Fragment>
              {a('kAvailSub', e.length)}
              {' \xB7 '}
              {a('balLastUpd')} <N v={latestAccDate(e) || '\u2014'} />
            </React.Fragment>
          }
          tab={'cash'}
        />
        <C
          icon={'Receipt'}
          label={a('ovInv')}
          value={S.total}
          tone={'text-ok'}
          sub={
            o.length ? (
              <React.Fragment>
                {a('ovInvSub', S.count)} <N v={compact(S.awaiting, i)} />
              </React.Fragment>
            ) : (
              a('invEmptyT')
            )
          }
          tab={'invoices'}
        />
        <C icon={'FileText'} label={a('ovDebt')} value={b} sub={a('kDebtSub', d.length)} tab={'maturities'} />
        <C
          icon={'ShieldCheck'}
          label={a('ovGuar')}
          value={$}
          tone={'text-guar'}
          sub={a('gkActiveSub', h.length)}
          tab={'guarantees'}
        />
        <C
          icon={'Scale'}
          label={a('ovPos')}
          value={T}
          tone={T < 0 ? 'text-crit' : 'text-ok'}
          sub={a('ovPosSub')}
          tab={'overview'}
        />
      </section>
      <section className={'bg-surface border border-line rounded-lg min-w-0'}>
        <div
          className={'flex flex-wrap items-start justify-between gap-3 px-4 py-3 border-b border-line'}
        >
          <div>
            <h2 className={'font-display font-semibold'}>{a('fcT')}</h2>
            <div className={'text-xs text-muted'}>{a('fcSub')}</div>
          </div>
          {E && (
            <div
              className={`text-xs rounded-full px-3 py-1 ring-1 ring-inset ${E.bal < 0 ? 'bg-crit/12 text-crit ring-crit/30' : 'bg-surface2 text-muted ring-line'}`}
            >
              {a('ovLowest', D(E.d, _.rows.indexOf(E)), money(E.bal))}
            </div>
          )}
        </div>
        <div className={'overflow-x-auto'}>
          <table className={'w-full text-sm min-w-[760px]'}>
            <thead className={'text-xs text-muted bg-surface2/60'}>
              <tr>
                <th className={'px-3 py-2.5 font-medium text-start'}>{a('fcMonth')}</th>
                <th className={'px-3 py-2.5 font-medium text-start w-[34%]'}>
                  <span className={'inline-flex items-center gap-3'}>
                    <span className={'inline-flex items-center gap-1'}>
                      <span className={'w-2 h-2 rounded-sm bg-ok'} />
                      {a('fcIn')}
                    </span>
                    <span className={'inline-flex items-center gap-1'}>
                      <span className={'w-2 h-2 rounded-sm bg-crit'} />
                      {a('fcOut')}
                    </span>
                  </span>
                </th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('fcIn')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('fcOut')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('fcNet')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('fcBal')}</th>
              </tr>
            </thead>
            <tbody className={'divide-y divide-line'}>
              <tr className={'bg-surface2/30'}>
                <td className={'px-3 py-2 text-muted'} colSpan={5}>
                  {a('ovNet')}
                </td>
                <td className={'px-3 py-2 text-end font-semibold'}>
                  <N v={u} />
                </td>
              </tr>
              {_.rows.map((y, m) => (
                <tr key={m} className={'hover:bg-surface2/40'}>
                  <td className={'px-3 py-2 whitespace-nowrap font-medium'}>{D(y.d, m)}</td>
                  <td className={'px-3 py-2'}>
                    <div className={'flex flex-col gap-1'}>
                      <span className={'h-2 rounded-full bg-surface2 overflow-hidden'}>
                        <span
                          className={'block h-full bg-ok rounded-full'}
                          style={{
                            width: `${y.inn ? Math.max(1.5, (y.inn / j) * 100) : 0}%`,
                          }}
                        />
                      </span>
                      <span className={'h-2 rounded-full bg-surface2 overflow-hidden'}>
                        <span
                          className={'block h-full bg-crit rounded-full'}
                          style={{
                            width: `${y.out ? Math.max(1.5, (y.out / j) * 100) : 0}%`,
                          }}
                        />
                      </span>
                    </div>
                  </td>
                  <td className={'px-3 py-2 text-end text-ok'}>
                    <N v={y.inn} />
                    <div className={'text-[10px] text-muted'}>{y.nIn || ''}</div>
                  </td>
                  <td className={'px-3 py-2 text-end text-crit'}>
                    <N v={y.out} />
                    <div className={'text-[10px] text-muted'}>{y.nOut || ''}</div>
                  </td>
                  <td
                    className={`px-3 py-2 text-end font-medium ${y.net < 0 ? 'text-crit' : 'text-ok'}`}
                  >
                    <N v={y.net} />
                  </td>
                  <td className={`px-3 py-2 text-end font-semibold ${y.bal < 0 ? 'text-crit' : ''}`}>
                    <N v={y.bal} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={'px-4 py-2.5 border-t border-line text-[11px] text-muted leading-5 space-y-1'}>
          {!o.length && <div className={'text-warn'}>{a('fcNoInv')}</div>}
          {_.undatedCount > 0 && (
            <div className={'text-warn font-medium'}>
              {a('fcUndated', _.undatedCount, money(_.undatedIn))}
            </div>
          )}
          {_.undatedPoCount > 0 && (
            <div className={'text-warn font-medium'}>
              {a('fcPoUndated', _.undatedPoCount, money(_.undatedPoOut))}
            </div>
          )}
          <div>{a('fcNote', money(_.laterIn), money(_.laterOut))}</div>
        </div>
      </section>
    </div>
  );
}

function InvSrcStrip({ invoices: t, linked: C }) {
  const a = useT();
  const s = (x) => x.reduce((S, h) => S + num(h.amount), 0);
  const co = (x) => bucketOf(x) === 'collected';
  const L = t.filter((x) => C.has(normName(x.project))),
    U = t.filter((x) => !C.has(normName(x.project)));
  return (
    <div
      className={
        'rounded-lg border border-accent/30 bg-accent/8 px-4 py-3 text-xs flex flex-wrap items-center gap-x-4 gap-y-1.5'
      }
    >
      <span className={'flex items-center gap-1.5 font-semibold text-accent'}>
        <Icon name={'FileSpreadsheet'} size={15} />
        {a('srcT')}
      </span>
      <span>
        {a('srcColl')} <N v={s(t.filter(co))} className={'font-semibold text-ok'} />
        {' · '}
        {a('srcLinked')} <N v={s(L.filter(co))} />
      </span>
      <span>
        {a('srcBilled')} <N v={s(t.filter((x) => !co(x)))} className={'font-semibold text-warn'} />
        {' · '}
        {a('srcLinked')} <N v={s(L.filter((x) => !co(x)))} />
      </span>
      {U.length ? (
        <span className={'text-warn'}>
          {a('srcUnl', U.length)} <N v={s(U)} />
        </span>
      ) : null}
    </div>
  );
}

function ProjectsSection({ projects: e, invoices: t, guarantees: s, store: o, ask: r, run: c }) {
  const canWrite = useDashboardWriteAccess();
  const cfP = useColFilters('proj', DIMS_PROJ),
    a = useT(),
    i = useLang(),
    n = useDueLabel(),
    [u, d] = useState(null),
    [b, S] = useState({}),
    [h, $] = useState(''),
    [T, L] = useState([]),
    _ = useMemo(() => Object.fromEntries(s.map((g) => [g.id, g])), [s]),
    j = useMemo(
      () =>
        e
          .map((g) => {
            const k = projectStats(g, t);
            return {
              p: g,
              st: k,
              state: projectState(g, k),
            };
          })
          .sort(
            (g, k) => (num(g.p.no) || 999) - (num(k.p.no) || 999) || g.p.name.localeCompare(k.p.name),
          ),
      [e, t],
    ),
    E = j.filter((__q) => {
      const { p: g, state: k } = __q;
      const R = h.trim().toLowerCase();
      return (
        (!R || `${g.name} ${g.owner} ${g.guaranteeRef}`.toLowerCase().includes(R)) &&
        (!T.length || T.includes(k)) &&
        cfP.pass(__q)
      );
    }),
    D = E.reduce(
      (g, { st: k }) => ({
        total: g.total + k.total,
        coll: g.coll + k.collected,
        billed: g.billed + k.billed,
        resid: g.resid + k.residual,
      }),
      {
        total: 0,
        coll: 0,
        billed: 0,
        resid: 0,
      },
    ),
    C = new Set(e.flatMap((g) => (g.invoiceProjects || []).map(normName))),
    y = useMemo(() => {
      const g = {};
      return (
        t.forEach((k) => {
          const R = normName(k.project);
          !R ||
            C.has(R) ||
            ((g[R] = g[R] || {
              n: R,
              count: 0,
              amount: 0,
              entity: k.entity,
            }),
            g[R].count++,
            (g[R].amount += num(k.amount)));
        }),
        Object.values(g).sort((k, R) => R.amount - k.amount)
      );
    }, [t, e]),
    m = (g) => {
      (d(null), c(() => o.saveProject(g), g.id ? a('pjUpd') : a('pjAdd')));
    },
    w = (g, k) => {
      if (!canWrite) return;
      const R = e.find((H) => H.id === k);
      R &&
        c(
          () =>
            o.saveProject({
              ...R,
              invoiceProjects: [...new Set([...(R.invoiceProjects || []), g])],
            }),
          a('linked', R.name.slice(0, 40)),
        );
    },
    p = (g) => Math.max(0, Math.min(100, g));
  return (
    <section className={'flex flex-col gap-4'}>
      <div className={'flex flex-wrap items-end justify-between gap-3'}>
        <div>
          <h2 className={'font-display font-semibold text-base flex items-center gap-2'}>
            <Icon name={'FolderKanban'} size={18} className={'text-accent'} />
            {a('pjTitle')}
          </h2>
          <div className={'text-xs text-muted'}>{a('pjSub')}</div>
        </div>
        <Button variant={'primary'} onClick={() => d({})}>
          <Icon name={'Plus'} size={16} />
          {a('pjNew')}
        </Button>
      </div>
      <InvSrcStrip invoices={t} linked={C} />
      <div className={'grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4 gap-3'}>
        <Kpi
          icon={'Briefcase'}
          label={a('pkTotal')}
          value={D.total}
          sub={a('pkCount', E.length, E.filter((g) => g.state === 'ongoing').length)}
        />
        <Kpi
          icon={'BadgeCheck'}
          label={a('pkColl')}
          value={D.coll}
          tone={'text-ok'}
          sub={D.total ? `${((D.coll / D.total) * 100).toFixed(1)}%` : ''}
        />
        <Kpi
          icon={'Hourglass'}
          label={a('pkBilled')}
          value={D.billed}
          tone={'text-warn'}
          sub={D.total ? `${((D.billed / D.total) * 100).toFixed(1)}%` : ''}
        />
        <Kpi
          icon={'Scale'}
          label={a('pkResid')}
          value={D.resid}
          tone={'text-accent'}
          sub={a('pkResidSub')}
        />
      </div>
      <div className={'bg-surface border border-line rounded-lg min-w-0'}>
        <div className={'flex flex-wrap gap-2 px-4 py-3 border-b border-line'}>
          <div className={'relative flex-1 min-w-[200px]'}>
            <span
              className={
                'absolute inset-y-0 start-3 grid place-items-center text-muted pointer-events-none'
              }
            >
              <Icon name={'Search'} size={16} />
            </span>
            <input
              id={'p-search'}
              className={inputCls + ' ps-9'}
              placeholder={a('searchPh')}
              value={h}
              onChange={(g) => $(g.target.value)}
            />
          </div>
          <MultiSelect
            id={'p-f-state'}
            allLabel={a('allStatuses')}
            value={T}
            onChange={L}
            groups={[
              {
                options: ['ongoing', 'finished', 'notStarted'].map((g) => ({
                  v: g,
                  l: a(g),
                  n: j.filter((k) => k.state === g).length,
                })),
              },
            ]}
          />
        </div>
        <XfPanel
          cf={cfP}
          shown={E}
          valK={'total'}
          defDim={'owner'}
          file={a('xfShProj')}
          sheet={a('xfShProj')}
          xcols={X_PROJ}
        />
        <div className={'overflow-x-auto'}>
          <table className={'w-full text-sm min-w-[1320px]'}>
            <thead className={'text-xs text-muted bg-surface2/60'}>
              <tr>
                <th className={'px-3 py-2.5 font-medium text-start w-8'}>{a('thNo')}</th>
                <th className={'px-3 py-2.5 font-medium text-start min-w-[300px]'}>{a('thProject')}</th>
                <th className={'px-3 py-2.5 font-medium text-start'}>{a('thGuar')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('thTotal')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('thColl')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('thBilled')}</th>
                <th className={'px-3 py-2.5 font-medium text-end'}>{a('thResid')}</th>
                <th className={'px-3 py-2.5 font-medium text-start w-[150px]'}>{a('thExec')}</th>
                <th className={'px-3 py-2.5 font-medium text-start'}>{a('thPeriod')}</th>
                <th className={'px-3 py-2.5 w-24'}>
                  <span className={'sr-only'}>{a('actions')}</span>
                </th>
              </tr>
              <FilterRow
                cf={cfP}
                keys={[
                  'no',
                  'name',
                  'guar',
                  'total',
                  'coll',
                  'billed',
                  'resid',
                  'exec',
                  'endDate',
                  null,
                ]}
              />
            </thead>
            <tbody className={'divide-y divide-line'}>
              {E.map(({ p: g, st: k, state: R }) => {
                const H = _[g.guaranteeId],
                  B = !!b[g.id];
                return (
                  <React.Fragment key={g.id}>
                    <tr className={'hover:bg-surface2/40 align-top'}>
                      <td className={'px-3 py-2.5 text-muted tnum'}>{g.no || '\u2014'}</td>
                      <td
                        className={
                          'px-3 py-2.5 min-w-[300px] max-w-[440px] ent-cell' +
                          (projEnt(g, t) ? ' has-logo' : '')
                        }
                      >
                        <EntLogo k={projEnt(g, t)} size={'lg'} />
                        <div className={'font-medium leading-6'}>{g.name}</div>
                        <div className={'flex flex-wrap items-center gap-2 mt-0.5 text-xs text-muted'}>
                          <span>{g.owner}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 ring-1 ring-inset text-[11px] ${PSTATE[R].cls}`}
                          >
                            {a(R)}
                          </span>
                          <button
                            type={'button'}
                            onClick={() =>
                              S({
                                ...b,
                                [g.id]: !B,
                              })
                            }
                            className={'inline-flex items-center gap-1 text-accent hover:underline'}
                          >
                            <Icon name={B ? 'ChevronUp' : 'ChevronDown'} size={13} />
                            {k.list.length ? a('invLinked', k.list.length) : a('noInvLinked')}
                          </button>
                        </div>
                        {g.notes && <div className={'text-[11px] text-warn mt-1'}>{g.notes}</div>}
                      </td>
                      <td className={'px-3 py-2.5 whitespace-nowrap'}>
                        {H ? (
                          <div className={'flex flex-col gap-1'}>
                            <bdi dir={'ltr'} className={'font-mono text-xs font-semibold'}>
                              {H.number}
                            </bdi>
                            {g.guaranteeRef && g.guaranteeRef !== H.number && (
                              <bdi dir={'ltr'} className={'font-mono text-[10px] text-muted'}>
                                {g.guaranteeRef}
                              </bdi>
                            )}
                            <span className={'text-[11px] text-muted'}>
                              <N v={num(H.amount)} />
                              {' \xB7 '}
                              {bankLabel(bankKey(H.bank), i, H.bank)}
                            </span>
                            <span className={'flex items-center gap-1.5 text-[11px]'}>
                              <StatusPill status={gStatus(H)} />
                              <span className={'text-muted'}>
                                {a('gExp')} <N v={H.expiryDate || '\u2014'} />
                              </span>
                            </span>
                          </div>
                        ) : g.guaranteeRef ? (
                          <bdi dir={'ltr'} className={'font-mono text-xs text-muted'}>
                            {g.guaranteeRef}
                          </bdi>
                        ) : (
                          <span className={'text-muted'}>{'\u2014'}</span>
                        )}
                      </td>
                      <td className={'px-3 py-2.5 text-end font-semibold'}>
                        <N v={k.total} />
                      </td>
                      <td className={'px-3 py-2.5 text-end text-ok'}>
                        <N v={k.collected} />
                        {false && (
                          <div className={'text-[10px] text-muted'}>
                            {a('opening', compact(num(g.collectedOpening), i))}
                          </div>
                        )}
                      </td>
                      <td className={'px-3 py-2.5 text-end text-warn'}>
                        <N v={k.billed} />
                      </td>
                      <td
                        className={`px-3 py-2.5 text-end font-semibold ${k.residual < -0.5 ? 'text-crit' : ''}`}
                      >
                        <N v={k.residual} />
                        {k.notBilled > 0.5 && k.billed > 0 && (
                          <div className={'text-[10px] text-muted font-normal'}>
                            {a('notBilled', compact(k.notBilled, i))}
                          </div>
                        )}
                      </td>
                      <td
                        className={'px-3 py-2.5'}
                        title={a('execTip', k.execPct.toFixed(1), k.collPct.toFixed(1))}
                      >
                        <div className={'flex items-center gap-2'}>
                          <div className={'h-2.5 flex-1 rounded-full bg-surface2 overflow-hidden flex'}>
                            <span
                              className={'h-full bg-ok'}
                              style={{
                                width: `${p(k.collPct)}%`,
                              }}
                            />
                            <span
                              className={'h-full bg-warn'}
                              style={{
                                width: `${p(k.execPct) - p(k.collPct)}%`,
                              }}
                            />
                          </div>
                          <N v={k.execPct.toFixed(0) + '%'} className={'text-xs w-10 text-end'} />
                        </div>
                      </td>
                      <td className={'px-3 py-2.5 whitespace-nowrap text-xs'}>
                        <div>
                          <N v={g.startDate || '\u2014'} />
                        </div>
                        <div className={'text-muted'}>
                          <N v={g.endDate || '\u2014'} />
                          {g.endDate && R === 'ongoing' && (
                            <span className={`ms-1 ${daysUntil(g.endDate) < 90 ? 'text-warn' : ''}`}>
                              {'\xB7 '}
                              {n(daysUntil(g.endDate))}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className={'px-2 py-2 whitespace-nowrap'}>
                        <IconBtn icon={'Pencil'} label={a('edit')} onClick={() => d(g)} />
                        <IconBtn
                          icon={'Trash2'}
                          label={a('del')}
                          tone={'hover:!text-crit'}
                          onClick={() =>
                            r({
                              danger: !0,
                              title: a('pjDelT'),
                              body: a('pjDelB', g.name),
                              action: a('del'),
                              onConfirm: () => c(() => o.deleteProject(g.id), a('pjDeleted')),
                            })
                          }
                        />
                      </td>
                    </tr>
                    {B && (
                      <tr className={'bg-surface2/30'}>
                        <td />
                        <td colSpan={9} className={'px-3 py-3'}>
                          {k.list.length ? (
                            <table className={'w-full text-xs'}>
                              <thead className={'text-muted'}>
                                <tr>
                                  <th className={'py-1 pe-3 text-start font-medium'}>
                                    {a('c_project')}
                                  </th>
                                  <th className={'py-1 pe-3 text-start font-medium'}>{a('c_no')}</th>
                                  <th className={'py-1 pe-3 text-start font-medium'}>{a('c_period')}</th>
                                  <th className={'py-1 pe-3 text-end font-medium'}>{a('c_amount')}</th>
                                  <th className={'py-1 pe-3 text-start font-medium'}>{a('c_stage')}</th>
                                  <th className={'py-1 text-start font-medium'}>{a('c_expected')}</th>
                                </tr>
                              </thead>
                              <tbody className={'divide-y divide-line'}>
                                {[...k.list]
                                  .sort((P, M) => num(P.mostakhlasNo) - num(M.mostakhlasNo))
                                  .map((P) => (
                                    <tr
                                      key={P.id}
                                      className={bucketOf(P) === 'collected' ? 'text-muted' : ''}
                                    >
                                      <td className={'py-1.5 pe-3'}>{projName(P.project, i)}</td>
                                      <td className={'py-1.5 pe-3'}>
                                        <bdi dir={'ltr'}>{P.mostakhlasNo || '\u2014'}</bdi>
                                      </td>
                                      <td className={'py-1.5 pe-3'}>{P.period || '\u2014'}</td>
                                      <td className={'py-1.5 pe-3 text-end font-semibold'}>
                                        <N v={num(P.amount)} />
                                      </td>
                                      <td className={'py-1.5 pe-3'}>
                                        <StagePill x={P} />
                                      </td>
                                      <td className={'py-1.5'}>
                                        <N v={P.expectedDate || '\u2014'} />
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          ) : (
                            <div className={'text-xs text-muted'}>{a('noInvLinked')}</div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {!E.length && (
                <tr>
                  <td colSpan={10} className={'px-3 py-10 text-center text-muted'}>
                    {a('pjEmpty')}
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className={'bg-accent/8 font-semibold border-t-2 border-accent/30'}>
                <td className={'px-3 py-3'} colSpan={3}>
                  {a('total')}
                </td>
                <td className={'px-3 py-3 text-end'}>
                  <N v={D.total} />
                </td>
                <td className={'px-3 py-3 text-end text-ok'}>
                  <N v={D.coll} />
                </td>
                <td className={'px-3 py-3 text-end text-warn'}>
                  <N v={D.billed} />
                </td>
                <td className={'px-3 py-3 text-end'}>
                  <N v={D.resid} />
                </td>
                <td className={'px-3 py-3 text-xs'}>
                  <N v={D.total ? (((D.coll + D.billed) / D.total) * 100).toFixed(0) + '%' : '\u2014'} />
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      {y.length > 0 && (
        <div className={'bg-surface border border-warn/40 rounded-lg'}>
          <div className={'px-4 py-3 border-b border-line'}>
            <h3 className={'font-display font-semibold flex items-center gap-2'}>
              <Icon name={'Unlink'} size={16} className={'text-warn'} />
              {a('unlinkedT')}
            </h3>
            <div className={'text-xs text-muted'}>{a('unlinkedSub')}</div>
          </div>
          <div className={'divide-y divide-line'}>
            {y.map((g) => (
              <div key={g.n} className={'flex flex-wrap items-center justify-between gap-3 px-4 py-2.5'}>
                <div className={'min-w-0'}>
                  <div className={'text-sm font-medium'}>{projName(g.n, i)}</div>
                  <div className={'text-xs text-muted'}>
                    {entName(g.entity, i)}
                    {' \xB7 '}
                    {g.count} {a('invUnit')}
                    {' \xB7 '}
                    <N v={g.amount} />
                  </div>
                </div>
                <div className={'flex flex-wrap items-center gap-2'}>
                  <select
                    aria-label={a('linkTo')}
                    disabled={!canWrite}
                    className={baseCtl + ' h-9 max-w-[320px]'}
                    value={''}
                    onChange={(k) => k.target.value && w(g.n, k.target.value)}
                  >
                    <option value={''}>{a('linkTo')}</option>
                    {j.map(({ p: k }) => (
                      <option key={k.id} value={k.id}>
                        {k.no ? k.no + '. ' : ''}
                        {k.name.slice(0, 70)}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant={'outline'}
                    className={'h-9'}
                    onClick={() =>
                      d({
                        name: g.n,
                        invoiceProjects: [g.n],
                      })
                    }
                  >
                    <Icon name={'Plus'} size={15} />
                    {a('asNew')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <Modal
        open={!!u}
        onClose={() => d(null)}
        title={u && u.id ? a('pjEditT') : a('pjAddT')}
        width={'max-w-2xl'}
      >
        {u && (
          <ProjectForm initial={u} invoices={t} guarantees={s} onCancel={() => d(null)} onSave={m} />
        )}
      </Modal>
    </section>
  );
}

export { InvoicesSection, Overview, ProjectsSection };
