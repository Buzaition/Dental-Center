import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import {
  CalendarDays, ChevronLeft, ChevronRight, GripVertical, List, Maximize2, Minimize2, Plus, Rows3, Undo2,
} from 'lucide-react';
import { AppointmentBadge, NewBooking, useDialogs } from './appointments';
import { Link, usePrototype } from './context';
import { addDays, appointmentOrder, ar, dateRange, dayAt, dayDate, dayLabel, minutesAt, roomLabel, time, weekStart } from './model';
import type { Appointment, Day, Slot } from './model';
import { conflict } from './scheduling';
import { Badge, Button, Empty, ErrorLine, IconButton, Panel, PageHead, useTask } from './ui';

type Lane = { id: string; clinicId: string; day: Day; title: string; caption: string };
type Gesture = { mode: 'create' | 'move' | 'resize'; id?: string; lane: Lane; origin: number; x: number; y: number; moved: boolean; pointerId: number; grab: number };
type Target = { lane: Lane; slot: Slot; error?: string };
const vars = (values: Record<string, string | number>) => values as CSSProperties;
const active = (a: Appointment) => a.status !== 'cancelled' && a.status !== 'noShow';

export function useCairoClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const key = window.setInterval(() => setNow(new Date()), 15000); return () => window.clearInterval(key); }, []);
  return now;
}

