import { z } from 'zod';
import { numberInput, optionalDate, requiredText, validEmail } from '@/lib/formValidation';
import { deptNeeded } from '../model';

const money = numberInput(z.number({ error: 'number' }), { empty: 0, grouped: true });
const positiveMoney = numberInput(z.number({ error: 'number' }).positive({ error: 'positive' }), { grouped: true });
const dueDate = requiredText.pipe(z.iso.date({ error: 'date' }));
const names = { beneficiary: requiredText, bank: requiredText };

export const accountForm = z.object({ bank: requiredText, name: requiredText, available: money, hold: money, balanceDate: optionalDate });
export const liabilityForm = z.object({ ...names, amount: positiveMoney, issueDate: optionalDate, dueDate });
export const invoiceForm = z.object({ project: requiredText, amount: positiveMoney, expectedDate: optionalDate });
export const guaranteeForm = z.object({
  ...names, amount: positiveMoney, marginPct: money, marginAmount: money,
  type: z.string().nullish(), dept: z.string().nullish(), issueDate: optionalDate, expiryDate: optionalDate, cancelDate: optionalDate,
}).refine(values => !deptNeeded(values.type) || Boolean(values.dept?.trim()), { path: ['dept'], error: 'required' });
export const capsForm = z.array(z.object({ name: requiredText, cap: money }));
export const tenderForm = z.object({
  name: requiredText, owner: requiredText, value: money, deadline: optionalDate, bondAmt: money,
});
export const financeProjectForm = z.object({
  name: requiredText, totalValue: positiveMoney, startDate: optionalDate, endDate: optionalDate,
});
export const followupContactsForm = z.object({
  to: z.array(validEmail, { error: 'email' }),
  cc: z.array(validEmail, { error: 'email' }),
});
export const alertSettingsForm = followupContactsForm.extend({
  to: followupContactsForm.shape.to.min(1, { error: 'required' }),
  lead: numberInput(z.int({ error: 'leadDays' }).min(1, { error: 'leadDays' }).max(90, { error: 'leadDays' }), { empty: 15 }),
});
