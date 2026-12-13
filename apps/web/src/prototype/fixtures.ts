import { addDays, dayAt } from './model';
import type { Appointment, Clinic, Doctor, Patient, Snapshot, TreatmentCase } from './model';

const rooms = [
  ['عام', 'كشف عام', 'الكشف الدوري وتقييم الحالة', 25, 5],
  ['تقويم', 'تقويم الأسنان', 'الاستشارات وجلسات متابعة التقويم', 30, 10],
  ['جراحة', 'جراحة الفم والأسنان', 'المواعيد الجراحية المقررة', 45, 15],
  ['أشعة', 'أشعة الأسنان', 'التصوير المقرر من الطبيب', 20, 5],
  ['عصب', 'علاج العصب', 'جلسات علاج ومتابعة العصب', 40, 10],
  ['تركيبات', 'تركيبات الأسنان', 'القياس والتركيبات والمتابعة', 35, 10],
] as const;
const names = ['مريم فؤاد', 'سيف ممدوح', 'نورهان سالم', 'عمر ياسين', 'ليلى شريف', 'كريم جلال', 'حبيبة رامي', 'آدم كمال',
  'سلمى نبيل', 'يوسف نادر', 'ريم هشام', 'طارق أمين', 'ياسمين حسام', 'علي مروان', 'هنا صلاح', 'مروان عادل', 'فريدة وائل', 'زياد هاني'];
const staff = ['ندى سامح', 'أحمد أدهم', 'سارة رشاد', 'أمير حازم', 'هالة مدحت', 'رامي جمال', 'مها شادي', 'عماد إيهاب', 'فرح خالد', 'فادي طه', 'آية بدر', 'حسن رائف'];
const times = [540, 600, 670, 742, 805, 870, 955, 1025, 1110];

export function makeFixture(now: Date): Snapshot {
  const anchor = dayAt(now);
  const created = new Date(now.getTime() - 7 * 86400000).toISOString();
  const clinics: Clinic[] = rooms.map(([short, name, note, duration, buffer], i) => ({
    id: 'r' + (i + 1), number: i + 1, short, name, note, duration, buffer,
    status: i === 2 ? 'preparing' : i === 4 ? 'occupied' : 'available',
    ...(i === 2 ? { readyAt: now.getTime() - 6 * 60000 } : {}),
  }));
  const doctors: Doctor[] = clinics.flatMap((clinic, i) => [0, 1].map(shift => ({
    id: clinic.id + 'd' + shift, name: 'د. ' + staff[i * 2 + shift], clinicId: clinic.id, enabled: true,
    shift: { days: [0, 1, 2, 3, 4, 5, 6], start: shift ? 660 : 540, end: shift ? 1260 : 1020,
      breakStart: shift ? 1080 : 900, breakEnd: shift ? 1095 : 915 },
  })));
  const patients: Patient[] = names.map((name, i) => ({
    id: 'P-' + (1001 + i), name, phone: '00000000' + String(i < 2 ? 101 : i + 101), age: 19 + (i * 7 % 43),
    gender: i % 2 ? 'male' : 'female', created,
  }));
  const cases: TreatmentCase[] = patients.map((patient, i) => ({
    id: 'C-' + (3001 + i), title: i === 0 ? 'زيارة أولى ومتابعة' : 'متابعة ' + clinics[i % 6]!.short,
    patientId: patient.id, state: 'active', stages: [],
  }));
  const appointments: Appointment[] = [];
  const place = (day: string, clinicIndex: number, timeIndex: number, patientIndex: number, status: Appointment['status']) => {
    const room = clinics[clinicIndex]!, aCase = cases[patientIndex]!;
    const id = 'A-' + (2001 + appointments.length), stageId = 'S-' + id.slice(2);
    const start = times[timeIndex]! + (clinicIndex % 3) * 5;
    appointments.push({ id, day, clinicId: room.id, patientId: aCase.patientId, caseId: aCase.id, stageId,
      doctorId: room.id + 'd' + (start >= 840 ? '1' : '0'), start, duration: room.duration,
      buffer: room.buffer, status, version: 1, type: timeIndex % 3 === 0 ? 'checkup' : 'followup', source: 'desk',
      ...(status === 'arrived' || status === 'called' ? { checkIn: now.getTime() - 10 * 60000 } : {}),
      ...(status === 'inProgress' ? { checkIn: now.getTime() - 20 * 60000, actualStart: now.getTime() - 12 * 60000 } : {}),
      ...(status === 'completed' ? { actualStart: now.getTime() - 60 * 60000, actualEnd: now.getTime() - 30 * 60000 } : {}),
    });
    aCase.stages.push({ id: stageId, appointmentId: id, clinicId: room.id, title: room.name,
      status: status === 'completed' ? 'completed' : status === 'inProgress' ? 'active' : 'scheduled' });
  };
  for (const i of clinics.keys()) {
    const morning = i === 0 ? 'arrived' : i === 3 ? 'called' : i === 4 ? 'inProgress' : 'completed';
    place(anchor, i, i % 2, i, morning);
    place(anchor, i, 2 + (i % 2), i + 6, 'confirmed');
    place(anchor, i, 5 + (i % 2), i + 12, 'confirmed');
    if (i % 2 === 0) place(anchor, i, 8, (i + 8) % patients.length, 'confirmed');
    for (const d of [-3, -1, 1, 2, 4, 7, 10]) {
      if ((i + d) % 3 === 0) place(addDays(anchor, d), i, 2 + (i % 2), (i + 16 + d) % patients.length, d < 0 ? 'completed' : 'confirmed');
    }
    if (i === 0) cases[0]!.stages.push({ id: 'S-plan-1', clinicId: 'r4', title: 'تصوير مقرر من الطبيب', status: 'planned', after: cases[0]!.stages[0]?.id });
  }
  return {
    schema: 1, anchor, next: 5000, settings: { centerName: 'مركز الأسنان', open: 540, close: 1260, grid: 5, horizon: 60, late: 15 },
    clinics, doctors, patients, appointments, cases, undo: null,
    requests: [
      { id: 'R-1041', name: 'دينا حسني', phone: '00000000901', age: 29, gender: 'female', clinicId: 'r1', visitType: 'checkup', note: 'أفضل موعدًا بعد الظهر.', received: new Date(now.getTime() - 9 * 60000).toISOString(), status: 'pending' },
      { id: 'R-1042', name: 'معتز سمير', phone: '00000000902', age: 34, gender: 'male', clinicId: 'r2', visitType: 'consult', note: 'استفسار عن المواعيد المتاحة.', received: new Date(now.getTime() - 22 * 60000).toISOString(), status: 'pending' },
      { id: 'R-1043', name: 'رنا مهاب', phone: '00000000903', age: 26, gender: 'female', clinicId: '', visitType: 'checkup', note: '', received: created, status: 'pending' },
    ],
    notices: [
      { id: 'N-1', title: 'طلب حجز جديد', detail: 'دينا حسني • كشف عام', href: '/requests', read: false, at: now.toISOString() },
      { id: 'N-2', title: 'الغرفة ٣ تنتظر تأكيد الجاهزية', detail: 'جراحة الفم والأسنان', href: '/operations', read: false, at: now.toISOString() },
    ],
    history: [],
  };
}
