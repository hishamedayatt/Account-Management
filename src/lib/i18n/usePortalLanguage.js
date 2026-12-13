'use client';

import { createContext, createElement, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'wsh_portal_lang';
const PortalLanguage = createContext(null);
const direction = (lang) => lang === 'ar' ? 'rtl' : 'ltr';

export function PortalLanguageProvider({ children }) {
  const [lang, setLang] = useState('ar');

  useEffect(() => {
    function syncLanguage() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        setLang(saved === 'en' ? 'en' : 'ar');
      } catch {}
    }

    syncLanguage();
    function onStorage(event) {
      if (event.key === STORAGE_KEY || event.key === null) syncLanguage();
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const dir = direction(lang);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  function toggleLang() {
    const next = lang === 'ar' ? 'en' : 'ar';
    setLang(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
  }

  return createElement(PortalLanguage.Provider, { value: { lang, dir, toggleLang } }, children);
}

export function usePortalLanguage() {
  return useContext(PortalLanguage);
}
