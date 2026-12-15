import { addDays, dayAt, dayDate, normal, queueNumber, statusLabel } from './model';
import type {
  Appointment, AppointmentStatus, Clock, Command, PatientInput, PrototypeService, Role, Snapshot, TreatmentCase,
} from './model';
import { makeFixture } from './fixtures';
import { conflict } from './scheduling';

export const STORE_KEY = 'dental-center:ui-prototype:v1';
type StorageAdapter = Pick<Storage, 'getItem' | 'setItem'>;
const adminCommands = new Set<Command['type']>(['clinic', 'doctor', 'settings', 'reset', 'voiceSettings']);
const progress = new Set<AppointmentStatus>(['arrived', 'called', 'inProgress']);
const done = new Set<AppointmentStatus>(['completed', 'cancelled', 'noShow']);
const validNext: Record<AppointmentStatus, AppointmentStatus[]> = {
  confirmed: ['arrived', 'cancelled', 'noShow'], arrived: ['called', 'inProgress', 'cancelled'],
  called: ['inProgress', 'cancelled'], inProgress: ['completed'], completed: [], cancelled: [], noShow: [],
};

function must<T>(x: T | undefined | null, error: string): T {
  if (x === undefined || x === null) throw new Error(error);
  return x;
}
export function patientFields(input: PatientInput) {
  const name = input.name.trim(), phone = normal(input.phone).replace(/\s/g, '');
  if (name.length < 3 || name.length > 70) throw new Error('اكتب اسمًا افتراضيًا من ٣ إلى ٧٠ حرفًا.');
  if (!/^000\d{8}$/.test(phone)) throw new Error('استخدم رقمًا تجريبيًا من ١١ خانة يبدأ بـ 000.');
  if (!Number.isInteger(input.age) || input.age < 1 || input.age > 120) throw new Error('العمر يجب أن يكون بين ١ و١٢٠.');
  return { name, phone, age: input.age, gender: input.gender };
}
const id = (state: Snapshot, prefix: string) => prefix + '-' + state.next++;
const fail = (message: string): never => { throw new Error(message); };
const bounded = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;
function event(state: Snapshot, text: string, now: Date) {
  state.history.unshift({ id: id(state, 'H'), text, at: now.toISOString() });
  state.history = state.history.slice(0, 100);
}
function notice(state: Snapshot, title: string, detail: string, href: string, now: Date) {
  state.notices.unshift({ id: id(state, 'N'), title, detail, href, read: false, at: now.toISOString() });
  state.notices = state.notices.slice(0, 100);
}
function caseBy(state: Snapshot, caseId: string) { return must(state.cases.find(item => item.id === caseId), 'الحالة غير موجودة.'); }
function personBy(state: Snapshot, patientId: string) { return must(state.patients.find(person => person.id === patientId), 'اختر ملف مريض.'); }
function bookingBy(state: Snapshot, bookingId: string) { return must(state.appointments.find(item => item.id === bookingId), 'الموعد غير موجود.'); }
function requestBy(state: Snapshot, requestId: string) { return must(state.requests.find(request => request.id === requestId), 'الطلب غير موجود.'); }
function clinicBy(state: Snapshot, clinicId: string) { return must(state.clinics.find(clinic => clinic.id === clinicId), 'الغرفة غير موجودة.'); }

