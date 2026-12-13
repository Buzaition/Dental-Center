import { randomUUID } from 'node:crypto';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import Fastify, { LogController } from 'fastify';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AuthError, canAccess } from '@dental/domain';
import type { Access, AuthService } from '@dental/domain';
import { DatabaseBusyError } from '@dental/database';
import { loginSchema } from '@dental/shared';
import type { ApiError, ErrorCode, StaffSession } from '@dental/shared';

declare module 'fastify' {
  interface FastifyContextConfig { access?: Access }
  interface FastifyRequest { staffSession: StaffSession | null }
}

export const SESSION_COOKIE = 'dental_session';

const messages = {
  VALIDATION: 'Check the request fields.',
  INVALID_CREDENTIALS: 'Username or password is incorrect.',
  UNAUTHENTICATED: 'Sign in to continue.',
  FORBIDDEN: 'You do not have permission for this action.',
  INVALID_ORIGIN: 'Request origin is invalid.',
  INVALID_CSRF: 'Refresh your session and try again.',
  THROTTLED: 'Too many attempts. Try again later.',
  NOT_FOUND: 'Route not found.',
  REQUEST_REJECTED: 'The request was rejected.',
  TEMPORARILY_UNAVAILABLE: 'The database is busy. Try again shortly.',
  INTERNAL_ERROR: 'The request could not be completed.',
} satisfies Record<ErrorCode, string>;

function fail(request: FastifyRequest, reply: FastifyReply, status: number, code: ErrorCode) {
  const error: ApiError = { code, message: messages[code], requestId: request.id };
  return reply.code(status).send(error);
}

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export async function createApp(options: {
  auth: AuthService; origin: string; secureCookie: boolean; logger?: boolean;
}) {
  const app = Fastify({
    logger: options.logger ?? false,
    logController: new LogController({ disableRequestLogging: true }),
    requestIdHeader: false,
    genReqId: () => randomUUID(),
    bodyLimit: 8 * 1024,
  });
  await app.register(cookie);
  await app.register(helmet, {
    strictTransportSecurity: options.secureCookie ? undefined : false,
    crossOriginResourcePolicy: { policy: 'same-origin' },
  });

  app.decorateRequest('staffSession', null);
  app.addHook('onRequest', async (request, reply) => {
    reply.header('Cache-Control', 'no-store').header('X-Request-Id', request.id);
    const unsafe = !safeMethods.has(request.method);
    if (unsafe && request.headers.origin !== options.origin) return fail(request, reply, 403, 'INVALID_ORIGIN');

    const access = request.routeOptions.config.access ?? 'staff';
    if (access === 'public') return;
    request.staffSession = await options.auth.authenticate(request.cookies[SESSION_COOKIE]);
    if (!request.staffSession) return fail(request, reply, 401, 'UNAUTHENTICATED');
    if (!canAccess(access, request.staffSession.user.role)) return fail(request, reply, 403, 'FORBIDDEN');
    if (unsafe && !options.auth.verifyCsrf(request.staffSession, request.headers['x-csrf-token'])) {
      return fail(request, reply, 403, 'INVALID_CSRF');
    }
  });

  app.setNotFoundHandler((request, reply) => fail(request, reply, 404, 'NOT_FOUND'));
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AuthError) {
      if (error.code === 'THROTTLED') {
        reply.header('Retry-After', '900');
        return fail(request, reply, 429, 'THROTTLED');
      }
      return fail(request, reply, 401, 'INVALID_CREDENTIALS');
    }
    if (error instanceof DatabaseBusyError) return fail(request, reply, 503, 'TEMPORARILY_UNAVAILABLE');
    const status = typeof error === 'object' && error !== null && 'statusCode' in error ? error.statusCode : undefined;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return fail(request, reply, status, status === 400 ? 'VALIDATION' : 'REQUEST_REJECTED');
    }
    request.log.error({ requestId: request.id }, 'API request failed');
    return fail(request, reply, 500, 'INTERNAL_ERROR');
  });

  const cookieOptions = { path: '/api', httpOnly: true, secure: options.secureCookie, sameSite: 'strict' as const };
  app.get('/api/health', { config: { access: 'public' } }, () => ({ status: 'ok' }));

  app.post('/api/auth/login', { config: { access: 'public' } }, async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) return fail(request, reply, 400, 'VALIDATION');

    const result = await options.auth.login({
      ...parsed.data,
      address: request.ip,
      priorToken: request.cookies[SESSION_COOKIE],
      requestId: request.id,
    });
    return reply.setCookie(SESSION_COOKIE, result.token, {
      ...cookieOptions, expires: new Date(result.expiresAt),
    }).send(result.session);
  });

  app.get('/api/auth/me', (request) => request.staffSession);

  app.post('/api/auth/logout', async (request, reply) => {
    const session = request.staffSession;
    const token = request.cookies[SESSION_COOKIE];
    if (!session || !token) return fail(request, reply, 401, 'UNAUTHENTICATED');
    await options.auth.logout(token, session.user.id, request.id);
    return reply.clearCookie(SESSION_COOKIE, cookieOptions).code(204).send();
  });

  return app;
}
