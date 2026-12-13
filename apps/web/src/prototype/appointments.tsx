import { createContext, useContext, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { CalendarClock, CalendarPlus, ClipboardCopy, Clock3, ExternalLink, MessageCircle, Stethoscope } from 'lucide-react';
import { Link, usePrototype } from './context';
import { Avatar, Badge, Button, Dialog, Empty, ErrorLine, Field, Submit, useTask, values } from './ui';
import { dayAt, dayLabel, statusLabel, time, toMinute, visitLabels, visitOptions } from './model';
import type { Appointment, AppointmentStatus, Slot, Snapshot, VisitType } from './model';
import { conflict, nextSlot } from './scheduling';

export type BookingSpec = { slot?: Partial<Slot>; appointment?: Appointment; requestId?: string; patientId?: string; stage?: { caseId: string; stageId: string } };
type Overlay = { type: 'book'; spec: BookingSpec } | { type: 'appointment'; id: string } | { type: 'whatsapp'; id: string };
type Dialogs = { book(spec?: BookingSpec): void; appointment(id: string): void; whatsapp(id: string): void; close(): void };
const DialogContext = createContext<Dialogs | null>(null);
export function useDialogs() { const dialogs = useContext(DialogContext); if (!dialogs) throw new Error('Dialog provider missing.'); return dialogs; }
export function AppointmentDialogs({children}: {children: ReactNode}) {
  const [overlay, setOverlay] = useState<Overlay>();
  const close = () => setOverlay(undefined);
  const dialogs: Dialogs = {
    close, book: (spec = {}) => setOverlay({ type: 'book', spec }), appointment: id => setOverlay({ type: 'appointment', id }),
    whatsapp: id => setOverlay({ type: 'whatsapp', id }),
  };
  return <DialogContext.Provider value={dialogs}>{children}
    {overlay?.type === 'book' && <BookingDialog key={overlay.spec.appointment?.id ?? overlay.spec.requestId ?? overlay.spec.stage?.stageId ?? 'new'} spec={overlay.spec} />}
    {overlay?.type === 'appointment' && <AppointmentDetails key={overlay.id} id={overlay.id} />}
    {overlay?.type === 'whatsapp' && <WhatsApp key={overlay.id} id={overlay.id} />}
  </DialogContext.Provider>;
}
export function AppointmentBadge({ item }: { item: Appointment }) {
  return <Badge tone={item.status}>{statusLabel[item.status]}</Badge>;
}
export function NewBooking({ patientId, day, children }: { patientId?: string; day?: string; children?: ReactNode }) {
  const { book } = useDialogs();
  return <Button kind="primary" onClick={() => book({ patientId, slot: { day } })}>
    <CalendarPlus size={18} aria-hidden="true" />{children ?? 'موعد جديد'}</Button>;
}

function initialSlot(state: Snapshot, spec: BookingSpec, now: Date) {
  const old = spec.appointment;
  const request = state.requests.find(item => item.id === spec.requestId);
  const treatment = state.cases.find(item => item.id === spec.stage?.caseId);
  const stage = treatment?.stages.find(item => item.id === spec.stage?.stageId);
  const clinicId = old?.clinicId || stage?.clinicId || request?.clinicId || spec.slot?.clinicId || state.clinics.find(item => item.status !== 'closed')?.id || '';
  const day = spec.slot?.day ?? old?.day ?? stage?.notBefore ?? dayAt(now);
  const candidate = nextSlot(state, clinicId, day, now, { patientId: spec.patientId ?? old?.patientId ?? treatment?.patientId,
    previous: old, stage: treatment && stage ? { treatment, id: stage.id } : undefined });
  const clinic = state.clinics.find(item => item.id === clinicId);
  return {
    clinicId, day: spec.slot?.day ?? old?.day ?? candidate?.day ?? day,
    start: spec.slot?.start ?? old?.start ?? candidate?.start ?? state.settings.open,
    duration: spec.slot?.duration ?? old?.duration ?? candidate?.duration ?? clinic?.duration ?? 30,
    doctorId: spec.slot?.doctorId ?? old?.doctorId ?? candidate?.doctorId ?? state.doctors.find(item => item.enabled && item.clinicId === clinicId)?.id ?? '',
  };
}
function BookingDialog({ spec }: { spec: BookingSpec }) {
  const {state, run, flash} = usePrototype();
  const dialogs = useDialogs();
  const task = useTask();
  const old = spec.appointment;
  const request = state.requests.find(item => item.id === spec.requestId);
  const treatment = state.cases.find(item => item.id === (spec.stage?.caseId ?? old?.caseId));
  const stage = treatment?.stages.find(item => item.id === (spec.stage?.stageId ?? old?.stageId));
  const [slot, setSlot] = useState(() => initialSlot(state, spec, new Date()));
  const [patientId, setPatient] = useState(spec.patientId ?? old?.patientId ?? treatment?.patientId ?? '');
  const [type, setType] = useState<VisitType>(request?.visitType ?? old?.type ?? (stage?.notBefore ? 'followup' : 'checkup'));
  const [notice, setNotice] = useState('');
  const [ackUser, setAck] = useState(false);
  const doctorOptions = state.doctors.filter(doctor => doctor.clinicId === slot.clinicId && doctor.enabled);
  const context = { patientId, previous: old, stage: treatment && stage ? { treatment, id: stage.id } : undefined };
  const error = conflict(state, slot, new Date(), context);
  const lockedRoom = Boolean(old || stage || request?.clinicId);
  const heading = old ? 'تعديل الموعد' : request ? 'مراجعة الطلب وتأكيد الموعد' : stage ? 'جدولة المرحلة' : 'موعد جديد';
  function field(change: Partial<Slot>) { setAck(false); setNotice(''); setSlot(prev => ({ ...prev, ...change })); }
  function suggest() {
    const candidate = nextSlot(state, slot.clinicId, slot.day, new Date(), context, slot.duration, old ? slot.doctorId : undefined);
    if (candidate) { field(candidate); setNotice('تم اختيار أقرب موعد متاح حسب بيانات العرض.'); }
    else setNotice('لا يوجد موعد متاح خلال نطاق البحث.');
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    const read = values(event);
    const result = await task.perform(() => old ?
      run({ type: 'reschedule', id: old.id, version: old.version, slot, reason: read('reason') }) :
      run({ type: 'book', slot, patientId: patientId || undefined, requestId: request?.id, stage: spec.stage, visitType: type }));
    if (result.ok) {
      flash(old ? 'تم تعديل الموعد. يمكنك التراجع من التقويم.' : 'تم تأكيد الموعد في العرض.');
      if (result.value) dialogs.appointment(result.value); else dialogs.close();
    }
  }
  return <Dialog title={heading} close={dialogs.close} drawer><form className="p-form" onSubmit={submit}>
    {request && <div className="p-person-line"><Avatar name={request.name} /><span><strong>{request.name}</strong><small dir="ltr">{request.phone}</small></span><Badge tone="warning">طلب {request.id}</Badge></div>}
    {!old && !stage && <Field label={request ? 'ملف المريض' : 'المريض'}>
      <select value={patientId} onChange={event => { setPatient(event.target.value); setAck(false); }} required={!request}>
        <option value="">{request ? 'تسجيل ملف جديد من بيانات الطلب' : 'اختر المريض'}</option>
        {state.patients.map(item => <option key={item.id} value={item.id}>{item.name} · {item.id} · {item.phone}</option>)}</select>
    </Field>}
    {request && !patientId && state.patients.some(item => item.phone === request.phone) &&
      <div className="p-info">يوجد ملف بنفس الهاتف. اختر الملف الصحيح أو أكد إنشاء ملف مستقل.</div>}
    {!request && !stage && !old && <Link className="p-text-link" to="/patients" onClick={dialogs.close}>تسجيل مريض من الدليل <ExternalLink size={14} aria-hidden="true" /></Link>}
    {stage && <div className="p-info">{stage.title}{stage.notBefore && ' · أول تاريخ ممكن ' + dayLabel(stage.notBefore, true)}</div>}
    <Field label="التخصص"><select value={slot.clinicId} disabled={lockedRoom} onChange={event => {
      const clinicId = event.target.value, room = state.clinics.find(item => item.id === clinicId);
      field({ clinicId, doctorId: state.doctors.find(item => item.enabled && item.clinicId === clinicId)?.id ?? '', duration: room?.duration ?? slot.duration });
    }}>{state.clinics.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
    <div className="p-form-grid">
      <Field label="الطبيب"><select required value={slot.doctorId} onChange={event => field({ doctorId: event.target.value })}>
        <option value="">اختر الطبيب</option>{doctorOptions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      {!old && !request && <Field label="نوع الزيارة"><select value={type} onChange={event => setType(event.target.value as VisitType)}>
        {visitOptions.map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></Field>}
    </div>
    <div className="p-form-grid">
      <Field label="تاريخ الموعد"><input type="date" dir="ltr" required value={slot.day} onChange={event => field({ day: event.target.value })} /></Field>
      <Field label="وقت البداية"><input type="time" dir="ltr" required step={state.settings.grid * 60} value={time(slot.start)} onChange={event => {
        const start = toMinute(event.target.value); if (Number.isFinite(start)) field({ start });
      }} /></Field>
    </div>
    <Field label="مدة الجلسة بالدقائق"><input type="number" required min={5} max={180} step={state.settings.grid} value={slot.duration || ''}
      onChange={event => field({ duration: Number(event.target.value) })} /></Field>
    {old && old.duration !== slot.duration && <Field label="سبب تعديل مدة الجلسة"><input name="reason" required maxLength={160} /></Field>}
    {old && <div className="p-comparison">
      <div><small>الموعد الحالي</small><strong>{dayLabel(old.day, true)} · <bdi>{time(old.start)}–{time(old.start + old.duration)}</bdi></strong>
      <span>{state.doctors.find(item => item.id === old.doctorId)?.name}</span></div>
      {slot.day && <div><small>الموعد المقترح</small><strong>{dayLabel(slot.day, true)} · <bdi>{time(slot.start)}–{time(slot.start + slot.duration)}</bdi></strong>
      <span>{state.doctors.find(item => item.id === slot.doctorId)?.name}</span></div>}
    </div>}
    {(old || request) && <label className="p-check"><input type="checkbox" checked={ackUser} onChange={event => setAck(event.target.checked)} required />
      <span>{old ? 'راجعت التعديل وأثره على مواعيد الحالة.' : 'راجعت بيانات الطلب واخترت ملف المريض والتخصص.'}</span></label>}
    <ErrorLine message={task.message || error} />
    {notice && <p role="status" className="p-info">{notice}</p>}
    <div className="p-actions"><Submit busy={task.busy}>{old ? 'تأكيد التعديل' : 'تأكيد الموعد'}</Submit>
      <Button onClick={suggest}><CalendarClock size={17} aria-hidden="true" /> أقرب موعد متاح</Button>
      <Button kind="quiet" onClick={dialogs.close}>إلغاء</Button></div>
  </form></Dialog>;
}

const actions: Partial<Record<AppointmentStatus, { status: AppointmentStatus; label: string }[]>> = {
  confirmed: [{ status: 'arrived', label: 'تسجيل الوصول' }, { status: 'cancelled', label: 'إلغاء الموعد' }, { status: 'noShow', label: 'تسجيل عدم الحضور' }],
  arrived: [{ status: 'called', label: 'نداء المريض' }, { status: 'inProgress', label: 'بدء الجلسة' }, { status: 'cancelled', label: 'إلغاء الموعد' }],
  called: [{ status: 'inProgress', label: 'بدء الجلسة' }, { status: 'cancelled', label: 'إلغاء الموعد' }],
  inProgress: [{ status: 'completed', label: 'إكمال الجلسة' }],
};
function AppointmentDetails({ id }: { id: string }) {
  const {state, run, flash} = usePrototype();
  const dialogs = useDialogs();
  const task = useTask();
  const [confirm, setConfirm] = useState<{ status: AppointmentStatus; label: string }>();
  const [reason, setReason] = useState('');
  const booking = state.appointments.find(item => item.id === id);
  if (!booking) return <Dialog title="الموعد" close={dialogs.close}><Empty title="لم يعد الموعد موجودًا." /></Dialog>;
  const person = state.patients.find(item => item.id === booking.patientId);
  const room = state.clinics.find(item => item.id === booking.clinicId);
  const doctor = state.doctors.find(item => item.id === booking.doctorId);
  const needsReason = confirm?.status === 'cancelled' || confirm?.status === 'noShow';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!confirm) return;
    const result = await task.perform(() => run({ type: 'transition', id, action: confirm.status, reason }));
    if (result.ok) { flash(confirm.label + ' • تم الحفظ'); setConfirm(undefined); setReason(''); }
  }
  return <Dialog title="تفاصيل الموعد" close={dialogs.close} drawer>
    <div className="p-person-line"><Avatar name={person?.name ?? ''} size="lg" /><span><strong>{person?.name}</strong><small dir="ltr">{booking.id}</small></span><AppointmentBadge item={booking} /></div>
    <dl className="p-details">
      <div><dt><CalendarClock size={17} aria-hidden="true" />التاريخ والوقت</dt><dd>{dayLabel(booking.day, true)} · <bdi>{time(booking.start)}–{time(booking.start + booking.duration)}</bdi></dd></div>
      <div><dt><Stethoscope size={17} aria-hidden="true" />الطبيب والتخصص</dt><dd>{doctor?.name} · {room?.name}</dd></div>
      <div><dt><Clock3 size={17} aria-hidden="true" />الجلسة والتجهيز</dt><dd>{booking.duration} دقيقة + {booking.buffer} دقائق</dd></div>
      <div><dt>نوع الزيارة</dt><dd>{visitLabels[booking.type]}</dd></div>
      {booking.reason && <div><dt>السبب</dt><dd>{booking.reason}</dd></div>}
    </dl>
    {confirm ? <form className="p-form p-confirm" onSubmit={submit}>
      <h3>{confirm.label}</h3><p>{confirm.status === 'completed' ? 'ستنتقل الغرفة إلى قيد التجهيز. الجاهزية تحتاج تأكيدًا منفصلًا.' : 'سيُحفظ التغيير في سجل العرض.'}</p>
      {needsReason && <Field label="السبب"><input required value={reason} onChange={event => setReason(event.target.value)} /></Field>}
      <ErrorLine message={task.message} /><div className="p-actions"><Submit busy={task.busy}>تأكيد الإجراء</Submit><Button onClick={() => setConfirm(undefined)}>رجوع</Button></div>
    </form> : <div className="p-actions p-appointment-actions">
      {(actions[booking.status] ?? []).map((action, index) => <Button key={action.status} kind={index === 0 ? 'primary' : action.status === 'cancelled' ? 'danger' : 'secondary'}
        onClick={() => setConfirm(action)}>{action.label}</Button>)}
      {booking.status === 'confirmed' && <Button onClick={() => dialogs.book({ appointment: booking })}>تعديل الوقت أو الطبيب</Button>}
    </div>}
    <div className="p-detail-links">
      <Link className="p-text-link" to={'/patients/' + booking.patientId} onClick={dialogs.close}>ملف المريض</Link>
      <Link className="p-text-link" to={'/cases/' + booking.caseId} onClick={dialogs.close}>رحلة العلاج</Link>
      <Button kind="quiet" onClick={() => dialogs.whatsapp(id)}><MessageCircle size={16} aria-hidden="true" /> معاينة واتساب</Button>
    </div>
  </Dialog>;
}
function WhatsApp({ id }: { id: string }) {
  const { state, flash } = usePrototype();
  const dialogs = useDialogs();
  const task = useTask();
  const item = state.appointments.find(appointment => appointment.id === id);
  if (!item) return <Dialog title="معاينة واتساب" close={dialogs.close}><Empty title="لم يعد الموعد موجودًا." /></Dialog>;
  const person = state.patients.find(patient => patient.id === item.patientId);
  const clinic = state.clinics.find(room => room.id === item.clinicId);
  const doctor = state.doctors.find(member => member.id === item.doctorId);
  const body = ['رسالة تجريبية من ' + state.settings.centerName, 'مرحبًا ' + person?.name + '،', 'مرجع الموعد: ' + id,
    'التاريخ: ' + dayLabel(item.day) + '، الساعة ' + time(item.start),
    visitLabels[item.type] + ' · ' + clinic?.name + ' · الغرفة ' + clinic?.number, 'الطبيب: ' + doctor?.name].join('\n');
  async function copy() {
    const result = await task.perform(() => navigator.clipboard.writeText(body));
    if (result.ok) flash('تم نسخ نص الرسالة التجريبية.');
  }
  return <Dialog title="معاينة واتساب" close={dialogs.close}><div className="p-form">
    <p className="p-info">هذه معاينة ببيانات وهمية. يمكنك نسخ النص؛ العرض لا يرسل أي رسائل.</p>
    <Field label="نص رسالة الموعد"><textarea readOnly rows={8} value={body} /></Field>
    <ErrorLine message={task.message} /><div className="p-actions"><Button kind="primary" disabled={task.busy} onClick={copy}>
      <ClipboardCopy size={17} aria-hidden="true" /> نسخ النص</Button><Button onClick={() => dialogs.appointment(id)}>رجوع إلى الموعد</Button></div>
  </div></Dialog>;
}
