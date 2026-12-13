import { useEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, FormEvent, ReactNode } from 'react';
import { AlertCircle, Check, ChevronLeft, LoaderCircle, X } from 'lucide-react';
import { initials } from './model';

export function Button({kind = 'secondary', className = '', ...props}: ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: 'primary' | 'secondary' | 'quiet' | 'danger';
}) {
  return <button type="button" {...props} className={'p-button p-button-' + kind + ' ' + className} />;
}

export function IconButton({ label, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <Button kind="quiet" {...props} className={'p-icon ' + (props.className ?? '')} aria-label={label} title={label}>{children}</Button>;
}
export function Badge({ tone = 'neutral', children }: { tone?: string; children: ReactNode }) {
  return <span className={'p-badge tone-' + tone}>{children}</span>;
}
export function Avatar({ name, index = 0, size = '' }: { name: string; index?: number; size?: 'sm' | 'lg' | '' }) {
  return <span aria-hidden="true" className={'p-avatar avatar-' + (index % 5) + ' avatar-' + size}>{initials(name)}</span>;
}
export function Panel({ children, title, action, className = '' }: { children: ReactNode; title?: string; action?: ReactNode; className?: string }) {
  return <section className={'p-panel ' + className}>{title && <div className="p-panel-head"><h2>{title}</h2>{action}</div>}{children}</section>;
}
export function PageHead({title, detail, children, parent}: {title: string; detail?: string; children?: ReactNode; parent?: ReactNode}) {
  return <header className="p-page-head"><div>{parent && <div className="p-breadcrumb">{parent}<ChevronLeft size={13} aria-hidden="true" /></div>}
    <h1 tabIndex={-1}>{title}</h1>{detail && <p>{detail}</p>}</div>{children && <div className="p-actions">{children}</div>}</header>;
}
export function Empty({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  return <div className="p-empty"><p>{title}</p>{detail && <small>{detail}</small>}{action}</div>;
}
export function ErrorLine({message}: {message?: string}) {
  return message ? <p role="alert" className="p-error"><AlertCircle size={17} aria-hidden="true" />{message}</p> : null;
}
export function Dialog({ title, children, close, wide = false, drawer = false }: {
  title: string; children: ReactNode; close: () => void; wide?: boolean; drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const prior = document.activeElement;
    dialog?.showModal();
    return () => { dialog?.close(); if (prior instanceof HTMLElement && prior.isConnected) prior.focus(); };
  }, []);
  return <dialog ref={ref} aria-label={title} className={'p-dialog ' + (wide ? 'p-dialog-wide ' : '') + (drawer ? 'p-drawer' : '')}
    onCancel={event => { event.preventDefault(); close(); }}>
    <header><h2>{title}</h2><IconButton label="إغلاق" onClick={close}><X size={20} aria-hidden="true" /></IconButton></header>
    <div className="p-dialog-body">{children}</div>
  </dialog>;
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="p-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
export function Submit({ busy, children }: { busy: boolean; children: ReactNode }) {
  return <Button type="submit" kind="primary" disabled={busy}>{busy && <LoaderCircle className="p-spin" size={17} aria-hidden="true" />}{children}</Button>;
}
export function SuccessMark() { return <span className="p-success-mark"><Check size={24} aria-hidden="true" /></span>; }
export function values(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  return (key: string) => String(data.get(key) ?? '');
}

export function useTask() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  async function perform<T>(operation: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
    if (inFlight.current) return { ok: false };
    inFlight.current = true; setBusy(true); setMessage('');
    try {
      return { ok: true, value: await operation() };
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'تعذّر إتمام الإجراء. حاول مرة أخرى.');
      return { ok: false };
    } finally { inFlight.current = false; setBusy(false); }
  }
  return { perform, message, busy };
}
