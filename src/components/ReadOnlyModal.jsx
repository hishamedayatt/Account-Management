'use client';

import { LockKeyhole, X } from 'lucide-react';

export function ReadOnlyModal({ open, onClose, lang = 'en' }) {
  if (!open) return null;
  const isAr = lang === 'ar';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="readonly-modal-title"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <LockKeyhole className="h-5 w-5" />
            </span>
            <div>
              <h2 id="readonly-modal-title" className="text-base font-bold text-slate-900">
                {isAr ? 'صلاحية عرض فقط' : 'Read-Only Access'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          {isAr
            ? 'تتيح هذه اللوحة عرض السجلات والتقارير وتصديرها فقط.'
            : 'You can view records and export reports. Changes to dashboard records are disabled.'}
        </p>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
            style={{ background: '#2a337e' }}
          >
            {isAr ? 'حسناً' : 'OK'}
          </button>
        </div>
      </div>
    </div>
  );
}
