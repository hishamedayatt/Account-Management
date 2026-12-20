'use client';

import { createContext, useContext } from 'react';

export const ProcLangCtx = createContext('en');

export function useProcLang() {
  return useContext(ProcLangCtx);
}

/**
 * Pick English or Arabic string based on current procurement language.
 */
export function pickLang(lang, en, ar) {
  return lang === 'ar' ? ar : en;
}

export const PROC_DICT = {
  en: {
    brandSub: 'Washnah · Supply Chain Analytics',
    appTitle: 'Procurement & Delivery Tracking Portal',
    readOnly: 'Read only',
    localSaved: 'Connected to database',
    connecting: 'Connecting…',
    followUps: 'Follow-ups',
    weeklyReport: 'Weekly Report',
    more: 'More',
    exportCsv: 'Export CSV',
    importCsv: 'Import CSV',
    exchangeRates: 'Exchange Rates',
    installApp: 'Install App',
    setupHelp: 'Setup & Help',
    signOut: 'Sign Out',
    langSwitch: 'عربي',
    langSwitchLabel: 'Switch to Arabic',
    allProjects: 'All Projects',
    backAllProjects: '← All projects',
    backToHub: '← Washnah Portal',
    projectsCount: (n) => `${n} project${n === 1 ? '' : 's'}`,
    footerText: 'Washnah · Procurement Tracking Portal · data saved in this browser',
    tabOverview: 'Overview',
    tabOrders: 'Purchase Orders',
    tabPayments: 'Payments & Claims',
    tabShipments: 'Shipments',
    projectsTitle: 'Projects',
    projectsSub: 'Select a project to open its details',
    totalPoValue: 'Total PO Value',
    activePos: 'Active POs',
    overduePos: 'Overdue',
    shippingCount: 'Shipping',
    addProject: 'Add Project',
    openDetails: 'Open →',
    openProject: 'Open ›',
    deliveredSummary: (pct) => `${pct} delivered`,
    deliveredLabel: 'Delivered',
    paidLabel: 'Paid',
    activeChip: 'active',
    overdueChip: 'overdue',
    followupChip: 'follow-up',
    shippingChip: 'shipping',
    lateShipChip: 'late shipment',
    installCta: 'Install the portal as an app on your device — desktop or mobile icon, saved in browser',
    howToInstall: 'How to install',
    reviewAndSend: 'Review & send',
    openWeeklyReport: 'Open weekly report',
    statusDelivered: 'Delivered',
    statusInProgress: 'In Progress',
    statusOverdue: 'Overdue',
    statusPartial: 'Partial',
    statusCancelled: 'Cancelled',
    statusPending: 'Pending',
  },
  ar: {
    brandSub: 'وشنة · تحليلات سلاسل الإمداد',
    appTitle: 'بوابة متابعة المشتريات والتوريد',
    readOnly: 'عرض فقط',
    localSaved: 'متصل بقاعدة البيانات',
    connecting: 'جاري الاتصال…',
    followUps: 'المتابعات',
    weeklyReport: 'تقرير أسبوعي',
    more: 'المزيد',
    exportCsv: 'تصدير CSV',
    importCsv: 'استيراد CSV',
    exchangeRates: 'أسعار الصرف',
    installApp: 'تثبيت التطبيق',
    setupHelp: 'المساعدة والإعداد',
    signOut: 'تسجيل الخروج',
    langSwitch: 'EN',
    langSwitchLabel: 'Switch to English',
    allProjects: 'كل المشاريع',
    backAllProjects: '→ كل المشاريع',
    backToHub: '→ بوابة وشنه',
    projectsCount: (n) => `${n} مشروع`,
    footerText: 'وشنة · بوابة متابعة المشتريات · البيانات محفوظة في هذا المتصفح',
    tabOverview: 'نظرة عامة',
    tabOrders: 'أوامر الشراء',
    tabPayments: 'الدفعات والمطالبات',
    tabShipments: 'الشحنات',
    projectsTitle: 'المشاريع',
    projectsSub: 'اختر مشروعاً لعرض تفاصيله',
    totalPoValue: 'إجمالي قيمة أوامر الشراء',
    activePos: 'أوامر نشطة',
    overduePos: 'متأخرة',
    shippingCount: 'شحنات قيد الشحن',
    addProject: 'إضافة مشروع',
    openDetails: 'فتح التفاصيل ←',
    openProject: '‹ فتح',
    deliveredSummary: (pct) => `تم توريد ${pct}`,
    deliveredLabel: 'التوريد',
    paidLabel: 'المدفوع',
    activeChip: 'نشط',
    overdueChip: 'متأخر',
    followupChip: 'متابعة',
    shippingChip: 'شحنة',
    lateShipChip: 'شحنة متأخرة',
    installCta: 'ثبّت البوابة كتطبيق على جهازك — أيقونة على سطح المكتب أو الجوال، والبيانات تُحفظ في المتصفح',
    howToInstall: 'طريقة التثبيت',
    reviewAndSend: 'مراجعة وإرسال',
    openWeeklyReport: 'فتح التقرير الأسبوعي',
    statusDelivered: 'تم التوريد',
    statusInProgress: 'قيد التنفيذ',
    statusOverdue: 'متأخر',
    statusPartial: 'جزئي',
    statusCancelled: 'ملغي',
    statusPending: 'معلق',
  },
};

export function useProcT() {
  const lang = useProcLang();
  const dict = PROC_DICT[lang] || PROC_DICT.en;
  return { lang, dict, p: (en, ar) => (lang === 'ar' ? ar : en) };
}
