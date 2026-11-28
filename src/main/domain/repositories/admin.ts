import type { RoleCode } from '../auth';

export interface PagedQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string;
}

export interface PagedResult<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface UserAdminRecord {
  readonly id: string;
  readonly roleId: string;
  readonly role: RoleCode;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly isActive: boolean;
  readonly lastLoginAt: Date | null;
  readonly deletedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateUserRecord {
  readonly role: RoleCode;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly isActive: boolean;
}

export interface UpdateUserRecord {
  readonly id: string;
  readonly role?: RoleCode;
  readonly name?: string;
  readonly email?: string;
  readonly passwordHash?: string;
  readonly isActive?: boolean;
}

export interface UserAdminRepository {
  list(query: PagedQuery): Promise<PagedResult<UserAdminRecord>>;
  findById(id: string): Promise<UserAdminRecord | null>;
  findByEmail(email: string): Promise<UserAdminRecord | null>;
  create(input: CreateUserRecord): Promise<UserAdminRecord>;
  update(input: UpdateUserRecord): Promise<UserAdminRecord | null>;
  softDelete(id: string): Promise<boolean>;
}

export type StudentStatus = 'active' | 'inactive' | 'completed' | 'cancelled';

export interface StudentAdminRecord {
  readonly id: string;
  readonly userId: string | null;
  readonly fullName: string;
  readonly cpf: string;
  readonly birthDate: Date | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly cep: string | null;
  readonly street: string | null;
  readonly number: string | null;
  readonly complement: string | null;
  readonly neighborhood: string | null;
  readonly city: string | null;
  readonly state: string | null;
  readonly desiredCategoryId: string | null;
  readonly status: StudentStatus;
  readonly notes: string | null;
  readonly deletedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateStudentRecord {
  readonly userId: string | null;
  readonly fullName: string;
  readonly cpf: string;
  readonly birthDate: Date | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly cep: string | null;
  readonly street: string | null;
  readonly number: string | null;
  readonly complement: string | null;
  readonly neighborhood: string | null;
  readonly city: string | null;
  readonly state: string | null;
  readonly desiredCategoryId: string | null;
  readonly status: StudentStatus;
  readonly notes: string | null;
}

export interface UpdateStudentRecord {
  readonly id: string;
  readonly userId?: string | null;
  readonly fullName?: string;
  readonly cpf?: string;
  readonly birthDate?: Date | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly cep?: string | null;
  readonly street?: string | null;
  readonly number?: string | null;
  readonly complement?: string | null;
  readonly neighborhood?: string | null;
  readonly city?: string | null;
  readonly state?: string | null;
  readonly desiredCategoryId?: string | null;
  readonly status?: StudentStatus;
  readonly notes?: string | null;
}

export interface StudentAdminRepository {
  list(query: PagedQuery): Promise<PagedResult<StudentAdminRecord>>;
  findById(id: string): Promise<StudentAdminRecord | null>;
  findByCpf(cpf: string): Promise<StudentAdminRecord | null>;
  create(input: CreateStudentRecord): Promise<StudentAdminRecord>;
  update(input: UpdateStudentRecord): Promise<StudentAdminRecord | null>;
  softDelete(id: string): Promise<boolean>;
}

export interface CategoryRecord {
  readonly id: string;
  readonly code: string;
  readonly name: string;
}

export interface InstructorAdminRecord {
  readonly id: string;
  readonly userId: string;
  readonly fullName: string;
  readonly cpf: string;
  readonly cnhNumber: string;
  readonly cnhCategory: string;
  readonly hireDate: Date | null;
  readonly phone: string | null;
  readonly isActive: boolean;
  readonly categoryIds: readonly string[];
  readonly deletedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateInstructorRecord {
  readonly userId: string;
  readonly fullName: string;
  readonly cpf: string;
  readonly cnhNumber: string;
  readonly cnhCategory: string;
  readonly hireDate: Date | null;
  readonly phone: string | null;
  readonly isActive: boolean;
  readonly categoryIds: readonly string[];
}

export interface UpdateInstructorRecord {
  readonly id: string;
  readonly userId?: string;
  readonly fullName?: string;
  readonly cpf?: string;
  readonly cnhNumber?: string;
  readonly cnhCategory?: string;
  readonly hireDate?: Date | null;
  readonly phone?: string | null;
  readonly isActive?: boolean;
  readonly categoryIds?: readonly string[];
}

export interface InstructorAdminRepository {
  list(query: PagedQuery): Promise<PagedResult<InstructorAdminRecord>>;
  findById(id: string): Promise<InstructorAdminRecord | null>;
  findByCpf(cpf: string): Promise<InstructorAdminRecord | null>;
  findByCnhNumber(cnhNumber: string): Promise<InstructorAdminRecord | null>;
  create(input: CreateInstructorRecord): Promise<InstructorAdminRecord>;
  update(input: UpdateInstructorRecord): Promise<InstructorAdminRecord | null>;
  softDelete(id: string): Promise<boolean>;
  findExistingCategoryIds(categoryIds: readonly string[]): Promise<readonly string[]>;
}

export type VehicleStatusCode = 'available' | 'maintenance' | 'inactive';

export interface VehicleAdminRecord {
  readonly id: string;
  readonly categoryId: string;
  readonly plate: string;
  readonly brand: string;
  readonly model: string;
  readonly modelYear: number;
  readonly color: string | null;
  readonly status: VehicleStatusCode;
  readonly fipeCode: string | null;
  readonly fipeValue: string | null;
  readonly deletedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateVehicleRecord {
  readonly categoryId: string;
  readonly plate: string;
  readonly brand: string;
  readonly model: string;
  readonly modelYear: number;
  readonly color: string | null;
  readonly status: VehicleStatusCode;
  readonly fipeCode: string | null;
  readonly fipeValue: string | null;
}

export interface UpdateVehicleRecord {
  readonly id: string;
  readonly categoryId?: string;
  readonly plate?: string;
  readonly brand?: string;
  readonly model?: string;
  readonly modelYear?: number;
  readonly color?: string | null;
  readonly status?: VehicleStatusCode;
  readonly fipeCode?: string | null;
  readonly fipeValue?: string | null;
}

export interface VehicleAdminRepository {
  list(query: PagedQuery): Promise<PagedResult<VehicleAdminRecord>>;
  findById(id: string): Promise<VehicleAdminRecord | null>;
  findByPlate(plate: string): Promise<VehicleAdminRecord | null>;
  create(input: CreateVehicleRecord): Promise<VehicleAdminRecord>;
  update(input: UpdateVehicleRecord): Promise<VehicleAdminRecord | null>;
  softDelete(id: string): Promise<boolean>;
  categoryExists(categoryId: string): Promise<boolean>;
}
