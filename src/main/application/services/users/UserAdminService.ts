import type { PasswordHasher } from '../../../domain/auth';
import { ConflictError, NotFoundError, ValidationError } from '../../../domain/errors';
import type {
  CreateUserRecord,
  PagedResult,
  UpdateUserRecord,
  UserAdminRecord,
  UserAdminRepository,
} from '../../../domain/repositories/admin';
import type {
  UserCreateInputDto,
  UserDto,
  UserListQueryDto,
  UserUpdateInputDto,
} from '../../../../shared/dto';
import {
  optionalBoolean,
  optionalPassword,
  optionalRole,
  parsePagedQuery,
  requireEmail,
  requireId,
  requirePassword,
  requireRole,
  requireString,
} from '../../validators/adminValidators';

export class UserAdminService {
  constructor(
    private readonly users: UserAdminRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async list(input: UserListQueryDto | undefined): Promise<PagedResult<UserDto>> {
    const query = parsePagedQuery(input);
    const result = await this.users.list(query);
    return { ...result, items: result.items.map(toUserDto) };
  }

  async getById(id: unknown): Promise<UserDto> {
    const userId = requireId(id);
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('Usuário não encontrado.', { id: userId });
    return toUserDto(user);
  }

  async create(input: UserCreateInputDto): Promise<UserDto> {
    const name = requireString(input?.name, 'name', 120);
    const email = requireEmail(input?.email, 'email');
    const password = requirePassword(input?.password, 'password');
    const role = requireRole(input?.role, 'role');
    const isActive = optionalBoolean(input?.isActive, 'isActive') ?? true;

    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictError('Já existe um usuário com este e-mail.', { field: 'email' });
    }

    const created = await this.users.create({
      role,
      name,
      email,
      passwordHash: await this.hasher.hash(password),
      isActive,
    } satisfies CreateUserRecord);
    return toUserDto(created);
  }

  async update(input: UserUpdateInputDto, actorUserId: string): Promise<UserDto> {
    const id = requireId(input?.id);
    const current = await this.users.findById(id);
    if (!current) throw new NotFoundError('Usuário não encontrado.', { id });

    const role = optionalRole(input?.role, 'role');
    const name = input?.name !== undefined ? requireString(input.name, 'name', 120) : undefined;
    const email = input?.email !== undefined ? requireEmail(input.email, 'email') : undefined;
    const password = optionalPassword(input?.password, 'password');
    const isActive = optionalBoolean(input?.isActive, 'isActive');

    if (id === actorUserId) {
      if (isActive === false) {
        throw new ValidationError('Você não pode desativar o próprio usuário.', { field: 'isActive' });
      }
      if (role && role !== 'admin') {
        throw new ValidationError('Você não pode alterar o próprio perfil de administrador.', { field: 'role' });
      }
    }

    if (email && email !== current.email) {
      const existing = await this.users.findByEmail(email);
      if (existing && existing.id !== id) {
        throw new ConflictError('Já existe um usuário com este e-mail.', { field: 'email' });
      }
    }

    const patch: UpdateUserRecord = {
      id,
      ...(role !== undefined ? { role } : {}),
      ...(name !== undefined ? { name } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(password !== undefined ? { passwordHash: await this.hasher.hash(password) } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
    };

    if (Object.keys(patch).length === 1) {
      throw new ValidationError('Informe ao menos um campo para atualizar.');
    }

    const updated = await this.users.update(patch);
    if (!updated) throw new NotFoundError('Usuário não encontrado.', { id });
    return toUserDto(updated);
  }

  async delete(id: unknown, actorUserId: string): Promise<void> {
    const userId = requireId(id);
    if (userId === actorUserId) {
      throw new ValidationError('Você não pode excluir o próprio usuário.', { field: 'id' });
    }
    const current = await this.users.findById(userId);
    if (!current) throw new NotFoundError('Usuário não encontrado.', { id: userId });
    const deleted = await this.users.softDelete(userId);
    if (!deleted) throw new NotFoundError('Usuário não encontrado.', { id: userId });
  }
}

export function toUserDto(user: UserAdminRecord): UserDto {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