function TimeGrid({ lanes, bookings, compact = false, dense = false, doctorId, onOpen, label }: {
  lanes: Lane[]; bookings: Appointment[]; compact?: boolean; dense?: boolean; doctorId?: string;
  onOpen?: ReactNode; label: string;
}) {
  const { state } = usePrototype();
  const dialogs = useDialogs();
  const now = useCairoClock();
  const [ghost, setGhost] = useState<Target>();
  const [hint, setHint] = useState('');
  const track = useRef<Gesture>(null);
  const {open, close, grid} = state.settings;
  const length = compact ? Math.min(close - open, 420) : close - open;
  const end = open + length;
  const scale = compact ? 0.73 : dense ? 0.64 : 0.93;
  const minute = (clientY: number, rect: DOMRect) => Math.max(open, Math.min(end - grid, Math.round((open + (clientY - rect.top) / scale) / grid) * grid));
  const availableDoctor = (lane: Lane, start: number, duration: number) => {
    const names = state.doctors.filter(doctor => doctor.clinicId === lane.clinicId && doctor.enabled && (!doctorId || doctor.id === doctorId));
    return names.find(doctor => !conflict(state, { day: lane.day, clinicId: lane.clinicId, start, duration, doctorId: doctor.id }, now))?.id ?? names[0]?.id ?? '';
  };
  const current = minutesAt(now), day = dayAt(now);
  const ticks = Array.from({ length: Math.ceil(length / 60) }, (_, n) => open + n * 60);

  function start(event: PointerEvent<HTMLElement>, lane: Lane, mode: Gesture['mode'], booking?: Appointment) {
    if (compact || event.button !== 0 || track.current || (event.pointerType === 'touch' && mode === 'create')) return;
    const laneElement = event.currentTarget.closest<HTMLElement>('[data-lane]');
    if (!laneElement) return;
    const origin = minute(event.clientY, laneElement.getBoundingClientRect());
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    track.current = { mode, pointerId: event.pointerId, id: booking?.id, lane, origin, x: event.clientX, y: event.clientY, moved: false,
      grab: booking && mode === 'move' ? Math.max(0, origin - booking.start) : 0 };
    setHint('');
  }
  function proposal(event: PointerEvent<HTMLElement>, drag: Gesture): Target | undefined {
    const point = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-lane]');
    const lane = lanes.find(item => item.id === point?.dataset.lane);
    if (!point || !lane) return;
    const computed = minute(event.clientY, point.getBoundingClientRect());
    const booking = bookings.find(item => item.id === drag.id);
    const room = state.clinics.find(item => item.id === lane.clinicId);
    let duration = booking?.duration ?? room?.duration ?? grid, startTime = computed;
    if (drag.mode === 'move') startTime = Math.max(open, computed - drag.grab);
    if (drag.mode === 'resize' && booking) {
      startTime = booking.start;
      duration = Math.max(grid, computed - startTime);
    }
    if (drag.mode === 'create' && drag.moved) {
      startTime = Math.min(computed, drag.origin);
      duration = Math.max(grid, Math.abs(computed - drag.origin));
    }
    const slot = { start: startTime, duration, day: lane.day, clinicId: lane.clinicId,
      doctorId: booking?.doctorId ?? availableDoctor(lane, startTime, duration) };
    const treatment = state.cases.find(item => item.id === booking?.caseId);
    const stage = treatment && booking ? { treatment, id: booking.stageId } : undefined;
    const error = drag.mode !== 'move' && lane.id !== drag.lane.id ? 'أكمل هذه العملية داخل نفس العمود.' :
      conflict(state, slot, now, { previous: booking, patientId: booking?.patientId, stage });
    return {lane, slot, error};
  }
  function pointerMove(event: PointerEvent<HTMLElement>) {
    const drag = track.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 6) drag.moved = true;
    if (drag.moved) setGhost(proposal(event, drag));
  }
  function finish(event: PointerEvent<HTMLElement>) {
    const drag = track.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    track.current = null; setGhost(undefined);
    const target = proposal(event, drag);
    if (!target) { if (drag.moved) setHint('أعد المحاولة داخل شبكة التقويم.'); return; }
    if (!drag.moved && drag.mode !== 'create') return;
    if (drag.moved && target.error) { setHint(target.error); return; }
    const booking = bookings.find(item => item.id === drag.id);
    dialogs.book({ slot: target.slot, appointment: booking });
  }
  function tapBlank(event: React.MouseEvent<HTMLElement>, lane: Lane) {
    if (compact || (event.nativeEvent as globalThis.PointerEvent).pointerType !== 'touch' || event.target !== event.currentTarget) return;
    const start = minute(event.clientY, event.currentTarget.getBoundingClientRect());
    const duration = state.clinics.find(item => item.id === lane.clinicId)?.duration ?? grid;
    dialogs.book({ slot: { day: lane.day, clinicId: lane.clinicId, start, duration, doctorId: availableDoctor(lane, start, duration) } });
  }

  return <div className={'p-time-grid ' + (compact ? 'compact' : '')}>
    {hint && <ErrorLine message={hint} />}
    <div className="p-grid-scroll" role="region" aria-label={label} tabIndex={0}>
      <div className="p-time-layout" style={vars({ '--lane-count': lanes.length, '--grid-height': length * scale + 'px', '--hour-size': scale * 60 + 'px' })}
        onPointerMove={pointerMove} onPointerUp={finish} onPointerCancel={() => { track.current = null; setGhost(undefined); }}>
        <div className="p-time-head"><div className="p-axis-head"><ClockGlyph /></div>{lanes.map(lane => {
          const room = state.clinics.find(item => item.id === lane.clinicId);
          return <div className="p-lane-head" key={lane.id}><div className="p-lane-title">
            <span>{lane.title}</span>{!compact && <IconButton label={'إضافة موعد • ' + lane.title} onClick={() => dialogs.book({ slot: { clinicId: lane.clinicId, day: lane.day } })}><Plus size={15} aria-hidden="true" /></IconButton>}</div>
            <small><i className={'p-dot dot-' + room?.status} aria-hidden="true" />{lane.caption}</small></div>;
        })}</div>
        <div className="p-time-body">
          <div className="p-axis" dir="ltr">{ticks.map(tick => <span key={tick} style={{ top: (tick - open) * scale }}>{time(tick)}</span>)}</div>
          {lanes.map(lane => {
            const visible = bookings.filter(item => item.day === lane.day && item.clinicId === lane.clinicId && active(item) &&
              item.start < end && item.start + item.duration > open && (!doctorId || doctorId === item.doctorId));
            const room = state.clinics.find(item => item.id === lane.clinicId);
            const shifts = state.doctors.filter(item => item.clinicId === lane.clinicId && (!doctorId || doctorId === item.id) &&
              item.enabled && item.shift.days.includes(dayDate(lane.day).getUTCDay()));
            const starts = shifts.map(item => item.shift.start);
            const ends = shifts.map(item => item.shift.end);
            const start = starts.length ? Math.min(...starts) : end, last = ends.length ? Math.max(...ends) : end;
            return <div className={'p-lane ' + (room?.status === 'closed' ? 'p-lane-closed' : '')} data-lane={lane.id} key={lane.id}
              onPointerDown={event => { if (event.target === event.currentTarget) startGesture(event, lane); }} onClick={event => tapBlank(event, lane)}>
              {!compact && <><div className="p-off-hours" style={{ height: Math.max(0, Math.min(start, end) - open) * scale }} />
                <div className="p-off-hours" style={{ top: Math.max(0, last - open) * scale, height: Math.max(0, end - last) * scale }} /></>}
              {visible.map(item => {
                const person = state.patients.find(patient => patient.id === item.patientId);
                const doctor = state.doctors.find(member => member.id === item.doctorId);
                const itemTop = (Math.max(open, item.start) - open) * scale;
                const itemHeight = Math.max(15, (Math.min(end, item.start + item.duration) - Math.max(open, item.start)) * scale);
                const bufferHeight = Math.min(item.buffer, Math.max(0, end - item.start - item.duration)) * scale;
                return <div key={item.id}>
                  {!compact && bufferHeight > 0 && <div className="p-slot-buffer" aria-label="وقت التجهيز" style={{top: itemTop + itemHeight, height: bufferHeight}} />}
                  <article className={'p-slot slot-' + item.status + (itemHeight < 28 ? ' p-slot-short' : '')} style={{top: itemTop, height: itemHeight}}
                    data-appointment={item.id}>
                    <button type="button" className="p-slot-body" onClick={() => dialogs.appointment(item.id)}
                      aria-label={(person?.name ?? 'الموعد') + ' • ' + time(item.start) + ' • ' + item.id}>
                      <strong>{person?.name}</strong><small><bdi>{time(item.start)}</bdi>{!compact && doctor ? ' · ' + doctor.name : ''}</small>
                    </button>
                    {!compact && item.status === 'confirmed' && <>
                      <button type="button" className="p-drag-handle" aria-label={'نقل موعد ' + person?.name} title="اسحب الموعد أو افتح نموذج التعديل"
                        onPointerDown={event => startGesture(event, lane, 'move', item)} onClick={event => { if (event.detail === 0) dialogs.book({appointment:item}); }}>
                        <GripVertical size={14} aria-hidden="true" />
                      </button>
                      <button type="button" className="p-resize-handle" aria-label={'تعديل مدة موعد ' + person?.name} title="اسحب لتعديل المدة"
                        onPointerDown={event => startGesture(event, lane, 'resize', item)} onClick={event => { if (event.detail === 0) dialogs.book({appointment:item}); }} />
                    </>}
                  </article>
                </div>;
              })}
              {current >= open && current < end && lane.day === day && <div className="p-now" aria-label={'الوقت الآن ' + time(current)} style={{top: (current - open) * scale}}>
                {lane.id === lanes[0]?.id && <span dir="ltr">{time(current)}</span>}
              </div>}
              {ghost?.lane.id === lane.id && <div role="status" className={'p-ghost ' + (ghost.error ? 'p-ghost-bad' : '')}
                style={{top:(ghost.slot.start - open) * scale, minHeight: ghost.slot.duration * scale}}>
                <bdi>{time(ghost.slot.start)}–{time(ghost.slot.start + ghost.slot.duration)}</bdi><span>{ghost.error ?? 'متاح'}</span></div>}
            </div>;
          })}
        </div>
      </div>
    </div>{onOpen}
  </div>;
  function startGesture(event: PointerEvent<HTMLElement>, lane: Lane, mode: Gesture['mode'] = 'create', booking?: Appointment) {
    start(event, lane, mode, booking);
  }
}
function ClockGlyph() { return <span aria-hidden="true">الوقت</span>; }

