import { useLang, useState, useT } from '../translations';
import { DEPTS, ENTITY_META, STATUS, accDate, deptName, entName, num, ymd } from '../model';
import { Button, N, StageSelect } from './controls';
import { Icon } from './Icon';

function useInline(e, t = []) {
  const [s, o] = useState(!1),
    [r, c] = useState({}),
    [a, i] = useState(!1),
    n = (h, $) => {
      var T;
      return r[h.id] && $ in r[h.id] ? r[h.id][$] : (T = h[$]) != null ? T : '';
    },
    u = (h, $, T) =>
      c((L) => ({
        ...L,
        [h.id]: {
          ...(L[h.id] || {}),
          [$]: T,
        },
      })),
    d = Object.keys(r),
    b = (h) => {
      const $ = {
        ...h,
        ...(r[h.id] || {}),
      };
      return (
        t.forEach((T) => {
          $[T] = num($[T]);
        }),
        $
      );
    },
    S = async (h) => {
      i(!0);
      try {
        const $ = h.filter((T) => r[T.id]).map(b);
        for (let T = 0; T < $.length; T += 10) await Promise.all($.slice(T, T + 10).map((L) => e(L)));
        return (c({}), $.length);
      } finally {
        i(!1);
      }
    };
  return {
    on: s,
    setOn: o,
    val: n,
    set: u,
    dirty: d.length,
    isDirty: (h) => !!r[h.id],
    save: S,
    discard: () => c({}),
    merged: b,
    busy: a,
  };
}

const cellIn =
  'h-8 w-full min-w-0 rounded border border-line bg-bg px-2 text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent';

function EI({
  ed: e,
  r: t,
  f: s,
  type: o = 'text',
  w: r = '',
  list: c,
  ltr: a,
  placeholder: i,
  after: n,
}) {
  var d;
  const u = o === 'num';
  return (
    <input
      className={`${cellIn} ${u ? 'tnum' : ''} ${r}`}
      type={u ? 'text' : o}
      inputMode={u ? 'decimal' : void 0}
      dir={u || a ? 'ltr' : void 0}
      list={c}
      placeholder={i}
      value={(d = e.val(t, s)) != null ? d : ''}
      onChange={(b) => {
        (e.set(t, s, b.target.value), n && n(b.target.value));
      }}
      aria-label={s}
    />
  );
}

function ES({ ed: e, r: t, f: s, options: o, w: r = '' }) {
  const c = e.val(t, s);
  return (
    <select
      className={`${cellIn} ${r}`}
      value={c == null ? '' : c}
      onChange={(a) => e.set(t, s, a.target.value === '' ? null : a.target.value)}
      aria-label={s}
    >
      {o.map(([a, i]) => (
        <option key={String(a)} value={a == null ? '' : a}>
          {i}
        </option>
      ))}
    </select>
  );
}

function EditToggle({ ed: e, rows: t, run: s }) {
  const o = useT(),
    r = () =>
      s(async () => {
        const c = await e.save(t);
        c && window.__flash && window.__flash(o('ieSaved', c));
      });
  return e.on ? (
    <div className={'flex flex-wrap items-center gap-2'}>
      {e.dirty > 0 && (
        <Button variant={'primary'} disabled={e.busy} onClick={r}>
          <Icon name={'Save'} size={16} />
          {e.busy ? o('working') : o('ieSave', e.dirty)}
        </Button>
      )}
      {e.dirty > 0 && (
        <Button variant={'ghost'} disabled={e.busy} onClick={e.discard}>
          <Icon name={'Undo2'} size={16} />
          {o('ieDiscard')}
        </Button>
      )}
      <Button
        variant={'outline'}
        disabled={e.busy}
        onClick={() => {
          e.dirty ? r().then(() => e.setOn(!1)) : e.setOn(!1);
        }}
      >
        <Icon name={'Check'} size={16} />
        {o('ieOff')}
      </Button>
    </div>
  ) : (
    <Button variant={'outline'} onClick={() => e.setOn(!0)}>
      <Icon name={'PencilLine'} size={16} />
      {o('ieOn')}
    </Button>
  );
}

function EditHint({ ed: e }) {
  const t = useT();
  return e.on ? (
    <div
      className={
        'px-4 py-2 text-xs bg-accent/8 text-ink border-b border-line flex flex-wrap items-center justify-between gap-2'
      }
    >
      <span className={'flex items-center gap-2'}>
        <Icon name={'Info'} size={14} className={'text-accent'} />
        {t('ieHint')}
      </span>
      {e.dirty > 0 && <span className={'text-warn font-medium'}>{t('ieUnsaved', e.dirty)}</span>}
    </div>
  ) : null;
}

const dirtyCls = (e, t) => (e.isDirty(t) ? 'bg-warn/10' : '');

