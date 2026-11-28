import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { AuthenticatedUserRecord, RoleCode, UserAuthRepository } from '../../../domain/auth';

interface UserRow extends RowDataPacket {
  id: number | string;
  name: string;
  email: string;
  password_hash: string;
  is_active: number | boolean;
  deleted_at: Date | string | null;
  role_code: string;
}

const ROLE_CODES: readonly RoleCode[] = ['admin', 'instructor', 'student'];

export class MySqlUserAuthRepository implements UserAuthRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<AuthenticatedUserRecord | null> {
    const [rows] = await this.pool.query<UserRow[]>(
      `SELECT u.id, u.name, u.email, u.password_hash, u.is_active, u.deleted_at, r.code AS role_code
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.email = ?
       LIMIT 1`,
      [email],
    );
    const row = rows[0];
    if (!row) return null;
    const role = this.toRoleCode(row.role_code);
    if (!role) return null;
    return {
      id: String(row.id),
      name: row.name,
      email: row.email,
      role,
      passwordHash: row.password_hash,
      isActive: row.is_active === true || row.is_active === 1,
      deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
    };
  }

  async updateLastLoginAt(userId: string, at: Date): Promise<void> {
    await this.pool.execute('UPDATE users SET last_login_at = ? WHERE id = ?', [at, userId]);
  }

  private toRoleCode(value: string): RoleCode | null {
    return ROLE_CODES.includes(value as RoleCode) ? (value as RoleCode) : null;
  }
}
