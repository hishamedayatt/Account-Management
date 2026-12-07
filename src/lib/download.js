export function downloadFile(filename, data, mimeType = 'text/plain;charset=utf-8') {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(filename, csv) {
  downloadFile(filename, '\uFEFF' + csv, 'text/csv;charset=utf-8');
}

export function makeCsv(rows) {
  return rows.map((row) => row.map((value) => {
    const text = String(value ?? '');
    return `"${text.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
}
