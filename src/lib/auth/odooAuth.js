import { OdooApiError, getOdooConfig } from '@/lib/odoo/client';

const PROCUREMENT_KEYWORDS = [
  'procurement',
  'purchase',
  'purchasing',
  'supply chain',
  'مشتريات',
  'المشتريات',
  'التوريد',
];

const FINANCE_KEYWORDS = [
  'finance',
  'financial',
  'account',
  'accounting',
  'accounts',
  'treasury',
  'مالية',
  'المالية',
  'حسابات',
  'الحسابات',
  'المحاسبة',
];

function matchesAny(text, keywords) {
  const lower = String(text || '').toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

async function rpc(url, timeoutMs, service, method, args) {
  const response = await fetch(`${url}/jsonrpc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'call',
      params: { service, method, args },
      id: Date.now(),
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new OdooApiError(`Odoo HTTP ${response.status}`, response.status);
  }

  const data = await response.json();
  if (data.error) {
    throw new OdooApiError(
      data.error.data?.message || data.error.message || 'Odoo RPC error',
      502,
    );
  }
  return data.result;
}

const TEST_USERS = {
  'procurement@washnah.test': {
    password: 'test1234',
    uid: 9001,
    name: 'Demo Procurement Employee',
    department: 'Procurement',
    module: 'procurement',
  },
  'finance@washnah.test': {
    password: 'test1234',
    uid: 9002,
    name: 'Demo Finance Employee',
    department: 'Finance',
    module: 'finance',
  },
  'sales@washnah.test': {
    password: 'test1234',
    uid: 9003,
    name: 'Demo Sales Employee',
    department: 'Sales',
    module: null,
  },
};

/**
 * Authenticate a user against Odoo 17 using their own login & password/API key,
 * then resolve their department from `hr.employee` (or Odoo groups as fallback).
 */
export async function authenticateOdooEmployee(login, password) {
  const testEnabled =
    process.env.ENABLE_TEST_AUTH === 'true' ||
    (process.env.NODE_ENV !== 'production' && process.env.ENABLE_TEST_AUTH !== 'false');

  if (testEnabled) {
    const demo = TEST_USERS[String(login || '').trim().toLowerCase()];
    if (demo) {
      if (password !== demo.password) {
        throw new OdooApiError(
          'Invalid username or password. · اسم المستخدم أو كلمة المرور غير صحيحة.',
          401,
        );
      }
      if (!demo.module) {
        throw new OdooApiError(
          `Login failed: Your department (${demo.department}) is not authorized. Only Procurement and Finance employees can access this portal. · فشل تسجيل الدخول: قسمك غير مخوّل، يسمح فقط لموظفي المشتريات والمالية.`,
          403,
        );
      }
      return {
        uid: demo.uid,
        name: demo.name,
        login,
        department: demo.department,
        module: demo.module,
      };
    }
  }

  const config = getOdooConfig();

  const uid = await rpc(config.url, config.timeoutMs, 'common', 'authenticate', [
    config.db,
    login,
    password,
    {},
  ]);

  if (!uid) {
    throw new OdooApiError(
      'Invalid Odoo username or password. · اسم المستخدم أو كلمة المرور غير صحيحة.',
      401,
    );
  }

  const execAs = (model, method, args = [], kwargs = {}) =>
    rpc(config.url, config.timeoutMs, 'object', 'execute_kw', [
      config.db,
      uid,
      password,
      model,
      method,
      args,
      kwargs,
    ]);

  // Read user profile
  const users = await execAs(
    'res.users',
    'search_read',
    [[['id', '=', uid]]],
    { fields: ['name', 'login', 'groups_id'], limit: 1 },
  ).catch(() => []);
  const user = users[0] || { name: login, login, groups_id: [] };

  // Try reading hr.employee department (requires HR app installed)
  let departmentName = '';
  let jobTitle = '';
  const employees = await execAs(
    'hr.employee',
    'search_read',
    [[['user_id', '=', uid]]],
    { fields: ['name', 'department_id', 'job_title'], limit: 1 },
  ).catch(() => []);

  if (employees[0]) {
    const emp = employees[0];
    departmentName = Array.isArray(emp.department_id) ? String(emp.department_id[1] || '') : '';
    jobTitle = emp.job_title || '';
  }

  let targetModule = null;
  if (matchesAny(departmentName, PROCUREMENT_KEYWORDS)) {
    targetModule = 'procurement';
  } else if (matchesAny(departmentName, FINANCE_KEYWORDS)) {
    targetModule = 'finance';
  }

  // Fallback to job title if department_id wasn't set
  if (!targetModule && jobTitle) {
    if (matchesAny(jobTitle, PROCUREMENT_KEYWORDS)) targetModule = 'procurement';
    else if (matchesAny(jobTitle, FINANCE_KEYWORDS)) targetModule = 'finance';
  }

  // Fallback to Odoo security group names if no HR department matched
  if (!targetModule && Array.isArray(user.groups_id) && user.groups_id.length > 0) {
    const groups = await execAs(
      'res.groups',
      'search_read',
      [[['id', 'in', user.groups_id]]],
      { fields: ['full_name', 'name'], limit: 200 },
    ).catch(() => []);

    const groupText = groups.map((g) => g.full_name || g.name || '').join(' | ');
    const isProc = /\b(purchase|purchasing|procurement)\b/i.test(groupText);
    const isFin = /\b(accounting|invoicing|accountant|finance|billing)\b/i.test(groupText);

    if (isProc && !isFin) targetModule = 'procurement';
    else if (isFin && !isProc) targetModule = 'finance';
  }

  if (!targetModule) {
    const deptLabel = departmentName ? ` (${departmentName})` : '';
    throw new OdooApiError(
      `Login failed: Your department${deptLabel} is not authorized. Only Procurement and Finance employees can access this portal. · فشل تسجيل الدخول: قسمك غير مخوّل، يسمح فقط لموظفي المشتريات والمالية.`,
      403,
    );
  }

  return {
    uid,
    name: employees[0]?.name || user.name || login,
    login: user.login || login,
    department: departmentName || (targetModule === 'procurement' ? 'Procurement' : 'Finance'),
    module: targetModule,
  };
}
