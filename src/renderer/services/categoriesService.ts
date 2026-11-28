import type { CategoryCreateInputDto, CategoryDto, CategoryUpdateInputDto } from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

export class CategoriesService {
  async list(): Promise<ApiResult<readonly CategoryDto[]>> {
    return window.api.categories.list();
  }

  async create(input: CategoryCreateInputDto): Promise<ApiResult<CategoryDto>> {
    return window.api.categories.create(input);
  }

  async update(input: CategoryUpdateInputDto): Promise<ApiResult<CategoryDto>> {
    return window.api.categories.update(input);
  }

  /** Exclusão lógica: desativa a categoria sem remover o histórico. */
  async delete(id: string): Promise<ApiResult<void>> {
    return window.api.categories.delete(id);
  }
}
