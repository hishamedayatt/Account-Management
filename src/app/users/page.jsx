'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Globe, LogOut, Shield, Trash2, UserPlus } from 'lucide-react';
import { roleLabel } from '@/lib/auth/rbac';
import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';
import { FinanceImportPanel } from '@/features/accounts/components/FinanceImportPanel';
import { ProcurementImportPanel } from '@/features/procurement/components/ProcurementImportPanel';
import { FieldError, invalidField, useFormValidation } from '@/components/FormErrors';
import { Notice } from '@/components/Notice';
import { BrandLoading } from '@/components/BrandLoading';
import { addUserForm } from '@/lib/formValidation';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@/features/hub/hub.css';
import './users.css';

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
      className="portal-confirm-dialog user-delete-dialog">
      <div className="flex items-center gap-3">
        <span className="user-delete-icon grid size-10 shrink-0 place-items-center rounded-xl">
          <Trash2 size={18} aria-hidden="true" />
        </span>
        <h2 id={titleId} className="font-bold">حذف المستخدم · Delete user</h2>
      </div>
      <p id={bodyId} className="user-muted mt-3 break-words text-sm">
        سيتم حذف حساب <bdi className="font-semibold">{user.email}</bdi>. This account will be deleted.
      </p>
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="portal-action">
          إلغاء · Cancel
        </button>
        <button type="button" onClick={confirmDelete} disabled={busy} className="portal-action user-delete-confirm">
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
  const { lang, dir, toggleLang } = usePortalLanguage();
  const { validate, feedback } = useFormValidation(addUserForm, lang);
  const inputClass = 'user-input';
  const labels = lang === 'ar'
    ? {
        title: 'إدارة المستخدمين والصلاحيات',
        subtitle: 'إضافة الموظفين وتحديد صلاحياتهم (RBAC)',
        portal: 'بوابة وشنه',
        signOut: 'خروج',
        langSwitch: 'EN',
        langLabel: 'Switch to English',
        addUserTitle: 'إضافة مستخدم جديد',
        saving: 'جاري الحفظ…',
        addUserBtn: '+ إضافة المستخدم',
        colName: 'الاسم',
        colEmail: 'البريد الإلكتروني',
        colDept: 'القسم',
        colRole: 'الصلاحية',
        colStatus: 'الحالة',
        colActions: 'إجراءات',
        directory: 'المستخدمون المسجلون',
        empty: 'لا يوجد مستخدمون مسجلون في قاعدة البيانات بعد.',
        active: 'نشط',
        disabled: 'معطّل',
        delTitle: 'حذف',
      }
    : {
        title: 'User Management & Permissions',
        subtitle: 'Add employees and manage RBAC permissions',
        portal: 'Washnah Portal',
        signOut: 'Sign Out',
        langSwitch: 'عربي',
        langLabel: 'التبديل إلى العربية',
        addUserTitle: 'Add New User',
        saving: 'Saving…',
        addUserBtn: '+ Add User',
        colName: 'Name',
        colEmail: 'Email',
        colDept: 'Department',
        colRole: 'Role',
        colStatus: 'Status',
        colActions: 'Actions',
        directory: 'Registered users',
        empty: 'No users registered in the database yet.',
        active: 'Active',
        disabled: 'Disabled',
        delTitle: 'Delete',
      };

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
    <div className="hub-route users-route min-h-dvh" dir={dir} lang={lang}>
      <div className="wrap">
        <header className="top">
          <div className="brand">
            <span className="users-brand-icon"><Shield size={23} aria-hidden="true" /></span>
            <div>
              <h1>{labels.title}</h1>
              <p className="lead">{labels.subtitle}</p>
            </div>
          </div>
          <div className="portal-actions">
            <Link href="/" className="portal-action">
              {lang === 'ar' ? <ArrowRight size={16} aria-hidden="true" /> : <ArrowLeft size={16} aria-hidden="true" />}
              {labels.portal}
            </Link>
            <button
              type="button"
              onClick={toggleLang}
              aria-label={labels.langLabel}
              className="portal-action"
            >
              <Globe size={16} aria-hidden="true" />
              {labels.langSwitch}
            </button>
            <button
              type="button"
              onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }}
              className="portal-action"
            >
              <LogOut size={16} aria-hidden="true" />
              {labels.signOut}
            </button>
          </div>
        </header>

        <main className="portal-body user-content">
          {error && <Notice tone="error" lang={lang} onDismiss={() => setError('')}>{error}</Notice>}
          {success && <Notice tone="success" lang={lang} onDismiss={() => setSuccess('')}>{success}</Notice>}

          <section className="user-section user-form" aria-labelledby="add-user-title">
            <h2 id="add-user-title" className="user-section-title mb-4 flex items-center gap-2">
              <UserPlus size={18} aria-hidden="true" />
              {labels.addUserTitle}
            </h2>
            <form noValidate onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { key: 'name', value: name, setValue: setName, autoComplete: 'off' },
                { key: 'email', value: email, setValue: setEmail, type: 'email', dir: 'ltr', placeholder: 'email@company.com', autoComplete: 'off' },
                { key: 'password', value: password, setValue: setPassword, type: 'password', dir: 'ltr', autoComplete: 'new-password' },
                { key: 'department', value: department, setValue: setDepartment, autoComplete: 'off' },
              ].map(({ key, value, setValue, ...props }) => <div key={key} className="min-w-0 text-xs font-semibold">
                <label htmlFor={`add-user-${key}`} className="mb-1.5 block">{fieldLabels[key]}</label>
                <input id={`add-user-${key}`} {...props} required value={value} onChange={event => setValue(event.target.value)} className={inputClass}
                  {...invalidField(feedback(key))} />
                <FieldError feedback={feedback(key)} />
              </div>)}
              <div className="min-w-0 text-xs font-semibold">
                <label htmlFor="add-user-role" className="mb-1.5 block">{fieldLabels.role}</label>
                <select id="add-user-role" value={role} onChange={(e) => setRole(e.target.value)} className={inputClass} {...invalidField(feedback('role'))}>
                  {ROLE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                </select>
                <FieldError feedback={feedback('role')} />
              </div>
              <div className="self-end">
                <button type="submit" disabled={saving} className="portal-action user-primary w-full sm:w-auto">
                  {saving ? labels.saving : labels.addUserBtn}
                </button>
              </div>
            </form>
          </section>

          <section className="user-section" aria-labelledby="user-directory-title">
            <h2 id="user-directory-title" className="user-section-title user-directory-title">{labels.directory}</h2>
            {loading ? <BrandLoading screen="users" compact /> : (
              <div className="user-table-scroll" role="region" aria-labelledby="user-directory-title" tabIndex={0}>
                <table className="user-table">
                  <thead>
                    <tr>
                      <th className="px-4 py-3 text-start">{labels.colName}</th>
                      <th className="px-4 py-3 text-start">{labels.colEmail}</th>
                      <th className="px-4 py-3 text-start">{labels.colDept}</th>
                      <th className="px-4 py-3 text-start">{labels.colRole}</th>
                      <th className="px-4 py-3 text-start">{labels.colStatus}</th>
                      <th className="px-4 py-3 text-end">{labels.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.length === 0 ? (
                      <tr><td colSpan={6} className="user-muted px-4 py-6 text-center">{labels.empty}</td></tr>
                    ) : users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-semibold">{u.name}</td>
                        <td className="user-muted px-4 py-3"><bdi dir="ltr">{u.email}</bdi></td>
                        <td className="user-muted px-4 py-3">{u.department}</td>
                        <td className="px-4 py-3"><span className="user-role">{roleLabel(u.role, lang)}</span></td>
                        <td className="px-4 py-3">
                          <button type="button" onClick={() => toggleActive(u)} className="user-status" data-active={u.active}>
                            {u.active ? labels.active : labels.disabled}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-end">
                          <button type="button" onClick={() => setDeletingUser(u)} className="user-delete-action" aria-label={labels.delTitle}>
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <div className="user-imports grid grid-cols-1 lg:grid-cols-2 gap-4">
            <FinanceImportPanel />
            <ProcurementImportPanel />
          </div>
        </main>
        {deletingUser && <DeleteUserDialog user={deletingUser} onCancel={() => setDeletingUser(null)} onDelete={deleteUser} />}
      </div>
    </div>
  );
}
