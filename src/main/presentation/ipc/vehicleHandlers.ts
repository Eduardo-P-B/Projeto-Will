import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  Paged,
  VehicleCreateInputDto,
  VehicleDto,
  VehicleListQueryDto,
  VehicleUpdateInputDto,
} from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { VehicleAdminService } from '../../application/services/vehicles/VehicleAdminService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

export class VehicleIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly vehicles: VehicleAdminService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.vehiclesList,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: VehicleListQueryDto | undefined) => {
        try { return ok<Paged<VehicleDto>>(await this.vehicles.list(input)); }
        catch (error) { return toApiError<Paged<VehicleDto>>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.vehiclesGet,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try { return ok<VehicleDto>(await this.vehicles.getById(input?.id)); }
        catch (error) { return toApiError<VehicleDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.vehiclesCreate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: VehicleCreateInputDto) => {
        try { return ok<VehicleDto>(await this.vehicles.create(input)); }
        catch (error) { return toApiError<VehicleDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.vehiclesUpdate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: VehicleUpdateInputDto) => {
        try { return ok<VehicleDto>(await this.vehicles.update(input)); }
        catch (error) { return toApiError<VehicleDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.vehiclesDelete,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try {
          await this.vehicles.delete(input?.id);
          return ok<void>(undefined as void);
        } catch (error) { return toApiError<void>(error); }
      }),
    );
  }
}
