import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import './styles.css';

import { StrictMode, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import type { StaffSession } from '@dental/shared';
import { getSession, login, logout, SessionError } from './session-api';

type Screen =
  | { type: 'loading' }
  | { type: 'unavailable' }
  | { type: 'sign-in' }
  | { type: 'signed-in'; session: StaffSession };

function ClinicAccess() {
  const [screen, setScreen] = useState<Screen>({ type: 'loading' });
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusAfterAction = useRef(false);

  useEffect(() => {
    const abort = new AbortController();
    void getSession(abort.signal).then((session) => {
      if (abort.signal.aborted) return;
      setScreen(session ? { type: 'signed-in', session } : { type: 'sign-in' });
    }).catch(() => {
      if (!abort.signal.aborted) setScreen({ type: 'unavailable' });
    });
    return () => abort.abort();
  }, [refresh]);

  useEffect(() => {
    if (focusAfterAction.current && screen.type !== 'loading') {
      focusAfterAction.current = false;
      heading.current?.focus();
    }
  }, [screen.type]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError(undefined);
    setBusy(true);
    try {
      const session = await login(String(fields.get('username')), String(fields.get('password')));
      focusAfterAction.current = true;
      setScreen({ type: 'signed-in', session });
    } catch (cause) {
      setError(cause instanceof SessionError ? cause.message : 'تعذّر تسجيل الدخول. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  }

  async function endSession(session: StaffSession) {
    setError(undefined);
    setBusy(true);
    try {
      await logout(session.csrfToken);
      focusAfterAction.current = true;
      setScreen({ type: 'sign-in' });
    } catch (cause) {
      if (cause instanceof SessionError && cause.code === 'UNAUTHENTICATED') {
        focusAfterAction.current = true;
        setScreen({ type: 'sign-in' });
      } else {
        setError('تعذّر تسجيل الخروج. حاول مرة أخرى.');
      }
    } finally {
      setBusy(false);
    }
  }

  const title = screen.type === 'signed-in' ? 'حساب الموظف' : 'تسجيل الدخول';

  return (
    <main className="access">
      <section className="access-panel" aria-labelledby="access-heading">
        <h1 id="access-heading" ref={heading} tabIndex={-1}>{title}</h1>
        {screen.type === 'loading' && <p role="status">جارٍ التحقق من الجلسة…</p>}
        {screen.type === 'unavailable' && (
          <div className="stack">
            <p role="alert">تعذّر الوصول إلى خدمة تسجيل الدخول.</p>
            <button type="button" onClick={() => {
              focusAfterAction.current = true;
              setScreen({ type: 'loading' });
              setRefresh((current) => current + 1);
            }}>إعادة المحاولة</button>
          </div>
        )}
        {screen.type === 'sign-in' && (
          <form className="stack" onSubmit={submit} aria-busy={busy}>
            <div className="field">
              <label htmlFor="username">اسم المستخدم</label>
              <input id="username" name="username" dir="ltr" autoComplete="username"
                autoCapitalize="none" spellCheck={false} maxLength={64} required />
            </div>
            <div className="field">
              <label htmlFor="password">كلمة المرور</label>
              <input id="password" name="password" dir="ltr" type="password"
                autoComplete="current-password" maxLength={256} required />
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}</button>
          </form>
        )}
        {screen.type === 'signed-in' && (
          <div className="stack">
            <dl className="account">
              <div><dt>الاسم</dt><dd>{screen.session.user.name}</dd></div>
              <div>
                <dt>الدور</dt>
                <dd>{screen.session.user.role === 'ADMIN' ? 'مسؤول النظام' : 'موظف الاستقبال'}</dd>
              </div>
            </dl>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="secondary" type="button" disabled={busy}
              onClick={() => { void endSession(screen.session); }}>
              {busy ? 'جارٍ تسجيل الخروج…' : 'تسجيل الخروج'}
            </button>
          </div>
        )}
        <p className="demo-notice">نسخة تجريبية لمركز الأسنان. استخدم بيانات وهمية فقط.</p>
      </section>
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Application root is missing.');
createRoot(root).render(<StrictMode><ClinicAccess /></StrictMode>);
