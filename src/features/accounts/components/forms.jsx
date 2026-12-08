import { useDashboardWriteAccess } from '@/lib/auth/DashboardAccess';
import { useEffect, useLang, useMemo, useRef, useState, useT } from '../translations';
import {
  DEPTS,
  ENTITY_META,
  G_ACTIVE,
  G_TYPES,
  STATUS,
  TG,
  TG_ORDER,
  accDate,
  attUrl,
  autoStatus,
  bankKey,
  bankLabel,
  daysUntil,
  deptName,
  deptNeeded,
  entName,
  gAssets,
  gStatus,
  isFinancing,
  money,
  normName,
  num,
  projName,
  suggestDept,
  uid,
  ymd,
} from '../model';
import {
  Button,
  DeptBadge,
  Field,
  MultiSelect,
  N,
  StageSelect,
  inputCls,
  numInput,
  useDueLabel,
} from './controls';
import { Icon } from './Icon';
import React from 'react';

function AccountForm({ initial: e, onSave: t, onCancel: s, banks: o }) {
  const r = useT(),
    [c, a] = useState(() => ({
      bank: '',
      name: '',
      available: '',
      hold: '',
      ...e,
      balanceDate: accDate(e || {}) || ymd(new Date()),
    })),
    [i, n] = useState(!1),
    u = (S) => (h) => {
      const $ = {
        ...c,
        [S]: h.target.value,
      };
      ((S === 'available' || S === 'hold') && !i && ($.balanceDate = ymd(new Date())), a($));
    },
    d = num(c.available) - num(c.hold),
    b = c.bank.trim() && c.name.trim();
  return (
    <form
      onSubmit={(S) => {
        (S.preventDefault(),
          b &&
            t({
              ...c,
              bank: c.bank.trim(),
              name: c.name.trim(),
              available: num(c.available),
              hold: num(c.hold),
            }));
      }}
      className={'grid grid-cols-1 sm:grid-cols-2 gap-4'}
    >
      <Field label={r('fBank')} id={'acc-bank'}>
        <input
          id={'acc-bank'}
          list={'bank-list'}
          className={inputCls}
          value={c.bank}
          onChange={u('bank')}
          required={!0}
          placeholder={r('phBank')}
        />
        <datalist id={'bank-list'}>
          {o.map((S) => (
            <option key={S} value={S} />
          ))}
        </datalist>
      </Field>
      <Field label={r('fAccName')} id={'acc-name'}>
        <input
          id={'acc-name'}
          className={inputCls}
          value={c.name}
          onChange={u('name')}
          required={!0}
          placeholder={r('phAcc')}
        />
      </Field>
      <Field label={r('fAvail')} id={'acc-av'}>
        <input
          id={'acc-av'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={c.available}
          onChange={u('available')}
          placeholder={'0.00'}
        />
      </Field>
      <Field label={r('fHold')} id={'acc-hold'}>
        <input
          id={'acc-hold'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={c.hold}
          onChange={u('hold')}
          placeholder={'0.00'}
        />
      </Field>
      <Field label={r('fBalDate')} id={'acc-date'} hint={r('fBalDateHint')}>
        <input
          id={'acc-date'}
          type={'date'}
          className={inputCls}
          value={c.balanceDate || ''}
          onChange={(S) => {
            (n(!0),
              a({
                ...c,
                balanceDate: S.target.value,
              }));
          }}
        />
      </Field>
      <div
        className={'sm:col-span-2 flex items-center justify-between rounded-md bg-surface2 px-4 py-3'}
      >
        <span className={'text-sm text-muted'}>{r('fNetPrev')}</span>
        <N v={d} className={`font-display font-semibold ${d < 0 ? 'text-crit' : 'text-ink'}`} />
      </div>
      <div className={'sm:col-span-2 flex justify-end gap-2 pt-1'}>
        <Button variant={'outline'} onClick={s}>
          {r('cancel')}
        </Button>
        <Button variant={'primary'} type={'submit'} disabled={!b}>
          <Icon name={'Check'} size={16} />
          {r('saveAcc')}
        </Button>
      </div>
    </form>
  );
}

function LiabilityForm({ initial: e, onSave: t, onCancel: s, banks: o, types: r }) {
  const c = useT(),
    a = useLang(),
    i = useDueLabel(),
    [n, u] = useState(() => ({
      beneficiary: '',
      bank: '',
      type: '',
      ref: '',
      amount: '',
      issueDate: ymd(new Date()),
      dueDate: '',
      purpose: '',
      statusMode: 'auto',
      notes: '',
      ...e,
    })),
    d = (h) => ($) =>
      u({
        ...n,
        [h]: $.target.value,
      }),
    b = n.beneficiary.trim() && n.bank.trim() && n.dueDate && num(n.amount) > 0,
    S = n.dueDate ? autoStatus(n.dueDate) : null;
  return (
    <form
      onSubmit={(h) => {
        (h.preventDefault(),
          b &&
            t({
              ...n,
              beneficiary: n.beneficiary.trim(),
              bank: n.bank.trim(),
              amount: num(n.amount),
            }));
      }}
      className={'grid grid-cols-1 sm:grid-cols-2 gap-4'}
    >
      <Field label={c('fBen')} id={'l-ben'} className={'sm:col-span-2'}>
        <input
          id={'l-ben'}
          className={inputCls}
          value={n.beneficiary}
          onChange={d('beneficiary')}
          required={!0}
        />
      </Field>
      <Field label={c('thBank')} id={'l-bank'}>
        <input
          id={'l-bank'}
          list={'lbank-list'}
          className={inputCls}
          value={n.bank}
          onChange={d('bank')}
          required={!0}
        />
        <datalist id={'lbank-list'}>
          {o.map((h) => (
            <option key={h} value={h} />
          ))}
        </datalist>
      </Field>
      <Field label={c('fType')} id={'l-type'}>
        <input
          id={'l-type'}
          list={'ltype-list'}
          className={inputCls}
          value={n.type}
          onChange={d('type')}
          placeholder={c('phType')}
        />
        <datalist id={'ltype-list'}>
          {r.map((h) => (
            <option key={h} value={h} />
          ))}
        </datalist>
      </Field>
      <Field label={c('fRef')} id={'l-ref'}>
        <input
          id={'l-ref'}
          dir={'ltr'}
          className={inputCls}
          value={n.ref}
          onChange={d('ref')}
          placeholder={'AWSATW\u2026'}
        />
      </Field>
      <Field label={c('fAmount')} id={'l-amt'}>
        <input
          id={'l-amt'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={n.amount}
          onChange={d('amount')}
          required={!0}
          placeholder={'0.00'}
        />
      </Field>
      <Field label={c('fIssue')} id={'l-issue'}>
        <input
          id={'l-issue'}
          type={'date'}
          className={inputCls}
          value={n.issueDate}
          onChange={d('issueDate')}
        />
      </Field>
      <Field label={c('fDue')} id={'l-due'}>
        <input
          id={'l-due'}
          type={'date'}
          className={inputCls}
          value={n.dueDate}
          onChange={d('dueDate')}
          required={!0}
        />
      </Field>
      <Field label={c('fPurpose')} id={'l-purpose'} className={'sm:col-span-2'}>
        <input id={'l-purpose'} className={inputCls} value={n.purpose} onChange={d('purpose')} />
      </Field>
      <Field
        label={c('fStatus')}
        id={'l-status'}
        hint={S ? c('stAutoHint', STATUS[S][a], i(daysUntil(n.dueDate))) : c('stAutoFromDue')}
      >
        <select id={'l-status'} className={inputCls} value={n.statusMode} onChange={d('statusMode')}>
          <option value={'auto'}>{c('optAuto')}</option>
          <option value={'critical'}>{c('optCrit')}</option>
          <option value={'near'}>{c('optNear')}</option>
          <option value={'active'}>{c('optActive')}</option>
          <option value={'paid'}>{c('optPaid')}</option>
        </select>
      </Field>
      <Field label={c('fNotes')} id={'l-notes'}>
        <input id={'l-notes'} className={inputCls} value={n.notes} onChange={d('notes')} />
      </Field>
      {n.statusMode === 'paid' && (
        <Field label={c('fPaidDate')} id={'l-paid'}>
          <input
            id={'l-paid'}
            type={'date'}
            className={inputCls}
            value={n.paidDate || ''}
            onChange={d('paidDate')}
          />
        </Field>
      )}
      <div className={'sm:col-span-2 flex justify-end gap-2 pt-1'}>
        <Button variant={'outline'} onClick={s}>
          {c('cancel')}
        </Button>
        <Button variant={'primary'} type={'submit'} disabled={!b}>
          <Icon name={'Check'} size={16} />
          {c('saveLiab')}
        </Button>
      </div>
    </form>
  );
}

function InvoiceForm({ initial: e, invoices: t, onSave: s, onCancel: o }) {
  const r = useT(),
    c = useLang(),
    [a, i] = useState(() => ({
      entity: 'environment',
      project: '',
      mostakhlasNo: '',
      claimNo: '',
      period: '',
      amount: '',
      status: 'تم الرفع',
      stage: '',
      expectedDate: '',
      notes: '',
      ...e,
    })),
    n = (b) => (S) =>
      i({
        ...a,
        [b]: S.target.value,
      }),
    u = [...new Set(t.map((b) => b.project))].sort(),
    d = a.project.trim() && num(a.amount) > 0;
  return (
    <form
      onSubmit={(b) => {
        (b.preventDefault(),
          d &&
            s({
              ...a,
              project: a.project.trim(),
              amount: num(a.amount),
              expectedRaw: a.expectedDate ? '' : a.expectedRaw || '',
            }));
      }}
      className={'grid grid-cols-1 sm:grid-cols-2 gap-4'}
    >
      <Field label={r('fEntity')} id={'i-ent'}>
        <select id={'i-ent'} className={inputCls} value={a.entity} onChange={n('entity')}>
          {Object.keys(ENTITY_META).map((b) => (
            <option key={b} value={b}>
              {entName(b, c)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={r('fProject')} id={'i-proj'}>
        <input
          id={'i-proj'}
          list={'i-proj-list'}
          className={inputCls}
          value={a.project}
          onChange={n('project')}
          required={!0}
        />
        <datalist id={'i-proj-list'}>
          {u.map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
      </Field>
      <Field label={r('fInvNo')} id={'i-no'}>
        <input
          id={'i-no'}
          dir={'ltr'}
          className={inputCls}
          value={a.mostakhlasNo}
          onChange={n('mostakhlasNo')}
        />
      </Field>
      <Field label={r('fClaim')} id={'i-claim'}>
        <input
          id={'i-claim'}
          dir={'ltr'}
          className={inputCls}
          value={a.claimNo}
          onChange={n('claimNo')}
        />
      </Field>
      <Field label={r('fAmount')} id={'i-amt'}>
        <input
          id={'i-amt'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={a.amount}
          onChange={n('amount')}
          required={!0}
          placeholder={'0.00'}
        />
      </Field>
      <Field label={r('fPeriod')} id={'i-period'}>
        <input id={'i-period'} className={inputCls} value={a.period} onChange={n('period')} />
      </Field>
      <Field label={r('fStage')} id={'i-stage'} className={'sm:col-span-2'} hint={r('stageHint')}>
        <StageSelect
          id={'i-stage'}
          className={inputCls}
          value={a.stageNo}
          ver={a.stageV}
          stage={a.stage}
          onChange={(b, S, h) =>
            i({
              ...a,
              stageNo: b,
              stage: S,
              stageV: h || null,
            })
          }
        />
      </Field>
      <Field label={r('fExpected')} id={'i-exp'}>
        <input
          id={'i-exp'}
          type={'date'}
          className={inputCls}
          value={a.expectedDate}
          onChange={n('expectedDate')}
        />
      </Field>
      <Field label={r('fInvStatus')} id={'i-status'}>
        <input id={'i-status'} className={inputCls} value={a.status} onChange={n('status')} />
      </Field>
      <Field label={r('fNotes')} id={'i-notes'} className={'sm:col-span-2'}>
        <input id={'i-notes'} className={inputCls} value={a.notes || ''} onChange={n('notes')} />
      </Field>
      <div className={'sm:col-span-2 flex justify-end gap-2 pt-1'}>
        <Button variant={'outline'} onClick={o}>
          {r('cancel')}
        </Button>
        <Button variant={'primary'} type={'submit'} disabled={!d}>
          <Icon name={'Check'} size={16} />
          {r('saveInv')}
        </Button>
      </div>
    </form>
  );
}

function GAttachField({ value: v, onChange: oc }) {
  const canWrite = useDashboardWriteAccess();
  const ar = useLang() === 'ar',
    [busy, setBusy] = useState(!1),
    [err, setErr] = useState(''),
    [ok, setOk] = useState(null),
    ref = useRef(null);
  useEffect(() => {
    let c = !1;
    gAssets().then((a) => {
      c || setOk(canWrite && !!a);
    });
    return () => {
      c = !0;
    };
  }, [canWrite]);
  const pick = async (f) => {
    if (!canWrite || !f) return;
    setErr('');
    if (f.size > 20 * 1024 * 1024) {
      setErr(ar ? 'الحد الأقصى 20 ميجابايت' : 'Max 20 MB');
      return;
    }
    setBusy(!0);
    try {
      const a = await gAssets();
      if (!a) throw new Error('na');
      const r = await a.upload(f);
      oc({
        id: r.id,
        url: r.url,
        name: f.name,
        type: f.type || r.contentType || '',
        size: f.size,
      });
    } catch (e) {
      setErr(ar ? 'تعذّر رفع الملف' : 'Upload failed');
    }
    setBusy(!1);
  };
  return (
    <div className={'flex flex-wrap items-center gap-2'}>
      {v && (
        <a
          href={attUrl(v)}
          target={'_blank'}
          rel={'noopener'}
          className={
            'inline-flex items-center gap-1.5 text-sm text-accent underline max-w-[18rem] truncate'
          }
        >
          <Icon name={'Paperclip'} size={14} />
          {v.name ? (
            <bdi dir={'ltr'} className={'truncate'}>
              {v.name}
            </bdi>
          ) : ar ? (
            'المرفق'
          ) : (
            'Attachment'
          )}
        </a>
      )}
      {v && ok && (
        <Button variant={'ghost'} onClick={() => oc(null)}>
          <Icon name={'X'} size={14} />
          {ar ? 'إزالة' : 'Remove'}
        </Button>
      )}
      {ok && (
        <React.Fragment>
          <input
            ref={ref}
            type={'file'}
            accept={'application/pdf,image/*'}
            className={'hidden'}
            onChange={(e) => {
              const f = e.target.files && e.target.files[0];
              ((e.target.value = ''), pick(f));
            }}
          />
          <Button variant={'outline'} disabled={busy} onClick={() => ref.current && ref.current.click()}>
            <Icon name={'Upload'} size={14} />
            {busy
              ? ar
                ? 'جارٍ الرفع\u2026'
                : 'Uploading\u2026'
              : v
                ? ar
                  ? 'استبدال'
                  : 'Replace'
                : ar
                  ? 'إرفاق ملف (PDF أو صورة)'
                  : 'Attach file (PDF or image)'}
          </Button>
        </React.Fragment>
      )}
      {ok === !1 && !v && (
        <span className={'text-xs text-muted'}>
          {ar ? 'الإرفاق متاح لمحرري اللوحة' : 'Attaching is available to editors'}
        </span>
      )}
      {err && <span className={'text-xs text-crit'}>{err}</span>}
    </div>
  );
}

function GuaranteeForm({ initial: e, banks: t, onSave: s, onCancel: o, tenders: tnL = [] }) {
  const r = useT(),
    c = useLang(),
    a = useDueLabel(),
    lkCur = e && e.id ? (tnL.find((x) => x.bondId === e.id) || {}).id || '' : '',
    [i, n] = useState(() => ({
      linkTender: lkCur,
      beneficiary: '',
      type: 'نهائي',
      number: '',
      bank: '',
      amount: '',
      marginPct: '',
      marginAmount: '',
      issueDate: ymd(new Date()),
      expiryDate: '',
      purpose: '',
      notes: '',
      manualStatus: null,
      cancelDate: '',
      dept: '',
      ...e,
    })),
    u = (S) => (h) => {
      const $ = h.target.value,
        T = {
          ...i,
          [S]: $,
        };
      ((S === 'marginPct' || S === 'amount') &&
        (T.marginAmount = +((num(T.amount) * num(T.marginPct)) / 100).toFixed(2)),
        n(T));
    },
    d = i.beneficiary.trim() && i.bank.trim() && num(i.amount) > 0 && (!deptNeeded(i.type) || i.dept),
    sgD = suggestDept(i.purpose + ' ' + i.beneficiary),
    b = i.expiryDate
      ? gStatus({
          ...i,
          manualStatus: null,
        })
      : null;
  return (
    <form
      onSubmit={(S) => {
        (S.preventDefault(),
          d &&
            s({
              ...i,
              beneficiary: i.beneficiary.trim(),
              bank: i.bank.trim(),
              amount: num(i.amount),
              marginPct: num(i.marginPct),
              marginAmount: num(i.marginAmount),
              manualStatus: i.manualStatus || null,
            }));
      }}
      className={'grid grid-cols-1 sm:grid-cols-2 gap-4'}
    >
      <Field label={r('fBen')} id={'g-ben'} className={'sm:col-span-2'}>
        <input
          id={'g-ben'}
          className={inputCls}
          value={i.beneficiary}
          onChange={u('beneficiary')}
          required={!0}
        />
      </Field>
      <Field label={r('thBank')} id={'g-bank'}>
        <input
          id={'g-bank'}
          list={'g-bank-list'}
          className={inputCls}
          value={i.bank}
          onChange={u('bank')}
          required={!0}
        />
        <datalist id={'g-bank-list'}>
          {t.map((S) => (
            <option key={S} value={S} />
          ))}
        </datalist>
      </Field>
      <Field label={r('fGType')} id={'g-type'}>
        <input
          id={'g-type'}
          list={'g-type-list'}
          className={inputCls}
          value={i.type}
          onChange={u('type')}
        />
        <datalist id={'g-type-list'}>
          {G_TYPES.map((S) => (
            <option key={S} value={S} />
          ))}
        </datalist>
      </Field>
      <div className={'sm:col-span-2 flex flex-col gap-1.5'}>
        <span className={'text-xs font-medium text-muted'} id={'g-dept-l'}>
          {c === 'en' ? 'Department' : 'الإدارة'}
          {deptNeeded(i.type) ? (
            <span className={'text-crit'}>{' *'}</span>
          ) : c === 'en' ? (
            ' (optional for financing and LCs)'
          ) : (
            ' (اختيارية للتمويل والاعتمادات)'
          )}
        </span>
        <div className={'tn-optrow'} role={'radiogroup'} aria-labelledby={'g-dept-l'}>
          {DEPTS.map((k) => (
            <button
              key={k}
              type={'button'}
              role={'radio'}
              aria-checked={i.dept === k}
              className={'tn-opt' + (i.dept === k ? ' on' : '')}
              onClick={() =>
                n({
                  ...i,
                  dept: i.dept === k ? '' : k,
                })
              }
            >
              <DeptBadge k={k} />
            </button>
          ))}
        </div>
        {!i.dept && sgD && (
          <button
            type={'button'}
            className={'tn-sug'}
            onClick={() =>
              n({
                ...i,
                dept: sgD,
              })
            }
          >
            {(c === 'en' ? 'Suggested from purpose: ' : 'مقترح من الغرض: ') + deptName(sgD, c)}
          </button>
        )}
        {!i.dept && deptNeeded(i.type) && (
          <span className={'text-[11px] text-muted'}>
            {c === 'en'
              ? 'Choose the department this guarantee was issued for.'
              : 'اختر الإدارة التي صدر لها هذا الضمان.'}
          </span>
        )}
      </div>
      {/ابتدائي|إبتدائي/.test(i.type || '') && tnL.length > 0 && (
        <Field
          label={c === 'en' ? 'Linked tender' : 'المنافسة المرتبطة'}
          id={'g-tender'}
          className={'sm:col-span-2'}
          hint={
            c === 'en'
              ? 'Tenders of the chosen department with a matching bond amount are listed first.'
              : 'تظهر أولاً منافسات الإدارة المختارة المطابقة لقيمة الضمان.'
          }
        >
          <select
            id={'g-tender'}
            className={inputCls}
            value={i.linkTender || ''}
            onChange={(S) => {
              const v = S.target.value,
                tt = tnL.find((x) => x.id === v);
              n({
                ...i,
                linkTender: v,
                dept: i.dept || (tt ? tt.dept : ''),
              });
            }}
          >
            <option value={''}>
              {c === 'en' ? '— Not linked to a tender —' : '— غير مربوط بمنافسة —'}
            </option>
            {[...tnL]
              .filter((x) => !x.bondId || x.bondId === e.id)
              .sort(
                (x, y) =>
                  (y.dept === i.dept) - (x.dept === i.dept) ||
                  (Math.abs(num(y.bond) - num(i.amount)) < 1) -
                    (Math.abs(num(x.bond) - num(i.amount)) < 1) ||
                  String(x.id).localeCompare(String(y.id)),
              )
              .map((x) => (
                <option
                  key={x.id}
                  value={x.id}
                >{`${deptName(x.dept, c)} · ${x.name.slice(0, 70)} — ${x.owner}${typeof x.bond === 'number' ? ' · ' + money(x.bond) : ''}`}</option>
              ))}
          </select>
        </Field>
      )}
      <Field label={r('fGNo')} id={'g-no'}>
        <input id={'g-no'} dir={'ltr'} className={inputCls} value={i.number} onChange={u('number')} />
      </Field>
      <Field label={r('fAmount')} id={'g-amt'}>
        <input
          id={'g-amt'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={i.amount}
          onChange={u('amount')}
          required={!0}
          placeholder={'0.00'}
        />
      </Field>
      <Field label={r('fMarginPct')} id={'g-mp'}>
        <input
          id={'g-mp'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={i.marginPct}
          onChange={u('marginPct')}
          placeholder={'0'}
        />
      </Field>
      <Field label={r('fMarginAmt')} id={'g-ma'}>
        <input
          id={'g-ma'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={i.marginAmount}
          onChange={(S) =>
            n({
              ...i,
              marginAmount: S.target.value,
            })
          }
          placeholder={'0.00'}
        />
      </Field>
      <Field label={r('fIssue')} id={'g-issue'}>
        <input
          id={'g-issue'}
          type={'date'}
          className={inputCls}
          value={i.issueDate}
          onChange={u('issueDate')}
        />
      </Field>
      <Field label={r('fExpiry')} id={'g-exp'}>
        <input
          id={'g-exp'}
          type={'date'}
          className={inputCls}
          value={i.expiryDate}
          onChange={u('expiryDate')}
        />
      </Field>
      <Field
        label={r('fGStatus')}
        id={'g-st'}
        hint={b ? `${STATUS[b][c]} \xB7 ${a(daysUntil(i.expiryDate))}` : ''}
      >
        <select
          id={'g-st'}
          className={inputCls}
          value={i.manualStatus || ''}
          onChange={(S) =>
            n({
              ...i,
              manualStatus: S.target.value || null,
            })
          }
        >
          <option value={''}>{r('gOptAuto')}</option>
          <option value={'ملغى'}>{r('gOptCancel')}</option>
          <option value={'مُصفّى'}>{r('gOptSettled')}</option>
        </select>
      </Field>
      {i.manualStatus && (
        <Field label={r('fCancel')} id={'g-cd'}>
          <input
            id={'g-cd'}
            type={'date'}
            className={inputCls}
            value={i.cancelDate || ''}
            onChange={u('cancelDate')}
          />
        </Field>
      )}
      <Field label={r('lPurpose')} id={'g-purpose'} className={'sm:col-span-2'}>
        <input id={'g-purpose'} className={inputCls} value={i.purpose} onChange={u('purpose')} />
      </Field>
      <Field label={c === 'ar' ? 'المرفق' : 'Attachment'} id={'g-att'} className={'sm:col-span-2'}>
        <GAttachField
          value={i.attachment || null}
          onChange={(S) =>
            n({
              ...i,
              attachment: S,
            })
          }
        />
      </Field>
      <Field label={r('fNotes')} id={'g-notes'} className={'sm:col-span-2'}>
        <input id={'g-notes'} className={inputCls} value={i.notes || ''} onChange={u('notes')} />
      </Field>
      <div className={'sm:col-span-2 flex justify-end gap-2 pt-1'}>
        <Button variant={'outline'} onClick={o}>
          {r('cancel')}
        </Button>
        <Button variant={'primary'} type={'submit'} disabled={!d}>
          <Icon name={'Check'} size={16} />
          {r('saveG')}
        </Button>
      </div>
    </form>
  );
}

function CapsForm({ rows: e, onSave: t, onCancel: s }) {
  const o = useT(),
    r = useLang(),
    [c, a] = useState(() =>
      e.map((u) => ({
        key: u.key,
        name: u.capName || bankLabel(u.key, 'ar', u.name),
        label: bankLabel(u.key, r, u.name),
        cap: u.cap ? String(u.cap) : '',
      })),
    ),
    [i, n] = useState('');
  return (
    <form
      onSubmit={(u) => {
        u.preventDefault();
        const d = {};
        (c.forEach((b) => {
          b.name.trim() && (d[b.name.trim()] = num(b.cap));
        }),
          t(d));
      }}
      className={'flex flex-col gap-3'}
    >
      <p className={'text-xs text-muted leading-6'}>{o('capsHint')}</p>
      {c.map((u, d) => (
        <div key={u.key + d} className={'grid grid-cols-[1fr_11rem] items-center gap-3'}>
          <label htmlFor={'cap-' + d} className={'text-sm font-medium'}>
            {u.label}
          </label>
          <input
            id={'cap-' + d}
            inputMode={'decimal'}
            dir={'ltr'}
            className={numInput}
            value={u.cap}
            placeholder={'0'}
            onChange={(b) =>
              a(
                c.map((S, h) =>
                  h === d
                    ? {
                        ...S,
                        cap: b.target.value,
                      }
                    : S,
                ),
              )
            }
          />
        </div>
      ))}
      <div className={'flex gap-2 pt-1'}>
        <input
          id={'cap-new'}
          className={inputCls}
          placeholder={o('newBankPh')}
          value={i}
          onChange={(u) => n(u.target.value)}
        />
        <Button
          variant={'outline'}
          onClick={() => {
            if (i.trim()) {
              const u = bankKey(i);
              (a([
                ...c,
                {
                  key: u,
                  name: i.trim(),
                  label: bankLabel(u, r, i.trim()),
                  cap: '',
                },
              ]),
                n(''));
            }
          }}
        >
          <Icon name={'Plus'} size={16} />
          {o('addBank')}
        </Button>
      </div>
      <div className={'flex justify-end gap-2 pt-2'}>
        <Button variant={'outline'} onClick={s}>
          {o('cancel')}
        </Button>
        <Button variant={'primary'} type={'submit'}>
          <Icon name={'Check'} size={16} />
          {o('saveCaps')}
        </Button>
      </div>
    </form>
  );
}

function tnBidList(guarantees, tenders, selfTenderId, amt, bk) {
  const used = new Set(tenders.filter((t) => t.bondId && t.id !== selfTenderId).map((t) => t.bondId));
  const L = guarantees.filter((g) => /ابتدائي|إبتدائي/.test(g.type || '') && !used.has(g.id));
  const sc = (g) =>
    (amt && Math.abs(num(g.amount) - amt) < 1 ? 2 : 0) +
    (bk && bankKey(g.bank) === bk ? 1 : 0) +
    (G_ACTIVE.includes(gStatus(g)) ? 0.5 : 0);
  return L.sort(
    (a, b) => sc(b) - sc(a) || String(b.expiryDate || '').localeCompare(String(a.expiryDate || '')),
  );
}

function tnGLabel(g, l) {
  return `${g.number || '—'} · ${bankLabel(bankKey(g.bank), l, g.bank)} · ${money(g.amount)} · ${g.beneficiary || ''}${G_ACTIVE.includes(gStatus(g)) ? '' : l === 'en' ? ' (closed)' : ' (منتهٍ)'}`;
}

function TnLinkSelect({ value, onChange, list, amt, id }) {
  const l = useLang(),
    L = l === 'en',
    h = React.createElement,
    m = list.filter((g) => amt && Math.abs(num(g.amount) - amt) < 1),
    o = list.filter((g) => !(amt && Math.abs(num(g.amount) - amt) < 1));
  return (
    <select id={id} className={inputCls} value={value || ''} onChange={(v) => onChange(v.target.value)}>
      <option value={''}>{L ? '— Not linked —' : '— غير مربوط —'}</option>
      {m.length > 0 && (
        <optgroup label={L ? 'Same amount' : 'مطابق للمبلغ'}>
          {m.map((g) => (
            <option key={g.id} value={g.id}>
              {tnGLabel(g, l)}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label={L ? 'Other bid bonds' : 'ضمانات ابتدائية أخرى'}>
        {o.map((g) => (
          <option key={g.id} value={g.id}>
            {tnGLabel(g, l)}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

function TenderForm({ initial: e, guarantees: G, tenders: TT, banks: B, onSave: s, onCancel: o }) {
  const l = useLang(),
    L = l === 'en',
    h = React.createElement,
    [f, setF] = useState(() => ({
      dept: 'env',
      name: '',
      owner: '',
      ref: '',
      value: '',
      deadline: '',
      submitted: !0,
      group: 'new',
      status: '',
      notes: '',
      bank: '',
      bondId: '',
      ...e,
      bondAmt: typeof (e && e.bond) === 'number' ? String(e.bond) : '',
      bondNone: !!(e && e.bond && typeof e.bond !== 'number'),
    })),
    u = (k) => (v) =>
      setF({
        ...f,
        [k]: v.target.value,
      }),
    amt = num(f.bondAmt),
    list = useMemo(
      () => tnBidList(G, TT, e && e.id, amt, f.bank ? bankKey(f.bank) : ''),
      [G, TT, amt, f.bank],
    ),
    g = G.find((x) => x.id === f.bondId),
    ok = f.name.trim() && f.owner.trim();
  return (
    <form
      className={'grid grid-cols-1 sm:grid-cols-2 gap-4'}
      onSubmit={(v) => {
        v.preventDefault();
        if (!ok) return;
        const { bondAmt, bondNone, ...r } = f,
          gg = G.find((x) => x.id === r.bondId);
        s({
          ...r,
          id: r.id || r.dept + '-m' + uid(),
          manual: e && e.id ? !!e.manual : !0,
          name: r.name.trim(),
          owner: r.owner.trim(),
          value: num(r.value),
          no: r.no || 0,
          bond: bondNone
            ? L
              ? 'No bond needed'
              : 'لا يحتاج لضمان'
            : num(bondAmt) || (gg ? num(gg.amount) : ''),
          bondId: gg ? gg.id : '',
          bondNo: gg ? gg.number || '' : '',
          bank: gg ? gg.bank : r.bank,
          group: r.group,
          status: r.status || (TG[r.group] || {})[L ? 'en' : 'ar'] || '',
        });
      }}
    >
      <div className={'sm:col-span-2 flex flex-col gap-1.5'}>
        <span className={'text-xs font-medium text-muted'}>{L ? 'Department' : 'الإدارة'}</span>
        <div className={'tn-optrow'} role={'radiogroup'}>
          {DEPTS.map((k) => (
            <button
              key={k}
              type={'button'}
              role={'radio'}
              aria-checked={f.dept === k}
              className={'tn-opt' + (f.dept === k ? ' on' : '')}
              onClick={() =>
                setF({
                  ...f,
                  dept: k,
                })
              }
            >
              <DeptBadge k={k} />
            </button>
          ))}
        </div>
      </div>
      <Field
        label={(L ? 'Tender name' : 'اسم المنافسة') + ' *'}
        id={'t-name'}
        className={'sm:col-span-2'}
      >
        <input id={'t-name'} className={inputCls} value={f.name} onChange={u('name')} required={!0} />
      </Field>
      <Field label={(L ? 'Owner' : 'الجهة المالكة') + ' *'} id={'t-owner'}>
        <input id={'t-owner'} className={inputCls} value={f.owner} onChange={u('owner')} required={!0} />
      </Field>
      <Field label={L ? 'Tender / reference no.' : 'رقم المنافسة / المرجعي'} id={'t-ref'}>
        <input id={'t-ref'} dir={'ltr'} className={inputCls} value={f.ref} onChange={u('ref')} />
      </Field>
      <Field label={L ? 'Bid value incl. VAT' : 'قيمة العرض شامل الضريبة'} id={'t-val'}>
        <input
          id={'t-val'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={f.value}
          onChange={u('value')}
          placeholder={'0.00'}
        />
      </Field>
      <Field label={L ? 'Submission deadline' : 'آخر موعد لتقديم العرض'} id={'t-dl'}>
        <input
          id={'t-dl'}
          type={'date'}
          className={inputCls}
          value={f.deadline}
          onChange={u('deadline')}
        />
      </Field>
      <Field label={L ? 'Stage' : 'المرحلة'} id={'t-grp'}>
        <select id={'t-grp'} className={inputCls} value={f.group} onChange={u('group')}>
          {TG_ORDER.map((k) => (
            <option key={k} value={k}>
              {TG[k][L ? 'en' : 'ar']}
            </option>
          ))}
        </select>
      </Field>
      <Field label={L ? 'Submission' : 'تقديم العرض'} id={'t-sub'}>
        <select
          id={'t-sub'}
          className={inputCls}
          value={f.submitted ? '1' : '0'}
          onChange={(v) =>
            setF({
              ...f,
              submitted: v.target.value === '1',
            })
          }
        >
          <option value={'1'}>{L ? 'Submitted / will submit' : 'قُدِّم / سيُقدَّم'}</option>
          <option value={'0'}>{L ? 'Not submitted' : 'لم يُقدَّم'}</option>
        </select>
      </Field>
      <Field
        label={L ? 'Status (as in the report)' : 'الحالة (كما في التقرير)'}
        id={'t-st'}
        className={'sm:col-span-2'}
      >
        <input
          id={'t-st'}
          className={inputCls}
          value={f.status}
          onChange={u('status')}
          placeholder={L ? 'e.g. Technical bids opened' : 'مثال: تم فتح العروض الفنية'}
        />
      </Field>
      <div className={'sm:col-span-2 tn-formsec'}>
        <div className={'tn-formsec-t'}>
          <Icon name={'ShieldCheck'} size={15} />
          {L ? 'Bid bond' : 'الضمان الابتدائي'}
        </div>
        <div className={'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
          <Field label={L ? 'Bond amount' : 'قيمة الضمان'} id={'t-bamt'}>
            <input
              id={'t-bamt'}
              inputMode={'decimal'}
              dir={'ltr'}
              className={numInput}
              value={f.bondAmt}
              disabled={f.bondNone}
              onChange={u('bondAmt')}
              placeholder={'0.00'}
            />
          </Field>
          <Field label={L ? 'Issuing bank' : 'البنك المصدر'} id={'t-bank'}>
            <input
              id={'t-bank'}
              list={'t-bank-list'}
              className={inputCls}
              value={g ? g.bank : f.bank}
              disabled={!!g}
              onChange={u('bank')}
            />
            <datalist id={'t-bank-list'}>
              {B.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </Field>
          <label className={'sm:col-span-2 flex items-center gap-2 text-sm'}>
            <input
              type={'checkbox'}
              checked={f.bondNone}
              onChange={(v) =>
                setF({
                  ...f,
                  bondNone: v.target.checked,
                  bondId: v.target.checked ? '' : f.bondId,
                })
              }
            />
            {L ? 'No bid bond needed for this tender' : 'المنافسة لا تحتاج لضمان ابتدائي'}
          </label>
          {!f.bondNone && (
            <Field
              label={
                L
                  ? 'Link to a guarantee in the register (by number)'
                  : 'ربط بضمان في السجل (برقم الضمان)'
              }
              id={'t-link'}
              className={'sm:col-span-2'}
              hint={
                g
                  ? (L ? 'Linked: ' : 'مربوط: ') + tnGLabel(g, l)
                  : L
                    ? "Matching amounts and the chosen bank are listed first. If the bond isn't issued yet, save now and link it later."
                    : 'تظهر الضمانات المطابقة للمبلغ والبنك أولاً. إذا لم يصدر الضمان بعد، احفظ الآن واربطه لاحقاً.'
              }
            >
              <TnLinkSelect
                id={'t-link'}
                value={f.bondId}
                onChange={(v) =>
                  setF({
                    ...f,
                    bondId: v,
                  })
                }
                list={list}
                amt={amt}
              />
            </Field>
          )}
        </div>
      </div>
      <Field label={L ? 'Notes' : 'ملاحظات'} id={'t-notes'} className={'sm:col-span-2'}>
        <textarea
          id={'t-notes'}
          rows={2}
          className={inputCls + ' h-auto py-2'}
          value={f.notes}
          onChange={u('notes')}
        />
      </Field>
      <div className={'sm:col-span-2 flex justify-end gap-2 pt-1'}>
        <Button variant={'outline'} onClick={o}>
          {L ? 'Cancel' : 'إلغاء'}
        </Button>
        <Button variant={'primary'} type={'submit'} disabled={!ok}>
          <Icon name={'Check'} size={16} />
          {L ? 'Save tender' : 'حفظ المنافسة'}
        </Button>
      </div>
    </form>
  );
}

function ProjectForm({ initial: e, invoices: t, guarantees: s, onSave: o, onCancel: r }) {
  const c = useT(),
    a = useLang(),
    [i, n] = useState(() => ({
      no: '',
      name: '',
      owner: '',
      totalValue: '',
      startDate: '',
      endDate: '',
      guaranteeRef: '',
      guaranteeId: '',
      invoiceProjects: [],
      collectedOpening: '',
      status: '',
      notes: '',
      ...e,
    })),
    u = (h) => ($) =>
      n({
        ...i,
        [h]: $.target.value,
      }),
    d = [...new Set(t.map((h) => normName(h.project)))].sort(),
    b = [...s]
      .filter((h) => !isFinancing(h.type))
      .sort((h, $) => String(h.number).localeCompare(String($.number))),
    S = i.name.trim() && num(i.totalValue) > 0;
  return (
    <form
      onSubmit={(h) => {
        (h.preventDefault(),
          S &&
            o({
              ...i,
              name: i.name.trim(),
              totalValue: num(i.totalValue),
              collectedOpening: num(i.collectedOpening),
              no: i.no === '' ? '' : num(i.no),
            }));
      }}
      className={'grid grid-cols-1 sm:grid-cols-2 gap-4'}
    >
      <Field label={c('fpName')} id={'p-name'} className={'sm:col-span-2'}>
        <input id={'p-name'} className={inputCls} value={i.name} onChange={u('name')} required={!0} />
      </Field>
      <Field label={c('fpOwner')} id={'p-owner'}>
        <input id={'p-owner'} className={inputCls} value={i.owner} onChange={u('owner')} />
      </Field>
      <Field label={c('fpTotal')} id={'p-total'}>
        <input
          id={'p-total'}
          inputMode={'decimal'}
          dir={'ltr'}
          className={numInput}
          value={i.totalValue}
          onChange={u('totalValue')}
          required={!0}
        />
      </Field>
      <Field label={c('fpStart')} id={'p-start'}>
        <input
          id={'p-start'}
          type={'date'}
          className={inputCls}
          value={i.startDate}
          onChange={u('startDate')}
        />
      </Field>
      <Field label={c('fpEnd')} id={'p-end'}>
        <input
          id={'p-end'}
          type={'date'}
          className={inputCls}
          value={i.endDate}
          onChange={u('endDate')}
        />
      </Field>
      <Field label={c('fpGuar')} id={'p-guar'}>
        <select
          id={'p-guar'}
          className={inputCls}
          value={i.guaranteeId || ''}
          onChange={(h) => {
            const $ = s.find((T) => T.id === h.target.value);
            n({
              ...i,
              guaranteeId: h.target.value,
              guaranteeRef: $ ? $.number : i.guaranteeRef,
            });
          }}
        >
          <option value={''}>{c('fpGuarNone')}</option>
          {b.map((h) => (
            <option key={h.id} value={h.id}>
              {h.number || '\u2014'}
              {' \xB7 '}
              {h.beneficiary}
              {' \xB7 '}
              {money(h.amount)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={c('fpGRef')} id={'p-gref'}>
        <input
          id={'p-gref'}
          dir={'ltr'}
          className={inputCls}
          value={i.guaranteeRef}
          onChange={u('guaranteeRef')}
        />
      </Field>
      <Field label={c('fpInv')} id={'p-inv'} className={'sm:col-span-2'} hint={c('fpInvHint')}>
        <MultiSelect
          id={'p-inv'}
          allLabel={'\u2014'}
          value={i.invoiceProjects || []}
          onChange={(h) =>
            n({
              ...i,
              invoiceProjects: h,
            })
          }
          search={!0}
          wide={!0}
          groups={[
            {
              options: d.map((h) => ({
                v: h,
                l: projName(h, a),
                n: t.filter(($) => normName($.project) === h).length,
              })),
            },
          ]}
        />
      </Field>
      <Field label={c('fpStatus')} id={'p-status'}>
        <select id={'p-status'} className={inputCls} value={i.status || ''} onChange={u('status')}>
          <option value={''}>{c('optAuto')}</option>
          <option value={'ongoing'}>{c('ongoing')}</option>
          <option value={'finished'}>{c('finished')}</option>
          <option value={'notStarted'}>{c('notStarted')}</option>
        </select>
      </Field>
      <Field label={c('fpNotes')} id={'p-notes'} className={'sm:col-span-2'}>
        <input id={'p-notes'} className={inputCls} value={i.notes || ''} onChange={u('notes')} />
      </Field>
      <div className={'sm:col-span-2 flex justify-end gap-2 pt-1'}>
        <Button variant={'outline'} onClick={r}>
          {c('cancel')}
        </Button>
        <Button variant={'primary'} type={'submit'} disabled={!S}>
          <Icon name={'Check'} size={16} />
          {c('saveP')}
        </Button>
      </div>
    </form>
  );
}

export {
  AccountForm,
  CapsForm,
  GuaranteeForm,
  InvoiceForm,
  LiabilityForm,
  ProjectForm,
  TenderForm,
  TnLinkSelect,
  tnBidList,
};