function MonthGrid({ day, onDay, clinicId, doctorId }: { day: Day; onDay: (day: Day) => void; clinicId?: string; doctorId?: string }) {
  const {state} = usePrototype();
  const first = day.slice(0, 7) + '-01';
  const dates = dateRange(weekStart(first), 42);
  const today = dayAt(new Date());
  return <div className="p-month" aria-label="ملخص الشهر">
    <div className="p-month-week">{['السبت','الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة'].map(item => <span key={item}>{item}</span>)}</div>
    <div className="p-month-days">{dates.map(date => {
      const items = state.appointments.filter(item => item.day === date && active(item) && (!clinicId || item.clinicId === clinicId) && (!doctorId || item.doctorId === doctorId));
      return <button type="button" key={date} aria-label={dayLabel(date) + ' • ' + ar(items.length) + ' مواعيد'}
        onClick={() => onDay(date)} className={(date.slice(0,7) === first.slice(0,7) ? '' : 'p-month-muted') + (date === today ? ' p-month-today' : '')}>
        <strong>{ar(Number(date.slice(-2)))}</strong>{items.length > 0 && <small>{ar(items.length)} موعد</small>}
      </button>;
    })}</div>
  </div>;
}
export function BookingAgenda({ items, narrow = false }: { items: Appointment[]; narrow?: boolean }) {
  const { state } = usePrototype();
  const dialogs = useDialogs();
  if (!items.length) return <Empty title="لا توجد مواعيد لهذه الفترة." detail="غيّر التاريخ أو عوامل التصفية." />;
  return <div className={'p-agenda ' + (narrow ? 'p-agenda-narrow' : '')}>
    {items.slice().sort(appointmentOrder).map(item => <button type="button" key={item.id} onClick={() => dialogs.appointment(item.id)}>
      <span><strong>{state.patients.find(patient => patient.id === item.patientId)?.name}</strong><small>{state.clinics.find(room => room.id === item.clinicId)?.name} · {dayLabel(item.day, true)}</small></span>
      <bdi>{time(item.start)}</bdi><AppointmentBadge item={item} /><ChevronLeft size={16} aria-hidden="true" />
    </button>)}
  </div>;
}

