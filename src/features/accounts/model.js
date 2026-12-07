import * as XLSX from 'xlsx';

const SAMPLE_ACCOUNTS = [
    ['a01', 'SNB', 'VAT', 0, 1099225],
    ['a02', 'SNB', 'Main', 728820, 0],
    ['a03', 'SNB', 'JIZAN', 18396.38, 0],
    ['a04', 'SNB', 'Mandaq', 183636, 0],
    ['a05', 'SNB', 'Mandaq Project a/c', 0, 0],
    ['a06', 'SNB', 'Susa', 114.25, 0],
    ['a07', 'SNB', 'Hafar Batin', 213.81, 0],
    ['a08', 'SNB', 'ECO', 300912, 0],
    ['a09', 'SNB', 'Safa Sulayyil', 3118, 0],
    ['a10', 'SNB', 'Tabuk Lab', 281, 0],
    ['a11', 'SNB', 'Arar', 18225, 0],
    ['a12', 'SNB', 'Najran & Mahajer', 2942, 0],
    ['a13', 'FRANCI', 'Main', 638, 0],
    ['a14', 'FRANCI', 'Franci Prjec', 0, 0],
    ['a15', 'RIYAD', 'Washnah Trd', 3e3, 0],
    ['a16', 'BILAD', 'Main', 604356, 0],
    ['a17', 'EMIRATES NBD', 'Emirate', 1398864, 0],
    ['a18', 'QATAR BANK', 'Qatar', 6824, 0],
  ].map(([e, t, s, o, r]) => ({
    id: e,
    bank: t,
    name: s,
    available: o,
    hold: r,
  })),
  ENBD = 'بنك الإمارات دبي الوطني',
  SAMPLE_LIABILITIES = [
    [
      'l01',
      'وقاء',
      'البنك الأهلي السعودي',
      'تمويل',
      '',
      242662869e-2,
      '2026-06-30',
      '2026-10-17',
      'تمويل المحاجر 17',
    ],
    [
      'l02',
      'سوسة رياض',
      'بنك البلاد',
      'تمويل',
      '',
      272516319e-2,
      '2026-05-18',
      '2027-05-18',
      'تمويل مشروع سوسة الرياض',
    ],
    [
      'l03',
      'SAUDI TECHNIC ENERGY COMPANY',
      ENBD,
      'حوالة مورد',
      'AWSATW261730OA',
      425500,
      '2026-07-13',
      '2026-12-15',
      'حوالة مورد',
    ],
    [
      'l04',
      'ABDULLATIF HUSSIEN ABDULJADAYEL',
      ENBD,
      'حوالة مورد',
      'AWSATW261723OA',
      360370.77,
      '2026-07-09',
      '2026-12-24',
      'حوالة مورد',
    ],
    [
      'l05',
      'MARSA AL JAZEERA HOLDING COMPANY',
      ENBD,
      'حوالة مورد',
      'AWSATW261712OA',
      658088.49,
      '2026-07-09',
      '2026-12-28',
      'حوالة مورد',
    ],
    [
      'l06',
      'AL RAJHI LIL SINAA WAL TIJARA',
      ENBD,
      'حوالة مورد',
      'AWSATW261714OA',
      203435,
      '2026-07-12',
      '2027-01-05',
      'حوالة مورد',
    ],
    [
      'l07',
      'AL RAJHI LIL SINAA WAL TIJARA',
      ENBD,
      'حوالة مورد',
      'AWSATW261800OA',
      1062600,
      '2026-07-21',
      '2027-01-11',
      'حوالة مورد',
    ],
    [
      'l08',
      'ENVTECH',
      ENBD,
      'حوالة مورد',
      'AWSATW261790OA',
      591448.68,
      '2026-07-20',
      '2027-01-14',
      'حوالة مورد',
    ],
    [
      'l09',
      'مستخلصات وقاء',
      'بنك قطر',
      'تمويل تورق',
      '',
      34e5,
      '2026-09-03',
      '2026-11-02',
      'تمويل مستخلصات',
    ],
    [
      'l10',
      'شركة نظم المياه والطاقة',
      ENBD,
      'حوالة مورد',
      'AWSATW262018OA',
      100045,
      '2026-09-08',
      '2027-01-31',
      'حوالة مورد',
    ],
    [
      'l11',
      'المؤسسة الخليجية المشتركة',
      ENBD,
      'حوالة مورد',
      'AWSATW261934OA',
      449018,
      '2026-08-09',
      '2026-12-24',
      'حوالة مورد',
    ],
    [
      'l12',
      'sismat',
      ENBD,
      'حوالة مورد',
      'AWSATW261948OA',
      453424.22,
      '2026-08-09',
      '2027-01-13',
      'حوالة مورد',
    ],
    [
      'l13',
      'AL FAISAL STEEL PRODUCTS COMPANY',
      ENBD,
      'حوالة مورد',
      'AWSATW262322OA',
      972152.5,
      '2026-09-15',
      '2027-02-03',
      'حوالة مورد',
    ],
    [
      'l14',
      'وقاء',
      'البنك السعودي الفرنسي',
      'تمويل',
      '',
      213420065e-2,
      '2026-09-24',
      '2026-11-30',
      'تمويل مستخلص رقم 3 لسوسة القصيم',
    ],
  ].map(([e, t, s, o, r, c, a, i, n]) => ({
    id: e,
    beneficiary: t,
    bank: s,
    type: o,
    ref: r,
    amount: c,
    issueDate: a,
    dueDate: i,
    purpose: n,
    statusMode: 'auto',
    notes: '',
  })),
  nf = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }),
  money = (e) => nf.format(Number(e) || 0),
  compact = (e, t) => {
    const s = Math.abs(e);
    return s >= 1e6
      ? (e / 1e6).toFixed(2) + (t === 'en' ? 'M' : ' م')
      : s >= 1e3
        ? (e / 1e3).toFixed(1) + (t === 'en' ? 'K' : ' ألف')
        : money(e);
  },
  num = (e) => {
    const t = parseFloat(String(e != null ? e : '').replace(/,/g, ''));
    return isFinite(t) ? t : 0;
  },
  todayMidnight = () => {
    const e = new Date();
    return (e.setHours(0, 0, 0, 0), e);
  },
  parseDate = (e) => {
    if (!e) return null;
    const [t, s, o] = e.split('-').map(Number);
    return new Date(t, s - 1, o);
  },
  ymd = (e) =>
    `${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2, '0')}-${String(e.getDate()).padStart(2, '0')}`,
  daysUntil = (e) => {
    const t = parseDate(e);
    return t ? Math.round((t - todayMidnight()) / 864e5) : null;
  },
  accDate = (e) => e.balanceDate || (e.editedAt ? ymd(new Date(e.editedAt)) : ''),
  latestAccDate = (e) => e.map(accDate).filter(Boolean).sort().pop() || '',
  STALE_DAYS = 7,
  uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const STATUS = {
    critical: {
      ar: 'حرج',
      en: 'Critical',
      cls: 'bg-crit/12 text-crit ring-crit/30',
      dot: 'bg-crit',
    },
    near: {
      ar: 'قريب الانتهاء',
      en: 'Expiring soon',
      cls: 'bg-warn/12 text-warn ring-warn/30',
      dot: 'bg-warn',
    },
    active: {
      ar: 'ساري',
      en: 'Active',
      cls: 'bg-ok/12 text-ok ring-ok/30',
      dot: 'bg-ok',
    },
    paid: {
      ar: 'مسدد',
      en: 'Paid',
      cls: 'bg-muted/12 text-muted ring-muted/30',
      dot: 'bg-muted',
    },
    expired: {
      ar: 'منتهي',
      en: 'Expired',
      cls: 'bg-muted/12 text-muted ring-muted/30',
      dot: 'bg-muted',
    },
    cancelled: {
      ar: 'ملغى',
      en: 'Cancelled',
      cls: 'bg-muted/12 text-muted ring-muted/30',
      dot: 'bg-muted',
    },
    settled: {
      ar: 'مُصفّى',
      en: 'Settled',
      cls: 'bg-muted/12 text-muted ring-muted/30',
      dot: 'bg-muted',
    },
  },
  SEVERITY = {
    critical: 3,
    near: 2,
    active: 1,
    paid: 0,
  };