function book(state: Snapshot, command: Extract<Command, { type: 'book' }>, now: Date) {
  const slot = command.slot;
  const clinic = clinicBy(state, slot.clinicId);
  const request = command.requestId ? requestBy(state, command.requestId) : undefined;
  if (request?.status === 'accepted') return request.detail;
  if (request && request.status !== 'pending') fail('هذا الطلب غير قابل للقبول.');
  if (request?.clinicId && request.clinicId !== slot.clinicId) fail('حدّث تخصص الطلب أولًا.');
  const treatment = command.stage ? caseBy(state, command.stage.caseId) : undefined;
  const stage = command.stage && treatment ? must(treatment.stages.find(item => item.id === command.stage?.stageId), 'المرحلة غير موجودة.') : undefined;
  if (stage && (stage.status !== 'planned' || treatment?.state !== 'active')) fail('المرحلة غير متاحة للحجز.');
  const person = treatment ? personBy(state, treatment.patientId) : command.patientId ? personBy(state, command.patientId) :
    request ? { ...patientFields(request), id: id(state, 'P'), created: now.toISOString() } : fail('اختر ملف مريض.');
  const issue = conflict(state, slot, now, { patientId: person.id, stage: stage && treatment ? { treatment, id: stage.id } : undefined });
  if (issue) fail(issue);
  if (!state.patients.some(item => item.id === person.id)) state.patients.unshift(person);
  const activeCase: TreatmentCase = treatment ?? { id: id(state, 'C'), patientId: person.id, title: clinic.name, stages: [], state: 'active' };
  if (!treatment) state.cases.unshift(activeCase);
  const bookingId = id(state, 'A');
  const currentStage = stage ?? { id: id(state, 'S'), clinicId: clinic.id, title: clinic.name, status: 'planned' as const };
  if (!stage) activeCase.stages.push(currentStage);
  const appointment: Appointment = { ...slot, id: bookingId, patientId: person.id, caseId: activeCase.id,
    stageId: currentStage.id, version: 1, status: 'confirmed', type: request?.visitType ?? command.visitType, buffer: clinic.buffer,
    source: request ? 'request' : stage?.notBefore ? 'followup' : stage ? 'transfer' : 'desk' };
  Object.assign(currentStage, { status: 'scheduled', appointmentId: bookingId });
  state.appointments.push(appointment);
  if (request) { request.status = 'accepted'; request.detail = bookingId; }
  event(state, 'تأكيد موعد ' + bookingId, now);
  return bookingId;
}

function transition(state: Snapshot, command: Extract<Command, {type: 'transition'}>, now: Date) {
  const booking = bookingBy(state, command.id);
  const action = command.action;
  if (!validNext[booking.status].includes(action)) fail('لم تعد هذه الخطوة متاحة لهذا الموعد.');
  const clinic = clinicBy(state, booking.clinicId);
  const treatment = caseBy(state, booking.caseId);
  const stage = must(treatment.stages.find(item => item.id === booking.stageId), 'المرحلة غير موجودة.');
  if (action === 'arrived') { booking.checkIn = now.getTime(); booking.queueNumber = queueNumber(booking); }
  if (action === 'called') recordCall(state, booking, now);
  if (action === 'inProgress') {
    if (clinic.status !== 'available') fail('أكد جاهزية الغرفة قبل بدء الجلسة.');
    if (state.appointments.some(item => item.status === 'inProgress' && (item.patientId === booking.patientId || item.doctorId === booking.doctorId)))
      fail('المريض أو الطبيب لديه جلسة جارية.');
    if (stage.after && treatment.stages.find(item => item.id === stage.after)?.status !== 'completed') fail('يجب إكمال المرحلة السابقة أولًا.');
    clinic.status = 'occupied'; booking.actualStart = now.getTime(); stage.status = 'active';
  }
  if (action === 'completed') {
    booking.actualEnd = now.getTime(); stage.status = 'completed'; clinic.status = 'preparing';
    clinic.readyAt = now.getTime() + booking.buffer * 60000;
    notice(state, 'الغرفة تحتاج إلى التجهيز', clinic.name, '/operations', now);
  }
  if (action === 'cancelled' || action === 'noShow') {
    const reason = command.reason?.trim();
    if (!reason) fail('أدخل سبب الإجراء.');
    if (action === 'noShow' && dayAt(now) <= booking.day &&
      (dayAt(now) < booking.day || now.getTime() < bookingExpected(booking, now) + state.settings.late * 60000))
      fail('لم تنتهِ مهلة الحضور بعد.');
    if (treatment.stages.some(item => item.after === stage.id && item.status === 'scheduled')) fail('راجع حجز المرحلة التالية أولًا.');
    booking.reason = reason;
    stage.status = 'planned'; stage.appointmentId = undefined;
  }
  booking.status = action; booking.version++;
  event(state, statusLabel[action] + ' • ' + booking.id, now);
}

function recordCall(state: Snapshot, booking: Appointment, now: Date) {
  if (!booking.checkIn) fail('سجّل وصول المريض أولًا.');
  const room = clinicBy(state, booking.clinicId);
  state.calls = [...(state.calls ?? []), { id: id(state, 'CALL'), appointmentId: booking.id, number: queueNumber(booking), room: room.number, at: now.getTime() }].slice(-50);
}

