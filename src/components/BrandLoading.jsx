'use client';

import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';

const labels = {
  portal: { ar: 'جارٍ تحميل بوابة وشنه…', en: 'Loading the Washnah Portal…' },
  finance: { ar: 'جارٍ تحميل لوحة النقد والالتزامات…', en: 'Loading the Cash & Obligations dashboard…' },
  procurement: { ar: 'جارٍ تحميل المشتريات…', en: 'Loading Procurement…' },
  users: { ar: 'جارٍ تحميل المستخدمين…', en: 'Loading users…' },
};

export function BrandLoading({ screen = 'portal', compact = false }) {
  const { lang, dir } = usePortalLanguage();

  return (
    <div className={`washnah-loading${compact ? ' washnah-loading--compact' : ''}`} role="status" lang={lang} dir={dir}>
      <div className="washnah-loading-card">
        <div className="washnah-loading-logo">
          <img src="/brand/accounts-watermark.png" width="671" height="686" alt="" />
        </div>
        <p>{labels[screen][lang]}</p>
        <span className="washnah-loading-track" aria-hidden="true" />
      </div>
    </div>
  );
}