function autoStatus(e) {
  const t = daysUntil(e);
  return t === null ? 'active' : t < 15 ? 'critical' : t <= 45 ? 'near' : 'active';
}

const statusOf = (e) =>
    e.statusMode === 'paid' || lLinkG(e)
      ? 'paid'
      : e.statusMode && e.statusMode !== 'auto'
        ? e.statusMode
        : autoStatus(e.dueDate),
  G_MANUAL = {
    ملغى: 'cancelled',
    مُصفّى: 'settled',
    مصفى: 'settled',
    منتهي: 'expired',
    حرج: 'critical',
    'قريب الانتهاء': 'near',
    ساري: 'active',
  };

function gStatus(e) {
  if (!e.manualStatus && isFinancing(e.type) && gLinkL(e)) return 'settled';
  if (e.manualStatus) return G_MANUAL[e.manualStatus] || 'active';
  const t = daysUntil(e.expiryDate);
  return t === null ? 'active' : t < 0 ? 'expired' : t <= 30 ? 'critical' : t <= 90 ? 'near' : 'active';
}

const G_ACTIVE = ['active', 'near', 'critical'],
  isFinancing = (e) => /تمويل|حوالة|تورق/.test(e || ''),
  BANK_KEYS = [
    ['snb', /^snb\b|الأهل[يى]|ahli|ncb/i],
    ['bsf', /^franci|الفرنس[يى]|fransi/i],
    ['bilad', /^bilad|البلاد/i],
    ['enbd', /emirat|الإمارات/i],
    ['qatar', /qatar|قطر/i],
    ['riyad', /^riyad|الرياض/i],
  ],
  BANK_NAMES = {
    snb: {
      ar: 'البنك الأهلي السعودي',
      en: 'Saudi National Bank (SNB)',
    },
    bsf: {
      ar: 'البنك السعودي الفرنسي',
      en: 'Banque Saudi Fransi',
    },
    bilad: {
      ar: 'بنك البلاد',
      en: 'Bank Albilad',
    },
    enbd: {
      ar: 'بنك الإمارات دبي الوطني',
      en: 'Emirates NBD',
    },
    qatar: {
      ar: 'بنك قطر',
      en: 'Qatar Bank',
    },
    riyad: {
      ar: 'بنك الرياض',
      en: 'Riyad Bank',
    },
  },
  bankKey = (e) => {
    const t = String(e || '').trim(),
      s = BANK_KEYS.find(([, o]) => o.test(t));
    return s ? s[0] : 'x:' + t;
  },
  bankLabel = (e, t, s) => (BANK_NAMES[e] ? BANK_NAMES[e][t] : s || e.slice(2));

function parseCSV(e) {
  const t = [];
  let s = [],
    o = '',
    r = !1;
  e = e.replace(/^﻿/, '');
  for (let c = 0; c < e.length; c++) {
    const a = e[c];
    r
      ? a === '"'
        ? e[c + 1] === '"'
          ? ((o += '"'), c++)
          : (r = !1)
        : (o += a)
      : a === '"'
        ? (r = !0)
        : a === ','
          ? (s.push(o), (o = ''))
          : a ===
                `
` || a === '\r'
            ? (a === '\r' &&
                e[c + 1] ===
                  `
` &&
                c++,
              s.push(o),
              t.push(s),
              (s = []),
              (o = ''))
            : (o += a);
  }
  return (
    (o !== '' || s.length) && (s.push(o), t.push(s)),
    t.filter((c) => c.some((a) => String(a).trim() !== ''))
  );
}

function guaranteesFromCSV(e) {
  const t = parseCSV(e);
  if (t.length < 2) return null;
  const s = t[0].map((a) => a.trim()),
    o = (a, i) => {
      const n = s.findIndex((u) => a.test(u));
      return n >= 0 ? n : i;
    },
    r = {
      beneficiary: o(/المستفيدة|beneficiary/i, 0),
      type: o(/نوع|type/i, 1),
      number: o(/رقم|number/i, 2),
      bank: o(/^البنك$|^bank$/i, 3),
      amount: o(/^المبلغ$|^amount/i, 4),
      marginPct: o(/نسبة|%/, 5),
      marginAmount: o(/مبلغ الهامش|margin amount/i, 6),
      issueDate: o(/الإصدار|issue/i, 7),
      expiryDate: o(/ميلادي|expiry/i, 8),
      status: o(/الحالة|status/i, 10),
      cancelDate: o(/الإلغاء|cancel/i, 11),
      purpose: o(/الغرض|purpose/i, 12),
      notes: o(/ملاحظات|notes/i, 13),
    };
  if (!/المستفيدة|beneficiary/i.test(s[r.beneficiary] || '')) return null;
  const c = (a) => ((a = String(a || '').trim()), /^\d{4}-\d{2}-\d{2}$/.test(a) ? a : '');
  return t
    .slice(1)
    .map((a, i) => {
      const n = String(a[r.status] || '').trim();
      return {
        id: 'g' + String(i + 1).padStart(3, '0'),
        beneficiary: String(a[r.beneficiary] || '').trim(),
        type: String(a[r.type] || '').trim(),
        number: String(a[r.number] || '').trim(),
        bank: String(a[r.bank] || '').trim(),
        amount: num(a[r.amount]),
        marginPct: num(a[r.marginPct]),
        marginAmount: num(a[r.marginAmount]),
        issueDate: c(a[r.issueDate]),
        expiryDate: c(a[r.expiryDate]),
        cancelDate: c(a[r.cancelDate]),
        purpose: String(a[r.purpose] || '').trim(),
        notes: String(a[r.notes] || '').trim(),
        manualStatus: ['ملغى', 'مُصفّى', 'مصفى'].includes(n) ? n : null,
      };
    })
    .filter((a) => a.beneficiary || a.amount);
}

