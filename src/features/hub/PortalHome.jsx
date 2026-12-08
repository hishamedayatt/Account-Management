'use client';

import Link from 'next/link';
import { ArrowLeft, LogOut, Package, Users, Wallet } from 'lucide-react';
import { useCurrentUser } from '@/lib/auth/useCurrentUser';
import { canManageUsers, roleLabel } from '@/lib/auth/rbac';

const sections = [
  { id: 'acc', href: '/accounts', title: 'الحسابات', description: 'النقد والالتزامات: الأرصدة والمديونيات والضمانات والمستخلصات', icon: Wallet },
  { id: 'proc', href: '/procurement', title: 'المشتريات', description: 'متابعة المشتريات والتوريد والدفعات ومطالبات الدفع', icon: Package },
];

function SectionCard({ section }) {
  const Icon = section.icon;
  return (
    <Link className={`card ${section.id}`} href={section.href}>
      <span className="card-ic"><Icon aria-hidden="true" /></span>
      <span className="card-b">
        <span className="card-t">{section.title}</span>
        <span className="card-d">{section.description}</span>
      </span>
      <ArrowLeft className="card-go" aria-hidden="true" />
    </Link>
  );
}

export default function PortalHome() {
  const authUser = useCurrentUser();
  const allSections = authUser && canManageUsers(authUser.role)
    ? [...sections, { id: 'users', href: '/users', title: 'إدارة المستخدمين', description: 'إضافة الموظفين وتحديد صلاحيات الوصول (RBAC)', icon: Users }]
    : sections;

  return (
    <div className="hub-route min-h-dvh" dir="rtl" lang="ar">
      <div className="wrap">
        <header className="top">
          <div className="brand">
            <img className="brand-logo" src="/brand/washnah.png" width="123" height="52" alt="وشنه Washnah" />
            <span className="brand-t">بوابة الأنظمة</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {authUser && (
              <span style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>
                {authUser.name} · {roleLabel(authUser.role, 'ar')}
              </span>
            )}
            <button
              type="button"
              onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, border: '1px solid #cbd5e1', background: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              <LogOut size={14} /> خروج
            </button>
          </div>
        </header>
        <main>
          <h1>{authUser?.name ? `أهلاً، ${authUser.name}` : 'أهلاً بك'}</h1>
          <p className="lead">اختر القسم الذي تريد الدخول إليه.</p>
          <div className="cards">
            {allSections.map((section) => <SectionCard key={section.id} section={section} />)}
          </div>
          {authUser?.role === 'viewer' && <p className="note">لوحتا المالية والمشتريات متاحتان للعرض فقط.</p>}
        </main>
      </div>
    </div>
  );
}
