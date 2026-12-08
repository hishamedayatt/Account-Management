'use client';

import { useEffect, useState } from 'react';
import { ReadOnlyModal } from './ReadOnlyModal';

function detectLang() {
  if (typeof document === 'undefined') return 'ar';
  const routeEl = document.querySelector('[lang]');
  const lang = routeEl?.getAttribute('lang') || document.documentElement.getAttribute('lang') || 'ar';
  return lang === 'en' ? 'en' : 'ar';
}

export function GlobalReadOnlyGuard() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState('ar');

  useEffect(() => {
    const showPopup = () => {
      setLang(detectLang());
      setOpen(true);
    };

    const onCustom = () => showPopup();
    window.addEventListener('washnah:readonly', onCustom);

    // 2. Block form submissions across the whole system for viewer role
    const onSubmitCapture = (event) => {
      if (!event.target.closest("[data-readonly='true']")) return;
      if (window.location.pathname === '/login') return;
      event.preventDefault();
      event.stopPropagation();
      showPopup();
    };
    document.addEventListener('submit', onSubmitCapture, true);

    // 3. Intercept fetch write calls returning 403 Read-only across the whole system
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : input?.url || '';
      const method = String(init?.method || (typeof input !== 'string' ? input?.method : 'GET') || 'GET').toUpperCase();
      const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(method);
      const isAuthRoute = url.includes('/api/auth/');

      const response = await originalFetch(input, init);
      if (response.status === 403 && isWrite && !isAuthRoute) {
        showPopup();
      }
      return response;
    };

    return () => {
      window.removeEventListener('washnah:readonly', onCustom);
      document.removeEventListener('submit', onSubmitCapture, true);
      window.fetch = originalFetch;
    };
  }, []);

  return <ReadOnlyModal open={open} onClose={() => setOpen(false)} lang={lang} />;
}