function loadPref(e, t) {
  try {
    return localStorage.getItem(e) || t;
  } catch {
    return t;
  }
}

function savePref(e, t) {
  try {
    localStorage.setItem(e, t);
  } catch {}
}

const ENTITY_META = {
    environment: {
      marker: 'قسم البيئة',
      layout: 'A',
      ar: 'مشاريع قسم البيئة',
      en: 'Environment Department',
      c: '#1f9d74',
    },
    water_authority: {
      marker: 'الهيئة السعودية للمياة',
      layout: 'A',
      ar: 'الهيئة السعودية للمياه (الصفا والسليل)',
      en: 'Saudi Water Authority (Safa & Sulayyil)',
      c: '#1f6fb2',
    },
    national_water: {
      marker: 'شركة المياة الوطنية',
      layout: 'B',
      ar: 'شركة المياه الوطنية',
      en: 'National Water Company',
      c: '#9c2029',
    },
    zakat: {
      marker: 'هيئة الزكاه',
      layout: 'B',
      ar: 'هيئة الزكاة والضريبة والجمارك',
      en: 'Zakat, Tax & Customs Authority',
      c: '#c9821e',
    },
  },
  PROJECT_EN = {
    'راس الخير': 'Ras Al Khair',
    مكه: 'Makkah',
    مبيدات: 'Pesticides (Mubaidat)',
    نجران: 'Najran',
    'هدى الشام': 'Huda Al Sham',
    المحاجر: 'Mahajer',
    'مختبر المدينة': 'Madinah Lab',
    'سوسة المدينة': 'Susa Madinah',
    'سوسة الرياض': 'Susa Riyadh',
    'مختبر امانة جدة': 'Jeddah Municipality Lab',
    تبوك: 'Tabuk',
    'حفر الباطن': 'Hafr Al-Batin',
    عرعر: 'Arar',
    'الشفا والفواز': 'Al Shifa & Al Fawaz',
    الصفا: 'Al Safa',
    السليل: 'Al Sulayyil',
    عفيف: 'Afif',
    جازان: 'Jazan',
    المندق: 'Al Mandaq',
  },
  STAGES = [
    [1, 'claims', 'تسجيل وتعديل مطالبة مالية', 'Register / amend financial claim'],
    [2, 'claims', 'ارفاق شهادة الانجاز', 'Attach completion certificate'],
    [3, 'claims', 'تدقيق مطالبة مالية', 'Financial claim audit'],
    [4, 'claims', 'اعتماد مطالبة مالية', 'Financial claim approval'],
    [5, 'disb', 'تسجيل وتعديل أمر صرف', 'Register / amend disbursement order'],
    [6, 'disb', 'أمر صرف معتمد', 'Disbursement order approved'],
    [7, 'pay', 'تسجيل وتعديل أمر دفع', 'Register / amend payment order'],
    [8, 'pay', 'أمر دفع معتمد', 'Payment order approved'],
    [9, 'pay', 'اعتماد وتسديد أمر دفع بوزارة المالية', 'Payment order approved & paid by MoF'],
    [10, 'collected', 'تم التحصيل', 'Collected'],
  ].map(([e, t, s, o]) => ({
    n: e,
    phase: t,
    ar: s,
    en: o,
  })),
  LAST_STEP = 9,
  COLLECTED_N = 10,
  STAGE_VERSION = 2,
  STAGE_BY_N = Object.fromEntries(STAGES.map((e) => [e.n, e])),
  OLD16_TO_NEW = {
    1: 1,
    2: 2,
    3: 3,
    4: 4,
    5: 4,
    6: 5,
    7: 5,
    8: 5,
    9: 5,
    10: 6,
    11: 7,
    12: 7,
    13: 7,
    14: 7,
    15: 7,
    16: 9,
    17: 10,
  },
  PHASES = {
    claims: {
      ar: 'المطالبات المالية',
      en: 'Financial claims',
      range: '1\u20134',
    },
    disb: {
      ar: 'أوامر الصرف',
      en: 'Disbursement orders',
      range: '5\u20136',
    },
    pay: {
      ar: 'أوامر الدفع',
      en: 'Payment orders',
      range: '7\u20139',
    },
  },
  STAGE_META = {
    claims: {
      ar: 'المطالبات المالية',
      en: 'Financial claims',
      dot: 'bg-guar',
      cls: 'bg-guar/12 text-guar ring-guar/30',
    },
    disb: {
      ar: 'أوامر الصرف',
      en: 'Disbursement orders',
      dot: 'bg-warn',
      cls: 'bg-warn/12 text-warn ring-warn/30',
    },
    pay: {
      ar: 'أوامر الدفع',
      en: 'Payment orders',
      dot: 'bg-ok',
      cls: 'bg-ok/12 text-ok ring-ok/30',
    },
    returned: {
      ar: 'معاد لحل الملاحظات',
      en: 'Returned for remarks',
      dot: 'bg-crit',
      cls: 'bg-crit/12 text-crit ring-crit/30',
    },
    stopped: {
      ar: 'متوقف لدى المالية',
      en: 'On hold at finance',
      dot: 'bg-crit',
      cls: 'bg-crit/12 text-crit ring-crit/30',
    },
    noaction: {
      ar: 'لم يتم أي إجراء',
      en: 'No action yet',
      dot: 'bg-muted',
      cls: 'bg-muted/12 text-muted ring-muted/30',
    },
    collected: {
      ar: 'تم التحصيل',
      en: 'Collected',
      dot: 'bg-ink/40',
      cls: 'bg-surface2 text-muted ring-line',
    },
    other: {
      ar: 'بدون مرحلة',
      en: 'No stage',
      dot: 'bg-muted',
      cls: 'bg-muted/12 text-muted ring-muted/30',
    },
  },
  normStage = (e) =>
    String(e || '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة(?=\s|$)/g, 'ه')
      .replace(/ى(?=\s|$)/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim(),
  stageKey = (e) =>
    normStage(e)
      .replace(/\/\s*تعديل/g, '')
      .replace(/ و /g, ' و')
      .split(' ')
      .map((t) =>
        t.startsWith('ال') && t.length > 3
          ? t.slice(2)
          : t.startsWith('وال') && t.length > 4
            ? 'و' + t.slice(3)
            : t,
      )
      .join(' '),
  STAGE_KEYS = STAGES.map((e) => [stageKey(e.ar), e]);

function stageInfo(e) {
  let t = +e.stageNo;
  if ((t && e.stageV !== STAGE_VERSION && (t = OLD16_TO_NEW[t] || 0), t && STAGE_BY_N[t]))
    return STAGE_BY_N[t];
  const s = normStage(e.stage);
  if (!s) return null;
  const o = stageKey(s),
    r = STAGE_KEYS.find(([c]) => c === o);
  return r
    ? r[1]
    : s.includes('تم الصرف') ||
        s.includes('تم التحصيل') ||
        s.includes('محصل') ||
        s.includes('استلام المبلغ')
      ? STAGE_BY_N[COLLECTED_N]
      : s.includes('بانتظار الصرف')
        ? STAGE_BY_N[9]
        : s.includes('امر دفع') || s.includes('امر الدفع')
          ? s.includes('معتمد')
            ? STAGE_BY_N[8]
            : STAGE_BY_N[7]
          : s.includes('امر صرف') || s.includes('امر الصرف')
            ? s.includes('معتمد') && !s.includes('المراقب')
              ? STAGE_BY_N[6]
              : STAGE_BY_N[5]
            : s.includes('الموافقه على الفاتوره') || s.includes('مطالبه معتمده')
              ? STAGE_BY_N[4]
              : s.includes('شهاده الانجاز')
                ? STAGE_BY_N[2]
                : s.includes('تدقيق')
                  ? STAGE_BY_N[3]
                  : s === 'تم الرفع'
                    ? STAGE_BY_N[1]
                    : null;
}

function bucketOf(e) {
  const t = stageInfo(e);
  if (t) return t.phase;
  const s = normStage(e.stage);
  return s
    ? s.includes('اعادته') || s.includes('اعاده') || s.includes('ارجاع')
      ? 'returned'
      : s.includes('متوقف')
        ? 'stopped'
        : s.includes('لم يتم')
          ? 'noaction'
          : 'other'
    : 'other';
}

const stageBucket = (e) =>
  bucketOf({
    stage: e,
  });

function stageLabel(e, t) {
  const s = stageInfo(e);
  if (s) return s.n <= LAST_STEP ? `${s.n}/${LAST_STEP} \xB7 ${s[t]}` : s[t];
  const o = bucketOf(e);
  return t === 'en' || !e.stage ? STAGE_META[o][t] : e.stage;
}

const projName = (e, t) => (t === 'en' && PROJECT_EN[String(e || '').trim()]) || e,
  entName = (e, t) => (ENTITY_META[e] ? ENTITY_META[e][t] : e);

function cellToISO(e) {
  if (e == null || e === '')
    return {
      none: !0,
    };
  if (e instanceof Date)
    return {
      iso: ymd(new Date(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate())),
    };
  if (typeof e == 'number') {
    const o = new Date(Math.round((e - 25569) * 86400) * 1e3);
    return {
      iso: ymd(new Date(o.getUTCFullYear(), o.getUTCMonth(), o.getUTCDate())),
    };
  }
  const t = String(e).trim();
  if (/^[ـ\-—_.\s]*$/.test(t))
    return {
      none: !0,
    };
  let s = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (s) {
    let [, o, r, c] = s;
    c.length === 2 && (c = '20' + c);
    const a = +c,
      i = +r,
      n = +o;
    if (i >= 1 && i <= 12 && n >= 1 && n <= 31)
      return {
        iso: ymd(new Date(a, i - 1, n)),
      };
  }
  return (
    (s = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)),
    s
      ? {
          iso: ymd(new Date(+s[1], +s[2] - 1, +s[3])),
        }
      : {
          raw: t,
        }
  );
}

const cellText = (e) =>
  e == null
    ? ''
    : typeof e == 'number' && e > 3e4 && e < 6e4
      ? cellToISO(e).iso || String(e)
      : String(e).trim();

function parseInvoicesWorkbook(e) {
  const t = XLSX.read(e, {
      type: 'array',
    }),
    s = t.Sheets[t.SheetNames[0]],
    o = XLSX.utils.sheet_to_json(s, {
      header: 1,
      defval: null,
      raw: !0,
    }),
    r = [];
  (o.forEach((i, n) => {
    const u = (i || []).filter((d) => typeof d == 'string').join(' | ');
    Object.keys(ENTITY_META).forEach((d) => {
      u.includes(ENTITY_META[d].marker) &&
        r.push({
          key: d,
          titleRow: n,
          layout: ENTITY_META[d].layout,
        });
    });
  }),
    r.sort((i, n) => i.titleRow - n.titleRow));
  const c = [];
  r.forEach((i, n) => {
    const u = n + 1 < r.length ? r[n + 1].titleRow : o.length;
    for (let d = i.titleRow + 2; d < u; d++) {
      const b = o[d] || [],
        S = b[1];
      if (!S || String(S).trim() === 'المجموع') continue;
      const h = i.layout === 'A',
        $ = b[9],
        T = h ? b[8] : b[6];
      if ($ == null && T == null) continue;
      const L = h
        ? cellToISO(b[14])
        : {
            none: !0,
          };
      c.push({
        id: 'i' + String(c.length + 1).padStart(4, '0'),
        entity: i.key,
        project: String(S).trim(),
        claimNo: cellText(b[3]),
        orderRef: h ? cellText(b[4]) : '',
        paymentOrderNo: h ? cellText(b[5]) : '',
        period: h ? cellText(b[7]) : '',
        mostakhlasNo: cellText(T),
        amount: num($),
        status: cellText(b[10]),
        stage: cellText(b[11]),
        expectedDate: L.iso || '',
        expectedRaw: L.raw || '',
        daysNote: h ? cellText(b[15]) : '',
      });
    }
  });
  const a = {
    total: null,
    awaiting: null,
    underApproval: null,
  };
  return (
    o.forEach((i) => {
      var d, b, S;
      const n = (i || []).filter((h) => typeof h == 'string').join(' | '),
        u = () => (i || []).find((h, $) => $ > 2 && typeof h == 'number');
      (n.includes('إجمالي المستخلصات') && (a.total = (d = u()) != null ? d : null),
        n.includes('إجمالي المنتظر للصرف') && (a.awaiting = (b = u()) != null ? b : null),
        n.includes('مستخلصات تحت الموافقات') && (a.underApproval = (S = u()) != null ? S : null));
    }),
    {
      items: c,
      summary: a,
    }
  );
}

function invTotals(e) {
  const t = e.filter((a) => bucketOf(a) !== 'collected'),
    s = (a) => a.reduce((i, n) => i + num(n.amount), 0),
    o = s(t),
    r = (a) => s(t.filter((i) => bucketOf(i) === a)),
    c = r('pay');
  return {
    total: o,
    awaiting: c,
    claims: r('claims'),
    disb: r('disb'),
    pay: c,
    under: o - c,
    count: t.length,
    projects: new Set(t.map((a) => a.project)).size,
    collected: s(e) - o,
  };
}

const STAGE_OPTIONS = [
    'بإنتظار الصرف',
    'اعتماد المراقب المالي على امر الصرف',
    'تمت الموافقه على الفاتورة',
    'تم الرفع',
    'تمت اعادته الى مقدم الطلب لحل الملاحظات',
    'متوقف لدى المالية - المدفوعات',
    'لم يتم اي اجراء',
    'تم الصرف',
  ],
  G_TYPES = ['نهائي', 'ابتدائي', 'دفعة مقدمة', 'اعتماد مستندي', 'صيانة'];

const financeTypes = new Map([
  ['تمويل', 'Financing'],
  ['تمويل تورق', 'Tawarruq financing'],
  ['تمويل مستخلصات', 'Payment certificate financing'],
  ['حوالة مورد', 'Supplier transfer'],
  ['نهائي', 'Performance guarantee'],
  ['ابتدائي', 'Bid bond'],
  ['إبتدائي', 'Bid bond'],
  ['دفعة مقدمة', 'Advance payment guarantee'],
  ['اعتماد مستندي', 'Letter of credit'],
  ['صيانة', 'Maintenance guarantee'],
]);

export function financeTypeLabel(value, language) {
  return language === 'en' ? financeTypes.get(String(value ?? '').trim()) ?? value : value;
}

let G_ASSETS = null;

function gAssets() {
  return (
    G_ASSETS ||
      (G_ASSETS =
        window.claude && window.claude.use
          ? Promise.resolve(window.claude.use('assets')).catch(() => null)
          : Promise.resolve(null)),
    G_ASSETS
  );
}

function attUrl(a) {
  return a ? a.url || (a.id ? '/_blob/' + a.id : '') : '';
}

const BANK_LOGOS = {
    snb: '/brand/bank-logos-1.png',
    bsf: '/brand/bank-logos-2.png',
    riyad: '/brand/bank-logos-3.png',
    bilad: '/brand/bank-logos-4.png',
    qatar: '/brand/bank-logos-5.png',
    enbd: '/brand/bank-logos-6.png',
  },
  MAT_ORDER = ['snb', 'bsf', 'riyad', 'bilad', 'qatar', 'enbd'],
  MAT_TXT = {
    ar: {
      title: 'لوحة الاستحقاقات حسب البنك',
      sub: 'المديونيات والتمويلات وانتهاء الضمانات لكل بنك، مرتبة من الأقرب استحقاقاً. تتحدث تلقائياً من بيانات اللوحة.',
      all: 'الكل',
      liab: 'مديونيات وتمويلات',
      guar: 'ضمانات',
      period: 'الفترة',
      pAll: 'كل الفترات',
      d: (n) => `${n} يوماً`,
      search: 'بحث بالمستفيد أو المرجع أو الغرض',
      kTotal: 'إجمالي الاستحقاقات',
      kOver: 'متأخرة أو حرجة',
      k30: 'خلال 30 يوماً',
      kNext: 'أقرب استحقاق',
      items: (n) => `${n} بند`,
      none: 'لا توجد استحقاقات ضمن الفلتر الحالي',
      kLiab: 'مديونية',
      kGuar: 'ضمان',
      nearest: 'الأقرب',
      showAll: 'كل البنوك',
      months: 'التوزيع خلال 6 أشهر',
      overdueAmt: 'متأخر',
      bankEmpty: 'لا استحقاقات لهذا البنك',
      print: 'تحميل PDF',
      thDate: 'تاريخ الاستحقاق',
      thLeft: 'المتبقي',
      thKind: 'النوع',
      thBen: 'المستفيد / الغرض',
      thRef: 'المرجع',
      thAmt: 'المبلغ',
      thSt: 'الحالة',
      sumL: 'مديونيات',
      sumG: 'ضمانات',
    },
    en: {
      title: 'Maturities by bank',
      sub: 'Liabilities, financing and guarantee expiries for each bank, nearest first. Updates automatically from the dashboard data.',
      all: 'All',
      liab: 'Liabilities & financing',
      guar: 'Guarantees',
      period: 'Period',
      pAll: 'All periods',
      d: (n) => `${n} days`,
      search: 'Search beneficiary, reference or purpose',
      kTotal: 'Total maturities',
      kOver: 'Overdue or critical',
      k30: 'Within 30 days',
      kNext: 'Next maturity',
      items: (n) => `${n} items`,
      none: 'No maturities match the current filter',
      kLiab: 'Liability',
      kGuar: 'Guarantee',
      nearest: 'Next',
      showAll: 'All banks',
      months: 'Next 6 months',
      overdueAmt: 'Overdue',
      bankEmpty: 'No maturities for this bank',
      print: 'Download PDF',
      thDate: 'Due date',
      thLeft: 'Time left',
      thKind: 'Type',
      thBen: 'Beneficiary / purpose',
      thRef: 'Reference',
      thAmt: 'Amount',
      thSt: 'Status',
      sumL: 'Liabilities',
      sumG: 'Guarantees',
    },
  };

const ENT_LOGOS = {
  environment: {
    f: '/brand/ent-logos-7.png',
    m: '/brand/ent-logos-8.png',
  },
  water_authority: {
    f: '/brand/ent-logos-9.png',
    m: '/brand/ent-logos-10.png',
  },
  national_water: {
    f: '/brand/ent-logos-11.png',
    m: '/brand/ent-logos-12.png',
    bg: '#0359a0',
  },
  zakat: {
    f: '/brand/ent-logos-13.png',
    m: '/brand/ent-logos-14.png',
  },
};

function projEnt(p, inv) {
  if (!p) return null;
  const o = `${p.owner || ''} ${p.name || ''}`;
  if (/الزكاة|zakat|zatca/i.test(o)) return 'zakat';
  if (/المياه الوطنية|national water|\bnwc\b/i.test(o)) return 'national_water';
  if (/الهيئة السعودية للمياه|swcc|\bswa\b|الصفا|السليل/i.test(o)) return 'water_authority';
  const S = new Set((p.invoiceProjects || []).map(normName)),
    x = (inv || []).find((b) => S.has(normName(b.project)) && b.entity);
  return x ? x.entity : /البيئة/.test(o) ? 'environment' : null;
}

const DEPTS = ['env', 'prj', 'om'],
  DEPT_META = {
    env: {
      ar: 'البيئة',
      en: 'Environment',
    },
    prj: {
      ar: 'المشاريع',
      en: 'Projects',
    },
    om: {
      ar: 'التشغيل والصيانة',
      en: 'O&M',
    },
  };

function deptName(k, l) {
  return k && DEPT_META[k]
    ? DEPT_META[k][l === 'en' ? 'en' : 'ar']
    : l === 'en'
      ? 'Unclassified'
      : 'غير مصنف';
}

function deptNeeded(t) {
  return !isFinancing(t) && !/اعتماد/.test(t || '');
}

function suggestDept(s) {
  s = String(s || '');
  if (!s.trim()) return '';
  if (
    /مختبر|[اآ]فات|مكافحة|سوسة|تشجير|مشتل|الغطاء|بيئ|الأثر|نفايات|مرادم|مرمى|نواقل|حشرات|زراع|مبيدات|التربة|السلامة الغذائية|البيطري|المناخ|الرصد والتفتيش/.test(
      s,
    )
  )
    return 'env';
  if (
    /تنفيذ|توسعة|تصميم|تأهيل|تاهيل|تطوير شبكة|[اإ]نشاء|تحويل تشغيل|performance|تحسين محطات|استبدال|أعمال محطة|توريد وتركيب|الإنارة|الطرق/i.test(
      s,
    )
  )
    return 'prj';
  if (/تشغيل|صيانة|محطة|محطات|تحضير|التناضح|تصريف|تنقية/.test(s)) return 'om';
  return '';
}

function tnPad(n) {
  return String(n).padStart(2, '0');
}

function tnGroup(s, n) {
  s = String(s || '').trim();
  n = String(n || '').trim();
  if (/إلغاء|الغاء/.test(s)) return 'cancel';
  if (/الترسية على|ترسية على/.test(s)) return 'lost';
  if (/ترسية|الترسية/.test(s)) return 'award';
  if (/فتح|فحص|تقييم|اعتماد|إعتماد/.test(s)) return 'eval';
  if (/الغاء|إلغاء/.test(n)) return 'cancel';
  if (/ترسي[ةت].{0,15}عل|رفض/.test(n)) return 'lost';
  if (/سيتم/.test(s) || !s || s === '-') return 'new';
  if (/تم تقديم|تم التقديم/.test(s)) return 'eval';
  return 'new';
}

function parseTenderBook(XL, buf) {
  const wb = XL.read(buf, {
    type: 'array',
  });
  let best = null;
  for (const sn of wb.SheetNames) {
    const ws = wb.Sheets[sn],
      A = XL.utils.sheet_to_json(ws, {
        header: 1,
        raw: !0,
        defval: null,
      });
    for (let i = 0; i < Math.min(A.length, 15); i++) {
      const H = (A[i] || []).map((x) => String(x == null ? '' : x).trim());
      if (!H.some((x) => /[اإ]سم المنافسة/.test(x))) continue;
      const col = (...res) => {
          for (const re of res) {
            const k = H.findIndex((x) => re.test(x));
            if (k >= 0) return k;
          }
          return -1;
        },
        c = {
          no: col(/^#$|^م$/),
          name: col(/[اإ]سم المنافسة/),
          owner: col(/الجهة/),
          ref: col(/الرقم المرجعي/),
          tno: col(/رقم المنافسة/),
          value: col(/القيمة الفعلية/, /بعد التخفيض/, /قيمة العطاء/, /قيمة العرض/),
          bond: col(/قيمة الضمان/, /الضمان ال[اإ]بتدائي/),
          bank: col(/البنك/),
          date: col(/تاريخ تقديم/, /آخر موعد/),
          status: col(/حالة المنافسة/),
          notes: col(/ملاحظات/),
        },
        rows = [],
        nv = (x) => {
          if (typeof x === 'number') return x;
          const s = String(x == null ? '' : x)
            .replace(/,/g, '')
            .trim();
          return /^\d+(\.\d+)?$/.test(s) ? +s : null;
        };
      for (let r = i + 1; r < A.length; r++) {
        const R = A[r] || [],
          g = (k) => (k >= 0 ? R[k] : null),
          name = String(g(c.name) || '').trim();
        if (!name) continue;
        let dRaw = g(c.date),
          deadline = '',
          submitted = !0;
        if (typeof dRaw === 'number' && dRaw > 20000) {
          const p = XL.SSF.parse_date_code(dRaw);
          deadline =
            p.d <= 12 ? `${p.y}-${tnPad(p.d)}-${tnPad(p.m)}` : `${p.y}-${tnPad(p.m)}-${tnPad(p.d)}`;
        } else {
          const s = String(dRaw || '').trim(),
            m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
          m
            ? (deadline = `${m[3]}-${tnPad(m[2])}-${tnPad(m[1])}`)
            : /لم يتم التقديم/.test(s) && (submitted = !1);
        }
        const st = String(g(c.status) || '').trim(),
          no = String(g(c.notes) || '').trim(),
          bv = g(c.bond),
          bn = nv(bv);
        rows.push({
          no: nv(g(c.no)) || rows.length + 1,
          name,
          owner: String(g(c.owner) || '').trim(),
          ref: String(g(c.ref) || g(c.tno) || '').trim(),
          value: nv(g(c.value)) || 0,
          bond: bn != null ? bn : String(bv == null ? '' : bv).trim(),
          bank: String(g(c.bank) || '').trim(),
          deadline,
          submitted,
          status: st,
          notes: no,
          group: tnGroup(st, no),
        });
      }
      (!best || rows.length > best.rows.length) &&
        (best = {
          sheet: sn,
          rows,
        });
      break;
    }
  }
  return best;
}

function tnNorm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^؀-ۿa-z0-9 ]/g, ' ');
}

