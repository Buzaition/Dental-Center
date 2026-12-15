import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { STORE_KEY } from './repository';
import type { Command, PrototypeService, Role, Snapshot } from './model';

type Prototype = { state: Snapshot; role: Role | null; route: string; go: (path: string, replace?: boolean) => void;
  signIn: (role: Role) => void; signOut: () => void; run: (command: Command) => Promise<string | undefined>; flash: (message: string) => void };
const Context = createContext<Prototype | null>(null);
const SESSION_KEY = 'dental-center:ui-prototype:role';
function storedRole() { try { const role = sessionStorage.getItem(SESSION_KEY); return role === 'admin' || role === 'reception' || role === 'doctor' ? role : null; } catch { return null; } }
function readRoute() { return location.pathname.replace(/\/$/, '') || '/'; }

export function PrototypeProvider({ children, service }: { children: ReactNode; service: PrototypeService & { refresh?(): void } }) {
  const state = useSyncExternalStore(service.subscribe, service.snapshot);
  const [route, setRoute] = useState(readRoute);
  const [role, setRole] = useState<Role | null>(storedRole);
  const [toast, setToast] = useState('');
  const timeout = useRef<number | undefined>(undefined);
  useEffect(() => {
    const pop = () => setRoute(readRoute());
    const data = (event: StorageEvent) => { if (event.key === STORE_KEY) service.refresh?.(); };
    window.addEventListener('popstate', pop); window.addEventListener('storage', data);
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('storage', data); window.clearTimeout(timeout.current); };
  }, [service]);
  const go = useCallback((path: string, replace = false) => {
    if (path !== location.pathname) {
      if (replace) history.replaceState(null, '', path);
      else history.pushState(null, '', path);
    }
    setRoute(readRoute());
    window.scrollTo({ top: 0 });
  }, []);
  function signIn(next: Role) {
    try { sessionStorage.setItem(SESSION_KEY, next); } catch { /* The current tab can still use its in-memory role. */ }
    setRole(next); go(next === 'doctor' ? '/doctor' : next === 'admin' ? '/admin/overview' : '/dashboard');
  }
  function signOut() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch { /* The current tab still signs out. */ }
    setRole(null); go('/staff/login');
  }
  function flash(message: string) {
    setToast(message); window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setToast(''), 4200);
  }
  async function run(command: Command) {
    await new Promise(resolve => window.setTimeout(resolve, 110));
    return service.run(role, command);
  }
  return <Context.Provider value={{state, role, route, go, signIn, signOut, run, flash}}>
    {children}
    {toast && <div className="p-toast"><span role="status"><CheckCircle2 size={19} aria-hidden="true" />{toast}</span>
      <button type="button" aria-label="إخفاء الإشعار" onClick={() => setToast('')}><X size={17} aria-hidden="true" /></button></div>}
  </Context.Provider>;
}
export function usePrototype() {
  const value = useContext(Context);
  if (!value) throw new Error('Prototype provider missing.');
  return value;
}

export function Link({ to, children, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const { go } = usePrototype();
  return <a href={to} {...props} onClick={event => {
    onClick?.(event);
    if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault(); go(to);
    }
  }}>{children}</a>;
}