function bookingExpected(booking: Appointment, now: Date) {
  const minuteString = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  const [h, m] = minuteString.split(':').map(Number);
  const minutes = (h ?? 0) * 60 + (m ?? 0);
  return now.getTime() + (booking.start - minutes) * 60000;
}

function move(state: Snapshot, appointment: Appointment, slot: Appointment | Extract<Command, {type: 'reschedule'}>['slot'], version: number, now: Date, reason: string) {
  if (appointment.version !== version || appointment.status !== 'confirmed') fail('تغيّر الموعد. افتحه مرة أخرى.');
  if (appointment.duration !== slot.duration && !reason.trim()) fail('أدخل سبب تعديل المدة.');
  const treatment = caseBy(state, appointment.caseId);
  const issue = conflict(state, slot, now, { previous: appointment, patientId: appointment.patientId, stage: { treatment, id: appointment.stageId } });
  if (issue) fail(issue);
  Object.assign(appointment, { day: slot.day, start: slot.start, doctorId: slot.doctorId, duration: slot.duration, version: appointment.version + 1 });
}

function followupDay(anchor: Date, days: number, unit: 'days' | 'weeks' | 'months' = 'days') {
  if (unit !== 'months') return addDays(dayAt(anchor), days * (unit === 'weeks' ? 7 : 1));
  const date = dayDate(dayAt(anchor)), requested = date.getUTCDate();
  date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + days);
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(requested, end));
  return dayAt(date);
}