const TN_STOP = new Set([
  'منطقه',
  'محافظه',
  'مشروع',
  'تشغيل',
  'صيانه',
  'وصيانه',
  'لمشروع',
  'اعمال',
  'شركه',
  'the',
  'and',
]);

function tnTokens(s) {
  return new Set(
    tnNorm(s)
      .split(/\s+/)
      .map((w) => w.replace(/^(ال|وال|بال|لل)/, ''))
      .filter((w) => w.length > 2 && !TN_STOP.has(w)),
  );
}

function tnAutoLink(rows, guars, taken) {
  taken = taken || new Set();
  const bid = guars.filter((g) => /ابتدائي|إبتدائي/.test(g.type || ''));
  return rows.map((t) => {
    if (t.bondNo || typeof t.bond !== 'number') return t;
    const A = tnTokens(t.owner + ' ' + t.name);
    let best = null,
      bs = 0;
    bid.forEach((g) => {
      if (taken.has(g.id) || Math.abs(num(g.amount) - t.bond) >= 1) return;
      const B = tnTokens((g.beneficiary || '') + ' ' + (g.purpose || ''));
      let s = 0;
      (A.forEach((w) => B.has(w) && s++), s > bs && ((bs = s), (best = g)));
    });
    return best
      ? (taken.add(best.id),
        {
          ...t,
          bondNo: best.number || '',
          bondId: best.id,
        })
      : t;
  });
}