export function DashboardSchedule() {
  const { state } = usePrototype();
  const day = dayAt(new Date());
  return <Panel title="جدول العيادات اليوم" action={<Link to="/calendar" className="p-text-link">فتح التقويم <ChevronLeft size={15} aria-hidden="true" /></Link>}>
    <TimeGrid lanes={state.clinics.map(room => ({ id: room.id, clinicId: room.id, day, title: room.short, caption: 'غرفة ' + ar(room.number) }))}
      bookings={state.appointments} compact label="نظرة على جدول اليوم" />
  </Panel>;
}

export function CalendarPage() {
  const {state, run, flash} = usePrototype();
  const task = useTask();
  const [day, setDay] = useState(() => dayAt(new Date()));
  const [view, setView] = useState<'day' | 'week' | 'month' | 'agenda'>('day');
  const [clinic, setClinic] = useState(state.clinics[0]?.id ?? '');
  const [doctor, setDoctor] = useState('');
  const [dense, setDense] = useState(false);
  const week = dateRange(weekStart(day), 7);
  const clinicSelected = state.clinics.find(item => item.id === clinic);
  const lanes = view === 'week' ? week.map(date => ({ id: date, clinicId: clinic, day: date, title: dayLabel(date, true), caption: clinicSelected?.short ?? '' })) :
    state.clinics.map(room => ({ id: room.id, clinicId: room.id, day, title: room.name, caption: 'غرفة ' + ar(room.number) + ' · ' + roomLabel[room.status] }));
  function navigate(offset: number) {
    if (view === 'month') {
      const date = dayDate(day.slice(0, 7) + '-01'); date.setUTCMonth(date.getUTCMonth() + offset); setDay(dayAt(date));
    } else setDay(addDays(day, offset * (view === 'week' ? 7 : 1)));
  }
  async function undo() {
    const result = await task.perform(() => run({type:'undo'}));
    if (result.ok) flash('تمت استعادة الموعد السابق.');
  }
  const dateText = view === 'month' ? new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' }).format(dayDate(day)) :
    view === 'week' ? dayLabel(week[0]!, true) + ' – ' + dayLabel(week[6]!, true) : dayLabel(day);
  return <>
    <PageHead title="تقويم المواعيد" detail={dateText}>
      <Button disabled={!state.undo || task.busy} onClick={undo}><Undo2 size={17} aria-hidden="true" /> تراجع</Button><NewBooking day={day} />
    </PageHead>
    <Panel className="p-calendar-panel">
      <div className="p-calendar-tools">
        <div className="p-date-tools"><IconButton label="الفترة السابقة" onClick={() => navigate(-1)}><ChevronRight size={18} aria-hidden="true" /></IconButton>
          <IconButton label="الفترة التالية" onClick={() => navigate(1)}><ChevronLeft size={18} aria-hidden="true" /></IconButton>
          <Button onClick={() => setDay(dayAt(new Date()))}>اليوم</Button>
          <label className="p-date-input"><CalendarDays size={16} aria-hidden="true" /><input type="date" dir="ltr" aria-label="انتقل إلى تاريخ"
            value={day} onChange={event => { if (event.target.value) setDay(event.target.value); }} /></label></div>
        <div className="p-segments" aria-label="طريقة العرض">
          {([['day','يوم'],['week','أسبوع'],['month','شهر'],['agenda','قائمة']] as const).map(([key, title]) =>
            <button type="button" aria-pressed={view === key} onClick={() => {setView(key); setDoctor('');}} key={key}>{key === 'agenda' && <List size={15} aria-hidden="true" />}{title}</button>)}
        </div>
      </div>
      <div className="p-calendar-tools p-calendar-filters">
        <div className="p-filter-row">
          {view === 'week' && <select aria-label="غرفة العرض الأسبوعي" value={clinic} onChange={event => {setClinic(event.target.value); setDoctor('');}}>
            {state.clinics.map(room => <option value={room.id} key={room.id}>{room.name}</option>)}</select>}
          <select aria-label="تصفية حسب الطبيب" value={doctor} onChange={event => setDoctor(event.target.value)}>
            <option value="">كل الأطباء</option>{state.doctors.filter(item => view !== 'week' || item.clinicId === clinic).map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select>
          {(view === 'day' || view === 'week') && <IconButton label={dense ? 'توسيع أوقات التقويم' : 'ضغط أوقات التقويم'} aria-pressed={dense}
            onClick={() => setDense(value => !value)}>{dense ? <Maximize2 size={17} aria-hidden="true" /> : <Minimize2 size={17} aria-hidden="true" />}</IconButton>}
        </div>
        <p className="p-calendar-help"><Rows3 size={15} aria-hidden="true" /> استخدم مقابض الموعد للسحب أو افتح نموذج التعديل.</p>
      </div>
      <ErrorLine message={task.message} />
      {view === 'month' ? <MonthGrid day={day} doctorId={doctor} onDay={value => { setDay(value); setView('day'); }} /> :
        view === 'agenda' ? <BookingAgenda items={state.appointments.filter(item => item.day === day && (!doctor || item.doctorId === doctor))} /> :
        <TimeGrid key={view + day + clinic} lanes={lanes} bookings={state.appointments} dense={dense} doctorId={doctor} label="شبكة المواعيد" />}
    </Panel>
  </>;
}
