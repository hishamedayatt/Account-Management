import { useEffect, useRef, useState } from 'react';
import { fmtDate, parseDateInput } from '../model';
import { useProcT } from '../i18n';
import { mailto, validRecipients } from '../recipientEmail';
import { buildWeeklyEmail, buildWeeklyReport, daysSinceReport } from '../weeklyReport';
import { downloadWeeklyReportPdf } from '../weeklyReportPdf';
import { Dialog } from './Controls';
import { WeeklyReportDocument } from './WeeklyReportDocument';

const muted = { color: 'var(--ink-3)' };
const border = { borderColor: 'var(--line)' };
const isDue = (days) => days === null || days >= 7;

function ProjectReportCard({ project, selected, checked, choose, check, saveEmail }) {
  const { p } = useProcT();
  const [email, setEmail] = useState(project.pmEmail || '');
  useEffect(() => { setEmail(project.pmEmail || ''); }, [project.pmEmail]);
  const days = daysSinceReport(project.lastReportSent);
  return <div className={`rp-proj${selected ? ' sel' : ''}`} onClick={(event) => {
    if (!event.target.closest('input, button')) choose();
  }}>
    <div className="rp-project-title">
      <input type="checkbox" aria-label={`Select report for ${project.name}`} checked={checked} disabled={!validRecipients(project.pmEmail)} onChange={(event) => check(event.target.checked)} />
      <button type="button" className="rp-name" aria-pressed={selected} onClick={choose}><bdi>{project.name}</bdi></button>
      <span className={`pill ${isDue(days) ? 'amber' : 'good'}`}>{isDue(days) ? p('Due', 'مستحق') : p('Sent', 'تم الإرسال')}</span>
    </div>
    <div className="mt-1 text-[11.5px]" style={muted}>
      {project.code && <><bdi>{project.code}</bdi> · </>}
      {project.lastReportSent ? <>{p('Last sent', 'آخر إرسال')} <bdi>{fmtDate(parseDateInput(project.lastReportSent))}</bdi></> : p('Never sent', 'لم يُرسل بعد')}
    </div>
    <input type="text" className="rp-pm" dir="auto" aria-label={`Project manager email for ${project.name}`} placeholder="Project manager email · بريد مدير المشروع" value={email} onChange={(event) => setEmail(event.target.value)} onBlur={async () => {
      if (!await saveEmail(email.trim())) setEmail(project.pmEmail || '');
    }} />
  </div>;
}

