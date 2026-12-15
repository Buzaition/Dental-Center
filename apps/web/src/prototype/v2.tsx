import { useEffect, useRef, useState } from 'react';
import { Activity, ArrowLeft, CalendarDays, Clock3, Monitor, Stethoscope, UsersRound, Volume2 } from 'lucide-react';
import { Brand } from './auth-public';
import { Link, usePrototype } from './context';
import { ar, appointmentOrder, dayAt, dayLabel, normal, queueNumber, roomLabel, statusLabel, time, visitLabels } from './model';
import type { Appointment, CallEvent, Command, VoiceSettings } from './model';
import { Badge, Button, Empty, ErrorLine, PageHead, Panel } from './ui';

const voiceDefaults: VoiceSettings = {enabled:true,repeats:2,volume:80};
const roomText = (n: number) => String(n).padStart(2,'0');
const waiting = (a: Appointment) => !!a.checkIn && ['arrived','called'].includes(a.status);
const byArrival = (a: Appointment,b: Appointment) => (a.checkIn ?? 0)-(b.checkIn ?? 0);

export function PublicHome() {
  const {state,role} = usePrototype();
  return <div className="v2-public"><header className="v2-header"><Brand name={state.settings.centerName}/><div className="v2-actions"><Badge tone="warning">عرض تجريبي</Badge><Link to={role === 'doctor' ? '/doctor' : role ? '/dashboard' : '/staff/login'} className="p-button p-button-secondary">دخول فريق العمل</Link></div></header>
    <main className="v2-public-main"><section className="v2-hero"><div><span className="v2-eyebrow">رعاية متكاملة · ست عيادات متخصصة</span><h1>ابتسامتك تبدأ<br/>بموعد بسيط.</h1><p>اختر التخصص المناسب، أرسل طلب حجزك، وتابع موعدك وزيارتك من مكان واحد.</p><div className="v2-actions"><Link to="/book" className="p-button p-button-primary">احجز موعدك الآن <ArrowLeft size={18}/></Link><Link to="/track" className="p-button p-button-secondary">متابعة حجز سابق</Link></div><small>لا يلزم إنشاء حساب · تأكيد الحجز من الاستقبال</small></div>
    <div className="v2-hero-art"><div className="v2-art-icon"><Stethoscope size={68} strokeWidth={1.2}/></div><div className="v2-art-card"><span>رعاية الأسنان</span><strong>٦ تخصصات · رحلة واحدة</strong><div className="v2-art-line"/></div></div></section>
    <section className="v2-services"><h2>تخصصاتنا</h2><p>كل غرفة مخصصة لخدمة محددة، وفريق الاستقبال يساعدك في اختيار الموعد.</p><div className="v2-grid">{state.clinics.map(c=><Link key={c.id} to="/book" className="v2-service"><span className="v2-service-icon"><Stethoscope size={23}/></span><strong>{c.name}</strong><small>{c.note}</small><ArrowLeft size={17}/></Link>)}</div></section></main><footer className="v2-footer">مركز الأسنان · نسخة للعرض فقط · بيانات وهمية</footer></div>;
}

