export type Role = 'admin' | 'reception' | 'doctor';
export type AppointmentStatus = 'confirmed' | 'arrived' | 'called' | 'inProgress' | 'completed' | 'cancelled' | 'noShow';
export type RoomStatus = 'available' | 'occupied' | 'preparing' | 'closed';
export type StageStatus = 'planned' | 'scheduled' | 'active' | 'completed';
export type Day = string;
export type Gender = 'female' | 'male';
export type VisitType = 'checkup' | 'consult' | 'followup' | 'procedure';
export type PatientInput = { name: string; phone: string; age: number; gender: Gender };
export type Patient = PatientInput & { id: string; created: string };
export type RequestInput = PatientInput & { clinicId: string; visitType: VisitType; note: string };
export type BookingRequest = RequestInput & {
  id: string; received: string; status: 'pending' | 'accepted' | 'rejected'; detail?: string; changeRequest?: 'reschedule' | 'cancel';
};
export type Shift = { start: number; end: number; days: number[]; breakStart: number; breakEnd: number };
export type Doctor = { id: string; name: string; clinicId: string; enabled: boolean; shift: Shift };
export type Clinic = { id: string; number: number; name: string; short: string; note: string; duration: number; buffer: number; status: RoomStatus; readyAt?: number };
export type Slot = { day: Day; start: number; duration: number; clinicId: string; doctorId: string };
export type Appointment = Slot & {
  id: string; patientId: string; caseId: string; stageId: string; status: AppointmentStatus;
  type: VisitType; source: 'desk' | 'request' | 'transfer' | 'followup'; version: number;
  checkIn?: number; queueNumber?: string; visitNote?: string; actualStart?: number; actualEnd?: number; buffer: number; reason?: string;
};
export type Stage = { id: string; clinicId: string; title: string; status: StageStatus; after?: string; notBefore?: Day; appointmentId?: string };
export type TreatmentCase = { id: string; patientId: string; title: string; state: 'active' | 'completed'; stages: Stage[] };
export type Notice = { id: string; title: string; detail: string; href: string; read: boolean; at: string };
export type History = { id: string; text: string; at: string };
export type Settings = { centerName: string; open: number; close: number; grid: number; horizon: number; late: number };
export type CallEvent = { id: string; appointmentId: string; number: string; room: number; at: number };
export type VoiceSettings = { enabled: boolean; repeats: number; volume: number };
export type Snapshot = {
  calls?: CallEvent[]; voice?: VoiceSettings;
  schema: 1; anchor: Day; next: number; settings: Settings; doctors: Doctor[]; clinics: Clinic[];
  patients: Patient[]; requests: BookingRequest[]; appointments: Appointment[]; cases: TreatmentCase[];
  notices: Notice[]; history: History[]; undo: { before: Appointment; version: number } | null;
};
export type Command =
  | { type: 'submit'; input: RequestInput }
  | { type: 'patient'; input: PatientInput; id?: string }
  | { type: 'requestEdit'; id: string; input: RequestInput }
  | { type: 'requestStatus'; id: string; action: 'reject' | 'contact'; note: string }
  | { type: 'book'; slot: Slot; patientId?: string; requestId?: string; stage?: { caseId: string; stageId: string }; visitType: VisitType }
  | { type: 'reschedule'; id: string; version: number; slot: Slot; reason: string }
  | { type: 'transition'; id: string; action: AppointmentStatus; reason?: string }
  | { type: 'stage'; id: string; title: string; clinicId: string; after?: string; days?: number; unit?: 'days' | 'weeks' | 'months' }
  | { type: 'caseClose'; id: string }
  | { type: 'ready'; id: string }
  | { type: 'clinic'; id: string; duration: number; buffer: number; closed: boolean }
  | { type: 'doctor'; id: string; name: string; shift: Shift; enabled: boolean }
  | { type: 'settings'; settings: Settings }
  | { type: 'notice'; id?: string }
  | { type: 'undo' }
  | { type: 'call'; id: string }
  | { type: 'skip'; id: string }
  | { type: 'visitNote'; id: string; note: string }
  | { type: 'patientChange'; id: string; phone: string; action: 'reschedule' | 'cancel' }
  | { type: 'voiceSettings'; voice: VoiceSettings }
  | { type: 'reset' };
export interface PrototypeService {
  snapshot(): Snapshot;
  subscribe(listener: () => void): () => void;
  run(role: Role | null, command: Command): Promise<string | undefined>;
}
export type Clock = () => Date;
export const queueNumber = (item: Appointment) => item.queueNumber ?? 'Q-' + item.id.replace(/^A-/, '');
export const TZ = 'Africa/Cairo';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const long = new Intl.DateTimeFormat('ar-EG', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const short = new Intl.DateTimeFormat('ar-EG', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
export function dayAt(value: Date) { return dayFormat.format(value); }
export function minutesAt(value: Date) { return toMinute(timeFormat.format(value)); }
export function dayDate(day: Day) { return new Date(day + 'T12:00:00Z'); }
export function addDays(day: Day, days: number) { const date = dayDate(day); date.setUTCDate(date.getUTCDate() + days); return dayAt(date); }
export function dayLabel(day: Day, small = false) { return (small ? short : long).format(dayDate(day)); }
export function dateRange(day: Day, days: number) { return Array.from({ length: days }, (_, i) => addDays(day, i)); }
export function weekStart(day: Day) { return addDays(day, -((dayDate(day).getUTCDay() + 1) % 7)); }
export function toMinute(value: string) { const [hour, minute] = value.split(':').map(Number); return (hour ?? NaN) * 60 + (minute ?? NaN); }
export function time(value: number) { return [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0')).join(':'); }
export function ar(value: number) { return new Intl.NumberFormat('ar-EG').format(value); }
export function dateTime(iso: string) { const date = new Date(iso); return dayLabel(dayAt(date), true) + '، ' + time(minutesAt(date)); }
export function initials(name: string) { return name.split(' ').slice(0, 2).map(part => part[0]).join(''); }
export function normal(text: string) { return text.replace(/[أإآ]/g, 'ا').replace(/[ًٌٍَُِّْـ]/g, '').replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632)).trim().toLowerCase(); }
export const statusLabel: Record<AppointmentStatus, string> = {
  confirmed: 'مؤكد', arrived: 'وصل', called: 'تم النداء', inProgress: 'قيد الجلسة', completed: 'مكتمل', cancelled: 'ملغى', noShow: 'لم يحضر',
};
export const roomLabel: Record<RoomStatus, string> = { available: 'جاهزة', occupied: 'مشغولة', preparing: 'قيد التجهيز', closed: 'مغلقة' };
export const stageLabel: Record<StageStatus, string> = { planned: 'مخططة', scheduled: 'مجدولة', active: 'جارية', completed: 'مكتملة' };
export const visitLabels: Record<VisitType, string> = { checkup: 'كشف', consult: 'استشارة', followup: 'متابعة', procedure: 'إجراء' };
export const visitOptions = Object.entries(visitLabels) as [VisitType, string][];
export const appointmentOrder = (a: Appointment, b: Appointment) => a.day.localeCompare(b.day) || a.start - b.start;