function AccountEditRow({ ed: e, a: t }) {
  const s = e.merged(t),
    o = num(s.available) - num(s.hold),
    r = () => {
      const c = e.val(t, 'balanceDate');
      (!c || c === t.balanceDate) && e.set(t, 'balanceDate', ymd(new Date()));
    };
  return (
    <tr className={dirtyCls(e, t)}>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'bank'} list={'bank-list-ie'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <input
          className={cellIn}
          type={'date'}
          aria-label={'balanceDate'}
          value={e.val(t, 'balanceDate') || accDate(t)}
          onChange={(c) => e.set(t, 'balanceDate', c.target.value)}
        />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'name'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'available'} type={'num'} after={r} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'hold'} type={'num'} after={r} />
      </td>
      <td className={`px-3 py-1.5 text-end font-semibold ${o < 0 ? 'text-crit' : ''}`}>
        <N v={o} />
      </td>
      <td />
    </tr>
  );
}

function LiabilityEditRow({ ed: e, l: t }) {
  const s = useLang(),
    o = useT();
  return (
    <tr className={dirtyCls(e, t)}>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'beneficiary'} w={'min-w-[160px]'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'bank'} w={'min-w-[140px]'} list={'lbank-list-ie'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'type'} w={'min-w-[100px]'} list={'ltype-list-ie'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'ref'} w={'min-w-[130px]'} ltr={!0} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'amount'} type={'num'} w={'min-w-[120px]'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'issueDate'} type={'date'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'dueDate'} type={'date'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'purpose'} w={'min-w-[160px]'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <ES
          ed={e}
          r={t}
          f={'statusMode'}
          w={'min-w-[120px]'}
          options={[
            ['auto', o('optAuto')],
            ['critical', STATUS.critical[s]],
            ['near', STATUS.near[s]],
            ['active', STATUS.active[s]],
            ['paid', STATUS.paid[s]],
          ]}
        />
      </td>
      <td />
    </tr>
  );
}

function GuaranteeEditRow({ ed: e, g: t }) {
  const s = useLang(),
    o = useT();
  return (
    <tr className={dirtyCls(e, t)}>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'beneficiary'} w={'min-w-[160px]'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <ES
          ed={e}
          r={t}
          f={'dept'}
          w={'min-w-[120px]'}
          options={[[null, deptName('', s)], ...DEPTS.map((k) => [k, deptName(k, s)])]}
        />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'type'} w={'min-w-[90px]'} list={'g-type-list-ie'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'number'} w={'min-w-[120px]'} ltr={!0} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'bank'} w={'min-w-[140px]'} list={'g-bank-list-ie'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'amount'} type={'num'} w={'min-w-[120px]'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <div className={'flex gap-1'}>
          <EI ed={e} r={t} f={'marginAmount'} type={'num'} w={'min-w-[100px]'} />
          <EI ed={e} r={t} f={'marginPct'} type={'num'} w={'w-14'} placeholder={'%'} />
        </div>
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'expiryDate'} type={'date'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <ES
          ed={e}
          r={t}
          f={'manualStatus'}
          w={'min-w-[110px]'}
          options={[
            [null, o('gOptAuto')],
            ['ملغى', STATUS.cancelled[s]],
            ['مُصفّى', STATUS.settled[s]],
          ]}
        />
      </td>
      <td />
    </tr>
  );
}

function InvoiceEditRow({ ed: e, x: t }) {
  const s = useLang();
  return (
    <tr className={dirtyCls(e, t)}>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'project'} w={'min-w-[120px]'} list={'i-proj-list-ie'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <ES
          ed={e}
          r={t}
          f={'entity'}
          w={'min-w-[150px]'}
          options={Object.keys(ENTITY_META).map((o) => [o, entName(o, s)])}
        />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'mostakhlasNo'} w={'w-20'} ltr={!0} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'claimNo'} w={'w-24'} ltr={!0} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'period'} w={'min-w-[110px]'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'amount'} type={'num'} w={'min-w-[120px]'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'status'} w={'min-w-[90px]'} />
      </td>
      <td className={'px-2 py-1.5'}>
        <StageSelect
          className={cellIn + ' min-w-[200px]'}
          value={e.val(t, 'stageNo')}
          ver={e.val(t, 'stageV')}
          stage={e.val(t, 'stage')}
          onChange={(o, r, c) => {
            (e.set(t, 'stageNo', o), e.set(t, 'stage', r), e.set(t, 'stageV', c || null));
          }}
        />
      </td>
      <td className={'px-2 py-1.5'}>
        <EI ed={e} r={t} f={'expectedDate'} type={'date'} />
      </td>
      <td />
    </tr>
  );
}

export {
  AccountEditRow,
  EditHint,
  EditToggle,
  GuaranteeEditRow,
  InvoiceEditRow,
  LiabilityEditRow,
  cellIn,
  useInline,
};
