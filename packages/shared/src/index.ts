import { z } from 'zod';

export const staffRoleSchema = z.enum(['ADMIN', 'RECEPTIONIST']);
export type StaffRole = z.infer<typeof staffRoleSchema>;

export const loginSchema = z.strictObject({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{1,64}$/),
  password: z.string().min(1).max(256),
});

export const staffSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  name: z.string(),
  role: staffRoleSchema,
});

export const sessionSchema = z.object({
  user: staffSchema,
  csrfToken: z.string().regex(/^[a-zA-Z0-9_-]{43}$/),
});
export type Staff = z.infer<typeof staffSchema>;
export type StaffSession = z.infer<typeof sessionSchema>;

export const errorCodeSchema = z.enum([
  'VALIDATION', 'INVALID_CREDENTIALS', 'UNAUTHENTICATED', 'FORBIDDEN',
  'INVALID_ORIGIN', 'INVALID_CSRF', 'THROTTLED', 'NOT_FOUND',
  'REQUEST_REJECTED', 'TEMPORARILY_UNAVAILABLE', 'INTERNAL_ERROR',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;
export type ApiError = { code: ErrorCode; message: string; requestId: string };