const TG = {
    new: {
      ar: 'جديدة',
      en: 'New',
      c: 'tn-g-new',
    },
    eval: {
      ar: 'فحص وتقييم',
      en: 'Under evaluation',
      c: 'tn-g-eval',
    },
    award: {
      ar: 'مرحلة الترسية',
      en: 'Awarding',
      c: 'tn-g-award',
    },
    lost: {
      ar: 'ترسية على منافس / مستبعد',
      en: 'Lost / excluded',
      c: 'tn-g-lost',
    },
    cancel: {
      ar: 'ملغاة',
      en: 'Cancelled',
      c: 'tn-g-cancel',
    },
  },
  TG_ORDER = ['new', 'eval', 'award', 'lost', 'cancel'],
  TN_OPEN = ['new', 'eval', 'award'];

const RC_FIELDS = [
    'beneficiary',
    'type',
    'number',
    'bank',
    'amount',
    'marginPct',
    'marginAmount',
    'issueDate',
    'expiryDate',
    'manualStatus',
    'cancelDate',
    'purpose',
  ],
  rcNorm = (e, t) =>
    ['amount', 'marginPct', 'marginAmount'].includes(e)
      ? Math.round(num(t) * 100) / 100
      : e === 'bank'
        ? bankKey(t)
        : String(t != null ? t : '')
            .replace(/\s+/g, ' ')
            .trim(),
  REC_FIELDS_COPY = [
    'beneficiary',
    'type',
    'number',
    'bank',
    'amount',
    'marginPct',
    'marginAmount',
    'issueDate',
    'expiryDate',
    'hijriExpiry',
    'purpose',
    'notes',
    'manualStatus',
    'cancelDate',
  ],
  copyReg = (e, t) => {
    const s = {
      id: t,
    };
    return (
      REC_FIELDS_COPY.forEach((o) => {
        var r;
        s[o] = (r = e[o]) != null ? r : o === 'manualStatus' ? null : '';
      }),
      s
    );
  };

