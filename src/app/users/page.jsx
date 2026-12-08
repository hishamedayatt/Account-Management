'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, LogOut, Shield, Trash2, UserPlus } from 'lucide-react';
import { roleLabel } from '@/lib/auth/rbac';
import { FinanceImportPanel } from '@/features/accounts/components/FinanceImportPanel';
import { ProcurementImportPanel } from '@/features/procurement/components/ProcurementImportPanel';

const ROLE_OPTIONS = ['superuser', 'procurement', 'finance', 'viewer'].map((value) => ({
  value,
  label: [roleLabel(value, 'en'), roleLabel(value, 'ar')].join(' · '),
}));

export default function UsersAdminPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('');
  const [role, setRole] = useState('procurement');

  async function loadUsers() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/users', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load users');
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function createUser(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, department, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to add user');
      setName('');
      setEmail('');
      setPassword('');
      setDepartment('');
      setRole('procurement');
      setSuccess(`User ${data.user.email} added.`);
      await loadUsers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(user) {
    setError('');
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !user.active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Update failed');
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteUser(user) {
    if (!window.confirm(`Delete ${user.email}?`)) return;
    setError('');
    try {
      const res = await fetch(`/api/users/${user.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      await loadUsers();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 p-4 sm:p-8" dir="rtl" lang="ar">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200 px-5 py-4 shadow-sm">
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6 text-[#2a337e]" />
            <div>
              <h1 className="text-lg font-bold text-slate-900">إدارة المستخدمين والصلاحيات · User Management</h1>
              <p className="text-xs text-slate-500">إضافة الموظفين وتحديد صلاحياتهم (RBAC)</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <ArrowRight className="w-4 h-4" />
              بوابة وشنه
            </Link>
            <button
              type="button"
              onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="w-4 h-4" />
              خروج
            </button>
          </div>
        </header>

        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {success && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</div>}

        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#2a337e]" />
            إضافة مستخدم جديد · Add User
          </h2>
          <form onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input required placeholder="الاسم الكامل · Full Name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="email" dir="ltr" placeholder="email@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required type="password" dir="ltr" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="القسم · Department" value={department} onChange={(e) => setDepartment(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2 lg:col-span-1">
              {ROLE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
            <button type="submit" disabled={saving} className="rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: '#2a337e' }}>
              {saving ? 'جاري الحفظ…' : '+ إضافة المستخدم · Add User'}
            </button>
          </form>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <FinanceImportPanel />
          <ProcurementImportPanel />
        </div>

        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start">الاسم · Name</th>
                  <th className="px-4 py-3 text-start">البريد · Email</th>
                  <th className="px-4 py-3 text-start">القسم · Dept</th>
                  <th className="px-4 py-3 text-start">الصلاحية · Role</th>
                  <th className="px-4 py-3 text-start">الحالة · Status</th>
                  <th className="px-4 py-3 text-end">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">جاري التحميل…</td></tr>
                ) : users.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">لا يوجد مستخدمون مسجلون في قاعدة البيانات بعد.</td></tr>
                ) : users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600" dir="ltr">{u.email}</td>
                    <td className="px-4 py-3 text-slate-600">{u.department}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{roleLabel(u.role, 'ar')}</span></td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => toggleActive(u)} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                        {u.active ? 'نشط · Active' : 'معطّل · Disabled'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-end">
                      <button type="button" onClick={() => deleteUser(u)} className="text-red-600 hover:text-red-800 p-1" title="حذف · Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
