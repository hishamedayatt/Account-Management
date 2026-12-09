'use client';

import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';

const tones = {
  error: { Icon: CircleAlert, className: 'border-red-200 bg-red-50 text-red-800' },
  success: { Icon: CircleCheck, className: 'border-emerald-200 bg-emerald-50 text-emerald-900' },
  info: { Icon: Info, className: 'border-sky-200 bg-sky-50 text-sky-950' },
};

export function Notice({ tone = 'info', children, onDismiss, lang = 'en', className = '', id }) {
  const { Icon, className: colors } = tones[tone];
  return (
    <div id={id} role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-start text-sm shadow-sm ${colors} ${className}`}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 break-words">{children}</div>
      {onDismiss && <button type="button" onClick={onDismiss}
        className="inline-grid size-6 shrink-0 place-items-center rounded-md hover:bg-black/5 focus-visible:outline focus-visible:outline-2"
        aria-label={lang === 'ar' ? 'إغلاق التنبيه' : 'Dismiss notification'}>
        <X size={15} aria-hidden="true" />
      </button>}
    </div>
  );
}
