import { CalendarPage } from './calendar';
import { Clinics, Doctors, ResetPage, Settings } from './admin';
import { Dashboard, Notifications, Operations, QueuePage } from './reception';
import { CaseJourney, Cases, PatientProfile, Patients, Requests } from './records';
import { Link } from './context';
import { Empty } from './ui';

export const navigation = [
  { title:'الاستقبال',admin:false,links:[
    {path:'/dashboard',title:'لوحة الاستقبال',icon:'LayoutDashboard'},
    {path:'/calendar',title:'تقويم المواعيد',icon:'CalendarDays'},
    {path:'/requests',title:'طلبات الحجز',icon:'Inbox'},
    {path:'/patients',title:'دليل المرضى',icon:'UsersRound'},
    {path:'/cases',title:'حالات العلاج',icon:'Route'},
  ]},
  { title:'حركة العيادات',admin:false,links:[
    {path:'/operations',title:'عمليات العيادات',icon:'Activity'},
    {path:'/queue',title:'قائمة الانتظار',icon:'ListOrdered'},
    {path:'/waiting-list',title:'قائمة المواعيد البديلة',icon:'CalendarDays'},
    {path:'/display',title:'شاشة النداء',icon:'Activity'},
  ]},
  { title:'الإدارة',admin:true,links:[
    {path:'/admin/overview',title:'لوحة الإدارة',icon:'LayoutDashboard'},
    {path:'/doctor',title:'مساحة الطبيب',icon:'Stethoscope'},
    {path:'/admin/doctors',title:'الأطباء والجداول',icon:'Stethoscope'},
    {path:'/admin/clinics',title:'إدارة العيادات',icon:'DoorOpen'},
    {path:'/admin/settings',title:'إعدادات الإدارة',icon:'Settings2'},
  ]},
] as const;

export function AdminAlias({route}: {route: string}) {
  switch (route) {
    case '/':
    case '/dashboard': return <Dashboard />;
    case '/calendar': return <CalendarPage />;
    case '/requests': return <Requests />;
    case '/patients': return <Patients />;
    case '/cases': return <Cases />;
    case '/operations': return <Operations />;
    case '/queue': return <QueuePage />;
    case '/notifications': return <Notifications />;
    case '/admin/doctors': return <Doctors />;
    case '/admin/clinics': return <Clinics />;
    case '/admin':
    case '/admin/settings': return <Settings />;
    case '/admin/reset': return <ResetPage />;
    default:
      if (/^\/patients\/[\w-]+$/.test(route)) return <PatientProfile id={route.slice('/patients/'.length)} />;
      if (/^\/cases\/[\w-]+$/.test(route)) return <CaseJourney id={route.slice('/cases/'.length)} />;
      return <Empty title="الصفحة غير موجودة." action={<Link to="/dashboard" className="p-button p-button-primary">لوحة الاستقبال</Link>} />;
  }
}
