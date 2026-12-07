'use client';

import Link from 'next/link';
import { ArrowLeft, LockKeyhole, Package, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PermissionsPanel } from './PermissionsPanel';
import { useOdooSync } from '@/lib/odoo/useOdooSync';

const sections = [
  { id: 'acc', href: '/accounts', title: 'الحسابات', description: 'النقد والالتزامات: الأرصدة والمديونيات والضمانات والمستخلصات', icon: Wallet },
  { id: 'proc', href: '/procurement', title: 'المشتريات', description: 'متابعة المشتريات والتوريد والدفعات ومطالبات الدفع', icon: Package },
];

function usePortalAccess() {
  const [access, setAccess] = useState({ mode: 'loading', permissions: {} });

  useEffect(() => {
    const bridge = window.claude;
    if (!bridge?.use) {
      setAccess({ mode: 'local', permissions: {} });
      return;
    }

    let active = true;
    let unsubscribe;
    const showError = () => active && setAccess({ mode: 'error', permissions: {} });
    const timer = setTimeout(showError, 10_000);

    async function loadAccess() {
      const directory = await bridge.use('user');
      const person = await directory?.me();
      if (!person) {
        clearTimeout(timer);
        if (active) setAccess({ mode: 'signed-out', permissions: {} });
        return;
      }

      const admin = person.isOwner || await directory.canEdit();
      const database = await bridge.use('db');
      if (!active) return;

      const publish = (permissions) => {
        clearTimeout(timer);
        if (active) setAccess({ mode: 'connected', person, admin, database, directory, permissions });
      };

      if (database) {
        unsubscribe = database.collection('perms').onSnapshot((snapshot) => {
          publish(Object.fromEntries(snapshot.docs.map((document) => [document.id, document.data()])));
        }, showError);
      } else {
        publish({});
      }
    }

    loadAccess().catch(() => {
      clearTimeout(timer);
      showError();
    });
    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe?.();
    };
  }, []);

  return access;
}

function SectionCard({ section, allowed }) {
  const Icon = section.icon;
  const contents = (
    <>
      <span className="card-ic"><Icon aria-hidden="true" /></span>
      <span className="card-b">
        <span className="card-t">{section.title}</span>
        <span className="card-d">{section.description}</span>
        {!allowed && <span className="lock-tag"><LockKeyhole aria-hidden="true" />لا تملك صلاحية لهذا القسم</span>}
      </span>
      {allowed && <ArrowLeft className="card-go" aria-hidden="true" />}
    </>
  );

  return allowed
    ? <Link className={`card ${section.id}`} href={section.href}>{contents}</Link>
    : <div className={`card locked ${section.id}`} aria-disabled="true">{contents}</div>;
}

export default function PortalHome() {
  const access = usePortalAccess();
  const { status: odooStatus, checkHealth } = useOdooSync();
  const { mode, person, permissions } = access;

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);
  const currentPermission = permissions[person?.id] ?? Object.values(permissions).find((permission) =>
    person?.email && permission.email?.toLowerCase() === person.email.toLowerCase(),
  );
  const allowed = (id) => mode === 'local' || Boolean(person?.isOwner || currentPermission?.sections?.[id]);
  const showSections = mode === 'local' || mode === 'connected';

  return (
    <div className="hub-route min-h-dvh" dir="rtl" lang="ar">
      <div className="wrap">
        <header className="top">
          <div className="brand">
            <img className="brand-logo" src="/brand/washnah.png" width="123" height="52" alt="وشنه Washnah" />
            <span className="brand-t">بوابة الأنظمة</span>
          </div>
          {person?.avatarUrl && <div className="me"><img src={person.avatarUrl} alt="" /></div>}
        </header>
        <main>
          <h1>{person?.name ? `أهلاً، ${person.name}` : 'أهلاً بك'}</h1>
          <p className="lead">اختر القسم الذي تريد الدخول إليه.</p>
          <div className="cards">
            {mode === 'loading' && [1, 2].map((key) => <div className="skel" key={key} aria-hidden="true" />)}
            {showSections && sections.map((section) => <SectionCard key={section.id} section={section} allowed={allowed(section.id)} />)}
          </div>
          {mode === 'local' && <p className="note">مساحة عمل محلية. تُحفظ التغييرات في هذا المتصفح.</p>}
          {odooStatus && (
            <p className="note" style={{ color: odooStatus.connected ? 'var(--ok, #16a34a)' : 'var(--ink-3)' }}>
              {odooStatus.connected
                ? `Odoo ERP متصل (${odooStatus.serverVersion} · ${odooStatus.db})`
                : `Odoo ERP: ${odooStatus.configured === false ? 'أضف بيانات الاتصال في .env.local لتفعيل المزامنة' : odooStatus.error}`}
            </p>
          )}
          {mode === 'signed-out' && <p className="note">سجّل الدخول بحساب الشركة لرؤية الأقسام المتاحة لك.</p>}
          {mode === 'error' && <p className="note">تعذّر تحميل الصلاحيات. تحقق من الاتصال ثم أعد فتح البوابة.</p>}
          {mode === 'connected' && !sections.some(({ id }) => allowed(id)) &&
            <p className="note">لم تُمنح لك صلاحية على أي قسم بعد. تواصل مع مدير النظام ليضيفك.</p>}
          {access.admin && access.database && <PermissionsPanel access={access} sections={sections} />}
        </main>
      </div>
    </div>
  );
}
