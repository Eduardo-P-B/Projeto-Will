import { DomainError, ValidationError } from '../../../domain/errors';
import type {
  AuthenticatedUserRecord,
  PasswordHasher,
  Session,
  SessionStore,
  SessionUser,
  UserAuthRepository,
} from '../../../domain/auth';
import type { LoginInputDto, SessionDto } from '../../../../shared/dto';

export class UnauthenticatedError extends DomainError {
  constructor(message = 'E-mail ou senha inválidos.') {
    super('VALIDATION_ERROR', message);
    this.name = 'UnauthenticatedError';
  }

  readonly authCode = 'UNAUTHENTICATED' as const;
}

export class AuthService {
  constructor(
    private readonly users: UserAuthRepository,
    private readonly hasher: PasswordHasher,
    private readonly sessions: SessionStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async login(input: LoginInputDto): Promise<SessionDto> {
    const email = this.normalizeEmail(input.email);
    const password = this.readPassword(input.password);

    const user = await this.users.findByEmail(email);
    // Mensagem neutra para não vazar existência do e-mail.
    if (!user) throw new UnauthenticatedError();
    if (user.deletedAt || !user.isActive) throw new UnauthenticatedError();

    const valid = await this.hasher.verify(user.passwordHash, password);
    if (!valid) throw new UnauthenticatedError();

    await this.users.updateLastLoginAt(user.id, this.now());
    const session = this.sessions.create(this.toSessionUser(user));
    return this.toSessionDto(session);
  }

  async logout(): Promise<void> {
    const session = this.requireSession();
    void session;
    this.sessions.clear();
  }

  async session(): Promise<SessionDto | null> {
    const session = this.sessions.get();
    return session ? this.toSessionDto(session) : null;
  }

  requireSession(): Session {
    const session = this.sessions.get();
    if (!session) throw new UnauthenticatedError('Sessão inválida ou expirada. Faça login novamente.');
    return session;
  }

  private toSessionUser(user: AuthenticatedUserRecord): SessionUser {
    return { id: user.id, name: user.name, role: user.role };
  }

  private toSessionDto(session: Session): SessionDto {
    return {
      userId: session.user.id,
      name: session.user.name,
      role: session.user.role,
      issuedAt: session.issuedAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
    };
  }

  private normalizeEmail(value: unknown): string {
    if (typeof value !== 'string') {
      throw new ValidationError('E-mail é obrigatório.', { field: 'email' });
    }
    const email = value.trim().toLowerCase();
    if (!email) throw new ValidationError('E-mail é obrigatório.', { field: 'email' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ValidationError('E-mail inválido.', { field: 'email' });
    }
    return email;
  }

  private readPassword(value: unknown): string {
    if (typeof value !== 'string' || value.length === 0) {
      throw new ValidationError('Senha é obrigatória.', { field: 'password' });
    }
    return value;
  }
}