export function Tracking() {
  const {state,run} = usePrototype();
  const [ref,setRef] = useState('');
  const [phone,setPhone] = useState('');
  const [searched,setSearched] = useState(false);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const request = searched ? state.requests.find(r=>r.id.toUpperCase()===ref.trim().toUpperCase() && r.phone===normal(phone).replace(/\s/g,'')) : undefined;
  const appointment = request?.status==='accepted' ? state.appointments.find(a=>a.id===request.detail) : undefined;
  async function change(action:'reschedule'|'cancel') {
    if(!request || busy)return;
    setBusy(true);setMessage('');
    try {await run({type:'patientChange',id:request.id,phone,action});setMessage('تم إرسال طلبك للاستقبال للمراجعة. لم يتم تغيير الموعد تلقائيًا.');}
    catch(e){setMessage(e instanceof Error?e.message:'تعذر إرسال الطلب.');}finally{setBusy(false);}
  }
  return <div className="v2-public"><header className="v2-header"><Link to="/"><Brand/></Link><Link className="p-button p-button-secondary" to="/book">حجز جديد</Link></header><main className="v2-track"><Badge tone="warning">محاكاة محلية</Badge><h1>متابعة حجزك</h1><p>أدخل رقم الطلب ورقم الهاتف التجريبي المستخدم عند الحجز. هذه ليست آلية تحقق آمنة للاستخدام الفعلي.</p>
    <form className="v2-card v2-form" onSubmit={e=>{e.preventDefault();setSearched(true);setMessage('');}}><label>رقم الطلب<input required dir="ltr" placeholder="R-1041" value={ref} onChange={e=>{setRef(e.target.value);setSearched(false);}}/></label><label>الهاتف التجريبي<input required dir="ltr" placeholder="00000000901" value={phone} onChange={e=>{setPhone(e.target.value);setSearched(false);}}/></label><Button kind="primary" type="submit">عرض حالة الطلب</Button></form>
    {searched && (request ? <div className="v2-card"><div className="v2-between"><h2>{request.id}</h2><Badge tone={request.status==='accepted'?'completed':'warning'}>{request.status==='accepted'?'تم التأكيد':request.status==='rejected'?'مرفوض':'قيد المراجعة'}</Badge></div><p>{state.clinics.find(c=>c.id===request.clinicId)?.name ?? 'اختيار التخصص مع الاستقبال'}</p>{appointment && <><h3>{dayLabel(appointment.day)} · <bdi>{time(appointment.start)}</bdi></h3><p>الحالة: {statusLabel[appointment.status]}</p>{appointment.checkIn && !['cancelled','noShow'].includes(appointment.status) && <strong dir="ltr">{queueNumber(appointment)}</strong>}</>}{request.changeRequest && <p>طلب {request.changeRequest==='cancel'?'إلغاء':'تعديل'} بانتظار مراجعة الاستقبال.</p>}{request.status!=='rejected' && <div className="v2-actions"><Button disabled={busy} onClick={()=>void change('reschedule')}>طلب تعديل</Button><Button disabled={busy} onClick={()=>void change('cancel')}>طلب إلغاء</Button></div>}<p role="status">{message}</p></div>:<Empty title="لم يتم العثور على الطلب." detail="راجع الرقم والهاتف التجريبي."/>)}<Link to="/">العودة للرئيسية</Link></main></div>;
}

