import { z } from 'zod';
import { VALID_ROLES } from './auth/rbac';

import { requiredText, validEmail } from './financeRules';
export { requiredText, validEmail, optionalDate, numberInput } from './financeRules';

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
