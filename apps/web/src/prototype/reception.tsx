import { useState } from 'react';
import { Activity, ArrowLeft, Bell, CalendarDays, CheckCircle2, ChevronLeft, ClipboardList, Clock3, DoorOpen, Timer, UsersRound } from 'lucide-react';
import { AppointmentBadge, NewBooking, useDialogs } from './appointments';
import { DashboardSchedule, useCairoClock } from './calendar';
import { Link, usePrototype } from './context';
import { appointmentOrder, ar, dayAt, dayLabel, roomLabel, time, minutesAt } from './model';
import type { Appointment, Clinic } from './model';
import { Avatar, Badge, Button, Empty, ErrorLine, Panel, PageHead, useTask } from './ui';

function roomNumber(room: Clinic) { return ar(room.number); }
const waiting = (item: Appointment) => item.status === 'arrived' || item.status === 'called';

function QueuePreview({ items }: { items: Appointment[] }) {
  const {state} = usePrototype();
  const dialogs = useDialogs();
  return items.length ? <div className="p-compact-list">{items.slice(0, 4).map((item, i) => {
    const patient = state.patients.find(person => person.id === item.patientId);
    const room = state.clinics.find(roomItem => item.clinicId === roomItem.id);
    return <button key={item.id} type="button" onClick={() => dialogs.appointment(item.id)} className="p-compact-row">
      <Avatar name={patient?.name ?? ''} index={i} size="sm" /><span><strong>{patient?.name}</strong><small>{room?.name}</small></span>
      <AppointmentBadge item={item} />
    </button>;
  })}</div> : <Empty title="قائمة الانتظار فارغة." detail="يظهر المرضى بعد تسجيل الوصول." />;
}
function RoomPreview() {
  const {state} = usePrototype();
  return <ul className="p-compact-list p-room-preview">{state.clinics.map(room =>
    <li className="p-compact-row" key={room.id}><span className="p-room-icon"><DoorOpen size={16} aria-hidden="true" /></span><span>
      <strong>{room.short}</strong><small>غرفة {roomNumber(room)}</small></span><Badge tone={room.status}>{roomLabel[room.status]}</Badge></li>
  )}</ul>;
}
export function Dashboard() {
  const {state} = usePrototype();
  const now = useCairoClock();
  const today = dayAt(now);
  const appointments = state.appointments.filter(item => item.day === today && item.status !== 'cancelled' && item.status !== 'noShow');
  const queue = state.appointments.filter(waiting).sort((a,b) => (a.checkIn ?? 0) - (b.checkIn ?? 0));
  const cards = [
    { label: 'مواعيد اليوم', value: appointments.length, icon: CalendarDays, href: '/calendar', tone: 'main' },
    { label: 'طلبات قيد المراجعة', value: state.requests.filter(request => request.status === 'pending').length, icon: ClipboardList, href: '/requests', tone: 'amber' },
    { label: 'في قائمة الانتظار', value: queue.length, icon: UsersRound, href: '/queue', tone: 'blue' },
    { label: 'الغرف الجاهزة', value: state.clinics.filter(room => room.status === 'available').length, total: state.clinics.length, icon: DoorOpen, href: '/operations', tone: 'main' },
  ];
  return <>
    <PageHead title="لوحة الاستقبال" detail={dayLabel(today)}><Link to="/book" className="p-button p-button-secondary">نموذج طلب الحجز <ArrowLeft size={16} aria-hidden="true" /></Link><NewBooking /></PageHead>
    <section aria-label="ملخص الاستقبال" className="p-summary">
      {cards.map(({label,value,icon: Icon,href,tone,total}) => <Link key={href} to={href} className="p-summary-item">
        <span className={'p-summary-icon t-' + tone}><Icon size={19} aria-hidden="true" /></span>
        <div><span>{label}</span><strong>{ar(value)}{total && <small> / {ar(total)}</small>}</strong></div><ChevronLeft className="p-summary-arrow" size={15} aria-hidden="true" />
      </Link>)}
    </section>
    <div className="p-dashboard-grid"><div className="p-dashboard-calendar"><DashboardSchedule /></div><aside className="p-dashboard-side" aria-label="متابعة العمليات">
      <Panel title="قائمة الانتظار" action={<Link to="/queue" className="p-text-link">عرض الكل</Link>}><QueuePreview items={queue} /></Panel>
      <Panel title="حالة الغرف" action={<Link to="/operations" className="p-text-link">العمليات</Link>}><RoomPreview /></Panel>
    </aside></div>
  </>;
}

