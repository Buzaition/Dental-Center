import { errorCodeSchema, sessionSchema } from '@dental/shared';
import type { ErrorCode, StaffSession } from '@dental/shared';

const messages: Partial<Record<ErrorCode, string>> = {
  VALIDATION: 'راجع اسم المستخدم وكلمة المرور.',
  INVALID_CREDENTIALS: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
  UNAUTHENTICATED: 'انتهت الجلسة. سجّل الدخول مرة أخرى.',
  THROTTLED: 'محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.',
  TEMPORARILY_UNAVAILABLE: 'الخدمة مشغولة حاليًا. حاول مرة أخرى بعد قليل.',
};

export class SessionError extends Error {
  constructor(readonly code: ErrorCode | undefined) {
    super((code && messages[code]) || 'تعذّر الاتصال. حاول مرة أخرى.');
  }
}

async function requireResponse(response: Response) {
  if (response.ok) return;
  const error = await response.json().catch(() => null) as { code?: unknown } | null;
  const parsed = errorCodeSchema.safeParse(error?.code);
  throw new SessionError(parsed.data);
}

export async function getSession(signal: AbortSignal): Promise<StaffSession | null> {
  const response = await fetch('/api/auth/me', { signal });
  if (response.status === 401) return null;

  await requireResponse(response);
  return sessionSchema.parse(await response.json());
}

export async function login(username: string, password: string) {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  await requireResponse(response);
  return sessionSchema.parse(await response.json());
}

export async function logout(csrfToken: string) {
  const response = await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': csrfToken } });
  await requireResponse(response);
}