function reconcile(e, t) {
  const s = new Set(),
    o = new Map(e.map((n) => [n.id, n])),
    r = [],
    c = (n, u) => {
      const d = u(n);
      return (d && e.find((b) => !s.has(b.id) && u(b) === d)) || null;
    },
    a = [
      (n) =>
        rcNorm('number', n.number)
          ? rcNorm('number', n.number).toLowerCase() + '|' + bankKey(n.bank)
          : null,
      (n) => bankKey(n.bank) + '|' + rcNorm('amount', n.amount) + '|' + (n.expiryDate || ''),
      (n) => bankKey(n.bank) + '|' + rcNorm('amount', n.amount),
    ];
  t.forEach((n) => {
    let u = o.get(n.id);
    u && s.has(u.id) && (u = null);
    for (let d = 0; !u && d < a.length; d++) u = c(n, a[d]);
    (u && s.add(u.id),
      r.push({
        r: n,
        d: u,
      }));
  });
  const i = [];
  return (
    r.forEach(({ r: n, d: u }) => {
      if (!u) {
        i.push({
          kind: 'onlyReg',
          r: n,
        });
        return;
      }
      const d = RC_FIELDS.filter((b) => rcNorm(b, n[b]) !== rcNorm(b, u[b]));
      d.length &&
        i.push({
          kind: 'changed',
          r: n,
          d: u,
          diffs: d,
        });
    }),
    e.forEach((n) => {
      s.has(n.id) ||
        i.push({
          kind: 'onlyDash',
          d: n,
        });
    }),
    i
  );
}

