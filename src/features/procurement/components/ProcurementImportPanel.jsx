'use client';

import { useId, useState } from 'react';
import { Notice } from '@/components/Notice';
import { jsonImportFile } from '@/lib/formValidation';
import { MAX_PROCUREMENT_IMPORT_BYTES, parseProcurementImport } from '../procurementImport';

const procurementBackup = jsonImportFile(MAX_PROCUREMENT_IMPORT_BYTES);

export function ProcurementImportPanel({ onImported }) {
  const errorId = useId();
  const [backup, setBackup] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function previewFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    setBackup(null);
    setError('');
    setResult(null);
    if (!file) return;
    setBusy(true);
    try {
      const checked = procurementBackup.safeParse(file);
      if (!checked.success) throw new Error(checked.error.issues[0].message);
      const { counts, total, warnings } = parseProcurementImport(await file.text());
      setBackup({ file, counts, total, warnings });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function importFile() {
    if (!backup || busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/admin/procurement-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: backup.file,
      });
      const message = await response.json();
      if (!response.ok) throw new Error(message.error || 'Procurement import failed.');
      setResult(message);
      setBackup(null);
      if (onImported) onImported(message);
    } catch (err) {
      setError(err.message || 'Could not confirm the import. You can safely retry this file.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="procurement-import-title" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="procurement-import-title" className="text-sm font-bold text-slate-900">
          استيراد بيانات المشتريات · Import Procurement JSON
        </h2>
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
          رفع مؤقت لقاعدة البيانات · Temporary DB Upload
        </span>
      </div>
      <p className="text-sm text-slate-600">
        اختر نسخة المشتريات المصدّرة لمعاينتها. تُضاف السجلات الجديدة فقط.
        <span className="block" lang="en" dir="ltr">Choose the exported Procurement JSON (up to 10 MiB). Existing IDs are skipped.</span>
      </p>
      <label className="block text-sm font-medium">
        ملف المشتريات · Procurement file
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={previewFile}
          className="mt-1 block max-w-full rounded-lg border border-slate-300 p-2 text-sm"
        />
      </label>
      {error && <Notice id={errorId} tone="error" lang="ar" onDismiss={() => setError('')}>{error}</Notice>}
      {backup && (
        <div dir="ltr" className="space-y-3 text-sm text-start">
          <p><strong>{backup.total}</strong> records in <bdi>{backup.file.name}</bdi></p>
          <dl className="flex flex-wrap gap-x-5 gap-y-1">
            {backup.counts.map(({ collection, count }) => (
              <div key={collection} className="flex gap-1"><dt>{collection}</dt><dd>{count}</dd></div>
            ))}
          </dl>
          {backup.warnings.length > 0 && (
            <details className="rounded-lg bg-amber-50 p-2">
              <summary>ملاحظات التصدير · Export warnings ({backup.warnings.length})</summary>
              <ul className="list-disc space-y-1 ps-5">
                {backup.warnings.map((warning, index) => <li key={index}>{warning}</li>)}
              </ul>
            </details>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={importFile}
            className="rounded-xl bg-[#2a337e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'جارٍ الاستيراد · Importing…' : 'تأكيد الاستيراد · Confirm import'}
          </button>
        </div>
      )}
      {result && (
        <Notice tone="success" lang="ar" onDismiss={() => setResult(null)}>
          تمت إضافة {result.added} وتجاوز {result.skipped} · Added {result.added}, skipped {result.skipped} existing.
          {' '}<a href="/procurement" className="underline">فتح المشتريات · Open Procurement</a>
        </Notice>
      )}
    </section>
  );
}