export function QueuePage() {
  const {state} = usePrototype();
  const dialogs = useDialogs();
  const [filter, setFilter] = useState('waiting');
  const now = useCairoClock();
  const eligible = state.appointments.filter(item => item.checkIn || item.status === 'inProgress');
  const rows = eligible.filter(item => filter === 'all' || (filter === 'waiting' ? waiting(item) : item.status === filter))
    .sort((a,b) => (a.checkIn ?? 0) - (b.checkIn ?? 0));
  return <>
    <PageHead title="قائمة الانتظار" detail="تابع ترتيب الوصول والنداء وبداية الجلسة."><Link className="p-button p-button-secondary" to="/operations"><Activity size={17} aria-hidden="true" /> حالة الغرف</Link></PageHead>
    <Panel>
      <div className="p-list-tools"><div className="p-segments" aria-label="حالة الانتظار">
        {[['waiting','بانتظار الخدمة'],['inProgress','جلسات جارية'],['completed','مكتملة'],['all','الكل']].map(([key,label]) =>
          <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key!)}>{label}</button>)}
      </div><span className="p-count">{ar(rows.length)} مرضى</span></div>
      {rows.length ? <div className="p-table-scroll"><table className="p-table"><thead><tr><th scope="col">المريض</th><th scope="col">الغرفة</th>
        <th scope="col">وقت الموعد</th><th scope="col">الانتظار</th><th scope="col">الحالة</th><th scope="col">الإجراء</th></tr></thead>
        <tbody>{rows.map((item,i) => {
          const person = state.patients.find(patient => patient.id === item.patientId);
          return <tr key={item.id}><td><span className="p-table-person"><Avatar name={person?.name ?? ''} index={i} />
            <span><strong>{person?.name}</strong><small dir="ltr">{item.patientId}</small></span></span></td>
            <td>{state.clinics.find(room => room.id === item.clinicId)?.name}</td><td><bdi>{time(item.start)}</bdi></td>
            <td>{waiting(item) && item.checkIn ? ar(Math.max(0, Math.floor((now.getTime() - item.checkIn) / 60000))) + ' د' : '—'}</td>
            <td><AppointmentBadge item={item} /></td><td><Button onClick={() => dialogs.appointment(item.id)}>{waiting(item) ? 'إدارة الوصول' : 'تفاصيل الموعد'}</Button></td></tr>;
        })}</tbody></table></div> : <Empty title="لا توجد حالات مطابقة." detail="سجّل الوصول من تفاصيل الموعد لإضافة المريض إلى قائمة الانتظار." action={<Link className="p-text-link" to="/calendar">فتح التقويم</Link>} />}
    </Panel></>;
}

