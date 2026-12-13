import { timingSafeEqual } from 'node:crypto';
import type { Staff, StaffRole, StaffSession } from '@dental/shared';
import { digest, matchesPassword, newToken, opaqueToken } from './crypto.js';

export type Clock = { now(): number };
export type Access = 'public' | 'staff' | 'admin';

export function canAccess(access: Access, role?: StaffRole): boolean {
  return access === 'public' || role === 'ADMIN' || (access === 'staff' && role === 'RECEPTIONIST');
}

export type StaffCredential = Staff & { passwordHash: string; active: boolean; version: number };
export type SessionRecord = { id: string; user: Staff; expiresAt: number };
export type ThrottleLimit = { key: string; max: number };
export type SessionAudit = {
  actorId: string;
  sessionId: string;
  action: 'SESSION_LOGIN' | 'SESSION_LOGOUT' | 'SESSION_ROTATED';
  timestamp: number;
  requestId: string;
};

export interface AuthReader {
  credential(username: string): Promise<StaffCredential | null>;
  activeSession(tokenHash: string, now: number): Promise<SessionRecord | null>;
}

export interface AuthWriter extends AuthReader {
  consumeLoginAttempt(limits: readonly ThrottleLimit[], now: number, windowMs: number): Promise<boolean>;
  createSession(userId: string, tokenHash: string, now: number, expiresAt: number): Promise<string>;
  revokeSession(tokenHash: string, now: number): Promise<string | null>;
  audit(event: SessionAudit): Promise<void>;
}

export interface AuthUnitOfWork {
  write<T>(operation: (auth: AuthWriter) => Promise<T>): Promise<T>;
}

export class AuthError extends Error {
  constructor(readonly code: 'INVALID_CREDENTIALS' | 'THROTTLED') {
    super(code);
  }
}

const SESSION_MS = 8 * 60 * 60_000;
const THROTTLE_MS = 15 * 60_000;

export class AuthService {
  constructor(
    private readonly reader: AuthReader,
    private readonly mutations: AuthUnitOfWork,
    private readonly clock: Clock,
  ) {}

  async login(input: { username: string; password: string; address: string; priorToken?: string; requestId: string }) {
    const limits = [
      { key: digest('login:username', input.username), max: 8 },
      { key: digest('login:address', input.address), max: 30 },
    ];
    const allowed = await this.mutations.write((auth) => auth.consumeLoginAttempt(limits, this.clock.now(), THROTTLE_MS));
    if (!allowed) throw new AuthError('THROTTLED');

    const credential = await this.reader.credential(input.username);
    const passwordMatches = await matchesPassword(input.password, credential?.passwordHash);
    if (!credential?.active || !passwordMatches) throw new AuthError('INVALID_CREDENTIALS');

    const token = newToken();
    const tokenHash = digest('session', token);
    const now = this.clock.now();
    const expiresAt = now + SESSION_MS;
    const user = await this.mutations.write(async (auth) => {
      const current = await auth.credential(credential.username);
      if (!current?.active || current.id !== credential.id ||
        current.version !== credential.version || current.passwordHash !== credential.passwordHash) {
        throw new AuthError('INVALID_CREDENTIALS');
      }

      if (input.priorToken && opaqueToken.test(input.priorToken)) {
        const priorHash = digest('session', input.priorToken);
        const priorSession = await auth.activeSession(priorHash, now);
        if (priorSession?.user.id === current.id) {
          const revoked = await auth.revokeSession(priorHash, now);
          if (revoked) await auth.audit({
            actorId: current.id, sessionId: revoked, action: 'SESSION_ROTATED', timestamp: now, requestId: input.requestId,
          });
        }
      }

      const sessionId = await auth.createSession(current.id, tokenHash, now, expiresAt);
      await auth.audit({
        actorId: current.id, sessionId, action: 'SESSION_LOGIN', timestamp: now, requestId: input.requestId,
      });
      return { id: current.id, username: current.username, name: current.name, role: current.role };
    });

    const session: StaffSession = { user, csrfToken: digest('csrf', token) };
    return { session, token, expiresAt };
  }

  async authenticate(token?: string): Promise<StaffSession | null> {
    if (!token || !opaqueToken.test(token)) return null;
    const record = await this.reader.activeSession(digest('session', token), this.clock.now());
    return record ? { user: record.user, csrfToken: digest('csrf', token) } : null;
  }

  verifyCsrf(session: StaffSession, candidate: unknown): boolean {
    return typeof candidate === 'string' && opaqueToken.test(candidate) &&
      timingSafeEqual(Buffer.from(candidate), Buffer.from(session.csrfToken));
  }

  async logout(token: string, actorId: string, requestId: string): Promise<void> {
    const now = this.clock.now();
    await this.mutations.write(async (auth) => {
      const sessionId = await auth.revokeSession(digest('session', token), now);
      if (sessionId) await auth.audit({ actorId, sessionId, action: 'SESSION_LOGOUT', timestamp: now, requestId });
    });
  }
}