export function DoctorWorkspace() {
  const {state,run,role,signOut} = usePrototype();
  const [doctorId,setDoctorId] = useState(()=>sessionStorage.getItem('dental-v2-doctor') ?? 'r1d0');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [selected,setSelected] = useState('');
  const [note,setNote] = useState('');
  const [days,setDays] = useState(7);
  const doctor = state.doctors.find(d=>d.id===doctorId && d.enabled) ?? state.doctors.find(d=>d.enabled);
  const room = state.clinics.find(c=>c.id===doctor?.clinicId);
  const today=dayAt(new Date());
  const all = state.appointments.filter(a=>a.doctorId===doctor?.id).sort(appointmentOrder);
  const queue = all.filter(waiting).sort(byArrival);
  const current=all.find(a=>a.status==='inProgress') ?? queue.find(a=>a.id===selected) ?? queue[0];
  const recent=all.filter(a=>a.status==='completed').sort((a,b)=>(b.actualEnd??0)-(a.actualEnd??0))[0];
  const person=state.patients.find(p=>p.id===current?.patientId);
  const history=current?state.appointments.filter(a=>a.patientId===current.patientId && a.status==='completed').sort(appointmentOrder).slice(-5):[];
  async function act(command:Command) {if(busy)return;setBusy(true);setError('');try{await run(command);}catch(e){setError(e instanceof Error?e.message:'تعذر تنفيذ الإجراء.');}finally{setBusy(false);}}
  return <div className="v2-doctor"><header className="v2-header"><Link to="/"><Brand name={state.settings.centerName}/></Link><div className="v2-actions"><Badge tone="warning">حساب طبيب تجريبي</Badge><Link className="p-button p-button-secondary" to="/display">شاشة الانتظار <Monitor size={17}/></Link>{role==='admin'&&<Link className="p-button p-button-secondary" to="/admin/overview">الإدارة</Link>}<Button onClick={signOut}>خروج</Button></div></header><main className="v2-doctor-main"><PageHead title="مساحة عمل الطبيب" detail={dayLabel(today)}/><div className="v2-card v2-between"><label>اختر حسابًا وهميًا للعرض <select value={doctor?.id??''} onChange={e=>{setDoctorId(e.target.value);sessionStorage.setItem('dental-v2-doctor',e.target.value);setSelected('');setNote('');}}>{state.doctors.filter(d=>d.enabled).map(d=><option key={d.id} value={d.id}>{d.name} · {state.clinics.find(c=>c.id===d.clinicId)?.short}</option>)}</select></label><div><strong>{room?.name} · غرفة {room?.number}</strong> {room&&<Badge tone={room.status}>{roomLabel[room.status]}</Badge>}</div></div>
    <ErrorLine message={error}/><div className="v2-metrics"><div><UsersRound size={20}/><span>في الانتظار</span><strong>{ar(queue.length)}</strong></div><div><CalendarDays size={20}/><span>مواعيد اليوم</span><strong>{ar(all.filter(a=>a.day===today).length)}</strong></div><div><Activity size={20}/><span>الجلسات المكتملة اليوم</span><strong>{ar(all.filter(a=>a.day===today&&a.status==='completed').length)}</strong></div></div>
    <div className="v2-doctor-grid"><section className="v2-card"><span className="v2-eyebrow">المريض الحالي / التالي</span>{current&&person ? <><div className="v2-between"><h2>{person.name}</h2><Badge tone={current.status}>{statusLabel[current.status]}</Badge></div><div className="v2-ticket" dir="ltr">{queueNumber(current)}</div><p>{visitLabels[current.type]} · <bdi>{time(current.start)}</bdi> · {person.age} سنة</p><div className="v2-actions">{waiting(current)&&<><Button kind="primary" disabled={busy} onClick={()=>void act({type:'call',id:current.id})}><Volume2 size={17}/>{current.status==='called'?'إعادة النداء':'نداء المريض'}</Button><Button disabled={busy} onClick={()=>void act({type:'transition',id:current.id,action:'inProgress'})}>بدء الجلسة</Button><Button disabled={busy} onClick={()=>{setSelected('');void act({type:'skip',id:current.id});}}>تخطي مؤقت</Button></>}{current.status==='inProgress'&&<Button kind="primary" disabled={busy} onClick={()=>void act({type:'transition',id:current.id,action:'completed'})}>إنهاء الجلسة</Button>}</div><h3>سجل الزيارات السابقة</h3>{history.length?history.map(a=><p key={a.id}>{dayLabel(a.day,true)} · {state.clinics.find(c=>c.id===a.clinicId)?.name} · {a.visitNote||'زيارة مكتملة'}</p>):<p>لا توجد زيارات مكتملة سابقة في العرض.</p>}</>:<Empty title="لا يوجد مريض حاضر." detail="يظهر المرضى بعد تسجيل وصولهم من الاستقبال."/>}{room?.status==='preparing'&&<Button disabled={busy} onClick={()=>void act({type:'ready',id:room.id})}>تأكيد جاهزية الغرفة بعد التجهيز</Button>}
    {recent&&<div className="v2-note"><h3>آخر جلسة مكتملة · {state.patients.find(p=>p.id===recent.patientId)?.name}</h3><label>ملاحظة تجريبية فقط<textarea key={recent.id} placeholder={recent.visitNote||'ملاحظة عن الزيارة'} maxLength={400} value={note} onChange={e=>setNote(e.target.value)}/></label><Button disabled={busy} onClick={()=>void act({type:'visitNote',id:recent.id,note})}>حفظ الملاحظة</Button><div className="v2-actions"><label>متابعة بعد <input type="number" min={1} max={365} value={days} onChange={e=>setDays(Number(e.target.value))}/> يوم</label><Button disabled={busy||!Number.isInteger(days)||days<1||days>365} onClick={()=>void act({type:'stage',id:recent.caseId,clinicId:recent.clinicId,title:'متابعة حسب توجيه الطبيب',after:recent.stageId,days,unit:'days'})}>إضافة متابعة للحالة</Button></div></div>}</section>
    <section className="v2-card"><div className="v2-between"><h2>قائمة الانتظار</h2><Button disabled={busy||!queue.length||current?.status==='inProgress'} onClick={()=>{const next=queue[0];if(next){setSelected(next.id);void act({type:'call',id:next.id});}}}>نداء التالي</Button></div>{queue.map(a=><button key={a.id} type="button" className="v2-queue-row" onClick={()=>{setSelected(a.id);setNote('');}}><b dir="ltr">{queueNumber(a)}</b><span>{state.patients.find(p=>p.id===a.patientId)?.name}</span><Badge tone={a.status}>{statusLabel[a.status]}</Badge></button>)}{!queue.length&&<Empty title="قائمة الانتظار فارغة."/>}<h3>مواعيد اليوم</h3>{all.filter(a=>a.day===today).map(a=><div key={a.id} className="v2-queue-row"><bdi>{time(a.start)}</bdi><span>{state.patients.find(p=>p.id===a.patientId)?.name}</span><Badge tone={a.status}>{statusLabel[a.status]}</Badge></div>)}</section></div></main></div>;
}

