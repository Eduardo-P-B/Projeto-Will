export type RoleCode = 'admin' | 'instructor' | 'student';

export interface SessionUser {
  readonly id: string;
  readonly name: string;
  readonly role: RoleCode;
}

export interface Session {
  readonly user: SessionUser;
  readonly issuedAt: Date;
  readonly expiresAt: Date;
}

export interface AuthenticatedUserRecord {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: RoleCode;
  readonly passwordHash: string;
  readonly isActive: boolean;
  readonly deletedAt: Date | null;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

export interface SessionStore {
  create(user: SessionUser): Session;
  get(): Session | null;
  clear(): void;
}

export interface UserAuthRepository {
  findByEmail(email: string): Promise<AuthenticatedUserRecord | null>;
  updateLastLoginAt(userId: string, at: Date): Promise<void>;
}
