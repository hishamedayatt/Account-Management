import { useEffect, useId, useRef } from 'react';
import { FieldError, invalidField } from '@/components/FormErrors';

export function Dialog({ title, subtitle, description, close, closeLabel, children, wide, bare, maxWidth }) {
  const element = useRef(null);
  const id = useId();
  useEffect(() => {
    element.current.showModal();
  }, []);

  return (
    <dialog
      ref={element}
      aria-labelledby={id}
      className="modal procurement-dialog fade-in"
      style={wide || maxWidth ? { maxWidth: maxWidth || 960 } : undefined}
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
      }}
    >
      <header className="flex items-center justify-between gap-4 border-b p-5" style={{ borderColor: 'var(--line)' }}>
        <div>
          <h3 className="text-[18px] font-semibold" id={id}>{title}</h3>
          {description && <p className="mt-1 text-[12.5px]" style={{ color: 'var(--ink-3)' }}>{description}</p>}
        </div>
        {subtitle && <span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>{subtitle}</span>}
        {(!bare || closeLabel) && (
          <button className="btn btn-sm btn-ghost" type="button" onClick={close} aria-label={closeLabel || 'Close dialog'}>
            <span aria-hidden="true">✕</span>{closeLabel}
          </button>
        )}
      </header>
      {bare ? children : <div className="p-5">{children}</div>}
    </dialog>
  );
}

export function Input({ label, type = 'text', span, feedback, ...rest }) {
  const id = useId();
  return (
    <div className={`field min-w-0${span ? ' col-span-2' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} {...rest} {...invalidField(feedback, rest['aria-describedby'])} />
      <FieldError feedback={feedback} />
    </div>
  );
}

export function Select({ label, options, span, feedback, ...rest }) {
  const id = useId();
  return (
    <div className={`field min-w-0${span ? ' col-span-2' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <select id={id} {...rest} {...invalidField(feedback, rest['aria-describedby'])}>
        {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
      </select>
      <FieldError feedback={feedback} />
    </div>
  );
}

export function TextArea({ label, ...rest }) {
  const id = useId();
  return (
    <div className="field col-span-2 min-w-0">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={2} {...rest} />
    </div>
  );
}

