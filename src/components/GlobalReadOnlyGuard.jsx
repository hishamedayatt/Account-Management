'use client';

import { useEffect, useRef } from 'react';
import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';
import { useToast } from './Toast';

export function GlobalReadOnlyGuard() {
  const { lang } = usePortalLanguage();
  const toast = useToast();
  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    const showToast = () => {
      toast.info(
        langRef.current === 'ar'
          ? 'صلاحية عرض فقط — تتيح هذه اللوحة عرض السجلات والتقارير وتصديرها فقط.'
          : 'Read-Only Access — You can view records and export reports. Changes are disabled.',
      );
    };

    const onCustom = () => showToast();
    window.addEventListener('washnah:readonly', onCustom);

    // 2. Block form submissions across the whole system for viewer role
    const onSubmitCapture = (event) => {
      if (!event.target.closest("[data-readonly='true']")) return;
      if (window.location.pathname === '/login') return;
      event.preventDefault();
      event.stopPropagation();
      showToast();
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
        showToast();
      }
      return response;
    };

    return () => {
      window.removeEventListener('washnah:readonly', onCustom);
      document.removeEventListener('submit', onSubmitCapture, true);
      window.fetch = originalFetch;
    };
  }, [toast]);

  return null;
}
