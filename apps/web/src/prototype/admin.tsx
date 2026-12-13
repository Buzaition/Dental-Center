import { useState } from 'react';
import type { FormEvent } from 'react';
import { Clock3, History, RotateCcw, ShieldCheck } from 'lucide-react';
import { Link, usePrototype } from './context';
import { ar, dateTime, roomLabel, time, toMinute } from './model';
import type { Clinic, Doctor } from './model';
import { Avatar, Badge, Button, Dialog, Empty, ErrorLine, Field, Panel, PageHead, Submit, useTask, values } from './ui';

export function Doctors() {
  const { state } = usePrototype();
  const [clinicId, setClinic] = useState('');
  const [edit, setEdit] = useState<string>();
  const doctor = state.doctors.find(item => item.id === edit);
  const rows = state.doctors.filter(item => !clinicId || item.clinicId === clinicId);
  return <>
    <PageHead title="الأطباء والجداول" detail="الفترات الأسبوعية والاستراحات حسب التخصص." />
    <Panel><div className="p-list-tools"><select aria-label="اختر التخصص" value={clinicId} onChange={event => setClinic(event.target.value)}>
      <option value="">جميع التخصصات</option>{state.clinics.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</select><span className="p-count">{ar(rows.length)} أطباء</span></div>
      <div className="p-table-scroll"><table className="p-table"><thead><tr><th scope="col">الطبيب</th><th scope="col">التخصص</th><th scope="col">فترة العمل</th><th scope="col">الاستراحة</th><th scope="col">الحالة</th><th scope="col">الإجراء</th></tr></thead>
      <tbody>{rows.map((item,i) => <tr key={item.id}><td><span className="p-table-person"><Avatar name={item.name.replace('د. ','')} index={i} /><strong>{item.name}</strong></span></td>
        <td>{state.clinics.find(room => room.id === item.clinicId)?.name}</td><td><bdi>{time(item.shift.start)}–{time(item.shift.end)}</bdi></td>
        <td><bdi>{time(item.shift.breakStart)}–{time(item.shift.breakEnd)}</bdi></td><td><Badge tone={item.enabled ? 'available' : 'closed'}>{item.enabled ? 'نشط' : 'موقوف'}</Badge></td>
        <td><Button onClick={() => setEdit(item.id)}>تعديل الجدول</Button></td></tr>)}</tbody></table></div>
    </Panel>{doctor && <DoctorDialog doctor={doctor} close={() => setEdit(undefined)} />}
  </>;
}
const week = [[6,'السبت'],[0,'الأحد'],[1,'الاثنين'],[2,'الثلاثاء'],[3,'الأربعاء'],[4,'الخميس'],[5,'الجمعة']] as const;
function DoctorDialog({doctor,close}: {doctor: Doctor; close: () => void}) {
  const {run, flash} = usePrototype();
  const task = useTask();
  const [days, setDays] = useState(doctor.shift.days);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = values(event);
    const result = await task.perform(() => run({type:'doctor',id:doctor.id,name:data('name'),enabled:data('enabled') === 'on',
      shift:{days,start:toMinute(data('start')),end:toMinute(data('end')),breakStart:toMinute(data('breakStart')),breakEnd:toMinute(data('breakEnd'))}}));
    if (result.ok) { flash('تم تحديث جدول الطبيب.'); close(); }
  }
  return <Dialog title="تعديل جدول الطبيب" close={close}><form className="p-form" onSubmit={submit}>
    <Field label="اسم الطبيب التجريبي"><input name="name" required defaultValue={doctor.name} maxLength={70} /></Field>
    <fieldset className="p-check-list"><legend>أيام العمل</legend>{week.map(([key,label]) => <label className="p-check" key={key}>
      <input type="checkbox" checked={days.includes(key)} onChange={() => setDays(previous => previous.includes(key) ? previous.filter(item => item !== key) : [...previous,key])} />{label}</label>)}</fieldset>
    <div className="p-form-grid"><Field label="بداية العمل"><input type="time" name="start" dir="ltr" defaultValue={time(doctor.shift.start)} required /></Field>
      <Field label="نهاية العمل"><input type="time" name="end" dir="ltr" defaultValue={time(doctor.shift.end)} required /></Field>
      <Field label="بداية الاستراحة"><input type="time" name="breakStart" dir="ltr" defaultValue={time(doctor.shift.breakStart)} required /></Field>
      <Field label="نهاية الاستراحة"><input type="time" name="breakEnd" dir="ltr" defaultValue={time(doctor.shift.breakEnd)} required /></Field></div>
    <label className="p-check"><input type="checkbox" name="enabled" defaultChecked={doctor.enabled} /> السماح بالحجز للطبيب</label>
    <ErrorLine message={task.message} /><div className="p-actions"><Submit busy={task.busy}>حفظ الجدول</Submit><Button onClick={close}>إلغاء</Button></div>
  </form></Dialog>;
}

