'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, Eye, EyeOff, FolderKanban, Globe, Landmark,
  LockKeyhole, LogOut, Package, Pencil, Search, Shield, ShieldCheck, Trash2, User, UserPlus,
} from 'lucide-react';
import { canAccessModule, normalizeRole, ROLES, roleLabel } from '@/lib/auth/rbac';
import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';
import { FinanceImportPanel } from '@/features/accounts/components/FinanceImportPanel';
import { ProcurementImportPanel } from '@/features/procurement/components/ProcurementImportPanel';
import { FieldError, invalidField, useFormValidation } from '@/components/FormErrors';
import { Notice } from '@/components/Notice';
import { useToast } from '@/components/Toast';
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

const ROLE_META = {
  [ROLES.SUPERUSER]: { icon: ShieldCheck, permAr: 'صلاحية كاملة', permEn: 'Full Access' },
  [ROLES.PROCUREMENT]: { icon: Package, permAr: 'قراءة وتعديل', permEn: 'Read & Write' },
  [ROLES.PROCUREMENT_READ]: { icon: Eye, permAr: 'عرض فقط', permEn: 'Read Only' },
  [ROLES.FINANCE]: { icon: Landmark, permAr: 'قراءة وتعديل', permEn: 'Read & Write' },
  [ROLES.FINANCE_READ]: { icon: Eye, permAr: 'عرض فقط', permEn: 'Read Only' },
  [ROLES.VIEWER]: { icon: User, permAr: 'عرض فقط', permEn: 'Read Only' },
};

const ROLE_OPTIONS = Object.values(ROLES).map((value) => ({
  value,
  label: [roleLabel(value, 'en'), roleLabel(value, 'ar')].join(' · '),
}));