function apply(state: Snapshot, command: Command, now: Date): string | undefined {
  switch (command.type) {
    case 'submit': {
      const person = patientFields(command.input);
      if (command.input.clinicId) clinicBy(state, command.input.clinicId);
      if (command.input.note.length > 240) fail('اختصر الملاحظة إلى ٢٤٠ حرفًا.');
      const requestId = id(state, 'R');
      state.requests.unshift({ ...command.input, ...person, id: requestId, received: now.toISOString(), status: 'pending' });
      notice(state, 'طلب حجز جديد', person.name, '/requests', now);
      return requestId;
    }
    case 'patientChange': {
      const request = requestBy(state, command.id);
      if (normal(command.phone).replace(/\s/g, '') !== request.phone || request.status === 'rejected') fail('الطلب غير متاح.');
      request.changeRequest = command.action;
      notice(state, command.action === 'cancel' ? 'طلب إلغاء من المريض' : 'طلب تعديل من المريض', request.id, '/requests', now);
      event(state, 'طلب متابعة ' + request.id, now); return;
    }
    case 'call': {
      const booking = bookingBy(state, command.id);
      if (booking.status === 'arrived') transition(state, {type:'transition',id:booking.id,action:'called'}, now);
      else if (booking.status === 'called') { recordCall(state, booking, now); event(state, 'إعادة نداء ' + booking.id, now); }
      else fail('يمكن نداء المرضى الموجودين في الانتظار فقط.');
      return;
    }
    case 'skip': {
      const booking = bookingBy(state, command.id);
      if (!booking.checkIn || !['arrived','called'].includes(booking.status)) fail('المريض ليس في الانتظار.');
      booking.status = 'arrived'; booking.checkIn = now.getTime(); booking.version++;
      event(state, 'تأجيل الدور ' + booking.id, now); return;
    }
    case 'visitNote': {
      const booking = bookingBy(state, command.id);
      if (!['inProgress','completed'].includes(booking.status) || command.note.length > 400) fail('الملاحظة غير متاحة أو طويلة.');
      booking.visitNote = command.note.trim(); event(state, 'تسجيل ملاحظة تجريبية ' + booking.id, now); return;
    }
    case 'voiceSettings': {
      if (![1,2,3].includes(command.voice.repeats) || !bounded(command.voice.volume, 0, 100)) fail('تحقق من إعدادات النداء.');
      state.voice = command.voice; return;
    }
    case 'patient': {
      const input = patientFields(command.input);
      if (command.id) { Object.assign(personBy(state, command.id), input); event(state, 'تحديث ملف ' + command.id, now); return command.id; }
      const patientId = id(state, 'P');
      state.patients.unshift({ ...input, id: patientId, created: now.toISOString() });
      event(state, 'تسجيل ملف ' + patientId, now);
      return patientId;
    }
    case 'requestEdit': {
      const request = requestBy(state, command.id);
      if (request.status !== 'pending') fail('يمكن تعديل الطلبات قيد المراجعة فقط.');
      Object.assign(request, command.input, patientFields(command.input));
      event(state, 'تعديل الطلب ' + request.id, now);
      return;
    }
    case 'requestStatus': {
      const request = requestBy(state, command.id);
      if (request.status !== 'pending') fail('يمكن متابعة الطلبات قيد المراجعة فقط.');
      const note = command.note.trim();
      if (!note) fail('أدخل سبب الإجراء أو ملخص التواصل.');
      request.detail = note;
      if (command.action === 'reject') request.status = 'rejected';
      event(state, (command.action === 'reject' ? 'رفض طلب ' : 'تسجيل محاولة تواصل ') + request.id, now);
      return;
    }
    case 'book': return book(state, command, now);
    case 'reschedule': {
      const booking = bookingBy(state, command.id), before = { ...booking };
      move(state, booking, command.slot, command.version, now, command.reason);
      state.undo = { before, version: booking.version };
      event(state, 'تعديل موعد ' + booking.id, now);
      return;
    }
    case 'undo': {
      const undo = must(state.undo, 'لا يوجد تعديل للتراجع عنه.');
      const booking = bookingBy(state, undo.before.id);
      move(state, booking, undo.before, undo.version, now, 'استعادة المدة السابقة');
      event(state, 'استعادة موعد ' + booking.id, now); state.undo = null;
      return;
    }
    case 'transition': transition(state, command, now); return;
    case 'stage': {
      const treatment = caseBy(state, command.id);
      if (treatment.state !== 'active') fail('الحالة مكتملة.');
      clinicBy(state, command.clinicId);
      const title = command.title.trim();
      if (!title) fail('أدخل اسم المرحلة حسب توجيه الطبيب.');
      const prior = treatment.stages.find(item => item.id === command.after);
      if (command.after && !prior) fail('اختر مرحلة سابقة في هذه الحالة.');
      const priorBooking = state.appointments.find(item => item.id === prior?.appointmentId);
      if (command.days !== undefined && (!bounded(command.days, 1, 365) || prior?.status !== 'completed' || !priorBooking?.actualEnd))
        fail('اختر جلسة مكتملة وفاصل متابعة موجبًا.');
      const notBefore = command.days !== undefined && priorBooking?.actualEnd ?
        followupDay(new Date(priorBooking.actualEnd), command.days, command.unit) : undefined;
      treatment.stages.push({ id: id(state, 'S'), title, clinicId: command.clinicId, status: 'planned', after: prior?.id, notBefore });
      event(state, 'إضافة مرحلة إلى ' + treatment.id, now);
      return;
    }
    case 'caseClose': {
      const treatment = caseBy(state, command.id);
      if (treatment.stages.some(stage => stage.status !== 'completed') || state.appointments.some(item => item.caseId === treatment.id && !done.has(item.status)))
        fail('أكمل مراحل الحالة ومواعيدها أولًا.');
      treatment.state = 'completed'; event(state, 'إغلاق الحالة ' + treatment.id, now);
      return;
    }
    case 'ready': {
      const clinic = clinicBy(state, command.id);
      if (clinic.status !== 'preparing') fail('الغرفة ليست قيد التجهيز.');
      if ((clinic.readyAt ?? 0) > now.getTime()) fail('لم تنتهِ مدة التجهيز بعد.');
      clinic.status = 'available'; clinic.readyAt = undefined;
      event(state, 'تأكيد جاهزية ' + clinic.name, now);
      return;
    }
    case 'clinic': {
      const clinic = clinicBy(state, command.id);
      if (!bounded(command.duration, 5, 180) || !bounded(command.buffer, 0, 90)) fail('تحقق من مدة الجلسة والتجهيز.');
      if (command.closed && (clinic.status === 'occupied' || clinic.status === 'preparing' ||
        state.appointments.some(item => item.clinicId === clinic.id && item.day >= dayAt(now) && (item.status === 'confirmed' || progress.has(item.status)))))
        fail('راجع حجوزات الغرفة وحالتها الحالية قبل إغلاقها.');
      if (command.closed) clinic.status = 'closed';
      else if (clinic.status === 'closed') clinic.status = 'available';
      clinic.duration = command.duration; clinic.buffer = command.buffer;
      event(state, 'تحديث الغرفة ' + clinic.number, now); return;
    }
    case 'doctor': {
      const doctor = must(state.doctors.find(item => item.id === command.id), 'الطبيب غير موجود.');
      const { shift } = command;
      if (!command.name.trim() || !bounded(shift.start, 0, 1439) || !bounded(shift.end, shift.start + 5, 1440) || !shift.days.length ||
        (shift.breakStart !== shift.breakEnd && (!bounded(shift.breakStart, shift.start, shift.end) || !bounded(shift.breakEnd, shift.breakStart + 1, shift.end))))
        fail('تحقق من أيام ومواعيد العمل والاستراحة.');
      if (state.appointments.some(item => item.doctorId === doctor.id && item.day >= dayAt(now) &&
        (item.status === 'confirmed' || progress.has(item.status)) &&
        (!command.enabled || !shift.days.includes(dayDate(item.day).getUTCDay()) || item.start < shift.start || item.start + item.duration > shift.end ||
         (shift.breakEnd > shift.breakStart && item.start < shift.breakEnd && item.start + item.duration > shift.breakStart))))
        fail('هناك حجوزات تتأثر بتغيير الجدول. راجعها أولًا.');
      Object.assign(doctor, { name: command.name.trim(), shift, enabled: command.enabled });
      event(state, 'تحديث جدول ' + doctor.name, now); return;
    }
    case 'settings': {
      const settings = command.settings;
      if (!settings.centerName.trim() || !bounded(settings.open, 0, 1439) || !bounded(settings.close, settings.open + 60, 1440) ||
        ![5, 10, 15].includes(settings.grid) || !bounded(settings.horizon, 1, 120) || !bounded(settings.late, 0, 120)) fail('تحقق من إعدادات ساعات العمل والحجز.');
      if (state.appointments.some(item => item.day >= dayAt(now) && (item.status === 'confirmed' || progress.has(item.status)) &&
        (item.start < settings.open || item.start + item.duration + item.buffer > settings.close)))
        fail('تغيير ساعات العمل يتعارض مع مواعيد قائمة.');
      state.settings = settings;
      event(state, 'تحديث إعدادات الحجز', now); return;
    }
    case 'notice':
      for (const item of state.notices) if (!command.id || item.id === command.id) item.read = true;
      return;
    case 'reset': return;
  }
}
function load(storage: StorageAdapter) {
  try {
    const text = storage.getItem(STORE_KEY);
    if (!text) return undefined;
    const parsed = JSON.parse(text) as Snapshot;
    if (parsed.schema === 1 && Array.isArray(parsed.appointments) && Array.isArray(parsed.patients) &&
      Array.isArray(parsed.clinics) && Array.isArray(parsed.cases) && parsed.settings) return parsed;
  } catch { /* A corrupt or unavailable store opens with a clean fixture. */ }
}

