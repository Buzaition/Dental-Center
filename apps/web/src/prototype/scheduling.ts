import { addDays, dayAt, dayDate, minutesAt } from './model';
import type { Appointment, Day, Slot, Snapshot, TreatmentCase } from './model';

const reserving = (item: Appointment) => item.status === 'confirmed' || item.status === 'arrived' || item.status === 'called' || item.status === 'inProgress';
const overlap = (start: number, end: number, other: number, otherEnd: number) => start < otherEnd && other < end;
const absolute = (day: Day, minute: number) => dayDate(day).getTime() / 60000 + minute;
type Options = { patientId?: string; previous?: Appointment; stage?: { treatment: TreatmentCase; id: string } };

export function conflict(state: Snapshot, slot: Slot, now: Date, options: Options = {}): string | undefined {
  const clinic = state.clinics.find(room => room.id === slot.clinicId);
  const doctor = state.doctors.find(person => person.id === slot.doctorId);
  if (!clinic || clinic.status === 'closed') return 'الغرفة مغلقة أو غير متاحة.';
  if (options.previous && options.previous.clinicId !== clinic.id) return 'لا يمكن نقل الحجز إلى تخصص آخر. أضف مرحلة إحالة في الحالة.';
  if (!doctor?.enabled || doctor.clinicId !== clinic.id) return 'اختر طبيبًا متاحًا من نفس التخصص.';
  const today = dayAt(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slot.day) || Number.isNaN(dayDate(slot.day).getTime()) || slot.day < today ||
    (slot.day === today && slot.start <= minutesAt(now))) return 'اختر موعدًا في المستقبل.';
  if (slot.day > addDays(today, state.settings.horizon)) return 'التاريخ خارج نطاق الحجز المسموح.';
  if (!Number.isInteger(slot.start) || !Number.isInteger(slot.duration) || slot.duration < 5 || slot.duration > 180 ||
    slot.start % state.settings.grid !== 0 || slot.duration % state.settings.grid !== 0) return 'اختر بداية ومدة على شبكة المواعيد.';
  const end = slot.start + slot.duration;
  const buffer = options.previous?.buffer ?? clinic.buffer;
  if (slot.start < state.settings.open || end + buffer > state.settings.close) return 'الموعد ووقت التجهيز يجب أن يقعَا ضمن ساعات العمل.';
  const shift = doctor.shift;
  if (!shift.days.includes(dayDate(slot.day).getUTCDay()) || slot.start < shift.start || end > shift.end) return 'الموعد خارج فترة عمل الطبيب.';
  if (shift.breakEnd > shift.breakStart && overlap(slot.start, end, shift.breakStart, shift.breakEnd)) return 'الموعد يتداخل مع استراحة الطبيب.';

  for (const other of state.appointments) {
    if (other.id === options.previous?.id || !reserving(other) || other.day !== slot.day) continue;
    if (other.clinicId === clinic.id && overlap(slot.start, end + buffer, other.start, other.start + other.duration + other.buffer))
      return 'الغرفة محجوزة خلال هذه الفترة أو وقت التجهيز.';
    if (other.doctorId === doctor.id && overlap(slot.start, end, other.start, other.start + other.duration))
      return 'للطبيب موعد آخر خلال هذه الفترة.';
    if (options.patientId && other.patientId === options.patientId && overlap(slot.start, end, other.start, other.start + other.duration))
      return 'للمريض موعد آخر خلال هذه الفترة.';
  }

  const context = options.stage;
  const stage = context?.treatment.stages.find(item => item.id === context.id);
  if (stage && context) {
    if (stage.clinicId !== slot.clinicId) return 'اختر غرفة التخصص المحدد للمرحلة.';
    if (stage.notBefore && slot.day < stage.notBefore) return 'الموعد يسبق تاريخ المتابعة المحدد.';
    if (stage.after) {
      const prior = context.treatment.stages.find(item => item.id === stage.after);
      const priorBooking = state.appointments.find(item => item.id === prior?.appointmentId && reserving(item));
      if (prior?.status !== 'completed' && (!priorBooking || absolute(slot.day, slot.start) < absolute(priorBooking.day, priorBooking.start + priorBooking.duration)))
        return 'يجب أن يأتي الموعد بعد المرحلة السابقة.';
    }
    for (const dependent of context.treatment.stages.filter(item => item.after === stage.id)) {
      const booking = state.appointments.find(item => item.id === dependent.appointmentId && reserving(item));
      if (booking && absolute(slot.day, end) > absolute(booking.day, booking.start)) return 'الموعد يتعارض مع مرحلة تالية. راجع مواعيد الحالة.';
    }
  }
}
export function nextSlot(state: Snapshot, clinicId: string, day: Day, now: Date, options: Options = {}, duration?: number, doctorId?: string) {
  const clinic = state.clinics.find(room => room.id === clinicId);
  if (!clinic) return;
  const grid = state.settings.grid;
  const length = duration ?? Math.ceil(clinic.duration / grid) * grid;
  const first = day < dayAt(now) ? dayAt(now) : day;
  for (let offset = 0; offset <= state.settings.horizon; offset++) {
    const date = addDays(first, offset);
    if (date > addDays(dayAt(now), state.settings.horizon)) break;
    const minimum = date === dayAt(now) ? Math.max(state.settings.open, minutesAt(now) + 1) : state.settings.open;
    for (let start = Math.ceil(minimum / grid) * grid; start + length <= state.settings.close; start += grid) {
      for (const doctor of state.doctors.filter(item => item.clinicId === clinicId && item.enabled && (!doctorId || item.id === doctorId))) {
        const slot = { clinicId, doctorId: doctor.id, day: date, start, duration: length };
        if (!conflict(state, slot, now, options)) return slot;
      }
    }
  }
}
