import { ConflictError, NotFoundError, ValidationError } from '../../../domain/errors';
import type {
  CategoryAdminRecord,
  CategoryAdminRepository,
} from '../../../domain/repositories/categories';
import type {
  CategoryCreateInputDto,
  CategoryDto,
  CategoryUpdateInputDto,
} from '../../../../shared/dto';
import {
  optionalBoolean,
  optionalString,
  requireCategoryCode,
  requireId,
  requireString,
} from '../../validators/adminValidators';

/**
 * CRUD de categorias de habilitação/veículo.
 *
 * Regras:
 * - `code` validado contra o enum de domínio `CategoryCode` e imutável após a criação;
 * - exclusão é desativação (há FKs de alunos, instrutores e veículos), idempotente.
 */
export class CategoryAdminService {
  constructor(private readonly categories: CategoryAdminRepository) {}

  async list(): Promise<readonly CategoryDto[]> {
    const items = await this.categories.list();
    return items.map(toCategoryDto);
  }

  async create(input: CategoryCreateInputDto): Promise<CategoryDto> {
    const code = requireCategoryCode(input?.code);
    const name = requireString(input?.name, 'name', 80);
    const description = optionalString(input?.description, 'description', 255) ?? null;

    const existing = await this.categories.findByCode(code);
    if (existing) {
      throw new ConflictError('Já existe uma categoria com este código.', { field: 'code' });
    }

    const created = await this.categories.create({ code, name, description, isActive: true });
    return toCategoryDto(created);
  }

  async update(input: CategoryUpdateInputDto): Promise<CategoryDto> {
    const id = requireId(input?.id);
    // `code` é imutável: rejeita explicitamente uma tentativa de alteração vinda do renderer.
    const record: Record<string, unknown> = { ...input };
    if (record.code !== undefined) {
      throw new ValidationError('O código da categoria não pode ser alterado.', { field: 'code' });
    }

    const current = await this.categories.findById(id);
    if (!current) throw new NotFoundError('Categoria não encontrada.', { id });

    const name = input?.name !== undefined ? requireString(input.name, 'name', 80) : undefined;
    const description =
      input?.description !== undefined
        ? optionalString(input.description, 'description', 255) ?? null
        : undefined;
    const isActive = optionalBoolean(input?.isActive, 'isActive');

    if (name === undefined && description === undefined && isActive === undefined) {
      throw new ValidationError('Informe ao menos um campo para atualizar.');
    }

    const updated = await this.categories.update({
      id,
      ...(name !== undefined ? { name } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
    });
    if (!updated) throw new NotFoundError('Categoria não encontrada.', { id });
    return toCategoryDto(updated);
  }

  /** Desativa a categoria. Idempotente: desativar uma categoria já inativa não é erro. */
  async deactivate(id: unknown): Promise<void> {
    const categoryId = requireId(id);
    const current = await this.categories.findById(categoryId);
    if (!current) throw new NotFoundError('Categoria não encontrada.', { id: categoryId });
    if (!current.isActive) return;

    const deactivated = await this.categories.deactivate(categoryId);
    if (!deactivated) throw new NotFoundError('Categoria não encontrada.', { id: categoryId });
  }
}

export function toCategoryDto(record: CategoryAdminRecord): CategoryDto {
  return {
    id: record.id,
    code: record.code,
    name: record.name,
    description: record.description,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
