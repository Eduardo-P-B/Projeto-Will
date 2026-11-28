import { ConflictError, NotFoundError, ValidationError } from '../../../domain/errors';
import type {
  CreateInstructorRecord,
  InstructorAdminRecord,
  InstructorAdminRepository,
  PagedResult,
  UpdateInstructorRecord,
} from '../../../domain/repositories/admin';
import type {
  InstructorCreateInputDto,
  InstructorDto,
  InstructorListQueryDto,
  InstructorUpdateInputDto,
} from '../../../../shared/dto';
import {
  optionalBoolean,
  optionalCategoryIds,
  optionalCnhCategory,
  optionalCnhNumber,
  optionalCpf,
  optionalDate,
  optionalPhone,
  parsePagedQuery,
  requireCategoryIds,
  requireCnhCategory,
  requireCnhNumber,
  requireCpf,
  requireId,
  requireString,
} from '../../validators/adminValidators';

export class InstructorAdminService {
  constructor(private readonly instructors: InstructorAdminRepository) {}

  async list(input: InstructorListQueryDto | undefined): Promise<PagedResult<InstructorDto>> {
    const query = parsePagedQuery(input);
    const result = await this.instructors.list(query);
    return { ...result, items: result.items.map(toInstructorDto) };
  }

  async getById(id: unknown): Promise<InstructorDto> {
    const instructorId = requireId(id);
    const instructor = await this.instructors.findById(instructorId);
    if (!instructor) throw new NotFoundError('Instrutor não encontrado.', { id: instructorId });
    return toInstructorDto(instructor);
  }

  async create(input: InstructorCreateInputDto): Promise<InstructorDto> {
    const record = await this.validateCreate(input);
    const created = await this.instructors.create(record);
    return toInstructorDto(created);
  }

  async update(input: InstructorUpdateInputDto): Promise<InstructorDto> {
    const id = requireId(input?.id);
    const current = await this.instructors.findById(id);
    if (!current) throw new NotFoundError('Instrutor não encontrado.', { id });

    const patch = await this.validateUpdate(input, current);
    if (Object.keys(patch).length === 1) {
      throw new ValidationError('Informe ao menos um campo para atualizar.');
    }

    const updated = await this.instructors.update(patch);
    if (!updated) throw new NotFoundError('Instrutor não encontrado.', { id });
    return toInstructorDto(updated);
  }

  async delete(id: unknown): Promise<void> {
    const instructorId = requireId(id);
    const current = await this.instructors.findById(instructorId);
    if (!current) throw new NotFoundError('Instrutor não encontrado.', { id: instructorId });
    const deleted = await this.instructors.softDelete(instructorId);
    if (!deleted) throw new NotFoundError('Instrutor não encontrado.', { id: instructorId });
  }

  private async validateCreate(input: InstructorCreateInputDto): Promise<CreateInstructorRecord> {
    const userId = requireId(input?.userId, 'userId');
    const fullName = requireString(input?.fullName, 'fullName', 120);
    const cpf = requireCpf(input?.cpf, 'cpf');
    const cnhNumber = requireCnhNumber(input?.cnhNumber, 'cnhNumber');
    const cnhCategory = requireCnhCategory(input?.cnhCategory, 'cnhCategory');
    const hireDate = optionalDate(input?.hireDate, 'hireDate') ?? null;
    const phone = optionalPhone(input?.phone, 'phone') ?? null;
    const isActive = optionalBoolean(input?.isActive, 'isActive') ?? true;
    const categoryIds = requireCategoryIds(input?.categoryIds, 'categoryIds');

    await this.assertCategoriesExist(categoryIds);
    await this.assertCpfUnique(cpf);
    await this.assertCnhUnique(cnhNumber);

    return { userId, fullName, cpf, cnhNumber, cnhCategory, hireDate, phone, isActive, categoryIds };
  }

  private async validateUpdate(
    input: InstructorUpdateInputDto,
    current: InstructorAdminRecord,
  ): Promise<UpdateInstructorRecord> {
    const userId = input?.userId !== undefined ? requireId(input.userId, 'userId') : undefined;
    const fullName = input?.fullName !== undefined ? requireString(input.fullName, 'fullName', 120) : undefined;
    const cpf = optionalCpf(input?.cpf, 'cpf');
    const cnhNumber = optionalCnhNumber(input?.cnhNumber, 'cnhNumber');
    const cnhCategory = optionalCnhCategory(input?.cnhCategory, 'cnhCategory');
    const hireDate = input?.hireDate !== undefined ? optionalDate(input.hireDate, 'hireDate') ?? null : undefined;
    const phone = input?.phone !== undefined ? optionalPhone(input.phone, 'phone') ?? null : undefined;
    const isActive = optionalBoolean(input?.isActive, 'isActive');
    const categoryIds = optionalCategoryIds(input?.categoryIds, 'categoryIds');

    if (cpf && cpf !== current.cpf) await this.assertCpfUnique(cpf, current.id);
    if (cnhNumber && cnhNumber !== current.cnhNumber) await this.assertCnhUnique(cnhNumber, current.id);
    if (categoryIds) await this.assertCategoriesExist(categoryIds);

    return {
      id: current.id,
      ...(userId !== undefined ? { userId } : {}),
      ...(fullName !== undefined ? { fullName } : {}),
      ...(cpf !== undefined ? { cpf } : {}),
      ...(cnhNumber !== undefined ? { cnhNumber } : {}),
      ...(cnhCategory !== undefined ? { cnhCategory } : {}),
      ...(hireDate !== undefined ? { hireDate } : {}),
      ...(phone !== undefined ? { phone } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
      ...(categoryIds !== undefined ? { categoryIds } : {}),
    };
  }

  private async assertCategoriesExist(categoryIds: readonly string[]): Promise<void> {
    const existing = await this.instructors.findExistingCategoryIds(categoryIds);
    const missing = categoryIds.filter((id) => !existing.includes(id));
    if (missing.length > 0) {
      throw new ValidationError('Uma ou mais categorias informadas não existem.', {
        field: 'categoryIds',
        missing,
      });
    }
  }

  private async assertCpfUnique(cpf: string, ignoreId?: string): Promise<void> {
    const existing = await this.instructors.findByCpf(cpf);
    if (existing && existing.id !== ignoreId) {
      throw new ConflictError('Já existe um instrutor com este CPF.', { field: 'cpf' });
    }
  }

  private async assertCnhUnique(cnhNumber: string, ignoreId?: string): Promise<void> {
    const existing = await this.instructors.findByCnhNumber(cnhNumber);
    if (existing && existing.id !== ignoreId) {
      throw new ConflictError('Já existe um instrutor com esta CNH.', { field: 'cnhNumber' });
    }
  }
}

export function toInstructorDto(record: InstructorAdminRecord): InstructorDto {
  return {
    id: record.id,
    userId: record.userId,
    fullName: record.fullName,
    cpf: record.cpf,
    cnhNumber: record.cnhNumber,
    cnhCategory: record.cnhCategory,
    hireDate: record.hireDate ? record.hireDate.toISOString().slice(0, 10) : null,
    phone: record.phone,
    isActive: record.isActive,
    categoryIds: [...record.categoryIds],
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
