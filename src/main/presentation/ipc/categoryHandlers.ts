import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  CategoryCreateInputDto,
  CategoryDto,
  CategoryUpdateInputDto,
} from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { CategoryAdminService } from '../../application/services/categories/CategoryAdminService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

/**
 * Handlers IPC de categorias. Sem regra de negócio: guarda RBAC → serviço → mapeamento de erro.
 * `categories:list` é liberado para qualquer sessão autenticada (admin, instrutor, aluno).
 */
export class CategoryIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly categories: CategoryAdminService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.categoriesList,
      withIpcGuard(this.auth, {}, async () => {
        try {
          return ok<readonly CategoryDto[]>(await this.categories.list());
        } catch (error) {
          return toApiError<readonly CategoryDto[]>(error);
        }
      }),
    );

    this.ipc.handle(
      IpcChannels.categoriesCreate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: CategoryCreateInputDto) => {
        try {
          return ok<CategoryDto>(await this.categories.create(input));
        } catch (error) {
          return toApiError<CategoryDto>(error);
        }
      }),
    );

    this.ipc.handle(
      IpcChannels.categoriesUpdate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: CategoryUpdateInputDto) => {
        try {
          return ok<CategoryDto>(await this.categories.update(input));
        } catch (error) {
          return toApiError<CategoryDto>(error);
        }
      }),
    );

    this.ipc.handle(
      IpcChannels.categoriesDelete,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try {
          await this.categories.deactivate(input?.id);
          return ok<void>(undefined as void);
        } catch (error) {
          return toApiError<void>(error);
        }
      }),
    );
  }
}