export function createMockService(storage: StorageAdapter, clock: Clock = () => new Date()): PrototypeService & { refresh(): void } {
  let state = load(storage) ?? makeFixture(clock());
  const listeners = new Set<() => void>();
  const publish = (value: Snapshot) => { state = value; for (const listener of listeners) listener(); };
  return {
    snapshot: () => state,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    refresh() { const saved = load(storage); if (saved) publish(saved); },
    async run(role, command) {
      if (!role && command.type !== 'submit' && command.type !== 'patientChange') fail('افتح حساب العرض أولًا.');
      if (role !== 'admin' && adminCommands.has(command.type)) fail('هذا الإجراء مخصص لمدير العرض.');
      if (role === 'doctor' && !['call','skip','transition','visitNote','stage','ready','patientChange','submit'].includes(command.type)) fail('الإجراء غير متاح في مساحة الطبيب.');
      if (role === 'doctor' && command.type === 'transition' && !['called','inProgress','completed'].includes(command.action)) fail('تسجيل الوصول والإلغاء من اختصاص الاستقبال.');
      const now = clock();
      const next = command.type === 'reset' ? makeFixture(now) : structuredClone(load(storage) ?? state);
      const result = apply(next, command, now);
      try { storage.setItem(STORE_KEY, JSON.stringify(next)); }
      catch { fail('تعذّر حفظ بيانات العرض في هذا المتصفح. تحقق من إعدادات التخزين.'); }
      publish(next);
      return result;
    },
  };
}