export function QueueDisplay() {
  const {state}=usePrototype();
  const calls=state.calls??[];
  const latest=calls.at(-1);
  const fallback=state.appointments.find(a=>a.status==='called'&&a.checkIn);
  const number=latest?.number??(fallback?queueNumber(fallback):'—');
  const roomNumber=latest?.room??state.clinics.find(c=>c.id===fallback?.clinicId)?.number;
  const [sound,setSound]=useState(false);
  const [voiceStatus,setVoiceStatus]=useState('اضغط لتفعيل الصوت على هذه الشاشة');
  const seen=useRef(new Set<string>());
  const pending=useRef<CallEvent[]>([]);
  const playing=useRef(false);
  const mounted=useRef(true);
  const config=state.voice??voiceDefaults;
  const configRef=useRef(config);configRef.current=config;
  const drain=useRef<()=>void>(()=>{});
  drain.current=()=>{
    if(!mounted.current||playing.current||!pending.current.length||!('speechSynthesis' in window))return;
    const call=pending.current.shift();if(!call)return;
    playing.current=true;
    const settings=configRef.current;
    let left=settings.repeats;
    const speak=()=>{
      if(!mounted.current){playing.current=false;return;}
      const utterance=new SpeechSynthesisUtterance('رقم '+call.number.replace('Q-','').split('').join(' ')+'، يرجى التوجه إلى عيادة رقم '+call.room);
      utterance.lang='ar-EG';utterance.volume=settings.volume/100;
      const arabic=window.speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('ar'));
      if(arabic)utterance.voice=arabic;
      utterance.onend=()=>{if(--left>0)speak();else{playing.current=false;drain.current();}};
      utterance.onerror=()=>{playing.current=false;if(mounted.current)setVoiceStatus('تعذر تشغيل النداء؛ تحقق من الصوت واللغة العربية في الجهاز.');drain.current();};
      window.speechSynthesis.speak(utterance);
    };speak();
  };
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;pending.current=[];if('speechSynthesis' in window)window.speechSynthesis.cancel();};},[]);
  useEffect(()=>{if(!sound||!config.enabled)return;for(const call of calls){if(!seen.current.has(call.id)){seen.current.add(call.id);pending.current.push(call);}}drain.current();},[calls,sound,config.enabled]);
  function enable() {
    if(!('speechSynthesis' in window)){setVoiceStatus('هذا المتصفح لا يدعم النداء الصوتي.');return;}
    calls.forEach(c=>seen.current.add(c.id));setSound(true);setVoiceStatus('الصوت مفعل · في انتظار النداء التالي');
    const u=new SpeechSynthesisUtterance('تم تفعيل النداء الصوتي');u.lang='ar-EG';u.volume=config.volume/100;window.speechSynthesis.speak(u);
  }
  return <div className="v2-display"><header><Brand name={state.settings.centerName}/><span className="v2-live"><i/> LIVE · عرض محلي</span></header><main><div className="v2-calling"><span>النداء الحالي · NOW CALLING</span><strong dir="ltr">{number}</strong><h1>{roomNumber?'يرجى التوجه إلى عيادة '+roomText(roomNumber):'في انتظار النداء التالي'}</h1></div><div className="v2-room-grid">{state.clinics.map(c=>{const call=[...calls].reverse().find(x=>x.room===c.number);const active=state.appointments.find(a=>a.clinicId===c.id&&a.status==='called'&&a.checkIn);return <div key={c.id} className={roomNumber===c.number?'v2-room v2-room-active':'v2-room'}><span>عيادة {roomText(c.number)} · {c.short}</span><strong dir="ltr">{call?.number??(active?queueNumber(active):'—')}</strong><small>{roomLabel[c.status]}</small></div>;})}</div><p>برجاء متابعة رقم الدور والتوجه للعيادة عند النداء.</p><div className="v2-display-actions"><button type="button" onClick={enable} disabled={sound}><Volume2 size={18}/> {sound?'الصوت مفعل':'تفعيل الصوت'}</button><button type="button" onClick={()=>{if(document.fullscreenElement){void document.exitFullscreen();}else{void document.documentElement.requestFullscreen?.().catch(()=>{});}}}>ملء الشاشة</button><Link to="/">الرئيسية</Link></div><small role="status">{config.enabled?voiceStatus:'النداء الصوتي متوقف من الإعدادات'} · يعمل بين تبويبات نفس المتصفح فقط</small></main></div>;
}

