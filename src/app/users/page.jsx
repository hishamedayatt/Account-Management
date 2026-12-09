'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, LogOut, Shield, Trash2, UserPlus } from 'lucide-react';
import { roleLabel } from '@/lib/auth/rbac';
import { FinanceImportPanel } from '@/features/accounts/components/FinanceImportPanel';
import { ProcurementImportPanel } from '@/features/procurement/components/ProcurementImportPanel';
import { FieldError, invalidField, useFormValidation } from '@/components/FormErrors';
import { Notice } from '@/components/Notice';
import { addUserForm } from '@/lib/formValidation';

const fieldLabels = {
  name: 'الاسم الكامل · Full Name', email: 'البريد الإلكتروني · Email', password: 'كلمة المرور · Password',
  department: 'القسم · Department', role: 'الصلاحية · Role',
};

const ROLE_OPTIONS = ['superuser', 'procurement', 'finance', 'viewer'].map((value) => ({
  value,
  label: [roleLabel(value, 'en'), roleLabel(value, 'ar')].join(' · '),
}));

function DeleteUserDialog({ user, onCancel, onDelete }) {
  const dialog = useRef(null);
  const titleId = useId();
  const bodyId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  async function confirmDelete() {
    setBusy(true);
    setError('');
    try {
      await onDelete(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={bodyId}
      onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}
      className="portal-confirm-dialog fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-100 text-red-700">
          <Trash2 size={18} aria-hidden="true" />
        </span>
        <h2 id={titleId} className="font-bold">حذف المستخدم · Delete user</h2>
      </div>
      <p id={bodyId} className="mt-3 break-words text-sm text-slate-600">
        سيتم حذف حساب <bdi className="font-semibold">{user.email}</bdi>. This account will be deleted.
      </p>
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50">
          إلغاء · Cancel
        </button>
        <button type="button" onClick={confirmDelete} disabled={busy} className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">
          {busy ? 'جارٍ الحذف · Deleting…' : 'حذف المستخدم · Delete user'}
        </button>
      </div>
    </dialog>
  );
}

export default function UsersAdminPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingUser, setDeletingUser] = useState(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('');
  const [role, setRole] = useState('procurement');
  const { validate, feedback } = useFormValidation(addUserForm, 'both');
  const inputClass = 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm';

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
    const values = validate({ name, email, password, department, role });
    if (!values) return;
    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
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
    setError('');
    setSuccess('');
    const res = await fetch(`/api/users/${user.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Delete failed');
    setDeletingUser(null);
    setSuccess(`User ${user.email} deleted.`);
    await loadUsers();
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

        {error && <Notice tone="error" lang="ar" onDismiss={() => setError('')}>{error}</Notice>}
        {success && <Notice tone="success" lang="ar" onDismiss={() => setSuccess('')}>{success}</Notice>}

        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#2a337e]" />
            إضافة مستخدم جديد · Add User
          </h2>
          <form noValidate onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              { key: 'name', value: name, setValue: setName, autoComplete: 'off' },
              { key: 'email', value: email, setValue: setEmail, type: 'email', dir: 'ltr', placeholder: 'email@company.com', autoComplete: 'off' },
              { key: 'password', value: password, setValue: setPassword, type: 'password', dir: 'ltr', autoComplete: 'new-password' },
              { key: 'department', value: department, setValue: setDepartment, autoComplete: 'off' },
            ].map(({ key, value, setValue, ...props }) => <div key={key} className="text-xs font-medium text-slate-700">
              <label htmlFor={`add-user-${key}`} className="mb-1.5 block">{fieldLabels[key]}</label>
              <input id={`add-user-${key}`} {...props} required value={value} onChange={event => setValue(event.target.value)} className={inputClass}
                {...invalidField(feedback(key))} />
              <FieldError feedback={feedback(key)} />
            </div>)}
            <div className="text-xs font-medium text-slate-700">
              <label htmlFor="add-user-role" className="mb-1.5 block">{fieldLabels.role}</label>
              <select id="add-user-role" value={role} onChange={(e) => setRole(e.target.value)} className={inputClass} {...invalidField(feedback('role'))}>
                {ROLE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
              <FieldError feedback={feedback('role')} />
            </div>
            <button type="submit" disabled={saving} className="mt-5 self-start rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" style={{ background: '#2a337e' }}>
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
                      <button type="button" onClick={() => setDeletingUser(u)} className="text-red-600 hover:text-red-800 p-1" title="حذف · Delete">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        {deletingUser && <DeleteUserDialog user={deletingUser} onCancel={() => setDeletingUser(null)} onDelete={deleteUser} />}
      </div>
    </div>
  );
}
