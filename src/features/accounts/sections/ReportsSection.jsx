import { useDashboardWriteAccess } from '@/lib/auth/DashboardAccess';
import { useEffect, useLang, useRef } from '../translations';
import { reports as accountsReports } from '../reports/reports';
import {
  bankKey,
  bankLabel,
  bucketOf,
  daysUntil,
  entName,
  gStatus,
  isFinancing,
  num,
  stageInfo,
  statusOf,
} from '../model';

function ReportsSection(p) {
  const language = useLang();
  const canWrite = useDashboardWriteAccess();
  const ref = useRef(null),
    st = p.store;
  useEffect(() => {
    const W = accountsReports;
    if (!ref.current || !W) return;
    W.mount(ref.current, language, canWrite);
    return () => W.unmount();
  }, [language, canWrite]);
  useEffect(() => {
    const W = accountsReports;
    W &&
      W.update({
        guarantees: p.guarantees || [],
        liabilities: p.liabilities || [],
        accounts: p.accounts || [],
        invoices: p.invoices || [],
        meta: p.meta || null,
        mode: st.mode,
        saveGuarantee: st.saveGuarantee,
        saveCaps: st.saveCaps,
        reviewLimits: st.duplicateLimits.length > 0,
        fn: {
          gStatus,
          isFinancing,
          bankKey,
          bankLabel,
          statusOf,
          num,
          daysUntil,
          stageInfo,
          bucketOf,
          entName,
        },
      });
  }, [language, canWrite, p.guarantees, p.liabilities, p.accounts, p.invoices, p.meta, st.mode]);
  return (
    <section id={'reports'} className={'min-w-0'}>
      <div ref={ref} />
    </section>
  );
}

export { ReportsSection };
