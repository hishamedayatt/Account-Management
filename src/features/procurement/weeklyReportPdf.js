import { downloadFile } from '@/lib/download';
import { toISODate } from './model';
import { weeklyReportSubject } from './weeklyReport';

const reportWidth = 1100;
const margin = 9;
const footerHeight = 6;

function pageSpans(content, pageHeight) {
  const bounds = content.getBoundingClientRect();
  const height = Math.ceil(bounds.height);
  const boundaries = new Set();
  const addBoundary = (element) => boundaries.add(Math.floor(element.getBoundingClientRect().top - bounds.top));

  for (const section of content.children) {
    // Keep each heading with the first part of the section it introduces.
    if (section.previousElementSibling?.tagName !== 'H3') addBoundary(section);
    if (section.tagName !== 'TABLE') continue;

    const rows = [...section.tBodies].flatMap((body) => [...body.rows]);
    for (let index = 1; index < rows.length; index++) {
      const previous = rows[index - 1];
      if (!previous.querySelector('th[scope="rowgroup"]')) addBoundary(rows[index]);
    }
  }

  const stops = [...boundaries].sort((a, b) => a - b);
  const pages = [];
  for (let start = 0; start < height;) {
    const limit = Math.min(start + pageHeight, height);
    const boundary = stops.findLast((stop) => stop > start && stop <= limit);
    const end = limit === height || boundary === undefined ? limit : boundary;
    pages.push({ start, height: end - start });
    start = end;
  }
  return pages;
}

export async function downloadWeeklyReportPdf(report, source) {
  const content = source.cloneNode(true);
  const viewport = document.createElement('div');
  viewport.className = 'procurement-route';
  viewport.dir = 'ltr';
  viewport.lang = 'en';
  viewport.setAttribute('aria-hidden', 'true');
  Object.assign(viewport.style, {
    position: 'fixed',
    left: '-20000px',
    top: '0',
    width: `${reportWidth}px`,
    overflow: 'hidden',
    pointerEvents: 'none',
    background: '#fff',
  });
  Object.assign(content.style, { width: '100%', maxWidth: 'none', margin: '0' });
  viewport.append(content);
  document.body.append(viewport);

  try {
    const [{ getFontEmbedCSS, toCanvas }, { jsPDF }] = await Promise.all([
      import('html-to-image'),
      import('jspdf'),
    ]);
    await Promise.all([
      document.fonts.ready,
      ...Array.from(content.querySelectorAll('img'), (image) => image.decode()),
    ]);

    const width = Math.max(reportWidth, content.scrollWidth);
    viewport.style.width = `${width}px`;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
    pdf.setProperties({ title: weeklyReportSubject(report), creator: 'Washnah Procurement Tracking Portal' });
    const pageWidth = pdf.internal.pageSize.getWidth() - margin * 2;
    const availableHeight = pdf.internal.pageSize.getHeight() - margin * 2 - footerHeight;
    const scale = pageWidth / width;
    const pages = pageSpans(content, Math.floor(availableHeight / scale));
    const fontEmbedCSS = await getFontEmbedCSS(content, { preferredFontFormat: 'woff2' });

    for (const [index, page] of pages.entries()) {
      viewport.style.height = `${page.height}px`;
      content.style.transform = `translateY(-${page.start}px)`;
      const canvas = await toCanvas(viewport, {
        width,
        height: page.height,
        backgroundColor: '#fff',
        pixelRatio: 2,
        fontEmbedCSS,
        style: { position: 'static', left: '0', top: '0' },
      });
      if (index > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', margin, margin, pageWidth, page.height * scale, undefined, 'FAST');
      canvas.width = 0;
      canvas.height = 0;

      if (pages.length > 1) {
        pdf.setFontSize(9);
        pdf.setTextColor('#57616D');
        pdf.text(`${index + 1} / ${pages.length}`, margin + pageWidth, pdf.internal.pageSize.getHeight() - margin, { align: 'right' });
      }
    }

    const identifier = (report.project.code || report.project.name || 'project').replace(/[^a-z0-9-]+/gi, '_');
    downloadFile(`weekly-report-${identifier}-${toISODate(report.today)}.pdf`, pdf.output('blob'));
  } finally {
    viewport.remove();
  }
}
