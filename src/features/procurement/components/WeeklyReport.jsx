import { useEffect, useRef, useState } from 'react';
import { fmtDate, parseDateInput } from '../model';
import { mailto, validRecipients } from '../recipientEmail';
import { buildWeeklyEmail, buildWeeklyReport, daysSinceReport } from '../weeklyReport';
import { downloadWeeklyReportPdf } from '../weeklyReportPdf';
import { Dialog } from './Controls';
import { WeeklyReportDocument } from './WeeklyReportDocument';

const muted = { color: 'var(--ink-3)' };
const border = { borderColor: 'var(--line)' };
const isDue = (days) => days === null || days >= 7;

function ProjectReportCard({ project, selected, checked, choose, check, saveEmail }) {
  const [email, setEmail] = useState(project.pmEmail || '');
  useEffect(() => { setEmail(project.pmEmail || ''); }, [project.pmEmail]);
  const days = daysSinceReport(project.lastReportSent);
  return <div className={`rp-proj${selected ? ' sel' : ''}`} onClick={(event) => {
    if (!event.target.closest('input, button')) choose();
  }}>
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-semibold">
        <input type="checkbox" aria-label={`Select report for ${project.name}`} checked={checked} disabled={!validRecipients(project.pmEmail)} onChange={(event) => check(event.target.checked)} />
        <button type="button" className="rp-name text-left" aria-pressed={selected} onClick={choose}>{project.name}</button>
      </div>
      <span className={`pill ${isDue(days) ? 'amber' : 'good'}`} style={{ fontSize: 11 }}>{isDue(days) ? 'due · مستحق' : `sent ${days}d ago`}</span>
    </div>
    <div className="mt-1 text-[11.5px]" style={muted}>{project.code} · last sent: {fmtDate(parseDateInput(project.lastReportSent)) || 'never'}</div>
    <input type="text" className="rp-pm" dir="auto" aria-label={`Project manager email for ${project.name}`} placeholder="Project manager email · بريد مدير المشروع" value={email} onChange={(event) => setEmail(event.target.value)} onBlur={async () => {
      if (!await saveEmail(email.trim())) setEmail(project.pmEmail || '');
    }} />
  </div>;
}

export function WeeklyReport({ projects, orders, rates, projectId, chooseProject, close, recordReport, saveProjectDetails }) {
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
    title="Weekly Project Report · التقرير الأسبوعي لمدير المشروع"
    description="Set each project manager’s email once. A report is due every 7 days. The portal reminds you at the top of the page, and you can open the report email in your mail app."
    close={close} maxWidth={1100} bare
  >
    <div className="rp-grid p-5">
      <div className="flex flex-col gap-2" id="rpProjects">{projects.map((item) => (
        <ProjectReportCard key={item.id} project={item} selected={item.id === project?.id} checked={willEmail(item)}
          check={(value) => setChecked((current) => ({ ...current, [item.id]: value }))}
          choose={() => chooseProject(item.id)} saveEmail={(email) => saveEmail(item, email)} />
      ))}</div>
      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold uppercase" style={{ ...muted, letterSpacing: '.05em' }}>Preview · معاينة</span>
          <button className="btn btn-sm" type="button" disabled={!report || downloading} onClick={saveDownload}>{downloading ? 'Preparing PDF…' : 'Download PDF'}</button>
        </div>
        <div className="mb-2 text-[11.5px]" style={muted}>The email is a short summary: delivered POs (count &amp; value) and a table of POs under execution with their outstanding amounts, plus a link to the portal. Use <b>Download PDF</b> to save the full report. · الإيميل ملخص: أوامر الشراء الموردة (العدد والقيمة) وجدول أوامر الشراء تحت التنفيذ ومستحقاتها، مع رابط البوابة. استخدم زر تحميل PDF لحفظ التقرير الكامل.</div>
        <div id="rpPreview" className="rp-preview">
          {report ? <WeeklyReportDocument report={report} documentRef={documentRef} /> : <p className="p-5" style={muted}>Add a project to prepare its weekly report.</p>}
        </div>
      </div>
    </div>
    {showDrafts && selected.length > 1 && <div className="flex flex-col gap-2 px-5 pb-4">
      {selected.map((item) => <div className="flex flex-wrap items-center justify-between gap-2" key={item.id}>
        <span>{item.name}</span><div className="flex flex-wrap gap-2">
          <a className="btn btn-sm btn-accent" href={draftFor(item)}>Draft · {item.name}</a>
          <button className="btn btn-sm" type="button" onClick={() => markSent(item)}>Mark as Sent · تسجيل الإرسال</button>
        </div>
      </div>)}
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-2 border-t p-5" style={border}>
      <span className="text-[12.5px]" role="status" style={{ color: 'var(--ink-2)' }}>{status}</span>
      <div className="flex flex-wrap gap-2">
        <button className="btn" type="button" onClick={close}>Close</button>
        {selected.length === 1 ? <>
          <button className="btn" type="button" onClick={() => markSent(selected[0])}>Mark as Sent · تسجيل الإرسال</button>
          <a className="btn btn-accent" href={draftFor(selected[0])} aria-label={`Draft · ${selected[0].name}`}>📊 Open 1 report draft · فتح المسودة</a>
        </> : <button className="btn btn-accent" type="button" disabled={!selected.length} aria-expanded={showDrafts} onClick={() => setShowDrafts(!showDrafts)}>
          📊 Open {selected.length} report drafts · فتح المسودات
        </button>}
      </div>
    </div>
  </Dialog>;
}