export function AdminOverview() {
  const {state,run}=usePrototype();
  const [voice,setVoice]=useState(state.voice??voiceDefaults);
  const [msg,setMsg]=useState('');
  const [period,setPeriod]=useState('all');
  const today=dayAt(new Date());
  const rows=state.appointments.filter(a=>period==='all'||(period==='today'?a.day===today:a.day.startsWith(today.slice(0,7))));
  const completed=rows.filter(a=>a.status==='completed');
  const wait=rows.filter(a=>a.actualStart!==undefined&&a.checkIn!==undefined);
  const avg=wait.length?Math.round(wait.reduce((s,a)=>s+Math.max(0,(a.actualStart!-a.checkIn!)/60000),0)/wait.length):0;
  const count=(status:string)=>rows.filter(a=>a.status===status).length;
  return <><PageHead title="لوحة الإدارة والتحليلات" detail="مؤشرات محسوبة من سجلات العرض الوهمية"><Link className="p-button p-button-secondary" to="/admin/settings">إعدادات المركز</Link></PageHead><div className="v2-between"><label>الفترة <select value={period} onChange={e=>setPeriod(e.target.value)}><option value="all">كل البيانات</option><option value="today">اليوم</option><option value="month">هذا الشهر</option></select></label><Badge tone="warning">بيانات تجريبية</Badge></div>
    <div className="v2-metrics"><div><CalendarDays size={20}/><span>إجمالي الحجوزات</span><strong>{ar(rows.length)}</strong></div><div><Activity size={20}/><span>الزيارات المكتملة</span><strong>{ar(completed.length)}</strong></div><div><Clock3 size={20}/><span>متوسط الانتظار المرصود</span><strong>{ar(avg)} د</strong></div><div><UsersRound size={20}/><span>عدم الحضور</span><strong>{rows.length?Math.round(count('noShow')/rows.length*100):0}%</strong></div></div>
    <div className="v2-doctor-grid"><Panel title="الحجوزات حسب العيادة"><div className="v2-bars">{state.clinics.map(c=>{const n=rows.filter(a=>a.clinicId===c.id).length;return <div key={c.id}><span>{c.name}</span><div><i style={{width:(rows.length?n/rows.length*100:0)+'%'}}/></div><b>{ar(n)}</b></div>;})}</div></Panel><Panel title="إعدادات النداء الصوتي"><form className="v2-form v2-voice" onSubmit={async e=>{e.preventDefault();try{await run({type:'voiceSettings',voice});setMsg('تم حفظ إعدادات النداء في العرض.');}catch(e){setMsg(e instanceof Error?e.message:'تعذر الحفظ.');}}}><label><input type="checkbox" checked={voice.enabled} onChange={e=>setVoice({...voice,enabled:e.target.checked})}/> تشغيل النداء</label><label>عدد مرات النداء<select value={voice.repeats} onChange={e=>setVoice({...voice,repeats:Number(e.target.value)})}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label><label>الصوت {voice.volume}%<input type="range" min="0" max="100" value={voice.volume} onChange={e=>setVoice({...voice,volume:Number(e.target.value)})}/></label><Button kind="primary" type="submit">حفظ إعدادات النداء</Button><span role="status">{msg}</span><Link to="/display">فتح شاشة الانتظار</Link></form></Panel></div><div className="v2-card"><h2>إدارة التشغيل</h2><div className="v2-actions"><Link className="p-button p-button-secondary" to="/admin/doctors">الأطباء والجداول</Link><Link className="p-button p-button-secondary" to="/admin/clinics">الغرف</Link><Link className="p-button p-button-secondary" to="/doctor">معاينة الطبيب</Link><Link className="p-button p-button-secondary" to="/requests">طلبات المرضى</Link></div></div></>;
}

