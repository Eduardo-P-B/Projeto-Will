/**
 * Porta de persistência das categorias de habilitação/veículo (`categories`).
 *
 * A categoria nunca é removida fisicamente (há FKs de alunos, instrutores e veículos):
 * a "exclusão" é a desativação (`is_active = 0`).
 */
export interface CategoryAdminRecord {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateCategoryRecord {
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly isActive: boolean;
}

export interface UpdateCategoryRecord {
  readonly id: string;
  readonly name?: string;
  readonly description?: string | null;
  readonly isActive?: boolean;
}

export interface CategoryAdminRepository {
  /** Todas as categorias (ativas e inativas), ordenadas por `code`. */
  list(): Promise<readonly CategoryAdminRecord[]>;
  findById(id: string): Promise<CategoryAdminRecord | null>;
  findByCode(code: string): Promise<CategoryAdminRecord | null>;
  create(input: CreateCategoryRecord): Promise<CategoryAdminRecord>;
  update(input: UpdateCategoryRecord): Promise<CategoryAdminRecord | null>;
  /** Desativa a categoria. Idempotente: já inativa continua inativa. */
  deactivate(id: string): Promise<CategoryAdminRecord | null>;
}
