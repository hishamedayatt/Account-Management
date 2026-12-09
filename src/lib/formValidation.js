import { z } from 'zod';
import { VALID_ROLES } from './auth/rbac';

export const requiredText = z.string({ error: 'required' }).trim().min(1, { error: 'required' });
export const validEmail = z.email({ error: 'email' });
export const optionalDate = z.union([z.iso.date(), z.literal('')], { error: 'date' }).nullish();

export function numberInput(schema, { empty, grouped = false } = {}) {
  return z.preprocess(value => {
    if (value == null || (typeof value === 'string' && !value.trim())) return empty;
    if (typeof value !== 'string') return value;
    const text = value.trim();
    const normalized = grouped && /^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/.test(text)
      ? text.replaceAll(',', '')
      : text;
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized) ? Number(normalized) : NaN;
  }, schema);
}

export const loginForm = z.object({
  username: requiredText,
  password: z.string({ error: 'required' }).min(1, { error: 'required' }),
});

export const addUserForm = loginForm.omit({ username: true }).extend({
  name: requiredText,
  department: requiredText,
  email: requiredText.toLowerCase().pipe(validEmail),
  password: loginForm.shape.password.refine(value => new TextEncoder().encode(value).length <= 72, { error: 'passwordSize' }),
  role: z.enum([...VALID_ROLES], { error: 'required' }),
});

export function jsonImportFile(limit) {
  return z.file().min(1, { error: 'The file is empty.' }).max(limit, { error: 'The file exceeds 10 MiB.' });
}
