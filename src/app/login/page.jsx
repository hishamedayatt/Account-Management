'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Globe, Lock, LogIn, User } from 'lucide-react';
import { FieldError, invalidField, useFormValidation } from '@/components/FormErrors';
import { Notice } from '@/components/Notice';
import { loginForm } from '@/lib/formValidation';
import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';

const LOGIN_COPY = {
  ar: {
    badge: 'بوابة وشنه',
    title: 'تسجيل الدخول',
    subtitle: 'سجّل الدخول بحسابك. سيتم توجيهك تلقائياً إلى قسم المشتريات أو المالية.',
    usernameLabel: 'البريد الإلكتروني أو اسم المستخدم',
    passwordLabel: 'كلمة المرور',
    submit: 'دخول',
    submitting: 'جاري التحقق…',
    footer: 'استخدم حساب عملك للانتقال إلى بوابة واشناه.',
    langSwitch: 'EN',
    langLabel: 'Switch to English',
    showPass: 'إظهار كلمة المرور',
    hidePass: 'إخفاء كلمة المرور',
    loginFailed: 'تعذّر تسجيل الدخول. يرجى المحاولة مرة أخرى.',
    networkError: 'خطأ في الشبكة أثناء تسجيل الدخول.',
  },
  en: {
    badge: 'Washnah Portal',
    title: 'Sign In',
    subtitle: 'Sign in with your account. You will be redirected to Procurement or Finance automatically.',
    usernameLabel: 'Email or Username',
    passwordLabel: 'Password',
    submit: 'Sign In',
    submitting: 'Signing in…',
    footer: 'Use your work account to continue to the Washnah Portal.',
    langSwitch: 'عربي',
    langLabel: 'التبديل إلى العربية',
    showPass: 'Show password',
    hidePass: 'Hide password',
    loginFailed: 'Login failed. Please try again.',
    networkError: 'Network error while signing in.',
  },
};

export default function LoginPage() {
  const router = useRouter();
  const { lang, dir, toggleLang } = usePortalLanguage();
  const t = LOGIN_COPY[lang];
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { validate, feedback } = useFormValidation(loginForm, lang);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const values = validate({ username, password });
    if (!values) return;
    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setError(data.error || t.loginFailed);
        return;
      }
      router.replace(data.redirectTo || '/');
      router.refresh();
    } catch (err) {
      setError(err?.message || t.networkError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-dvh flex items-center justify-center p-4"
      style={{ background: '#f3f5fb' }}
      dir={dir}
      lang={lang}
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden min-[2560px]:max-w-[30rem]">
        <div
          className="h-1.5 w-full"
          style={{ background: 'linear-gradient(90deg, #2a337e 0%, #4a56b8 55%, #842d0f 100%)' }}
        />
        <div className="p-6 sm:p-8 min-[2560px]:p-9">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <img src="/brand/washnah.png" alt="وشنه Washnah" className="h-11 w-auto" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLang}
                aria-label={t.langLabel}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Globe className="w-3.5 h-3.5" />
                {t.langSwitch}
              </button>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                {t.badge}
              </span>
            </div>
          </div>

          <h1 className="text-xl font-bold text-slate-900 min-[2560px]:text-2xl">{t.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t.subtitle}
          </p>

          {error && <Notice tone="error" lang={lang} className="mt-4" onDismiss={() => setError('')}>{error}</Notice>}

          <form noValidate onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t.usernameLabel}
              </label>
              <div className="relative" dir="ltr">
                <User className="size-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  required
                  {...invalidField(feedback('username'))}
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="employee@company.com"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 ps-9 pe-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2a337e]/30 focus:border-[#2a337e]"
                />
              </div>
              <FieldError feedback={feedback('username')} />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                {t.passwordLabel}
              </label>
              <div className="relative" dir="ltr">
                <Lock className="size-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  {...invalidField(feedback('password'))}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 ps-9 pe-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2a337e]/30 focus:border-[#2a337e]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t.hidePass : t.showPass}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <FieldError feedback={feedback('password')} />
            </div>

            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="washnah-sign-in relative mt-2 inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
              style={{ background: '#2a337e' }}
            >
              <LogIn className="w-4 h-4" />
              {loading ? t.submitting : t.submit}
            </button>
          </form>
          <span className="sr-only" role="status">{loading ? t.submitting : ''}</span>

          <p className="mt-5 text-xs text-slate-400 text-center">
            {t.footer}
          </p>
        </div>
      </div>
    </div>
  );
}