function RoomCard({room, now}: {room: Clinic; now: Date}) {
  const {state, run, flash} = usePrototype();
  const dialogs = useDialogs();
  const task = useTask();
  const date = dayAt(now);
  const found = state.appointments.find(item => item.clinicId === room.id && item.status === 'inProgress');
  const current = found?.status === 'inProgress' ? found : undefined;
  const nextAppointments = state.appointments.filter(item => item.clinicId === room.id && item.day >= date && ['confirmed','arrived','called'].includes(item.status)).sort(appointmentOrder);
  const next = nextAppointments.find(item => item.day !== date || item.start >= minutesAt(now) || item.status !== 'confirmed');
  const waiters = nextAppointments.filter(waiting);
  const patient = state.patients.find(item => item.id === current?.patientId);
  const upcoming = state.patients.find(item => item.id === next?.patientId);
  const elapsed = current?.actualStart !== undefined ? Math.floor((now.getTime() - current.actualStart) / 60000) : 0;
  const remaining = room.readyAt ? Math.max(0, Math.ceil((room.readyAt - now.getTime()) / 60000)) : 0;
  async function ready() {
    const result = await task.perform(() => run({ type: 'ready', id: room.id }));
    if (result.ok) flash('تم تأكيد جاهزية الغرفة.');
  }
  return <Panel className="p-room-card">
    <div className="p-room-card-head"><span className="p-room-number">{roomNumber(room)}</span>
      <div><h2>{room.name}</h2><small>الغرفة {roomNumber(room)}</small></div><Badge tone={room.status}>{roomLabel[room.status]}</Badge></div>
    <div className="p-room-current">
      {current ? <><span className="p-micro">المريض الحالي</span><div className="p-person-line"><Avatar name={patient?.name ?? ''} /><strong>{patient?.name}</strong></div>
        <span className="p-room-timing"><Timer size={16} aria-hidden="true" /> {ar(elapsed)} دقيقة منذ البدء {elapsed > current.duration && <Badge tone="warning">تجاوز وقت الجلسة</Badge>}</span></> :
        <><span className="p-micro">المريض الحالي</span><strong>—</strong>
          {room.status === 'preparing' && <small>{remaining ? 'مدة التجهيز المتبقية ' + ar(remaining) + ' د' : 'مدة التجهيز انتهت. أكد جاهزية الغرفة.'}</small>}</>}
    </div>
    <div className="p-room-next"><div><span>الموعد التالي</span><strong>{upcoming?.name ?? 'لا يوجد موعد تالٍ'}</strong></div>
      {next && <bdi>{next.day === date ? '' : dayLabel(next.day,true) + ' · '}{time(next.start)}</bdi>}</div>
    <ErrorLine message={task.message} />
    <div className="p-actions">
      {room.status === 'preparing' ? <Button kind="primary" disabled={remaining > 0 || task.busy} onClick={ready}>تأكيد الجاهزية</Button> :
        current ? <Button onClick={() => dialogs.appointment(current.id)}>تفاصيل الجلسة</Button> :
          next ? <Button onClick={() => dialogs.appointment(next.id)}>الموعد التالي</Button> : <Link to="/calendar" className="p-text-link">فتح التقويم</Link>}
      {waiters.length > 0 && <Link to="/queue" className="p-text-link">{ar(waiters.length)} في الانتظار</Link>}
    </div>
  </Panel>;
}
export function Operations() {
  const { state } = usePrototype();
  const now = useCairoClock();
  return <>
    <PageHead title="عمليات العيادات" detail="إشغال الغرف وحالتها الفعلية خلال اليوم."><Link to="/queue" className="p-button p-button-secondary"><UsersRound size={17} aria-hidden="true" /> قائمة الانتظار</Link></PageHead>
    <div className="p-room-grid">{state.clinics.map(room => <RoomCard room={room} now={now} key={room.id} />)}</div>
  </>;
}

export function Notifications() {
  const {state, run, go} = usePrototype();
  const task = useTask();
  const unread = state.notices.filter(item => !item.read).length;
  return <>
    <PageHead title="الإشعارات" detail={ar(unread) + ' غير مقروءة'}>
      <Button disabled={unread === 0 || task.busy} onClick={() => void task.perform(() => run({type:'notice'}))}><CheckCircle2 size={17} aria-hidden="true" /> تعليم الكل كمقروء</Button>
    </PageHead>
    <Panel className="p-notices"><ErrorLine message={task.message} />
      {state.notices.length ? <ul>{state.notices.map(item => <li key={item.id} className={item.read ? '' : 'p-notice-unread'}>
        <div className="p-notice-icon"><Bell size={18} aria-hidden="true" /></div><div><h2>{item.title}</h2><p>{item.detail}</p><small>{dayLabel(dayAt(new Date(item.at)), true)} · <bdi>{time(minutesAt(new Date(item.at)))}</bdi></small></div>
        {!item.read && <Badge tone="inProgress">جديد</Badge>}<Button onClick={async () => {const result = await task.perform(() => run({ type:'notice', id:item.id })); if(result.ok) go(item.href);}}>فتح</Button>
      </li>)}</ul> : <Empty title="لا توجد إشعارات." />}
    </Panel>
  </>;
}

export function OperationsHint() {
  return <span className="p-muted"><Clock3 size={15} aria-hidden="true" /> يتم تأكيد الجاهزية يدويًا</span>;
}