function RoleSelector({ value, onChange, lang, disabled = false }) {
  return (
    <div className="user-role-grid" role="radiogroup" aria-label={fieldLabels.role}>
      {Object.values(ROLES).map((roleValue) => {
        const meta = ROLE_META[roleValue] || ROLE_META[ROLES.VIEWER];
        const Icon = meta.icon;
        const selected = value === roleValue;
        const fullLabel = roleLabel(roleValue, lang);
        const shortTitle = fullLabel.split(' (')[0];
        const permLabel = lang === 'ar' ? meta.permAr : meta.permEn;
        return (
          <button
            key={roleValue}
            type="button"
            role="radio"
            aria-checked={selected}
            data-selected={selected}
            disabled={disabled}
            onClick={() => onChange(roleValue)}
            className="user-role-card"
          >
            <span className="user-role-card-icon"><Icon size={16} aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="user-role-card-title">{shortTitle}</span>
              <span className="user-role-card-perm">{permLabel}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function ProjectPicker({ projects, selectedIds, onChange, lang, disabled = false }) {
  const [restrictMode, setRestrictMode] = useState(selectedIds.length > 0);
  useEffect(() => {
    if (selectedIds.length > 0) setRestrictMode(true);
  }, [selectedIds.length]);

  const toggleId = (id) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    onChange(next);
  };

  return (
    <div className="user-project-box">
      <div className="user-project-header">
        <div className="user-project-mode" role="group">
          <button
            type="button"
            disabled={disabled}
            data-active={!restrictMode}
            onClick={() => { setRestrictMode(false); onChange([]); }}
            className="user-project-mode-btn"
          >
            {lang === 'ar' ? 'جميع المشاريع (افتراضي)' : 'All Projects (Default)'}
          </button>
          <button
            type="button"
            disabled={disabled}
            data-active={restrictMode}
            onClick={() => setRestrictMode(true)}
            className="user-project-mode-btn"
          >
            {lang === 'ar' ? 'مشاريع محددة فقط' : 'Selected Projects Only'}
          </button>
        </div>
        <span className="user-muted text-xs">
          {!restrictMode || selectedIds.length === 0
            ? (lang === 'ar' ? 'يصل الموظف إلى جميع مشاريع المشتريات' : 'Employee can access all procurement projects')
            : (lang === 'ar' ? `تم تحديد ${selectedIds.length} مشروع` : `${selectedIds.length} project(s) selected`)}
        </span>
      </div>
      {restrictMode && (
        projects.length === 0 ? (
          <p className="user-muted text-xs">
            {lang === 'ar' ? 'لا توجد مشاريع مشتريات مسجلة بعد.' : 'No procurement projects available yet.'}
          </p>
        ) : (
          <div className="user-project-list">
            {projects.map((project) => {
              const checked = selectedIds.includes(project.id);
              return (
                <button
                  key={project.id}
                  type="button"
                  disabled={disabled}
                  data-checked={checked}
                  onClick={() => toggleId(project.id)}
                  className="user-project-item"
                >
                  <span className="user-project-check">
                    {checked && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                  </span>
                  <span className="truncate">{project.name || project.code || project.id}</span>
                  {project.code && <span className="user-project-code">{project.code}</span>}
                </button>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}

function EditUserAccessDialog({ user, projects, lang, onCancel, onSave }) {
  const dialog = useRef(null);
  const titleId = useId();
  const [role, setRole] = useState(user.role);
  const [projectIds, setProjectIds] = useState(Array.isArray(user.procurementProjectIds) ? user.procurementProjectIds : []);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dialog.current.showModal();
  }, []);

  const showProjects = role !== ROLES.SUPERUSER && canAccessModule(role, ROLES.PROCUREMENT);

  async function saveChanges(event) {
    event.preventDefault();
    if (password && new TextEncoder().encode(password).length > 72) {
      setError(lang === 'ar' ? 'يجب ألا تتجاوز كلمة المرور 72 بايت.' : 'Password must be at most 72 bytes.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const patch = {
        role,
        procurementProjectIds: showProjects ? projectIds : [],
      };
      if (password) patch.password = password;
      await onSave(user, patch);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}
      className="portal-confirm-dialog user-delete-dialog user-edit-dialog">
      <form onSubmit={saveChanges}>
        <h2 id={titleId} className="font-bold text-base">
          {lang === 'ar' ? 'تعديل صلاحيات الموظف' : 'Edit Employee Access'}
        </h2>
        <p className="user-muted mt-1 break-words text-sm">
          <bdi className="font-semibold">{user.name}</bdi> (<bdi dir="ltr">{user.email}</bdi>)
        </p>
        <div className="mt-4 space-y-4">
          <div className="text-xs font-semibold">
            <label htmlFor="edit-user-password" className="mb-1.5 block">
              {lang === 'ar' ? 'كلمة مرور جديدة (اختياري)' : 'New Password (Optional)'}
            </label>
            <div className="relative" dir="ltr">
              <input
                id="edit-user-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                disabled={busy}
                autoComplete="new-password"
                placeholder={lang === 'ar' ? 'اتركه فارغاً للإبقاء على الحالية' : 'Leave blank to keep current'}
                onChange={(e) => setPassword(e.target.value)}
                className="user-input pr-10"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? (lang === 'ar' ? 'إخفاء كلمة المرور' : 'Hide password') : (lang === 'ar' ? 'إظهار كلمة المرور' : 'Show password')}
                className="user-muted absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 hover:bg-black/5"
              >
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <div className="text-xs font-semibold">
            <span className="mb-2 block">{fieldLabels.role}</span>
            <RoleSelector value={role} onChange={setRole} lang={lang} disabled={busy} />
          </div>
          {showProjects && (
            <div className="text-xs font-semibold">
              <span className="mb-1.5 block">
                {lang === 'ar' ? 'مشاريع المشتريات المسموح بها' : 'Allowed Procurement Projects'}
              </span>
              <ProjectPicker projects={projects} selectedIds={projectIds} onChange={setProjectIds} lang={lang} disabled={busy} />
            </div>
          )}
        </div>
        {error && <Notice tone="error" className="mt-4">{error}</Notice>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="portal-action">
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button type="submit" disabled={busy} className="portal-action user-primary">
            {busy ? (lang === 'ar' ? 'جاري الحفظ…' : 'Saving…') : (lang === 'ar' ? 'حفظ التغييرات' : 'Save Changes')}
          </button>
        </div>
      </form>
    </dialog>
  );
}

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
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingUser, setDeletingUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [department, setDepartment] = useState('');
  const [role, setRole] = useState('procurement');
  const [selectedProjectIds, setSelectedProjectIds] = useState([]);
  const [search, setSearch] = useState('');
  const { lang, dir, toggleLang } = usePortalLanguage();
  const toast = useToast();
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
        colProjects: 'مشاريع المشتريات',
        colStatus: 'الحالة',
        colActions: 'إجراءات',
        allProjects: 'جميع المشاريع',
        selectedProjects: (n) => `${n} مشاريع محددة`,
        editTitle: 'تعديل الصلاحيات',
        directory: 'المستخدمون المسجلون',
        empty: 'لا يوجد مستخدمون مسجلون في قاعدة البيانات بعد.',
        active: 'نشط',
        disabled: 'معطّل',
        lockedStatus: 'لا يمكن تغيير حالة مدير النظام',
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
        colProjects: 'Procurement Projects',
        colStatus: 'Status',
        colActions: 'Actions',
        allProjects: 'All Projects',
        selectedProjects: (n) => `${n} project(s)`,
        editTitle: 'Edit Access',
        directory: 'Registered users',
        empty: 'No users registered in the database yet.',
        active: 'Active',
        disabled: 'Disabled',
        lockedStatus: 'Super Admin status cannot be changed',
        delTitle: 'Delete',
      };

  async function loadUsers() {
    setLoading(true);
    setError('');
    try {
      const [usersRes, procRes] = await Promise.all([
        fetch('/api/users', { cache: 'no-store' }),
        fetch('/api/procurement', { cache: 'no-store' }).catch(() => null),
      ]);
      const data = await usersRes.json().catch(() => ({}));
      if (!usersRes.ok) throw new Error(data.error || 'Failed to load users');
      setUsers(data.users || []);
      if (procRes?.ok) {
        const procData = await procRes.json().catch(() => ({}));
        setProjects(Array.isArray(procData.projects) ? procData.projects : []);
      }
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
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
    const canPickProjects = role !== ROLES.SUPERUSER && canAccessModule(role, ROLES.PROCUREMENT);
    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          procurementProjectIds: canPickProjects ? selectedProjectIds : [],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to add user');
      setName('');
      setEmail('');
      setPassword('');
      setDepartment('');
      setRole('procurement');
      setSelectedProjectIds([]);
      const msg = `User ${data.user.email} added.`;
      setSuccess(msg);
      toast.success(msg);
      await loadUsers();
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function updateUserAccess(user, patch) {
    setError('');
    setSuccess('');
    const res = await fetch(`/api/users/${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Update failed');
    setEditingUser(null);
    const msg = `Access updated for ${user.email}.`;
    setSuccess(msg);
    toast.success(msg);
    await loadUsers();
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
      toast.success(`${user.email}: ${!user.active ? labels.active : labels.disabled}`);
      await loadUsers();
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  }

  async function deleteUser(user) {
    setError('');
    setSuccess('');
    const res = await fetch(`/api/users/${user.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Delete failed');
    setDeletingUser(null);
    const msg = `User ${user.email} deleted.`;
    setSuccess(msg);
    toast.success(msg);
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
          <section className="user-section user-form" aria-labelledby="add-user-title">
            <h2 id="add-user-title" className="user-section-title mb-4 flex items-center gap-2">
              <UserPlus size={18} aria-hidden="true" />
              {labels.addUserTitle}
            </h2>
            <form noValidate onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { key: 'name', value: name, setValue: setName, placeholder: lang === 'ar' ? 'مثال: أحمد محمد' : 'e.g. Ahmed Mohammed', autoComplete: 'off' },
                { key: 'email', value: email, setValue: setEmail, type: 'email', dir: 'ltr', placeholder: 'email@company.com', autoComplete: 'off' },
                { key: 'password', value: password, setValue: setPassword, type: showPassword ? 'text' : 'password', dir: 'ltr', placeholder: '••••••••', autoComplete: 'new-password' },
                { key: 'department', value: department, setValue: setDepartment, placeholder: lang === 'ar' ? 'مثال: المشتريات / المالية' : 'e.g. Procurement / Finance', autoComplete: 'off' },
              ].map(({ key, value, setValue, ...props }) => <div key={key} className="min-w-0 text-xs font-semibold">
                <label htmlFor={`add-user-${key}`} className="mb-1.5 block">{fieldLabels[key]}</label>
                {key === 'password' ? (
                  <div className="relative" dir="ltr">
                    <input
                      id={`add-user-${key}`}
                      {...props}
                      required
                      value={value}
                      onChange={event => setValue(event.target.value)}
                      className={`${inputClass} pr-10`}
                      {...invalidField(feedback(key))}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? (lang === 'ar' ? 'إخفاء كلمة المرور' : 'Hide password') : (lang === 'ar' ? 'إظهار كلمة المرور' : 'Show password')}
                      className="user-muted absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 hover:bg-black/5"
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>
                ) : (
                  <input id={`add-user-${key}`} {...props} required value={value} onChange={event => setValue(event.target.value)} className={inputClass}
                    {...invalidField(feedback(key))} />
                )}
                <FieldError feedback={feedback(key)} />
              </div>)}
              <div className="min-w-0 text-xs font-semibold sm:col-span-2 lg:col-span-4">
                <span className="mb-2 block">{fieldLabels.role}</span>
                <RoleSelector value={role} onChange={setRole} lang={lang} />
                <FieldError feedback={feedback('role')} />
              </div>
              {role !== ROLES.SUPERUSER && canAccessModule(role, ROLES.PROCUREMENT) && (
                <div className="min-w-0 text-xs font-semibold sm:col-span-2 lg:col-span-4">
                  <span className="mb-2 flex items-center gap-1.5">
                    <FolderKanban size={15} aria-hidden="true" />
                    {lang === 'ar'
                      ? 'صلاحية مشاريع المشتريات'
                      : 'Procurement Projects Access'}
                  </span>
                  <ProjectPicker projects={projects} selectedIds={selectedProjectIds} onChange={setSelectedProjectIds} lang={lang} />
                </div>
              )}
              <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
                <button type="submit" disabled={saving} className="portal-action user-primary w-full sm:w-auto">
                  {saving ? labels.saving : labels.addUserBtn}
                </button>
              </div>
            </form>
          </section>

          <section className="user-section" aria-labelledby="user-directory-title">
            <div className="user-directory-bar">
              <h2 id="user-directory-title" className="user-section-title user-directory-title">
                {labels.directory} <span className="user-muted text-xs font-semibold">({users.length})</span>
              </h2>
              <div className="user-search-wrap">
                <Search size={15} className="user-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'ar' ? 'بحث بالاسم أو البريد أو القسم…' : 'Search name, email, department…'}
                  className="user-input user-search-input"
                />
              </div>
            </div>
            {loading ? <BrandLoading screen="users" compact /> : (
              <div className="user-table-scroll" role="region" aria-labelledby="user-directory-title" tabIndex={0}>
                <table className="user-table">
                  <thead>
                    <tr>
                      <th className="px-4 py-3 text-start">{labels.colName}</th>
                      <th className="px-4 py-3 text-start">{labels.colEmail}</th>
                      <th className="px-4 py-3 text-start">{labels.colDept}</th>
                      <th className="px-4 py-3 text-start">{labels.colRole}</th>
                      <th className="px-4 py-3 text-start">{labels.colProjects}</th>
                      <th className="px-4 py-3 text-start">{labels.colStatus}</th>
                      <th className="px-4 py-3 text-end">{labels.colActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.filter((u) => {
                      const q = search.trim().toLowerCase();
                      if (!q) return true;
                      return [u.name, u.email, u.department, roleLabel(u.role, lang)].some((v) => String(v || '').toLowerCase().includes(q));
                    }).length === 0 ? (
                      <tr><td colSpan={7} className="user-muted px-4 py-6 text-center">{labels.empty}</td></tr>
                    ) : users.filter((u) => {
                      const q = search.trim().toLowerCase();
                      if (!q) return true;
                      return [u.name, u.email, u.department, roleLabel(u.role, lang)].some((v) => String(v || '').toLowerCase().includes(q));
                    }).map((u) => {
                      const assignedIds = Array.isArray(u.procurementProjectIds) ? u.procurementProjectIds : [];
                      const assignedCount = assignedIds.length;
                      const isRestricted = u.role !== ROLES.SUPERUSER && canAccessModule(u.role, ROLES.PROCUREMENT) && assignedCount > 0;
                      const projectText = u.role === ROLES.SUPERUSER || !canAccessModule(u.role, ROLES.PROCUREMENT)
                        ? '—'
                        : assignedCount === 0
                          ? labels.allProjects
                          : labels.selectedProjects(assignedCount);
                      const initials = String(u.name || u.email || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');
                      return (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-semibold">
                          <div className="flex items-center gap-2.5">
                            <span className="user-avatar" aria-hidden="true">{initials}</span>
                            <span>{u.name}</span>
                          </div>
                        </td>
                        <td className="user-muted px-4 py-3"><bdi dir="ltr">{u.email}</bdi></td>
                        <td className="user-muted px-4 py-3">{u.department}</td>
                        <td className="px-4 py-3"><span className="user-role" data-role={u.role}>{roleLabel(u.role, lang)}</span></td>
                        <td className="px-4 py-3">
                          <span className="user-project-pill" data-restricted={isRestricted}>{projectText}</span>
                        </td>
                        <td className="px-4 py-3">
                          {normalizeRole(u.role, u.module) === ROLES.SUPERUSER ? (
                            <span className="user-status gap-1" data-active={u.active} title={labels.lockedStatus}>
                              <LockKeyhole size={13} aria-hidden="true" />
                              {u.active ? labels.active : labels.disabled}
                              <span className="sr-only">{labels.lockedStatus}</span>
                            </span>
                          ) : (
                            <button type="button" onClick={() => toggleActive(u)} className="user-status" data-active={u.active}>
                              {u.active ? labels.active : labels.disabled}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-end">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => setEditingUser(u)} className="user-edit-action" aria-label={labels.editTitle} title={labels.editTitle}>
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                            <button type="button" onClick={() => setDeletingUser(u)} className="user-delete-action" aria-label={labels.delTitle}>
                              <Trash2 size={16} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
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
        {editingUser && <EditUserAccessDialog user={editingUser} projects={projects} lang={lang} onCancel={() => setEditingUser(null)} onSave={updateUserAccess} />}
      </div>
    </div>
  );
}
