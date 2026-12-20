'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Notice } from './Notice';
import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';

const ToastContext = createContext(null);
const MAX_TOASTS = 4;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const { lang, dir } = usePortalLanguage();

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(({ message, tone = 'info', action = null, duration } = {}) => {
    if (!message) return null;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const ms = duration ?? (action ? 8000 : tone === 'error' ? 5500 : 4200);
    setToasts((current) => [...current.slice(-(MAX_TOASTS - 1)), { id, message, tone, action }]);
    if (ms > 0) {
      const timer = setTimeout(() => dismiss(id), ms);
      timers.current.set(id, timer);
    }
    return id;
  }, [dismiss]);

  useEffect(() => () => {
    for (const timer of timers.current.values()) clearTimeout(timer);
    timers.current.clear();
  }, []);

  const api = useMemo(() => ({
    show,
    dismiss,
    success: (message, opts = {}) => show({ ...opts, message, tone: 'success' }),
    error: (message, opts = {}) => show({ ...opts, message, tone: 'error' }),
    info: (message, opts = {}) => show({ ...opts, message, tone: 'info' }),
  }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toasts.length > 0 && (
        <div
          dir={dir}
          aria-live="polite"
          className="pointer-events-none fixed top-5 right-4 z-[300] flex w-[calc(100%-2rem)] max-w-md flex-col gap-2"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          {toasts.map((item) => (
            <div key={item.id} className="pointer-events-auto washnah-toast">
              <Notice tone={item.tone} lang={lang} className="shadow-lg" onDismiss={() => dismiss(item.id)}>
                <div className="flex flex-wrap items-center gap-2">
                  <span>{item.message}</span>
                  {item.action && (
                    <button
                      type="button"
                      className="rounded-md border border-current px-2 py-1 text-xs font-semibold hover:bg-black/5"
                      onClick={() => {
                        dismiss(item.id);
                        item.action.onClick?.();
                      }}
                    >
                      {item.action.label}
                    </button>
                  )}
                </div>
              </Notice>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
