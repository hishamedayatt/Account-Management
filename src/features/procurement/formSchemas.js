import { z } from 'zod';
import { numberInput, optionalDate, requiredText, validEmail } from '@/lib/formValidation';
import { CURRENCIES, PAY_SLOTS, SH } from './model';

const optionalMoney = numberInput(z.number({ error: 'number' }).nullable(), { empty: null });
const creditDays = numberInput(z.int({ error: 'creditDays' }).nonnegative({ error: 'creditDays' }).nullable(), { empty: null });
const exchangeRate = numberInput(z.number({ error: 'number' }).positive({ error: 'positive' }));
const installments = Object.fromEntries(PAY_SLOTS.flatMap(slot => [
  [`p${slot}Amount`, optionalMoney],
  [`p${slot}Date`, optionalDate],
  [`p${slot}CreditDays`, creditDays],
]));

export const procurementProjectForm = z.object({ name: requiredText, code: z.string().trim() });
export const exchangeRatesForm = z.object({ USD: exchangeRate, EUR: exchangeRate, AED: exchangeRate });
export const purchaseOrderForm = z.object({
  projectId: requiredText,
  poNumber: requiredText,
  supplierName: requiredText,
  supplierEmail: z.string().trim().pipe(z.union([validEmail, z.literal('')], { error: 'email' })).optional(),
  currency: z.enum(Object.keys(CURRENCIES)),
  totalValue: optionalMoney,
  advance: optionalMoney,
  targetPrice: optionalMoney,
  achievedPrice: optionalMoney,
  poDate: optionalDate,
  advancePaymentDate: optionalDate,
  estimatedDeliveryDate: optionalDate,
  lastFollowupDate: optionalDate,
  ...installments,
});

export const shipmentForm = z.object({
  poId: requiredText,
  origin: z.enum(SH.origin.map(([value]) => value)),
  mode: z.enum(SH.mode.map(([value]) => value)),
  dispatchDate: optionalDate,
  eta: optionalDate,
});