export function Clinics() {
  const {state} = usePrototype();
  const [edit, setEdit] = useState<string>();
  const selected = state.clinics.find(item => item.id === edit);
  return <>
    <PageHead title="إدارة العيادات" detail="إعدادات الجلسات والتجهيز للغرف الست ثابتة التخصص." />
    <Panel><div className="p-table-scroll"><table className="p-table"><thead><tr><th scope="col">الغرفة</th><th scope="col">التخصص</th><th scope="col">مدة الجلسة</th><th scope="col">وقت التجهيز</th><th scope="col">الحالة</th><th scope="col">الإجراء</th></tr></thead>
      <tbody>{state.clinics.map(room => <tr key={room.id}><td><span className="p-room-number">{ar(room.number)}</span></td><td><strong>{room.name}</strong><small className="p-table-id">{room.note}</small></td>
        <td>{ar(room.duration)} دقيقة</td><td>{ar(room.buffer)} دقائق</td><td><Badge tone={room.status}>{roomLabel[room.status]}</Badge></td><td>
        <Button onClick={() => setEdit(room.id)}>تعديل الغرفة</Button></td></tr>)}</tbody></table></div></Panel>
    {selected && <ClinicDialog clinic={selected} close={() => setEdit(undefined)} />}
  </>;
}
function ClinicDialog({clinic,close}: {clinic: Clinic; close: () => void}) {
  const {run, flash} = usePrototype();
  const task = useTask();
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = values(event);
    const result = await task.perform(() => run({type:'clinic',id:clinic.id,duration:Number(data('duration')),buffer:Number(data('buffer')),closed:data('closed') === 'on'}));
    if (result.ok) { flash('تم حفظ إعدادات الغرفة.'); close(); }
  }
  return <Dialog title={clinic.name} close={close}><form className="p-form" onSubmit={submit}>
    <div className="p-form-grid"><Field label="مدة الجلسة المعتادة بالدقائق"><input name="duration" type="number" required min={5} max={180} defaultValue={clinic.duration} /></Field>
      <Field label="مدة التجهيز بالدقائق"><input name="buffer" type="number" required min={0} max={90} defaultValue={clinic.buffer} /></Field></div>
    <label className="p-check"><input type="checkbox" name="closed" defaultChecked={clinic.status === 'closed'} /> إغلاق الغرفة أمام الحجز</label>
    <ErrorLine message={task.message} /><div className="p-actions"><Submit busy={task.busy}>حفظ الغرفة</Submit><Button onClick={close}>إلغاء</Button></div>
  </form></Dialog>;
}

