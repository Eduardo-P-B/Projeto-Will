import type { Session, SessionStore, SessionUser } from '../../domain/auth';

export interface SessionStoreOptions {
  readonly ttlMs?: number;
  readonly now?: () => Date;
}

const DEFAULT_TTL_MS = 8 * 60 * 60 * 1000;

export class InMemorySessionStore implements SessionStore {
  private session: Session | null = null;
  private readonly ttlMs: number;
  private readonly now: () => Date;

  constructor(options: SessionStoreOptions = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.now = options.now ?? (() => new Date());
  }

  create(user: SessionUser): Session {
    const issuedAt = this.now();
    const expiresAt = new Date(issuedAt.getTime() + this.ttlMs);
    this.session = { user, issuedAt, expiresAt };
    return this.session;
  }

  get(): Session | null {
    if (!this.session) return null;
    if (this.session.expiresAt.getTime() <= this.now().getTime()) {
      this.session = null;
      return null;
    }
    return this.session;
  }

  clear(): void {
    this.session = null;
  }
}
