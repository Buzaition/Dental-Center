import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CalendarPlus, ClipboardCheck, Cross, FilePlus2, ShieldCheck, UsersRound } from 'lucide-react';
import { Link, usePrototype } from './context';
import { Badge, Button, ErrorLine, Field, Submit, SuccessMark, useTask, values } from './ui';
import { visitOptions } from './model';
import type { Gender, PatientInput, RequestInput, Role, VisitType } from './model';

export function Brand({ short = false, name = 'مركز الأسنان' }: { short?: boolean; name?: string }) {
  return <span className="p-brand"><span className="p-brand-mark"><Cross size={20} strokeWidth={2.3} aria-hidden="true" /></span>
    {!short && <span>{name}<small>إدارة العيادات</small></span>}</span>;
}

export function DemoSignIn() {
  const { signIn } = usePrototype();
  const [role, setRole] = useState<Role>('reception');
  return <div className="p-entry"><header className="p-entry-top"><Link to="/"><Brand /></Link><Link className="p-button p-button-secondary" to="/book">طلب موعد <ArrowLeft size={16} aria-hidden="true" /></Link></header>
    <main className="p-entry-main"><section className="p-login-panel"><Badge tone="warning">عرض تجريبي</Badge>
      <h1>دخول فريق العمل</h1><p>اختر دورًا لتجربة مساحة الاستقبال ببيانات وهمية.</p>
      <fieldset className="p-role-list"><legend>الدور في العرض</legend>{([
        ['reception', 'موظف الاستقبال', 'المواعيد وطلبات الحجز وحركة المرضى', UsersRound],
        ['admin', 'مدير المركز', 'إدارة الغرف والجداول وإعدادات العرض', ShieldCheck],
        ['doctor', 'طبيب', 'قائمة الانتظار والنداء وإدارة الجلسة', Cross],
      ] as const).map(([key, title, detail, Icon]) => <label key={key} className="p-role">
        <Icon size={21} aria-hidden="true" /><span><strong>{title}</strong><small>{detail}</small></span>
        <input type="radio" name="role" checked={key === role} onChange={() => setRole(key)} />
      </label>)}</fieldset>
      <Button kind="primary" className="p-full" onClick={() => signIn(role)}>دخول العرض <ArrowLeft size={17} aria-hidden="true" /></Button>
    </section><aside className="p-entry-aside"><div className="p-entry-content"><CalendarPlus size={32} aria-hidden="true" />
      <h2>من طلب الحجز إلى آخر متابعة.</h2>
      <p>استقبل الطلبات، نظّم مواعيد ست غرف، وتابع رحلة المريض من لوحة واحدة.</p>
      <div className="p-entry-flow"><span>طلبات الحجز</span><span>المواعيد</span><span>حركة الغرف</span></div></div>
    </aside></main><footer className="p-entry-footer">بيانات العرض محفوظة في هذا المتصفح فقط.</footer></div>;
}
export function PatientFields({ person }: { person?: Partial<PatientInput> }) {
  return <>
    <Field label="الاسم التجريبي"><input name="name" required minLength={3} maxLength={70} defaultValue={person?.name} /></Field>
    <Field label="رقم الهاتف التجريبي" hint="١١ خانة تبدأ بـ 000، مثل 00000000909.">
      <input name="phone" type="tel" inputMode="numeric" dir="ltr" required maxLength={18} defaultValue={person?.phone} />
    </Field>
    <div className="p-form-grid"><Field label="العمر"><input name="age" type="number" required min={1} max={120} defaultValue={person?.age} /></Field>
      <Field label="النوع"><select name="gender" required defaultValue={person?.gender ?? ''}>
        <option disabled value="">اختر</option><option value="female">أنثى</option><option value="male">ذكر</option>
      </select></Field></div>
  </>;
}
export function readPatient(data: (key: string) => string): PatientInput {
  return { name: data('name'), phone: data('phone'), age: Number(data('age')), gender: data('gender') as Gender };
}
export function RequestFields({ request }: { request?: RequestInput }) {
  const {state} = usePrototype();
  return <>
    <PatientFields person={request} />
    <div className="p-form-grid">
      <Field label="نوع الزيارة"><select name="visitType" defaultValue={request?.visitType ?? 'checkup'}>
        {visitOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field>
      <Field label="التخصص المفضل"><select name="clinicId" defaultValue={request?.clinicId ?? ''}>
        <option value="">أحتاج مساعدة في الاختيار</option>
        {state.clinics.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
    </div>
    <Field label="ملاحظة لموظف الاستقبال · اختياري"><textarea name="note" rows={3} maxLength={240} defaultValue={request?.note}
      placeholder="مثال: أفضل موعدًا بعد الظهر." /></Field>
  </>;
}
export function readRequest(data: (key: string) => string): RequestInput {
  return { ...readPatient(data), clinicId: data('clinicId'), visitType: data('visitType') as VisitType, note: data('note') };
}

export function PublicBooking() {
  const { run } = usePrototype();
  const task = useTask();
  const [receipt, setReceipt] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = values(event);
    const result = await task.perform(() => run({ type: 'submit', input: readRequest(data) }));
    if (result.ok && result.value) setReceipt(result.value);
  }
  return <div className="p-entry p-public">
    <header className="p-entry-top"><Brand /><Link to="/staff/login" className="p-button p-button-secondary"><ArrowRight size={15} aria-hidden="true" /> دخول الموظفين</Link></header>
    <main className="p-public-main">
      <aside className="p-public-intro"><Badge tone="warning">عرض تجريبي</Badge><h1>طلب موعد</h1>
      <p>يستلم فريق الاستقبال طلبك ويراجع التخصص والموعد المناسبين.</p>
      <ol><li><FilePlus2 size={19} aria-hidden="true" /><span><strong>أرسل طلبك</strong><small>أدخل البيانات المخصصة للعرض.</small></span></li>
        <li><ClipboardCheck size={19} aria-hidden="true" /><span><strong>مراجعة الاستقبال</strong><small>سيظهر الطلب قيد المراجعة.</small></span></li></ol></aside>
      <section className="p-public-form">{receipt ? <div role="status" className="p-receipt">
        <SuccessMark /><h2>تم استلام الطلب</h2><p>أضيف إلى قائمة مراجعة الاستقبال في هذا المتصفح.</p>
        <div className="p-receipt-ref"><span>الرقم المرجعي</span><strong dir="ltr">{receipt}</strong><Badge tone="warning">قيد المراجعة</Badge></div>
        <Link to="/track" className="p-button p-button-primary">متابعة الطلب</Link><Button onClick={() => setReceipt('')}>إرسال طلب آخر</Button>
      </div> : <>
        <h2>بيانات الطلب</h2>
        <div className="p-info">استخدم اسمًا ورقمًا وهميين. تجنّب إدخال بيانات شخصية أو طبية حقيقية.</div>
        <form className="p-form" onSubmit={submit}><RequestFields /><ErrorLine message={task.message} />
          <Submit busy={task.busy}>إرسال طلب الموعد <ArrowLeft size={17} aria-hidden="true" /></Submit></form>
      </>}</section>
    </main><footer className="p-entry-footer">مركز الأسنان • عرض ببيانات وهمية</footer>
  </div>;
}
