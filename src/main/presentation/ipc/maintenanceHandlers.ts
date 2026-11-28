import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  MaintenanceCreateInputDto,
  MaintenanceDto,
  MaintenanceListQueryDto,
  MaintenanceUpdateInputDto,
  Paged,
} from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { MaintenanceAdminService } from '../../application/services/maintenances/MaintenanceAdminService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

/**
 * Handlers IPC de manutenções (somente admin). Sem regra de negócio:
 * a sincronização de disponibilidade do veículo (RN-10) mora no serviço de aplicação.
 */
export class MaintenanceIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly maintenances: MaintenanceAdminService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.maintenancesList,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: MaintenanceListQueryDto | undefined) => {
        try {
          return ok<Paged<MaintenanceDto>>(await this.maintenances.list(input));
        } catch (error) {
          return toApiError<Paged<MaintenanceDto>>(error);
        }
      }),
    );

    this.ipc.handle(
      IpcChannels.maintenancesGet,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try {
          return ok<MaintenanceDto>(await this.maintenances.getById(input?.id));
        } catch (error) {
          return toApiError<MaintenanceDto>(error);
        }
      }),
    );

    this.ipc.handle(
      IpcChannels.maintenancesCreate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: MaintenanceCreateInputDto) => {
        try {
          return ok<MaintenanceDto>(await this.maintenances.create(input));
        } catch (error) {
          return toApiError<MaintenanceDto>(error);
        }
      }),
    );

    this.ipc.handle(
      IpcChannels.maintenancesUpdate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: MaintenanceUpdateInputDto) => {
        try {
          return ok<MaintenanceDto>(await this.maintenances.update(input));
        } catch (error) {
          return toApiError<MaintenanceDto>(error);
        }
      }),
    );

    this.ipc.handle(
      IpcChannels.maintenancesCancel,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try {
          return ok<MaintenanceDto>(await this.maintenances.cancel(input?.id));
        } catch (error) {
          return toApiError<MaintenanceDto>(error);
        }
      }),
    );
  }
}
