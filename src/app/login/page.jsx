'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Eye, EyeOff, Lock, LogIn, User } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setError(data.error || 'Login failed. Please try again.');
        return;
      }
      router.replace(data.redirectTo || '/');
      router.refresh();
    } catch (err) {
      setError(err?.message || 'Network error while signing in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-dvh flex items-center justify-center p-4"
      style={{ background: '#f3f5fb' }}
      dir="rtl"
      lang="ar"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
        <div
          className="h-1.5 w-full"
          style={{ background: 'linear-gradient(90deg, #2a337e 0%, #4a56b8 55%, #842d0f 100%)' }}
        />
        <div className="p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3 mb-6">
            <img src="/brand/washnah.png" alt="وشنه Washnah" className="h-11 w-auto" />
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
              Odoo ERP SSO
            </span>
          </div>

          <h1 className="text-xl font-bold text-slate-900">تسجيل الدخول · Sign In</h1>
          <p className="text-sm text-slate-500 mt-1">
            استخدم حساب Odoo الخاص بك. سيتم توجيهك تلقائياً إلى قسم المشتريات أو المالية.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-slate-700 mb-1.5">
                البريد الإلكتروني أو اسم المستخدم · Odoo Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  required
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="employee@company.com"
                  className="w-full rounded-xl border border-slate-300 bg-white ps-9 pe-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2a337e]/30 focus:border-[#2a337e]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                كلمة المرور أو مفتاح API · Password / API Key
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 bg-white ps-9 pe-10 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2a337e]/30 focus:border-[#2a337e]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
              style={{ background: '#2a337e' }}
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'جاري التحقق… Signing in…' : 'دخول · Sign In'}
            </button>
          </form>

          <p className="mt-5 text-xs text-slate-400 text-center">
            مخصص فقط لموظفي قسم المشتريات (Procurement) والمالية (Finance)
          </p>

          <div className="mt-5 pt-4 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 mb-2 text-center">
              حسابات تجريبية للاختبار · Test Accounts (Password: <code dir="ltr">test1234</code>)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => { setUsername('procurement@washnah.test'); setPassword('test1234'); setError(''); }}
                className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2 py-1.5 text-xs font-medium text-slate-700"
              >
                📦 المشتريات
              </button>
              <button
                type="button"
                onClick={() => { setUsername('finance@washnah.test'); setPassword('test1234'); setError(''); }}
                className="rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2 py-1.5 text-xs font-medium text-slate-700"
              >
                💰 المالية
              </button>
              <button
                type="button"
                onClick={() => { setUsername('sales@washnah.test'); setPassword('test1234'); setError(''); }}
                className="rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-2 py-1.5 text-xs font-medium text-red-700"
              >
                🚫 قسم آخر
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