const normName = (e) =>
  String(e || '')
    .replace(/\s+/g, ' ')
    .trim();

function projectStats(e, t) {
  const s = new Set((e.invoiceProjects || []).map(normName)),
    o = t.filter((b) => s.has(normName(b.project))),
    r = (b) => b.reduce((S, h) => S + num(h.amount), 0),
    c = r(o.filter((b) => bucketOf(b) === 'collected')),
    a = r(o.filter((b) => bucketOf(b) !== 'collected')),
    i = num(e.totalValue),
    n = c,
    u = i - n,
    d = i - n - a;
  return {
    list: o,
    collInv: c,
    collected: n,
    billed: a,
    residual: u,
    notBilled: d,
    total: i,
    execPct: i ? ((n + a) / i) * 100 : 0,
    collPct: i ? (n / i) * 100 : 0,
  };
}

function projectState(e, t) {
  return e.status
    ? e.status
    : t.total && t.residual <= 0.5
      ? 'finished'
      : e.startDate
        ? 'ongoing'
        : 'notStarted';
}

const PSTATE = {
  finished: {
    cls: 'bg-ok/12 text-ok ring-ok/30',
  },
  ongoing: {
    cls: 'bg-accent/12 text-accent ring-accent/30',
  },
  notStarted: {
    cls: 'bg-muted/12 text-muted ring-muted/30',
  },
};

var LINK = {
  s: new Map(),
  p: new Map(),
};

function refKey(x) {
  return String(x || '')
    .replace(/\s+/g, '')
    .toUpperCase();
}

function amtKey(b, a, d) {
  return 'a:' + bankKey(b) + '|' + Math.round(num(a) * 100) + '|' + (d || '');
}

function gSettledSt(g) {
  const s = g && g.manualStatus && G_MANUAL[g.manualStatus];
  return s === 'settled' || s === 'cancelled' ? s : null;
}

function setLinks(G, L) {
  const s = new Map(),
    p = new Map();
  (G || []).forEach((g) => {
    if (!isFinancing(g.type) || !gSettledSt(g)) return;
    g.number && s.set('r:' + refKey(g.number), g);
    s.set(amtKey(g.bank, g.amount, g.issueDate), g);
  });
  (L || []).forEach((l) => {
    if (l.statusMode !== 'paid') return;
    l.ref && p.set('r:' + refKey(l.ref), l);
    p.set(amtKey(l.bank, l.amount, l.issueDate), l);
  });
  LINK = {
    s,
    p,
  };
}

