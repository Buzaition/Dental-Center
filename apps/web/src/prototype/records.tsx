import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, CalendarClock, Check, ChevronLeft, ClipboardList, FilePlus2, Route, Search, UserPlus } from 'lucide-react';
import { Link, usePrototype } from './context';
import { BookingAgenda } from './calendar';
import { NewBooking, useDialogs } from './appointments';
import { Avatar, Badge, Button, Dialog, Empty, ErrorLine, Field, Panel, PageHead, Submit, useTask, values } from './ui';
import { ar, dateTime, dayLabel, normal, stageLabel, visitLabels } from './model';
import type { BookingRequest, Patient, TreatmentCase } from './model';
import { PatientFields, readPatient, readRequest, RequestFields } from './auth-public';

const requestLabel = { pending:'قيد المراجعة', accepted:'مقبول', rejected:'مرفوض' };
function Query({value, change, hint}: {value: string; change: (value: string) => void; hint: string}) {
  return <label className="p-query"><Search size={18} aria-hidden="true" /><input type="search" value={value} aria-label={hint} placeholder={hint}
    onChange={event => change(event.target.value)} /></label>;
}

export function Requests() {
  const { state } = usePrototype();
  const [filter, setFilter] = useState('pending');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<string>();
  const requests = state.requests.filter(item => (filter === 'all' || filter === item.status) &&
    normal(item.name + ' ' + item.phone + ' ' + item.id).includes(normal(search)));
  const selection = state.requests.find(item => item.id === detail);
  return <>
    <PageHead title="طلبات الحجز" detail="راجع الطلبات الواردة من نموذج المريض قبل تأكيد الموعد.">
      <Link to="/book" className="p-button p-button-secondary"><ArrowLeft size={16} aria-hidden="true" /> نموذج المريض</Link>
    </PageHead>
    <Panel><div className="p-list-tools"><div className="p-segments" aria-label="حالة الطلب">
      {Object.entries({ ...requestLabel, all:'الكل' }).map(([key,label]) =>
        <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}</div>
      <Query value={search} change={setSearch} hint="ابحث عن مريض أو رقم طلب" /></div>
      {requests.length ? <div className="p-table-scroll"><table className="p-table">
        <thead><tr><th scope="col">المريض</th><th scope="col">التخصص</th><th scope="col">وقت الطلب</th><th scope="col">الحالة</th><th scope="col">الإجراء</th></tr></thead>
        <tbody>{requests.map((item,i) => <tr key={item.id}>
          <td><span className="p-table-person"><Avatar name={item.name} index={i} /><span><strong>{item.name}</strong><small dir="ltr">{item.id}</small></span></span></td>
          <td>{state.clinics.find(room => room.id === item.clinicId)?.name ?? 'غير محدد'}</td><td>{dateTime(item.received)}</td>
          <td><Badge tone={item.status === 'pending' ? 'warning' : item.status === 'accepted' ? 'available' : 'cancelled'}>{requestLabel[item.status]}</Badge></td>
          <td><Button onClick={() => setDetail(item.id)}>{item.status === 'pending' ? 'مراجعة الطلب' : 'عرض التفاصيل'}</Button></td>
        </tr>)}</tbody>
      </table></div> : <Empty title="لا توجد طلبات مطابقة." detail="جرّب تغيير الحالة أو كلمات البحث." />}</Panel>
    {selection && <RequestDetails key={selection.id} request={selection} close={() => setDetail(undefined)} />}
  </>;
}
function RequestDetails({ request, close }: { request: BookingRequest; close: () => void }) {
  const { state, run, flash } = usePrototype();
  const dialogs = useDialogs();
  const task = useTask();
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState<'contact' | 'reject'>();
  async function save(event: FormEvent<HTMLFormElement>) {
    const data = values(event);
    const result = await task.perform(() => run({type:'requestEdit', id:request.id,input:readRequest(data)}));
    if (result.ok) { setEditing(false); flash('تم تحديث الطلب.'); }
  }
  async function log(event: FormEvent<HTMLFormElement>) {
    const data = values(event);
    if (!action) return;
    const result = await task.perform(() => run({ type:'requestStatus', id:request.id, action, note:data('note') }));
    if (result.ok) { setAction(undefined); flash(action === 'contact' ? 'تم تسجيل محاولة التواصل.' : 'تم رفض الطلب.'); }
  }
  return <Dialog title={'طلب الحجز ' + request.id} close={close} drawer>
    {editing ? <form className="p-form" onSubmit={save}><RequestFields request={request} /><ErrorLine message={task.message} />
      <div className="p-actions"><Submit busy={task.busy}>حفظ الطلب</Submit><Button onClick={() => setEditing(false)}>رجوع</Button></div></form> : <>
      <div className="p-person-line"><Avatar name={request.name} size="lg" /><span><strong>{request.name}</strong><small dir="ltr">{request.phone}</small></span>
        <Badge tone={request.status === 'pending' ? 'warning' : request.status === 'accepted' ? 'available' : 'cancelled'}>{requestLabel[request.status]}</Badge></div>
      <dl className="p-details"><div><dt>التخصص</dt><dd>{state.clinics.find(item => item.id === request.clinicId)?.name ?? 'غير محدد'}</dd></div>
        <div><dt>نوع الزيارة</dt><dd>{visitLabels[request.visitType]}</dd></div><div><dt>وقت الطلب</dt><dd>{dateTime(request.received)}</dd></div>
        {request.note && <div><dt>الملاحظة</dt><dd>{request.note}</dd></div>}
        {request.detail && request.status !== 'accepted' && <div><dt>آخر إجراء</dt><dd>{request.detail}</dd></div>}
      </dl>
      {action ? <form className="p-form" onSubmit={log}><Field label={action === 'reject' ? 'سبب الرفض' : 'ملخص محاولة التواصل'}>
        <textarea name="note" rows={3} required maxLength={240} /></Field><ErrorLine message={task.message} />
        <div className="p-actions"><Submit busy={task.busy}>{action === 'reject' ? 'تأكيد الرفض' : 'تسجيل التواصل'}</Submit><Button onClick={() => setAction(undefined)}>رجوع</Button></div>
      </form> : request.status === 'pending' ? <div className="p-actions">
        <Button kind="primary" onClick={() => { close(); dialogs.book({ requestId: request.id }); }}><CalendarClock size={17} aria-hidden="true" /> اختيار موعد وقبول</Button>
        <Button onClick={() => setEditing(true)}>تعديل الطلب</Button><Button onClick={() => setAction('contact')}>تسجيل تواصل</Button>
        <Button kind="danger" onClick={() => setAction('reject')}>رفض الطلب</Button>
      </div> : request.status === 'accepted' && request.detail && <Button onClick={() => { close(); dialogs.appointment(request.detail!); }}>فتح الموعد المؤكد</Button>}
    </>}
  </Dialog>;
}

export function Patients() {
  const {state} = usePrototype();
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const result = state.patients.filter(item => normal(item.name + ' ' + item.id + ' ' + item.phone).includes(normal(search)));
  return <>
    <PageHead title="دليل المرضى" detail="ابحث بالاسم أو رقم الملف أو الهاتف التجريبي.">
      <Button kind="primary" onClick={() => setAdding(true)}><UserPlus size={18} aria-hidden="true" /> تسجيل مريض</Button>
    </PageHead>
    <Panel>
      <div className="p-list-tools"><Query value={search} change={setSearch} hint="ابحث في ملفات المرضى" /><span className="p-count">{ar(result.length)} ملف</span></div>
      {result.length ? <div className="p-table-scroll"><table className="p-table"><thead><tr><th scope="col">المريض</th><th scope="col">الهاتف التجريبي</th>
        <th scope="col">العمر</th><th scope="col">الحالات المفتوحة</th><th scope="col">الملف</th></tr></thead>
        <tbody>{result.map((item,i) => <tr key={item.id}><td><span className="p-table-person"><Avatar name={item.name} index={i} />
          <span><strong>{item.name}</strong><small dir="ltr">{item.id}</small></span></span></td><td><bdi>{item.phone}</bdi></td><td>{ar(item.age)}</td>
          <td>{ar(state.cases.filter(treatment => treatment.patientId === item.id && treatment.state === 'active').length)}</td>
          <td><Link to={'/patients/' + item.id} className="p-button p-button-secondary">فتح الملف <ChevronLeft size={16} aria-hidden="true" /></Link></td></tr>)}</tbody>
      </table></div> : <Empty title="لم نجد ملفًا مطابقًا." action={<Button onClick={() => setAdding(true)}>تسجيل مريض</Button>} />}
    </Panel>{adding && <PatientDialog close={() => setAdding(false)} />}
  </>;
}
function PatientDialog({ close, person }: { close: () => void; person?: Patient }) {
  const {state, run, go, flash} = usePrototype();
  const task = useTask();
  const [phone, setPhone] = useState(person?.phone ?? '');
  const [confirm, setConfirm] = useState(false);
  const duplicates = state.patients.filter(item => item.id !== person?.id && item.phone === normal(phone).replace(/\s/g,''));
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = values(event);
    const result = await task.perform(() => run({type:'patient',input:readPatient(data),id:person?.id}));
    if (result.ok && result.value) { flash('تم حفظ ملف المريض.'); close(); go('/patients/' + result.value); }
  }
  return <Dialog title={person ? 'تعديل ملف المريض' : 'تسجيل مريض جديد'} close={close}>
    <form className="p-form" onSubmit={submit} onChange={event => {
      const target = event.target as HTMLInputElement;
      if (target.name === 'phone') { setPhone(target.value); setConfirm(false); }
    }}>
      <PatientFields person={person} />
      {!!duplicates.length && <div className="p-info">الهاتف مستخدم مع {duplicates.map(item => item.name + ' (' + item.id + ')').join('، ')}.
        <label className="p-check"><input type="checkbox" checked={confirm} onChange={event => setConfirm(event.target.checked)} required /> هذا ملف مستقل.</label>
      </div>}
      <ErrorLine message={task.message} /><div className="p-actions"><Submit busy={task.busy}>حفظ الملف</Submit><Button onClick={close}>إلغاء</Button></div>
    </form>
  </Dialog>;
}
export function PatientProfile({ id }: { id: string }) {
  const {state} = usePrototype();
  const [edit, setEdit] = useState(false);
  const person = state.patients.find(item => item.id === id);
  if (!person) return <Empty title="ملف المريض غير موجود." action={<Link to="/patients" className="p-text-link">العودة إلى الدليل</Link>} />;
  const cases = state.cases.filter(item => item.patientId === id);
  return <>
    <PageHead title={person.name} parent={<Link to="/patients" className="p-text-link">دليل المرضى</Link>} detail={person.id}>
      <Button onClick={() => setEdit(true)}>تعديل الملف</Button><NewBooking patientId={person.id} />
    </PageHead>
    <div className="p-record-grid"><Panel title="بيانات المريض"><dl className="p-details">
      <div><dt>رقم الملف</dt><dd dir="ltr">{person.id}</dd></div><div><dt>الهاتف التجريبي</dt><dd dir="ltr">{person.phone}</dd></div>
      <div><dt>العمر</dt><dd>{ar(person.age)} سنة</dd></div><div><dt>النوع</dt><dd>{person.gender === 'female' ? 'أنثى' : 'ذكر'}</dd></div>
      <div><dt>تاريخ التسجيل</dt><dd>{dateTime(person.created)}</dd></div>
    </dl></Panel><Panel title="حالات العلاج">{cases.length ? <div className="p-record-list">{cases.map(item =>
      <Link className="p-record-link" key={item.id} to={'/cases/' + item.id}><Route size={18} aria-hidden="true" />
        <span><strong>{item.title}</strong><small>{ar(item.stages.length)} مراحل</small></span>
        <Badge tone={item.state === 'completed' ? 'completed' : 'inProgress'}>{item.state === 'completed' ? 'مكتملة' : 'مفتوحة'}</Badge>
      </Link>)}</div> : <Empty title="لا توجد حالة علاج." detail="ينشئ الموعد الأول حالة مرتبطة بالملف." />}</Panel></div>
    <Panel title="سجل المواعيد" className="p-spaced"><BookingAgenda items={state.appointments.filter(item => item.patientId === id)} /></Panel>
    {edit && <PatientDialog person={person} close={() => setEdit(false)} />}
  </>;
}
export function Cases() {
  const {state} = usePrototype();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('active');
  const items = state.cases.filter(item => (filter === 'all' || item.state === filter) &&
    normal(item.title + ' ' + item.id + ' ' + state.patients.find(person => person.id === item.patientId)?.name).includes(normal(search)));
  return <><PageHead title="حالات العلاج" detail="تابع المراحل المحجوزة والمخططة لكل مريض.">
    <Link to="/patients" className="p-button p-button-secondary">دليل المرضى <ChevronLeft size={16} aria-hidden="true" /></Link></PageHead>
    <Panel><div className="p-list-tools"><div className="p-segments" aria-label="حالة العلاج">
      {[['active','مفتوحة'],['completed','مكتملة'],['all','الكل']].map(([key,label]) =>
        <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key!)}>{label}</button>)}</div>
      <Query value={search} change={setSearch} hint="ابحث باسم المريض أو الحالة" /></div>
      {items.length ? <div className="p-table-scroll"><table className="p-table"><thead><tr><th scope="col">الحالة</th><th scope="col">المريض</th>
        <th scope="col">المراحل</th><th scope="col">الحالة الحالية</th><th scope="col">الإجراء</th></tr></thead><tbody>
        {items.map(item => <tr key={item.id}><td><strong>{item.title}</strong><small className="p-table-id" dir="ltr">{item.id}</small></td>
          <td>{state.patients.find(person => person.id === item.patientId)?.name}</td><td>{ar(item.stages.length)}</td>
          <td><Badge tone={item.state === 'completed' ? 'completed' : 'inProgress'}>{item.state === 'completed' ? 'مكتملة' : 'مفتوحة'}</Badge></td>
          <td><Link to={'/cases/' + item.id} className="p-button p-button-secondary">عرض الرحلة <ChevronLeft size={16} aria-hidden="true" /></Link></td>
        </tr>)}</tbody></table></div> : <Empty title="لا توجد حالات مطابقة." />}</Panel></>;
}
export function CaseJourney({ id }: { id: string }) {
  const {state, run, flash} = usePrototype();
  const dialogs = useDialogs();
  const task = useTask();
  const [mode, setMode] = useState<'stage'|'followup'|'close'>();
  const treatment = state.cases.find(item => item.id === id);
  if (!treatment) return <Empty title="الحالة غير موجودة." action={<Link to="/cases">العودة إلى الحالات</Link>} />;
  const person = state.patients.find(item => item.id === treatment.patientId);
  const bookings = state.appointments.filter(item => item.caseId === id);
  const next = treatment.stages.find(item => item.status !== 'completed');
  const planned = treatment.stages.filter(item => item.status === 'planned');
  return <>
    <PageHead title="رحلة العلاج" detail={person?.name + ' · ' + treatment.title} parent={<Link to="/cases" className="p-text-link">حالات العلاج</Link>}>
      {treatment.state === 'active' && <><Button onClick={() => setMode('followup')}><CalendarClock size={17} aria-hidden="true" /> تخطيط متابعة</Button>
        <Button kind="primary" onClick={() => setMode('stage')}><FilePlus2 size={17} aria-hidden="true" /> إضافة مرحلة أو إحالة</Button></>}
    </PageHead>
    <div className="p-journey-grid">
      <Panel title="مراحل الحالة" action={<Badge tone={treatment.state === 'completed' ? 'completed' : 'inProgress'}>{treatment.state === 'completed' ? 'مكتملة' : 'مفتوحة'}</Badge>}>
        <ol className="p-timeline">{treatment.stages.map((stage,i) => {
          const booking = bookings.find(item => item.id === stage.appointmentId);
          const clinic = state.clinics.find(item => item.id === stage.clinicId);
          const after = treatment.stages.find(item => item.id === stage.after);
          return <li key={stage.id}><span className={'p-step-dot stage-' + stage.status}>{stage.status === 'completed' ? <Check size={17} aria-hidden="true" /> : ar(i+1)}</span>
            <div><div className="p-stage-title"><h3>{stage.title}</h3><Badge tone={stage.status}>{stageLabel[stage.status]}</Badge></div>
              <p>{clinic?.name}{after && ' · بعد ' + after.title}</p>
              {booking && <small>{dayLabel(booking.day,true)} · {booking.id}</small>}
              {stage.notBefore && <small>من {dayLabel(stage.notBefore,true)}</small>}
            </div>
            {stage.status === 'planned' && treatment.state === 'active' && <Button onClick={() => dialogs.book({stage:{caseId:treatment.id,stageId:stage.id}})}>جدولة</Button>}
            {booking && <Button kind="quiet" onClick={() => dialogs.appointment(booking.id)}>عرض الموعد</Button>}
          </li>;
        })}</ol>
        {!treatment.stages.length && <Empty title="لا توجد مراحل بعد." />}
      </Panel>
      <Panel title="متابعة الحالة">
        <dl className="p-details"><div><dt>المريض</dt><dd><Link className="p-text-link" to={'/patients/' + treatment.patientId}>{person?.name}</Link></dd></div>
          <div><dt>رقم الحالة</dt><dd dir="ltr">{treatment.id}</dd></div><div><dt>الخطوة التالية</dt><dd>{next?.title ?? 'لا توجد خطوات معلّقة'}</dd></div>
          <div><dt>المراحل غير المجدولة</dt><dd>{ar(planned.length)}</dd></div></dl>
        {treatment.state === 'active' && <div className="p-panel-footer"><Button onClick={() => setMode('close')}>إغلاق الحالة</Button></div>}
      </Panel>
    </div>
    <Panel title="الزيارات والمواعيد" className="p-spaced"><BookingAgenda items={bookings} /></Panel>
    {(mode === 'stage' || mode === 'followup') && <StageDialog treatment={treatment} followup={mode === 'followup'} close={() => setMode(undefined)} />}
    {mode === 'close' && <Dialog title="إغلاق الحالة" close={() => setMode(undefined)}>
      <div className="p-form"><p>أكد أن كل مراحل الحالة والمواعيد المرتبطة بها مكتملة.</p><ErrorLine message={task.message} />
      <div className="p-actions"><Button kind="primary" disabled={task.busy} onClick={async () => {
        const saved = await task.perform(() => run({ type:'caseClose', id })); if (saved.ok) { setMode(undefined); flash('تم إغلاق الحالة.'); }
      }}>تأكيد الإغلاق</Button><Button onClick={() => setMode(undefined)}>إلغاء</Button></div></div>
    </Dialog>}
  </>;
}
function StageDialog({ treatment, followup, close }: { treatment: TreatmentCase; followup: boolean; close: () => void }) {
  const {state, run, flash} = usePrototype();
  const task = useTask();
  const completed = treatment.stages.filter(stage => stage.status === 'completed');
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = values(event);
    const result = await task.perform(() => run({type:'stage',id:treatment.id,title:data('title'),clinicId:data('clinicId'),after:data('after') || undefined,
      days:followup ? Number(data('days')) : undefined, unit:data('unit') as 'days' | 'weeks' | 'months'}));
    if (result.ok) { flash('أضيفت المرحلة إلى حالة المريض.'); close(); }
  }
  return <Dialog title={followup ? 'تخطيط متابعة' : 'إضافة مرحلة أو إحالة'} close={close}>
    {followup && !completed.length ? <Empty title="لا توجد جلسة مكتملة لاستخدامها في المتابعة." detail="أكمل الجلسة أولًا ثم سجّل المدة التي حددها الطبيب." /> :
      <form className="p-form" onSubmit={submit}><Field label="اسم المرحلة حسب توجيه الطبيب"><input name="title" maxLength={90} required /></Field>
        <Field label="التخصص"><select name="clinicId">{state.clinics.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</select></Field>
        <Field label={followup ? 'الجلسة المكتملة' : 'مرحلة سابقة · اختياري'}><select name="after" required={followup}>
          <option value="">{followup ? 'اختر الجلسة' : 'بدون اعتماد'}</option>{(followup ? completed : treatment.stages).map(item =>
            <option key={item.id} value={item.id}>{item.title}</option>)}</select></Field>
        {followup && <div className="p-form-grid"><Field label="الفاصل الذي حدده الطبيب"><input name="days" type="number" min={1} max={365} required /></Field>
          <Field label="الوحدة"><select name="unit"><option value="days">أيام</option><option value="weeks">أسابيع</option><option value="months">أشهر</option></select></Field></div>}
        <ErrorLine message={task.message} /><div className="p-actions"><Submit busy={task.busy}>حفظ المرحلة</Submit><Button onClick={close}>إلغاء</Button></div>
      </form>}
  </Dialog>;
}
export function RecordsIcon() { return <ClipboardList size={16} aria-hidden="true" />; }
