'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

function AccountsLoading() {
  const [language, setLanguage] = useState('ar');
  useEffect(() => {
    try {
      setLanguage(localStorage.getItem('wsh_cash_lang') === 'en' ? 'en' : 'ar');
    } catch {
      // Keep the default language when browser storage is unavailable.
    }
  }, []);
  return (
    <p className="accounts-route p-8 text-center" role="status" lang={language}>
      {language === 'ar' ? 'جارٍ تحميل لوحة النقد والالتزامات…' : 'Loading the Cash & Obligations dashboard…'}
    </p>
  );
}

const AccountsDashboard = dynamic(() => import('./AccountsDashboard'), {
  ssr: false,
  loading: AccountsLoading,
});

export default function AccountsScreen() {
  return <AccountsDashboard />;
}
