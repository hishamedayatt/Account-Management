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
  const continuationHeaders = new Map();
  const top = (element) => Math.floor(element.getBoundingClientRect().top - bounds.top);

  for (const section of content.children) {
    // Keep each heading with the first part of the section it introduces.
    if (section.previousElementSibling?.tagName !== 'H3') boundaries.add(top(section));
    const table = section.tagName === 'TABLE' ? section : section.querySelector(':scope > table');
    if (!table?.tHead) continue;

    const rows = [...table.tBodies].flatMap((body) => [...body.rows]);
    if (rows.length < 2) continue;
    const header = { start: top(table.tHead), height: top(rows[0]) - top(table.tHead) };
    for (let index = 1; index < rows.length; index++) {
      const previous = rows[index - 1];
      if (previous.querySelector('th[scope="rowgroup"]')) continue;
      const boundary = top(rows[index]);
      boundaries.add(boundary);
      continuationHeaders.set(boundary, header);
    }
  }

  const stops = [...boundaries].sort((a, b) => a - b);
  const pages = [];
  for (let start = 0; start < height;) {
    const header = continuationHeaders.get(start);
    const limit = Math.min(start + pageHeight - (header?.height || 0), height);
    const boundary = stops.findLast((stop) => stop > start && stop <= limit);
    const end = limit === height || boundary === undefined ? limit : boundary;
    pages.push({ start, height: end - start, header });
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

    async function drawRows({ start, height }, y) {
      viewport.style.height = `${height}px`;
      content.style.transform = `translateY(-${start}px)`;
      const canvas = await toCanvas(viewport, {
        width,
        height,
        backgroundColor: '#fff',
        pixelRatio: 2,
        fontEmbedCSS,
        style: { position: 'static', left: '0', top: '0' },
      });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', margin, y, pageWidth, height * scale, undefined, 'FAST');
      canvas.width = 0;
      canvas.height = 0;
    }

    for (const [index, page] of pages.entries()) {
      if (index > 0) pdf.addPage();
      if (page.header) await drawRows(page.header, margin);
      await drawRows(page, margin + (page.header?.height || 0) * scale);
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