export function WeeklyReport({ projects, orders, rates, projectId, chooseProject, close, recordReport, saveProjectDetails }) {
  const { p } = useProcT();
  const [checked, setChecked] = useState({});
  const [status, setStatus] = useState('');
  const [showDrafts, setShowDrafts] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const documentRef = useRef(null);
  const project = projects.find(({ id }) => id === projectId) || projects[0];
  const willEmail = (item) => validRecipients(item.pmEmail) && (checked[item.id] ?? isDue(daysSinceReport(item.lastReportSent)));
  const selected = projects.filter(willEmail);
  const report = project && buildWeeklyReport(project, orders, rates);
  const portalUrl = new URL('/procurement', window.location.origin).href;

  function draftFor(item) {
    const itemReport = item.id === project?.id ? report : buildWeeklyReport(item, orders, rates);
    const { subject, body } = buildWeeklyEmail(itemReport, rates, portalUrl);
    return mailto(item.pmEmail, subject, body);
  }

  async function saveDownload() {
    if (!report || !documentRef.current) return;
    setDownloading(true);
    setStatus('Preparing PDF… · جارٍ تجهيز ملف PDF');
    try {
      await downloadWeeklyReportPdf(report, documentRef.current);
      setStatus('PDF downloaded · تم تحميل التقرير');
    } catch {
      setStatus('Could not download the PDF. Try again.');
    } finally {
      setDownloading(false);
    }
  }

  async function saveEmail(item, email) {
    if (email === (item.pmEmail || '')) return true;
    if (email && !validRecipients(email)) {
      setStatus('Invalid project manager email.');
      return false;
    }
    if (!await saveProjectDetails(item.id, { pmEmail: email })) {
      setStatus('Could not save the project manager email.');
      return false;
    }
    setStatus('PM email saved · تم الحفظ');
    setChecked((current) => ({ ...current, [item.id]: Boolean(email) }));
    return true;
  }

  async function markSent(item) {
    if (await recordReport(item.id)) {
      setStatus('Report date recorded · تم تسجيل تاريخ التقرير');
      setChecked((current) => ({ ...current, [item.id]: false }));
    } else setStatus('Could not save the report date.');
  }

  return <Dialog
    title={p('Weekly Project Report', 'التقرير الأسبوعي لمدير المشروع')}
    close={close} closeLabel={p('Close', 'إغلاق')} maxWidth={1440} bare
  >
    <p className="rp-help text-[12.5px]" style={muted}>
      {p('Choose a project to preview its report. Check projects to draft email summaries, or download the full report as a PDF.',
        'اختر مشروعًا لمعاينة تقريره. حدّد المشاريع لإعداد ملخصات بالبريد الإلكتروني، أو حمّل التقرير الكامل بصيغة PDF.')}
    </p>
    <div className="rp-grid p-5">
      <section className="rp-panel">
        <div className="rp-toolbar">
          <h3>{p('Projects', 'المشاريع')} ({projects.length})</h3>
          <span>{p(`${selected.length} selected`, `المحدد ${selected.length}`)}</span>
        </div>
        <div className="flex flex-col gap-2" id="rpProjects">{projects.map((item) => (
          <ProjectReportCard key={item.id} project={item} selected={item.id === project?.id} checked={willEmail(item)}
            check={(value) => setChecked((current) => ({ ...current, [item.id]: value }))}
            choose={() => chooseProject(item.id)} saveEmail={(email) => saveEmail(item, email)} />
        ))}</div>
      </section>
      <section className="rp-panel">
        <div className="rp-toolbar">
          <h3>{p('Preview', 'معاينة')}</h3>
          <button className="btn btn-sm" type="button" disabled={!report || downloading} onClick={saveDownload}>{downloading ? p('Preparing PDF…', 'جارٍ التجهيز…') : p('Download PDF', 'تحميل PDF')}</button>
        </div>
        <div id="rpPreview" className="rp-preview" dir="ltr" key={project?.id}>
          {report ? <WeeklyReportDocument report={report} documentRef={documentRef} /> : <p className="p-5" style={muted}>Add a project to prepare its weekly report.</p>}
        </div>
      </section>
    </div>
    {showDrafts && selected.length > 1 && <div className="rp-drafts flex flex-col gap-2 px-5 pb-4">
      {selected.map((item) => <div className="flex flex-wrap items-center justify-between gap-2" key={item.id}>
        <bdi>{item.name}</bdi>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-sm btn-accent" href={draftFor(item)} aria-label={p(`Open draft for ${item.name}`, `فتح مسودة ${item.name}`)}>{p('Open draft', 'فتح المسودة')}</a>
          <button className="btn btn-sm" type="button" onClick={() => markSent(item)} aria-label={p(`Mark ${item.name} as sent`, `تسجيل إرسال تقرير ${item.name}`)}>{p('Mark as Sent', 'تسجيل الإرسال')}</button>
        </div>
      </div>)}
    </div>}
    <div className="rp-actions flex flex-wrap items-center justify-between gap-2 border-t p-5" style={border}>
      <span className="text-[12.5px]" role="status" style={{ color: 'var(--ink-2)' }}>{status}</span>
      <div className="flex flex-wrap gap-2">
        {selected.length === 1 ? <>
          <button className="btn" type="button" onClick={() => markSent(selected[0])}>{p('Mark as Sent', 'تسجيل الإرسال')}</button>
          <a className="btn btn-accent" href={draftFor(selected[0])} aria-label={`Draft · ${selected[0].name}`}>{p('Open 1 report draft', 'فتح المسودة')}</a>
        </> : <button className="btn btn-accent" type="button" disabled={!selected.length} aria-expanded={showDrafts} onClick={() => setShowDrafts(!showDrafts)}>
          {p(`Open ${selected.length} report drafts`, `فتح المسودات (${selected.length})`)}
        </button>}
      </div>
    </div>
  </Dialog>;
}