export function Settings() {
  const {state,run,flash} = usePrototype();
  const task = useTask();
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = values(event);
    const result = await task.perform(() => run({type:'settings',settings:{centerName:data('name').trim(),open:toMinute(data('open')),
      close:toMinute(data('close')),grid:Number(data('grid')),horizon:Number(data('horizon')),late:Number(data('late'))}}));
    if (result.ok) flash('تم حفظ إعدادات العرض.');
  }
  return <>
    <PageHead title="إعدادات الإدارة" detail="ساعات الحجز وقواعد العرض المحلية.">
      <Link className="p-button p-button-secondary" to="/admin/reset"><RotateCcw size={17} aria-hidden="true" /> إعادة ضبط العرض</Link>
    </PageHead>
    <div className="p-record-grid">
      <Panel title="إعدادات المركز"><form className="p-form p-panel-form" onSubmit={submit} key={JSON.stringify(state.settings)}>
        <Field label="اسم المركز في العرض"><input name="name" required defaultValue={state.settings.centerName} maxLength={55} /></Field>
        <div className="p-form-grid"><Field label="بداية الحجز"><input name="open" type="time" dir="ltr" required defaultValue={time(state.settings.open)} /></Field>
          <Field label="نهاية الحجز"><input name="close" type="time" dir="ltr" required defaultValue={time(state.settings.close)} /></Field>
          <Field label="دقة شبكة الحجز"><select name="grid" defaultValue={state.settings.grid}><option value={5}>٥ دقائق</option><option value={10}>١٠ دقائق</option><option value={15}>١٥ دقيقة</option></select></Field>
          <Field label="نطاق البحث بالأيام"><input name="horizon" type="number" min={1} max={120} defaultValue={state.settings.horizon} required /></Field>
          <Field label="مهلة التأخر بالدقائق"><input name="late" type="number" min={0} max={120} defaultValue={state.settings.late} required /></Field>
          <Field label="المنطقة الزمنية"><input value="Africa/Cairo" readOnly dir="ltr" /></Field></div>
        <ErrorLine message={task.message} /><div className="p-actions"><Submit busy={task.busy}>حفظ الإعدادات</Submit></div>
      </form></Panel>
      <Panel title="سجل إجراءات العرض" action={<History size={17} aria-hidden="true" />}>
        {state.history.length ? <ul className="p-history">{state.history.slice(0,12).map(item => <li key={item.id}>
          <Clock3 size={15} aria-hidden="true" /><div><strong>{item.text}</strong><small>{dateTime(item.at)}</small></div></li>)}</ul> :
          <Empty title="لا توجد تغييرات محلية بعد." />}
      </Panel>
    </div>
  </>;
}

export function ResetPage() {
  const {run, go, flash} = usePrototype();
  const task = useTask();
  const [phrase, setPhrase] = useState('');
  const required = 'إعادة الضبط';
  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phrase.trim() !== required) return;
    const result = await task.perform(() => run({type:'reset'}));
    if (result.ok) { flash('تمت استعادة بيانات العرض الأصلية.'); go('/dashboard'); }
  }
  return <>
    <PageHead title="إعادة ضبط العرض" detail="استعد المجموعة التجريبية الأصلية في هذا المتصفح." parent={<Link to="/admin/settings" className="p-text-link">إعدادات الإدارة</Link>} />
    <Panel className="p-reset-panel" title="تأكيد إعادة الضبط">
      <form className="p-form p-panel-form" onSubmit={reset}><div className="p-warning"><ShieldCheck size={21} aria-hidden="true" />
        <span>سيتم حذف التغييرات التجريبية المحلية واستعادة المرضى والطلبات والمواعيد الافتراضية.</span></div>
        <Field label={'اكتب «' + required + '» للتأكيد'}><input required value={phrase} onChange={event => setPhrase(event.target.value)} /></Field>
        <ErrorLine message={task.message} /><div className="p-actions"><Button type="submit" kind="danger" disabled={phrase.trim() !== required || task.busy}>استعادة بيانات العرض</Button>
          <Link to="/admin/settings" className="p-button p-button-secondary">إلغاء</Link></div>
      </form>
    </Panel></>;
}