export function WaitingList() {
  const {state}=usePrototype();
  const requests=state.requests.filter(r=>r.status==='pending'||r.changeRequest);
  const released=state.appointments.filter(a=>a.status==='cancelled');
  return <><PageHead title="قائمة المواعيد البديلة" detail="مراجعة فرص المواعيد الملغاة والتواصل قبل اعتماد أي موعد"/><div className="v2-doctor-grid"><Panel title="مواعيد ملغاة"><div className="v2-bars">{released.map(a=><div key={a.id}><span>{state.clinics.find(c=>c.id===a.clinicId)?.name}</span><span>{dayLabel(a.day,true)} · {time(a.start)}</span><Link to="/calendar">مراجعة التقويم</Link></div>)}{!released.length&&<Empty title="لا توجد مواعيد ملغاة في بيانات العرض."/>}</div></Panel><Panel title="طلبات بانتظار المراجعة"><div className="v2-bars">{requests.map(r=><div key={r.id}><span>{r.name}</span><span>{r.changeRequest==='cancel'?'طلب إلغاء':r.changeRequest==='reschedule'?'طلب تعديل':'طلب حجز'}</span><Link to="/requests">مراجعة</Link></div>)}</div></Panel></div><p>هذه معاينة لقائمة المتابعة اليدوية؛ لا يتم إرسال عروض تلقائية أو حجز أي موعد دون التأكيد.</p></>;
}
