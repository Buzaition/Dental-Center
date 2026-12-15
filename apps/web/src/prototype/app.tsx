import { useEffect, useRef, useState } from 'react';
import {
  Activity, Bell, CalendarDays, ChevronDown, ChevronLeft, DoorOpen, Inbox, LayoutDashboard, ListOrdered, LogOut,
  Menu, PanelRightClose, Route, Search, Settings2, ShieldCheck, Stethoscope, UsersRound,
} from 'lucide-react';
import { AdminAlias, navigation } from './navigation';
import { PublicHome, Tracking, DoctorWorkspace, QueueDisplay, AdminOverview, WaitingList } from './v2';
import { AppointmentDialogs } from './appointments';
import { Brand, DemoSignIn, PublicBooking } from './auth-public';
import { Link, usePrototype } from './context';
import { ar, normal } from './model';
import { Avatar, Badge, Button, Dialog, Empty, IconButton, PageHead } from './ui';

const icons = { LayoutDashboard, CalendarDays, Inbox, UsersRound, Route, Activity, ListOrdered, Stethoscope, DoorOpen, Settings2 };
function active(path: string, route: string) { return route === path || route.startsWith(path + '/') || (route === '/' && path === '/dashboard'); }

function Nav({ collapse = false, onPick }: { collapse?: boolean; onPick?: () => void }) {
  const {role, route, state} = usePrototype();
  const pending = state.requests.filter(item => item.status === 'pending').length;
  return <nav aria-label="التنقل الرئيسي" className="p-nav">
    {navigation.filter(group => role === 'admin' || !group.admin).map(group => <div key={group.title} className="p-nav-group">
      <p>{group.title}</p>{group.links.map(item => {
        const Icon = icons[item.icon], selected = active(item.path, route);
        return <Link key={item.path} to={item.path} aria-current={selected ? 'page' : undefined} aria-label={collapse ? item.title : undefined}
          title={collapse ? item.title : undefined} className={selected ? 'p-nav-active' : ''} onClick={onPick}>
          <Icon size={19} strokeWidth={1.8} aria-hidden="true" /><span>{item.title}</span>
          {item.path === '/requests' && pending > 0 && <b aria-label={ar(pending) + ' قيد المراجعة'}>{ar(pending)}</b>}
        </Link>;
      })}</div>)}
  </nav>;
}
function SearchDialog({ close }: {close: () => void}) {
  const {state,role} = usePrototype();
  const [query, setQuery] = useState('');
  const q = normal(query);
  const people = q ? state.patients.filter(item => normal(item.name + ' ' + item.phone + ' ' + item.id).includes(q)).slice(0, 7) : [];
  const pages = navigation.filter(group => !group.admin || role === 'admin').flatMap(group => group.links)
    .filter(item => !q || normal(item.title).includes(q)).slice(0, q ? 5 : 4);
  return <Dialog title="البحث في مساحة العمل" close={close}><div className="p-search-dialog">
    <label className="p-query"><Search size={18} aria-hidden="true" /><input autoFocus type="search" aria-label="البحث في مساحة العمل" value={query}
      onChange={event => setQuery(event.target.value)} placeholder="اسم المريض أو رقم الملف أو اسم الصفحة" /></label>
    {!people.length && !pages.length && <Empty title="لا توجد نتائج مطابقة." />}
    {!!people.length && <div className="p-search-results"><h3>المرضى</h3>{people.map((item,i) =>
      <Link key={item.id} to={'/patients/' + item.id} onClick={close}><Avatar name={item.name} index={i} size="sm" /><span>{item.name}</span><small dir="ltr">{item.id}</small><ChevronLeft size={15} aria-hidden="true" /></Link>)}</div>}
    {!!pages.length && <div className="p-search-results"><h3>الصفحات</h3>{pages.map(item => <Link key={item.path} to={item.path} onClick={close}>
      <span>{item.title}</span><ChevronLeft size={15} aria-hidden="true" /></Link>)}</div>}
  </div></Dialog>;
}
function Workspace() {
  const {state,route,role,signOut} = usePrototype();
  const [collapsed, setCollapsed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const previous = useRef(route);
  const unread = state.notices.filter(item => !item.read).length;
  const display = role === 'admin' ? 'مدير المركز' : 'فريق الاستقبال';
  useEffect(() => {
    if (previous.current !== route) document.querySelector<HTMLElement>('#workspace-main h1')?.focus({ preventScroll:true });
    previous.current = route;
  }, [route]);
  useEffect(() => {
    function keys(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearch(true); }
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);
  const activeTitle = navigation.flatMap(group => group.links).find(item => active(item.path, route))?.title ?? 'مساحة العمل';
  return <div className={'p-workspace ' + (collapsed ? 'p-collapsed' : '')}>
    <a className="p-skip" href="#workspace-main">انتقل إلى المحتوى</a>
    <aside className="p-sidebar">
      <div className="p-sidebar-top"><Link to="/dashboard" aria-label="لوحة الاستقبال"><Brand short={collapsed} name={state.settings.centerName} /></Link>
        {!collapsed && <IconButton label="طي القائمة" onClick={() => setCollapsed(true)}><PanelRightClose size={17} aria-hidden="true" /></IconButton>}</div>
      {collapsed && <IconButton className="p-expand" label="توسيع القائمة" onClick={() => setCollapsed(false)}><PanelRightClose size={17} aria-hidden="true" /></IconButton>}
      <Nav collapse={collapsed} />
      <div className="p-sidebar-bottom"><span className="p-demo-small"><i aria-hidden="true" />عرض تجريبي</span>{!collapsed && <small>بيانات وهمية · هذا المتصفح</small>}</div>
    </aside>
    <div className="p-workspace-body">
      <header className="p-topbar">
        <div className="p-top-start">
          <IconButton className="p-mobile-menu" label="فتح قائمة التنقل" onClick={() => setMenu(true)}><Menu size={22} aria-hidden="true" /></IconButton>
          <span className="p-location">{activeTitle}</span>
        </div>
        <button type="button" className="p-global-search" aria-label="بحث شامل" aria-keyshortcuts="Control+k Meta+k" onClick={() => setSearch(true)}>
          <Search size={17} aria-hidden="true" /><span>ابحث عن مريض أو صفحة</span><kbd dir="ltr">Ctrl K</kbd>
        </button>
        <div className="p-top-end">
          <Badge tone="warning">عرض تجريبي</Badge>
          <Link to="/notifications" className="p-icon p-top-bell" aria-label={'الإشعارات' + (unread ? '، ' + ar(unread) + ' غير مقروءة' : '')}>
            <Bell size={20} aria-hidden="true" />{!!unread && <i aria-hidden="true" />}
          </Link>
          <details key={route} className="p-account-menu">
            <summary aria-label="قائمة الحساب"><Avatar name={display} /><span>{display}</span><ChevronDown size={14} aria-hidden="true" /></summary>
            <div><p>{display}<small>حساب عرض محلي</small></p>{role === 'admin' && <Link to="/admin/settings"><Settings2 size={16} aria-hidden="true" /> إعدادات الإدارة</Link>}
              <Button kind="quiet" onClick={signOut}><LogOut size={17} aria-hidden="true" /> خروج من العرض</Button></div>
          </details>
        </div>
      </header>
      <main id="workspace-main" tabIndex={-1} className="p-content"><WorkspacePage key={route} route={route} /></main>
    </div>
    {menu && <Dialog title="التنقل الرئيسي" close={() => setMenu(false)} drawer><Nav onPick={() => setMenu(false)} /></Dialog>}
    {search && <SearchDialog close={() => setSearch(false)} />}
  </div>;
}
function WorkspacePage({ route }: { route: string }) {
  const {role} = usePrototype();
  if (route.startsWith('/admin') && role !== 'admin') return <><PageHead title="صلاحية مدير العرض" />
    <Empty title="هذا القسم متاح لمدير العرض." action={<Link to="/dashboard" className="p-button p-button-primary"><ShieldCheck size={16} aria-hidden="true" /> لوحة الاستقبال</Link>} /></>;
  if (route === '/admin/overview') return <AdminOverview />;
  if (route === '/waiting-list') return <WaitingList />;
  return <AdminAlias route={route === '/reception' ? '/dashboard' : route} />;
}
export function PrototypeApp() {
  const {role,route} = usePrototype();
  if (route === '/') return <PublicHome />;
  if (route === '/book') return <PublicBooking />;
  if (route === '/track') return <Tracking />;
  if (route === '/display') return <QueueDisplay />;
  if (!role || route === '/login' || route === '/staff/login') return <DemoSignIn />;
  if (role === 'doctor' || (role === 'admin' && route === '/doctor')) return <DoctorWorkspace />;
  return <AppointmentDialogs><Workspace /></AppointmentDialogs>;
}
