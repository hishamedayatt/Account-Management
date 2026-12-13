'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, Globe, LogOut, Package, Users, Wallet } from 'lucide-react';
import { useCurrentUser } from '@/lib/auth/useCurrentUser';
import { canManageUsers, roleLabel } from '@/lib/auth/rbac';
import { usePortalLanguage } from '@/lib/i18n/usePortalLanguage';

const HUB_COPY = {
  ar: {
    signOut: 'خروج',
    langSwitch: 'EN',
    langLabel: 'Switch to English',
    greeting: (name) => (name ? `أهلاً، ${name}` : 'أهلاً بك'),
    lead: 'اختر القسم الذي تريد الدخول إليه.',
    sections: [
      { id: 'acc', href: '/accounts', title: 'الحسابات', description: 'النقد والالتزامات: الأرصدة والمديونيات والضمانات والمستخلصات', icon: Wallet },
      { id: 'proc', href: '/procurement', title: 'المشتريات', description: 'متابعة المشتريات والتوريد والدفعات ومطالبات الدفع', icon: Package },
    ],
    usersSection: { id: 'users', href: '/users', title: 'إدارة المستخدمين', description: 'إضافة الموظفين وتحديد صلاحيات الوصول (RBAC)', icon: Users },
  },
  en: {
    
    signOut: 'Sign Out',
    langSwitch: 'عربي',
    langLabel: 'التبديل إلى العربية',
    greeting: (name) => (name ? `Welcome, ${name}` : 'Welcome'),
    lead: 'Choose a module to open.',
    sections: [
      { id: 'acc', href: '/accounts', title: 'Finance & Accounts', description: 'Cash & obligations: balances, liabilities, guarantees, and invoices', icon: Wallet },
      { id: 'proc', href: '/procurement', title: 'Procurement', description: 'Track purchase orders, shipments, payments, and claims', icon: Package },
    ],
    usersSection: { id: 'users', href: '/users', title: 'User Management', description: 'Add employees and manage RBAC permissions', icon: Users },
  },
};

function SectionCard({ section, isRtl }) {
  const Icon = section.icon;
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  return (
    <Link className={`card ${section.id}`} href={section.href}>
      <span className="card-ic"><Icon aria-hidden="true" /></span>
      <span className="card-b">
        <span className="card-t">{section.title}</span>
        <span className="card-d">{section.description}</span>
      </span>
      <ArrowIcon className="card-go" aria-hidden="true" />
    </Link>
  );
}

export default function PortalHome() {
  const authUser = useCurrentUser();
  const { lang, dir, toggleLang } = usePortalLanguage();
  const t = HUB_COPY[lang];
  const allSections = authUser && canManageUsers(authUser.role)
    ? [...t.sections, t.usersSection]
    : t.sections;

  return (
    <div className="hub-route hub-home min-h-dvh" dir={dir} lang={lang}>
      <div className="wrap">
        <header className="top">
          <div className="brand">
            <img className="brand-logo" src="/brand/Washnah_4K_6E2411.png" width="3840" height="982" alt="وشنه Washnah" />
        
          </div>
          <div className="portal-actions">
            <button
              type="button"
              className="portal-action"
              onClick={toggleLang}
              aria-label={t.langLabel}
            >
              <Globe size={16} aria-hidden="true" /> {t.langSwitch}
            </button>
            <button
              type="button"
              className="portal-action"
              onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; }}
            >
              <LogOut size={16} aria-hidden="true" /> {t.signOut}
            </button>
          </div>
        </header>
        <main className="portal-body">
          <div className="portal-intro">
            <div>
              <h1>{t.greeting(authUser?.name)}</h1>
              <p className="lead" id="portal-instructions">{t.lead}</p>
            </div>
            {authUser && authUser.role !== 'viewer' && <span className="portal-role">{roleLabel(authUser.role, lang)}</span>}
          </div>
          <nav className="cards" aria-labelledby="portal-instructions">
            {allSections.map((section) => <SectionCard key={section.id} section={section} isRtl={lang === 'ar'} />)}
          </nav>
        </main>
      </div>
    </div>
  );
}
