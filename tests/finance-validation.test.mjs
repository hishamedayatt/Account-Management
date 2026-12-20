import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { reviewBankLimits } from '../src/features/accounts/data/bankLimits.js';
import { fileURLToPath } from 'node:url';
import {
  accountForm, alertSettingsForm, bankKey, capsForm, financeProjectForm, followupContactsForm,
  guaranteeForm, invoiceForm, liabilityForm, tenderForm, validateFinanceRecord,
} from '../src/lib/financeRules.js';

const common = { bank: 'Bank', beneficiary: 'Client', amount: 100, issueDate: '2026-07-01' };
const loan = { ...common, dueDate: '2026-07-01' };
const guarantee = { ...common, dept: 'env', expiryDate: '2026-07-02' };
const emails = { to: ['user@example.test'], cc: [] };

test('independently deployed API and portal use identical finance rules', () => {
  const base = fileURLToPath(new URL('..', import.meta.url));
  const backend = process.env.PORTAL_BACKEND_DIR || resolve(base, '../washnah-backend');
  const read = dir => readFileSync(resolve(dir, 'src/lib/financeRules.js'), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(read(base), read(backend));
});

test('account balances support overdrafts and grouped decimals but holds cannot be negative', () => {
  const row = { bank: 'B', name: 'A', available: '-1,200.50', hold: '' };
  assert.deepEqual(accountForm.parse(row), { ...row, available: -1200.5, hold: 0 });
  for (const hold of [-1, '1,2', 'abc', '12xyz', Infinity, false]) {
    assert.equal(accountForm.safeParse({ ...row, hold }).success, false);
  }
});

test('dates must exist on the calendar and be in chronological order', () => {
  assert.ok(liabilityForm.safeParse(loan).success);
  for (const dueDate of ['', '2026-02-29', '2026-06-30']) {
    assert.equal(liabilityForm.safeParse({ ...loan, dueDate }).success, false);
  }
  assert.equal(liabilityForm.safeParse({ ...loan, paidDate: '2026-06-30' }).success, false);
  assert.equal(guaranteeForm.safeParse({ ...guarantee, expiryDate: '2026-06-30' }).success, false);
  assert.equal(guaranteeForm.safeParse({ ...guarantee, cancelDate: '2026-06-30' }).success, false);
  const project = { name: 'P', totalValue: 100, startDate: '2026-01-01' };
  assert.ok(financeProjectForm.safeParse(project).success);
  assert.equal(financeProjectForm.safeParse({ ...project, endDate: '2025-12-31' }).success, false);
});

test('guarantee margin, department and financing exceptions', () => {
  for (const marginPct of [0, 0.5, 100]) assert.ok(guaranteeForm.safeParse({ ...guarantee, marginPct }).success);
  for (const fields of [{ marginPct: 101 }, { marginPct: -1 }, { marginAmount: -1 }, { dept: '' }]) {
    assert.equal(guaranteeForm.safeParse({ ...guarantee, ...fields }).success, false);
  }
  assert.ok(guaranteeForm.safeParse({ ...common, type: 'تمويل' }).success);
});

test('bank limits cannot be negative or repeat the same bank', () => {
  const limit = { name: 'Bank', cap: 50 };
  assert.equal(capsForm.safeParse([{ ...limit, cap: -1 }]).success, false);
  assert.equal(capsForm.safeParse([limit, { ...limit, name: ' bank ' }]).success, false);
  assert.throws(() => validateFinanceRecord('meta', 'register', { caps: { SNB: 1, 'البنك الأهلي السعودي': 2 } }));
});

test('invoice and tender amounts, including stored tender bonds', () => {
  assert.equal(invoiceForm.safeParse({ project: 'P', amount: 0 }).success, false);
  assert.equal(invoiceForm.safeParse({ project: ' ', amount: 1 }).success, false);
  const tender = { name: 'T', owner: 'Owner' };
  assert.equal(tenderForm.safeParse({ ...tender, value: -1 }).success, false);
  assert.equal(tenderForm.safeParse({ ...tender, bondAmt: -1 }).success, false);
  for (const bond of [-1, '-1', '12abc']) {
    assert.throws(() => validateFinanceRecord('tenders', 'id', { ...tender, bond }));
  }
  for (const bond of [undefined, 0, 100, '', 'No bond needed', 'لا يحتاج لضمان']) {
    validateFinanceRecord('tenders', 'id', { ...tender, bond });
  }
});

test('recipient lists and alert timing are checked in the form and in stored settings', () => {
  assert.equal(followupContactsForm.safeParse({ ...emails, cc: ['bad'] }).success, false);
  assert.equal(alertSettingsForm.safeParse({ ...emails, to: [] }).success, false);
  for (const lead of [1, 90]) assert.ok(alertSettingsForm.safeParse({ ...emails, lead }).success);
  for (const lead of [0, 1.5, 91]) assert.equal(alertSettingsForm.safeParse({ ...emails, lead }).success, false);
  validateFinanceRecord('meta', 'alerts', { to: 'one@example.test, two@example.test', lead: 5 });
  assert.throws(() => validateFinanceRecord('meta', 'alerts', { to: 'bad' }));
  assert.throws(() => validateFinanceRecord('meta', 'followup', { contacts: { a: { cc: 'bad' } } }));
});

test('each supported bank has one key across portal labels in both languages', () => {
  const aliases = {
    snb: ['SNB', 'Saudi National Bank (SNB)', 'Saudi National Bank', 'البنك الأهلي السعودي', 'البنك الاهلي السعودي'],
    bsf: ['BSF', 'Banque Saudi Fransi', 'البنك السعودي الفرنسي'],
    bilad: ['Bilad', 'Bank Albilad', 'بنك البلاد'],
    enbd: ['ENBD', 'Emirates NBD', 'بنك الإمارات دبي الوطني'],
    qatar: ['Qatar', 'Qatar Bank', 'بنك قطر'],
    riyad: ['Riyad', 'Riyad Bank', 'بنك الرياض'],
  };
  for (const [key, names] of Object.entries(aliases)) {
    for (const name of names) assert.equal(bankKey(name), key);
    const rows = names.map(name => ({ name, cap: '١٠٠' }));
    assert.equal(capsForm.safeParse(rows).success, false);
  }
  assert.notEqual(bankKey('SNB2'), bankKey('SNB'));
  assert.ok(capsForm.safeParse([{ name: 'SNB', cap: 1 }, { name: 'BSF', cap: 2 }]).success);
  assert.throws(() => validateFinanceRecord('meta', 'register', { caps: { SNB: 1, 'Saudi National Bank (SNB)': 2 } }));
});

test('legacy aliases never double-count a limit or silently select a conflicting amount', () => {
  const caps = { SNB: 100, 'Saudi National Bank (SNB)': '١٠٠', BSF: 200, 'البنك السعودي الفرنسي': 300, Other: 50 };
  const review = reviewBankLimits({ caps, count: 3 });
  assert.deepEqual(review.meta, { caps: { SNB: 100, Other: 50 }, count: 3 });
  assert.deepEqual(review.duplicates.map(x => x.conflict), [false, true]);
  assert.equal(Object.keys(caps).length, 5);
});

test('Arabic digits and separators work in money, margins, bonds, limits and alert days', () => {
  assert.equal(accountForm.parse({bank:'B', name:'A', available:'١٢٬٣٤٥٫٥٠'}).available, 12345.5);
  assert.equal(accountForm.parse({bank:'B', name:'A', available:'−١٢٫٥'}).available, -12.5);
  assert.equal(invoiceForm.parse({project:'P', amount:'۱۲۳۴۵٫۵۰'}).amount, 12345.5);
  assert.equal(liabilityForm.parse({...loan, amount:'١٢٣٤٥٫٥٠'}).amount, 12345.5);
  assert.equal(guaranteeForm.parse({...guarantee, marginPct:'١٠٫٥'}).marginPct, 10.5);
  assert.equal(tenderForm.parse({name:'T',owner:'O',bondAmt:'١,٢٠٠.٥'}).bondAmt, 1200.5);
  assert.equal(financeProjectForm.parse({name:'P',totalValue:'١٢٣٤'}).totalValue, 1234);
  assert.equal(alertSettingsForm.parse({...emails,lead:'١٥'}).lead, 15);
  assert.deepEqual(validateFinanceRecord('meta', 'register', {caps: {SNB:'١٢٬٣٤٥٫٥٠'}}), {caps: {SNB:12345.5}});
  const row = { project:'مشروع ١٢', amount:'١٢٫٥٠', claimNo:'٠٠١٢' };
  assert.deepEqual(validateFinanceRecord('invoices','test',row), {...row, amount:12.5});
});

test('localization preserves sign, grouping, format and range restrictions', () => {
  for (const amount of ['١٢٬٣٤', '١٢٫٣٫٤', '١٢foo', '-١', '٠']) {
    assert.equal(invoiceForm.safeParse({project:'P',amount}).success, false);
  }
  assert.equal(alertSettingsForm.safeParse({...emails,lead:'٩١'}).success, false);
  assert.equal(guaranteeForm.safeParse({...guarantee, marginPct:'١٠١'}).success, false);
  assert.throws(() => validateFinanceRecord('tenders','t',{name:'T',owner:'O',bond:'١٠abc'}));
});
