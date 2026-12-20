'use client';

import { useCallback, useId, useState } from 'react';
import { CircleAlert } from 'lucide-react';

const messages = {
  required: ['Required.', 'هذا الحقل مطلوب.'],
  email: ['Enter a valid email address.', 'أدخل بريداً إلكترونياً صحيحاً.'],
  passwordSize: ['Use a password of at most 72 bytes.', 'يجب ألا تتجاوز كلمة المرور 72 بايت.'],
  number: ['Enter a valid number.', 'أدخل رقماً صحيحاً.'],
  positive: ['Enter a number greater than zero.', 'أدخل رقماً أكبر من صفر.'],
  nonnegative: ['Enter zero or a positive amount.', 'أدخل صفراً أو مبلغاً موجباً.'],
  percentage: ['Enter a percentage from 0 to 100.', 'أدخل نسبة من 0 إلى 100.'],
  dateOrder: ['This date cannot be earlier than the start or issue date.', 'لا يمكن أن يسبق هذا التاريخ تاريخ البدء أو الإصدار.'],
  duplicateBank: ['This bank already has a limit row.', 'يوجد صف لهذا البنك بالفعل.'],
  date: ['Enter a valid date.', 'أدخل تاريخاً صحيحاً.'],
  creditDays: ['Enter a whole number of zero or more days.', 'أدخل عدداً صحيحاً من الأيام لا يقل عن صفر.'],
  leadDays: ['Enter a whole number from 1 to 90.', 'أدخل عدداً صحيحاً من 1 إلى 90.'],
  purchaseOrder: ['Select an available purchase order.', 'اختر أمر شراء متاحاً.'],
  invalid: ['Check this value.', 'تحقق من هذه القيمة.'],
};

export function validationMessage(code, lang) {
  return (messages[code] ?? messages.invalid)[lang === 'ar' ? 1 : 0];
}

export function useFormValidation(schema, lang = 'en') {
  const [issues, setIssues] = useState([]);
  const formId = useId();
  const clear = useCallback(() => setIssues([]), []);

  function validate(values) {
    const result = schema.safeParse(values);
    setIssues(result.success ? [] : result.error.issues);
    return result.success ? result.data : null;
  }

  function feedback(name) {
    const errors = issues.filter(issue => {
      const path = issue.path.join('.');
      return path === name || path.startsWith(name + '.');
    });
    if (!errors.length) return null;
    return { id: formId + '-error-' + name, messages: [...new Set(errors.map(issue => issue.message))], lang };
  }

  return { feedback, validate, clear };
}

export function invalidField(feedback, description) {
  if (!feedback) return {};
  return { 'aria-invalid': true, 'aria-describedby': [description, feedback.id].filter(Boolean).join(' ') };
}

export function FieldError({ feedback }) {
  if (!feedback) return null;
  const { id, messages: errors, lang } = feedback;
  return (
    <span id={id} role="alert" className="form-field-error">
      <CircleAlert size={14} aria-hidden="true" />
      <span>{errors.map(message => {
        const [en, ar] = messages[message] ?? messages.invalid;
        return <span className="block" key={message}>
          {lang === 'both' ? <>{ar} <span lang="en" dir="ltr">{en}</span></> : lang === 'ar' ? ar : en}
        </span>;
      })}</span>
    </span>
  );
}