function virtualLiabs(G, L) {
  const pool = [...(L || [])],
    out = [],
    take = (f) => {
      const i = pool.findIndex(f);
      return i < 0 ? null : pool.splice(i, 1)[0];
    };
  (G || [])
    .filter((g) => isFinancing(g.type))
    .sort((a, b) => (b.number ? 1 : 0) - (a.number ? 1 : 0))
    .forEach((g) => {
      const rk = refKey(g.number),
        bk = bankKey(g.bank),
        am = num(g.amount),
        near = (l) => bankKey(l.bank) === bk && Math.abs(num(l.amount) - am) < 1;
      if (
        (rk && take((l) => refKey(l.ref) === rk)) ||
        take((l) => near(l) && (l.issueDate || '') === (g.issueDate || '')) ||
        take(near) ||
        (g.issueDate &&
          g.expiryDate &&
          take(
            (l) =>
              bankKey(l.bank) === bk &&
              (l.issueDate || '') === g.issueDate &&
              (l.dueDate || '') === g.expiryDate,
          ))
      )
        return;
      if (gSettledSt(g) || !am) return;
      out.push({
        id: 'fg-' + g.id,
        beneficiary: g.beneficiary || '',
        bank: g.bank || '',
        type: String(g.type || '').trim(),
        ref: g.number || '',
        amount: am,
        issueDate: g.issueDate || '',
        dueDate: g.expiryDate || '',
        purpose: g.purpose || '',
        statusMode: 'auto',
        notes: g.notes || '',
        virtual: !0,
      });
    });
  return out;
}

function lLinkG(l) {
  if (!l) return null;
  return (
    (l.ref && LINK.s.get('r:' + refKey(l.ref))) ||
    LINK.s.get(amtKey(l.bank, l.amount, l.issueDate)) ||
    null
  );
}

function gLinkL(g) {
  if (!g) return null;
  return (
    (g.number && LINK.p.get('r:' + refKey(g.number))) ||
    LINK.p.get(amtKey(g.bank, g.amount, g.issueDate)) ||
    null
  );
}

function lPaidDate(l) {
  const g = lLinkG(l);
  return l.paidDate || (g && g.cancelDate) || '';
}

function paidRows(L, G) {
  const used = new Set(),
    rows = [];
  (L || []).forEach((l) => {
    if (statusOf(l) !== 'paid') return;
    const g = lLinkG(l);
    g && used.add(g.id);
    rows.push({
      id: 'l' + l.id,
      src: 'liab',
      l,
      g,
      ben: l.beneficiary || '',
      bank: l.bank || '',
      type: l.type || '',
      ref: l.ref || (g && g.number) || '',
      amount: num(l.amount),
      issueDate: l.issueDate || '',
      dueDate: l.dueDate || '',
      paidDate: l.paidDate || (g && g.cancelDate) || '',
      how: l.statusMode === 'paid' ? (g ? 'both' : 'liab') : 'guar',
      purpose: l.purpose || '',
      notes: l.notes || '',
    });
  });
  (G || []).forEach((g) => {
    if (!isFinancing(g.type) || used.has(g.id) || gLinkL(g)) return;
    const s = gSettledSt(g);
    if (!s) return;
    rows.push({
      id: 'g' + g.id,
      src: 'guar',
      g,
      ben: g.beneficiary || '',
      bank: g.bank || '',
      type: g.type || '',
      ref: g.number || '',
      amount: num(g.amount),
      issueDate: g.issueDate || '',
      dueDate: g.expiryDate || '',
      paidDate: g.cancelDate || '',
      how: s === 'cancelled' ? 'gcancel' : 'guar',
      purpose: g.purpose || '',
      notes: g.notes || '',
    });
  });
  return rows.sort((a, b) =>
    String(b.paidDate || b.dueDate).localeCompare(String(a.paidDate || a.dueDate)),
  );
}

const pdEarly = (r) => {
  const a = parseDate(r.dueDate),
    b = parseDate(r.paidDate);
  return a && b ? Math.round((a - b) / 864e5) : '';
};

const X_PAID = [
  {
    h: 'pdPaid',
    v: (r) => r.paidDate,
  },
  {
    h: 'thBen',
    v: (r) => r.ben,
  },
  {
    h: 'thBank',
    v: (r, l) => bankLabel(bankKey(r.bank), l, r.bank),
  },
  {
    h: 'thType',
    v: (r) => r.type,
  },
  {
    h: 'thRef',
    v: (r) => r.ref,
  },
  {
    h: 'thAmount',
    v: (r) => r.amount,
    sum: 1,
  },
  {
    h: 'thIssue',
    v: (r) => r.issueDate,
  },
  {
    h: 'thDue',
    v: (r) => r.dueDate,
  },
  {
    h: 'pdEarly',
    v: (r) => pdEarly(r),
    nf: '0',
  },
  {
    h: 'pdHow',
    v: (r, l, t) => t('pd_' + r.how),
  },
  {
    h: 'thPurpose',
    v: (r) => r.purpose,
  },
  {
    h: 'fNotes',
    v: (r) => r.notes,
  },
];

export {
  BANK_LOGOS,
  BANK_NAMES,
  COLLECTED_N,
  DEPTS,
  DEPT_META,
  ENTITY_META,
  ENT_LOGOS,
  G_ACTIVE,
  G_TYPES,
  LAST_STEP,
  MAT_ORDER,
  MAT_TXT,
  PHASES,
  PSTATE,
  SAMPLE_ACCOUNTS,
  SAMPLE_LIABILITIES,
  SEVERITY,
  STAGES,
  STAGE_BY_N,
  STAGE_META,
  STAGE_OPTIONS,
  STAGE_VERSION,
  STALE_DAYS,
  STATUS,
  TG,
  TG_ORDER,
  TN_OPEN,
  X_PAID,
  accDate,
  attUrl,
  autoStatus,
  bankKey,
  bankLabel,
  bucketOf,
  compact,
  copyReg,
  daysUntil,
  deptName,
  deptNeeded,
  entName,
  gAssets,
  gStatus,
  guaranteesFromCSV,
  invTotals,
  isFinancing,
  lLinkG,
  lPaidDate,
  latestAccDate,
  loadPref,
  money,
  normName,
  num,
  paidRows,
  parseDate,
  parseInvoicesWorkbook,
  parseTenderBook,
  pdEarly,
  projEnt,
  projName,
  projectState,
  projectStats,
  reconcile,
  savePref,
  setLinks,
  stageInfo,
  stageLabel,
  statusOf,
  suggestDept,
  tnAutoLink,
  tnNorm,
  todayMidnight,
  uid,
  virtualLiabs,
  ymd,
};
